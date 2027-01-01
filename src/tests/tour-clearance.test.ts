import {Box3,BoxGeometry,DoubleSide,Line3,Raycaster,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,Ray,Triangle,Vector3} from 'three'
import {describe,expect,it} from 'vitest'
import {inspect,Probe,sweep,travel} from '../../scripts/tour-sweep'
import {makePreset,templates} from '../model/presets'
import {solve,zoneFor} from '../engine/layout'
import {bowl} from '../geometry/bowl'
import {concourse} from '../geometry/concourse'
import {landmark} from '../geometry/landmarks'
import {passageFootprints,passageWall} from '../geometry/passage-wall'
import {frame,suites} from '../geometry/structure'
import {Surface,V} from '../geometry/surface'
import {Passage,passageAxes,tunnels} from '../geometry/tunnels'
import type {Part} from '../geometry/types'
import {walkout} from '../geometry/walkout'
import {interiorNear,route,vec} from '../render/cameras'
import {planTour,tourPose,visitApproach,type Stop} from '../render/tour'
import {planTours} from '../render/tours'

function check(parts:Part[],stop:Stop){
 const points=[.46,1.6].flatMap(a=>sweep(stop,a))
 inspect(parts.map(tag=>({tag,mesh:new Mesh(tag.geometry,new MeshBasicMaterial())})),points)
 expect(points.find(p=>p.risk||p.obstruction)).toBeUndefined()
 return points
}

describe('tour clearance measurements',()=>{
 const pose={position:new Vector3(),target:new Vector3(0,0,-1),fov:74,orthographic:false,zoom:1}
 it('detects an instanced near-plane corner obstruction missed by the centre ray',()=>{
  const mesh=new InstancedMesh(new BoxGeometry(.004,.004,.004),new MeshBasicMaterial(),1)
  mesh.position.set(1,0,0)
  mesh.setMatrixAt(0,new Matrix4().makeTranslation(-.95,.03,-interiorNear))
  mesh.updateMatrixWorld()
  const wide=new Probe(pose,0,1.6,0),narrow=new Probe(pose,0,.46,0)
  inspect([{mesh,tag:{name:'corner',layer:'structure',target:'structure',finish:'stone'}}],[wide,narrow])
  expect(wide.contact).toBe('corner')
  expect(wide.obstruction).toBeUndefined()
  expect(narrow.contact).toBeUndefined()
 })
 it('distinguishes possible between-frame crossings from measured contacts',()=>{
  const tri=new Triangle(new Vector3(-1,0,-.105),new Vector3(1,0,-.105),new Vector3(0,1,-.105))
  const probe=new Probe(pose,0,1.6,.05)
  probe.check(tri,new Box3().setFromPoints([tri.a,tri.b,tri.c]),'panel')
  expect(probe.risk).toBe('panel')
  expect(probe.contact).toBeUndefined()
  const arc=(t:number)=>new Vector3(0,3*t*(1-t),0)
  expect(travel(arc(0),arc(1/3),arc(2/3),arc(1))).toBeCloseTo(1)
 })
 it('tests support vertically on a slope and rejects a floor beyond the tolerance',()=>{
  const probe=new Probe(pose,0,1.6,0)
  for(const h of [-1.78,-1.61]){
   const tri=new Triangle(new Vector3(-1,h-.1,-1),new Vector3(1,h+.1,-1),new Vector3(0,h,1))
   probe.check(tri,new Box3().setFromPoints([tri.a,tri.b,tri.c]),'ramp')
   expect(probe.supported).toBe(h===-1.61)
  }
 })
 it('preserves both jambs and the spandrel between oblique passages',()=>{
  const passages=[1,5].map(y=>new Passage(V(0,y,-2),V(2,y,2),V(1,0,0),V(1,0,0),1.4,.6,0,()=>2))
  const wall=new Surface()
  passageWall(wall,V(-3,0,0),V(5,0,0),9,'white',passageFootprints(passages))
  const g=wall.finish(),v=g.attributes.position,idx=g.index!
  function solid(x:number,y:number){
   const ray=new Ray(new Vector3(x,y,1),new Vector3(0,0,-1)),at=(i:number)=>new Vector3().fromBufferAttribute(v,idx.getX(i))
   for(let i=0;i<idx.count;i+=3)if(ray.intersectTriangle(at(i),at(i+1),at(i+2),false,new Vector3()))return true
   return false
  }
  for(const y of [2,6])expect([-.1,.05,1,1.95,2.1].map(x=>solid(x,y))).toEqual([true,false,false,false,true])
  for(const y of [.5,4,8])expect(solid(1,y)).toBe(true)
 })
})

