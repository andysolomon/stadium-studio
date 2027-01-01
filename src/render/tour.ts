import {CatmullRomCurve3,Vector3} from 'three'
import {enclosed,findDeck,getSeat,middleSeat,zoneFor,type Deck,type Layout,type SeatAddress,type Zone} from '../engine/layout'
import {entryWalk} from '../engine/access'
import {suiteFront} from '../engine/suite-section'
import {flat,sample,shifted} from '../engine/plan'
import {boardPlaces,clamp,isCorner,isHung,isSide,labels,scopedName,segments,sides,tierKey,type Project,type Segment,type Side,type Target} from '../model/project'
import {flightFloor,type Walkout} from '../geometry/walkout'
import {hungSigns} from '../geometry/concourse'
import {seatSection} from '../geometry/naming'
import {radial} from '../geometry/surface'
import {framed,gateView,route,seatPose,tunnelView,vec} from './cameras'
import type {Kind} from '../interiors/modules'

/** The visit has the stops gate, concourse, tunnel, end, suite, farthest, field and house. The other tours name theirs after the room. */
export type StopId=string
export type Shot={position:Vector3;target:Vector3}
/** A number is a length in meters, shown in the reader's units. */
export type Fact=[label:string,value:string|number]
export type Stop={
 id:StopId;title:string;place:string;line:string;facts:Fact[]
 /** The part that "Edit" opens in Design. */
 target:Target;edit:string
 /** The camera moves through these while the stop plays. `hold` is the share of the move that makes the best still. */
 shots:Shot[];fov:number;hold:number
 /** The same stop on a tall, narrow screen, where looking straight at a wide front shows only the middle of it. */
 narrow?:Shot[]
 /** Riser and landing profile for a stepped players’ passage. */
 descent?:Pick<Walkout,'flights'|'going'|'rise'>&{origin:Vector3;axis:Vector3}
 light:Project['lighting']['preset']
 /** A spectator would block this view. */
 seated?:boolean
 /** Optional addresses let a self-guided visit use the same destinations without parsing labels. */
 entry?:Side
 /** Eye above the pavement at a walkable entrance. An aerial arrival has no street level. */
 streetEye?:number
 seat?:SeatAddress
 room?:{deck:Target;bay:number}
 /** Shown with the stands full, unless the visitor turns that off. */
 full?:boolean;fullTitle?:string
 /** Starts where the previous stop ended, so the camera can walk on without a cut. */
 joins?:boolean
}
export const stopSeconds=10
const ring:Side[]=['south','east','north','west']
const opposite:Record<Side,Side>={north:'south',south:'north',east:'west',west:'east'}
const count=(n:number,one:string,many=one+'s')=>n+' '+(n===1?one:many)
const partName=(p:Project,part:Segment)=>isCorner(part)?labels[part]+' corner':scopedName(p,part)
export const deckName=(p:Project,d:Deck)=>partName(p,d.part)+', '+scopedName(p,d.key).toLowerCase()

