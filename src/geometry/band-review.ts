/** Plan review of one derived suite floor against the structure and shafts the
 * generator already builds. It reads the layout only and changes nothing. */
import type {Layout} from '../engine/layout'
import {served,studyEdges,type Fit,type HospitalityStudy,type Option} from '../engine/hospitality-study'
import {suiteCapacity,suiteSlab,suiteSupport} from '../engine/suite-section'
import type {Zone as Stand} from '../engine/layout'
import {flight,type Bay} from '../engine/circulation'
import {arc,atDistance,distanceAt,flat,lerp,level,rowLimit,sample,shifted,type Edge} from '../engine/plan'
import {clearWidth,walkClearance,walkStations} from '../engine/walk-section'
import {minimumRoute} from '../interiors/standards'
import type {Project,Side} from '../model/project'
import {columnAt,columnBase,frames,girth} from './structure'

/** A wheelchair user and a walking person can pass on this width. It is also the landing the study reserves. */
export const corridor=flight.landing
export const transferCorridor=2.25
/** The lowest ceiling a suite may keep, the same floor the modelled band uses. */
export const roomClear=2.3
const shafts=new Set(['stair','lift','escalator','ramp'])
const door=.9
/** Half a 180 mm partition and 50 mm of tolerance for a post centred in it. */
const partition=.14
/** Derived floors use transfers by default. Audits can compare post lines or trial another width. */
export type SetOut={transfers?:boolean;corridor?:number}

type Zone='balcony'|'room'|'wall'|'corridor'|'link'|'landing'
/** `passage` is the wider clear way left beside a post in the corridor. */
export type Column={u:number;depth:number;tier:number;zone:Zone;room?:number;passage?:number;moved?:number}
export type Downstand={u:number;from:number;to:number;clear:number;zone:'room'|'corridor';room?:number}
export type Well={kind:Bay['kind'];from:number;to:number;near:number;far:number;zone:'room'|'corridor'|'link'}
export type Exit={kind:'stair'|'lift';at:number;from:number;to:number;front:number;depth:number;link:[number,number]|undefined;distance:number}
export type Room={index:number;from:number;to:number;width:number;door:number;column:boolean;downstand:boolean;well:boolean;blocked:boolean;stairs:number;directions:number;lift?:number}

const at=(e:Edge,u:number)=>lerp(e.d0,e.d1,u)
const height=(e:Edge,u:number)=>lerp(e.y0,e.y1,u)
// The wider clear side of a square post projected onto the corridor normal.
const passageAt=(depth:number,half:number,back:number,width:number)=>Math.max(depth-half-back,back+width-depth-half)
const overlap=(a0:number,a1:number,b0:number,b1:number)=>Math.min(a1,b1)-Math.max(a0,b0)>1e-6

/** Free stretches of a length after some intervals are taken from it. */
function free(from:number,to:number,taken:[number,number][]){
 let runs:[number,number][]=[[from,to]]
 for(const [a,b] of taken)runs=runs.flatMap(([x,y])=>b<=x||a>=y?[[x,y] as [number,number]]:[...a>x?[[x,a] as [number,number]]:[],...b<y?[[b,y] as [number,number]]:[]])
 return runs
}

type Post={u:number;depth:number;top:number;half:number;tier:number}
/** Posts of every tier above a gap that come down through a floor there. Each stands at its raker's column
 * fraction. Posts are square in world axes, so their half section is projected onto the local normal. */
function postsThrough(p:Project,l:Layout,z:Stand,level:number,floor:number,face:Edge){
 const list:Post[]=[],width=girth(p)
 if(!p.structure.columns)return list
 for(const deck of z.decks.filter(d=>d.level>level)){
  const {a,b,at:stations}=frames(l,p,deck)
  for(const u of stations){
   if(deck.cut&&rowLimit(l.plan,z.part,u)<deck.front.d0+1.5)continue
   const depth=lerp(at(a,u),at(b,u),columnAt(deck)),top=lerp(height(a,u),height(b,u),columnAt(deck))
   if(top<=floor)continue
   const n=sample(l.plan,z.part,u,face,false)
   list.push({u,depth,top,half:width*(Math.abs(n.nx)+Math.abs(n.nz))/2,tier:deck.level})
  }
 }
 return list
}

