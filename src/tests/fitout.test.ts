import {describe,it,expect} from 'vitest'
import {makePreset,templates} from '../model/presets'
import {readProject,isCorner,type Project} from '../model/project'
import {solve,type Layout} from '../engine/layout'
import {fitted,unitsIn,stairPlan,escalatorPlan,type Bay,type Walkway} from '../engine/circulation'
import {distanceAt,arc} from '../engine/plan'
import {briefFor} from '../interiors/brief'
import {modules,kinds} from '../interiors/modules'
import {concourse,gantry,suites} from '../geometry/structure'
import type {Context} from '../geometry/types'
import {presetPose} from '../render/cameras'

const copy=(p:Project):Project=>JSON.parse(JSON.stringify(p))
const lanes=(l:Layout)=>l.decks.filter(d=>l.walks[d.key]).map(d=>({d,w:l.walks[d.key]}))
/** Where a bay stands along its walkway, in metres. */
const span=(l:Layout,part:Bay,w:Walkway,d:Layout['decks'][number])=>{const path=arc(l.plan,d.part,w.outer);return[distanceAt(path,part.from),distanceAt(path,part.to)]}
const solved=templates.map((t,i)=>{const p=makePreset(i);return{name:t.name,p,l:solve(p)}})

describe('fitting modules to a band',()=>{
 it('keeps the area of a room and the length of a counter',()=>{
  const deep=modules.womenWC.size(24),shallow=fitted('womenWC',24,3)
  expect(shallow.depth).toBe(3)
  expect(shallow.frontage*shallow.depth).toBeCloseTo(deep.frontage*deep.depth)
  // A counter serves the same number however little room there is behind it.
  expect(fitted('stand',6,3)).toEqual({frontage:modules.stand.size(6).frontage,depth:3})
  expect(fitted('bar',18,8).depth).toBe(modules.bar.size(18).depth)
 })
 it('finds the most that fits a gap',()=>{
  const u=unitsIn('stand',12,6)
  expect(fitted('stand',u,6).frontage).toBeLessThanOrEqual(12)
  expect(fitted('stand',u+1,6).frontage).toBeGreaterThan(12)
  expect(unitsIn('stand',2,6)).toBe(0)
  expect(unitsIn('bar',500,4)).toBe(modules.bar.units[2])
 })
 it('stacks stairs and allows a full 30 degree escalator with flat approaches',()=>{
  const low=stairPlan(4.5,'Green Guide',6.955),high=stairPlan(21,'Green Guide',6.955)
  expect(low.flights).toBe(3)
  expect(high.flights).toBeGreaterThan(low.flights)
  for(const s of [low,high]){
   expect(s.steps).toBeLessThanOrEqual(12)
   expect(s.drop/s.steps).toBeLessThanOrEqual(.17+1e-9)
   // Two flights down, a walker passes under the landing they started from with headroom to spare.
   expect(2*s.drop).toBeGreaterThan(2.4)
  }
  const e=escalatorPlan(21)
  expect(e.run-2*e.flat).toBeCloseTo(21*Math.sqrt(3))
  expect(e.frontage-e.run).toBeCloseTo(5)
  expect(escalatorPlan(4.5).frontage).toBeLessThan(e.frontage)
 })
})

