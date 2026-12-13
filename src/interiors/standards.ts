/**
 * Design rules for stadium interiors, written as calculators.
 *
 * Every constant comes from a rule in docs/research/interiors/standards.json. The id beside it is the key there, where
 * the clause, the quoted text and the link are kept, and src/tests/interiors.test.ts checks the two agree.
 * Metres, seconds and people unless a name says otherwise. What no source fixed is listed in docs/interiors.md.
 */
export const cited=[
 'ipc-2021-a5-wc-male','ipc-2021-a5-wc-female','ipc-2021-a4-a5-lavatories','ipc-2021-fixture-calc-50-50','ipc-2021-urinal-substitution','ipc-2018-toilet-travel-distance','ipc-2021-fixture-clearances',
 'uefa-2025-male-ratios','uefa-2025-female-ratios','fifa-2011-toilets-per-1000','fifa-2011-population-overlap',
 'bs6465-interval-venues-male-wc','bs6465-interval-venues-urinals','bs6465-interval-venues-female-wc','bs6465-interval-venues-washbasins',
 'au-ncc-2022-sports-male-spectators','au-ncc-2022-sports-female-spectators','au-ncc-2022-equal-sexes','de-mvstaettvo-toilets-table',
 'usage-rawls-restroom-time','uk-standard-cubicle-size','ada-2010-wheelchair-compartment-size','uk-ni-accessible-wc-size','uk-changing-places-room-size',
 'ada-2010-wheelchair-spaces-table','uk-accessible-stadia-wheelchair-table','uefa-2025-wheelchair-spaces-home','de-mvstaettvo-wheelchair-places',
 'uk-accessible-stadia-wc-per-15','uefa-2025-accessible-toilets','uk-accessible-stadia-wheelchair-bay',
 'green-guide-5-flow-level','green-guide-5-flow-stepped','green-guide-5-egress-time','green-guide-5-emergency-evacuation-time','green-guide-5-exit-route-width',
 'green-guide-5-stair-width','green-guide-5-stair-going-riser','green-guide-5-stair-flight-risers','green-guide-5-stair-landing','green-guide-5-ramp-gradient',
 'green-guide-5-concourse-occupancy','green-guide-5-concourse-area-per-person','green-guide-5-turnstile-rate','green-guide-5-travel-distance','green-guide-5-escalators-not-evacuation',
 'ibc-2021-egress-capacity-stairs','ibc-2021-egress-capacity-level','ibc-2021-table-1030-6-2-smoke-protected','ibc-2021-open-air-capacity','ibc-2021-stair-riser-tread','ibc-2021-stair-width',
 'ibc-2021-stair-rise-and-landings','ibc-2021-ramp-slope','ibc-2021-escalators-not-egress','nfpa101-nominal-flow-time','part-k-ramps',
 'en115-escalator-capacity','en115-escalator-inclination','en115-escalator-horizontal-steps','en115-escalator-landing-clearance',
 'en81-20-rated-load-car-area','lift-capacity-factor-80-percent','lift-traffic-typical-parameters','lift-interval-and-waiting-time','en81-70-car-types','lift-car-sizes-owner-standard',
 'mls-turnstile-ratio','mn-2002-turnstiles-and-services','mls-concourse-area-per-person','fruin-queue-densities',
 'fifa-concession-pos-ratio','fifa-concession-pos-width','mls-2008-pos-ratio','mls-2008-pos-counter-length','mn-2002-general-concession-pos','mn-2002-club-concession-pos','concacaf-2026-concession-points',
 'ada-2010-sales-counter-parallel','adm-2015-bar-counter-850','drinksie-2017-python-length','drinksie-2017-cold-room-temp','thfc-goal-line-bar-65m',
 'uefa-2025-commentary-positions','uefa-2025-commentary-desk','uefa-2025-main-camera-angle','uefa-2025-main-camera-platform-size','uefa-2025-broadcast-studios','uefa-2025-broadcast-compound',
 'uefa-2025-media-seating','uefa-2025-vip-seats','uefa-2025-control-room','pl-2025-tv-gantry-size','pl-2025-uk-commentary-position','pl-2025-international-commentary-positions',
 'pl-2025-tv-studios','pl-2025-tv-studio-new-build','pl-2025-ob-compound','pl-2025-press-seats','laliga-2018-booths-and-pitchside','nfl-1998-bc2-camera-angles','mn-2002-press-box-writers','mn-2002-broadcast-booths',
 'fifa-hospitality-lounge-area-per-guest','fifa-vip-lounge-area-per-guest','fifa-hospitality-seat-size','mn-2002-suite-types','mn-2002-suite-seat-size','mn-2002-suite-support','mn-2002-club-lounge-area',
 'mls-2008-suite-seating','fer-lca-suite-capacity','sportico-nfl-premium-share','gg5-first-aid-room-size','mn-2002-security-control','mn-2002-retail-program','mn-2002-kitchen-commissary-areas',
 'thfc-spurs-shop-area','mufc-megastore-area','mcfc-city-store-area','practice-lift-space-per-passenger','fifa-first-aid-per-concourse',
] as const
export type Rule=typeof cited[number]
const up=(x:number)=>Math.ceil(x-1e-9)||0
const foot=.3048,inch=.0254,sqft=foot*foot