/** The seat with the longest view to the center of the field. Equal corners go to the first in `order`. */
export function farthestSeat(p:Project,l:Layout,order:readonly Segment[]=segments){
 let best:{key:SeatAddress;distance:number}|undefined
 for(const part of order)for(const d of zoneFor(l,part).decks){
 // Distance grows with every row, so only the last seats of each section can win.
 // Keep two rows because an opening can interrupt the last one.
 const left=d.bySection.map(()=>2)
 for(const r of [...d.rows].reverse()){
 const open=new Set(r.spans.filter(s=>s.count&&left[s.section]>0).map(s=>s.section))
 for(const s of r.spans){
 if(!open.has(s.section))continue
 for(let i=s.first;i<s.first+s.count;i++){
 const key={part,level:d.level,row:r.index,index:i},seat=getSeat(p,l,key)!
 const distance=Math.hypot(seat.pos.x,seat.pos.y+d.config.eye,seat.pos.z)
 if(distance>(best?.distance??0)+.02)best={key,distance}
 }
 }
 for(const k of open)left[k]--
 if(left.every((n,k)=>n<=0||!d.bySection[k]))break
 }
 }
 return best
}
/** Look a little to each side of the seat's own view. */
function seatStop(p:Project,l:Layout,key:SeatAddress):Pick<Stop,'shots'|'fov'|'hold'|'facts'|'seated'|'target'|'place'|'seat'>&{address:string;d:Deck}{
 const d=findDeck(l,tierKey(key.part,key.level))!,seat=getSeat(p,l,key)!,{position,target,fov}=seatPose(p,l,key)!
 const gaze=target.clone().sub(position),aside=new Vector3(-gaze.z,0,gaze.x).normalize().multiplyScalar(gaze.length()*.13)
 const clearance=d.rows[key.row].clearance
 return{
 d,target:d.key,place:deckName(p,d),fov,hold:.5,seated:true,seat:key,
 address:`Section ${seatSection(p,l,key,seat.section)}, row ${key.row+1}, seat ${key.index+1}.`,
 shots:[-1,0,1].map(k=>({position:position.clone(),target:target.clone().addScaledVector(aside,k)})),
 facts:[['To field center',position.length()],['Sightline clearance',isFinite(clearance)?Math.round(clearance)+' mm':'First row']],
 }
}
/** Plan a visit from the current design. Stops the design cannot offer are left out. */
export function planTour(p:Project,l:Layout):Stop[]{
 const stops:Stop[]=[]
 const has=(s:Side)=>zoneFor(l,s).decks.some(d=>d.count)
 const shown=(t:Target)=>!p.hidden.includes(t)
 const open=ring.filter(has)
 if(!open.length)return stops
 const soccer=p.sport.kind==='Soccer',outdoor=['Soccer','American football','Athletics','Custom'].includes(p.sport.kind)
 const gates=open.filter(s=>shown(s)&&entryWalk(l,zoneFor(l,s)))
 const start=gates.find(s=>p.stands[s].facade)??gates[0]??open.find(shown)??open[0],zone=zoneFor(l,start)

 const gate=gateView(p,l,zone),{look}=gate
 // A surveyed or drawn venue has its own outer wall, with or without a facade, and may stand on a street above the field.
 const built=p.stands[start].facade,walled=built||!!l.plan.venue,streetEye=1.71
 const outside={id:'gate' as const,entry:start,place:scopedName(p,start)+', outside',facts:[['Height',l.height],['Seats',l.total.toLocaleString('en-US')]] as Fact[],light:'Daylight' as const}
 if(walled)stops.push({
 ...outside,streetEye,title:'Gates',line:'You arrive on foot, with the whole stand above you.',target:built?'facade':start,edit:built?'Edit facade':'Edit stand',
 shots:[{position:vec(radial(gate.at,-gate.side,gate.setback*1.2,streetEye)),target:look},{position:vec(radial(gate.at,-gate.side*.6,gate.setback*.74,streetEye)),target:look}],
 fov:68,hold:.4,
 })
 else{
 // Nothing to walk through here, so rise over the back of the stand instead.
 const top=zone.decks.reduce((y,d)=>Math.max(y,d.back.y0),gate.height)
 const from=vec(radial(gate.at,-gate.side,gate.setback*1.1,0)).setY(Math.max(3,top*.8)),to=vec(radial(gate.at,-gate.side*.5,gate.setback*.8,0)).setY(top+9)
 stops.push({
 ...outside,title:'Arrival',line:'The back of the stand, then the field behind it.',target:start,edit:'Edit stand',
 shots:[{position:from,target:look},{position:to,target:new Vector3(to.x*.1,0,to.z*.1)}],fov:62,hold:.85,
 })
 }
 // Preserve the visit policy. A survey and an open roof do not measure clearance.
 const approach=l.plan.survey&&p.roof.kind==='None'?undefined:visitApproach(p,l,open)
 if(approach&&shown('concourse'))stops.push(approach.concourse)
 if(approach?.tunnel)stops.push({...approach.tunnel,joins:shown('concourse')})

 // Sit opposite the scoreboard when there is a choice.
 const board=boardPlaces(p.equipment).find(isSide)
 const end=([board&&!isHung(p.equipment.board)?opposite[board]:'west','west','east',opposite[start],start] as Side[]).find(s=>s!==start&&has(s))??start
 const endDeck=zoneFor(l,end).decks.find(d=>d.count)!
 const endSeat=middleSeat(endDeck,Math.floor(endDeck.rows.length*.6))!
 const {address,d,...seated}=seatStop(p,l,endSeat)
 const across=end==='north'||end==='south'
 stops.push({...seated,id:'end',title:across?'Center seat':soccer?'Behind the goal':p.sport.kind==='American football'?'Behind the end zone':'End seat',line:address,edit:'Edit tier',light:'Daylight'})

 const club=[opposite[start],...open].map(s=>zoneFor(l,s)).find(z=>z.suites>0)
 if(club&&shown('suites')){
 const deck=club.decks[p.suites.location]
 // Stand on the slab just inside the guard, including on shallow balconies.
 const depth=p.suites.balcony
 const rail=shifted(suiteFront(deck),depth>.05?Math.min(.35,depth/2)-depth:.62,1.7)
 // Use a hospitality bay, clear of the broadcast platform and its cameras.
 const rooms=l.interiors?.rooms[club.part]??[]
 const bay=rooms.filter(r=>r.kind==='suite').sort((a,b)=>Math.abs(a.from+a.to-1)-Math.abs(b.from+b.to-1))[0]
 const camera=rooms.find(r=>r.kind==='camera')
 const [from,to]=bay?[bay.from,bay.to]:!camera?[0,1]:camera.from>1-camera.to?[0,camera.from]:[camera.to,1]
 const inset=Math.min(.03,(to-from)*.4)
 const center=clamp(.5,from+inset*1.2,to-inset*1.2)
 const at=(offset:number)=>vec(sample(l.plan,club.part,center+offset*inset,rail))
 const eye=at(0),focus=new Vector3(-eye.x*.4,eye.y*.78,-eye.z*.4)
 stops.push({
 id:'suite',title:'Suite',place:scopedName(p,club.part)+', hospitality level',line:depth>.05?'The view over the front rail.':'The view through the suite glazing.',
 facts:[['Suites',String(l.suites)],['Eye above field',eye.y]],target:'suites',edit:'Edit hospitality',
 shots:[at(-1),eye,at(1)].map(position=>({position,target:focus})),fov:72,hold:.5,light:'Golden hour',
 })
 }
 const far=farthestSeat(p,l,['nw','west','sw','north','ne','east','se','south'])
 if(far){
 const {address,d,...view}=seatStop(p,l,far.key)
 stops.push({...view,id:'farthest',title:'Farthest seat',line:address+' No seat is farther from the center of the field.',edit:isCorner(d.part)?'Edit corner':'Edit tier',light:'Sunset'})
 }
 stops.push(field(p,l,open,soccer,outdoor))

 const closed=enclosed(p)&&!(p.roof.kind==='Retractable'&&p.roof.opening>.3)&&open.some(s=>p.stands[s].roof)
 const orbit=[-.22,0,.22].map(a=>{
 const pose=framed(l,p,1.6,{fov:36,fill:closed?1:1.24,axis:new Vector3(Math.cos(Math.PI/4+a)*1.41,closed?.62:.82,Math.sin(Math.PI/4+a)*1.41)})
 return{position:pose.position,target:pose.target}
 })
 stops.push({
 id:'house',title:'From above',fullTitle:closed?undefined:'Full house',place:'Above the south-west corner',line:closed?'One last look at the building.':'One last look at the whole bowl.',
 facts:[['Seats',l.total.toLocaleString('en-US')],['Roof cover',Math.round(l.roofCoverage*100)+'%']],target:'root',edit:'Back to Design',
 shots:orbit,fov:36,hold:.5,light:'Night',full:true,
 })
 return stops
}
/** Generate the actual approach independently of the public visit policy for path checks. */
export function visitApproach(p:Project,l:Layout,open=ring.filter(s=>zoneFor(l,s).decks.some(d=>d.count))){
 if(!open.length)return
 const zone=zoneFor(l,open.find(s=>p.stands[s].facade)??open[0])
 // Where suites stand between this stand's concourse and the bowl, walk the concourse of a stand that has the bowl in view.
 const lowest=(z:Zone)=>z.decks.map(d=>l.walks[d.key]).find(Boolean)
 const walked=lowest(zone)?.suited?open.map(s=>zoneFor(l,s)).find(z=>lowest(z)?.open&&!lowest(z)!.suited)??zone:zone
 return inside(p,l,walked)
}
/** Walk the lower concourse to a seating entrance, then through it until the field opens up. */
function inside(p:Project,l:Layout,zone:Zone):{concourse:Stop;tunnel?:Stop}|undefined{
 const deck=zone.decks.find(d=>d.count&&l.walks[d.key]?.accessible)
 if(!deck)return
 const walk=l.walks[deck.key]
 const at=(t:number)=>route(l,zone.part,walk,t,1.66)
 const portal=tunnelView(l,deck,.45,walk.aisle/2)
 const to=portal?.at??.5,reach=Math.min(.34,26/walk.length)
 const far=to-reach>.04?to-reach:Math.min(.96,to+reach),way=Math.sign(to-far)||1
 // Start a few paces past a hung sign, not under one, or the first thing in view is the back of a board.
 const near=hungSigns(walk.length).find(t=>(t-far)*way*walk.length>-1&&(t-far)*way*walk.length<8)
 const past=near===undefined?far:near+way*3/walk.length
 const from=(to-past)*way*walk.length>8?past:far
 const bays=(...kinds:Kind[])=>walk.bays.filter(b=>kinds.includes(b.kind)).length
 const program=[[bays('shop','merch'),'shop'],[bays('stand'),'food stand'],[bays('bar'),'bar'],[bays('womenWC','menWC','accessibleWC'),'restroom']] as const
 const offer=program.filter(([n])=>n).map(([n,name])=>count(n,name)).join(', ')
 // Look a little below the horizon: there is more to see on the walls and at the counters than on the ceiling.
 const along=at(from+(to-from)*.96).add(at(to).sub(at(from)).normalize().multiplyScalar(14)).setY(walk.floor+.7)
 // From a concourse that looks into the bowl, the walk is along the rail with the field in view.
 if(walk.open&&!walk.suited)along.copy(route(l,zone.part,walk,Math.min(.98,to+14/walk.length),-4,-12))
 const halfway=at(from+(to-from)*.62)
 // Turn at the opening between the rooms before crossing the gallery.
 // Extra points on a deep floor keep the curve out of the room corners.
 const shots=[{position:at(from),target:along}]
 if(portal){
  shots.push({position:halfway,target:along})
  const end=portal.shots[0]
  if(walk.gallery){
   const turn=at(to),n=Math.ceil(turn.distanceTo(end.position)/9)
   for(let i=0;i<n;i++)shots.push({position:turn.clone().lerp(end.position,i/n),target:end.target})
  }
  shots.push(end)
 }else shots.push({position:at(to),target:along})
 const concourse:Stop={
 id:'concourse',title:'Concourse',place:deckName(p,deck),line:walk.open&&!walk.suited?'The field in view all the way round to your section.':offer?'Shops and food on the way round to your section.':'The walk round to your section.',
 facts:[['Width',walk.width],...(offer?[['On this side',offer] as Fact]:[])],target:'concourse',edit:'Edit concourses',
 shots,
 fov:74,hold:.12,light:'Daylight',
 }
 if(!portal)return{concourse}
 return{concourse,tunnel:{
 id:'tunnel',title:'Tunnel',place:deckName(p,deck),line:'The first sight of the field, framed by the seats on either side.',
 facts:[['Floor above field',walk.floor],['Tunnels in this tier',String(walk.portals.length)]],target:deck.key,edit:'Edit tier',
 shots:portal.shots,fov:74,hold:.62,light:'Daylight',
 }}
}
function field(p:Project,l:Layout,open:Side[],soccer:boolean,outdoor:boolean):Stop{
 const {plan,event}=l,{length,width}=p.sport
 // Event floors hold a court, a stage or temporary seats, so stand at the edge of them.
 const position=event.active?new Vector3(plan.b*.5,1.7,plan.a*.76):new Vector3(-width*.06,1.7,length*.133)
 const main=open.reduce((a,s)=>l.bySide[s]>l.bySide[a]?s:a)
 const front=sample(plan,main,.5,flat(6,0)),height=clamp(l.maxSeatY*.24,2,9)
 const focus=open.length===sides.length?(event.active?new Vector3(-plan.b*.3,height,-plan.a*.6):new Vector3(width*.15,height,-length*.38)):new Vector3(front.x,height,front.z)
 if(position.distanceTo(focus)<plan.b*.5)position.multiplyScalar(-1).setY(1.7)
 const gaze=focus.clone().sub(position),aside=new Vector3(-gaze.z,0,gaze.x).multiplyScalar(.2)
 return{
 id:'field',title:soccer?'On the pitch':outdoor?'On the field':'On the floor',place:labels.pitch,line:'The stands at eye level, from the middle of it all.',
 facts:[['Length',length],['Width',width]],target:'pitch',edit:'Edit surface',
 shots:[-1,0,1].map(k=>({position:position.clone(),target:focus.clone().addScaledVector(aside,k)})),fov:72,hold:.5,light:'Night',full:true,
 }
}
export const tourEase=(t:number)=>t*.4+t*t*(3-2*t)*.6
/** Camera for a share of the stop's move, from 0 to 1. Narrow screens widen the view to keep the sides in. */
export function tourPose(stop:Stop,share:number,aspect:number){
 const t=clamp(share,0,1),eased=tourEase(t)
 const on=(points:Vector3[])=>points.every(v=>v.distanceTo(points[0])<.001)?points[0].clone():new CatmullRomCurve3(points).getPoint(eased)
 const half=Math.PI/360,across=Math.tan(50*half)
 const fov=clamp(Math.atan(across/aspect)/half,stop.fov,Math.max(stop.fov,84))
 const shots=aspect<.8&&stop.narrow||stop.shots
 const position=on(shots.map(s=>s.position))
 if(stop.descent){
 // The horizontal move stays smooth. Follow the flights and level landings
 // at the tread centres instead of interpolating through the stair void.
 const {origin,axis,flights,rise,going}=stop.descent
 const station=position.clone().sub(origin).dot(axis)
 position.y=origin.y+flightFloor(flights,rise,going,station+going/2)
 }
 return{position,target:on(shots.map(s=>s.target)),fov,orthographic:false,zoom:1}
}