describe('interiors of the presets',()=>{
 it.each(solved)('$name is fitted out without a warning',({p,l})=>{
  const plan=l.interiors!,bays=lanes(l).flatMap(x=>x.w.bays)
  expect(l.warnings).toEqual([])
  expect(plan.brief).toEqual(p.interiors??briefFor(p))
  // Every preset has places to eat, drink and wash, and somewhere for a wheelchair user to do the same.
  for(const kind of ['stand','bar','womenWC','menWC','accessibleWC','firstAid','shop','kitchen'] as const)expect(bays.filter(b=>b.kind===kind).length,kind).toBeGreaterThan(0)
  // And somewhere to commentate from, with the main cameras beside or in front of it.
  for(const kind of ['commentary','camera'] as const)expect(plan.fit.find(f=>f.kind===kind)!.placed,kind).toBeGreaterThan(0)
  for(const f of plan.fit){
   expect(kinds).toContain(f.kind)
   expect(f.placed).toBeGreaterThanOrEqual(0)
   expect(Number.isFinite(f.wanted)).toBe(true)
  }
 })
 it.each(solved)('$name keeps its rooms apart and its exits clear',({l})=>{
  for(const {d,w} of lanes(l)){
   if(!w.hosts){expect(w.bays).toEqual([]);continue}
   expect(w.aisle).toBeGreaterThanOrEqual(1.8-1e-6)
   const at=w.bays.map(b=>({b,s:span(l,b,w,d)}))
   for(const {b,s} of at){
    const spec=modules[b.kind]
    expect(s[0],d.key+' '+b.kind).toBeGreaterThanOrEqual(.4-1e-3)
    expect(s[1],d.key+' '+b.kind).toBeLessThanOrEqual(w.length-.4+1e-3)
    expect(b.width).toBeGreaterThan(0);expect(b.depth).toBeGreaterThan(0)
    expect(b.head).toBeGreaterThanOrEqual(2.3)
    expect(b.units).toBeGreaterThanOrEqual(Math.min(spec.units[0],.6))
    // Nothing under the seats stands in the mouth of a vomitory.
    if(b.band==='inner')for(const [from,to] of w.portals)expect(s[1]<=distanceAt(w.path,from)-1.5+1e-3||s[0]>=distanceAt(w.path,to)+1.5-1e-3,d.key+' '+b.kind+' at a portal').toBe(true)
   }
   for(const band of ['inner','outer'] as const){
    const row=at.filter(x=>x.b.band===band).sort((x,y)=>x.s[0]-y.s[0])
    for(let i=1;i<row.length;i++)expect(row[i].s[0],`${d.key} ${row[i-1].b.kind} and ${row[i].b.kind}`).toBeGreaterThanOrEqual(row[i-1].s[1]+.25)
   }
  }
 })
 it.each(solved.filter(s=>!s.p.layout.survey))('$name brings every raised level down by stair and by lift',({l})=>{
  for(const z of l.zones){
   const raised=z.decks.map(d=>l.walks[d.key]).filter(w=>w.hosts&&w.accessible)
   let below=0
   for(const w of raised){
    const rise=w.floor-below;below=w.floor
    if(rise<2.6)continue
    const shafts=w.bays.filter(b=>['stair','ramp','lift','escalator'].includes(b.kind))
    expect(shafts.length,z.part).toBeGreaterThan(0)
    for(const b of shafts)expect(b.rise).toBeCloseTo(rise)
    if(!isCorner(z.part)&&w.length>30){
     expect(shafts.some(b=>b.kind==='lift'),z.part+' lift').toBe(true)
     expect(shafts.some(b=>b.kind==='stair'||b.kind==='ramp'),z.part+' stair').toBe(true)
    }
   }
   // The same shafts on every raised level of a stand.
   const cores=raised.filter((w,i)=>w.floor-(raised[i-1]?.floor??0)>=2.6).map(w=>w.bays.filter(b=>b.kind==='stair'||b.kind==='lift').map(b=>b.kind+b.at.toFixed(4)).sort())
   for(const c of cores)expect(c).toEqual(cores[0])
  }
 })
 it('puts press and broadcast on the halfway line of a touchline stand',()=>{
  for(const name of ['Harbor Park','Monument Field','Tottenham Hotspur Stadium','Arrowhead Stadium','SoFi Stadium','Crypto.com Arena']){
   const {l}=solved.find(s=>s.name===name)!,plan=l.interiors!
   expect(['north','south'],name).toContain(plan.main)
   const rooms=plan.rooms[plan.main!]!,desk=rooms.find(r=>r.kind==='commentary')!,camera=rooms.find(r=>r.kind==='camera')!
   expect(desk.units,name).toBeGreaterThanOrEqual(5)
   expect((camera.from+camera.to)/2).toBeCloseTo(.5,1)
   expect(plan.camera!.angle).toBeGreaterThan(5);expect(plan.camera!.angle).toBeLessThan(35)
   // Rooms on the suite level stand side by side in order, and the suites among them are the ones the layout counted.
   const inside=rooms.filter(r=>r.kind!=='camera')
   for(let i=1;i<inside.length;i++)expect(inside[i].from).toBeCloseTo(inside[i-1].to)
   expect(inside[0].from).toBeGreaterThanOrEqual(0);expect(inside.at(-1)!.to).toBeLessThanOrEqual(1)
   expect(inside.filter(r=>r.kind==='suite').length).toBe(l.zones.find(z=>z.part===plan.main)!.suites)
  }
 })
 it('gives a ground with no suite level a press and broadcast cabin behind the last row',()=>{
  for(const name of ['Cedar Green','Alton Field','Courtside','Ridge High','Willow Track','Rose Bowl']){
   const {l}=solved.find(s=>s.name===name)!,plan=l.interiors!,cabin=plan.gantry!,zone=l.zones.find(z=>z.part===cabin.part)!
   expect(plan.main,name).toBe(cabin.part);expect(['north','south'],name).toContain(cabin.part);expect(plan.rooms[cabin.part]).toBeUndefined()
   // The open camera deck is on the halfway line and the rooms stand side by side.
   const camera=cabin.rooms.find(r=>r.kind==='camera')!
   expect((camera.from+camera.to)/2,name).toBeCloseTo(.5,1)
   for(let i=1;i<cabin.rooms.length;i++)expect(cabin.rooms[i].from).toBeCloseTo(cabin.rooms[i-1].to)
   expect(cabin.rooms[0].from).toBeGreaterThanOrEqual(0);expect(cabin.rooms.at(-1)!.to).toBeLessThanOrEqual(1)
   // Courtside's touchline stand is 22 m long: too short for a control room beside the cameras, which the fit report says.
   expect(cabin.rooms.map(r=>r.kind),name).toEqual(expect.arrayContaining(name==='Courtside'?['commentary','camera']:['control','commentary','camera']))
   // Its floor is a step above the last row, and it is no taller than a room.
   expect(cabin.edge.y0-zone.decks.at(-1)!.back.y0).toBeCloseTo(.3);expect(cabin.depth).toBeGreaterThanOrEqual(3);expect(cabin.height).toBeGreaterThanOrEqual(2.2);expect(cabin.height).toBeLessThanOrEqual(2.6)
   expect(plan.camera!.height).toBeCloseTo(cabin.edge.y0+1.7,0)
  }
  // Under a roof it stops short of the trusses.
  const roofed=solved.find(s=>s.name==='Cedar Green')!
  expect(roofed.l.interiors!.gantry!.height).toBeLessThanOrEqual(roofed.p.roof.clearance-roofed.p.roof.trussDepth-.3)
  // A stadium with suites on a touchline has no cabin.
  expect(solved[0].l.interiors!.gantry).toBeUndefined()
 })
 it('seats a press box on another stand when the main one is full, and a small shop at a small ground',()=>{
  const placed=(name:string,kind:string)=>solved.find(s=>s.name===name)!.l.interiors!.fit.find(f=>f.kind===kind)!
  expect(placed('Harbor Park','press').placed).toBe(60)
  const harbor=solved[0].l.interiors!
  expect(harbor.rooms[harbor.main!]!.some(r=>r.kind==='press')).toBe(false)
  expect(Object.values(harbor.rooms).flat().filter(r=>r.kind==='press').length).toBe(1)
  // A ground of 5,000 wants a shop smaller than the catalogue's smallest, and gets it.
  const shop=placed('Cedar Green','shop')
  expect(shop.wanted).toBeLessThan(modules.shop.units[0]);expect(shop.placed).toBeCloseTo(shop.wanted)
  // A ground on one level is not asked for lifts.
  expect(solved.find(s=>s.name==='Cedar Green')!.l.interiors!.fit.some(f=>f.kind==='lift')).toBe(false)
 })
 it('takes a built venue\'s brief from the survey and the others\' from the building',()=>{
  const spurs=makePreset(templates.findIndex(t=>t.name==='Tottenham Hotspur Stadium'))
  expect(spurs.interiors).toMatchObject({archetype:'European football',counts:{suite:70,stand:61}})
  expect(spurs.interiors!.premium).toBeCloseTo(8000/62850)
  const sofi=makePreset(templates.findIndex(t=>t.name==='SoFi Stadium'))
  expect(sofi.interiors).toMatchObject({archetype:'American football',levels:['Public','Club','Club','Public'],counts:{suite:260,lift:23,escalator:50}})
  const park=makePreset(0)
  expect(park.interiors).toBeUndefined()
  expect(briefFor(park)).toMatchObject({archetype:'European football',levels:['Public','Public'],uefa:4,counts:{suite:28}})
  expect(briefFor(makePreset(11)).archetype).toBe('Arena')
  expect(briefFor(makePreset(10)).archetype).toBe('World football')
  // No suites, no premium seats to house.
  expect(briefFor(makePreset(1))).toMatchObject({premium:0,uefa:3,counts:{suite:0}})
 })
})