// Toilets

export const sanitaryCodes=['IPC 2021','UEFA 2025','FIFA 2011','BS 6465','NCC 2022','MVStättVO'] as const
export type SanitaryCode=typeof sanitaryCodes[number]
/** `men` and `women` are the design populations, which overlap where a code sizes each sex for a crowd that leans its way. */
export type Fixtures={men:number;women:number;womenWC:number;menWC:number;urinals:number;womenBasins:number|null;menBasins:number|null;rules:Rule[]}
/** Share of the crowd each code sizes for. UEFA and FIFA add up to more than the whole crowd on purpose. */
export const sexShares:Record<SanitaryCode,readonly [men:number,women:number]>={
 'IPC 2021':[.5,.5],'UEFA 2025':[.8,.25],'FIFA 2011':[.85,.35],'BS 6465':[.5,.5],'NCC 2022':[.5,.5],'MVStättVO':[.5,.5],
}
/** One fixture for every `first` people up to `limit`, and one for every `rest` after that. */
const banded=(people:number,first:number,limit:number,rest:number)=>Math.min(people,limit)/first+Math.max(0,people-limit)/rest
/** Steps of a table, then one more for every `each` people past the last step. */
const stepped=(people:number,steps:readonly number[],each:number)=>{
 const i=steps.findIndex(s=>people<=s)
 return people<=0?0:i>=0?i+1:steps.length+up((people-steps[steps.length-1])/each)
}
/** Toilet fixtures a code asks for. `shares` replaces the code's own split of the crowd, where it has one. */
export function sanitary(code:SanitaryCode,spectators:number,shares=sexShares[code]):Fixtures{
 const men=spectators*shares[0],women=spectators*shares[1]
 if(code==='IPC 2021'){
  // Assembly group A-5. Urinals may take the place of up to 67% of the men's water closets.
  const closets=up(banded(men,75,1500,120)),urinals=Math.floor(closets*.67)
  return{men,women,womenWC:up(banded(women,40,1520,60)),menWC:closets-urinals,urinals,womenBasins:up(women/150),menBasins:up(men/200),rules:['ipc-2021-a5-wc-male','ipc-2021-a5-wc-female','ipc-2021-a4-a5-lavatories','ipc-2021-fixture-calc-50-50','ipc-2021-urinal-substitution']}
 }
 if(code==='UEFA 2025')return{men,women,womenWC:up(women/120),menWC:up(men/250),urinals:up(men/125),womenBasins:up(women/120),menBasins:up(men/250),rules:['uefa-2025-male-ratios','uefa-2025-female-ratios']}
 if(code==='FIFA 2011')return{men,women,womenWC:up(women*.028),menWC:up(men*.003),urinals:up(men*.015),womenBasins:up(women*.014),menBasins:up(men*.006),rules:['fifa-2011-toilets-per-1000','fifa-2011-population-overlap']}
 if(code==='BS 6465'){
  // Venues with intervals, where the whole crowd goes at once.
  const menWC=men>0?2+up(Math.max(0,men-250)/250):0,urinals=men>0?2+up(Math.max(0,men-50)/50):0
  const womenWC=women<=0?0:2+up(Math.min(Math.max(0,women-20),480)/20)+up(Math.max(0,women-500)/25)
  return{men,women,womenWC,menWC,urinals,womenBasins:womenWC?1+up(womenWC/2):0,menBasins:menWC+up(urinals/5),rules:['bs6465-interval-venues-male-wc','bs6465-interval-venues-urinals','bs6465-interval-venues-female-wc','bs6465-interval-venues-washbasins']}
 }
 if(code==='NCC 2022')return{men,women,womenWC:stepped(women,[15,60,120],70),menWC:stepped(men,[250,500],500),urinals:up(men/100),womenBasins:stepped(women,[60,200,350],150),menBasins:up(men/150),rules:['au-ncc-2022-sports-male-spectators','au-ncc-2022-sports-female-spectators','au-ncc-2022-equal-sexes']}
 // MVStättVO counts places, not sexes: a number of each fixture per hundred places, falling as the venue grows.
 const band=(first:number,a:number,b:number,c:number)=>spectators<=0?0:up(first+a*Math.max(0,Math.min(spectators,1000)-100)/100+b*Math.max(0,Math.min(spectators,20000)-1000)/100+c*Math.max(0,spectators-20000)/100)
 return{men,women,womenWC:band(3,1.2,.9,.6),menWC:band(1,.4,.3,.2),urinals:band(2,.8,.6,.4),womenBasins:null,menBasins:null,rules:['de-mvstaettvo-toilets-table']}
}
/** Mean seconds a visit takes at a sports arena, door to door. The reason women need more fixtures than men for the same wait. */
export const visit={women:152.5,men:83.6,rule:'usage-rawls-restroom-time' as Rule}
/** People a block of fixtures clears in a break, if every fixture is in use throughout. */
export const cleared=(fixtures:number,seconds:number,minutes=15)=>Math.floor(fixtures*minutes*60/seconds)
/** Furthest a spectator should walk to a toilet, and never more than one storey up or down. */
export const toiletTravel=152
export const cubicle={width:.762,depth:1.524,ukWidth:.75,ukDepth:1.5,front:.533,accessible:[1.5,2.2] as const,changingPlaces:12}

