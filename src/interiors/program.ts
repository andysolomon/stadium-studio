/**
 * From a seat count and a brief to the modules a stadium needs: how many, how large, and why.
 *
 * Each line says where its number came from. `Rule` is a cited code or design programme, `Survey` is the middle of
 * what comparable built venues provide, `Assumed` has no source and says so, `Fixed` was set by the designer.
 */
import {benchmark} from './benchmarks'
import {type Interiors,type Kind,brief,footprint,modules} from './modules'
import {type Load,type Rule,accessibleToilets,concourseArea,exitWidth,firstAidArea,flow,ibcWidth,liftCars,liftShuttle,liftSpace,nflProgramme,pointsOfSale,pressBox,sales,sanitary,suite,turnstiles,uefa,wheelchairSpaces,type Category} from './standards'
import type {Metric} from './survey'

export type Basis='Rule'|'Survey'|'Assumed'|'Fixed'
/** `count` modules sharing `units` of whatever the module is measured in. Frontage and area are totals, area with the clear floor in front. */
export type Line={kind:Kind;count:number;units:number;frontage:number;area:number;basis:Basis;rules:readonly Rule[];working:string}
export type Programme={
 seats:number;lines:Line[];area:number;frontage:number
 /** Requirements that are not rooms. Widths in metres, floor in square metres. */
 needs:{wheelchairSpaces:number;turnstiles:number;concourseArea:number;stairWidth:number;pointsOfSale:number;premiumSeats:number;upperSeats:number}
}
const up=(x:number)=>Math.ceil(x-1e-9)||0,say=(x:number)=>Math.round(x).toLocaleString('en-US')
/** `above` is the seats that come down stairs, where the building is known; without it every level holds the same number. */
export function program(seats:number,b:Interiors=brief('European football'),rise=4.5,above?:number):Programme{
 const american=b.codes.egress==='IBC 2021',category=b.uefa as Category
 const premiumSeats=Math.round(seats*b.premium)
 const lines:Line[]=[]
 const add=(kind:Kind,units:number,basis:Basis,working:string,rules:readonly Rule[]=[],each=modules[kind].units[1])=>{
  const fixed=b.counts[kind]
  let count=units>0?Math.max(1,up(units/each)):0,per=count?units/count:each
  if(fixed!==undefined){count=fixed;units=per*fixed;basis='Fixed';working=`Set to ${fixed} by the designer.`}
  const f=footprint(kind,per,rise)
  lines.push({kind,count,units,frontage:f.frontage*count,area:f.gross*count,basis,rules,working})
  return count
 }
 /** A count taken from what comparable venues provide. Nothing is added where no venue in the survey states the metric. */
 const surveyed=(kind:Kind,metric:Metric,unitsEach:number,what:string,note='')=>{
  const m=benchmark(metric,b.archetype)
  if(!m)return add(kind,0,'Assumed',`No venue in the survey states its ${what}.`)
  const n=Math.round(seats/m.median)
  return add(kind,n*unitsEach,'Survey',`${say(seats)} seats ÷ ${say(m.median)} seats per ${what} (middle of ${m.n} venues, ${m.scope}) = ${n}.${note}`,[],unitsEach)
 }

 // Hospitality first, because club seats change how many points of sale the rest need.
 const suites=surveyed('suite','suites',suite.seats+suite.stools,'suite',` Each holds ${suite.seats+suite.stools}.`)
 const suiteGuests=suites*(suite.seats+suite.stools),clubSeats=Math.max(0,premiumSeats-suiteGuests)
 add('lounge',clubSeats,'Rule',`${say(premiumSeats)} premium seats less ${say(suiteGuests)} suite guests leaves ${say(clubSeats)} club seats, each with 1.25 m² of lounge.`,['mn-2002-club-lounge-area','sportico-nfl-premium-share'])
 add('pantry',up(suites/(nflProgramme.suites/nflProgramme.pantries)),'Rule',`One pantry to every ${say(nflProgramme.suites/nflProgramme.pantries)} suites.`,['mn-2002-suite-support'],1)

 // Food, drink and shops.
 const sale=sales[b.codes.sales],points=pointsOfSale(b.codes.sales,seats,sale.club?clubSeats:0)
 add('stand',points,'Rule',`One point of sale to ${sale.each} spectators${sale.club&&clubSeats?` and to ${sale.club} club seats`:''}: ${say(points)}.`,sale.rules)
 surveyed('bar','bars',modules.bar.units[1],'bar',` Each is taken as ${modules.bar.units[1]} m of counter, which no source sets.`)
 const shop=benchmark('shop',b.archetype)
 if(shop)add('shop',Math.min(modules.shop.units[2],seats/shop.median),'Survey',`${say(seats)} seats ÷ ${shop.median.toFixed(1)} seats per m² of club shop (middle of ${shop.n} venues, ${shop.scope}), up to ${say(modules.shop.units[2])} m².`,[],modules.shop.units[2])
 add('merch',up(seats*nflProgramme.merchStands/nflProgramme.seats),'Rule',`${nflProgramme.merchStands} stands for ${say(nflProgramme.seats)} seats, in proportion.`,['mn-2002-retail-program'],1)

 // Toilets.
 const wc=sanitary(b.codes.sanitary,seats)
 add('womenWC',wc.womenWC,'Rule',`${b.codes.sanitary}: ${say(wc.womenWC)} water closets for ${say(wc.women)} women.`,wc.rules)
 add('menWC',wc.menWC+wc.urinals,'Rule',`${b.codes.sanitary}: ${say(wc.urinals)} urinals and ${say(wc.menWC)} water closets for ${say(wc.men)} men.`,wc.rules)
 const chairs=wheelchairSpaces(b.codes.access,seats),accessible=accessibleToilets(chairs.spaces,b.codes.access)
 add('accessibleWC',accessible,'Rule',`${b.codes.access}: ${say(chairs.spaces)} wheelchair spaces, and one toilet to fifteen of them.`,[...chairs.rules,'uk-accessible-stadia-wc-per-15'],1)
 add('changingPlaces',1,b.codes.access==='Accessible Stadia'?'Rule':'Assumed',b.codes.access==='Accessible Stadia'?'One in any large assembly building in England.':'One, following English practice; this code does not ask for it.',['uk-changing-places-room-size'],1)

 // Press and broadcast.
 if(american){
  add('commentary',10,'Rule','Host and second television booths, national and home radio, and six more radio booths.',['mn-2002-broadcast-booths'],10)
  add('press',Math.round(pressBox.seats*seats/nflProgramme.seats),'Rule',`${pressBox.seats} writers for ${say(nflProgramme.seats)} seats, in proportion.`,['mn-2002-press-box-writers'],pressBox.seats)
  add('camera',3,'Rule','Main cameras on the booth side, 19 to 25 degrees above the near sideline.',['nfl-1998-bc2-camera-angles'],3)
  add('studio',1,'Assumed','One studio; the American programme does not set a number.',[],1)
 }else{
  add('commentary',uefa.commentary[category],'Rule',`UEFA category ${category}.`,['uefa-2025-commentary-positions','uefa-2025-commentary-desk'],uefa.commentary[category])
  add('press',uefa.mediaSeats[category],'Rule',`UEFA category ${category}, the fewest allowed.`,['uefa-2025-media-seating'],uefa.mediaSeats[category])
  add('camera',uefa.platform[category][0]/2,'Rule',`UEFA category ${category}: a ${uefa.platform[category][0]} by ${uefa.platform[category][1]} m platform on the halfway line.`,['uefa-2025-main-camera-platform-size','uefa-2025-main-camera-angle'],uefa.platform[category][0]/2)
  add('studio',uefa.studios[category],'Rule',`UEFA category ${category}.`,['uefa-2025-broadcast-studios'],1)
 }

 // Circulation. Seats on the lowest level leave at grade; the rest come down stairs.
 const storeys=Math.max(1,b.levels.length),upperSeats=above??Math.round(seats*(storeys-1)/storeys)
 const stairWidth=american?upperSeats*ibcWidth(seats,'stepped','Open air'):exitWidth(upperSeats,'stepped')
 add('stair',upperSeats?Math.max(2,up(stairWidth/1.8)):0,'Rule',american
  ?`${say(upperSeats)} people above grade × ${(ibcWidth(seats,'stepped','Open air')*1000).toFixed(2)} mm each = ${stairWidth.toFixed(1)} m of stair, in 1.8 m channels.`
  :`${say(upperSeats)} people above grade ÷ (${flow.stepped} a metre a minute × 8 minutes) = ${stairWidth.toFixed(1)} m of stair, in 1.8 m channels.`,
  american?['ibc-2021-open-air-capacity','ibc-2021-stair-width']:['green-guide-5-flow-stepped','green-guide-5-egress-time','green-guide-5-stair-width'],2)
 surveyed('lift','lifts',1,'lift')
 surveyed('escalator','escalators',1,'escalator')
 add('ramp',0,'Assumed','None unless the designer asks for them: at 1 in 20 a ramp between storeys is very long.',['green-guide-5-ramp-gradient'])

 // Support.
 add('firstAid',b.levels.filter(l=>l==='Public').length||1,'Rule',`One on each public concourse, ${firstAidArea(seats)} m² each.`,['fifa-first-aid-per-concourse','gg5-first-aid-room-size'],1)
 add('control',1,'Rule','One, with a view of the whole bowl.',['uefa-2025-control-room','mn-2002-security-control'],1)
 add('kitchen',nflProgramme.kitchen*seats/nflProgramme.seats,'Rule',`${say(nflProgramme.kitchen)} m² for ${say(nflProgramme.seats)} seats, in proportion.`,['mn-2002-kitchen-commissary-areas'],modules.kitchen.units[2])
 add('cellar',nflProgramme.beerRooms*seats/nflProgramme.seats,'Rule',`${say(nflProgramme.beerRooms)} m² of beer rooms for ${say(nflProgramme.seats)} seats, in proportion, split so no bar is more than 30 m of line away.`,['mn-2002-kitchen-commissary-areas','drinksie-2017-python-length'])

 return{seats,lines,area:lines.reduce((a,l)=>a+l.area,0),frontage:lines.reduce((a,l)=>a+l.frontage,0),
  needs:{wheelchairSpaces:chairs.spaces,turnstiles:turnstiles(seats),concourseArea:concourseArea(seats,b.served),stairWidth,pointsOfSale:points,premiumSeats,upperSeats}}
}
/**
 * Lifts needed to bring every wheelchair user and a helper down in a set time. A check on the surveyed count, not a rule:
 * no code sets the time, and one storey of travel is assumed.
 */
export function liftsFor(spaces:number,rise:number,minutes=20,load:Load=1600){
 const pairs=Math.max(1,Math.floor(liftCars[load].area/(liftSpace.wheelchair+liftSpace.walking))),trips=up(spaces/pairs)
 const roundTrip=liftShuttle(rise,load,1.6,1,pairs*2).roundTrip
 return{cars:up(trips*roundTrip/(minutes*60)),pairs,trips,roundTrip}
}