describe('interiors of a project saved before it had a brief',()=>{
 it('reads one from the building and follows later changes',()=>{
  const raw:any=copy(makePreset(6))
  delete raw.interiors
  const p=readProject(raw),l=solve(p)
  expect(p.interiors).toBeUndefined()
  expect(l.interiors!.brief).toMatchObject({archetype:'American football',codes:{egress:'IBC 2021',sanitary:'IPC 2021'}})
  expect(lanes(l).flatMap(x=>x.w.bays).length).toBeGreaterThan(100)
  const fewer=copy(p);fewer.suites.count=8
  expect(solve(fewer).interiors!.brief.counts.suite).toBe(8)
  // The old counts of concessions, shops and toilets no longer place anything.
  const none=copy(p);Object.assign(none.concourse,{food:0,shops:0,restrooms:0})
  expect(lanes(solve(none)).map(x=>x.w.bays)).toEqual(lanes(l).map(x=>x.w.bays))
 })
 it('follows the brief when it changes',()=>{
  const p=makePreset(0),base=solve(p),brief=briefFor(p)
  const fit=(l:Layout,kind:string)=>l.interiors!.fit.find(f=>f.kind===kind)!
  const ipc=copy(p);ipc.interiors={...brief,codes:{...brief.codes,sanitary:'IPC 2021'}}
  expect(fit(solve(ipc),'womenWC').wanted).toBeGreaterThan(2*fit(base,'womenWC').wanted)
  const fixed=copy(p);fixed.interiors={...brief,counts:{...brief.counts,bar:4,escalator:0}}
  const l=solve(fixed)
  expect(fit(l,'bar').placed).toBeLessThanOrEqual(fit(l,'bar').wanted)
  expect(fit(l,'bar').modules).toBeLessThan(fit(base,'bar').modules/2)
  expect(lanes(l).flatMap(x=>x.w.bays).some(b=>b.kind==='escalator')).toBe(false)
  // A wider concourse holds more of the brief.
  const wide=copy(p);wide.concourse.width=14
  for(const s of Object.values(wide.stands))for(const t of s.tiers)t.concourse=14
  const more=solve(wide)
  expect(more.warnings).toEqual([])
  expect(more.walks['north:0'].aisle).toBeGreaterThan(base.walks['north:0'].aisle)
 })
 it('asks for more room where a raised level cannot hold a shaft',()=>{
  const p=makePreset(0);p.concourse.width=4.4
  for(const s of Object.values(p.stands))for(const t of s.tiers)t.concourse=4.4
  const l=solve(p)
  for(const {w} of lanes(l))for(const b of w.bays)expect(b.depth).toBeGreaterThan(0)
  expect(l.warnings.every(w=>/vertical circulation/.test(w))).toBe(true)
 })
})

