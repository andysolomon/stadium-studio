import {beforeEach,describe,expect,it} from 'vitest'
import {BoxGeometry,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial} from 'three'
import {current,edit,metricsStore,replace,setSeat,workspace} from '../app/store'
import {
 adjustSeat,changeVisit,chooseBowl,chooseRoom,chooseSuite,compareView,enterRoom,enterSuite,flyIn,goVisit,guidedVisit,
 leaveVisit,pinView,setPosture,sitBalcony,startVisit,switchRoomLights,visitBack,visitProject,visitWalk,
} from '../app/visit'
import {mix} from '../audio/ambience'
import {getSeat,solve} from '../engine/layout'
import {makePreset,templates} from '../model/presets'
import {arrival,flightBounds,flightClear} from '../render/arrival'
import {interiorNear} from '../render/cameras'
import type {Item} from '../render/model'
import {tourPose} from '../render/tour'
import {planTours} from '../render/tours'
import {
 comparePair,cornerPose,crossesRail,planVisit,roomLights,samePoint,viewpoint,visitPoint,visitPose,visitRoom,visitSuite,
} from '../render/visit'

const visit=()=>current().visit!
function open(i=5){
 replace(makePreset(i),{initial:true})
 workspace('Explore')
 startVisit()
}
beforeEach(()=>{metricsStore.setState({webgl:'available'})})

