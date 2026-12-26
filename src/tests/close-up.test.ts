import {beforeEach,describe,expect,it} from 'vitest'
import {Box3,Vector3} from 'three'
import {lightInside,roamProject} from '../app/roam'
import {changeTool,current,edit,metricsStore,replace,set,toursFor,workspace} from '../app/store'
import {endTour,goToStop,startTour} from '../app/tour'
import {chooseRoom,goVisit,startVisit} from '../app/visit'
import {solve} from '../engine/layout'
import {accentLight,concourse} from '../geometry/concourse'
import type {Context,Part} from '../geometry/types'
import {makePreset,templates} from '../model/presets'
import {closeUp,onSite,walkInRooms} from '../render/close-up'
import {visitRoom,visitSuite} from '../render/visit'
import {prefsStore,setPrefs} from '../ui/preferences'
import {rooms} from '../workers/rooms'

function open(i=5){replace(makePreset(i),{initial:true});workspace('Explore')}
beforeEach(()=>{
 metricsStore.setState({webgl:'available'})
 setPrefs({skyInside:true,mapInside:true})
})

describe('what someone inside is close to',()=>{
 it('is the furnished room of the tour stop, the same object for as long as the stop lasts',()=>{
  open()
  const route=toursFor(current()).find(r=>r.id==='rooms')!
  set({route:route.id});startTour()
  for(const stop of route.stops){
   goToStop(stop.id)
   const view=closeUp(current()),bay=stop.room&&current().layout.walks[stop.room.deck].bays[stop.room.bay]
   expect(!!view!.room).toBe(!!bay&&['lounge','shop'].includes(bay.kind))
   // A new object would rebuild the room on every frame.
   expect(closeUp(current())!.room).toBe(view!.room)
   if(stop.id==='suite')expect(view!.suites).toContain(view!.suite)
   else expect(view!.suite).toBeUndefined()
   expect(view).toMatchObject({lit:true,cut:false})
  }
  expect(route.stops.some(s=>s.id==='suite')).toBe(true)
  endTour()
  expect(closeUp(current())).toBeUndefined()
 })
 it('is whatever a visit has chosen',()=>{
  open();startVisit()
  goVisit('club');chooseRoom(1)
  const v=()=>current().visit!
  expect(closeUp(current())!.room).toBe(visitRoom(v()))
  expect(closeUp(current())!.cut).toBe(true)
  goVisit('balcony')
  expect(closeUp(current())!.suite).toBe(visitSuite(v()))
 })
 it('counts as on site with the walking tools, a tour or a visit, and not from outside or in Design',()=>{
  open()
  expect(onSite(current())).toBe(false)
  for(const tool of ['Walk','Fly','Seat'] as const){changeTool(tool);expect(onSite(current()),tool).toBe(true)}
  changeTool('Tour');expect(onSite(current())).toBe(false)
  startTour();expect(onSite(current())).toBe(true)
  endTour();changeTool('Orbit');expect(onSite(current())).toBe(false)
  startVisit();expect(onSite(current())).toBe(true)
  open();changeTool('Walk');workspace('Design')
  expect(onSite(current())).toBe(false)
 })
})

describe('rooms to walk into',()=>{
 it.each(templates.map((t,i)=>[t.name,i] as const))('%s knows which room someone stands in',(_,i)=>{
  const l=solve(makePreset(i)),list=walkInRooms(l)
  const all=l.decks.flatMap(d=>{const w=l.walks[d.key];return w?.hosts&&w.accessible?w.bays.filter(b=>b.kind==='lounge'||b.kind==='shop'):[]})
  expect(list).toHaveLength(all.length)
  expect(walkInRooms(l)).toBe(list)
  for(const room of list){
   const {front,inward,floor,height}=roomOf(room),eye=front.clone().addScaledVector(inward,1).setY(floor+1.6)
   expect(list.filter(r=>r.holds(eye))).toEqual([room])
   // Outside the door, and on the floors above and below.
   expect(room.holds(front.clone().addScaledVector(inward,-1).setY(floor+1.6))).toBe(false)
   expect(room.holds(eye.clone().setY(floor+height+.1))).toBe(false)
   expect(room.holds(eye.clone().setY(floor-.1))).toBe(false)
  }
 })
})
const roomOf=(r:ReturnType<typeof walkInRooms>[number])=>r.view as unknown as {front:Vector3;inward:Vector3;floor:number;height:number}

