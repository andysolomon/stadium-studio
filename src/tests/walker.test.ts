import {describe,expect,it} from 'vitest'
import {Vector3} from 'three'
import {Surface,V} from '../geometry/surface'
import {solve} from '../engine/layout'
import {makePreset} from '../model/presets'
import {concourse} from '../geometry/concourse'
import {doorsOf} from '../geometry/doors'
import {carSolids} from '../render/doors'
import {Surroundings,walk,Walker,type Solid} from '../render/walker'
import {belts,carried,door,liftAt,lifts,ridden} from '../render/transit'

const eye=1.68,origin={x:0,y:0,z:0}
/** A floor 40 m square at `y`, and whatever a test stands on it. */
function room(build:(s:Surface)=>void,y=0):Solid[]{
 const s=new Surface()
 s.quad(V(-20,y,-20),V(-20,y,20),V(20,y,20),V(20,y,-20),'#888')
 build(s)
 return[{geometry:s.finish(),position:origin}]
}
/** Walk from the middle of the floor along x for `far` metres, at the pace of a frame. */
function stroll(solids:Solid[],far:number,pace=8/60,height=eye,z=0){
 const walker=new Walker(),at=new Vector3(0,height,z)
 for(let n=Math.ceil(Math.abs(far)/pace);n--;)walker.move(solids,at,{x:Math.sign(far)*pace,z:0},height)
 return{at,walker}
}

describe('a visitor on foot',()=>{
 it('follows the floor and stops at a wall, however fast',()=>{
  const solids=room(s=>s.quad(V(5,0,-20),V(5,4,-20),V(5,4,20),V(5,0,20),'#888'))
  for(const pace of [.02,8/60,20/60,75/60]){
   const {at}=stroll(solids,12,pace)
   expect(at.x,'pace '+pace).toBeGreaterThan(5-walk.reach-pace-.01)
   expect(at.x,'pace '+pace).toBeLessThanOrEqual(5-walk.reach+1e-6)
   expect(at.y).toBeCloseTo(eye)
  }
 })
 it('stops at a rail, a counter and a rope that a chest-high ray would pass over',()=>{
  for(const top of [.85,.95,1.03,1.1]){
   // No taller than this, and nothing under it: a bar 4 cm deep.
   const {at}=stroll(room(s=>s.box(V(5,top-.02,0),.04,.04,30,'#888')),12)
   expect(at.x,'a bar at '+top).toBeLessThan(5)
  }
 })
 it('steps up a row of seats and down again, but not onto a table or off an edge',()=>{
  const step=(h:number)=>room(s=>s.box(V(12,h/2,0),14,h,40,'#888'))
  expect(stroll(step(.6),8).at.y).toBeCloseTo(eye+.6)
  expect(stroll(step(.76),8).at.x).toBeLessThan(5)
  // From the top of a 0.6 m step back down, and from a 0.9 m one not at all.
  const down=(h:number)=>{const solids=step(h),walker=new Walker(),at=new Vector3(8,h+eye,0);for(let n=60;n--;)walker.move(solids,at,{x:-8/60,z:0},eye);return at}
  expect(down(.6).y).toBeCloseTo(eye)
  expect(down(.9).x).toBeGreaterThan(5)
 })
 it('walks under a ceiling, whichever way it faces, and never onto it',()=>{
  for(const flip of [false,true]){
   const solids=room(s=>{const a=V(3,2.4,-20),b=V(3,2.4,20),c=V(9,2.4,20),d=V(9,2.4,-20);if(flip)s.quad(a,b,c,d,'#888');else s.quad(d,c,b,a,'#888')})
   // Tall enough that the old tool took the ceiling for a floor under the eye.
   const {at}=stroll(solids,12,8/60,2.3)
   expect(at.x).toBeGreaterThan(11)
   expect(at.y).toBeLessThan(2.4)
  }
 })
 it('ducks under what is lower than the eye and stops at what is lower than that',()=>{
  const lintel=(y:number)=>room(s=>s.box(V(6,y+.2,0),.3,.4,40,'#888'))
  const under=stroll(lintel(1.6),6)
  expect(under.at.x).toBeCloseTo(6,0)
  expect(under.at.y).toBeLessThanOrEqual(1.6-walk.crown+1e-6)
  expect(under.walker.stoop).toBeGreaterThan(0)
  const past=stroll(lintel(1.6),12)
  expect(past.at.y).toBeCloseTo(eye);expect(past.walker.stoop).toBe(0)
  expect(stroll(lintel(1.1),12).at.x).toBeLessThan(6)
 })
 it('keeps both shoulders below a projecting soffit even when the eye line is clear',()=>{
  for(const side of [-1,1]){
   const solids=room(s=>s.box(V(6,1.7,.5*side),2,.28,.66,'#888'))
   const under=stroll(solids,6)
   expect(under.at.x).toBeCloseTo(6,0)
   expect(under.at.y+walk.crown).toBeCloseTo(1.56)
   expect(stroll(solids,9).walker.stoop).toBe(0)
  }
 })
 it('slides along a wall it meets at an angle',()=>{
  const solids=room(s=>s.quad(V(5,0,-20),V(5,4,-20),V(5,4,20),V(5,0,20),'#888'))
  const walker=new Walker(),at=new Vector3(0,eye,0)
  for(let n=200;n--;)walker.move(solids,at,{x:.1,z:.1},eye)
  expect(at.x).toBeLessThan(5);expect(at.z).toBeGreaterThan(10)
 })
 it('comes down to the floor from a camera that was put above it',()=>{
  const walker=new Walker(),at=new Vector3(0,4.5,0)
  walker.move(room(()=>{}),at,{x:.1,z:0},eye)
  expect(at.y).toBeCloseTo(eye)
 })
 it('finds floors and ceilings in a part an exploded view has lifted',()=>{
  const [solid]=room(()=>{}),around=new Surroundings([{...solid,position:{x:0,y:7,z:0}}])
  expect(around.floor(1,1,6,8)).toBeCloseTo(7)
  expect(around.floor(1,1,-1,1)).toBeUndefined()
  expect(around.ceiling(1,1,0,9)).toBeCloseTo(7)
 })
})

