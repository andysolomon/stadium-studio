import {describe,expect,it} from 'vitest'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {makePreset} from '../model/presets'
import {solve} from '../engine/layout'
import {walkFace} from '../engine/walk-section'
import {concourse} from '../geometry/concourse'
import {lookOf} from '../geometry/naming'
import {passages,tunnels} from '../geometry/tunnels'
import {frame} from '../geometry/structure'
import {bowl,openEnd} from '../geometry/bowl'
import {suiteSection} from '../engine/suite-section'
import {sample} from '../engine/plan'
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
 it('keeps the wall behind the seats clear of the suites, and closes the slot over their roof',()=>{
  const wall=(suites:boolean)=>{
   const p=makePreset(0);p.suites.enabled=suites
   const l=solve(p),z=l.zones.find(z=>z.part==='west')!,part=frame({p,l,q:1,image:()=>undefined} as unknown as Context,z).find(x=>x.name==='Walls behind the seats')!
   part.geometry.computeBoundingBox()
   return{low:part.geometry.boundingBox!.min.y,roof:suiteSection(p,z)}
  }
  const plain=wall(false),suited=wall(true)
  expect(plain.roof).toBeUndefined()
  expect(suited.low).toBeGreaterThan(plain.low+1)
  expect(suited.low).toBeGreaterThan(suited.roof!.floor.y0+suited.roof!.height-.01)
 })
 it('finishes an open end in concrete that stands clear of everything cut off behind it',()=>{
  for(const id of [2,4,7]){
   const {l,ctx}=at(id),z=l.zones.find(z=>z.enabled&&z.decks.length&&openEnd(l,z.decks[0],1).length>z.decks[0].rows.length*.9)!,parts=frame(ctx,z),wall=parts.filter(x=>x.name==='Stand end walls')
   const d=z.decks[0],row=d.rows[d.rows.length>>1],e=sample(l.plan,z.part,1,row.front),o=sample(l.plan,z.part,.99,row.front),n=Math.hypot(e.x-o.x,e.z-o.z),v=(out:number,y:number)=>new Vector3(e.x+(e.x-o.x)/n*out,y,e.z+(e.z-o.z)/n*out)
   expect(hit(wall,v(1,row.front.y1*.5),v(.15,row.front.y1*.5)),`${id} face`).toBe(true)
   // The cut ends of the rooms and the frame stay behind it.
   const others=[...parts.filter(x=>x.name!=='Stand end walls'),...concourse(ctx,d)]
   for(const y of [1.5,3])expect(hit(others,v(2,y),v(.27,y)),`${id} at ${y} m`).toBe(false)
  }
 })
})
describe('rails at the open ends',()=>{
 it.each([2,3,4,7,20])('stand on every row and landing of preset %i that ends over a drop, and nowhere else',id=>{
  const {l,ctx}=at(id);let open=0
  for(const d of l.decks)for(const end of [0,1] as const){
   const floors=openEnd(l,d,end),i=l.zones.findIndex(z=>z.part===d.part),n=l.zones[(i+(end?1:7))%8]
   if(!floors.length)continue
   open++
   if(!n.enabled||!n.decks.length)expect(floors.length,d.key).toBeGreaterThan(d.rows.length*.8)
   const rails=bowl(ctx,d).filter(x=>x.name==='Rails and portals')
   for(const f of [floors[0],floors[floors.length>>1],floors.at(-1)!]){
    const at=(t:number)=>{const a=sample(l.plan,d.part,t,f.from),b=sample(l.plan,d.part,t,f.to);return new Vector3((a.x+b.x)/2,a.y,(a.z+b.z)/2)},a=at(end?1-.6/f.length:.6/f.length),b=at(end)
    // Something between the knee and the chest of whoever walks along the row and off its end.
    expect([.4,.5,.6,.7,.8,.9,1,1.1,1.2,1.3,1.4].some(h=>[0,.02,.04].some(k=>hit(rails,a.clone().setY(a.y+h+k),b.clone().setY(b.y+h+k)))),d.key+' end '+end).toBe(true)
   }
  }
  expect(open).toBeGreaterThan(0)
 })
})
