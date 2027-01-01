/**
 * Where the interiors go. Every concourse is a walkway behind the seats with two bands of rooms: one against the outer
 * wall, one set back under the seating rake where there is headroom. The programme says what the building needs; this
 * places as much of it as the walkways hold and reports the rest, so a short concourse shows as a shortfall, not as rooms
 * that overlap.
 */
import {type Project,type Segment,clamp,isCorner,labels,segments,sides} from '../model/project'
import {bayChord,clearWidth,distinctStations,frontage,galleryEntry,rakeLimit,walkFace,walkSection,walkStations,walkStation,walkClearance,type Well} from './walk-section'
import {linkAt,linkLimit,linkSize,stepLimit,type Link,type Threshold} from './access'
import {fitDrawnSuites,hostsSuites,suiteFront,suiteOffset} from './suite-section'
import {arc,atDistance,distanceAt,flat,gradeOf,level,sample,shifted,wallTop,type Arc,type Plan,type Edge} from './plan'
import type {Deck,Zone} from './layout'
import {type Interiors,type Kind,type LevelKind,footprint,modules,rampLoop} from '../interiors/modules'
import {briefFor} from '../interiors/brief'
import {routesFor,type Bank} from '../interiors/routes'
import {characterOf} from '../interiors/character'
import type {Place} from '../interiors/look'
import {program,type Programme} from '../interiors/program'
import {type EgressCode,escalator,flow,ibcWidth,loungeArea,nflCameraAngle,ramp,stair,uefa} from '../interiors/standards'

export type Band='inner'|'outer'
/** A module on a walkway. `from`, `at` and `to` are fractions along it, `head` the clear height it has, `rise` the storey a stair or lift in it climbs. */
export type Bay={kind:Kind;band:Band;at:number;from:number;to:number;width:number;depth:number;head:number;units:number;rise:number
 /** The named place this is, as its number in the look's list of places. */
 place?:number
 /** A shaft can arrive at either end after an odd number of flights. */
 exit?:1|-1
 /** The first and last served storeys own the bottom entrance and roof respectively. */
 first?:boolean;last?:boolean
 /** Its lowest flight lands on the street, where the building has no floor of its own. */
 ground?:boolean
 spiral?:Bank['spiral'];name?:string}
/** A cross aisle between the fitted rooms and the seats. A deep room or
 * the teams' stair can divide it into separate stretches. */
type SeatingGallery={edge:Edge;head:number;depth:number;width:number;runs:Free;doors:Free;entries:Free}
export type Walkway={path:Arc;stations:number[];inner:Edge;outer:Edge;floor:number;previous:number;length:number;columns:number[];portals:[number,number][]
 gallery?:SeatingGallery
 /** Where the teams' way to the field runs under this stand, as fractions along it. */
 players?:[number,number]
 /** The same for the away team, where it has a way out of its own. */
 away?:[number,number]
 /** The teams' rooms and their way out are on the level of the field under this floor, and nothing on it leads to them. */
 below?:boolean
 bays:Bay[];omitted:number;accessible:boolean
 /** Clear height where the route still runs under a low rear landing. */
 lowLanding?:number
 /** Extra depth on the paved apron to put an open pavilion beyond a low stand. */
 setback?:number
 /** A separate public level between the street doors and the foot of the cores. */
 lobby?:number
 /** Setback along each end per metre in from the outside corner. */
 mitre?:[number,number]
 links?:Link[];thresholds?:Threshold[];closedEnds?:(0|1)[]
 /** Full-depth shafts in just the wide stretches of a tapered floor.
  * All four dimensions are measured along or across the outside arc. */
 localCores?:{start:number;end:number;depth:number;returnLength:number}[]
 /** Raised ends without an adjoining walk, including missing upper tiers. */
 exposed?:(0|1)[]
 /** At the top of its tier, where the bowl is in view over the back row, and not at the level of the tier's tunnels. */
 open:boolean
 /** On an open walkway, whether suites stand between it and the back row, so its inner edge is their back wall and not a rail. */
 suited:boolean
 /** How deep each band of rooms is, the clear height at the front of each, and where the way in from outside crosses the outer band. */
 bands:Record<Band,number>;soffit:Record<Band,number>;gates:number[]
 /** What the level is for, and whether rooms can stand on it. */
 kind:LevelKind;hosts:boolean
 /** Clear width left to walk in, how far inner rooms stand out from the inner edge (set back from it where negative), and how far rooms can reach under the seats. */
 aisle:number;apron:number;under:number
 /** Its width as built, which a measured wall can make narrower than the two edges say. */
 width:number}
/** A room on the suite level, as fractions along its glazed front. */
export type Room={kind:Kind;from:number;to:number;width:number;units:number}
/** The module a named place is set out as. A museum, a dressing room and a press room are rooms of their floor area, as a shop is. */
export const placeModule:Record<Place['kind'],Kind>={bar:'bar',club:'lounge',shop:'shop',food:'stand',museum:'shop',dressing:'shop',press:'shop'}
/** What the brief asked for against what was placed, in the module's own unit, and how many modules hold it. */
export type Fit={kind:Kind;wanted:number;placed:number;modules:number}
export type InteriorPlan={brief:Interiors;programme:Programme;fit:Fit[];rooms:Partial<Record<Segment,Room[]>>
 /** Press and broadcast rooms in a cabin behind the last row, where the main stand has no suite level. `edge` is its glazed front. */
 gantry?:{part:Segment;rooms:Room[];edge:Edge;depth:number;height:number}
 /** The stand that holds the press and broadcast rooms, and what its main camera sees. */
 main?:Segment;camera?:{angle:number;range:readonly [number,number];height:number;distance:number;to:string;at:number;edge:Edge}}

const up=(x:number)=>Math.ceil(x-1e-9)||0
/** Rooms measured by floor area. One of these grows longer in a shallow band; a counter keeps its length. */
const rooms=new Set<Kind>(['womenWC','menWC','accessibleWC','changingPlaces','shop','lounge','firstAid','kitchen','cellar','pantry','control','press','studio'])
/** Plan of a module in a band of this depth. */
export function fitted(kind:Kind,units:number,depth:number){
 const s=modules[kind].size(units),d=Math.min(s.depth,depth)
 return{frontage:rooms.has(kind)?s.frontage*s.depth/d:s.frontage,depth:d}
}
/** Most whole units of a module that fit a frontage, or 0 where its smallest does not. */
export function unitsIn(kind:Kind,frontage:number,depth:number,least?:number){
 const [smallest,,max]=modules[kind].units,min=least??smallest
 if(fitted(kind,min,depth).frontage>frontage)return 0
 if(fitted(kind,max,depth).frontage<=frontage)return max
 let a:number=min,b:number=max
 for(let i=0;i<24;i++){const m=(a+b)/2;if(fitted(kind,m,depth).frontage<=frontage)a=m;else b=m}
 return Math.max(min,least===undefined?Math.floor(a+1e-6):a)
}
/** Width of one stair flight or ramp run, and the wall between the pair. */
export const minimumStorey=2.6
/** Headroom under the truss of the machine above, which hangs 0.84 m below its steps. */
export const stackedStorey=3.25
export const flight={width:1.8,wall:.3,landing:1.8,car:2.6,shaft:2.9,escalator:1.6}
/** The press cabin: its floor above the last row, how deep and tall it can be, and the deck each main camera has. */
const cabin={lift:.3,depth:[3,4.5],height:2.6,camera:2}
/**
 * A switchback stair in a shaft of this length: flights no longer than the shaft allows or the code permits,
 * each landing a flight's width deep.
 */
export function stairPlan(rise:number,code:EgressCode,frontage:number){
 const s=stair(rise,code,flight.width),run=Math.max(.6,frontage-2*flight.landing)
 // Keep the riser height uniform even when the number of risers is odd.
 const capacity=Math.max(2,Math.min(12,Math.floor(run/s.going+1e-6)+1))
 const flights=Math.max(s.flights,up(s.risers/capacity)),steps=up(s.risers/flights)
 const cumulative=(i:number)=>Math.round(s.risers*i/flights)
 const counts=Array.from({length:flights},(_,i)=>cumulative(i+1)-cumulative(i))
 return{flights,drop:rise/flights,run,going:s.going,riser:s.riser,steps,counts}
}
const stairFront=(rise:number,code:EgressCode)=>{
 const s=stair(rise,code,flight.width),each=up(s.risers/up(s.risers/12))
 return Math.max(.6,(each-1)*s.going)+2*flight.landing
}
/** Keep two successive runs far enough apart vertically, including the slab.
 * A longer bay absorbs the remainder instead of adding a short last turn. */
export function rampPlan(rise:number,code:EgressCode){
 const flights=Math.max(1,Math.floor(2*rise/rampLoop+1e-6)),drop=rise/flights
 const leg=ramp(drop,code)
 return{...leg,drop,flights,frontage:leg.length+2*flight.landing}
}
/** A machine spans the whole rise at 30 degrees. The flat steps and waiting
 * space at both ends have to fit before a bank can be put on the plan. */
export function escalatorPlan(rise:number){
 const e=escalator(rise)
 return{run:e.length,flat:e.flat,landing:e.landing,frontage:e.length+2*e.landing}
}

/** Align the boarding ends of consecutive machines. A shorter machine
 * leaves more solid floor at its discharge end. */
