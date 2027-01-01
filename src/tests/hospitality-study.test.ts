import {describe,expect,it} from 'vitest'
import {solve} from '../engine/layout'
import {hospitalityStudy} from '../engine/hospitality-study'
import {suiteSection,suiteSlab} from '../engine/suite-section'
import {arc,flat} from '../engine/plan'
import {walkSlab} from '../engine/walk-section'
import {briefFor} from '../interiors/brief'
import {makePreset,templates} from '../model/presets'
import {readProject} from '../model/project'

function warehouse(){
 const p=makePreset(0)
 for(const [key,s] of Object.entries(p.stands))s.suites=key==='north'
 p.stands.north.tiers[1].elevation=15
 p.suites.count=10
 p.interiors=briefFor(p)
 p.interiors.counts.suite=50
 return p
}
describe('read-only hospitality sections',()=>{
 it('stacks only on the raised stand, retaining its occupied floor and splitting its stair',()=>{
  const p=warehouse(),l=solve(p),section=suiteSection(p,l.zones[0])!
  const result=hospitalityStudy(p,l),levels=result.proposals
  expect(levels).toHaveLength(3)
  expect(result.existing).toBe(10)
  expect(result.remaining).toBe(4)
  expect(levels.reduce((sum,x)=>sum+x.count,0)).toBe(36)
  let top=section.floor.y0+section.height
  for(const level of levels){
   expect(level.side).toBe('north')
   expect(level.floor-suiteSlab).toBeCloseTo(top,8)
   top=level.floor+level.height
   expect(top).toBeLessThanOrEqual(level.limit)
   expect(level.count*p.suites.width).toBeLessThanOrEqual(level.frontage-1+1e-7)
   expect(level.landing).toBeGreaterThanOrEqual(1.8)
  }
  const link=result.links[0],decks=l.zones[0].decks
  expect(link.stops).toEqual([l.walks[decks[0].key].floor,section.floor.y0,...levels.map(x=>x.floor),l.walks[decks[1].key].floor])
  expect(link.legs).toHaveLength(link.stops.length-1)
  link.legs.forEach((leg,i)=>{
   expect(leg.drop*leg.flights).toBeCloseTo(link.stops[i+1]-link.stops[i],8)
   expect((leg.steps-1)*leg.going).toBeLessThanOrEqual(leg.run+1e-6)
  })
 })
 it('rejects a disconnected shaft and a narrow landing even with surplus height',()=>{
  const p=warehouse(),l=solve(p)
  const upper=l.walks['north:1']
  upper.bays=upper.bays.filter(x=>x.kind!=='stair')
  expect(hospitalityStudy(p,l).rejected.some(x=>x.reason==='No continuous stair')).toBe(true)
  expect(hospitalityStudy(p,l).proposals).toHaveLength(0)
  const narrow=solve(p)
  for(const w of Object.values(narrow.walks))for(const b of w.bays)if(b.kind==='stair')b.depth=100
  expect(hospitalityStudy(p,narrow).proposals).toHaveLength(0)
 })
 it('leaves the single band in place when the next storey would cross its soffit',()=>{
  const p=warehouse()
  p.stands.north.tiers[1].elevation=.85
  const result=hospitalityStudy(p,solve(p))
  expect(result.remaining).toBe(40)
  expect(result.rejected[0].reason).toBe('Insufficient headroom')
 })
 it('never interprets requested guests as rooms or counts the same demand on both axes',()=>{
  const p=warehouse()
  p.interiors!.counts.suite=11
  const result=hospitalityStudy(p,solve(p))
  expect(result.proposals.map(x=>x.count)).toEqual([1])
  p.interiors!.counts.suite=2
  expect(hospitalityStudy(p,solve(p))).toMatchObject({existing:10,requested:2,remaining:0,proposals:[]})
 })
 it('removes the study floor when any lower shaft segment is missing',()=>{
  const p=warehouse(),l=solve(p),w=l.walks['north:0']
  w.bays=w.bays.filter(b=>b.kind!=='stair')
  const result=hospitalityStudy(p,l)
  expect(result.links).toHaveLength(0)
  expect(result.proposals).toHaveLength(0)
  expect(result.rejected[0].reason).toBe('No continuous stair')
 })
 it('uses only the occupied prefix of a stack when the last floor is partially filled',()=>{
  const p=warehouse()
  p.interiors!.counts.suite=23
  const l=solve(p),study=hospitalityStudy(p,l)
  expect(study.proposals.map(b=>b.count)).toEqual([12,1])
  expect(study.links[0].stops).toHaveLength(5)
  expect(study.links[0].stops.at(-1)).toBe(l.walks['north:1'].floor)
 })
 it('rejects a floor that would enter a reserved public concourse',()=>{
  const p=warehouse(),l=solve(p),w=l.walks['north:0']
  w.soffit.outer=20
  expect(hospitalityStudy(p,l)).toMatchObject({proposals:[],rejected:[{reason:'Concourse overlap'}]})
 })
 it('uses the local glazing arc and rear row along both sides of a measured bowl',()=>{
  const p=makePreset(23),l=solve(p),study=hospitalityStudy(p,l)
  expect(study.proposals.map(x=>x.side)).toEqual(['north','south'])
  for(const b of study.proposals){
   const z=l.zones.find(z=>z.part===b.side)!,d=z.decks[b.level],upper=z.decks[b.level+1]
   expect(b.front-b.balcony).toBeGreaterThanOrEqual(d.back.d0-1e-6)
   expect(b.back-b.front).toBeCloseTo(p.suites.depth,8)
   expect(b.frontage).toBeCloseTo(arc(l.plan,b.side,flat(b.front,b.floor)).length,8)
   expect(b.floor+b.height).toBeLessThanOrEqual(l.walks[upper.key].floor-walkSlab)
   expect(study.links.some(x=>x.side===b.side&&x.stops.includes(b.floor))).toBe(true)
  }
 })
 it('keeps the SoFi overlook free and derives no floors from the number of suite products',()=>{
  const p=makePreset(21),l=solve(p),study=hospitalityStudy(p,l)
  expect(study.existing).toBe(34)
  expect(study.requested).toBe(260)
  expect(study.rejected.some(x=>x.level===0&&x.reason==='Concourse overlap')).toBe(true)
  expect(study.proposals.every(x=>x.level>0)).toBe(true)
  expect(study.proposals.length).toBeGreaterThan(0)
 })
 it('leaves a storey alone that floors of suites already fill',()=>{
  const p=makePreset(24)
  expect(hospitalityStudy(p,solve(p)).proposals).toEqual([])
 })
 it('reconciles all presets after reopening without changing the live layout or inferring measured levels',()=>{
  for(let i=0;i<templates.length;i++){
   const p=makePreset(i),l=solve(p),saved=JSON.stringify(p),fit=JSON.stringify(l.interiors)
   const study=hospitalityStudy(p,l),reopened=readProject(JSON.parse(saved))
   expect(hospitalityStudy(reopened,solve(reopened)),p.name).toEqual(study)
   expect(JSON.stringify(p)).toBe(saved)
   expect(JSON.stringify(l.interiors)).toBe(fit)
   expect(study.existing).toBe(l.suites)
   expect(study.proposals.reduce((n,x)=>n+x.count,study.remaining)).toBe(Math.max(0,study.requested-l.suites))
   expect(study.unknownFloors).toBe(!!l.plan.venue)
   if(!p.suites.enabled)expect(study.proposals).toHaveLength(0)
  }
 })
})
