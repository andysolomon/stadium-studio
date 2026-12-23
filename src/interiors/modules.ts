/**
 * The interior module catalogue: every room or fixture the generator can place behind the seats.
 *
 * A module is sized from the thing a brief counts (points of sale, water closets, guests), so a programme turns into
 * floor area by arithmetic. Dimensions that follow a design rule carry its id; `assumed` says in words what no source
 * fixed. Frontage runs along the concourse, depth is across it, all in metres.
 */
import {Schema} from 'effect'
import {integer,list,n,oneOf,type Plain} from '../model/checks'
import {lookSchema} from './look'
import {type Rule,accessCodes,booth,cubicle,egressCodes,escalator,firstAidArea,loungeArea,nflProgramme,pressBox,queueDepth,ramp,saleCodes,sales,sanitaryCodes,stair,suite,uefa} from './standards'

export const kinds=['stand','market','kiosk','bar','islandBar','womenWC','menWC','accessibleWC','changingPlaces','shop','merch','suite','loge','lounge','pantry','commentary','studio','camera','press','stair','escalator','lift','ramp','firstAid','control','kitchen','cellar'] as const
export type Kind=typeof kinds[number]
export const categories=['Food and drink','Toilets','Retail','Hospitality','Press and broadcast','Circulation','Support'] as const
export type Category=typeof categories[number]
/** What a concourse level is for. The generator only offers a module the levels it belongs on. */
export const levelKinds=['Public','Club','Suite','Media','Service'] as const
export type LevelKind=typeof levelKinds[number]
/** Where a module sits across the concourse: against the outer wall, under the seating rake, free-standing, looking into the bowl, in a core, or out of public view. */
export type Zone='Outer wall'|'Under the rake'|'Island'|'Bowl edge'|'Core'|'Back of house'
export const services=['Water','Drain','Power','Extract','Data','Beer','Chilled'] as const
export type Service=typeof services[number]
export type Size={frontage:number;depth:number}
export type Spec={
 name:string;category:Category
 /** What a brief counts for this module, and the fewest, usual and most of it in one module. */
 unit:string;units:readonly [min:number,usual:number,max:number]
 zone:Zone;levels:readonly LevelKind[]
 /** Plan size for a number of units. `rise` is the storey height, which only circulation needs. */
 size:(units:number,rise?:number)=>Size
 /** Clear floor in front, for a queue or a door swing or a lift lobby. */
 apron:number
 /** Clear height it needs under the slab above. */
 height:number
 /** Distance to keep from the mouth of a vomitory, so a queue never stands in an exit route. */
 clear:number
 services:readonly Service[]
 /** Something this module has to be near, measured along the walking route. */
 reach?:{to:Kind|'seat'|'wheelchair space';metres:number;rule?:Rule}
 rules:readonly Rule[]
 assumed:string
}
/** Design allowance for a two-row brief. A built bay can fit fewer rows. */
export const suiteRows=2
const up=(x:number)=>Math.ceil(x-1e-9)||0
const nfl=sales['NFL programme 2002'],counter=nfl.counter,queue=8
/** Height a switchback ramp must climb in one loop to pass over itself: headroom and the slab. */
export const rampLoop=2.7
const rect=(area:number,depth:number):Size=>({frontage:area/depth,depth})
/** Cubicles in two rows across an aisle, with a run of basins and a lobby that hides the room from the concourse. */
const toilets=(fixtures:number,basins:number,depth:number):Size=>({frontage:up(fixtures/2)*cubicle.width+up(basins/2)*cubicle.width+2.4,depth})
export const modules:Record<Kind,Spec>={
 stand:{name:'Concession stand',category:'Food and drink',unit:'points of sale',units:[2,6,12],zone:'Outer wall',levels:['Public','Club'],
  size:n=>({frontage:n*counter+.9,depth:nfl.depth!}),apron:queueDepth(queue,counter),height:3,clear:1.5,services:['Water','Drain','Power','Extract','Data'],
  rules:['mn-2002-general-concession-pos','fruin-queue-densities','ada-2010-sales-counter-parallel'],assumed:'A 0.9 m staff door beside the counter, a queue of eight at each point of sale, and the clear height.'},
 market:{name:'Walk-through market',category:'Food and drink',unit:'checkouts',units:[4,8,16],zone:'Outer wall',levels:['Public','Club'],
  size:n=>({frontage:Math.max(8,n*1.5),depth:9}),apron:1.8,height:3,clear:1.5,services:['Power','Data','Chilled','Drain'],
  rules:[],assumed:'The whole plan. Operators publish throughput for these, not floor area: 1.5 m of frontage a checkout and 9 m deep.'},
 kiosk:{name:'Kiosk',category:'Food and drink',unit:'points of sale',units:[1,2,4],zone:'Island',levels:['Public','Club'],
  size:n=>({frontage:Math.max(2.4,up(n/2)*sales.FIFA.counter+1.4),depth:2.4}),apron:queueDepth(queue,sales.FIFA.counter),height:2.7,clear:3,services:['Power','Data','Water','Drain'],
  rules:['fifa-concession-pos-width','fruin-queue-densities'],assumed:'A 2.4 m square cart footprint serving from two sides.'},
 bar:{name:'Bar',category:'Food and drink',unit:'metres of counter',units:[6,18,65],zone:'Outer wall',levels:['Public','Club','Suite'],
  size:n=>({frontage:n,depth:3.2}),apron:queueDepth(4,sales.FIFA.counter),height:3,clear:1.5,services:['Water','Drain','Power','Beer','Data'],reach:{to:'cellar',metres:30,rule:'drinksie-2017-python-length'},
  rules:['fifa-concession-pos-width','thfc-goal-line-bar-65m','drinksie-2017-python-length','adm-2015-bar-counter-850'],assumed:'A 3.2 m depth for counter, serving aisle and back bar, and a queue four deep. One point of sale to each metre of counter.'},
 islandBar:{name:'Island bar',category:'Food and drink',unit:'metres of counter',units:[12,24,48],zone:'Island',levels:['Public','Club'],
  size:n=>({frontage:n/2-2.4,depth:4.8}),apron:queueDepth(4,sales.FIFA.counter),height:3,clear:3,services:['Water','Drain','Power','Beer','Data'],reach:{to:'cellar',metres:30,rule:'drinksie-2017-python-length'},
  rules:['fifa-concession-pos-width','drinksie-2017-python-length'],assumed:'Counter on all four sides of a 4.8 m wide island.'},
 womenWC:{name:'Women’s toilets',category:'Toilets',unit:'water closets',units:[6,24,60],zone:'Outer wall',levels:['Public','Club','Suite','Media'],
  size:n=>toilets(n,n/2,2*cubicle.depth+1.5),apron:1.5,height:2.7,clear:1.5,services:['Water','Drain','Power','Extract'],reach:{to:'seat',metres:152,rule:'ipc-2018-toilet-travel-distance'},
  rules:['ipc-2021-fixture-clearances','ipc-2018-toilet-travel-distance'],assumed:'A 1.5 m aisle, one basin to two closets on plan, and a 2.4 m screened lobby.'},
 menWC:{name:'Men’s toilets',category:'Toilets',unit:'urinals and water closets',units:[8,30,80],zone:'Outer wall',levels:['Public','Club','Suite','Media'],
  size:n=>toilets(n,n/4,cubicle.depth+1.5+.6),apron:1.5,height:2.7,clear:1.5,services:['Water','Drain','Power','Extract'],reach:{to:'seat',metres:152,rule:'ipc-2018-toilet-travel-distance'},
  rules:['ipc-2021-fixture-clearances','ipc-2018-toilet-travel-distance'],assumed:'Urinals along one wall and closets along the other across a 1.5 m aisle, one basin to four fixtures on plan, and a 2.4 m screened lobby.'},
 accessibleWC:{name:'Accessible toilet',category:'Toilets',unit:'rooms',units:[1,1,4],zone:'Outer wall',levels:['Public','Club','Suite','Media'],
  size:n=>({frontage:n*(cubicle.accessible[0]+.1),depth:cubicle.accessible[1]}),apron:1.5,height:2.4,clear:1.5,services:['Water','Drain','Power','Extract'],reach:{to:'wheelchair space',metres:40,rule:'uk-accessible-stadia-wc-per-15'},
  rules:['uk-ni-accessible-wc-size','uk-accessible-stadia-wc-per-15','uefa-2025-accessible-toilets'],assumed:'A 100 mm wall between rooms.'},
 changingPlaces:{name:'Changing Places toilet',category:'Toilets',unit:'rooms',units:[1,1,2],zone:'Outer wall',levels:['Public'],
  size:n=>rect(n*cubicle.changingPlaces,4),apron:1.5,height:2.4,clear:1.5,services:['Water','Drain','Power','Extract'],
  rules:['uk-changing-places-room-size'],assumed:'A 3 by 4 m room; the source gives the area only.'},
 shop:{name:'Fan shop',category:'Retail',unit:'square metres',units:[150,900,2200],zone:'Outer wall',levels:['Public'],
  size:n=>rect(n,Math.sqrt(n/2)),apron:3,height:3.6,clear:3,services:['Power','Data'],
  rules:['thfc-spurs-shop-area','mufc-megastore-area','mcfc-city-store-area','mn-2002-retail-program'],assumed:'A plan twice as wide as it is deep, a 3 m apron at the doors and the clear height. The largest club shops run to about 2,100 square metres.'},
 merch:{name:'Merchandise stand',category:'Retail',unit:'stands',units:[1,1,2],zone:'Outer wall',levels:['Public','Club'],
  size:n=>rect(n*nflProgramme.merchStand,nfl.depth!),apron:queueDepth(4,1.2),height:3,clear:1.5,services:['Power','Data'],
  rules:['mn-2002-retail-program','fruin-queue-densities'],assumed:'The same depth as a concession stand and a queue four deep.'},
 suite:{name:'Suite',category:'Hospitality',unit:'guests',units:[8,16,24],zone:'Bowl edge',levels:['Suite','Club'],
  size:n=>{const frontage=Math.max(3,up(n*suite.seats/(suite.seats+suite.stools)/suiteRows)*suite.seatWidth+.3);return{frontage,depth:n*loungeArea.guest[1]/frontage}},
  apron:suiteRows*suite.tread,height:2.7,clear:0,services:['Water','Drain','Power','Data','Chilled'],reach:{to:'pantry',metres:60},
  rules:['mn-2002-suite-types','mn-2002-suite-seat-size','fifa-hospitality-lounge-area-per-guest','mls-2008-suite-seating'],assumed:'Three guests in four have a fixed seat, in two rows on the balcony; the room behind is 1.8 square metres a guest. The balcony is the apron. The reach to a pantry is a working figure, not a rule.'},
 loge:{name:'Loge box',category:'Hospitality',unit:'guests',units:[4,6,8],zone:'Bowl edge',levels:['Club','Suite'],
  size:n=>({frontage:up(n/2)*suite.seatWidth+.3,depth:2*suite.tread+.6}),apron:0,height:2.4,clear:0,services:['Power','Data'],
  rules:['fer-lca-suite-capacity','mn-2002-suite-seat-size'],assumed:'Two rows of seats with a 0.6 m drink rail behind. The source gives six seats a box, not its size.'},
 lounge:{name:'Club lounge',category:'Hospitality',unit:'guests',units:[150,800,3000],zone:'Outer wall',levels:['Club'],
  size:n=>rect(n*loungeArea.clubSeat,Math.min(18,Math.sqrt(n*loungeArea.clubSeat/3))),apron:0,height:3.6,clear:0,services:['Water','Drain','Power','Extract','Data','Beer','Chilled'],
  rules:['mn-2002-club-lounge-area','fifa-hospitality-lounge-area-per-guest'],assumed:'A plan three times as long as it is deep, up to 18 m deep, and the clear height.'},
 pantry:{name:'Suite pantry',category:'Hospitality',unit:'rooms',units:[1,1,1],zone:'Back of house',levels:['Suite','Club'],
  size:n=>rect(n*nflProgramme.pantry,8),apron:0,height:2.7,clear:0,services:['Water','Drain','Power','Extract','Chilled'],
  rules:['mn-2002-suite-support'],assumed:'An 8 m depth. The programme gives four pantries of 74 square metres for 150 suites.'},
 commentary:{name:'Commentary position',category:'Press and broadcast',unit:'positions',units:[1,5,25],zone:'Bowl edge',levels:['Media'],
  size:n=>({frontage:n*uefa.desk,depth:booth[1]}),apron:1.2,height:2.4,clear:0,services:['Power','Data'],
  rules:['uefa-2025-commentary-positions','uefa-2025-commentary-desk','laliga-2018-booths-and-pitchside','pl-2025-uk-commentary-position'],assumed:'A 1.2 m access aisle behind the desks.'},
 studio:{name:'Television studio',category:'Press and broadcast',unit:'studios',units:[1,2,4],zone:'Bowl edge',levels:['Media'],
  size:n=>({frontage:n*(uefa.studio[0]+.2),depth:uefa.studio[1]}),apron:1.5,height:uefa.studio[2],clear:0,services:['Power','Data','Chilled'],
  rules:['uefa-2025-broadcast-studios','pl-2025-tv-studios','pl-2025-tv-studio-new-build'],assumed:'A 200 mm acoustic wall between studios and a 1.5 m corridor.'},
 camera:{name:'Main camera platform',category:'Press and broadcast',unit:'cameras',units:[1,3,5],zone:'Bowl edge',levels:['Media','Suite','Public'],
  size:n=>({frontage:Math.max(2,n*2),depth:2}),apron:0,height:2.4,clear:0,services:['Power','Data'],
  rules:['uefa-2025-main-camera-platform-size','uefa-2025-main-camera-angle','pl-2025-tv-gantry-size','nfl-1998-bc2-camera-angles'],assumed:'Clear height over the platform.'},
 press:{name:'Press box',category:'Press and broadcast',unit:'seats',units:[10,60,250],zone:'Bowl edge',levels:['Media'],
  size:n=>{const frontage=up(n/3)*pressBox.station;return{frontage,depth:Math.max(3*1.2,n*pressBox.area/pressBox.seats/frontage)}},apron:1.2,height:2.4,clear:0,services:['Power','Data'],
  rules:['mn-2002-press-box-writers','uefa-2025-media-seating','pl-2025-press-seats'],assumed:'Three stepped rows of desks, each at least 1.2 m deep.'},
 stair:{name:'Stair',category:'Circulation',unit:'channels',units:[1,1,2],zone:'Core',levels:levelKinds,
  size:(n,rise=4.5)=>{const s=stair(rise,'Green Guide'),each=Math.min(12,up(s.risers/2));return{frontage:(each-1)*s.going+2*s.landing,depth:2*n*1.8+.3}},apron:1.8,height:2.4,clear:0,services:['Power'],
  rules:['green-guide-5-stair-width','green-guide-5-stair-going-riser','green-guide-5-stair-flight-risers','green-guide-5-stair-landing'],assumed:'Two flights side by side that switch back at each landing, so one plan serves any number of storeys. 300 mm for the wall between the flights and the balustrades.'},
 escalator:{name:'Escalator',category:'Circulation',unit:'escalators',units:[1,2,4],zone:'Core',levels:['Public','Club','Suite'],
  size:(n,rise=4.5)=>({frontage:n*1.6,depth:escalator(rise).length}),apron:2.5,height:2.3,clear:0,services:['Power'],
  rules:['en115-escalator-capacity','en115-escalator-inclination','en115-escalator-horizontal-steps','en115-escalator-landing-clearance','green-guide-5-escalators-not-evacuation','ibc-2021-escalators-not-egress'],assumed:'1.6 m across each escalator with its balustrades, and no allowance for the truss beyond the steps. The apron is needed at both ends.'},
 lift:{name:'Lift',category:'Circulation',unit:'cars',units:[1,2,6],zone:'Core',levels:levelKinds,
  size:n=>({frontage:n*2.6,depth:2.9}),apron:1.5,height:2.4,clear:0,services:['Power','Data'],
  rules:['en81-20-rated-load-car-area','en81-70-car-types','lift-car-sizes-owner-standard','practice-lift-space-per-passenger'],assumed:'A 2.6 by 2.9 m shaft around a 1,600 kg car of 1.7 by 2.0 m.'},
 ramp:{name:'Ramp',category:'Circulation',unit:'lanes of 1.2 m',units:[1,1,3],zone:'Core',levels:['Public','Club','Service'],
  size:n=>({frontage:ramp(rampLoop/2,'Green Guide').length+2*1.8,depth:2*n*1.2+.3}),apron:1.8,height:2.4,clear:0,services:['Power'],
  rules:['green-guide-5-ramp-gradient','part-k-ramps','green-guide-5-exit-route-width'],assumed:'Two runs side by side that switch back, each side climbing 1.35 m so a loop clears the head of the one below it. A landing of 1.8 m at either end.'},
 firstAid:{name:'First aid room',category:'Support',unit:'rooms',units:[1,1,1],zone:'Outer wall',levels:['Public'],
  size:n=>rect(n*firstAidArea(15001),5),apron:1.5,height:2.4,clear:1.5,services:['Water','Drain','Power','Data'],
  rules:['gg5-first-aid-room-size'],assumed:'A 5 m square room. The source gives 25 square metres above 15,000 capacity and 15 below.'},
 control:{name:'Control room',category:'Support',unit:'rooms',units:[1,1,1],zone:'Bowl edge',levels:['Media','Suite'],
  size:n=>rect(n*nflProgramme.control,6),apron:0,height:2.4,clear:0,services:['Power','Data','Chilled'],
  rules:['mn-2002-security-control','uefa-2025-control-room'],assumed:'A 6 m depth with a view of the whole bowl.'},
 kitchen:{name:'Production kitchen',category:'Support',unit:'square metres',units:[120,465,930],zone:'Back of house',levels:['Service','Club','Public'],
  size:n=>rect(n,Math.sqrt(n/1.5)),apron:0,height:3,clear:0,services:['Water','Drain','Power','Extract','Chilled'],
  rules:['mn-2002-kitchen-commissary-areas'],assumed:'The plan shape. The programme gives 465 square metres for a 61,800-seat stadium.'},
 cellar:{name:'Beer cold room',category:'Support',unit:'square metres',units:[20,80,160],zone:'Back of house',levels:['Service','Public','Club'],
  size:n=>rect(n,Math.sqrt(n/1.5)),apron:0,height:2.4,clear:0,services:['Power','Chilled','Beer','Drain'],
  rules:['mn-2002-kitchen-commissary-areas','drinksie-2017-cold-room-temp','drinksie-2017-python-length'],assumed:'The plan shape. The programme gives 632 square metres of beer rooms for 61,800 seats.'},
}
/** Floor a module takes, with and without the clear floor in front of it. */
export function footprint(kind:Kind,units:number,rise?:number){
 const m=modules[kind],s=m.size(units,rise)
 return{...s,apron:m.apron,area:s.frontage*s.depth,gross:s.frontage*(s.depth+m.apron)}
}
/** Modules a level of this kind may hold. */
export const offered=(level:LevelKind)=>kinds.filter(k=>modules[k].levels.includes(level))

