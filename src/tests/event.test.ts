import {describe,expect,it} from 'vitest'
import {makePreset,resizeBowlToSport,setSport} from '../model/presets'
import {readProject,sports,type EventLayout,type Sport} from '../model/project'
import {solve} from '../engine/layout'
import {maxXAtZ,maxZAtX} from '../engine/event'
import {eventFloorSeats} from '../geometry/event'
import {current,edit,replace,resetSelection,select} from '../app/store'

const allSports=Object.keys(sports) as Sport[]

function snapshotDims(l:ReturnType<typeof solve>){
 return {
  a:l.plan.a,b:l.plan.b,radius:l.plan.radius,ellipse:l.plan.ellipse,
  total:l.total,bySide:l.bySide,footprint:l.footprint,height:l.height,maxDepth:l.maxDepth,maxSeatY:l.maxSeatY,
 }
}

function assertSeatsInsideBowl(p:ReturnType<typeof makePreset>,l:ReturnType<typeof solve>){
 const {matrices,count}=eventFloorSeats(l.event,p.seating.pattern.primary,p.seating.pattern.secondary)
 expect(count).toBe(l.event.floorSeats)
 let outside=0,onCourt=0
 for(let i=0;i<count;i++){
  const x=matrices[i*16+12],y=matrices[i*16+13],z=matrices[i*16+14]
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))outside++
  if(Math.abs(x)>=maxXAtZ(l.plan,z)||Math.abs(z)>=maxZAtX(l.plan,x))outside++
  if(l.event.apronW>0&&l.event.apronL>0){
   if(Math.abs(x)<l.event.apronW/2&&Math.abs(z-l.event.centerZ)<l.event.apronL/2)onCourt++
  }
 }
 expect(outside).toBe(0)
 expect(onCourt).toBe(0)
}

describe('fixed stadium dimensions across playing surface changes',()=>{
 it.each([
  ['Harbor Park (Soccer)',0],
  ['Monument Field (Football)',6],
  ['Summit Park (Athletics Ellipse)',10],
  ['The Foundry (Basketball Arena)',11],
 ] as const)('%s keeps identical stadium dimensions for every sport',(_,presetIndex)=>{
  const p=makePreset(presetIndex)
  const baseline=snapshotDims(solve(p))
  for(const kind of allSports){
   setSport(p,kind)
   const next=solve(p)
   expect(snapshotDims(next)).toEqual(baseline)
  }
 })

 it('keeps stadium dimensions fixed when editing surface length, width, runoff or resetting pitch',()=>{
  const p=makePreset(6)
  replace(p,{initial:true})
  const baseline=snapshotDims(current().layout)
  edit('Surface dimensions',draft=>{draft.sport.length=28.65;draft.sport.width=15.24;draft.sport.runoff=2},false)
  expect(snapshotDims(current().layout)).toEqual(baseline)
  select('pitch')
  resetSelection()
  expect(snapshotDims(current().layout)).toEqual(baseline)
 })

 it('preserves legacy saved projects without floor/event fields and keeps dimensions fixed on sport switch',()=>{
  const raw=JSON.parse(JSON.stringify(makePreset(0)))
  delete raw.layout.floor
  delete raw.sport.event
  const p=readProject(raw)
  const baseline=snapshotDims(solve(p))
  setSport(p,'Basketball · NBA')
  expect(snapshotDims(solve(p))).toEqual(baseline)
 })

 it('only resizes the stadium bowl when explicitly requested',()=>{
  const p=makePreset(0)
  const before=solve(p).footprint
  setSport(p,'Basketball · NBA')
  expect(solve(p).footprint).toBe(before)
  resizeBowlToSport(p)
  expect(solve(p).footprint).toBeLessThan(before*.5)
 })
})