describe('visiting the actual design',()=>{
 it.each(templates.map((t,i)=>[t.name,i] as const))('%s has usable destinations at both aspect ratios',(_,i)=>{
  open(i)
  const {project:p,layout:l}=current(),{plan}=visit()
  expect(plan.places).toEqual(expect.arrayContaining(['overview','gate','field','seat']))
  expect(plan.places.includes('club')).toBe(!!plan.rooms.length)
  expect(plan.places.includes('balcony')).toBe(!!plan.suites.length)
  const check=()=>{
   for(const aspect of [.46,1.8]){
    const {position,target,fov}=visitPose(p,l,visit(),aspect,1.15,1.68)
    expect([...position,...target,fov].every(Number.isFinite)).toBe(true)
    expect(position.distanceTo(target)).toBeGreaterThan(.25)
   }
  }
  for(const place of plan.places){goVisit(place);check()}
  expect(getSeat(p,l,visit().seat!)).toBeDefined()
  for(const [index,room] of plan.rooms.entries()){
   chooseRoom(index)
   expect(visitRoom(visit())).toBe(room)
   expect(l.walks[room.deck].bays[room.bay].kind).toBe(room.kind)
   for(const mode of ['view','door','inside'] as const){enterRoom(mode);check()}
  }
  for(const [index,s] of plan.suites.entries()){
   chooseSuite(index)
   expect(visitSuite(visit())).toBe(s)
   enterSuite('suite');check()
   for(const mode of ['door','inside'] as const){
    enterSuite(mode);check()
    const eye=visitPose(p,l,visit(),1.7,1.15,1.68).position
    expect(eye.y).toBeGreaterThan(s.room.floor)
    expect(eye.y).toBeLessThan(s.room.floor+s.room.height)
    for(const {point,normal} of s.room.ends)expect(normal.dot(eye.clone().sub(point))).toBeGreaterThan(0)
   }
   enterSuite('view')
   const row=s.rows.length-1,chair=s.rows[row].length-1
   sitBalcony(row,chair)
   const at=visitPoint(p,l,visit(),viewpoint(visit())!)
   expect(at.position).toMatchObject({x:s.rows[row][chair].x,y:s.rows[row][chair].y,z:s.rows[row][chair].z})
  }
 })
 it('lets a visitor try a seat mosaic and remove the roof without editing either',()=>{
  open()
  const {project,layout}=current()
  const original=structuredClone(project)
  changeVisit({lettering:true,crowd:true})
  const preview=visitProject(current())
  const north=layout.decks.findLast(d=>d.part==='north'&&d.count)!
  expect(preview.seating.overrides[north.key]).toMatchObject({kind:'Lettering',text:'PORT UNION'})
  expect(preview.crowd.enabled).toBe(true)
  chooseBowl()
  expect(visit().mode).toBe('picking')
  expect(visitProject(current()).crowd.enabled).toBe(false)
  visitBack()
  expect(visit().mode).toBe('view')
  expect(visitProject(current()).crowd.enabled).toBe(true)
  changeVisit({lettering:false})
  expect(visitProject(current()).seating).toBe(project.seating)
  expect(project).toEqual(original)
 })
 it('does not invent premium rooms, a tunnel or a flight over an enclosed arena',()=>{
  open(16)
  expect(visit().plan.names.gate).toBe('Arrival')
  expect(visit().plan.places).not.toContain('balcony')
  expect(visit().plan.places).not.toContain('club')
  goVisit('gate');visitWalk()
  expect(visit().mode).toBe('view')
  open(11)
  flyIn()
  expect(visit().place).toBe('overview')
  const p=makePreset(5)
  p.hidden=['seats','suites','concourse','facade','pitch']
  const l=solve(p)
  const plan=planVisit(p,l,planTours(p,l))
  expect(plan.places).toEqual(['overview'])
  expect(plan.flight).toBe(false)
 })
 it('keeps the editor, bowl capacity and undo stack intact even when switching seats and light',()=>{
  open()
  leaveVisit()
  edit('New name',p=>{p.name='Visit test'},false)
  const seat={part:'south' as const,level:0,row:3,index:5}
  setSeat(seat)
  const before=current(),original=structuredClone(before.project)
  startVisit()
  expect(visit()).toMatchObject({place:'seat',mode:'seated',seat})
  adjustSeat('index',1);pinView();goVisit('club');enterRoom('inside')
  switchRoomLights();changeVisit({light:'Night',crowd:true,lettering:true})
  expect(visitProject(current()).lighting.preset).toBe('Night')
  visitWalk();visitBack()
  expect(visit().mode).toBe('inside')
  visitBack()
  expect(roomLights(visit())).toBe(false)
  chooseRoom(1);expect(roomLights(visit())).toBe(true)
  chooseRoom(0);expect(roomLights(visit())).toBe(false)
  goVisit('balcony');sitBalcony(0,0);setPosture('standing')
  expect(current().layout.total).toBe(before.layout.total)
  leaveVisit()
  const after=current()
  expect(after.visit).toBeUndefined()
  expect(after.project).toEqual(original)
  expect(visitProject(after)).toBe(before.project)
  for(const k of ['command','selected','panels','tool','seat','revision','layout','undo','redo','dirty'] as const)expect(after[k]).toBe(before[k])
 })
 it('discards old addresses after an edit and hands off to a real guided route',()=>{
  open()
  goVisit('balcony');sitBalcony(0,0);pinView()
  edit('Remove balconies',p=>{p.suites.seats=0},false)
  expect(current().visit).toBeUndefined()
  startVisit()
  expect(visit().pin).toBeUndefined()
  expect(visit().plan.places).not.toContain('balcony')
  guidedVisit('visit')
  expect(current().visit).toBeUndefined()
  expect(current().tour?.stop).toBe('gate')
 })
 it('remembers table lamps by suite, separate from club lights, and returns to the cutaway',()=>{
  open()
  chooseSuite(0);enterSuite('suite');switchRoomLights()
  enterSuite('door');visitWalk();visitBack()
  expect(visit().mode).toBe('door')
  expect(roomLights(visit())).toBe(false)
  chooseSuite(1)
  expect(visit().mode).toBe('door')
  expect(roomLights(visit())).toBe(true)
  chooseRoom(0)
  expect(roomLights(visit())).toBe(true)
  chooseSuite(0);enterSuite('suite')
  expect(roomLights(visit())).toBe(false)
  adjustSeat('index',1);sitBalcony(0,visit().chair)
  expect(visit()).toMatchObject({mode:'seated',chair:1})
  visitBack();expect(visit().mode).toBe('suite')
  visitBack();expect(visit().mode).toBe('view')
 })
 it('reframes an edited two-row balcony and keeps the row in its pinned address',()=>{
  const p=makePreset(5)
  p.suites.balcony=3;p.suites.seats=18
  replace(p,{initial:true});workspace('Explore');startVisit();goVisit('balcony')
  const suite=visitSuite(visit())!,first=visit().take
  expect(suite.rows).toHaveLength(2)
  adjustSeat('row',1)
  expect(visit().take).toBeGreaterThan(first)
  sitBalcony(visit().row,0);pinView()
  expect(visit().pin).toMatchObject({row:1,chair:0})
  adjustSeat('row',-1);compareView()
  const [a,b]=comparePair(current().project,current().layout,visit(),1.15,1.68)!
  expect(a.position.distanceTo(b.position)).toBeGreaterThan(.5)
 })
 it('compares eye heights at one address, or the same height at two addresses',()=>{
  open()
  const {project:p,layout:l}=current()
  const compare=()=>comparePair(p,l,visit(),1.15,1.68)!
  goVisit('balcony');sitBalcony(0,0);compareView()
  const [low,high]=compare()
  expect(high.position.clone().sub(low.position).length()).toBeCloseTo(.53)
  expect(samePoint(low.where,high.where)).toBe(true)
  const suite=visitSuite(visit())!
  expect(crossesRail(p,l,suite,low.position)).toBe(true)
  expect(crossesRail(p,l,suite,high.position)).toBe(false)
  visitBack()
  expect(visit().mode).toBe('seated')
  pinView();goVisit('seat');setPosture('standing');compareView()
  const [a,b]=compare()
  expect(samePoint(low.where,a.where)).toBe(true)
  expect(b.where.place).toBe('seat')
  expect(a.height).toBe(b.height)
  expect(a.height).toBe(1.68)
  expect(a.position.distanceTo(b.position)).toBeGreaterThan(1)
 })
 it('keeps sound optional and muffles a crowd indoors',()=>{
  open()
  expect(visit().sound).toBe(false)
  changeVisit({crowd:true});goVisit('field')
  const field=mix(visit(),.8)
  goVisit('club')
  expect(mix(visit(),.8).frequency).toBeLessThan(field.frequency)
  expect(mix(visit(),.8).terraces).toBeLessThan(field.terraces)
  expect(mix(visit(),0).terraces).toBe(0)
  changeVisit({crowd:false})
  expect(mix(visit(),1).terraces).toBe(0)
 })
})