/** Building traditions the survey separates. Each brings its usual codes and its own benchmarks for what no code sets. */
export const archetypes=['European football','American football','Ballpark','Arena','World football'] as const
export type Archetype=typeof archetypes[number]
const codes=Schema.Struct({sanitary:oneOf(sanitaryCodes),access:oneOf(accessCodes),egress:oneOf(egressCodes),sales:oneOf(saleCodes)})
export type Codes=Plain<typeof codes>
/** How many of each room, where the design fixes it. */
const counts=Schema.Record(Schema.String,integer(0,5000)).check(Schema.isPropertyNames(oneOf(kinds),{message:'Expected kinds of room.'}))
/**
 * The interior brief saved with a project. Everything is derived from the seat count unless `counts` fixes it.
 * `levels` names each concourse from the ground up; `premium` is the share of seats in suites and clubs.
 */
export const interiorsSchema=Schema.Struct({
 archetype:oneOf(archetypes),codes,uefa:integer(1,4),premium:n(0,.4),served:n(.3,.5),queue:integer(2,20),
 levels:list(oneOf(levelKinds),8),counts,
 /** Finishes and names, where the venue has its own. */
 look:Schema.optional(lookSchema),
})
export type Interiors=Omit<Plain<typeof interiorsSchema>,'counts'>&{counts:Partial<Record<Kind,number>>}
export const usualCodes:Record<Archetype,Codes>={
 'European football':{sanitary:'UEFA 2025',access:'Accessible Stadia',egress:'Green Guide',sales:'FIFA'},
 'American football':{sanitary:'IPC 2021',access:'ADA 2010',egress:'IBC 2021',sales:'NFL programme 2002'},
 'Ballpark':{sanitary:'IPC 2021',access:'ADA 2010',egress:'IBC 2021',sales:'NFL programme 2002'},
 'Arena':{sanitary:'IPC 2021',access:'ADA 2010',egress:'IBC 2021',sales:'MLS 2008'},
 'World football':{sanitary:'FIFA 2011',access:'UEFA 2025',egress:'Green Guide',sales:'FIFA'},
}
export const brief=(archetype:Archetype):Interiors=>({
 archetype,codes:usualCodes[archetype],uefa:4,premium:archetype==='European football'||archetype==='World football'?.08:.11,served:.5,queue:8,
 levels:archetype==='Arena'?['Public','Suite','Public']:['Public','Club','Suite','Public'],counts:{},
})