// Accessible viewing

export const accessCodes=['ADA 2010','Accessible Stadia','UEFA 2025','MVStättVO'] as const
export type AccessCode=typeof accessCodes[number]
export function wheelchairSpaces(code:AccessCode,seats:number):{spaces:number;rules:Rule[]}{
 if(code==='ADA 2010'){
  const spaces=seats<4?0:seats<=25?1:seats<=50?2:seats<=150?4:seats<=300?5:seats<=500?6:seats<=5000?6+up((seats-500)/150):36+up((seats-5000)/200)
  return{spaces,rules:['ada-2010-wheelchair-spaces-table']}
 }
 if(code==='Accessible Stadia'){
  const spaces=seats<10000?Math.max(6,up(seats/100)):seats<20000?100+up((seats-10000)/1000*5):seats<40000?150+up((seats-20000)/1000*3):210+up((seats-40000)/1000*2)
  return{spaces,rules:['uk-accessible-stadia-wheelchair-table']}
 }
 if(code==='UEFA 2025')return{spaces:up(seats*.005),rules:['uefa-2025-wheelchair-spaces-home']}
 return{spaces:Math.max(2,up(Math.min(seats,5000)*.01+Math.max(0,seats-5000)*.005)),rules:['de-mvstaettvo-wheelchair-places']}
}
/** Accessible toilets for a number of wheelchair users, each within forty metres of the spaces it serves. UEFA adds one for every ten users past the first fifteen. */
export const accessibleToilets=(spaces:number,code:AccessCode='Accessible Stadia')=>spaces<=0?0:code==='UEFA 2025'?1+up(Math.max(0,spaces-15)/10):up(spaces/15)
export const accessibleToiletReach=40
/** A wheelchair bay, and a bay with a helper beside it. */
export const bay={width:.9,depth:1.4,withHelper:1.4}

// Getting out

