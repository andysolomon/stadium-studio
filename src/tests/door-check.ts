import {Ray,Triangle,Vector3} from 'three'
import {describe,expect,it} from 'vitest'
import {makePreset,templates} from '../model/presets'
import {solve} from '../engine/layout'
import {bowl} from '../geometry/bowl'
import {concourse} from '../geometry/concourse'
import {doorsOf,leafAt,leafOf,widest,type Door} from '../geometry/doors'
import {frame} from '../geometry/structure'
import {tunnels} from '../geometry/tunnels'
import {walkout} from '../geometry/walkout'
import type {Part} from '../geometry/types'
import {carSolids} from '../render/doors'

/** What is drawn within reach of each door. Everything is drawn once and its triangles are handed to the doors they come near. */
function about(doors:Door[],parts:Part[]){
 const cell=4,cells=new Map<string,number[]>(),key=(x:number,z:number)=>x+','+z,near=doors.map(()=>[] as {t:Triangle;name:string}[])
 for(const [i,d] of doors.entries())for(const a of [-1,0,1])for(const b of [-1,0,1]){const k=key(Math.round(d.x/cell)+a,Math.round(d.z/cell)+b);cells.set(k,[...cells.get(k)??[],i])}
 for(const x of parts){
  if(x.finish==='lamp'||x.finish==='graphic')continue
  const p=x.geometry.getAttribute('position').array,index=x.geometry.index?.array,n=index?.length??p.length/3
  for(let i=0;i<n;i+=3){
   const [a,b,c]=[0,1,2].map(k=>(index?index[i+k]:i+k)*3),x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c]),z0=Math.min(p[a+2],p[b+2],p[c+2]),z1=Math.max(p[a+2],p[b+2],p[c+2]),y0=Math.min(p[a+1],p[b+1],p[c+1]),y1=Math.max(p[a+1],p[b+1],p[c+1])
   const seen=new Set<number>()
   for(let u=Math.round(x0/cell);u<=Math.round(x1/cell);u++)for(let v=Math.round(z0/cell);v<=Math.round(z1/cell);v++)for(const k of cells.get(key(u,v))??[])seen.add(k)
   for(const k of seen){const d=doors[k];if(x1>d.x-2.2&&x0<d.x+2.2&&z1>d.z-2.2&&z0<d.z+2.2&&y1>d.y-.5&&y0<d.y+2.6)near[k].push({name:x.name,t:new Triangle(new Vector3(p[a],p[a+1],p[a+2]),new Vector3(p[b],p[b+1],p[b+2]),new Vector3(p[c],p[c+1],p[c+2]))})}
  }
 }
 return near
}
const hit=new Vector3()
function meets(on:{t:Triangle;name:string}[],a:Vector3,b:Vector3){
 const way=b.clone().sub(a),far=way.length(),ray=new Ray(a,way.divideScalar(far))
 for(const {t,name} of on)if(ray.intersectTriangle(t.a,t.b,t.c,false,hit)&&hit.distanceTo(a)<far)return name+' '+hit.distanceTo(a).toFixed(2)+' m along'
}
/** Walks through every door of every fourth venue, from this one on. The four run side by side. */
export const checkDoors=(from:number)=>describe.each(templates.map((t,i)=>({name:t.name,i})).filter(x=>x.i%4===from))('the doors of $name',({i})=>{
 const p=makePreset(i),l=solve(p),doors=doorsOf(p,l,2),ctx={p,l,q:2 as const,image:()=>undefined}
 const parts=l.zones.filter(z=>z.enabled&&z.decks.length).flatMap(z=>[...frame(ctx,z),...z.decks.flatMap(d=>l.walks[d.key]?[...concourse(ctx,d),...bowl(ctx,d),...tunnels(ctx,d),...l.walks[d.key].players?walkout(ctx,d):[]]:[])]),cars=carSolids(doors)
 // A lift car comes to whoever is at its door.
 if(cars)parts.push({name:'Lift car',finish:'steel',geometry:cars} as unknown as Part)
 const near=about(doors,parts)
 const say=(d:Door)=>`${d.deck} ${d.room} at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`
 it('open onto a floor on both sides, with nothing in the way',()=>{
  const bad=doors.flatMap((d,k)=>{
   const on=near[k],at=(far:number,across:number,y:number)=>new Vector3(d.x+d.nx*far-d.nz*across,d.y+y,d.z+d.nz*far+d.nx*across),side=Math.min(.27,d.wide/2-.06),deep=d.stall?.55:1
   for(const y of [.45,1.1,1.7])for(const across of [-side,0,side]){const met=meets(on,at(d.stall?-.6:-.9,across,y),at(deep,across,y));if(met)return[say(d)+': '+met+', '+y+' m up']}
   for(const far of [-.6,deep-.05])if(!meets(on,at(far,0,.3),at(far,0,-.45)))return[say(d)+': no floor '+(far<0?'before':'behind')+' it']
   return[]
  })
  expect(bad.slice(0,+(process.env.SHOW??6)),bad.length+' of '+doors.length).toEqual([])
 })
 it('leave an accessible toilet a doorway a wheelchair gets through',()=>{
  expect(doors.filter(d=>d.room==='accessibleWC'&&d.wide<.8).map(d=>`${say(d)}: ${d.wide.toFixed(2)} m`)).toEqual([])
 })
 it('swing clear of the walls and of what stands near them',()=>{
  const bad=doors.flatMap((d,k)=>{
   for(let n=0;n<d.leaves;n++)for(const way of d.slide?[1]:[-1,1])for(const share of [.35,.7,1]){
    const a=way*widest(d)*share,f=leafAt(d,n,a),long=leafOf(d,n).wide,tip=(r:number)=>new Vector3(f.x+f.ax*long*r,d.y+1.45,f.z+f.az*long*r),met=meets(near[k],tip(d.slide?0:.25),tip(1))
    if(met)return[`${say(d)}: ${met}, turned ${a.toFixed(2)}`]
   }
   return[]
  })
  expect(bad.slice(0,+(process.env.SHOW??6)),bad.length+' of '+doors.length).toEqual([])
 })
})