export function topLanding(b:Bay){
 if(b.kind!=='escalator')return flight.landing
 const e=escalatorPlan(b.rise)
 return b.width-e.run-e.landing
}
export function well(w:Walkway,bay:Bay):Well|undefined{
 if(bay.spiral||!['stair','ramp','escalator'].includes(bay.kind))return
 const top=topLanding(bay),start=bay.kind==='escalator'?escalatorPlan(bay.rise).landing:0
 return bay.exit===-1?{bay,from:walkStation(w,bay.from,top),to:bay.to}:
  {bay,from:walkStation(w,bay.from,start),to:walkStation(w,bay.to,-top)}
}
/** The lift sill is at the aisle. No floor continues through a hoistway. */
export function opening(w:Walkway,bay:Bay){
 return bay.kind==='lift'?{bay,from:bay.from,to:bay.to}:well(w,bay)
}
type Free=[number,number][]
const gap=.3
/** Lengths within a micrometre are equal, and the first in order wins. Mirrored stands come out of `sin` and `cos`,
 * whose last bit differs between JavaScript engines, so an exact comparison would let the engine choose between them. */
const tie=1e-6
/** Longer levels first. */
const longer=(a:{info:{length:number}},b:{info:{length:number}})=>Math.abs(b.info.length-a.info.length)<tie?0:b.info.length-a.info.length
function take(free:Free,a:number,b:number){
 for(let i=free.length;i--;){
  const [c,d]=free[i]
  if(b<=c||a>=d)continue
  const next:Free=[]
  if(a-c>.6)next.push([c,a])
  if(d-b>.6)next.push([b,d])
  free.splice(i,1,...next)
 }
}
/** The place nearest a target where a width fits. */
function slot(free:Free,width:number,target:number){
 let best:number|undefined,cost=Infinity
 for(const [a,b] of free){
  if(b-a<width)continue
  const x=clamp(target,a+width/2,b-width/2),c=Math.abs(x-target)
  if(c<cost-tie){cost=c;best=x}
 }
 return best
}
const widest=(free:Free)=>free.reduce((m,[a,b])=>Math.max(m,b-a),0)
const room=(free:Free)=>free.reduce((m,[a,b])=>m+b-a,0)
/** Share whole things out by weight, the largest remainders taking what is left over. */
function share(total:number,weights:number[]){
 const sum=weights.reduce((a,b)=>a+b,0)
 if(!sum||total<=0)return weights.map(()=>0)
 const exact=weights.map(w=>total*w/sum),out=exact.map(Math.floor)
 const order=exact.map((x,i)=>[x-out[i],i]).sort((a,b)=>b[0]-a[0])
 for(let i=0,left=Math.round(total)-out.reduce((a,b)=>a+b,0);i<left;i++)out[order[i%order.length][1]]++
 return out
}

/** Where the ways in stand along a stand's outer wall, as fractions of its length: one about every 36 m. */
export function gatePositions(z:Zone){
 const n=isCorner(z.part)?0:Math.max(1,Math.round(z.length/36))
 return Array.from({length:n},(_,i)=>(i+.5)/n)
}
/** Clear width kept at a way in. */
export const gateWidth=4.4
function gates(row:Deck['rows'][number]|undefined):Free{
 if(!row)return[]
 return row.holes.filter(h=>h.kind==='portal').map(h=>[atDistance(row.path,h.start),atDistance(row.path,h.end)])
}
/** Set the doors out from the last row over the openings. Keep two
 * treads for the lintel and aim for room to hang the block sign. A very
 * shallow tier may only clear that height at the rear landing. */
function seatingGallery(plan:Plan,d:Deck,w:Walkway):SeatingGallery|undefined{
 if(!w.accessible||w.open||!w.portals.length)return
 const last=d.rows.findLast(r=>r.holes.some(h=>h.kind==='portal'))!
 const head=Math.min(3.2,w.soffit.inner),height=w.floor+d.config.thickness+head+.05
 const row=d.rows.find(r=>r.index>=last.index+2&&Math.min(r.back.y0,r.back.y1)>=height)
 const edge=level(row?.back??shifted(d.back,d.config.rear),w.floor)
 const span=clearWidth(plan,d.part,w.stations,edge,w.inner)+w.apron,aisle=2.4
 if(span<aisle||edge.d0-last.back.d0<1.2||rakeLimit(plan,d,edge,w.stations,head)<-.001)return
 // The lobby is on the original room line. On a curve the door has to
 // line up with the actual opening through the rake, a different arc.
 const doors=gates(last),entries=w.portals.map(([a,b])=>galleryEntry(w,a,b)),free:Free=[[0,w.length]]
 const exclude=(a:number,b:number,pad:number)=>take(free,distanceAt(w.path,a)-pad,distanceAt(w.path,b)+pad)
 if(!w.below)for(const [a,b] of teamWays(w))exclude(a,b,.6)
 let depth=Math.max(0,w.apron)
 for(const b of w.bays)if(b.band==='inner'){
  if(b.depth+.2+aisle>span)exclude(b.from,b.to,.15)
  else depth=Math.max(depth,b.depth+.2)
 }
 // A recess barely wider than the doorway isn't a second aisle. In
 // that case the short passage goes straight to the existing concourse.
 const runs:Free=free.map(([a,b])=>[atDistance(w.path,a),atDistance(w.path,b)])
 const serves=([a,b]:[number,number],i:number)=>{
  const [lo,hi]=entries[i],[x,y]=doors[i]
  return a<=Math.min(lo,x)&&b>=Math.max(hi,y)&&frontage(w,a,b)>=frontage(w,...w.portals[i])+2*aisle
 }
 if(span-depth<aisle||doors.length!==w.portals.length||doors.some((_,i)=>!runs.some(r=>serves(r,i))))return
 // Two neighbouring blocks can share one opening between the rooms.
 const merged:Free=[]
 for(const [a,b] of entries){
  const previous=merged.at(-1)
  if(previous&&previous[1]>=a)previous[1]=Math.max(b,previous[1])
  else merged.push([a,b])
 }
 return{edge,head,depth,width:span-depth,doors,entries:merged,runs:runs.filter(r=>doors.some((_,i)=>serves(r,i)))}
}
/** Where the teams' way to the field leaves a walkway, in the block of seats it comes out through. */
function teams(deck:Deck,section=deck.players?.section):[number,number]|undefined{
 const row=deck.players&&deck.rows[deck.players.stop],h=row?.holes.find(h=>h.kind==='players'&&h.section===section)
 return row&&h&&[atDistance(row.path,h.start),atDistance(row.path,h.end)]
}
/** The least height of a room for the teams, and the slab and seat passages that hang under the floor above it. */
export const teamRoom={height:2.5,most:3.3,over:.45}
/**
 * Whether the storey under a concourse holds the teams' rooms on the level of the field: a full height under the floor and
 * the seats, and the depth and length for a passage with rooms on both sides of it.
 */
function roomBelow(d:Deck,floor:number,outer:number,lobby:number,length:number){
 if(floor<teamRoom.height+teamRoom.over)return false
 const need=teamRoom.height+d.config.thickness+1.1,row=d.rows.find(r=>r.front.y0>=need)
 return outer-lobby-(row?.front.d0??d.back.d0)>=11&&length>=20
}
/** Every way the teams have through the wall at the seats' side. */
export const teamWays=(w:Pick<Walkway,'players'|'away'>):[number,number][]=>[...w.players?[w.players]:[],...w.away?[w.away]:[]]
type Want={kind:Kind;units:number;n:number;done:number;placed:number;extra:number}
type Lane={info:Walkway;deck:Deck;path:Arc;free:Record<Band,Free>;depth:Record<Band,number>;head:(band:Band,depth:number)=>number;wants:Want[];rise:number
 /** How much of a width along the walkway a room between two distances has on the ground, where it is narrowest. */
 ground:(band:Band,a:number,b:number,depth:number)=>number
 /** The storey under the lowest concourse of a sunken bowl, down to the field. Only a lift goes there. */
 pit?:boolean}