/** Keep the modelled band's centred modules when the supports can bypass the occupied floor.
 * Otherwise fit whole suites between post faces. A partial floor keeps the slots nearest the middle. */
export function suiteSlots(p:Project,l:Layout,option:Option,count?:number,setOut:SetOut={}){
 const z=l.zones.find(z=>z.part===option.side)!,host=z.decks[option.level],{face,end,balcony}=studyEdges(p,host)
 const glazing=arc(l.plan,option.side,face),length=glazing.length,w=p.suites.width
 const columns=postsThrough(p,l,z,option.level,option.floor,face)
 const posts=columns.filter(q=>overlap(q.depth-q.half,q.depth+q.half,at(face,q.u),at(end,q.u)))
  .map(q=>({s:distanceAt(glazing,q.u),half:q.half}))
 // The modelled band's own division: equal fractions of the stand, centred.
 type Slot={from:number;to:number;a:number;b:number}
 const n=suiteCapacity(length,w),span=Math.min(1,n*w/length),margin=(1-span)/2
 const centred:Slot[]=Array.from({length:n},(_,i)=>{
  const from=margin+span*i/n,to=margin+span*(i+1)/n
  return {from,to,a:distanceAt(glazing,from),b:distanceAt(glazing,to)}
 })
 // Use the actual slab, bearing, projected post section and outer limit for both plan and section fit.
 // A shallow rear strip or a refused crank keeps the post-line alternative for the whole floor.
 const width=setOut.corridor??transferCorridor
 const section={level:option.level,floor:level(face,option.floor),back:level(end,option.floor),height:option.height,balcony,protectedRear:false}
 const limit=shifted(section.back,width),moves=new Map<Post,number>()
 const canTransfer=setOut.transfers!==false&&option.landing>=width-1e-6&&columns.every(q=>{
  const {u,depth,half,top}=q
  if(!n||u+half/length<margin||u-half/length>1-margin||!overlap(depth-half,depth+half,at(face,u)-balcony,at(end,u)))return true
  const bearing=sample(l.plan,option.side,u,flat(depth,top),false)
  const crank=suiteSupport(l.plan,z.decks[q.tier],u,section,{...bearing,y:columnBase},bearing,girth(p),limit)
  if(!crank)return false
  const back=sample(l.plan,option.side,u,section.back)
  const moved=at(end,u)+(crank[1].x-back.x)*back.nx+(crank[1].z-back.z)*back.nz
  // Only an explicit transfer trial may introduce a pinch, e.g. with a heavy frame.
  if(!setOut.transfers&&passageAt(moved,half,at(end,u),width)<minimumRoute-1e-6)return false
  moves.set(q,moved)
  return true
 })
 const aligned=!canTransfer&&posts.some(q=>centred.some(x=>q.s>x.a+partition&&q.s<x.b-partition))
 let slots=centred
 if(aligned){
  // Clear bays: the frontage 0.5 m in from each end, less every post's footprint.
  const bays:[number,number][]=[],end=length-.5
  let start=.5
  for(const q of [...posts].sort((a,b)=>a.s-a.half-(b.s-b.half))){
   if(q.s-q.half>start)bays.push([start,Math.min(end,q.s-q.half)])
   start=Math.max(start,q.s+q.half)
  }
  if(end>start)bays.push([start,end])
  slots=bays.flatMap(([from,to])=>{
   const k=Math.floor((to-from+1e-6)/w),step=(to-from)/k
   return Array.from({length:k},(_,j)=>{
    const a=from+step*j,b=a+step
    return {a,b,from:atDistance(glazing,a),to:atDistance(glazing,b)}
   })
  })
 }
 // Break symmetric ties by slot index. Sub-nanometre arc noise must not decide which post moves.
 if(count!==undefined&&count<slots.length)slots=slots.map((x,i)=>({x,i,d:Math.round(Math.abs((x.a+x.b)/2-length/2)*1e9)}))
  .sort((a,b)=>a.d-b.d||a.i-b.i).slice(0,count).sort((a,b)=>a.i-b.i).map(x=>x.x)
 // Recheck the occupied span after truncation. Unused frontage cannot trigger widening.
 for(const q of moves.keys()){
  if(!canTransfer||!slots.length||q.u+q.half/length<slots[0].from||q.u-q.half/length>slots[slots.length-1].to)moves.delete(q)
 }
 return {aligned,glazing,columns,moves,corridor:moves.size?width:corridor,slots:slots.map(x=>({from:x.from,to:x.to,width:x.b-x.a}))}
}
/** The study's plan fit: suites that fit each possible floor once set out around its posts. */
export const planFit=(p:Project,l:Layout,setOut:SetOut={}):Fit=>option=>suiteSlots(p,l,option,undefined,setOut).slots.length

