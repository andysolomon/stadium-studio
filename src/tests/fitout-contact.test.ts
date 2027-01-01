import {describe,expect,it} from 'vitest'
import {auditFitout} from '../../scripts/fitout-audit'
import {balconyReport,balconyRows} from '../engine/balcony'
import {solve} from '../engine/layout'
import {suiteFront} from '../engine/suite-section'
import {FurniturePlan} from '../geometry/furniture'
import {walkFrame} from '../geometry/interiors'
import {Sweep} from '../geometry/surface'
import {modules,suiteRows} from '../interiors/modules'
import {suite} from '../interiors/standards'
import {makePreset} from '../model/presets'
import {readProject} from '../model/project'

describe('balcony bearings and illustrated capacity',()=>{
 it.each([0,6,10,18,19,20,21,23,24])('measures the cap and slab contacts on preset %i at both qualities',id=>{
  const p=makePreset(id),report=balconyReport(p,solve(p))
  for(const q of [1,2] as const){
   const {suite,rooms}=auditFitout(id,q)
   expect(suite.guardKnots).toBeGreaterThan(0)
   expect(suite.chairs).toBeGreaterThan(0)
   expect(suite).toMatchObject({open:0,offSlab:0,raised:0,chairs:report.illustrated,requested:report.requested})
   for(const r of rooms)expect(r).toMatchObject({floating:0,raisedRugs:0,outside:0,missingMat:0})
  }
 })
 it('fits overflow only above the two-tread threshold and preserves the brief on reload',()=>{
  const p=makePreset(0)
  p.suites.seats=20
  p.suites.balcony=modules.suite.apron-.001
  const first=solve(p),demand=first.interiors!.programme
  expect(balconyReport(p,first)).toMatchObject({twoRows:0,requested:560,illustrated:364})
  p.suites.balcony=suiteRows*suite.tread
  const saved=readProject(JSON.parse(JSON.stringify(p))),l=solve(saved)
  expect(balconyReport(saved,l)).toMatchObject({twoRows:28,requested:560,illustrated:560})
  expect(l.interiors!.programme).toEqual(demand)
  expect(l.total).toBe(first.total)
  const z=l.zones.find(z=>z.suites)!,bay=l.interiors!.rooms[z.part]!.find(r=>r.kind==='suite')!
  const rows=balconyRows(l.plan,z.part,suiteFront(z.decks[p.suites.location]),bay,p.suites.balcony,20)
  expect(rows.map(x=>x.length)).toEqual([13,7])
  const a=rows[0][6],b=rows[1][3]
  expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeCloseTo(suite.tread,6)
 })
 it.each([0,10,18,21])('keeps both rows on the emitted slab after a deep balcony edit on preset %i',id=>{
  const p=makePreset(id)
  p.suites.balcony=2.6
  p.suites.seats=20
  const report=balconyReport(p,solve(p))
  expect(report.twoRows).toBeGreaterThan(0)
  for(const q of [1,2] as const){
   expect(auditFitout(id,q,p).suite).toMatchObject({open:0,offSlab:0,raised:0,chairs:report.illustrated})
  }
 })
 it('distinguishes a shortage, hidden furniture, a missing slab and a zero request',()=>{
  const p=makePreset(18)
  expect(balconyReport(p,solve(p))).toMatchObject({requested:288,fitted:252,illustrated:252})
  p.suites.detail=false
  expect(balconyReport(p,solve(p))).toMatchObject({requested:288,fitted:252,illustrated:0})
  p.suites.detail=true
  p.suites.balcony=0
  expect(balconyReport(p,solve(p))).toMatchObject({requested:288,fitted:0,illustrated:0})
  p.suites.seats=0
  expect(balconyReport(p,solve(p)).requested).toBe(0)
 })
})

describe('hosted furniture',()=>{
 it.each([0,6,13,23])('holds a single rigid tabletop on its supports in bay %i',id=>{
  const p=makePreset(id),l=solve(p)
  const d=l.decks.find(d=>l.walks[d.key]?.bays.some(b=>b.kind==='lounge'&&(id===0||d.part.length===2)))!
  const w=l.walks[d.key],b=w.bays.find(b=>b.kind==='lounge')!
  const f=walkFrame(new Sweep(l.plan,d.part),w,b.band,b.from,b.to,b.width)
  const plan=new FurniturePlan(f,b.depth),v=b.depth/2
  plan.reserve(0,v,2,1)
  expect(plan.place(.5,v,1,1)).toBeUndefined()
  expect(plan.place(0,.1,.8,.8)).toBeUndefined()
  const table=plan.place(3,v,1.86,1.86)!
  expect(table).toBeDefined()
  expect(plan.place(3.1,v,.8,.8)).toBeUndefined()
  const a=table.point(2.4,v-.4,0),c=table.point(3.6,v+.4,0)
  expect(Math.hypot(c.x-a.x,c.z-a.z)).toBeCloseTo(Math.hypot(1.2,.8),6)
 })
 it.each([16,17])('retains supported two-sided dining in shallow pavilion %i',id=>{
  for(const q of [1,2] as const){
   const room=auditFitout(id,q).rooms.find(r=>r.kind==='buffet')!
   expect(room.seats).toBeGreaterThan(0)
   expect(room).toMatchObject({floating:0,outside:0})
  }
 })
 it('keeps the team table, board and couch on the runner and press seats on bases in Standard',()=>{
  const {rooms}=auditFitout(0,1),teams=rooms.filter(r=>r.kind==='dressing')
  // The home side's room and the visitors', on the teams' own level.
  expect(teams).toHaveLength(2)
  for(const r of teams){expect(r.dressing).toBeGreaterThan(0);expect(r.missingMat).toBe(0)}
  const press=rooms.find(r=>r.kind==='press')!
  expect(press.seats).toBeGreaterThan(0)
  expect(press).toMatchObject({feet:press.seats,outside:0,floating:0})
 })
})