/** The level of the walkway behind a tier: that of its tunnels, or a little under its front row where it has none. */
const tunnelLevel=(d:Deck)=>d.sill??d.rows.find(r=>r.holes.some(h=>h.kind==='portal'))?.front.y0??Math.max(0,d.front.y0-1.5)
/** The tallest a room is built. A concourse can be taller, and then has wall above its rooms. */
export const roomHeight=3.4
/** The walkway behind a deck, its openings and columns, and the two bands rooms can stand in. `next` is the tier above. */
function walkway(p:Project,plan:Plan,z:Zone,d:Deck,previous:number,kind:LevelKind,entry:boolean,next?:Deck,outerCore=0,ring?:number):Lane{
 const gatesAt=gates(d.rows.find(r=>r.holes.some(h=>h.kind==='portal'))),players=teams(d),away=d.players?.away&&teams(d,d.players.away.section),look=characterOf(p)
 // Suites behind this tier stand between its back row and the concourse.
 const suited=p.suites.enabled&&hostsSuites(p,z.part)&&p.suites.location===d.level&&!!next
 const behind=Math.max(d.config.rear,suited?suiteOffset(d)+p.suites.depth+.3:0)
 // A main concourse that looks into the bowl is the floor at the top of the lowest tier, from behind its back row to the outer wall.
 const open=entry&&!!look?.overlook&&!d.cut&&!!next&&z.back.d0+p.facade.offset-.54-d.back.d0-behind>8
 const floor=open?d.back.y0:ring??tunnelLevel(d)
 const minClear=p.concourse.height*.6
 const clear=open?undefined:d.rows.find(r=>r.front.y0-floor>minClear+d.config.thickness)
 // A shallow open stand has no closed façade constraining its kiosks.
 // Shift both edges together on the existing plinth. This keeps the room
 // depths and the full aisle, without lifting the seats or lowering grade.
 const landing=Math.min(d.back.y0,d.back.y1)-floor-d.config.thickness
 const pavilion=entry&&!next&&!clear&&!open&&floor<=.1&&!plan.venue&&!isCorner(d.part)&&!p.stands[z.side].facade
 const setback=pavilion&&landing<walkClearance?Math.min(4,d.config.rear+.2):0
 const outer=level(shifted(z.back,p.facade.offset-.54+setback),floor)
 // Its wall stands far enough behind the openings between the rows for each to have a passage of its own, not a bare doorway.
 const reach=d.rows.findLast(r=>r.holes.some(h=>h.kind==='portal'))?.back.d0??-Infinity
 const innerD=Math.max(clear?.front.d0??d.back.d0+setback,reach+1.2,outer.d0-Math.min(d.config.concourse,p.concourse.width))
 const inner=open?level(shifted(d.back,behind),floor):flat(Math.min(outer.d0-1.1,innerD),floor)
 if(!open)inner.d1=outer.d1-(outer.d0-inner.d0)
 const path=arc(plan,z.part,outer),len=path.length
 const columns:number[]=[]
 const n=p.structure.columns?Math.max(1,Math.round(len/p.structure.bay)):-1
 for(let i=0;i<=n;i++){
  const s=(len-.75)*i/n+.375
  if(!gatesAt.some(([a,b])=>s+.38>a*len-.6&&s-.38<b*len+.6))columns.push(atDistance(path,s))
 }
 const info=plan.parts.find(a=>a.key===d.part)!
 const wide=outer.d0-inner.d0>=4.2&&len>6.5,accessible=(open||!!clear)&&wide
 // Rooms follow a straight stand, a rounded corner or a cut one. A walkway with no seats over it still takes them at ground level, as pavilions.
 const hosts=wide&&(!info.corner||info.type==='Rounded'||info.type==='Diagonal')&&(open||!!clear||floor<=.1)
 const stations=walkStations(plan,z.part,path)
 const between=(a:Edge,b:Edge)=>clearWidth(plan,z.part,stations,a,b)
 const width=between(inner,outer),spare=width-Math.max(1.8,.3*width)
 /** The clear height under the tier at a depth. Its underside climbs from one row to the next, so it is lowest at the front of each. */
 const rake=(at:number)=>{
  const i=d.rows.findIndex(r=>r.back.d0>at),row=d.rows[i],from=row&&(d.rows[i-1]??row).front.y0,start=row&&row.front.d0-row.landing
  return(row?from+(row.front.y0-from)*clamp((at-start)/Math.max(.1,row.back.d0-start),0,1):d.back.y0)-floor-d.config.thickness-.05
 }
 // Rooms need 2.5 m under the slab. Where the rake is higher than that, they stand back beneath it.
 let far=inner.d0
 if(clear)while(far-.1>d.front.d0&&rake(far-.1)>=2.5)far-=.1
 // The previous estimate is a depth target. Check the bearing at both
 // ends of the tier and across every measured return before allocating it.
 const available=(head:number)=>rakeLimit(plan,d,inner,stations,head)
 const normal=clear?available(2.5):0,target=between(shifted(inner,far-inner.d0),inner)
 let under=clamp(Math.min(normal,target),0,12)
 // How much of the plan's depth a metre of floor takes up there. A measured wall draws the two apart.
 const scale=plan.ellipse&&inner.d0-far>.5?Math.max(1,(inner.d0-far)/Math.max(.01,target)):1
 let outside=spare>=2.2?Math.min(4.2,spare):0,apron=outside&&!open?Math.min(Math.max(0,4-under),spare-outside):0,inside=under+apron
 // A measured wall can stand close behind the rows. The route then runs under the seats, 3 m wide, with rooms on both sides of it where the rake is deep enough and on the far side alone where it is not.
 const route=3
 if(width<6&&under+width>=route+2.4){
  outside=under+width>=4.2+route+2.4?4.2:0
  apron=width-outside-route;inside=under+apron
 }
 if(inside<2.4){inside=0;apron=0;outside=spare>=2.2?Math.min(4.6,spare):0}
 // A narrow upper tier must reserve the continuous core first. Try the
 // full aisle, then the existing minimum aisle and a lower room head.
 // Where the next floor narrows, a pair of 1.8 m flights can
 // narrow together. Retain an unbroken shaft and at least 1.8 m
 // beside it. Only the ground level sets the original target.
 if(outerCore&&clear){
  const limit=width+Math.max(under,Math.min(0,normal))-1.8
  if(limit>=flight.shaft)outerCore=Math.min(outerCore,limit)
  if(outside>outerCore)outside=outerCore
 }
 if(outerCore&&outside<outerCore&&clear&&width+under>=outerCore+1.8-1e-6){
  outside=outerCore
  if(width+under<outside+1.8+2.4)under=clamp(available(walkClearance),0,12)
  const fit=width+under-outside
  const keep=fit>=1.8+2.4
  apron=Math.min(apron,width-outside-Math.min(route,keep?fit-2.4:fit))
  inside=keep?under+apron:0
 }
 // The shallow end of a tapered corner can set the headroom for
 // the entire level. Keep the aisle out of the rake at that end too.
 if(clear&&hosts&&normal<0){
  apron=Math.max(apron,Math.min(Math.max(0,width-outside-1.8),-available(walkClearance)+.01))
  if(inside<2.4)inside=0
 }
 // In a ground pavilion, the wall must clear the actual rear landing.
 if(hosts&&!accessible&&Math.min(d.back.y0,d.back.y1)-floor-d.config.thickness<roomHeight){
  outside=Math.max(0,Math.min(outside,between(shifted(d.back,d.config.rear+setback),outer)))
 }
 // Rooms are a storey tall at most. The route is as tall as the back of its tier and the floor above leave it, up to twice its rooms or the height the venue is known to have, and never so tall for its width that it is a slot.
 const back=Math.max(2.5,d.back.y0-floor-.66),storey=next?tunnelLevel(next)-floor-.9:Infinity
 const rooms=clear?Math.min(roomHeight,p.concourse.height-.45,back):open?Math.min(roomHeight,p.concourse.height-.45,storey):3
 // The highest level of a venue whose concourses are open to the sky has no ceiling to raise.
 const sky=look?.ceiling==='Open'&&!next
 // Nothing behind a stand rises past the wall measured for it, so a ceiling stops under the lowest of that wall.
 const rim=Math.min(...stations.map(t=>wallTop(plan,z.part,t)))-floor-.1
 const ceiling=sky||!(clear||open)?rooms:Math.max(rooms,Math.min(look?.height??rooms*2,storey,open?Infinity:back,(width-outside-apron)*1.3,rim))
 let innerHeight=open?ceiling:clamp(rake(inner.d0+apron*scale),walkClearance,ceiling)
 if(!open&&clear&&available(innerHeight)+apron<0){
  let low=walkClearance
  for(let i=0;i<12;i++){
   const mid=(low+innerHeight)/2
   if(available(mid)+apron>=0)low=mid
   else innerHeight=mid
  }
  innerHeight=low
 }
 const deep=inside?available(rooms):0
 const head=(band:Band,depth:number)=>band==='outer'?rooms:clamp(rake(inner.d0+(apron-depth)*scale),walkClearance,depth-apron>deep?Math.min(rooms,depth-apron>normal+1e-5?walkClearance:2.5):rooms)
 const free:Record<Band,Free>={outer:[[.4,len-.4]],inner:inside?[[.4,len-.4]]:[]}
 // Rooms stand square to the wall and tunnels run out from the middle of the ground. On a measured outline the two lean apart, so the rooms beside a tunnel stand further from it the deeper they are.
 const lean=(t:number)=>{
  if(!plan.ellipse)return 0
  const p=sample(plan,z.part,t-.002,inner),q=sample(plan,z.part,t+.002,inner),n=sample(plan,z.part,t,inner),d=Math.hypot(q.x-p.x,q.z-p.z)
  return d<1e-6?0:inside*Math.min(.5,Math.abs((q.x-p.x)*n.nx+(q.z-p.z)*n.nz)/d)
 }
 const below=players&&roomBelow(d,floor,outer.d0,outside+6.6,len)||undefined
 for(const [a,b] of !below?[...gatesAt,...teamWays({players,away})]:gatesAt){const more=1.5+lean((a+b)/2);take(free.inner,distanceAt(path,a)-more,distanceAt(path,b)+more)}
 // People come in through the outer wall of the lowest level, so no room stands across a way in.
 const rise=floor-gradeOf(plan)
 const ways=entry&&hosts&&(Math.abs(rise)<=stepLimit||rise>=minimumStorey)?gatePositions(z):[]
 for(const g of ways)take(free.outer,distanceAt(path,g)-gateWidth/2,distanceAt(path,g)+gateWidth/2)
 const made:Walkway={path,stations,inner,outer,floor,previous,length:len,columns,portals:gatesAt,players,away,below,bays:[],omitted:0,accessible,open,suited:open&&suited,kind,hosts,aisle:width-outside-apron,apron,under,width,
   bands:{inner:inside,outer:outside},soffit:{inner:innerHeight,outer:ceiling},gates:ways,setback:setback||undefined}
 return{deck:d,path,free,depth:{inner:inside,outer:outside},head,wants:[],rise:0,info:made,
  ground:(band,a,b,depth)=>Math.min(...[0,depth].map(v=>{const p=walkFace(plan,z.part,made,band,atDistance(path,a),v),q=walkFace(plan,z.part,made,band,atDistance(path,b),v);return Math.hypot(q.x-p.x,q.z-p.z)/(b-a)}))}
}
/** Stand a module on a walkway where it fits, at full size if anywhere will take it and cut down to the widest gap if not. */
function place(lane:Lane,kind:Kind,units:number,target:number,bands:Band[],rise=0,size?:{frontage:number;depth:number}){
 const [min]=modules[kind].units,w=lane.info
 for(const shrink of [false,true])for(const band of bands){
  const deep=lane.depth[band],free=lane.free[band]
  if(!deep||!free.length)continue
  let u=units,f=size??fitted(kind,u,deep)
  if(size&&size.depth>deep+1e-6)continue
  if(shrink){
   if(size)continue
   u=unitsIn(kind,widest(free)-gap,deep)
   if(u<min||u>=units)continue
   f=fitted(kind,u,deep)
  }
  let x=slot(free,f.frontage+gap,target)
  if(x===undefined)continue
  // A room this small loses its turning space where the wall behind the walkway bends, so it takes a longer front there.
  if(kind==='accessibleWC'){
   const held=lane.ground(band,x-f.frontage/2,x+f.frontage/2,f.depth),longer=f.frontage/held,y=held<.9?slot(free,longer+gap,x):undefined
   if(y!==undefined){x=y;f={...f,frontage:longer}}
  }
  take(free,x-f.frontage/2-gap/2,x+f.frontage/2+gap/2)
  w.bays.push({kind,band,at:atDistance(lane.path,x),from:atDistance(lane.path,x-f.frontage/2),to:atDistance(lane.path,x+f.frontage/2),width:f.frontage,depth:f.depth,head:lane.head(band,f.depth),units:u,rise})
  return u
 }
 return 0
}
const both:Band[]=['inner','outer'],wall:Band[]=['outer','inner']
/** Which band a room goes to first. Food, drink and shops face the crowd from under the seats; toilets and first aid line the outer wall. */
const bands=(kind:Kind)=>['womenWC','menWC','accessibleWC','changingPlaces','firstAid'].includes(kind)?wall:both