describe('the light inside',()=>{
 it('swaps a studio backdrop for daylight on foot, on screen only',()=>{
  open()
  for(const preset of ['Studio','Gallery'] as const){
   edit('Light',p=>{p.lighting.preset=preset})
   const {project}=current()
   changeTool('Orbit');expect(roamProject(current())).toBe(project)
   for(const tool of ['Walk','Fly','Seat'] as const){
    changeTool(tool)
    expect(roamProject(current()).lighting.preset).toBe('Daylight')
    expect(current().project).toBe(project)
   }
   setPrefs({skyInside:false});expect(roamProject(current())).toBe(project)
   setPrefs({skyInside:true});changeTool('Orbit')
  }
 })
 it('leaves a chosen time of day and a city sky alone',()=>{
  open();changeTool('Walk')
  edit('Light',p=>{p.lighting.preset='Sunset'})
  expect(roamProject(current())).toBe(current().project)
  edit('Light',p=>{p.lighting.preset='Studio'})
  edit('Site',p=>{p.site.kind='Downtown'})
  expect(lightInside(current())).toBe('Studio')
  expect(prefsStore.getState().skyInside).toBe(true)
 })
})

describe('furnishing the clubs and shops of a concourse',()=>{
 const p=makePreset(5),l=solve(p),c:Context={p,l,q:2,image:()=>undefined}
 const at=l.decks.filter(d=>walkInRooms(l).some(r=>r.deck===d.key))
 const size=(parts:Part[])=>parts.reduce((n,x)=>n+x.geometry.getAttribute('position').count,0)
 const box=(parts:Part[])=>parts.reduce((b,x)=>{x.geometry.computeBoundingBox();return b.union(x.geometry.boundingBox!)},new Box3())
 it('adds a batch of its own only when asked, so exports and the Roblox build stay as they were',()=>{
  expect(at.length).toBeGreaterThan(0)
  for(const d of at){
   const plain=concourse(c,d),close=concourse({...c,close:true},d)
   expect(plain.some(x=>x.closeRoom||x.visitRoom)).toBe(false)
   expect(close.some(x=>x.closeRoom)).toBe(true)
   expect(size(close)).toBeGreaterThan(size(plain))
   // Nothing reaches past the concourse the rooms belong to.
   expect(box(plain).expandByScalar(.05).containsBox(box(close.filter(x=>x.closeRoom)))).toBe(true)
   // From across the bowl the concourse is drawn as before.
   expect(concourse({...c,close:true},d,true).some(x=>x.closeRoom)).toBe(false)
  }
 })
 it('leaves the one room with its own light switch out of the shared batch',()=>{
  const d=at[0],bay=walkInRooms(l).find(r=>r.deck===d.key)!,index=l.walks[d.key].bays.findIndex(b=>['lounge','shop'].includes(b.kind))
  expect(bay).toBeDefined()
  const both=concourse({...c,close:true},d,false,index),all=concourse({...c,close:true},d)
  expect(both.some(x=>x.visitRoom)).toBe(true)
  expect(size(both.filter(x=>x.closeRoom))).toBeLessThan(size(all.filter(x=>x.closeRoom)))
 })
 it('is what the background worker draws',()=>{
  const ask=rooms()
  ask({scene:{p,l,q:2}} as Parameters<typeof ask>[0])
  const {answer}=ask({key:at[0].key,id:'1',full:true} as Parameters<typeof ask>[0])
  expect(JSON.stringify(answer,(_,v)=>ArrayBuffer.isView(v)?undefined:v)).toContain('closeRoom')
 })
 it('warms the light without washing it out',()=>{for(const v of accentLight)expect(v).toBeGreaterThan(.9)})
})