/** People per metre of width per minute. */
export const flow={level:82,stepped:66} as const
export type Surface=keyof typeof flow
export const egressMinutes={normal:8,highRisk:2.5}
/** Clear width a route needs to pass a crowd in the time allowed. */
export const exitWidth=(people:number,surface:Surface,minutes=egressMinutes.normal)=>people/(flow[surface]*minutes)
export const exitCapacity=(width:number,surface:Surface,minutes=egressMinutes.normal)=>Math.floor(width*flow[surface]*minutes)
export const minimumRoute=1.2
/** Furthest a seat may be from the start of the exit system. */
export const seatToExit=30
export type Protection='Enclosed'|'Smoke-protected'|'Open air'
const smokeTable:readonly [seats:number,stepped:number,level:number][]=[[5000,.2,.15],[10000,.13,.1],[15000,.096,.07],[20000,.076,.056],[25000,.06,.044]]
/** Metres of egress width per occupant under the International Building Code. Smoke-protected seating is read between the rows of its table. */
export function ibcWidth(seats:number,surface:Surface,protection:Protection):number{
 const col=surface==='stepped'?1:2
 if(protection==='Enclosed')return(surface==='stepped'?.3:.2)*inch
 if(protection==='Open air')return(surface==='stepped'?.08:.06)*inch
 const hi=smokeTable.findIndex(r=>seats<=r[0])
 if(hi===0)return smokeTable[0][col]*inch
 if(hi<0)return smokeTable[smokeTable.length-1][col]*inch
 const a=smokeTable[hi-1],b=smokeTable[hi]
 return(a[col]+(b[col]-a[col])*(seats-a[0])/(b[0]-a[0]))*inch
}
/** Seconds NFPA 101 allows for the crowd to clear smoke-protected seating. */
export const flowTime=(seats:number)=>Math.max(200,Math.min(660,200+(seats-2000)/50))
/** Concourse floor, at half a square metre for each person expected on it. The share is the part of the crowd there at the peak. */
export const concourseArea=(served:number,share=.5,each=.5)=>served*share*each
export const concourseShare=[.3,.5] as const
/** Entry points needed to admit the crowd in the hour before the start. */
export const turnstiles=(capacity:number,hours=1,perHour=660)=>up(capacity/(perHour*hours))
export const turnstileRatios={'MLS 2008':750,'NFL programme 2002':1000}

// Stairs, ramps, escalators and lifts

