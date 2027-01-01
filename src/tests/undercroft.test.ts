import {describe,expect,it,vi} from 'vitest'
import {Vector3} from 'three'
import {solve} from '../engine/layout'
import {planUndercroft} from '../engine/undercroft'
import {makePreset,templates} from '../model/presets'
import {eventLevel,sectionNames} from '../survey/crypto'
import {bowl} from '../geometry/bowl'
import {sectionName} from '../geometry/naming'
import {frame} from '../geometry/structure'
import {undercroft} from '../geometry/undercroft'
import {Surroundings,Walker,type Solid} from '../render/walker'

vi.mock('../geometry/canvas',()=>({paintCanvas:()=>undefined}))
const id=templates.findIndex(t=>t.survey==='crypto'),p=makePreset(id),l=solve(p),u=planUndercroft(p,l)!
const ctx={p,l,q:1 as const,image:()=>undefined}
const eye=1.68

describe('the event level of an arena',()=>{
 it('is laid out only where the lowest tier stands over its back of house',()=>{
  for(const i of templates.keys()){const p=makePreset(i);expect(!!planUndercroft(p,solve(p)),templates[i].name).toBe(i===id)}
 })
 it('has a passage in from each corner and rooms that keep clear of it and of each other',()=>{
  expect(u.mouths).toHaveLength(4)
  expect(u.rooms).toHaveLength(eventLevel.outside.length+eventLevel.inside.length)
  for(const side of ['in','out'] as const){
   const rooms=u.rooms.filter(r=>r.side===side).sort((a,b)=>a.from-b.from)
   for(const [i,r] of rooms.entries()){
    const next=rooms[i+1]
    expect(r.to-r.from,r.name).toBeGreaterThan(4);expect(r.d1-r.d0,r.name).toBeGreaterThan(4);expect(r.height,r.name).toBeGreaterThan(2.6)
    if(next)expect(next.from,r.name+' and '+next.name).toBeGreaterThanOrEqual(r.to)
    else expect(rooms[0].from+u.length).toBeGreaterThanOrEqual(r.to)
    for(const d of r.doors){expect(d.at-d.width/2,r.name).toBeGreaterThan(r.from);expect(d.at+d.width/2,r.name).toBeLessThan(r.to)}
   }
  }
 })
 it('keeps its rooms inside the outer wall and its roof under the concourse',()=>{
  for(const r of u.rooms)for(const s of [r.from,r.to]){const q=u.place(s,r.d1);expect(Math.hypot(q.x,q.z),r.name).toBeLessThan(77)}
  expect(u.height).toBeLessThan(Math.min(...Object.values(l.walks).map(w=>w.floor))-.5)
 })
 it('lets a visitor walk in from the floor, all round the corridor and into the rooms',()=>{
  const parts=[...undercroft(ctx),...l.decks.filter(d=>!d.level).flatMap(d=>bowl(ctx,d)),...l.zones.flatMap(z=>frame(ctx,z))]
  const solids:Solid[]=parts.filter(x=>x.finish!=='lamp'&&x.finish!=='graphic'&&x.layer!=='seats').map(x=>({geometry:x.geometry,position:{x:0,y:0,z:0}})),around=new Surroundings(solids)
  const go=(at:Vector3,x:number,z:number,name:string)=>{
   const walker=new Walker()
   for(let i=0;i<4000;i++){const dx=x-at.x,dz=z-at.z,k=Math.hypot(dx,dz);if(k<.05)break;const s=Math.min(.15,k);walker.move(solids,at,{x:dx/k*s,z:dz/k*s},eye)}
   expect(Math.hypot(at.x-x,at.z-z),name).toBeLessThan(.2);expect(at.y,name).toBeCloseTo(eye,1)
  }
  for(const m of u.mouths){
   const from=u.place(m.at,.4),to=u.place(m.at,21.5),at=new Vector3(from.x,eye,from.z)
   go(at,to.x,to.z,'the passage at '+m.at.toFixed(0))
  }
  for(let s=0;s<u.length;s+=.5){const a=u.place(s,21.5),b=u.place(s+.5,21.5);expect(around.sweep(a.x,a.z,b.x,b.z,.3,1.9),'the corridor at '+s).toBeUndefined()}
  for(const r of u.rooms){
   const out=r.side==='out',door=r.doors[0],a=u.place(door.at,out?r.d0-1:r.d1+1),b=u.place(door.at,out?r.d0+1.1:r.d1-1.1),at=new Vector3(a.x,eye,a.z)
   go(at,b.x,b.z,r.name)
  }
 })
})
describe('the sections of Crypto.com Arena',()=>{
 it('carry the numbers the building gives them, each once',()=>{
  const all=l.decks.flatMap(d=>d.bySection.map((_,i)=>sectionName('crypto',d,i)))
  for(const d of l.decks)expect(sectionNames[d.level][d.part],d.key).toHaveLength(d.config.sections)
  expect(new Set(all).size).toBe(all.length)
  expect(sectionName(undefined,l.decks[0],1)).toBe('2')
 })
 it('seat what was published for basketball, with the floor, and leave the terrace open',()=>{
  expect(Math.abs(l.total+l.event!.floorSeats-18997)).toBeLessThan(60)
  expect(l.decks.find(d=>d.key==='west:2')!.count).toBe(0)
  expect(l.warnings).toEqual([])
 })
})
