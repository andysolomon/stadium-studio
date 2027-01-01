import {describe,expect,it} from 'vitest'
import {makePreset,templates} from '../model/presets'
import {readProject} from '../model/project'
import {solve} from '../engine/layout'
import {distanceAt,gradeOf} from '../engine/plan'
import {apronOpenings,entryPoint,entryWalk,gateLink,linkLimit,linkPoint,linkTreads,stepLimit} from '../engine/access'
import {gateWidth} from '../engine/circulation'
import {walkFace,walkSlab} from '../engine/walk-section'
import {doorPositions} from '../geometry/facade'
import {playersPoint} from '../geometry/walkout'
import {presetPose} from '../render/cameras'
import {stair} from '../interiors/standards'
import riverside from '../../roblox/designs/riverside.json'

const catalog=[...templates.map((_,id)=>()=>makePreset(id)),()=>readProject(riverside)]
describe('street, concourse and stand interfaces',()=>{
 it.each(catalog.map((_,i)=>i))('fits both ends of every public route in venue %i',i=>{
  const p=catalog[i](),saved=JSON.stringify(p),l=solve(p),grade=gradeOf(l.plan)
  const hall=entryPoint(l,true)!,inside=entryPoint(l,false)!
  expect(hall.at.y).toBeCloseTo(grade,1)
  expect(hall.part).toBe(inside.part)
  const a=presetPose('Entrance hall',p,l,1.6)
  expect(a.position.toArray()).toEqual([hall.at.x,hall.at.y+1.66,hall.at.z])
  const team=playersPoint(p,l)
  if(team)expect(presetPose('Players’ tunnel',p,l,1.6).position.toArray()).toEqual([team.at.x,team.at.y+1.66,team.at.z])
  let split=0,matched=0
  for(const [j,z] of l.zones.entries()){
   const entry=entryWalk(l,z)
   expect(z.decks.filter(d=>l.walks[d.key]?.gates.length).length).toBe(entry?1:0)
   expect(doorPositions(z,l)).toEqual(entry?.gates??[])
   for(const d of z.decks){
    const w=l.walks[d.key]
    // The tier over a back of house has no concourse.
    if(!w)continue
    const cuts=apronOpenings(w,gateWidth)
    if(!w.hosts)continue
    expect(w.closedEnds,d.key).toBeUndefined()
    expect(w.lowLanding,d.key).toBeUndefined()
    matched+=w.thresholds?.length??0
    for(const g of w.gates){
     const run=gateLink(w,g)
     expect(Math.abs((run?.y??w.lobby??w.floor)-grade)).toBeLessThanOrEqual(stepLimit)
     if(w.lobby!==undefined){
      expect(w.floor-w.lobby-walkSlab).toBeGreaterThanOrEqual(2.3)
      expect(cuts.some(c=>c.from<g&&c.to>g)).toBe(true)
     }
     if(run)expect(Math.abs(distanceAt(w.path,g)-run.start)).toBeCloseTo(run.landing/2)
    }
    for(const x of [...w.links??[],...w.thresholds??[]]){
     expect(x.from).toBeLessThan(x.to)
     expect(w.bays.filter(b=>b.band==='outer'&&b.from<x.to-1e-6&&b.to>x.from+1e-6),d.key).toEqual([])
    }
    for(const r of w.links??[]){
     const t=linkTreads(w,r),spec=stair(Math.abs(w.floor-r.y),l.interiors!.brief.codes.egress)
     expect(r.count).toBe(spec.risers)
     expect(t).toHaveLength(spec.risers+1)
     expect(t[0]).toMatchObject({a:0,y:r.y,landing:true})
     expect(t.at(-1)!.b).toBeCloseTo(r.length,7)
     expect(t.at(-1)!.y).toBeCloseTo(w.floor,7)
     for(let j=1;j<t.length;j++){
      expect(t[j].a).toBeCloseTo(t[j-1].b,7)
      expect(Math.abs(t[j].y-t[j-1].y)).toBeCloseTo(spec.riser,7)
      if(!t[j].landing)expect(t[j].b-t[j].a).toBeCloseTo(spec.going,7)
     }
     expect(cuts.some(c=>c.from===r.from&&c.to===r.to)).toBe(r.y<w.floor)
     if(r.end===undefined){
      expect(w.gates.filter(g=>gateLink(w,g)===r)).toHaveLength(1)
      continue
     }
     split++
     const other=l.zones[(j+(r.end?1:-1)+l.zones.length)%l.zones.length],v=l.walks[other.decks[d.level].key]
     expect(v.thresholds?.some(t=>t.end!==r.end)).toBe(true)
     const u=linkPoint(l.plan,z.part,w,r,0,r.depth/2,r.y)
     const base=walkFace(l.plan,other.part,v,'outer',1-r.end,r.depth/2)
     expect(Math.hypot(u.x-base.x,u.y-base.y,u.z-base.z)).toBeLessThan(.05)
    }
   }
  }
  expect(split).toBe(matched)
  expect(split).toBe(i===18?12:i===19?8:i===20?2:0)
  expect(JSON.stringify(p)).toBe(saved)
 })
 it('starts at the real entrance floor in deep bowls and keeps a separate balcony above a tall hall',()=>{
  const deep=solve(makePreset(21))
  expect(entryWalk(deep,deep.zones[0])).toBe(deep.walks['north:2'])
  expect(entryPoint(deep,true)!.at.y).toBe(30)
  expect(entryPoint(deep,false)!.at.y).toBeLessThan(26)
  const park=solve(makePreset())
  expect(entryPoint(park,true)!.at.y).toBe(0)
  expect(entryPoint(park,false)!.at.y).toBeCloseTo(4.95)
 })
 it('guards both sides of a split if the editor leaves no width for stairs',()=>{
  const p=makePreset()
  p.concourse.width=5
  p.stands.east.tiers[0].elevation+=1
  const l=solve(p)
  expect(l.warnings.some(s=>s.includes('Both ends are guarded'))).toBe(true)
  for(const [i,z] of l.zones.entries())for(const d of z.decks){
   const w=l.walks[d.key]
   for(const end of w.closedEnds??[]){
    const other=l.zones[(i+(end?1:-1)+l.zones.length)%l.zones.length]
    expect(l.walks[other.decks[d.level].key].closedEnds).toContain(1-end)
    expect(w.links?.some(r=>r.end===end)).toBeFalsy()
   }
  }
 })
 it('keeps the stairs of a stand raised far above its neighbours, and guards the joint no single stair can cross',()=>{
  const p=makePreset()
  p.stands.north.tiers[1].elevation=15
  const l=solve(p),high=l.walks['north:1']
  expect(high.floor-l.walks['nw:1'].floor).toBeGreaterThan(linkLimit)
  expect(high.closedEnds).toEqual([0])
  expect(high.bays.filter(b=>b.kind==='stair').length).toBeGreaterThanOrEqual(2)
  expect(high.bays.some(b=>b.kind==='lift')).toBe(true)
  for(const w of Object.values(l.walks))for(const r of w.links??[])expect(Math.abs(w.floor-r.y)).toBeLessThanOrEqual(linkLimit)
  expect(l.warnings.some(s=>s.includes('too far from its neighbour'))).toBe(true)
 })
 it.each([[16,'south:0'],[17,'north:0']] as const)('moves a low pavilion beyond its rear landing in venue %i',(id,key)=>{
  const l=solve(makePreset(id)),d=l.decks.find(d=>d.key===key)!,w=l.walks[key]
  expect(w.setback).toBeGreaterThan(0)
  expect(w.inner.d0+w.apron).toBeGreaterThan(d.back.d0+d.config.rear)
  expect(w.gates.length).toBeGreaterThan(0)
 })
 it('offers no indoor arrival if the last stand is removed',()=>{
  const p=makePreset()
  for(const s of Object.values(p.stands))s.enabled=false
  const l=solve(p)
  expect(entryPoint(l,true)).toBeUndefined()
  expect(playersPoint(p,l)).toBeUndefined()
 })
})
