import {describe,expect,it} from 'vitest'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {makePreset} from '../model/presets'
import {solve} from '../engine/layout'
import {walkFace} from '../engine/walk-section'
import {concourse} from '../geometry/concourse'
import {lookOf} from '../geometry/naming'
import {passages,tunnels} from '../geometry/tunnels'
import {frame} from '../geometry/structure'
import type {Context,Part} from '../geometry/types'

const at=(id:number)=>{const p=makePreset(id),l=solve(p);return{p,l,ctx:{p,l,q:1,image:()=>undefined} as unknown as Context}}
const hit=(parts:Part[],from:Vector3,to:Vector3)=>{
 const way=to.clone().sub(from),ray=new Raycaster(from,way.clone().normalize(),0,way.length())
 return parts.some(x=>{const m=new MeshBasicMaterial({side:DoubleSide}),found=ray.intersectObject(new Mesh(x.geometry,m)).length>0;m.dispose();return found})
}
describe('closing the building off from its frame',()=>{
 it.each([3,4,14])('gives preset %i a wall at every stand end with nothing beside it',id=>{
  const {l,ctx}=at(id)
  let ends=0
  for(const [i,z] of l.zones.entries()){
   if(!z.enabled||z.extra||!z.decks.length)continue
   const bare=[l.zones[(i+7)%8],l.zones[(i+1)%8]].filter(n=>!n.enabled||n.extra||!n.decks.length)
   if(!bare.length)continue
   ends+=bare.length
   expect(frame(ctx,z).find(x=>x.name==='Stand end walls'),z.part).toBeTruthy()
  }
  expect(ends).toBeGreaterThan(0)
 })
 it.each([21,23])('ends a tunnel that meets no concourse in a solid wall in preset %i',id=>{
  const {p,l,ctx}=at(id)
  let closed=0
  for(const d of l.decks){
   const list=passages(l.plan,d,l.walks[d.key],lookOf(p,l)).filter(x=>x.closed)
   if(!list.length)continue
   const structure=tunnels(ctx,d).filter(x=>x.name==='Tunnel structure')
   for(const {passage:t} of list){
    closed++
    const v=(far:number)=>{const q=t.at(far,.3,1.2);return new Vector3(q.x,q.y,q.z)}
    expect(hit(structure,v(.5),v(-.5)),d.key).toBe(true)
   }
  }
  expect(closed).toBeGreaterThan(0)
 })
 it('keeps a full parapet where the outer wall stops below a concourse, open at the bridges to the ramp towers',()=>{
  const {l,ctx}=at(19),d=l.decks.find(d=>d.key==='se:2')!,w=l.walks[d.key],parts=concourse(ctx,d)
  for(const [t,shut] of [[.2,true],[.3,true],[.6,true],[.8,true],[.07,false],[.42,false]] as const){
   const v=(out:number)=>{const q=walkFace(l.plan,'se',w,'outer',t,w.bands.outer+out);return new Vector3(q.x,w.floor+1.08,q.z)}
   expect(hit(parts,v(-.2),v(.2)),String(t)).toBe(shut)
  }
 })
 it('leaves out the wall behind the seats where suites close that gap',()=>{
  const wall=(suites:boolean)=>{
   const p=makePreset(0);p.suites.enabled=suites
   const l=solve(p),z=l.zones.find(z=>z.part==='west')!
   return frame({p,l,q:1,image:()=>undefined} as unknown as Context,z).find(x=>x.name==='Walls behind the seats')?.geometry.index?.count??0
  }
  expect(wall(false)).toBeGreaterThan(wall(true))
 })
})
