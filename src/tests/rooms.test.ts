import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {describe,expect,it} from 'vitest'
import {makePreset,templates} from '../model/presets'
import {readProject} from '../model/project'
import {solve} from '../engine/layout'
import {finishes} from '../interiors/look'
import {houses} from '../interiors/houses'
import {cuisineOf} from '../geometry/food'
import {Frame,drawBay,type Pens} from '../geometry/interiors'
import {lookOf} from '../geometry/naming'
import {signLayout} from '../geometry/signage'
import {bowl} from '../geometry/bowl'
import {frame,frames} from '../geometry/structure'
import {Sweep} from '../geometry/surface'
import {passages,tunnels} from '../geometry/tunnels'

const built=templates.map((t,i)=>{const p=makePreset(i),l=solve(p);return{name:t.name,p,l,look:lookOf(p,l)}})
describe('how the venues differ inside',()=>{
 it('gives no two of the invented venues the same set of finishes',()=>{
  const seen=built.slice(0,18).map(({look})=>(Object.keys(finishes) as (keyof typeof finishes)[]).map(k=>look[k]).join())
  expect(new Set(seen).size).toBe(seen.length)
 })
 it('uses every kind of tunnel, stair, wall, floor, light and club somewhere among them',()=>{
  for(const key of ['tunnels','stairs','walls','flooring','lamps','lounge'] as const)for(const kind of finishes[key])expect(built.some(b=>b.look[key]===kind),key+' '+kind).toBe(true)
 })
 it('keeps the look when a project is saved and read again',()=>{
  for(const {p,name} of built)expect(readProject(structuredClone(p)).concourse.look,name).toEqual(p.concourse.look)
  expect(houses).toHaveLength(18)
 })
 it('tells a kitchen from the name over the counter',()=>{
  expect(['WOOD-FIRED PIZZA','BBQ PIT','FRIED CHICKEN','ESPRESSO','BOULANGERIE','TACOS','RAMEN','FISH & CHIPS','GELATO','BURGERS'].map(cuisineOf)).toEqual(['pizza','smokehouse','chicken','coffee','bakery','tacos','noodles','seafood','sweets','grill'])
 })
})
/** Upper concourses whose wall stands at the very row the openings reach, so a doorway is all there is. */
const flush=['Hard Rock Stadium east:2','Hard Rock Stadium west:2']
describe('the passages to the seats',()=>{
 it.each(built)('$name: nothing lies across the way out to the seats',({p,l,look})=>{
  const ctx={p,l,q:1 as const,image:()=>undefined},mat=new MeshBasicMaterial({side:DoubleSide}),v=(a:{x:number;y:number;z:number})=>new Vector3(a.x,a.y,a.z)
  for(const z of l.zones)for(const d of z.decks){
   const solid=[...bowl(ctx,d),...frame(ctx,z)].filter(x=>!x.name.startsWith('Rails')).map(x=>{const m=new Mesh(x.geometry,mat);m.name=x.name;return m})
   for(const {passage:t,row,start,section} of passages(l.plan,d,l.walks[d.key],look)){
    const L=t.length,out=L+row.back.d0-start.front.d0-.4
    for(const y of [.5,1.2,1.75]){
     const from=v(t.at(Math.max(.5,L-8),0,y)),to=v(t.at(out,0,y)),way=to.clone().sub(from),far=way.length(),hit=new Raycaster(from,way.normalize(),0,far).intersectObjects(solid)[0]
     expect(hit&&hit.object.name+' '+hit.distance.toFixed(1)+' m along',d.key+' section '+section+' at '+y+' m').toBeUndefined()
    }
   }
  }
 },20000)
 it.each(built)('$name: no frame of the building stands in a passage',({p,l})=>{
  for(const d of l.decks)for(const u of frames(l,p,d).at)for(const e of l.decks.filter(e=>e.part===d.part&&e.level<=d.level)){
   const w=l.walks[e.key]
   for(const [a,b] of w?.portals??[])expect(u>a+.2/w.length&&u<b-.2/w.length,d.key+' at '+u.toFixed(3)).toBe(false)
  }
 })
 it.each(built)('$name: every passage is drawn, and drawn soundly',({name,p,l,look})=>{
  const c={p,l,q:1 as const,image:()=>undefined,signs:signLayout(look,p.name)}
  for(const d of l.decks){
   const w=l.walks[d.key],parts=tunnels(c,d)
   if(w?.portals.length&&!w.open&&d.rows.some(r=>r.holes.some(h=>h.kind==='portal'))&&!flush.includes(name+' '+d.key))expect(parts.length,d.key).toBeGreaterThan(0)
   for(const x of parts)expect(Number.isFinite(x.geometry.boundingSphere!.radius),x.name).toBe(true)
  }
 },20000)
})
describe('the rooms',()=>{
 it('leaves only small faces for last, so they can go undrawn from far off',()=>{
  const {l}=built[0],plain=new Sweep(l.plan,'north'),sorted=new Sweep(l.plan,'north')
  for(const s of [plain,sorted]){s.box({x:0,y:0,z:0},.05,.05,2,'#fff');s.box({x:3,y:0,z:0},4,3,.05,'#fff');s.box({x:9,y:0,z:0},.3,.3,.3,'#fff')}
  const triangles=(s:Sweep,keep:boolean)=>{const i=s.finish(keep).index!;return Array.from({length:i.count/3},(_,t)=>[0,1,2].map(j=>i.getX(t*3+j)).join())}
  const before=triangles(plain,false),after=triangles(sorted,true)
  // The two sides of the panel are broad. Its edges, the rod and the small cube are not.
  expect(sorted.broad/3).toBe(4)
  expect([...after].sort()).toEqual([...before].sort())
 })
 it.each(built)('$name: no room is drawn through its floor or far over its ceiling',({l,look})=>{
  for(const d of l.decks){
   const w=l.walks[d.key]
   if(!w?.hosts)continue
   for(const [i,b] of w.bays.entries()){
    if(b.kind==='stair'||b.kind==='escalator'||b.kind==='lift'||b.kind==='ramp')continue
    const pen=()=>new Sweep(l.plan,d.part),pens:Pens={s:pen(),glass:pen(),glow:pen(),steel:pen()}
    // Drawn on a straight wall.
    const f=new Frame(pens.s,{d0:0,d1:0,y0:0,y1:0},.5,.5,b.width,1,0,false),at=f.point(0,0,0)
    drawBay(f,pens,b,2,{brand:'#335577',steel:'#888888',concrete:'#bbbbbb',look},'Green Guide',i)
    for(const on of [pens.s,pens.glow,pens.steel,pens.glass]){
     if(!on.size)continue
     const g=on.finish()
     expect(g.boundingBox!.min.y-at.y,d.key+' '+b.kind).toBeGreaterThan(-.4)
     expect(g.boundingBox!.max.y-at.y,d.key+' '+b.kind).toBeLessThan(Math.max(b.head,2.3)+.6)
    }
   }
  }
 },20000)
})