export function planWalks(p:Project,plan:Plan,zones:Zone[],issues:Set<string>,total=zones.reduce((n,z)=>n+z.capacity,0)){
 const b=p.interiors??briefFor(p),walks:Record<string,Walkway>={}
 const american=b.codes.egress==='IBC 2021',code=b.codes.egress,routes=routesFor(p),grade=gradeOf(plan)
 /** The storeys a shaft of this kind climbs. A machine with another over it needs its own storey tall enough to ride under that truss. */
 const climbs=(kind:Kind,lanes:Lane[],levels?:number[])=>{
  const list=lanes.filter(l=>(!levels||levels.includes(l.deck.level))&&(kind==='lift'||!l.pit))
  return kind==='escalator'?list.filter((l,i)=>i===list.length-1||l.rise>=stackedStorey):list
 }
 // Solve the ring before sizing shafts or placing rooms. An unpierced
 // segment has no portal sill of its own. Continue a common datum through
 // intervening corners and end stands, but never move a real tunnel or
 // force a higher floor under a low rake. Surveyed split levels retain
 // their assigned adjoining stand.
 const pierced=(d:Deck)=>d.rows.some(r=>r.holes.some(h=>h.kind==='portal'))
 const ringFloor=(d:Deck)=>{
  if(pierced(d))return
  if(!routes){
   const i=segments.indexOf(d.part),n=segments.length
   let y:number|undefined
   for(const direction of [-1,1])for(let step=1;step<n;step++){
    const other=zones[(i+step*direction+n)%n]?.decks[d.level]
    if(!other)break
    if(!pierced(other))continue
    const sill=tunnelLevel(other)
    if(y!==undefined&&Math.abs(y-sill)>.001)return
    y=sill
    break
   }
   if(y===undefined)return
   if(Math.min(d.back.y0,d.back.y1)-d.config.thickness-y<walkClearance+.1)return
   return y
  }
  // A tier that is left out of a whole stand, for a terrace say, keeps its floor on the level of its neighbours.
  if(!isCorner(d.part)&&!d.cut)return
  const empty=!isCorner(d.part)?d.count===0&&zones.find(z=>z.part===(d.part==='east'||d.part==='west'?'north':'east')):undefined
  if(!isCorner(d.part)){const other=empty?empty.decks[d.level]:undefined;return other&&pierced(other)?tunnelLevel(other):undefined}
  const side=p.layout.survey==='hardrock'?(d.part==='ne'||d.part==='se'?'east':'west'):
   (d.part==='ne'||d.part==='nw'?'north':'south')
  const stand=zones.find(z=>z.part===side)?.decks[d.level]
  if(!stand)return
  return tunnelLevel(stand)
 }
 // Where the field has a back of house of its own, the lowest concourse is the one behind the tier above it.
 const street=p.concourse.undercroft?1:0
 const stands=zones.map(zone=>{
  let last=0,outerCore=0
  const lanes=zone.decks.slice(street).map((d,i)=>{
   const lane=walkway(p,plan,zone,d,last,b.levels[d.level]??'Public',d.level===street,zone.decks[i+street+1],outerCore,ringFloor(d))
   if(!outerCore&&lane.info.accessible&&lane.info.hosts&&lane.info.floor>.1&&lane.depth.outer>=flight.shaft)outerCore=lane.depth.outer
   const w=lane.info
   const landing=Math.min(d.back.y0,d.back.y1)-w.floor-d.config.thickness
   if(w.hosts&&!w.accessible&&landing<walkClearance&&w.inner.d0+w.apron<d.back.d0+d.config.rear+.05)w.lowLanding=landing
   if(w.hosts&&w.aisle<1.8-1e-6)issues.add(labels[zone.part]+' has insufficient concourse width at a narrow section.')
   last=w.floor;walks[d.key]=w
   return lane
  })
  // On a drawn wall a narrower storey can otherwise displace the
  // whole stair sideways. Carry its front through the floors below.
  if(plan.venue?.drawn){
   const depth=Math.min(...lanes.filter(l=>l.info.hosts&&l.depth.outer>=flight.shaft).map(l=>l.depth.outer))
   for(const l of lanes)if(l.depth.outer>depth){
    l.info.aisle+=l.depth.outer-depth
    l.depth.outer=l.info.bands.outer=depth
   }
  }
  // Stairs and lifts run in one shaft through every level, so each level's storey is measured from the one that holds rooms below it.
  // The lowest comes down to the street. In a sunken bowl the street is over the lowest concourse, which is then where the public shafts stop.
  const lowest=lanes.find(l=>l.info.hosts&&l.info.accessible)
  let below=lowest&&lowest.info.floor>=grade?grade:0
  const raised=lanes.filter(l=>{
   if(!l.info.hosts||!l.info.accessible)return false
   l.rise=l.info.floor-below;l.pit=grade>0&&below===0;below=l.info.floor
   return l.rise>=minimumStorey
  })
  return{zone,lanes,raised,above:raised.filter(l=>l.deck.level).reduce((n,l)=>n+l.deck.count,0)}
 })
 // Intersect the offset lines at bevelled corners. The outer ends meet
 // but a wall offset inwards and carried to that same station projects
 // into the adjoining aisle. Reserve the whole depth of a room at a turn.
 if(!plan.ellipse)for(const [i,s] of stands.entries()){
  const next=stands[(i+1)%stands.length]
  for(const [level,lane] of s.lanes.entries()){
   const other=next.lanes[level]
   if(!lane.info.hosts||!other?.info.hosts)continue
   const a=sample(plan,s.zone.part,1,lane.info.outer),b=sample(plan,next.zone.part,0,other.info.outer)
   const cosine=clamp(a.nx*b.nx+a.nz*b.nz,-1,1)
   if(cosine>.99999||cosine<-.99||Math.hypot(a.x-b.x,a.z-b.z)>.05)continue
   const factor=Math.sqrt((1-cosine)/(1+cosine))
   const reserve=(l:Lane,end:0|1)=>{
    const w=l.info
    ;(w.mitre??=[0,0])[end]=factor
    for(const band of ['inner','outer'] as const){
     const depth=w.bands.outer+(band==='inner'?w.aisle+w.bands.inner:0)
     // Inner bays are scheduled along the longer, outside arc. Work
     // back from their actual frontage and leave the same return as a portal.
     const ratio=band==='inner'?arc(plan,l.deck.part,w.inner).length/w.length:1
     const trim=(depth*factor+(band==='inner'?1.5:.25))/Math.max(.1,ratio)
     take(l.free[band],end?w.length-trim:0,end?w.length:trim)
    }
   }
   reserve(lane,1)
   reserve(other,0)
  }
 }
 const above=stands.reduce((n,s)=>n+s.above,0)
 const programme=program(total,b,p.concourse.height+.5,above)
 if(routes){
  // Keep the calculated egress requirement in needs. The inventory is
  // for the modelled public routes, not an estimate from peer venues.
  for(const line of programme.lines){
   const kind=line.kind
   if(kind!=='lift'&&kind!=='stair'&&kind!=='escalator'&&kind!=='ramp')continue
   const banks=routes.banks.filter(x=>x.kind===kind)
   const planned=banks.reduce((n,x)=>n+x.units*(kind==='escalator'?x.levels!.length:1),0)
   const published=(kind==='lift'||kind==='escalator')&&b.counts[kind]!==undefined&&
    !(kind==='lift'&&p.layout.survey==='tottenham'&&b.counts.lift===5)
   const count=published?b.counts[kind]!:planned
   programme.area-=line.area;programme.frontage-=line.frontage
   const cost=footprint(kind,1,p.concourse.height+.5)
   line.count=line.units=count
   line.area=count*cost.gross;line.frontage=count*cost.frontage
   line.basis=published?'Fixed':'Assumed'
   line.working=published?'Equipment count from the venue brief.':'Modelled spectator routes. Equipment counts and positions are approximate.'
   programme.area+=line.area;programme.frontage+=line.frontage
  }
 }
 const ask=(k:Kind)=>programme.lines.find(l=>l.kind===k)??{count:0,units:0}
 const tally=new Map<Kind,{placed:number;modules:number}>()
 const count=(kind:Kind,units:number,n=1)=>{const t=tally.get(kind)??{placed:0,modules:0};t.placed+=units;t.modules+=n;tally.set(kind,t)}

 // A split-level stair has to meet the joint exactly. Reserve its
 // landing before spacing movable cores. Surveyed banks have fixed
 // positions, so fit the links into the spaces between them instead.
 const joinLevels=()=>{
  for(const [i,s] of stands.entries()){
   const next=stands[(i+1)%stands.length]
   for(let level=0;level<Math.max(s.lanes.length,next.lanes.length);level++){
    const a=s.lanes[level],b=next.lanes[level]
    if(!a?.info.hosts||!b?.info.hosts){
     const w=a?.info.hosts?a.info:b?.info
     if(w?.hosts&&w.floor>grade+stepLimit)(w.exposed??=[]).push(a?.info===w?1:0)
     continue
    }
    const diff=a.info.floor-b.info.floor
    if(Math.abs(diff)<=stepLimit)continue
    const high=diff>0?a:b,low=diff>0?b:a,end=diff>0?1:0,other=end?0:1
    const w=high.info,v=low.info,size=linkSize(diff,code,true)
    const fits=(l:Lane,end:number,span:number)=>l.info.bands.outer>=2.5&&l.free.outer.some(([a,b])=>
     end?b>=l.info.length-.41&&a<=l.info.length-span-.15:a<=.41&&b>=span+.15)
    const reserve=(l:Lane,end:number,span:number)=>take(l.free.outer,end?l.info.length-span-.15:0,end?l.info.length:span+.15)
    const p=walkFace(plan,high.deck.part,w,'outer',end),q=walkFace(plan,low.deck.part,v,'outer',other)
    const below=stands[end?i:(i+1)%stands.length].lanes[level-1]
    if(Math.abs(diff)<=linkLimit&&Math.hypot(p.x-q.x,p.z-q.z)<.05&&p.nx*q.nx+p.nz*q.nz>.999&&
     (!below||v.floor-below.info.floor>walkClearance+.45)&&fits(high,end,size.length)&&fits(low,other,size.landing)){
     const run=linkAt(w,size,end?w.length:0,end?-1:1,v.floor,end)
     ;(w.links??=[]).push(run)
     ;(v.thresholds??=[]).push({end:other,from:other?walkStation(v,1,-size.landing):0,to:other?1:walkStation(v,0,size.landing)})
     reserve(high,end,size.length)
     reserve(low,other,size.landing)
    }else{
     issues.add(labels[w===a.info?s.zone.part:next.zone.part]+' level '+(level+1)+(Math.abs(diff)>linkLimit?' is too far from its neighbour for a joining stair.':' has no room for a stair at the change of level.')+' Both ends are guarded.')
     ;(w.closedEnds??=[]).push(end)
     ;(v.closedEnds??=[]).push(other)
    }
   }
  }
 }
 if(!routes)joinLevels()
 // A shaft cannot descend into a link on another floor of this stand.
 const reserved=(lanes:Lane[],end:0|1)=>Math.max(0,...lanes.map(({info:w})=>{
  const run=w.links?.find(r=>r.end===end)
  const turn=w.thresholds?.find(r=>r.end===end)
  return run?run.length+.15:turn?frontage(w,turn.from,turn.to)+.15:0
 }))

 // Where no continuous outside room band fits on an upper tier,
 // measure a proposed shaft locally, including the approach on both
 // sides. Keep the lower shaft's position and the full clear aisle.
 const localCore=(l:Lane,from:number,to:number,depth:number)=>{
  const w=l.info
  if(!plan.venue?.drawn||w.bands.outer||w.open||w.mitre||!l.deck.level||!depth)return false
  const start=from-.1,end=to+.1,returnLength=1.5
  if(start<returnLength||end+returnLength>w.length)return false
  const extra=[start-returnLength,start,end,end+returnLength].map(s=>atDistance(w.path,s))
  const stations=distinctStations([...w.stations,...extra])
  const candidate={...w,localCores:[...w.localCores??[],{start,end,depth,returnLength}]}
  const width=Math.min(...stations.map(t=>walkSection(plan,l.deck.part,candidate,t).width))
  if(width<1.8-1e-6)return false
  w.localCores=candidate.localCores
  w.stations=stations
  w.aisle=width
  return true
 }

 // Vertical circulation first: the same shafts on every raised level of a stand.
 const perSeat=american?ibcWidth(total,'stepped','Open air'):1/(flow.stepped*8)
 type Core={kind:Kind;width:number;depth:number;units:number;bank?:Bank;sag?:number}
 const shaftWidth=(ls:Lane[],kind:'stair'|'ramp')=>Math.max(...ls.map(l=>kind==='ramp'?rampPlan(l.rise,code).frontage:stairFront(l.rise,code)))
 const cores=stands.map(s=>{
  const lane=s.raised[0],list:Core[]=[]
  // Shafts stand on the outer wall, or under the seats where the walkway is too narrow to give them a band there.
  const band:Band=!lane||lane.depth.outer>=flight.shaft?'outer':'inner'
  const start=band==='outer'?reserved(s.lanes,0):0,end=band==='outer'?reserved(s.lanes,1):0
  if(!lane)return{list,band,start,end,len:0,spare:0,deep:0,stair:0,narrow:0,tall:0}
  const narrowest=Math.min(...s.raised.map(l=>l.depth[band]))
  const deep=narrowest>=flight.shaft?Math.min(lane.depth[band],narrowest):lane.depth[band],len=Math.max(0,lane.info.length-.8-start-end),tall=Math.max(0,...climbs('escalator',s.raised).map(l=>l.rise)),stair=shaftWidth(climbs('stair',s.raised),'stair')
  // Never more than half the outer wall, so toilets keep a place on it, but always room for one stair and one lift.
  return{list,band,start,end,len:len+.8,deep,stair,tall,narrow:Math.min(flight.width,(deep-flight.wall)/2),spare:Math.min(len,Math.max(len*.5,stair+flight.car+2*gap))}
 })
 type Shafts=typeof cores[number]
 const add=(c:Shafts,kind:Kind,width:number,depth:number,units:number)=>{
  if(depth>c.deep+1e-6||width+gap>c.spare)return false
  c.list.push({kind,width,depth,units});c.spare-=width+gap
  return true
 }
 const addStair=(c:Shafts)=>c.narrow>=1.2&&add(c,'stair',c.stair,2*c.narrow+flight.wall,c.narrow/flight.width)
 /** Stair channels a stand's shafts are worth. A ramp of the same width carries more, as people walk it faster. */
 const credit=(c:Shafts)=>c.list.reduce((n,x)=>n+(x.kind==='stair'?x.units:x.kind==='ramp'?x.units*1.2/flight.width*flow.level/flow.stepped:0),0)
 const choice=p.concourse.circulation
 /** The bay a straight machine of this length takes at a place along a wall: longer than the machine where the wall bends, and deeper by its bulge. */
 const chordBay=(part:Segment,lanes:Lane[],band:Band,x:number,length:number)=>{
  const inset=escalatorPlan(1).landing,run=length-2*inset
  let width=length,sag=0
  for(let i=0;i<5;i++){
   const chords=lanes.map(l=>bayChord(plan,part,l.info,band,atDistance(l.path,x-width/2),atDistance(l.path,x+width/2),inset))
   const short=Math.min(run,...chords.map(k=>k.length))
   sag=Math.max(0,...chords.map(k=>k.sag))
   if(short>=run-1e-3)break
   width+=(run-short)*1.05+.002
  }
  return{width,sag}
 }
 /** Whether a stand's wall is straight enough for a machine: its band has to hold the bulge of the wall behind the chord. */
 const holds=(i:number)=>{
  const lane=stands[i].raised[0],c=cores[i]
  if(!lane||!c.tall)return false
  const len=lane.info.length,bay=chordBay(stands[i].zone.part,[lane],c.band,len/2,escalatorPlan(c.tall).frontage)
  return bay.width<=len-.8&&flight.escalator+bay.sag<=c.deep-.02
 }
 if(routes){
  // A surveyed corner can be reached along the concourse. It does not
  // require another copy of a stair, a lift and an escalator at every joint.
  const remaining={lift:b.counts.lift??Infinity,escalator:b.counts.escalator??Infinity}
  // Earlier Tottenham briefs used the five street-to-podium lifts as a total.
  if(p.layout.survey==='tottenham'&&remaining.lift===5)remaining.lift=Infinity
  for(const bank of routes.banks){
   const i=stands.findIndex(s=>s.zone.part===bank.part)
   if(i<0)continue
   const s=stands[i],c=cores[i],kind=bank.kind
   const levels=climbs(kind,s.raised,bank.levels)
   if(!levels.length&&!bank.spiral)continue
   let units=bank.units
   if(kind==='lift'||kind==='escalator'){
    const factor=kind==='lift'?1:levels.length
    units=Math.min(units,Math.floor(remaining[kind]/factor))
    remaining[kind]-=units*factor
   }
   if(!units)continue
   const width=bank.spiral?6:kind==='lift'?flight.car*units:kind==='escalator'?
    escalatorPlan(Math.max(...levels.map(l=>l.rise))).frontage:shaftWidth(levels,kind)
   const depth=bank.spiral?c.deep:kind==='lift'?flight.shaft:kind==='escalator'?flight.escalator*units:2*c.narrow+flight.wall
   if(c.deep<depth-1e-6||depth<1.2||!s.raised.length)continue
   c.list.push({bank,kind,width,depth,units})
  }
 }else{
 let owed=0
 for(const [i,s] of stands.entries()){
  const c=cores[i]
  if(!s.raised.length)continue
  add(c,'lift',flight.car,flight.shaft,1)
  if(choice==='Ramps'&&c.narrow>=1.2)add(c,'ramp',shaftWidth(s.raised,'ramp'),2*c.narrow+flight.wall,c.narrow/1.2)
  if(choice==='Escalators'&&holds(i))add(c,'escalator',escalatorPlan(c.tall).frontage,2*flight.escalator,2)
  // One stair at least wherever people are above the ground, unless a ramp already brings them down.
  if(s.above||choice!=='Lifts'&&!c.list.some(x=>x.kind==='ramp'))addStair(c)
  // Reserve the longest uninterrupted span before dividing the rest
  // into stair bays. One pair can serve multiple storeys.
  if(choice==='Stairs'&&s.above&&ask('escalator').count>0&&holds(i)&&s.raised.every(l=>l.depth[c.band]>=flight.escalator*2)){
   const width=escalatorPlan(c.tall).frontage
   if(width+gap<=c.spare+c.len*.15){
    c.spare+=c.len*.15
    add(c,'escalator',width,2*flight.escalator,2)
   }
  }
  // Then stairs for the seats above. What one stand cannot hold is owed by the stands and corners beside it.
  let short=s.above*perSeat/flight.width-credit(c)
  while(short>1e-6&&addStair(c))short-=c.narrow/flight.width
  owed+=Math.max(0,short)
 }
 for(const c of cores)while(owed>1e-6&&c.list.length&&addStair(c))owed-=c.narrow/flight.width
 // Lifts and escalators the survey gives, shared out by the seats each stand lifts.
 const lifts=share(ask('lift').count,stands.map((s,i)=>cores[i].list.length?s.above||s.zone.capacity*.25:0))
 const moving=share(ask('escalator').count,stands.map((s,i)=>cores[i].list.length&&holds(i)?s.above:0))
 for(const [i,c] of cores.entries()){
  for(let n=lifts[i]-1;n>0;n--){
   const bank=c.list.find(x=>x.kind==='lift'&&x.units<2)
   if(!bank){if(!add(c,'lift',flight.car,flight.shaft,1))break}
   else if(c.spare>=flight.car){bank.units++;bank.width+=flight.car;c.spare-=flight.car}
   else break
  }
  // Escalators may take a little more of the wall than the stairs were allowed.
  if(c.list.length&&!c.list.some(x=>x.kind==='escalator'))c.spare+=c.len*.15
  for(let n=moving[i]-c.list.filter(x=>x.kind==='escalator').length*2;n>0;n-=2)if(!add(c,'escalator',escalatorPlan(c.tall).frontage,Math.min(2,n)*flight.escalator,Math.min(2,n)))break
 }
 }
 /** How far the concourse of the stand next door reaches along this one's band at an end, where the two meet askew
  * on floors of different heights. A cut corner does at each of its joints. No shaft stands in that wedge. */
 const wedge=(s:typeof stands[number],end:0|1,band:Band)=>{
  if(band!=='outer')return 0
  const order=segments.indexOf(s.zone.part),next=segments[(order+(end?1:-1)+segments.length)%segments.length]
  const other=stands.find(o=>o.zone.part===next)
  let reach=0
  if(other)for(const a of s.lanes)for(const b of other.lanes){
   if(!a.info.hosts||Math.abs(a.info.floor-b.info.floor)<.3)continue
   const wall=(part:Segment,w:Walkway,t:number,front=false)=>walkFace(plan,part,w,'outer',t,front?0:w.bands.outer)
   const e=wall(s.zone.part,a.info,end),inward=wall(s.zone.part,a.info,end?.98:.02)
   const d=Math.hypot(inward.x-e.x,inward.z-e.z)||1
   // Both faces of the neighbour's band, since either can be the one that reaches furthest.
   for(const p of [wall(next,b.info,end?0:1),wall(next,b.info,end?0:1,true)])reach=Math.max(reach,((p.x-e.x)*(inward.x-e.x)+(p.z-e.z)*(inward.z-e.z))/d)
  }
  return Math.min(reach,s.lanes[0].info.length/4)
 }
 for(const [i,s] of stands.entries()){
  const list=cores[i].list,first=s.raised[0]
  if(!first)continue
  if(!list.length){
   if(routes)continue
   for(const l of s.raised)l.info.omitted=1
   if(!isCorner(s.zone.part))issues.add(labels[s.zone.part]+' needs more room for vertical circulation.')
   continue
  }
  // Deal the kinds out evenly so lifts and escalators stand between the stairs, then space them along the wall.
  const seen=new Map<Kind,number>(),size=(k:Kind)=>list.filter(c=>c.kind===k).length
  const order=routes?[...list].sort((a,b)=>b.width-a.width):list.map(c=>{const k=seen.get(c.kind)??0;seen.set(c.kind,k+1);return{c,key:(k+.5)/size(c.kind)}}).sort((x,y)=>x.key-y.key).map(x=>x.c).sort((a,b)=>Number(b.kind==='escalator')-Number(a.kind==='escalator'))
  const band=cores[i].band,len=first.info.length,shafts:Free=[[.4+Math.max(cores[i].start,wedge(s,0,band)),len-.4-Math.max(cores[i].end,wedge(s,1,band))]]
  if(band==='inner')for(const l of s.lanes)for(const [a,b] of l.info.below?l.info.portals:[...l.info.portals,...teamWays(l.info)])take(shafts,distanceAt(l.path,a)-1.5,distanceAt(l.path,b)+1.5)
  // A shaft comes down to the lowest level, where it keeps clear of the ways in if it can.
  const lowest=s.lanes[0].info,clear:Free=shafts.map(([a,b])=>[a,b])
  if(band==='outer')for(const g of lowest.gates)take(clear,distanceAt(lowest.path,g)-gateWidth/2,distanceAt(lowest.path,g)+gateWidth/2)
  for(const [j,c] of order.entries()){
   // On a stand too short to hold both, the shaft takes the place of a way in, whose door is then the stair's own way out.
   const target=len*(c.bank?.at??(c.kind==='escalator'?.5:(j+.5)/order.length))
   const served=climbs(c.kind,s.raised,c.bank?.levels)
   let width=c.width,x=slot(clear,width+gap,target)??slot(shafts,width+gap,target)
   if(c.kind==='escalator'){
    // A machine is straight. Along a wall that bends it stands on the chord, so the bay is
    // measured there, and the band has to hold the bulge of the wall as well as the machine.
    for(let i=0;i<3&&x!==undefined;i++){
     const bay=chordBay(s.zone.part,served,band,x,c.width)
     c.sag=bay.sag
     if(bay.width<=width+1e-6)break
     width=bay.width
     x=slot(clear,width+gap,target)??slot(shafts,width+gap,target)
    }
    if(x!==undefined){
     const room=Math.min(...served.map(l=>l.depth[band]))
     while(c.units>1&&c.units*flight.escalator+(c.sag??0)>room+1e-6)c.depth=--c.units*flight.escalator
    }
   }
   if(x===undefined){
    if(routes)issues.add(labels[s.zone.part]+' needs more room for its '+c.kind+' connection.')
    continue
   }
   const from=x-width/2,to=x+width/2
   take(shafts,from-gap/2,to+gap/2);take(clear,from-gap/2,to+gap/2)
   if(band==='outer')lowest.gates=lowest.gates.filter(g=>distanceAt(lowest.path,g)+gateWidth/2<=from||distanceAt(lowest.path,g)-gateWidth/2>=to)
   if(!served.length)continue
   let side:1|-1=1
   for(const l of s.lanes){
    if(!l.info.hosts)continue
    const j=served.indexOf(l)
    // Reserve a boarding area below the first arrival, even when
    // that level has no downward flight of its own.
    if(j<0&&Math.abs(l.info.floor-(served[0].info.floor-served[0].rise))>.01)continue
    if(l.depth[band]<c.depth+(c.sag??0)-1e-6&&
     !(band==='outer'&&j>=0&&(c.kind==='stair'||c.kind==='lift')&&localCore(l,from,to,lowest.bands.outer))){
     if(s.raised.includes(l)){
      l.info.omitted++
      issues.add(labels[s.zone.part]+' cannot fit every shaft through all concourse levels.')
     }
     continue
    }
    take(l.free[band],from-gap/2,to+gap/2)
    if(j<0&&!c.bank?.spiral)continue
    const spiral=c.bank?.spiral
    const legs=c.kind==='stair'?stairPlan(l.rise,code,c.width).flights:c.kind==='ramp'&&!spiral?rampPlan(l.rise,code).flights:0
    if(legs%2)side=side===1?-1:1
    const foot=l.info.floor-l.rise
    const ground=j===0&&!s.lanes.some(o=>(o.info.floor>.05||o.info.accessible||o.info.hosts)&&Math.abs(o.info.floor-foot)<.01)
    l.info.bays.push({kind:c.kind,band,at:atDistance(l.path,x),from:atDistance(l.path,from),to:atDistance(l.path,to),width,depth:c.depth,
     head:l.head(band,c.depth),units:c.units,rise:l.rise,first:j===0,last:j===served.length-1,exit:side,spiral,name:c.bank?.name,ground})
   }
   // Keep facade columns out of the machines and through gateways.
   const host=s.lanes.at(-1)?.info
   if(host&&band==='outer')host.columns=host.columns.filter(t=>{
    const station=distanceAt(host.path,t)
    return station<from-.45||station>to+.45
   })
   const machines=c.kind==='escalator'?served.length:1
   count(c.kind,c.units*machines,machines)
  }
 }

 if(routes)joinLevels()
 // Street doors belong to the nearest usable floor. A tall first
 // storey already has shafts to grade. A short podium or a sunken
 // entrance needs its own flight in a clear length of the outer band.
 for(const s of stands){
  const first=s.lanes[0]
  if(!first?.info.hosts)continue
  const lowest=first.info
  if(lowest.floor-grade>=minimumStorey&&lowest.bands.outer>=2.4)lowest.lobby=grade
  if(isCorner(s.zone.part))continue
  if(lowest.lobby!==undefined||Math.abs(lowest.floor-grade)<=stepLimit)continue
  const lanes=s.lanes.filter(l=>l.info.hosts&&l.info.bands.outer>=2.5)
  lanes.sort((a,b)=>Math.abs(a.info.floor-grade)-Math.abs(b.info.floor-grade))
  const receive=lanes[0]
  if(!receive)continue
  const w=receive.info,delta=w.floor-grade
  const targets=gatePositions(s.zone)
  const level=Math.abs(delta)<=stepLimit,size=linkSize(delta,code,false)
  const width=level?gateWidth:size.length
  for(const target of targets){
   // Keep the outside landing as close to the desired gate as the
   // unbroken room frontage allows. Try both hands before moving it.
   const at=distanceAt(w.path,target),offset=level?0:(width-size.landing)/2
   const choices=([1,-1] as const).flatMap(dir=>{
    const mid=slot(receive.free.outer,width+.3,at+dir*offset)
    if(mid===undefined)return []
    const door=mid-dir*offset
    return [{mid,door,dir,cost:Math.abs(door-at)}]
   })
   const chosen=choices.sort((a,b)=>Math.abs(a.cost-b.cost)<tie?0:a.cost-b.cost)[0]
   if(!chosen||chosen.cost>Math.max(9,w.length/targets.length*.55))continue
   const {mid,door,dir}=chosen
   take(receive.free.outer,mid-width/2-.15,mid+width/2+.15)
   w.gates.push(atDistance(w.path,door))
   if(!level)(w.links??=[]).push(linkAt(w,size,mid-dir*width/2,dir,grade))
  }
  w.gates.sort((a,b)=>a-b)
 }
 // The last deck owns the perimeter frame. Reserve the approach on the
 // actual street floor, even if the top tier has no gates of its own.
 for(const s of stands){
  const top=s.lanes.at(-1)?.info
  if(!top)continue
  const entries=s.lanes.flatMap(l=>l.info.gates)
  top.columns=top.columns.filter(t=>!entries.some(g=>Math.abs(distanceAt(top.path,g)-distanceAt(top.path,t))<gateWidth/2+.55))
 }

 // Rooms next. Each level takes a share of the programme in proportion to the seats it serves.
 const hosts=stands.flatMap(s=>s.lanes).filter(l=>l.info.hosts)
 const offered=(l:Lane,k:Kind)=>modules[k].levels.includes(l.info.kind)
 const want=(l:Lane,kind:Kind,units:number)=>{
  const [min,usual,max]=modules[kind].units
  if(units<min*.5)return
  l.wants.push({kind,units:Math.max(min,units),n:Math.max(1,Math.round(units/usual),up(units/max)),done:0,placed:0,extra:0})
 }
 /** A level too small for the smallest module passes its share to the others. */
 const spread=(kind:Kind,whole=false)=>{
  const l=ask(kind),[min]=modules[kind].units,units=l.units-(named.get(kind)??0)
  if(!l.count||units<min*.5)return
  let lanes=hosts.filter(h=>offered(h,kind)&&h.deck.count)
  const sum=()=>lanes.reduce((n,h)=>n+h.deck.count,0)
  const enough=lanes.filter(h=>units*h.deck.count/sum()>=(whole?.5:min*.6))
  lanes=enough.length?enough:lanes.sort((x,y)=>y.deck.count-x.deck.count).slice(0,1)
  const parts=whole?share(units,lanes.map(h=>h.deck.count)):lanes.map(h=>units*h.deck.count/sum())
  for(const [i,h] of lanes.entries())want(h,kind,parts[i])
 }
 /** The largest levels of the lowest floors that will take it. */
 const pick=(kind:Kind,n:number,perLevel=false)=>hosts.filter(h=>offered(h,kind)&&(!perLevel||h.deck.part===h.deck.side))
  .sort((x,y)=>x.deck.level-y.deck.level||longer(x,y)).filter((h,i,all)=>!perLevel||all.findIndex(o=>o.deck.level===h.deck.level)===i).slice(0,n)
 // One of a kind, and large: these choose their place before the walls fill up.
 const first=(kind:Kind,lanes:Lane[],most:number,n=lanes.length,small=false)=>{
  const l=ask(kind),each=l.units/Math.max(l.count,n)
  if(!l.count)return
  // A small ground asks for a smaller shop or kitchen than the catalogue's smallest, and a shallow wall holds less. Either still gets one, down to half the smallest.
  const least=small?Math.min(modules[kind].units[0],each)/2:modules[kind].units[0]
  for(const h of lanes){
   if(n<=0)break
   for(const band of bands(kind)){
    if(!h.depth[band]||!h.free[band].length)continue
    const u=Math.min(each,unitsIn(kind,Math.min(most,widest(h.free[band])-gap),h.depth[band],small?least:undefined))
    if(u<least||!place(h,kind,u,h.info.length*.5,[band]))continue
    count(kind,u);n--
    break
   }
  }
 }
 // Places a venue is known by come before all of them: each on the stand and level it is really on, as much of it as that wall holds.
 const named=new Map<Kind,number>()
 let shops=0
 for(const [i,pl] of (characterOf(p)?.places??[]).entries()){
  const given=hosts.find(h=>h.deck.part===pl.stand&&h.deck.level===pl.level),kind=placeModule[pl.kind],team=pl.kind==='dressing'||pl.kind==='press'
  // Where the teams have their own level under the stand, their rooms are there and not among the public's.
  if(team&&hosts.some(h=>h.info.below))continue
  // The team's rooms may be on any stand, so where the first has no room for one the next longest takes it. Neither works as a corridor.
  for(const h of team?[...given?[given]:[],...hosts.filter(h=>h!==given&&h.deck.level===pl.level).sort(longer)]:given?[given]:[]){
  // A wall broken up by vomitories or ways in holds less than the real room. It still gets its place, down to a quarter of the catalogue's smallest.
  const least=Math.min(pl.units,modules[kind].units[0]/4)
  const fits=(band:Band)=>h.depth[band]&&h.free[band].length?Math.min(pl.units,unitsIn(kind,Math.min(h.info.length*.45,widest(h.free[band])-gap),h.depth[band],least)):0
  const band=both.reduce((best,o)=>fits(o)>fits(best)+1e-6?o:best),u=fits(band)
  if(!u||team&&h.depth[band]<4||!place(h,kind,u,h.info.length*(pl.kind==='dressing'&&h.info.players?(h.info.players[0]+h.info.players[1])/2:pl.at??.5),[band]))continue
  h.info.bays.at(-1)!.place=i
  // A museum and the players' rooms are no part of the programme, so they are not counted against it.
  if(pl.kind!=='museum'&&pl.kind!=='dressing'&&pl.kind!=='press'){count(kind,u);named.set(kind,(named.get(kind)??0)+u);if(kind==='shop')shops++}
  break
  }
 }
 if(ask('shop').count>shops)first('shop',pick('shop',99),30,ask('shop').count-shops,true)
 first('kitchen',pick('kitchen',99),24,1,true)
 const aid=pick('firstAid',ask('firstAid').count,true)
 first('firstAid',aid,12)
 // On a short stand the one unbroken frontage may be around the
 // corner, especially once a stair or entrance has a proper landing.
 if(!tally.get('firstAid')?.placed)first('firstAid',pick('firstAid',99).filter(l=>!aid.includes(l)),12,1)
 first('changingPlaces',pick('changingPlaces',99),8,ask('changingPlaces').count)
 const clubs=hosts.filter(h=>offered(h,'lounge')&&h.info.kind==='Club')
 if(ask('lounge').count)for(const h of clubs){
  // A club concourse is itself lounge floor, and gives a third of its frontage under the seats to lounge rooms.
  count('lounge',Math.floor(h.info.length*h.info.aisle/loungeArea.clubSeat),0)
  const deep=h.depth.inner||h.depth.outer,band:Band[]=h.depth.inner?both:wall,length=room(h.free[band[0]])/3
  for(let left=length,j=0;left>8&&j<4;j++){
   const u=place(h,'lounge',unitsIn('lounge',Math.min(40,left),deep)||modules.lounge.units[0],h.info.length*(j+.5)/4,band)
   if(!u)break
   count('lounge',u);left-=fitted('lounge',u,deep).frontage
  }
 }
 for(const kind of ['womenWC','menWC','stand','bar','cellar'] as const)spread(kind)
 for(const kind of ['accessibleWC','merch'] as const)spread(kind,true)
 const turn:Kind[]=['womenWC','menWC','stand','accessibleWC','bar','merch','cellar']
 for(const h of hosts){
  // Where the walls are too short for everything, every kind gives up the same share.
  const deepOf=(k:Kind)=>h.depth[bands(k).find(o=>h.depth[o])??'outer']||h.depth.outer
  const asked=h.wants.reduce((n,w)=>n+w.n*(fitted(w.kind,w.units/w.n,deepOf(w.kind)).frontage+gap),0),has=(room(h.free.inner)+room(h.free.outer))*.9
  if(asked>has)for(const w of h.wants){
   const [min,usual,max]=modules[w.kind].units
   w.units=Math.max(min,w.units*has/asked);w.n=Math.max(1,Math.round(w.units/usual),up(w.units/max))
  }
  h.wants.sort((x,y)=>turn.indexOf(x.kind)-turn.indexOf(y.kind))
  for(let going=true;going;){
   going=false
   for(const w of h.wants){
    if(w.done>=w.n)continue
    const [min,usual,max]=modules[w.kind].units,whole=w.kind==='accessibleWC'||w.kind==='merch'
    const u=clamp((w.units-w.placed)/(w.n-w.done),min,max)
    const placed=place(h,w.kind,whole?Math.round(u):u,h.info.length*(w.done+.5)/w.n,bands(w.kind))
    if(!placed){w.done=w.n;continue}
    w.placed+=placed;w.done++;going=true;count(w.kind,placed)
    // A module cut down to fit leaves units over. Try once more for them while there is wall left.
    if(w.done===w.n&&w.units-w.placed>=Math.max(min,usual/2)&&w.extra<2){w.n++;w.extra++}
   }
  }
 }

 // A seating gallery can use only the space the fitted rooms leave behind them.
 for(const {info,deck} of hosts)info.gallery=seatingGallery(plan,deck,info)

 fitDrawnSuites(p,plan,zones,walks)
 // The suite level: suites as drawn, press and broadcast on the halfway line of one touchline stand, lounges in what is left.
 const rooms:InteriorPlan['rooms']={},a=p.suites
 const behind=(deck:Deck,out:number,lift:number)=>shifted(deck.back,out,lift)
 /** A row of rooms looking at the pitch: the suite level of a stand, or the cabin behind the last row of one that has none. */
 type Front={z:Zone;edge:Edge;start?:number;length:number;n:number;depth:number;cabin:number}
 const suited:Front[]=zones.filter(z=>!isCorner(z.part)&&z.suites>0&&z.decks[a.location+1]).map(z=>{
  const deck=z.decks[a.location],edge=suiteFront(deck),path=arc(plan,z.part,edge)
  const start=distanceAt(path,z.suiteFit?.from??0),end=distanceAt(path,z.suiteFit?.to??1)
  return{z,edge,start,length:end-start,n:z.suites,depth:z.suiteFit?.depth??a.depth,cabin:0}
 })
 const spare=(s:Front)=>s.length-1-s.n*a.width,long=(s:{z:Zone})=>s.z.part==='north'||s.z.part==='south'
 // Mirrored touchlines tie: the first, north, is the main stand.
 let touch=suited.filter(long).sort((x,y)=>Math.abs(spare(y)-spare(x))<tie?0:spare(y)-spare(x))[0]
 if(!touch){
  // With no suite level on a touchline, press and broadcast have a cabin behind the last row of the larger touchline stand, under its roof if it has one.
  const z=zones.filter(z=>long({z})&&z.enabled&&z.decks.length).sort((x,y)=>y.capacity-x.capacity)[0],deck=z?.decks.at(-1)
  if(z&&deck){
   const edge=behind(deck,deck.config.rear>=2.4?1.2:.1,cabin.lift),wall=shifted(z.back,p.facade.offset-.54)
   const roofed=p.roof.kind!=='None'&&p.stands[z.side].roof,under=Math.max(p.roof.clearance,p.roof.trussDepth+2.5)-p.roof.trussDepth
   const path=arc(plan,z.part,edge)
   touch={z,edge,length:path.length,n:0,depth:clamp(clearWidth(plan,z.part,walkStations(plan,z.part,path),edge,wall),cabin.depth[0],cabin.depth[1]),cabin:roofed?clamp(under-cabin.lift-.3,2.2,cabin.height):cabin.height}
  }
 }
 const fronts=touch&&!suited.includes(touch)?[touch,...suited]:suited
 // Commentary stays on the halfway line of the main stand. Any other room goes to the stand that can hold most of it, the main stand first and the other touchline next.
 const queue=touch?[touch,...fronts.filter(s=>s!==touch).sort((x,y)=>+long(y)-+long(x))]:[]
 const left=new Map(fronts.map(s=>[s,Math.max(0,spare(s))])),media=new Map(fronts.map(s=>[s,[] as Room[]]))
 const seat=(s:Front,kind:Kind,units:number,width:number)=>{media.get(s)!.push({kind,from:0,to:0,width,units});left.set(s,left.get(s)!-width);count(kind,units)}
 if(touch?.cabin&&ask('camera').count){
  const units=Math.min(ask('camera').units,Math.floor(left.get(touch)!/3/cabin.camera))
  if(units)seat(touch,'camera',units,units*cabin.camera)
 }
 const halves=[0,1].map(()=>touch?left.get(touch)!/2:0)
 // A cabin has no second stand to turn to, so its control room, which every ground must have, is seated before the commentators.
 for(const kind of touch?.cabin?['control','commentary','studio','press'] as const:['commentary','control','studio','press'] as const){
  if(!ask(kind).count||!touch)continue
  // In a cabin the camera deck keeps the halfway line, so each side of it holds no more than half of what is left.
  const side=kind==='control'||kind==='studio'?1:0,has=(s:Front)=>s.cabin?halves[side]:left.get(s)!
  const fits=(s:Front)=>Math.min(ask(kind).units,unitsIn(kind,has(s),s.depth))
  const s=(kind==='commentary'?[touch]:queue).reduce((best,s)=>fits(s)>fits(best)+1e-6?s:best),u=fits(s)
  if(u<modules[kind].units[0])continue
  const width=fitted(kind,u,s.depth).frontage
  if(s.cabin)halves[side]-=width
  seat(s,kind,u,width)
 }
 let pantries=ask('pantry').count,camera:InteriorPlan['camera'],gantry:InteriorPlan['gantry']
 for(const s of fronts){
  const m=media.get(s)!,n=s.n,w=a.width,path=arc(plan,s.z.part,s.edge)
  const centreOf=(r:Room)=>distanceAt(path,r.from)+r.width/2
  // What looks down the halfway line sits on it: the commentary positions on a suite level, the open camera deck in a cabin. Press is on one side, the control room and studios on the other. Suites fill out both sides, and what is left at each end is lounge.
  const mid=m.find(r=>r.kind===(s.cabin?'camera':'commentary')),before=m.filter(r=>r.kind==='press'||r!==mid&&r.kind==='commentary'),after=m.filter(r=>r.kind==='control'||r.kind==='studio')
  const sum=(list:Room[])=>list.reduce((k,r)=>k+r.width,0),middle=mid?.width??0
  const first=m.length?clamp(Math.round((n*w+sum(after)-sum(before))/(2*w)),0,n):n,ahead=first*w+sum(before),rest=(n-first)*w+sum(after)
  const centre=clamp(s.length/2,.5+ahead+middle/2,Math.max(.5+ahead+middle/2,s.length-.5-rest-middle/2))
  const start=m.length?centre-middle/2-ahead:(s.length-n*w)/2,list:Room[]=[]
  const ends=s.cabin?[0,0]:[start-.5,s.length-.5-(start+ahead+middle+rest)],pantry=fitted('pantry',1,s.depth).frontage
  const store=ends.map(e=>pantries>0&&e>=pantry+8?(pantries--,pantry):0),lounges=ends.map((e,i)=>e-store[i]>=4?e-store[i]:0)
  let x=(s.start??0)+start-lounges[0]-store[0]
  const put=(kind:Kind,width:number,units:number)=>{if(width>0){list.push({kind,from:atDistance(path,x),to:atDistance(path,x+width),width,units});x+=width}}
  const guests=(width:number)=>Math.floor(width*s.depth/loungeArea.clubSeat)
  put('pantry',store[0],1);put('lounge',lounges[0],guests(lounges[0]))
  for(let i=0;i<first;i++)put('suite',w,a.seats)
  for(const r of [...before,...(mid?[mid]:[]),...after])put(r.kind,r.width,r.units)
  for(let i=first;i<n;i++)put('suite',w,a.seats)
  put('lounge',lounges[1],guests(lounges[1]));put('pantry',store[1],1)
  for(const [i,e] of lounges.entries()){if(e)count('lounge',guests(e));if(store[i])count('pantry',1)}
  // On a suite level the main cameras stand on the balcony in front of the commentary positions.
  const booth=list.find(r=>r.kind==='commentary')
  if(!s.cabin&&booth&&ask('camera').count){
   const width=Math.min(booth.width,ask('camera').units*2),at=centreOf(booth),units=Math.floor(width/2)
   if(units){list.push({kind:'camera',from:atDistance(path,at-width/2),to:atDistance(path,at+width/2),width,units});count('camera',units)}
  }
  const lens=list.find(r=>r.kind==='camera')
  if(lens){
   const t=atDistance(path,centreOf(lens)),at=sample(plan,s.z.part,t,s.edge),height=at.y+1.7,distance=Math.hypot(at.x,at.z)-(american?p.sport.width/2:0)
   camera={angle:Math.atan2(height,Math.max(1,distance))*180/Math.PI,range:american?nflCameraAngle:uefa.cameraAngle,height,distance,to:american?'near sideline':'centre spot',at:t,edge:s.edge}
  }
  if(s.cabin)gantry={part:s.z.part,rooms:list,edge:s.edge,depth:s.depth,height:s.cabin}
  else rooms[s.z.part]=list
 }
 count('suite',zones.reduce((n,z)=>n+(isCorner(z.part)?0:z.suites),0)*(ask('suite').count?ask('suite').units/ask('suite').count:1),zones.reduce((n,z)=>n+(isCorner(z.part)?0:z.suites),0))
 // A ground all on one level has nothing for a lift or an escalator to climb.
 const ground=!stands.some(s=>s.raised.length),fit=programme.lines.filter(l=>tally.has(l.kind)||l.count&&!(ground&&(l.kind==='lift'||l.kind==='escalator'))).map(l=>({kind:l.kind,wanted:l.units,placed:tally.get(l.kind)?.placed??0,modules:tally.get(l.kind)?.modules??0}))
 return{walks,interiors:{brief:b,programme,fit,rooms,gantry,main:touch?.z.part,camera} as InteriorPlan}
}
/** Stands a brief can name as the main one: the two along the touchlines. */
export const touchlines=sides.filter((_,i)=>i%2===0)