describe('paths follow their hosts',()=>{
 it('joins the actual axes at both aspects and keeps surveyed candidates private',()=>{
  let gated=0
  for(const i of templates.keys()){
   const p=makePreset(i),l=solve(p),a=visitApproach(p,l),publicStops=planTour(p,l)
   if(l.plan.survey&&p.roof.kind==='None'){
    gated++
    expect(a?.tunnel).toBeDefined()
    expect(publicStops.some(s=>s.id==='concourse'||s.id==='tunnel')).toBe(false)
   }
   if(a?.tunnel)for(const aspect of [.46,1.6]){
    const last=tourPose(a.concourse,1,aspect),first=tourPose(a.tunnel,0,aspect)
    expect(last.position.distanceTo(first.position)).toBeLessThan(1e-8)
    expect(last.target.distanceTo(first.target)).toBeLessThan(1e-8)
    expect(last.fov).toBe(first.fov)
   }
   const ways=planTours(p,l).find(t=>t.id==='ways')?.stops??[]
   for(const stop of [...a?.tunnel?[a.tunnel]:[],...ways.filter(s=>s.id.startsWith('tunnel'))]){
    const d=l.decks.find(x=>x.key===stop.target)!,end=stop.shots.at(-1)!.position
    const atEye=(p:V)=>vec(p).add(new Vector3(0,1.66,0))
    const axis=passageAxes(l.plan,d,l.walks[d.key]).find(x=>stop.shots.some(s=>s.position.distanceTo(atEye(x.M))<1e-6))!
    expect(axis).toBeDefined()
    if(stop.id.startsWith('tunnel-'))expect(stop.facts[0]).toEqual(['Covered length',axis.L])
    const door=atEye(axis.A),mouth=atEye(axis.M),landing=atEye(axis.landing)
    const covered=new Line3(door,mouth),open=new Line3(mouth,landing)
    expect(end.distanceTo(landing)).toBeLessThanOrEqual(.901)
    expect(end.distanceTo(mouth)).toBeGreaterThan(0)
    expect(open.closestPointToPoint(end,true,new Vector3()).distanceTo(end)).toBeLessThan(1e-6)
    // Lobbies and seats can be on different arcs. Follow each centre
    // line through the turn at the end of the cover.
    for(const t of [0,.15,stop.hold,.79,1]){
     const eye=tourPose(stop,t,1.6).position
     const near=(line:Line3,clamp:boolean)=>line.closestPointToPoint(eye,clamp,new Vector3()).distanceTo(eye)
     expect(Math.min(near(covered,false),near(open,true))).toBeLessThan(.12)
    }
   }
  }
  expect(gated).toBe(2)
 })
 it('brings the Tottenham North Stand entrance up to the seats',()=>{
  const p=makePreset(20),l=solve(p),d=l.decks.find(d=>d.key==='west:0')!,w=l.walks[d.key]
  const entrances=passageAxes(l.plan,d,w)
  expect(entrances).toHaveLength(2)
  for(const x of entrances){
   expect(x.L).toBeGreaterThan(1)
   expect(x.L).toBeLessThan(5)
   expect(route(l,d.part,w,(x.lobby[0]+x.lobby[1])/2).distanceTo(vec(x.A))).toBeGreaterThan(20)
  }
  const lower=planTours(p,l).find(t=>t.id==='ways')!.stops[0]
  expect(lower.target).toBe(d.key)
  const eye=lower.shots[0].position
  const x=entrances.find(x=>eye.distanceTo(vec(x.A))<5)!
  const mouth=vec(x.M).setY(x.base+1.66)
  expect(eye.distanceTo(mouth)).toBeLessThan(8)
  expect(lower.shots.at(-1)!.position.distanceTo(mouth)).toBeGreaterThan(5)
  // Measure the overhead clearance in the mesh, including the underside
  // of the seating slab. A higher lining alone leaves the old soffit visible.
  const ctx={p,l,q:2 as const,image:()=>undefined},material=new MeshBasicMaterial({side:DoubleSide})
  const parts=[...bowl(ctx,d),...tunnels(ctx,d),...frame(ctx,zoneFor(l,d.part))]
  const meshes=parts.map(part=>new Mesh(part.geometry,material))
  for(const t of [.04,.2,.5,.8,.98]){
   const at=vec(x.M).lerp(vec(x.A),t).setY(x.base+1)
   const hit=new Raycaster(at,new Vector3(0,1,0)).intersectObjects(meshes)[0]
   expect(hit.distance+1).toBeGreaterThan(2.15)
  }
  for(const part of parts)part.geometry.dispose()
  material.dispose()
 })
 it.each([[11,'north:0'],[18,'north:2'],[20,'west:0'],[22,'north:0'],[24,'east:1']] as const)('carries the walk between the rooms and every block of %i %s', (i,key)=>{
  const p=makePreset(i),l=solve(p),d=l.decks.find(d=>d.key===key)!,w=l.walks[key]
  const ctx={p,l,q:1 as const,image:()=>undefined},points:Probe[]=[]
  for(const x of passageAxes(l.plan,d,w)){
   const lane=route(l,d.part,w,(x.lobby[0]+x.lobby[1])/2),door=vec(x.A),mouth=vec(x.M)
   const axis=mouth.clone().sub(door).normalize(),across=axis.clone().cross(new Vector3(0,1,0))
   const approach=door.clone().addScaledVector(axis,-Math.min(3,w.gallery!.width/2))
   for(const [a,b] of [[lane,approach],[approach,mouth]]){
    const count=Math.ceil(a.distanceTo(b)/.05)
    for(let j=0;j<=count;j++)for(const side of [-.55,0,.55]){
     const position=a.clone().lerp(b,j/count).addScaledVector(across,side)
     position.y+=1.66
     points.push(new Probe({position,target:position.clone().add(axis),fov:74,orthographic:false,zoom:1},j/count,1.6,.03))
    }
   }
  }
  expect(points.length).toBeGreaterThan(0)
  const parts=[...concourse(ctx,d),...tunnels(ctx,d),...frame(ctx,zoneFor(l,d.part)),...landmark(ctx)]
  const mat=new MeshBasicMaterial()
  inspect(parts.map(tag=>({tag,mesh:new Mesh(tag.geometry,mat)})),points)
  expect(points.find(p=>p.risk||p.obstruction||!p.supported)).toBeUndefined()
  for(const p of parts)p.geometry.dispose()
  mat.dispose()
 })
 it('leaves the upper press tower tunnel and lower precast portals clear',()=>{
  const p=makePreset(18),l=solve(p),ctx={p,l,q:2 as const,image:()=>undefined}
  const ways=planTours(p,l).find(x=>x.id==='ways')!.stops
  const tower=landmark(ctx)
  expect(tower.some(x=>x.name==='Surveyed structure')).toBe(true)
  for(const s of [visitApproach(p,l)!.tunnel!,...ways.filter(x=>x.id.startsWith('tunnel'))]){
   const d=l.decks.find(d=>d.key===s.target)!
   const points=check([...tower,...tunnels(ctx,d)],s)
   expect(points.some(x=>x.t===s.hold)).toBe(true)
   expect(points.at(-1)!.t).toBe(1)
  }
 })
 it.each([[13,'club-1','se:0'],[13,'shop','ne:0'],[19,'club-1','east:1'],[2,'food-2','east:0']] as const)('keeps the full %i %s path clear with its fittings present',(i,id,key)=>{
  const p=makePreset(i),l=solve(p),stop=planTours(p,l).flatMap(t=>t.stops).find(x=>x.id===id)!
  const parts=concourse({p,l,q:2,image:()=>undefined},l.decks.find(x=>x.key===key)!)
  expect(parts.find(x=>x.name===(i===2?'Stairs, rails and counters':'Concourse glazing'))?.geometry.index?.count).toBeGreaterThan(0)
  check(parts,stop)
 })
 it('stays on the hospitality slab away from the broadcast cameras with or without a balcony',()=>{
  for(const balcony of [2,0]){
   const p=makePreset(0)
   p.suites.balcony=balcony
   const l=solve(p),stop=planTour(p,l).find(s=>s.id==='suite')!
   const parts=suites({p,l,q:2,image:()=>undefined},zoneFor(l,'north'))
   expect(check(parts,stop).every(x=>x.supported)).toBe(true)
  }
 })
 it('goes out level from the teams\u2019 corridor to the field where they have a storey of their own',()=>{
  for(const i of [0,4,13,18]){
   const p=makePreset(i),l=solve(p),stops=planTours(p,l).find(t=>t.id==='team')!.stops,stop=stops.find(x=>x.id==='walkout')!
   expect(stop.descent).toBeUndefined()
   expect(check(walkout({p,l,q:2,image:()=>undefined},l.decks.find(d=>d.key===stop.target)!),stop).every(x=>x.supported)).toBe(true)
  }
 })
 it('tracks treads, landings and the sloping exit mat through the whole descent',()=>{
  // An arena dug into the ground: its teams still come down from the concourse.
  const p=makePreset(12),l=solve(p),stop=planTours(p,l).flatMap(t=>t.stops).find(x=>x.id==='walkout')!
  expect(stop.descent?.flights.length).toBeGreaterThan(0)
  const d=l.decks.find(d=>d.key===stop.target)!
  const points=check(walkout({p,l,q:2,image:()=>undefined},d),stop)
  expect(points.every(x=>x.supported)).toBe(true)
 })
})
