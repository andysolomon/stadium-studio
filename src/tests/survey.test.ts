import {describe,expect,it} from 'vitest'
import {makePreset,templates} from '../model/presets'
import {corners,readProject,sides} from '../model/project'
import {solve} from '../engine/layout'
import {makePlan,point,rowLimit,sample,wallTop,flat} from '../engine/plan'
import {around,survey,surveyIds} from '../survey/rings'

const venues=templates.flatMap((t,i)=>t.survey?[[t.name,i,t.survey] as const]:[])
const named=(id:string)=>makePreset(venues.find(v=>v[2]===id)![1])

describe('surveyed venues',()=>{
 it('has one preset for every survey',()=>expect(venues.map(v=>v[2]).sort()).toEqual([...surveyIds].sort()))

 it.each(venues)('%s lands within 7% of its published capacity',(_,i)=>{
  const p=makePreset(i),l=solve(p)
  expect([...l.warnings]).toEqual([])
  expect(Math.abs(l.total/p.layout.target-1)).toBeLessThan(.07)
 })

 it.each(venues)('%s keeps its rings in order all the way round',(_,_i,id)=>{
  const s=survey(id)
  for(let deg=0;deg<360;deg++){
   const t=deg*Math.PI/180
   expect(around(s.front,t)).toBeGreaterThanOrEqual(-.2)
   expect(around(s.outer,t)-around(s.front,t)).toBeGreaterThan(8)
   if(s.rim)expect(around(s.rim,t)).toBeLessThanOrEqual(around(s.outer,t))
  }
 })

 it.each(venues)('%s closes the circuit between neighbouring parts',(_,i)=>{
  const {plan}=solve(makePreset(i))
  for(const [j,side] of sides.entries())for(const d of [0,20]){
   const a=point(plan,side,1,d),b=point(plan,corners[j],0,d)
   expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeLessThan(.01)
  }
 })

 it('puts the outer wall of Arrowhead on the scan',()=>{
  const l=solve(named('arrowhead')),s=survey('arrowhead'),fit=l.plan.survey!
  const wall=point(l.plan,'north',.5,fit.wall[0])
  expect(-wall.x).toBeCloseTo(s.b+around(s.outer,0),1)
  expect(wall.z).toBeCloseTo(0,5)
 })

 it('drops rows where the measured rim comes in, and holds anything behind them below the wall',()=>{
  const l=solve(named('hardrock')),upper=(part:string)=>l.decks.find(d=>d.key===part+':2')!
  expect(rowLimit(l.plan,'ne',.5)).toBeLessThan(rowLimit(l.plan,'north',.5)-20)
  expect(upper('ne').count).toBeLessThan(upper('north').count/3)
  expect(sample(l.plan,'ne',.5,flat(80,60)).y).toBeCloseTo(wallTop(l.plan,'ne',.5),5)
 })

 it('gives Tottenham one South Stand tier that stands clear of three-tier neighbours',()=>{
  const l=solve(named('tottenham')),of=(part:string)=>l.decks.filter(d=>d.part===part)
  expect(of('east')).toHaveLength(1)
  expect(of('north')).toHaveLength(3)
  expect(of('ne')).toHaveLength(0)
  expect(of('east')[0].back.y0).toBeGreaterThan(32)
 })

 it('survives a save, and falls back to an ellipse without its survey',()=>{
  const p=named('sofi')
  expect(readProject(JSON.parse(JSON.stringify(p))).layout.survey).toBe('sofi')
  delete p.layout.survey
  expect(makePlan(p).ellipse).toBe(true)
  expect([...solve(p).warnings].some(w=>w.includes('surveyed shape'))).toBe(true)
 })

 it('covers every seat once the Mercedes-Benz petals are shut, and fewer as they part',()=>{
  const p=named('mercedes'),cover=[0,.45,1].map(opening=>{p.roof.opening=opening;return solve(p).roofCoverage})
  expect(cover[0]).toBe(1)
  expect(cover[2]).toBeLessThan(1)
  expect(cover[1]).toBeGreaterThanOrEqual(cover[2])
 })
})