describe('drawings of the interiors',()=>{
 it.each([0,1,6,13,16,18,20,22,24].map(i=>[templates[i].name,i] as const))('%s builds its concourses, suite level and press cabin',(_,i)=>{
  const p=makePreset(i),l=solve(p)
  for(const q of [1,2] as const){
   const c:Context={p,l,q,image:()=>undefined}
   const parts=[...l.decks.flatMap(d=>concourse(c,d)),...l.zones.filter(z=>z.enabled&&z.decks.length).flatMap(z=>[...suites(c,z),...gantry(c,z)])]
   expect(parts.some(x=>x.name==='Press and broadcast cabin')).toBe(!!l.interiors!.gantry)
   expect(parts.length).toBeGreaterThan(0)
   let vertices=0
   for(const part of parts){
    const at=part.geometry.getAttribute('position'),box=part.geometry.boundingBox!
    vertices+=at.count
    for(const v of [box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z])expect(Number.isFinite(v),part.name).toBe(true)
    // Nothing is drawn far outside the building or below its foundations.
    expect(Math.max(Math.abs(box.min.x),Math.abs(box.max.x),Math.abs(box.min.z),Math.abs(box.max.z))).toBeLessThan(l.radius+60)
    expect(box.min.y).toBeGreaterThan(-3);expect(box.max.y).toBeLessThan(l.height+40)
   }
   expect(vertices).toBeLessThan(q>1?3.3e6:2.4e6)
  }
 },20000)
 it('stands the Broadcast view at the main camera, looking at the centre spot',()=>{
  for(const i of [0,1,18,22]){
   const p=makePreset(i),l=solve(p),pose=presetPose('Broadcast',p,l,1.6),lens=l.interiors!.camera!
   expect(pose.position.y,templates[i].name).toBeCloseTo(lens.height,0)
   expect(pose.target.length()).toBeLessThan(1)
   // On the halfway line, on the main stand's side of the pitch.
   expect(Math.min(Math.abs(pose.position.x),Math.abs(pose.position.z))).toBeLessThan(4)
  }
 })
 it('opens the floor at a stair and closes it at a room',()=>{
  const p=makePreset(0),l=solve(p),c:Context={p,l,q:1,image:()=>undefined}
  const names=concourse(c,l.decks.find(d=>d.key==='north:1')!).map(x=>x.name)
  expect(names).toEqual(expect.arrayContaining(['Public concourse','Concourse glazing','Stairs, rails and counters','Concourse lighting and wayfinding']))
  expect(suites(c,l.zones.find(z=>z.part==='north')!).map(x=>x.name)).toContain('Camera platform and fittings')
 })
})