/** Find one uninterrupted strip along the stand clear of every post.
 * Keep the shaft landings free. The first usable gap can be narrower than a full
 * landing, but never narrower than the study's minimum route. */
function fixedPostLane(columns:Post[],end:Edge,reach:number[],limit:number){
 const taken:[number,number][]=[]
 let pinched=false
 for(const {u,depth,half} of columns){
  if(u<reach[0]||u>reach[1])continue
  const back=at(end,u),near=depth-half-back,far=depth+half-back
  if(far<=0)continue
  taken.push([near,far])
  if(near>=0&&passageAt(depth,half,back,corridor)<minimumRoute-1e-6)pinched=true
 }
 if(!pinched)return
 const run=free(0,limit,taken).find(([a,b])=>b-a>=minimumRoute-1e-6)
 if(run)return {offset:run[0],width:Math.min(corridor,run[1]-run[0])}
}

/** The widest strip along the corridor that no post enters, once transferred posts stand behind the suites.
 * Walks run down its middle. None when posts leave less than a route anywhere. */
function behindPosts(columns:Post[],moves:Map<Post,number>,end:Edge,reach:number[],width:number){
 const taken:[number,number][]=[]
 for(const q of columns){
  if(q.u<reach[0]||q.u>reach[1])continue
  const depth=(moves.get(q)??q.depth)-at(end,q.u),near=depth-q.half,far=depth+q.half
  if(far>0&&near<width)taken.push([near,far])
 }
 const run=free(0,width,taken).sort((a,b)=>b[1]-b[0]-(a[1]-a[0]))[0]
 if(run&&run[1]-run[0]>=minimumRoute-1e-6)return {offset:run[0],width:run[1]-run[0]}
}

type Floor=Pick<Option,'side'|'level'|'floor'>
export function bandReview(p:Project,l:Layout,study:HospitalityStudy,band:Floor,setOut:SetOut={}){
 const review=reviewFloor(p,l,study,band,setOut,true)
 // An extension must not trade an existing pinch for a shaft, low beam or severed approach.
 if(review?.bypass&&(review.wells.some(w=>w.zone==='corridor')||review.downstands.some(d=>d.zone==='corridor')||
   review.rooms.some(r=>r.blocked)||review.exits.some(x=>!x.link)||review.pinches)){
  return reviewFloor(p,l,study,band,setOut,false)
 }
 return review
}