describe('Final Four & stadium court conversions',()=>{
 it('reorganizes a football stadium for Final Four basketball with raised court and temporary risers',()=>{
  const p=makePreset(6) // Monument Field (NFL)
  setSport(p,'Basketball · NBA')
  const l=solve(p),ev=l.event
  expect(l.warnings).toEqual([])
  expect(ev.active).toBe(true)
  expect(ev.config.layout).toBe('Center bowl')
  expect(ev.turfCover).toBe(true)
  expect(ev.platformH).toBeCloseTo(.76,2)
  expect(ev.risers.length).toBeGreaterThanOrEqual(4)
  expect(ev.floorSeats).toBeGreaterThan(5000)
  expect(ev.blockedBowlSeats).toBe(0)
  expect(ev.eventCapacity).toBe(l.total+ev.floorSeats)
  assertSeatsInsideBowl(p,l)
 })

 it('supports half-stadium arena conversion with acoustic divider curtain and rear bowl masking',()=>{
  const p=makePreset(0) // Harbor Park
  setSport(p,'Basketball · NBA')
  p.sport.event={...p.sport.event!,layout:'Half-stadium',drapes:true,risers:true}
  const l=solve(p),ev=l.event
  expect(ev.drape).toBeDefined()
  expect(ev.centerZ).toBeGreaterThan(10)
  expect(ev.blockedBowlSeats).toBeGreaterThan(l.total*.25)
  expect(ev.blockedParts).toContain('east')
  expect(ev.floorSeats).toBeGreaterThan(1500)
  for(const r of ev.risers)expect(r.z).toBeGreaterThan(ev.drape!.z)
  assertSeatsInsideBowl(p,l)
 })

 it('builds stadium boxing with raised ring, entrance ramp, lighting rig and ringside floor seating',()=>{
  const p=makePreset(0)
  setSport(p,'Boxing')
  const l=solve(p),ev=l.event
  expect(ev.active).toBe(true)
  expect(ev.platformH).toBeGreaterThan(1)
  expect(ev.entranceRamp).toBeDefined()
  expect(ev.overheadRig).toBeDefined()
  expect(ev.floorSeats).toBeGreaterThan(4000)
  assertSeatsInsideBowl(p,l)
 })

 it('scales oversized field sports to fit inside a compact arena without expanding it',()=>{
  const p=makePreset(11) // The Foundry (Basketball arena)
  const baseline=snapshotDims(solve(p))
  setSport(p,'Soccer')
  const l=solve(p)
  expect(snapshotDims(l)).toEqual(baseline)
  expect(l.event.fitted).toBe(true)
  expect(l.event.surfaceLength).toBeLessThan(l.plan.a*2)
  expect(l.event.surfaceWidth).toBeLessThan(l.plan.b*2)
  expect(l.warnings.length).toBe(1)
 })
})

describe('stadium concert reorganizations',()=>{
 it.each(['End stage','Center 360°','Half-stadium','Festival GA'] as EventLayout[])('builds valid %s concert layout inside a large stadium',layout=>{
  const p=makePreset(0) // Harbor Park
  setSport(p,'Concert')
  p.sport.event={...p.sport.event!,layout,risers:layout!=='Festival GA',catwalk:true,drapes:layout!=='Center 360°',towers:true}
  const l=solve(p),ev=l.event
  expect(l.warnings).toEqual([])
  expect(ev.active).toBe(true)
  expect(ev.turfCover).toBe(true)
  expect(ev.stage).toBeDefined()
  expect(ev.foh).toBeDefined()
  expect(ev.standing.length).toBeGreaterThan(0)
  expect(ev.delayTowers.length).toBeGreaterThanOrEqual(2)
  for(const t of ev.delayTowers){
   expect(Math.abs(t.x)).toBeLessThan(maxXAtZ(l.plan,t.z))
   expect(Math.abs(t.z)).toBeLessThan(maxZAtX(l.plan,t.x))
  }
  if(layout==='Center 360°'){
   expect(ev.stage!.kind).toBe('center')
   expect(ev.blockedBowlSeats).toBe(0)
   expect(ev.drape).toBeUndefined()
  }else{
   expect(ev.stage!.kind).toBe('end')
   expect(ev.drape).toBeDefined()
   expect(ev.blockedBowlSeats).toBeGreaterThan(0)
  }
  if(layout==='Festival GA'){
   expect(ev.floorSeats).toBe(0)
   expect(ev.standingCapacity).toBeGreaterThan(8000)
  }else{
   expect(ev.floorSeats).toBeGreaterThan(1500)
   assertSeatsInsideBowl(p,l)
  }
 })

 it('gives Center 360° higher event capacity than Half-stadium in the same venue',()=>{
  const a=makePreset(6),b=makePreset(6)
  setSport(a,'Concert');a.sport.event={...a.sport.event!,layout:'Center 360°',drapes:false}
  setSport(b,'Concert');b.sport.event={...b.sport.event!,layout:'Half-stadium',drapes:true}
  expect(solve(a).event.eventCapacity).toBeGreaterThan(solve(b).event.eventCapacity)
 })
})