describe('lifts and moving stairs',()=>{
 it.each([0,21,23])('gives every lift of preset %i stops one over another, lowest first',id=>{
  const l=solve(makePreset(id)),cars=lifts(l)
  expect(cars.length).toBeGreaterThan(0)
  for(const car of cars){
   expect(car.stops.length).toBeGreaterThanOrEqual(2)
   for(const [i,s] of car.stops.entries()){
    if(i){expect(s.y).toBeGreaterThan(car.stops[i-1].y+2);expect(Math.hypot(s.x-car.stops[0].x,s.z-car.stops[0].z)).toBeLessThan(1.3)}
    expect(liftAt(cars,s.x,s.y,s.z)).toEqual({lift:car,stop:i})
    expect(liftAt(cars,s.x-s.nx*(door.reach+.5),s.y,s.z-s.nz*(door.reach+.5))?.lift).not.toBe(car)
    // In the car too, and it takes them up or down where they stand in it.
    const x=s.x+s.nx*2.2+s.nz*.4,z=s.z+s.nz*2.2-s.nx*.4
    expect(liftAt(cars,x,s.y,z)).toEqual({lift:car,stop:i})
    for(const to of car.stops){const at=ridden(s,to,x,z);expect(at.inside).toBe(true);expect(Math.hypot(at.x-to.x,at.z-to.z)).toBeCloseTo(Math.hypot(2.2,.4))}
    expect(ridden(s,car.stops[0],s.x,s.z)).toEqual({x:car.stops[0].x,z:car.stops[0].z,inside:false})
   }
  }
 })
 it.each([0,21,23])('lets a visitor walk into every lift of preset %i, turn round and walk out',id=>{
  const p=makePreset(id),l=solve(p),doors=doorsOf(p,l),car=carSolids(doors)!,walker=new Walker()
  const shafts=l.decks.flatMap(d=>l.walks[d.key]?concourse({p,l,q:1,image:()=>undefined},d):[]).filter(x=>x.finish!=='lamp'&&x.finish!=='graphic').map(x=>x.geometry)
  const solid=[...shafts,car].map(geometry=>({geometry,position:{x:0,y:0,z:0}}))
  for(const s of lifts(l).flatMap(c=>c.stops)){
   const at=new Vector3(s.x,s.y+1.66,s.z)
   for(let i=0;i<22;i++)walker.move(solid,at,{x:s.nx*.1,z:s.nz*.1},1.66)
   expect(Math.hypot(at.x-s.x,at.z-s.z)).toBeGreaterThan(2);expect(Math.abs(at.y-1.66-s.y)).toBeLessThan(.06)
   // There is a wall at the back of it.
   for(let i=0;i<20;i++)walker.move(solid,at,{x:s.nx*.1,z:s.nz*.1},1.66)
   expect(Math.hypot(at.x-s.x,at.z-s.z)).toBeLessThan(3.3)
   for(let i=0;i<30;i++)walker.move(solid,at,{x:-s.nx*.1,z:-s.nz*.1},1.66)
   expect((at.x-s.x)*s.nx+(at.z-s.z)*s.nz).toBeLessThan(.5)
  }
 })
 it('carries whoever stands on an escalator the way it runs, and no one beside it',()=>{
  const list=belts(solve(makePreset(0)))
  expect(list.length).toBeGreaterThan(0)
  expect(list.some(b=>b.up)&&list.some(b=>!b.up)).toBe(true)
  for(const b of list){
   const mx=(b.ax+b.bx)/2,mz=(b.az+b.bz)/2,my=(b.low+b.high)/2,k=Math.hypot(b.bx-b.ax,b.bz-b.az),ux=(b.bx-b.ax)/k,uz=(b.bz-b.az)/k
   const way=carried([b],mx,my,mz)!
   expect(way.x*ux+way.z*uz).toBeCloseTo(b.up?1:-1)
   expect(carried([b],mx+uz*.9,my,mz-ux*.9)).toBeUndefined()
   expect(carried([b],mx,my+2,mz)).toBeUndefined()
   expect(carried([b],b.ax-ux,b.low,b.az-uz)).toBeUndefined()
  }
 })
})