export const egressCodes=['Green Guide','IBC 2021'] as const
export type EgressCode=typeof egressCodes[number]
export type Stair={risers:number;riser:number;going:number;flights:number;landing:number;run:number;ok:boolean;rules:Rule[]}
/** A straight stair for a rise. `run` is its length on plan with the landings between flights; `width` is one channel between handrails. */
export function stair(rise:number,code:EgressCode,width=1.8):Stair{
 const us=code==='IBC 2021',maxRiser=us?.178:.17,going=us?.279:.305
 const risers=Math.max(1,up(rise/maxRiser)),riser=rise/risers
 const perFlight=us?Math.max(1,Math.floor(3.658/riser+1e-9)):12,flights=up(risers/perFlight)
 const landing=us?Math.min(width,1.219):width
 return{risers,riser,going,flights,landing,run:(risers-flights)*going+(flights-1)*landing,ok:riser>=(us?.102:.15)-1e-9&&width>=(us?1.118:1.2)-1e-9&&(us||width<=1.8+1e-9),
  rules:us?['ibc-2021-stair-riser-tread','ibc-2021-stair-width','ibc-2021-stair-rise-and-landings']:['green-guide-5-stair-going-riser','green-guide-5-stair-flight-risers','green-guide-5-stair-width','green-guide-5-stair-landing']}
}
/** Stair channels needed to empty a level, and the width they add up to. */
export function stairsFor(people:number,code:EgressCode,minutes=egressMinutes.normal,channel=1.8,seats=people,protection:Protection='Open air'){
 const width=code==='IBC 2021'?people*ibcWidth(seats,'stepped',protection):exitWidth(people,'stepped',minutes)
 return{width,channels:Math.max(2,up(width/channel))}
}
export type Ramp={slope:number;runs:number;landing:number;length:number;rules:Rule[]}
/** A ramp for a rise, with a level landing between runs. `length` is measured along the walking line. */
export function ramp(rise:number,code:EgressCode):Ramp{
 // Green Guide: 1 in 20 where a flight is up to 10 m long. Building code and ADA: 1 in 12, rising no more than 762 mm in a run.
 const us=code==='IBC 2021',slope=us?1/12:1/20,perRun=us?.762:.5,landing=us?1.525:1.5
 const runs=Math.max(1,up(rise/perRun))
 return{slope,runs,landing,length:rise/slope+(runs-1)*landing,rules:us?['ibc-2021-ramp-slope']:['green-guide-5-ramp-gradient','part-k-ramps']}
}
/** People an escalator carries in an hour, by step width in millimetres and speed in metres a second. */
export const escalatorFlow={600:{.5:3600,.65:4400,.75:4900},800:{.5:4800,.65:5900,.75:6600},1000:{.5:6000,.65:7300,.75:8200}} as const
export type Step=keyof typeof escalatorFlow
export type Speed=.5|.65|.75
/** Plan length of the moving steps, and the clear floor needed beyond each end. The truss and machinery run further; that length is not sourced. */
export function escalator(rise:number,step:Step=1000,speed:Speed=.5,degrees=30){
 const flat=speed>.65?1.6:speed>.5||rise>6?1.2:.8
 return{perHour:escalatorFlow[step][speed],incline:rise/Math.tan(degrees*Math.PI/180),flat,length:rise/Math.tan(degrees*Math.PI/180)+2*flat,landing:2.5,
  ok:degrees<=30+1e-9||(degrees<=35&&rise<=6&&speed<=.5),rules:['en115-escalator-capacity','en115-escalator-inclination','en115-escalator-horizontal-steps','en115-escalator-landing-clearance'] as Rule[]}
}
/** Lift cars by rated load in kilograms: people on the plate, and the largest car floor allowed. */
export const liftCars={630:{people:8,area:1.66},1000:{people:13,area:2.4},1275:{people:17,area:2.95},1600:{people:21,area:3.56},2000:{people:26,area:4.2},2500:{people:33,area:5}} as const
export type Load=keyof typeof liftCars
/** Seconds to travel a distance from rest to rest, with a speed limit and a constant acceleration. */
export const travelTime=(distance:number,speed:number,acceleration=1)=>distance>=speed*speed/acceleration?distance/speed+speed/acceleration:2*Math.sqrt(distance/acceleration)
export const liftTiming={open:2,close:2.7,start:.6,transfer:1,fill:.8}
/**
 * A lift shuttling between two levels with a full car one way, which is how a stadium lift runs before and after a match.
 * Round trip is two journeys, two door cycles and every passenger walking in and out.
 */
export function liftShuttle(rise:number,load:Load=1600,speed=1.6,cars=1,carried?:number){
 const t=liftTiming,passengers=carried??Math.floor(liftCars[load].people*t.fill)
 const roundTrip=2*travelTime(rise,speed)+2*(t.open+t.close+t.start)+2*passengers*t.transfer
 return{passengers,roundTrip,interval:roundTrip/cars,perFiveMinutes:Math.floor(300/roundTrip*passengers*cars),rules:['en81-20-rated-load-car-area','lift-capacity-factor-80-percent','lift-traffic-typical-parameters','lift-interval-and-waiting-time'] as Rule[]}
}
/** Car floor one person takes in practice: on foot, and in a wheelchair. */
export const liftSpace={walking:.45,wheelchair:1.4}
/** Inside of a car that takes a wheelchair and a helper, and one that lets a wheelchair turn. */
export const accessibleCar={helper:[1.1,1.4] as const,turning:[2,1.4] as const}

// Food, drink and shops