describe('arrival through the roof opening',()=>{
 it('grounds the entrance and the start of the flight on the visible walk surface',()=>{
  open()
  goVisit('gate')
  const {project:p,layout:l}=current(),v=visit(),gate=v.plan.gate!
  const {position}=tourPose(gate,gate.hold,1.6)
  const slab=new Mesh(new BoxGeometry(3,.2,3),new MeshBasicMaterial())
  slab.position.set(position.x,-.44,position.z)
  const items=[{mesh:slab,tag:{name:'Paving',layer:'site',target:'site',finish:'stone'}}] as Item[]
  const at=()=>visitPose(p,l,v,1.6,1.15,1.68,{items,height:800}).position
  expect(at().y).toBeCloseTo(gate.streetEye!-.34)
  expect(arrival(p,l,gate,1.6,items).shots[0].position).toEqual(at())
  slab.visible=false
  expect(at().y).toBeCloseTo(gate.streetEye!-.67)
  expect(tourPose(gate,gate.hold,1.6).position).toEqual(position)
  slab.geometry.dispose();slab.material.dispose()
 })
 it('encloses the moving camera and the corners of its near plane between frames',()=>{
  open()
  const {project:p,layout:l}=current(),{gate}=visit().plan
  for(const aspect of [.46,1,2.4]){
   const path=arrival(p,l,gate!,aspect),boxes=flightBounds(path,aspect)
   expect(tourPose(path,0,aspect).position.distanceTo(tourPose(gate!,gate!.hold,aspect).position)).toBeLessThan(.0001)
   expect(tourPose(path,1,aspect).position.distanceTo(cornerPose(p,aspect).position)).toBeLessThan(.0001)
   let covered=0
   for(let i=0;i<=1200;i++){
    const {position,fov}=tourPose(path,i/1200,aspect),dy=interiorNear*Math.tan(fov*Math.PI/360)
    const r=Math.hypot(interiorNear,dy,dy*aspect)
    if(boxes.some(b=>b.containsPoint(position.clone().addScalar(r))&&b.containsPoint(position.clone().addScalar(-r))))covered++
   }
   expect(covered).toBe(1201)
  }
 })
 it('checks transformed triangles and individual seat instances, including obstacles between keyframes',()=>{
  open()
  const {project:p,layout:l}=current()
  const path=arrival(p,l,visit().plan.gate!,1.6),at=tourPose(path,.4321,1.6).position
  const geometry=new BoxGeometry(.08,.08,.08),material=new MeshBasicMaterial()
  const mesh=new Mesh(geometry,material),chairs=new InstancedMesh(geometry,material,2)
  const item=(mesh:Item['mesh']):Item=>({mesh,tag:{name:'Test',layer:'structure',target:'structure',finish:'stone'}})
  mesh.position.copy(at);mesh.updateMatrixWorld()
  expect(flightClear(path,1.6,[item(mesh)])).toBe(false)
  mesh.visible=false
  chairs.position.copy(at);chairs.updateMatrixWorld()
  chairs.setMatrixAt(0,new Matrix4().makeTranslation(300,0,0))
  chairs.setMatrixAt(1,new Matrix4().makeTranslation(-300,0,0))
  expect(flightClear(path,1.6,[item(mesh),item(chairs)])).toBe(true)
  chairs.setMatrixAt(1,new Matrix4())
  expect(flightClear(path,1.6,[item(chairs)])).toBe(false)
  expect(flightClear(path,NaN,[])).toBe(false)
  chairs.dispose();geometry.dispose();material.dispose()
 })
})