function reviewFloor(p:Project,l:Layout,study:HospitalityStudy,band:Floor,setOut:SetOut,allowBypass:boolean){
 const option=study.proposals.find(x=>x.side===band.side&&x.level===band.level&&Math.abs(x.floor-band.floor)<1e-6)
 const z=l.zones.find(z=>z.part===band.side)
 if(!option||!z||!l.interiors)return
 const side:Side=option.side,host=z.decks[option.level],above=z.decks[option.level+1]
 const upper=l.walks[above.key],{face,end,balcony}=studyEdges(p,host)
 const floor=option.floor,ceiling=floor+option.height,width=girth(p)
 const set=suiteSlots(p,l,option,option.count,setOut),slots=set.slots,n=slots.length
 const {glazing}=set
 if(!n)return
 const walls=[...new Set(slots.flatMap(x=>[x.from,x.to]))]
 const roomAt=(u:number)=>slots.findIndex(x=>u>=x.from&&u<=x.to)

 // Every stair and lift that could stop here, from the same test the section study uses.
 const link=study.links.find(x=>x.side===side&&x.level===option.level)
 if(!link)return
 const stations=walkStations(l.plan,side,glazing)
 const {stairs,lifts}=served(l,z,option,end,stations,link.stops.slice(1,-1),l.interiors.brief.codes.egress)
 const bays=[...stairs.map(x=>x.bay),...lifts]
 const first=slots[0].from,last=slots[n-1].to
 const transferred=[...set.moves.keys()].map(q=>q.u)
 const reach=[Math.min(first,...transferred,...bays.map(x=>x.from)),Math.max(last,...transferred,...bays.map(x=>x.to))]
 const limit=Math.min(option.landing,...bays.map(b=>at(upper.outer,b.at)-b.depth-at(end,b.at)))-flight.landing
 let bypass=allowBypass&&!set.moves.size?fixedPostLane(set.columns,end,reach,limit):undefined
 if(bypass){
  const inner=shifted(end,bypass.offset),outer=shifted(inner,bypass.width)
  // Surveyed depths may compress between the rear seats and the measured rim.
  // Check the actual lane and square post faces as well as nominal offsets.
  const intrudes=set.columns.some(({u,depth,half})=>{
   if(u<reach[0]||u>reach[1])return false
   const post=flat(depth,floor)
   return clearWidth(l.plan,side,[u],post,inner)<half-1e-6&&clearWidth(l.plan,side,[u],outer,post)<half-1e-6
  })
  if(intrudes||clearWidth(l.plan,side,stations,inner,outer)<bypass.width-1e-6||
     clearWidth(l.plan,side,stations,outer,upper.outer)<upper.bands.outer+flight.landing-1e-6)bypass=undefined
 }
 const corridorWidth=bypass?bypass.offset+bypass.width:set.corridor
 // Walks follow the strip clear of posts: the bypass, or the strip behind transferred posts.
 const lane=bypass??(set.moves.size?behindPosts(set.columns,set.moves,end,reach,corridorWidth):undefined)
 const aisle=shifted(end,lane?lane.offset+lane.width/2:corridorWidth/2),route=arc(l.plan,side,aisle)
 const along=(u:number)=>distanceAt(route,u)
 const exit=(kind:Exit['kind'],bay:Bay):Exit=>{
  const front=at(upper.outer,bay.at)-bay.depth,back=at(end,bay.at)+corridorWidth
  return {kind,at:bay.at,from:bay.from,to:bay.to,front,depth:bay.depth,link:undefined,distance:Math.max(0,front-flight.landing-back)}
 }
 const exits=[...stairs.map(s=>exit('stair',s.bay)),...lifts.map(b=>exit('lift',b))]

 // Classify a point by depth: balcony, room, corridor, the link out to an exit or its landing.
 const zoneOf=(u:number,depth:number,half:number):Zone|undefined=>{
  const f=at(face,u),e=at(end,u)
  if(depth+half<=f-balcony||depth-half>=e+corridorWidth){
   for(const x of exits){
    if(u<x.from||u>x.to)continue
    if(overlap(depth-half,depth+half,x.front-flight.landing,x.front))return 'landing'
    if(overlap(depth-half,depth+half,e+corridorWidth,x.front-flight.landing))return 'link'
   }
   return
  }
  // Rooms and their balcony fill only the central frontage. The corridor runs on to every exit.
  const inside=u+half/glazing.length>=first&&u-half/glazing.length<=last
  if(depth-half>=e)return u>=reach[0]&&u<=reach[1]?'corridor':undefined
  if(!inside)return
  if(depth+half<=f)return 'balcony'
  // A post centred in a partition only thickens it, and one between suites is a party wall. Off centre it stands in a room.
  const s=distanceAt(glazing,u)
  if(walls.some(w=>Math.abs(distanceAt(glazing,w)-s)<=partition))return 'wall'
  const i=roomAt(u)
  if(i>=0)return 'room'
  return slots.some((x,j)=>j&&u>slots[j-1].to&&u<x.from&&distanceAt(glazing,x.from)-distanceAt(glazing,slots[j-1].to)<=2*half+partition)?'wall':undefined
 }

 // Posts carrying the tiers above come down from the raker to the ground.
 const columns:Column[]=[],downstands:Downstand[]=[]
 // The least height under the next tier's rakers anywhere over the rooms.
 let headroom=Infinity
 const lower=l.walks[host.key]
 let transfers=0,arms=Infinity
 for(const q of set.columns){
  const {u,depth,half,tier}=q,e=at(end,u)
  const moved=set.moves.has(q),post=set.moves.get(q)??depth,zone=zoneOf(u,post,half)
  if(!zone)continue
  if(moved){
   // The lower arm hangs a post's depth below the slab, over the concourse of the tier beneath.
   const f=at(face,u)-balcony,c=at(lower.inner,u),o=at(lower.outer,u)
   if(overlap(f,post,Math.min(c,o),Math.max(c,o)))arms=Math.min(arms,floor-suiteSlab-width-(lower.floor+Math.max(lower.soffit.inner,lower.soffit.outer)))
   transfers++
  }
  // Any post reaching into the corridor, from a room or standing in it, leaves the wider side to walk past.
  const passage=overlap(post-half,post+half,e,e+corridorWidth)?passageAt(post,half,e,corridorWidth):undefined
  const room=zone==='room'||zone==='wall'?roomAt(u):-1
  columns.push({u,depth:post,tier,zone,room:room<0?undefined:room,passage,...moved?{moved:depth}:{}})
 }
 for(const deck of z.decks.filter(d=>d.level>option.level)){
  if(deck!==above)continue
  const {a,b,at:stations}=frames(l,p,deck)
  // The raker under the next tier, and its short return behind the back row, hang below their slab.
  const run=Math.max(.1,b.d0-a.d0),k=Math.hypot(run,b.y0-a.y0)/run
  const under=(u:number,x:number)=>x<at(a,u)||x>(deck.cut?at(b,u):at(b,u)+deck.config.rear)?Infinity:
   x<=at(b,u)?lerp(height(a,u),height(b,u),(x-at(a,u))/Math.max(.1,at(b,u)-at(a,u)))-width*.77*k:height(b,u)-width*.745
  for(const u of stations){
   if(deck.cut&&rowLimit(l.plan,side,u)<deck.front.d0+1.5)continue
   for(const [zone,from,to,limit] of [['room',at(face,u),at(end,u),roomClear],['corridor',at(end,u),at(end,u)+corridorWidth,walkClearance]] as const){
    let low=Infinity,first=Infinity,last=-Infinity
    for(let i=0;i<=24;i++){
     const x=from+(to-from)*i/24,clear=under(u,x)-floor
     if(zone==='room')headroom=Math.min(headroom,clear)
     if(clear<(zone==='room'?option.height:limit)-1e-6){low=Math.min(low,clear);first=Math.min(first,x);last=Math.max(last,x)}
    }
    if(low<Infinity)downstands.push({u,from:first,to:last,clear:low,zone,room:zone==='room'?roomAt(u):undefined})
   }
  }
 }

 // Other shafts in the storey: a lift or stair through the rooms, or an escalator or ramp that cannot stop.
 const wells:Well[]=[]
 for(const bay of upper.bays){
  if(!shafts.has(bay.kind))continue
  if(exits.some(x=>x.at===bay.at))continue
  const u=bay.at,near=bay.band==='outer'?at(upper.outer,u)-bay.depth:at(upper.inner,u),far=near+bay.depth
  const f=at(face,u)-balcony,e=at(end,u)
  const zone=overlap(near,far,f,e)?'room':overlap(near,far,e,e+corridorWidth)?'corridor':
   exits.some(x=>overlap(bay.from,bay.to,x.from,x.to)&&overlap(near,far,e+corridorWidth,x.front))?'link':undefined
  if(zone)wells.push({kind:bay.kind,from:bay.from,to:bay.to,near,far,zone})
 }

 // A link from the corridor to an exit needs one clear lane of the standard corridor width across its bay, however
 // wide the corridor is made to pass transferred posts.
 for(const x of exits){
  const s0=along(x.from),s1=along(x.to)
  const taken=[...columns.filter(c=>c.zone==='link'||c.zone==='landing').filter(c=>c.u>=x.from&&c.u<=x.to).map(c=>[along(c.u)-width*Math.SQRT1_2,along(c.u)+width*Math.SQRT1_2] as [number,number]),
   ...wells.filter(w=>w.zone==='link'&&overlap(w.from,w.to,x.from,x.to)).map(w=>[along(w.from),along(w.to)] as [number,number])]
  const lane=free(s0,s1,taken).find(([a,b])=>b-a>=corridor-1e-6)
  x.link=lane&&[atDistance(route,lane[0]),atDistance(route,lane[1])]
 }
 const usable=exits.filter(x=>x.link)

 // Walks end at the centre of the clear link, which may be only part of an exit bay.
 const destination=(x:Exit)=>x.link?(along(x.link[0])+along(x.link[1]))/2:along(x.at)
 const pinched=columns.filter(c=>c.passage!==undefined&&c.passage<minimumRoute-1e-6).map(c=>along(c.u))
 const rooms:Room[]=slots.map(({from,to,width:wide},i)=>{
  // The door is in the back wall. A post or well in the corridor in front of it closes it, so the door moves
  // along the wall to the nearest clear place.
  const approach=lane?minimumRoute:door
  const shut=(s:number)=>columns.some(c=>c.zone==='corridor'&&Math.abs(along(c.u)-s)<approach/2+width*Math.SQRT1_2)||
   wells.some(w=>w.zone==='corridor'&&along(w.from)<s+door/2&&along(w.to)>s-door/2)
  const centre=along((from+to)/2),slack=Math.max(0,(along(to)-along(from)-approach)/2-.1)
  const offset=Array.from({length:Math.floor(slack/.05)+1},(_,k)=>k*.05).flatMap(d=>d?[d,-d]:[0]).find(d=>!shut(centre+d))
  const blocked=offset===undefined,s=centre+(offset??0),mid=offset?atDistance(route,s):(from+to)/2
  // A post that leaves less than a route's width shuts the corridor between the door and that exit.
  // Every walk also crosses the whole corridor: out of the door to the walking line, past any posts, and on to the link.
  const reach=(x:Exit)=>{
   const target=destination(x)
   return pinched.some(q=>(q-s)*(q-target)<0)?Infinity:Math.abs(target-s)+corridorWidth+x.distance
  }
  const stairsHere=usable.filter(x=>x.kind==='stair'&&reach(x)<Infinity)
  const lift=usable.filter(x=>x.kind==='lift').map(reach).filter(isFinite)
  return {index:i,from,to,width:wide,door:mid,blocked,
   column:columns.some(c=>c.zone==='room'&&c.room===i),
   downstand:downstands.some(d=>d.zone==='room'&&d.room===i&&d.clear<roomClear-1e-6),
   well:wells.some(w=>w.zone==='room'&&overlap(w.from,w.to,from,to)),
   stairs:stairsHere.length?Math.min(...stairsHere.map(reach)):Infinity,
   directions:+stairsHere.some(x=>destination(x)<=s)+ +stairsHere.some(x=>destination(x)>=s),
   lift:lift.length?Math.min(...lift):undefined}
 })
 // A clear suite has no post or well, an open door and a way to at least one stair.
 const clear=rooms.filter(r=>!r.column&&!r.downstand&&!r.well&&!r.blocked&&r.directions>0)
 const oneWay=rooms.filter(r=>r.directions===1)
 return {side,level:option.level,floor,ceiling,count:n,aligned:set.aligned,corridor:corridorWidth,bypass,lane,
  transfers:transfers?{posts:transfers,arms:isFinite(arms)?arms:undefined}:undefined,
  face,end,aisle,balcony,walls,rooms,clear:clear.length,
  post:width,columns,downstands,wells,exits,headroom:isFinite(headroom)?headroom:undefined,
  pinches:columns.filter(c=>c.passage!==undefined&&c.passage<minimumRoute-1e-6).length,
  escape:{stairs:usable.filter(x=>x.kind==='stair').length,oneWay:oneWay.length,cut:rooms.filter(r=>!r.directions).length,
   longest:Math.max(0,...rooms.map(r=>r.stairs).filter(isFinite)),longestOneWay:Math.max(0,...oneWay.map(r=>r.stairs))},
  stepFree:{lifts:usable.filter(x=>x.kind==='lift').length,reached:rooms.filter(r=>r.lift!==undefined).length,
   longest:rooms.some(r=>r.lift!==undefined)?Math.max(...rooms.flatMap(r=>r.lift??[])):undefined}}
}
export type BandReview=NonNullable<ReturnType<typeof bandReview>>