export const saleCodes=['FIFA','MLS 2008','NFL programme 2002','Concacaf 2026'] as const
export type SaleCode=typeof saleCodes[number]
/** Spectators for each point of sale, the counter each one takes, and the same for club seats where the source sets it apart. */
export const sales:Record<SaleCode,{each:number;counter:number;club?:number;depth?:number;rules:Rule[]}>={
 'FIFA':{each:200,counter:1,rules:['fifa-concession-pos-ratio','fifa-concession-pos-width']},
 'MLS 2008':{each:150,counter:4*foot,rules:['mls-2008-pos-ratio','mls-2008-pos-counter-length']},
 'NFL programme 2002':{each:200,counter:5*foot,club:150,depth:20*foot,rules:['mn-2002-general-concession-pos','mn-2002-club-concession-pos']},
 'Concacaf 2026':{each:250,counter:1,rules:['concacaf-2026-concession-points','fifa-concession-pos-width']},
}
export const pointsOfSale=(code:SaleCode,spectators:number,club=0)=>up((spectators-club)/sales[code].each)+up(club/(sales[code].club??sales[code].each))
/** Floor a standing queue takes for each person, tight but still moving. */
export const queueArea=.45
/** Depth of clear floor in front of a counter for a queue of this many at each point of sale. */
export const queueDepth=(people:number,counter:number)=>people*queueArea/counter
/** A counter a wheelchair user can be served at: no higher than this, for at least this length. */
export const lowCounter={ada:{height:36*inch,length:36*inch},uk:{height:.85}}
/** Beer keeps its condition for about this far from the cold room, which is held at 8 °C. */
export const beer={line:30,cellar:8,longestBar:65}
export const megastores={tottenham:23000*sqft,oldTrafford:17000*sqft,manchesterCity:21000*sqft}
/** The 2002 Minnesota programme for a 61,800-seat American football stadium, in square metres. */
export const nflProgramme={seats:61800,mainStore:8000*sqft,matchdayStore:2000*sqft,merchStands:12,merchStand:400*sqft,kitchen:5000*sqft,commissary:5000*sqft,beerRooms:6800*sqft,control:620*sqft,pantries:4,pantry:800*sqft,suites:150}

// Hospitality

/** Lounge floor for each guest, lowest to highest, and the more generous VIP figure. */
export const loungeArea={guest:[1.2,1.8] as const,vip:2,clubSeat:13.5*sqft}
/** The common American suite: fixed seats facing the pitch, stools at a drink rail behind, on a deep tread. */
export const suite={seats:12,stools:4,seatWidth:22*inch,tread:42*inch,mls:[9,18] as const,loge:6}
export const hospitalitySeat={width:.5,row:.8}
/** Share of all seats sold as premium in recent American football stadiums. */
export const premiumShare=[.1,.12] as const

// Press and broadcast

export type Category=1|2|3|4
const byCategory=<T,>(a:T,b:T,c:T,d:T)=>({1:a,2:b,3:c,4:d})
/** What UEFA asks of a stadium in each of its four categories. Areas in square metres, platform as width by depth. */
export const uefa={
 commentary:byCategory(1,3,5,10),studios:byCategory(1,1,2,2),compound:byCategory(300,400,600,1000),mediaSeats:byCategory(10,20,30,60),vipSeats:byCategory(50,50,75,100),
 platform:byCategory([2,2],[4,2],[4,2],[6,2]) as Record<Category,readonly [number,number]>,
 desk:1.8,deskSeats:3,studio:[5,5,2.5] as const,cameraAngle:[12,15] as const,controlFrom:2,
}
/** The Premier League's own list, which is longer than UEFA's top category. */
export const premierLeague={gantry:[19,2] as const,gantryHeight:18,gantryBehindTouchline:30,ukCommentary:3,ukPosition:[3,1] as const,internationalCommentary:15,internationalPosition:[2,1] as const,studios:2,studio:[5,5,3] as const,newStudio:[7,6,3] as const,compound:1500,pressSeats:50}
/** An enclosed commentary booth, as LaLiga dimensions one. */
export const booth=[3.5,2.5] as const
/** American football: degrees the main cameras look down at the near sideline, where UEFA measures to the centre spot. */
export const nflCameraAngle=[19,25] as const
/** Height above the pitch that gives a camera an angle of depression to a point this far away on plan. */
export const cameraHeight=(distance:number,degrees:number)=>distance*Math.tan(degrees*Math.PI/180)
/** The press box in the 2002 programme: writers at a continuous desk. */
export const pressBox={seats:250,area:5500*sqft,station:30*inch,desk:18*inch,tvBooth:600*sqft,radioBooth:200*sqft}

// Support

export const firstAidArea=(capacity:number)=>capacity>15000?25:15
