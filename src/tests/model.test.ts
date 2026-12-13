import {describe,it,expect} from 'vitest'
import {makePreset,templates,makeTier,vary,setShape} from '../model/presets'
import {newId,readProject,randomAt,shapes,sides,segments,patternFor,type Project} from '../model/project'
import {defaultWorld} from '../model/world'
import {solve,getSeat,seatAt,seatByInstance,middleSeat,navigateSeat} from '../engine/layout'
import {fitCapacity,linkGroup,relatedSides} from '../engine/capacity'
import {atDistance,arc,flat,makePlan,sample} from '../engine/plan'
import {recordFor,occupied,seatPaint,seatTable,paintInstances} from '../engine/artwork'

const copy=(p:Project)=>JSON.parse(JSON.stringify(p))
describe('project integrity',()=>{
 it('round-trips validated design data and rejects corrupt dimensions and unsafe assets',()=>{
 const p=makePreset(),raw=copy(p)
 expect(readProject(raw)).toEqual(p)
 expect(newId()).not.toBe(p.id)
 const tier=raw.stands.south.tiers[0]
 for(const invalid of [-1,0,1.7,101,NaN,Infinity,'15',null]){
 tier.rows=invalid;expect(()=>readProject(raw)).toThrow('rows')
 }
 tier.rows=21
 raw.equipment.screen='https://example.org';expect(()=>readProject(raw)).toThrow('screen')
 delete raw.equipment.screen
  for(const side of sides)raw.stands[side].enabled=false
  expect(()=>readProject(raw)).toThrow('at least one')
  })
  it('validates procedural site worlds and stays compatible with projects missing site.world',()=>{
   const p=makePreset(),raw=copy(p)
   delete raw.site.world
   const parsed=readProject(raw)
   expect(parsed.site.world).toBeUndefined()
   raw.site.kind='Generated'
   raw.site.world={...defaultWorld,streets:'Organic',water:'River',terrain:'Mountains',climate:'Winter'}
   delete raw.site.world.plazas;delete raw.site.world.open
   const withWorld=readProject(raw)
   expect(withWorld.site.world?.plazas).toBe(.08)
   expect(withWorld.site.world?.open).toBe(false)
   raw.site.world.block=10;expect(()=>readProject(raw)).toThrow('world')
   raw.site.world.block=80;raw.site.world.height=200;expect(()=>readProject(raw)).toThrow('world')
   raw.site.world.height=20;raw.site.world.streets='Diagonal';expect(()=>readProject(raw)).toThrow('world')
  })
 it.each(templates.map((recipe,k)=>[recipe.name,k] as const))('%s opens with a usable bowl and matching counts',(_,k)=>{
 const p=makePreset(k),l=solve(p)
 expect(l.warnings).toEqual([])
 expect(l.total).toBeGreaterThan(1000)
 expect(l.total).toEqual(l.decks.reduce((sum,d)=>sum+d.count,0))
 expect(l.total).toEqual(Object.values(l.bySide).reduce((sum,n)=>sum+n,0))
 expect(l.sections).toEqual(l.decks.reduce((sum,d)=>sum+d.bySection.filter(v=>v>0).length,0))
 expect(l.height).toBeGreaterThan(l.maxSeatY)
 expect(l.roofCoverage).toBeGreaterThanOrEqual(0)
 expect(l.roofCoverage).toBeLessThanOrEqual(1)
 for(const d of l.decks){
 expect(d.count).toBe(d.bySection.reduce((a,b)=>a+b,0))
 expect(d.count).toBe(d.rows.reduce((a,r)=>a+r.count,0))
 }
 })
 it('generates reproducible changes and respects locked stands',()=>{
 const p=makePreset()
 p.stands.north.locked=true
 const next=copy(p),old=structuredClone(p.stands.north)
 vary(next,'All',1739);vary(p,'All',1739)
 expect(p).toEqual(next);expect(p.stands.north).toEqual(old)
 expect(randomAt(34,1)).not.toBe(randomAt(34,2))
 })
})
describe('continuous stand geometry',()=>{
 it.each(shapes)('uses monotone arc-length coordinates for %s',shape=>{
 const p=makePreset()
 setShape(p,shape)
 const plan=makePlan(p),edge=flat(25,0)
 for(const [i,key] of segments.entries()){
 const path=arc(plan,key,edge)
 expect(path.length).toBeGreaterThan(0)
 let prev=-1
 for(let j=0;j<=10;j++){
 const t=atDistance(path,path.length*j/10)
 expect(t).toBeGreaterThan(prev);prev=t
 const pt=sample(plan,key,t,edge)
 expect(Math.hypot(pt.nx,pt.nz)).toBeCloseTo(1,6)
 }
 const a=sample(plan,key,1,edge),b=sample(plan,segments[(i+1)%8],0,edge)
 expect(a.x).toBeCloseTo(b.x,6);expect(a.z).toBeCloseTo(b.z,6)
 }
 })
 it('adjusts the automatic rake and issues a diagnostic when constraints conflict',()=>{
 const p=makePreset(1),config=p.stands.north.tiers[0]
 config.rake='Sightline';config.maxRake=43;config.cValue=90
 const d=solve(p).decks[0]
 expect(d.minC).toBeCloseTo(90,4)
 config.cValue=240;config.maxRake=15
 const l=solve(p)
 expect(l.decks[0].maxRake).toBeLessThanOrEqual(15.001)
 expect(l.warnings.some(v=>v.includes('rake limit'))).toBe(true)
 })
 it('removes portal, closed and reserved areas from the physical count',()=>{
 const p=makePreset()
 const tier=p.stands.north.tiers[0]
 tier.portals=0
 const plain=solve(p).decks[0]
 Object.assign(tier,{portals:4,disabledSections:[1],accessible:2})
 const l=solve(p),d=l.decks[0]
 expect(d.count).toBeLessThan(plain.count)
 expect(d.bySection[1]).toBe(0);expect(d.reserved).toBe(14)
 expect(d.rows.some(r=>r.holes.some(h=>h.kind==='portal'))).toBe(true)
 let invalid=0,visited=0
 for(const deck of l.decks)for(const r of deck.rows)for(const block of r.spans)for(let j=0;j<block.count;j++){
 const seat=seatAt(l.plan,deck,r,block,j,p.seating.direction)
 const at=seat.u*r.path.length
 visited++
 if(at<block.start||at>block.end||r.holes.some(h=>h.start<=at&&at<=h.end)||!Number.isFinite(seat.yaw)||at>=r.path.length||seat.pos.y<=0)invalid++
 }
 expect(visited).toBe(l.total);expect(invalid).toBe(0)
 })
 it('maps instance IDs to stable seats and follows an adjacent row',()=>{
 const p=makePreset(),l=solve(p)
 for(const d of l.decks){
 const address=middleSeat(d)!
 const seat=getSeat(p,l,address)!
 expect(seatByInstance(p,l,d,seat.index)).toEqual(seat)
 const next=navigateSeat(p,l,address,'row',1)
 expect(next.row).toBe(address.row+1)
 expect(getSeat(p,l,next)).toBeDefined()
 expect(getSeat(p,l,{...address,index:100000})).toBeUndefined()
 }
 })
})
describe('capacity planning',()=>{
 it('improves the measured count without modifying the source or a locked stand',()=>{
 const p=makePreset()
 p.layout.target=46500;p.stands.north.locked=true
 const old=copy(p),result=fitCapacity(p)
 expect(p).toEqual(old)
 expect(result.changed).toBe(true)
 expect(result.achieved).toBe(solve(result.project).total)
 expect(Math.abs(result.achieved-p.layout.target)).toBeLessThan(200)
 expect(result.project.stands.north).toEqual(p.stands.north)
 })
 it('leaves a fully locked project untouched and links opposite stands',()=>{
 const p=makePreset();linkGroup(p,'east','Pair')
 expect(relatedSides(p,'east')).toEqual(['east','west'])
 for(const k of sides)p.stands[k].locked=true
 expect(fitCapacity(p).changed).toBe(false)
 })
 it('handles a one-tier venue and a narrow last row',()=>{
 const p=makePreset(16);p.layout.target=1800
 p.stands.south.tiers=[makeTier(1)]
 const r=fitCapacity(p,'north')
 expect(r.project.stands.south).toEqual(p.stands.south)
 expect(r.achieved).toBe(solve(r.project).total)
 })
})
describe('seat patterns and instance data',()=>{
 it('colors buffers and records using the same sampler, without moving seats',()=>{
 const p=makePreset(),l=solve(p),d=l.decks[0]
 const t=seatTable(p,l,d),a=seatByInstance(p,l,d,0)!
 const initial=t.matrices.slice()
 p.seating.overrides.north={...p.seating.pattern,kind:'Solid',primary:'#00ff00'}
 p.seating.overrides['north:0:0']={...p.seating.pattern,kind:'Solid',primary:'#ff00ff'}
 expect(patternFor(p,'north',0,0).primary).toBe('#ff00ff')
 const sample=seatPaint(p,l,d,()=>undefined),buf=new Float32Array(d.count*3)
 paintInstances(t,d,sample,buf)
 expect(recordFor(p,d,a,sample).color).toBe('#ff00ff')
 expect([...buf.slice(0,3)]).toEqual([1,0,1])
 expect(t.matrices).toEqual(initial)
 p.crowd.enabled=true;p.crowd.attendance=1
 expect(occupied(p.crowd,d,0)).toBe(true)
 p.crowd.attendance=0;expect(occupied(p.crowd,d,1)).toBe(false)
 })
})

describe('retractable roof cover',()=>{
 it('counts every seat as covered when shut and fewer as the leaves slide open',()=>{
 const p=makePreset(9)
 const cover=[0,.3,.65,1].map(opening=>{p.roof.opening=opening;return solve(p).roofCoverage})
 expect(cover[0]).toBe(1)
 for(let i=1;i<cover.length;i++)expect(cover[i]).toBeLessThan(cover[i-1])
 expect(cover[3]).toBeGreaterThan(0)
 })
})
