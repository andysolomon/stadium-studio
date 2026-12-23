import {readFileSync} from 'node:fs'
import {describe,expect,it} from 'vitest'
import {benchmark,enough,peers,seatsPer,seatsPerSuite} from '../interiors/benchmarks'
import {Schema} from 'effect'
import {archetypes,brief,footprint,interiorsSchema,kinds,levelKinds,modules,offered} from '../interiors/modules'
import {liftsFor,program} from '../interiors/program'
import * as s from '../interiors/standards'
import {infoboxes,metrics,regions,scanned,venues} from '../interiors/survey'
import {makePreset} from '../model/presets'
import {readProject} from '../model/project'

type Source={id:string;values:Record<string,any>;quote:string;url:string;document:string}
const research:{rules:Source[]}=JSON.parse(readFileSync(new URL('../../docs/research/interiors/standards.json',import.meta.url),'utf8'))
const rule=(id:s.Rule)=>research.rules.find(r=>r.id===id)!.values

describe('design rules',()=>{
 it('cites only rules the research holds, each with a quotation and a link',()=>{
  for(const id of s.cited){
   const r=research.rules.find(x=>x.id===id)
   expect(r,id).toBeDefined()
   expect(r!.quote.length,id).toBeGreaterThan(10)
   expect(r!.url,id).toMatch(/^https?:\/\//)
  }
  expect(new Set(s.cited).size).toBe(s.cited.length)
 })

 it('carries the same numbers as the research',()=>{
  expect(s.flow.level).toBe(rule('green-guide-5-flow-level').persons_per_metre_per_minute)
  expect(s.flow.stepped).toBe(rule('green-guide-5-flow-stepped').persons_per_metre_per_minute)
  expect(s.egressMinutes.normal).toBe(rule('green-guide-5-egress-time').normal_egress_time_minutes_max)
  expect(s.egressMinutes.highRisk).toBe(rule('green-guide-5-emergency-evacuation-time').emergency_evacuation_time_minutes_high_fire_risk)
  expect(s.minimumRoute).toBe(rule('green-guide-5-exit-route-width').exit_route_min_width_m_new)
  expect(s.seatToExit).toBe(rule('green-guide-5-travel-distance').travel_distance_seat_to_exit_system_m_max)
  expect([...s.concourseShare]).toEqual([rule('green-guide-5-concourse-occupancy').concourse_occupancy_share_min,rule('green-guide-5-concourse-occupancy').concourse_occupancy_share_max])
  expect(s.toiletTravel).toBe(rule('ipc-2018-toilet-travel-distance').max_travel_distance_m)
  expect(s.accessibleToiletReach).toBe(rule('uk-accessible-stadia-wc-per-15').max_horizontal_travel_m)
  expect(s.visit.women).toBe(rule('usage-rawls-restroom-time').female_mean_seconds_sports_arena)
  expect(s.visit.men).toBe(rule('usage-rawls-restroom-time').male_mean_seconds_sports_arena)
  expect(s.cubicle.width*1000).toBeCloseTo(rule('ipc-2021-fixture-clearances').centre_to_centre_min_mm,0)
  expect(s.cubicle.changingPlaces).toBe(rule('uk-changing-places-room-size').changing_places_room_area_min_m2)
  expect(s.bay.width*1000).toBe(rule('uk-accessible-stadia-wheelchair-bay').wheelchair_place_width_min_mm)
  expect(s.queueArea).toBe(rule('fruin-queue-densities').queuing_LoS_D_m2_per_person)
  expect(s.beer.line).toBe(rule('drinksie-2017-python-length').python_length_m_ideal_max)
  expect(s.beer.longestBar).toBe(rule('thfc-goal-line-bar-65m').bar_length_m)
  expect(s.sales.FIFA.each).toBe(rule('fifa-concession-pos-ratio').spectators_per_pos)
  expect(s.sales['MLS 2008'].each).toBe(rule('mls-2008-pos-ratio').spectators_per_pos)
  expect(s.sales['Concacaf 2026'].each).toBe(rule('concacaf-2026-concession-points').seats_per_concession_point)
  expect(s.sales['NFL programme 2002'].depth!/.3048).toBeCloseTo(rule('mn-2002-general-concession-pos').stand_depth_ft)
  expect(s.liftTiming.fill).toBe(rule('lift-capacity-factor-80-percent').capacity_factor_max)
  expect(s.liftTiming.open).toBe(rule('lift-traffic-typical-parameters').door_opening_time_s)
  expect(s.liftTiming.close).toBe(rule('lift-traffic-typical-parameters').door_closing_time_s)
  expect(s.liftSpace.wheelchair).toBe(rule('practice-lift-space-per-passenger').m2_per_wheelchair_user)
  expect(s.suite.seats).toBe(rule('mn-2002-suite-types').type_a_fixed_seats)
  expect(s.suite.loge).toBe(rule('fer-lca-suite-capacity').seats_per_loge_box)
  expect(s.loungeArea.guest[1]).toBe(rule('fifa-hospitality-lounge-area-per-guest').area_per_guest_m2_max)
  expect(s.premierLeague.gantry[0]).toBe(rule('pl-2025-tv-gantry-size').width_m_min)
  expect(s.premierLeague.compound).toBe(rule('pl-2025-ob-compound').compound_area_m2_min)
  const load=rule('en81-20-rated-load-car-area'),flows=rule('en115-escalator-capacity').persons_per_hour
  for(const [kg,car] of Object.entries(s.liftCars))expect([car.people,car.area]).toEqual([load.rated_load_kg_to_passengers[kg],load.rated_load_kg_to_max_car_area_m2[kg]])
  for(const [step,speeds] of Object.entries(s.escalatorFlow))for(const [speed,n] of Object.entries(speeds))expect(n).toBe(flows[`step_${step}_mm`][`${speed}_m_s`])
  for(const c of [1,2,3,4] as const){
   expect(s.uefa.commentary[c]).toBe(rule('uefa-2025-commentary-positions')[`cat${c}_positions`])
   expect(s.uefa.compound[c]).toBe(rule('uefa-2025-broadcast-compound')[`cat${c}_area_m2`])
   expect(s.uefa.mediaSeats[c]).toBe(rule('uefa-2025-media-seating')[`cat${c}_seats`])
  }
 })

 it('counts toilets the way each code does',()=>{
  const pick=(f:s.Fixtures)=>[f.womenWC,f.menWC,f.urinals,f.womenBasins,f.menBasins]
  // 30,000 men: 1,500/75 + 28,500/120 = 257.5, so 258 closets, of which 67% may be urinals.
  expect(pick(s.sanitary('IPC 2021',60000))).toEqual([513,86,172,200,150])
  expect(pick(s.sanitary('UEFA 2025',60000))).toEqual([125,192,384,125,192])
  expect(pick(s.sanitary('FIFA 2011',60000))).toEqual([588,153,765,294,306])
  expect(pick(s.sanitary('BS 6465',1000))).toEqual([26,3,11,14,6])
  expect(pick(s.sanitary('NCC 2022',10000))).toEqual([73,11,50,34,34])
  expect(pick(s.sanitary('MVStättVO',60000))).toEqual([425,142,284,null,null])
  expect(pick(s.sanitary('MVStättVO',80))).toEqual([3,1,2,null,null])
  expect(pick(s.sanitary('MVStättVO',1000))).toEqual([14,5,10,null,null])
  for(const code of s.sanitaryCodes){
   const small=s.sanitary(code,20000),large=s.sanitary(code,80000)
   expect(large.womenWC,code).toBeGreaterThan(small.womenWC)
   expect(s.sanitary(code,0).womenWC,code).toBe(0)
  }
  // Women take nearly twice as long, so the same fixtures clear about half as many in a break.
  expect(s.cleared(100,s.visit.men)).toBe(1076)
  expect(s.cleared(100,s.visit.women)).toBe(590)
 })

 it('counts wheelchair spaces the way each code does',()=>{
  const ada=(n:number)=>s.wheelchairSpaces('ADA 2010',n).spaces,uk=(n:number)=>s.wheelchairSpaces('Accessible Stadia',n).spaces
  expect([25,50,150,300,500,501,5000,5001,60000].map(ada)).toEqual([1,2,4,5,6,7,36,37,311])
  expect([500,9000,10000,20000,40000,60000].map(uk)).toEqual([6,90,100,150,210,250])
  expect(s.wheelchairSpaces('UEFA 2025',60000).spaces).toBe(300)
  expect(s.wheelchairSpaces('MVStättVO',60000).spaces).toBe(325)
  expect(s.wheelchairSpaces('MVStättVO',100).spaces).toBe(2)
  expect(s.accessibleToilets(250)).toBe(17)
  expect(s.accessibleToilets(250,'UEFA 2025')).toBe(25)
  expect(s.accessibleToilets(0)).toBe(0)
 })

 it('sizes exits from flow',()=>{
  // The worked example in the sixth Green Guide: four 1.5 m vomitories, eight minutes, a stepped route.
  expect(s.exitCapacity(6,'stepped')).toBe(rule('green-guide-5-flow-stepped').persons_per_metre_per_minute*6*8)
  expect(s.exitCapacity(6,'stepped')).toBe(3168)
  expect(s.exitWidth(3168,'stepped')).toBeCloseTo(6)
  expect(s.exitWidth(1000,'level')).toBeLessThan(s.exitWidth(1000,'stepped'))
  expect(s.ibcWidth(4000,'stepped','Smoke-protected')/.0254).toBeCloseTo(.2)
  expect(s.ibcWidth(12500,'stepped','Smoke-protected')/.0254).toBeCloseTo(.113)
  expect(s.ibcWidth(60000,'level','Smoke-protected')/.0254).toBeCloseTo(.044)
  expect(s.ibcWidth(60000,'stepped','Open air')/.0254).toBeCloseTo(.08)
  expect(s.ibcWidth(60000,'stepped','Enclosed')/.0254).toBeCloseTo(.3)
  expect([2000,13500,25000,90000].map(s.flowTime)).toEqual([200,430,660,660])
  expect(s.turnstiles(60000)).toBe(91)
  expect(s.concourseArea(20000)).toBe(5000)
 })

 it('lays out stairs, ramps, escalators and lifts from a rise',()=>{
  const uk=s.stair(4.5,'Green Guide'),us=s.stair(4.5,'IBC 2021')
  expect([uk.risers,uk.flights,uk.ok]).toEqual([27,3,true])
  expect(uk.riser).toBeCloseTo(.1667,3)
  expect(uk.run).toBeCloseTo(24*.305+2*1.8)
  expect([us.risers,us.flights,us.ok]).toEqual([26,2,true])
  expect(us.run).toBeCloseTo(24*.279+1.219)
  expect(s.stair(.2,'Green Guide').ok).toBe(false)
  expect(s.stairsFor(30000,'Green Guide').channels).toBe(32)
  expect(s.ramp(4.5,'Green Guide')).toMatchObject({runs:9,length:102})
  expect(s.ramp(4.5,'IBC 2021').length).toBeCloseTo(54+5*1.525)
  const e=s.escalator(4.5)
  expect(e.length).toBeCloseTo(4.5/Math.tan(Math.PI/6)+1.6)
  expect([e.perHour,e.ok,s.escalator(8,1000,.65).flat,s.escalator(4,1000,.75).flat,s.escalator(8,1000,.5,35).ok]).toEqual([6000,true,1.2,1.6,false])
  // 4.5 m at 1.6 m/s and 1 m/s²: 1.6 s to reach speed over 1.28 m, the same to stop.
  expect(s.travelTime(4.5,1.6)).toBeCloseTo(4.4125)
  expect(s.travelTime(1,1.6)).toBeCloseTo(2)
  const lift=s.liftShuttle(4.5)
  expect(lift.passengers).toBe(16)
  expect(lift.roundTrip).toBeCloseTo(2*4.4125+2*5.3+32)
  expect(lift.perFiveMinutes).toBe(93)
  expect(s.liftShuttle(4.5,1600,1.6,3).interval).toBeCloseTo(lift.roundTrip/3)
 })

 it('counts points of sale and places cameras',()=>{
  const nfl=rule('mn-2002-general-concession-pos'),club=rule('mn-2002-club-concession-pos')
  expect(s.pointsOfSale('NFL programme 2002',nfl.example_seats)).toBe(nfl.example_pos)
  expect(s.pointsOfSale('NFL programme 2002',club.example_club_seats,club.example_club_seats)).toBe(club.example_pos)
  expect(s.pointsOfSale('FIFA',60000)).toBe(300)
  expect(s.pointsOfSale('MLS 2008',60000)).toBe(400)
  expect(s.queueDepth(8,1.524)).toBeCloseTo(2.362,3)
  // A main camera 60 m on plan from the centre spot sits between 12.8 and 16.1 m up.
  expect(s.uefa.cameraAngle.map(a=>+s.cameraHeight(60,a).toFixed(1))).toEqual([12.8,16.1])
  expect(s.firstAidArea(15000)).toBe(15)
  expect(s.firstAidArea(15001)).toBe(25)
 })
})

describe('module catalogue',()=>{
 it('sizes every module across its range',()=>{
  for(const kind of kinds){
   const m=modules[kind]
   expect(m.units[0]<=m.units[1]&&m.units[1]<=m.units[2],kind).toBe(true)
   for(const n of m.units){
    const f=footprint(kind,n)
    expect(f.frontage,kind).toBeGreaterThan(.5)
    expect(f.depth,kind).toBeGreaterThan(.5)
    expect(Number.isFinite(f.gross),kind).toBe(true)
   }
   expect(footprint(kind,m.units[2]).area,kind).toBeGreaterThanOrEqual(footprint(kind,m.units[0]).area)
   expect(m.levels.length,kind).toBeGreaterThan(0)
   expect(m.assumed.length,kind).toBeGreaterThan(10)
   for(const r of m.rules)expect(s.cited,kind).toContain(r)
   if(m.reach&&m.reach.to!=='seat'&&m.reach.to!=='wheelchair space')expect(kinds).toContain(m.reach.to)
  }
 })

 it('derives sizes from the rules it cites',()=>{
  // Six points of sale at five feet each and a staff door, twenty feet deep, with room for a queue of eight.
  expect(footprint('stand',6)).toMatchObject({frontage:expect.closeTo(6*1.524+.9),depth:expect.closeTo(6.096),apron:expect.closeTo(2.362,3)})
  // Sixteen guests: twelve seats in two rows of 22 inches, and 1.8 m² of room each.
  const suite=footprint('suite',16)
  expect(suite.frontage).toBeCloseTo(6*.5588+.3)
  expect(suite.area).toBeCloseTo(16*1.8)
  expect(footprint('accessibleWC',1)).toMatchObject({frontage:1.6,depth:2.2})
  expect(footprint('changingPlaces',1).area).toBeCloseTo(12)
  expect(footprint('studio',1).depth).toBe(5)
  expect(footprint('commentary',10).frontage).toBeCloseTo(18)
  // A switchback stair keeps one plan however many storeys it climbs, once a flight is full length. A ramp needs far more floor.
  expect(footprint('stair',1,1.5).frontage).toBeLessThan(footprint('stair',1,4.5).frontage)
  expect(footprint('stair',1,9)).toEqual(footprint('stair',1,4.5))
  expect(footprint('stair',1,4.5)).toMatchObject({frontage:11*.305+2*1.8,depth:3.9})
  expect(footprint('ramp',2,4.5).area).toBeGreaterThan(4*footprint('stair',1,4.5).area)
  expect(footprint('lounge',800).area).toBeCloseTo(800*13.5*.3048**2)
 })

 it('offers each level only what belongs on it',()=>{
  expect(offered('Media')).toEqual(expect.arrayContaining(['commentary','studio','press','camera','lift','stair']))
  expect(offered('Media')).not.toContain('stand')
  expect(offered('Suite')).toEqual(expect.arrayContaining(['suite','pantry','bar']))
  expect(offered('Public')).not.toContain('suite')
  for(const level of levelKinds)expect(offered(level)).toEqual(expect.arrayContaining(['stair','lift']))
 })

 it('saves a brief with a project and still reads projects without one',()=>{
  for(const a of archetypes)expect(Schema.decodeUnknownSync(interiorsSchema)(brief(a))).toEqual(brief(a))
  const p=makePreset(0)
  expect(readProject(JSON.parse(JSON.stringify(p))).interiors).toBeUndefined()
  const saved=readProject(JSON.parse(JSON.stringify({...p,interiors:{...brief('American football'),counts:{suite:120}}})))
  expect(saved.interiors!.counts.suite).toBe(120)
  expect(()=>readProject({...p,interiors:{...brief('Arena'),codes:{...brief('Arena').codes,sanitary:'None'}}})).toThrow(/interiors/)
  expect(()=>readProject({...p,interiors:{...brief('Arena'),counts:{moat:1}}})).toThrow(/interiors/)
 })
})

describe('venue survey',()=>{
 it('covers every region with plausible venues',()=>{
  expect(venues.length).toBeGreaterThanOrEqual(150)
  expect(new Set(venues.map(v=>v.name)).size).toBe(venues.length)
  for(const r of regions)expect(venues.filter(v=>v.region===r).length,r).toBeGreaterThanOrEqual(5)
  for(const v of venues){
   expect(v.capacity,v.name).toBeGreaterThan(10000)
   expect(v.capacity,v.name).toBeLessThan(140000)
   for(const m of metrics)if(v[m]!==undefined)expect(v[m],`${v.name} ${m}`).toBeGreaterThan(0)
   if(v.suites)expect(v.suites,v.name).toBeLessThanOrEqual(400)
   if(v.floor)expect(v.floor/v.capacity,v.name).toBeGreaterThan(.5)
   if(v.floor)expect(v.floor/v.capacity,v.name).toBeLessThan(8)
  }
  expect(infoboxes.length).toBeGreaterThan(100)
  expect(scanned.venues).toBeGreaterThan(3000)
  for(const [capacity,suites,region] of infoboxes)expect(capacity>=15000&&suites>0&&suites<=400&&region<regions.length).toBe(true)
 })

 it('keeps peer groups apart and falls back when one is thin',()=>{
  for(const a of archetypes)expect(peers(a).length,a).toBeGreaterThanOrEqual(8)
  expect(archetypes.reduce((n,a)=>n+peers(a).length,0)).toBe(venues.length)
  const nfl=benchmark('suites','American football')!,europe=benchmark('suites','European football')!
  expect(nfl.scope).toBe('American football')
  expect(nfl.n).toBeGreaterThanOrEqual(enough)
  expect(nfl.low<=nfl.median&&nfl.median<=nfl.high).toBe(true)
  // American stadiums sell far more suites for their size than European ones.
  expect(nfl.median).toBeLessThan(europe.median)
  expect(benchmark('shop','European football')!.scope).toBe('All venues')
  expect(seatsPer('lifts')!.n).toBeGreaterThan(20)
  expect(seatsPerSuite('North America')!.n).toBeGreaterThan(seatsPer('suites',venues.filter(v=>v.region==='North America'))!.n)
  expect(seatsPerSuite('Europe',2000)!.n).toBeLessThan(seatsPerSuite('Europe')!.n)
 })
})

describe('programme',()=>{
 it('gives every module one line with a reason',()=>{
  for(const a of archetypes)for(const seats of [18000,45000,80000]){
   const p=program(seats,brief(a))
   expect(p.lines.map(l=>l.kind).sort(),a).toEqual([...kinds].filter(k=>!['market','kiosk','islandBar','loge'].includes(k)).sort())
   for(const l of p.lines){
    expect(l.working.length,`${a} ${l.kind}`).toBeGreaterThan(8)
    expect(Number.isFinite(l.area)&&l.area>=0&&l.count>=0,`${a} ${l.kind}`).toBe(true)
    expect(Number.isInteger(l.count),`${a} ${l.kind}`).toBe(true)
    if(l.basis==='Rule')expect(l.rules.length,`${a} ${l.kind}`).toBeGreaterThan(0)
    if(!l.count)expect(l.area).toBe(0)
   }
   // Between a fifth of a square metre and two square metres of rooms for each seat.
   expect(p.area/seats,`${a} ${seats}`).toBeGreaterThan(.2)
   expect(p.area/seats,`${a} ${seats}`).toBeLessThan(2)
  }
 })

 it('follows the codes in the brief',()=>{
  const p=program(60000,brief('European football')),line=(k:string,q=p)=>q.lines.find(l=>l.kind===k)!
  expect(line('womenWC').units).toBe(125)
  expect(line('menWC').units).toBe(192+384)
  expect(line('accessibleWC').count).toBe(17)
  expect(p.needs).toMatchObject({wheelchairSpaces:250,turnstiles:91,concourseArea:15000,premiumSeats:4800,upperSeats:45000})
  expect(p.needs.stairWidth).toBeCloseTo(45000/(66*8))
  expect(line('stair').units).toBe(48)
  expect(line('commentary').units).toBe(10)
  expect(line('suite').basis).toBe('Survey')
  const us=program(60000,brief('American football'))
  expect(line('womenWC',us).units).toBe(513)
  expect(us.needs.wheelchairSpaces).toBe(311)
  expect(line('suite',us).count).toBeGreaterThan(line('suite').count)
  expect(us.needs.pointsOfSale).toBeGreaterThan(p.needs.pointsOfSale-1)
 })

 it('lets the designer fix a count',()=>{
  const b=brief('European football'),free=program(60000,b),fixed=program(60000,{...b,counts:{suite:40,ramp:2,escalator:0}})
  const line=(k:string,q:typeof free)=>q.lines.find(l=>l.kind===k)!
  expect(line('suite',fixed)).toMatchObject({count:40,basis:'Fixed',units:640})
  expect(line('ramp',fixed).count).toBe(2)
  expect(line('ramp',fixed).area).toBeGreaterThan(0)
  expect(line('escalator',fixed)).toMatchObject({count:0,area:0})
  expect(line('ramp',free).count).toBe(0)
  // Fewer suites leave more of the premium seats to the club lounge.
  expect(line('lounge',fixed).units).toBeGreaterThan(line('lounge',free).units)
 })

 it('checks lifts against the wheelchair users they must carry',()=>{
  const check=liftsFor(250,4.5)
  expect(check.pairs).toBe(1)
  expect(check.trips).toBe(250)
  expect(check.cars).toBe(Math.ceil(250*check.roundTrip/1200))
  expect(liftsFor(250,4.5,20,2500).cars).toBeLessThan(check.cars)
 })
})
