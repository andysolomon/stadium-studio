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
import {walkout,walkoutOf} from '../geometry/walkout'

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
 it.each(built)('$name: every passage is drawn, and drawn soundly',({p,l,look})=>{
  const c={p,l,q:1 as const,image:()=>undefined,signs:signLayout(look,p.name)}
  for(const d of l.decks){
   const w=l.walks[d.key],parts=tunnels(c,d)
   if(w?.portals.length&&!w.open&&d.rows.some(r=>r.holes.some(h=>h.kind==='portal')))expect(parts.length,d.key).toBeGreaterThan(0)
   for(const x of parts)expect(Number.isFinite(x.geometry.boundingSphere!.radius),x.name).toBe(true)
  }
 },20000)
})
describe('the teams\u2019 way out',()=>{
 const way=(l:typeof built[number]['l'])=>l.decks.flatMap(d=>{const x=walkoutOf(l.plan,d,l.walks[d.key]);return x?[{d,x}]:[]})
 it('gives a tunnel to every venue with the depth and a concourse for one',()=>{
  const without=built.filter(b=>!way(b.l).length).map(b=>b.name)
  // The Rose Bowl has 28 tunnels, seven to a side, which leaves a section of its long side free for the teams. In
  // Crypto.com Arena they come in at the corners, from a back of house on the level of the floor.
  expect(without).toEqual(['Cedar Green','Ridge High','Willow Track','Crypto.com Arena'])
  for(const b of built)expect(way(b.l).length,b.name).toBeLessThanOrEqual(1)
 })
 it.each(built)('$name: nothing lies across the teams\u2019 way',({p,l})=>{
  const ctx={p,l,q:1 as const,image:()=>undefined},mat=new MeshBasicMaterial({side:DoubleSide}),v=(a:{x:number;y:number;z:number})=>new Vector3(a.x,a.y,a.z)
  for(const {d,x} of way(l)){
   const z=l.zones.find(z=>z.decks.includes(d))!,solid=[...bowl(ctx,d),...frame(ctx,z)].map(x=>{const m=new Mesh(x.geometry,mat);m.name=x.name;return m}),t=x.passage
   // In short steps that follow the floor down the stairs and out under the seats.
   const n=Math.ceil(t.length+.3),at=(i:number)=>.6+(t.length-.3)*i/n
   for(const y of [.5,1.2,1.9])for(const across of [-1,0,1])for(let i=0;i<n;i++){
    const from=v(t.at(at(i),across,y)),to=v(t.at(at(i+1),across,y)),ray=to.clone().sub(from),hit=new Raycaster(from,ray.clone().normalize(),0,ray.length()).intersectObjects(solid)[0]
    expect(hit&&hit.object.name+' '+at(i).toFixed(1)+' m along',d.key+' at '+y+' m, '+across+' m across').toBeUndefined()
   }
  }
 },20000)
 it.each(built)('$name: no frame of the building stands in the teams\u2019 way',({p,l})=>{
  for(const d of l.decks)for(const u of frames(l,p,d).at)for(const e of l.decks.filter(e=>e.part===d.part&&e.level<=d.level)){
   const w=l.walks[e.key]
   if(w?.players)expect(u>w.players[0]&&u<w.players[1],d.key+' at '+u.toFixed(3)).toBe(false)
  }
 })
 it.each(built)('$name: the tunnel is drawn, and drawn soundly',({p,l})=>{
  const c={p,l,q:1 as const,image:()=>undefined}
  for(const {d} of way(l)){
   const parts=walkout(c,d)
   expect(parts.length,d.key).toBeGreaterThan(0)
   for(const x of parts)expect(Number.isFinite(x.geometry.boundingSphere!.radius),x.name).toBe(true)
  }
 })
 it.each(built.filter(b=>way(b.l).length))('$name: turning the tunnel off gives its seats back and keeps every wheelchair space',({p,l})=>{
  const off=solve({...p,concourse:{...p.concourse,players:false}}),spaces=(x:typeof l)=>x.decks.reduce((n,d)=>n+d.rows.reduce((m,r)=>m+r.holes.filter(h=>h.kind==='accessible').length,0),0)
  expect(way(off)).toHaveLength(0)
  expect(off.total-l.total).toBeGreaterThan(20)
  expect(off.total-l.total).toBeLessThan(120)
  expect(spaces(l)).toBe(spaces(off))
 })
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
