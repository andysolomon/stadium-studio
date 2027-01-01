/** The places on a self-guided visit. Addresses and camera marks are derived from
 * this layout only. No visitor settings are part of a saved Project. */
import {Box3,DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {balconyGuard,balconyRows} from '../engine/balcony'
import {findDeck,getSeat,middleSeat,type Layout,type SeatAddress} from '../engine/layout'
import {arc,sample,shifted,wallTop,type Sample} from '../engine/plan'
import {suiteSection,type SuiteSection} from '../engine/suite-section'
import {bayFrame,Frame} from '../geometry/interiors'
import {seatSection} from '../geometry/naming'
import {Sweep} from '../geometry/surface'
import {clamp,isCorner,isFieldSport,scopedName,tierKey,type Project,type Segment} from '../model/project'
import {visible} from './appearance'
import {framed,vec,type Pose} from './cameras'
import type {Item} from './model'
import {tourPose,type Stop} from './tour'
import type {TourPlan} from './tours'
import {meets,Surroundings,walk} from './walker'

export type Place='overview'|'gate'|'field'|'tunnel'|'club'|'balcony'|'seat'
export type RoomVisit=ReturnType<typeof roomView<Stop>>
export type Balcony={
 part:Segment;from:number;to:number;title:string
 rows:Sample[][];room:ReturnType<typeof suiteView>
}
export type Viewpoint={place:'seat';seat:SeatAddress}|{place:'balcony';suite:number;row:number;chair:number}
export type Visit={
 plan:ReturnType<typeof planVisit>;revision:number
 place:Place;mode:'view'|'picking'|'flight'|'walking'|'door'|'inside'|'suite'|'seated'|'standing'
 room:number;suite:number;row:number;chair:number;seat?:SeatAddress
 beforeWalk?:'view'|'door'|'inside';fromCutaway?:boolean
 /** Each change of destination has its own number. Repeated choices reframe the view. */
 take:number;corner:boolean;blocked?:boolean;dimmed:string[];light:Project['lighting']['preset']
 crowd:boolean;sound:boolean;map:boolean;lettering:boolean;pin?:Viewpoint;comparing?:boolean
 panel?:'tours'|'atmosphere'
}

/** Sample the actual boundary. A surveyed or curved frontage need not be rectangular. */
export function roomView<S extends Pick<Stop,'title'|'room'>>(l:Layout,stop:S){
 const {deck,bay:index}=stop.room!,d=findDeck(l,deck)!,walk=l.walks[deck],bay=walk.bays[index]
 const f=bayFrame(new Sweep(l.plan,d.part),walk,bay)
 const front=vec(f.point(0,0,0)),inward=vec(f.point(0,bay.depth,0)).sub(front).normalize()
 const along=vec(f.point(bay.width/2,0,0)).sub(vec(f.point(-bay.width/2,0,0))).normalize()
 const bounds=new Box3(),corners=[]
 for(let i=0;i<=12;i++)for(const v of [0,bay.depth])for(const y of [-.28,bay.head]){
  const pt=vec(f.point((i/12-.5)*bay.width,v,y))
  corners.push(pt);bounds.expandByPoint(pt)
 }
 return {title:stop.title,stop,deck,bay:index,part:d.part,level:d.level,kind:bay.kind,
  center:bounds.getCenter(new Vector3()),front,inward,along,corners,floor:walk.floor,height:bay.head}
}
/** The two partitions follow the front and rear survey stations, so each
 * end of the cut needs its own plane. The balcony belongs to the same bay. */
function suiteView(l:Layout,part:Segment,from:number,to:number,section:SuiteSection,frame:Frame,depth:number){
 const {floor,back,height,balcony}=section,nose=shifted(floor,-balcony)
 const at=(t:number,edge:typeof floor)=>vec(sample(l.plan,part,t,edge))
 const mid=(from+to)/2,front=at(mid,floor),rear=at(mid,back)
 const a=at(from,floor),b=at(to,floor)
 const inward=rear.clone().sub(front).normalize(),along=b.clone().sub(a).normalize()
 const ends=[from,to].map(t=>{
  const point=at(t,floor),away=at(t,back).sub(point)
  const normal=new Vector3(away.z,0,-away.x).normalize()
  if(normal.dot(front.clone().sub(point))<0)normal.negate()
  return {point,normal,away}
 })
 const corners:Vector3[]=[]
 for(const t of [from,mid,to])for(const edge of [nose,back])for(const y of [-.36,height]){
  const v=at(t,edge);v.y+=y;corners.push(v)
 }
 const center=new Box3().setFromPoints(corners).getCenter(new Vector3())
 // Allow a step past the 1.31 m counter and room for the visitor's body.
 // Stay in the middle aisle even in unusually deep or shallow suites.
 const step=clamp(2.2/front.distanceTo(rear),.45,.55)
 const inside=front.clone().lerp(rear,step).addScaledVector(along,Math.min(1.45,b.distanceTo(a)*.195))
 inside.y+=Math.min(1.63,height-.52)
 // The jamb, sofas and window ledge use the same tangent frame as the
 // furniture builder, including where a survey skews the rear partition.
 const f=frame.rigid(0,0),w=f.width
 const door={position:vec(f.point(-w*.2,depth-.5,1.63)),target:vec(f.point(w*.18,.5,.92))}
 const lamps=w>=3.6?[-1,1].map(side=>vec(f.point(side*(w*.305-.151),1,1.02))):[]
 return {ends,corners,center,front,inward,along,inside,door,lamps,height,floor:front.y}
}
export function balconies(p:Project,l:Layout){
 const out:Balcony[]=[]
 if(!p.suites.detail||!p.suites.seats)return out
 for(const z of l.zones){
  const {part}=z,section=suiteSection(p,z)
  if(!section?.balcony||!z.suites||isCorner(part)||!visible({part,target:'suites',layer:'suites',finish:'stone',name:''},p,'Realistic',[]))continue
  const sweep=new Sweep(l.plan,part),path=arc(l.plan,part,section.floor)
  let n=0
  for(const bay of l.interiors?.rooms[part]??[]){
   if(bay.kind!=='suite')continue
   n++
   const rows=balconyRows(l.plan,part,section.floor,bay,section.balcony,p.suites.seats)
   if(!rows.length)continue
   const {from,to}=bay,frame=new Frame(sweep,section.floor,from,to,bay.width,1,0,!!l.plan.ellipse,path)
   out.push({part,from,to,rows,room:suiteView(l,part,from,to,section,frame,z.suiteFit?.depth??p.suites.depth),title:scopedName(p,part)+' · Suite '+n})
  }
 }
 return out
}

export function planVisit(p:Project,l:Layout,tours:TourPlan[],selected?:SeatAddress){
 const stops=tours[0].stops,stop=(id:string)=>stops.find(s=>s.id===id)
 const gate=stop('gate'),field=stop('field'),portal=stop('tunnel')
 const shown=(a:SeatAddress)=>visible({part:a.part,level:a.level,layer:'seats',target:tierKey(a.part,a.level),finish:'plastic',name:''},p,'Realistic',[])
 const seat=[selected,stop('end')?.seat,...l.decks.filter(d=>d.count).map(d=>middleSeat(d))].find((s):s is SeatAddress=>!!s&&shown(s)&&!!getSeat(p,l,s))
 const rooms=tours.filter(t=>t.id==='rooms'||t.id==='team').flatMap(t=>t.stops).flatMap(s=>{
  if(!s.room)return []
  const d=findDeck(l,s.room.deck),bay=l.walks[s.room.deck]?.bays[s.room.bay]
  if(!d||!bay||!['lounge','shop'].includes(bay.kind)||!visible({part:d.part,level:d.level,layer:'concourse',target:'concourse',finish:'stone',name:''},p,'Realistic',[]))return []
  if(bay.band==='outer'&&wallTop(l.plan,d.part,bay.at)-l.walks[d.key].floor<2.2)return []
  return [roomView(l,s)]
 })
 const suites=balconies(p,l)
 // Choose a central bay, with the stand opposite the usual entrance first.
 const recommended=suites.reduce((best,s,i)=>{
  const cost=(b:Balcony)=>(b.part==='north'?0:1)+Math.abs(b.from+b.to-1)
  return cost(s)<cost(suites[best])?i:best
 },0)
 const places:Place[]=['overview']
 if(gate&&visible({layer:gate.target==='facade'?'facade':'stands',target:gate.target,part:gate.entry,finish:'stone',name:''},p,'Realistic',[]))places.push('gate')
 if(field&&visible({layer:'pitch',target:'pitch',finish:'field',name:''},p,'Realistic',[]))places.push('field')
 const portalDeck=portal&&findDeck(l,portal.target)
 if(portal&&visible({layer:'concourse',target:portal.target,part:portalDeck?.part,level:portalDeck?.level,finish:'stone',name:''},p,'Realistic',[]))places.push('tunnel')
 if(rooms.length)places.push('club')
 if(suites.length)places.push('balcony')
 if(seat)places.push('seat')
 const surface=p.sport.kind==='Soccer'?'Pitch':field?.title==='On the floor'?'Floor':'Field'
 const names:Record<Place,string>={overview:'Overview',gate:gate?.title??'Arrival',field:surface,tunnel:'Tunnel',club:rooms[0]?.kind==='lounge'?'Club':'Rooms',balcony:'Balcony',seat:'Seats'}
 const flight=places.includes('field')&&places.includes('gate')&&isFieldSport(p.sport.kind)&&!l.event.active&&gate?.streetEye!==undefined
   &&!['Dome','Enclosed'].includes(p.roof.kind)&&!(p.roof.kind==='Retractable'&&p.roof.opening<.33)
 return {layout:l,places,names,rooms,suites,recommended,seat,gate,field,portal,flight}
}
export function visitRoom(v:Visit){return v.place==='club'?v.plan.rooms[v.room]:undefined}
export const lightAddress=(v:Visit)=>v.place==='balcony'?'suite-'+v.suite:'room-'+v.room
export const roomLights=(v:Visit)=>!v.dimmed.includes(lightAddress(v))
export function visitSuite(v:Visit){return v.place==='balcony'?v.plan.suites[v.suite]:undefined}
export const cutOpen=(v:Visit)=>v.place==='club'&&v.mode==='view'||v.mode==='suite'
export function viewpoint(v:Visit):Viewpoint|undefined{
 if(v.mode!=='standing'&&v.mode!=='seated')return
 if(v.place==='seat'&&v.seat)return {place:'seat',seat:v.seat}
 if(v.place==='balcony')return {place:'balcony',suite:v.suite,row:v.row,chair:v.chair}
}
export function samePoint(a?:Viewpoint,b?:Viewpoint){
 if(!a||!b)return false
 if(a.place==='seat'&&b.place==='seat'){
  const x=a.seat,y=b.seat
  return x.level===y.level&&x.part===y.part&&x.row===y.row&&x.index===y.index
 }
 return a.place==='balcony'&&b.place==='balcony'&&a.suite===b.suite&&a.row===b.row&&a.chair===b.chair
}
export function visitPoint(p:Project,l:Layout,v:Visit,point:Viewpoint){
 if(point.place==='seat'){
  const k=point.seat,seat=getSeat(p,l,k)!
  return {position:vec(seat.pos),name:scopedName(p,k.part)+' · '+scopedName(p,tierKey(k.part,k.level)),address:'Section '+seatSection(p,l,k,seat.section)+' · Row '+(k.row+1)+' · Seat '+(k.index+1)}
 }
 const suite=v.plan.suites[point.suite]
 return {position:vec(suite.rows[point.row][point.chair]),name:suite.title,address:'Row '+(point.row+1)+' · Chair '+(point.chair+1)}
}
/** A single ray to field center, through the fitted guard cap only. */
export function crossesRail(p:Project,l:Layout,b:Balcony,eye:Vector3){
 const zone=l.zones.find(z=>z.part===b.part)!,a=suiteSection(p,zone)!
 const {top,cap}=balconyGuard,s=new Sweep(l.plan,b.part)
 s.trim(shifted(a.floor,-a.balcony,top-cap/2),cap,cap,'#9ea2a0')
 const mesh=new Mesh(s.finish(),new MeshBasicMaterial({side:DoubleSide}))
 const ray=new Raycaster(eye,eye.clone().negate().normalize(),0,eye.length())
 const hit=ray.intersectObject(mesh,false).length>0
 mesh.geometry.dispose();mesh.material.dispose()
 return hit
}
export const canWalk=(v:Visit)=>v.mode!=='walking'&&v.mode!=='flight'&&(
 v.place==='field'||v.place==='tunnel'||v.place==='gate'&&v.plan.gate?.streetEye!==undefined||
 (v.place==='club'||v.place==='balcony')&&(v.mode==='inside'||v.mode==='door'))
export const eyeHeight=(v:Visit,sit:number,stand:number)=>v.mode==='standing'?stand:sit

/** With one chair, compare two heights. With a different chair pinned,
 * compare the same height in both. Keep the lens and target identical. */
export function comparePair(p:Project,l:Layout,v:Visit,sit:number,stand:number){
 const current=viewpoint(v)
 if(!v.comparing||!current)return
 const other=v.pin&&!samePoint(v.pin,current)?v.pin:undefined
 const view=(where:Viewpoint,standing:boolean)=>{
  const {position,name,address}=visitPoint(p,l,v,where),height=standing?stand:sit
  position.y+=height
  return {position,name,address,height,standing,where}
 }
 return other?[view(other,v.mode==='standing'),view(current,v.mode==='standing')]:
  [view(current,false),view(current,true)]
}

/** Fit all the room's corners in the free space between the header and the dock. */
function cutaway(room:Pick<RoomVisit,'center'|'inward'|'along'|'corners'>,aspect:number,height:number):Pose{
 const {center,inward,along,corners}=room
 const axis=inward.clone().negate().addScaledVector(along,.48).setY(1.02).normalize()
 const right=new Vector3().crossVectors(new Vector3(0,1,0),axis).normalize(),up=new Vector3().crossVectors(axis,right)
 const fov=31,k=Math.tan(fov*Math.PI/360)
 // In portrait the map shares the top of the view. On a short landscape
 // screen the two control rows take up a larger share of the height.
 const top=aspect<1?.18:Math.min(.18,(height<=540?58:96)/height)
 const bottom=aspect<1?.24:Math.min(.38,(height<=540?120:168)/height)
 const space=Math.min(.76,1-top-bottom)
 let distance=1
 for(const corner of corners){
  const pt=corner.clone().sub(center)
  distance=Math.max(distance,pt.dot(axis)+Math.max(Math.abs(pt.dot(right))/(aspect*.84),Math.abs(pt.dot(up))/space)/k)
 }
 const target=center.clone().addScaledVector(up,(top-bottom)*distance*k)
 return {position:target.clone().addScaledVector(axis,distance),target,fov,zoom:1,orthographic:false}
}
/** Put the visitor on the same surface the walker will use. The visible
 * pavement may be the studio floor, a site or a raised street slab. */
export function gatePose(gate:Stop,aspect:number,items?:Item[]){
 const pose=tourPose(gate,gate.hold,aspect)
 if(items&&gate.streetEye!==undefined){
  const {x,y,z}=pose.position,feet=y-gate.streetEye
  const ground=new Surroundings(items.filter(meets).map(i=>i.mesh))
  const level=ground.floor(x,z,feet-walk.drop,feet+walk.rise)??walk.ground
  pose.position.y=level+gate.streetEye
 }
 return pose
}
export function visitPose(p:Project,l:Layout,v:Visit,aspect:number,sit:number,stand:number,scene?:{items:Item[];height:number}):Pose{
 const {plan}=v,room=visitRoom(v),balcony=visitSuite(v)
 if(v.mode==='picking')return framed(l,p,aspect,{fov:24,axis:new Vector3(1,9,0),fill:aspect<.8?1.06:1})
 const point=viewpoint(v)
 if(point){
  const position=visitPoint(p,l,v,point).position
  position.y+=eyeHeight(v,sit,stand)
  return {position,target:new Vector3(),fov:65,zoom:1,orthographic:false}
 }
 if(balcony){
  if(v.mode==='suite')return cutaway(balcony.room,aspect,scene?.height??640)
  if(v.mode==='door'){
   const {position,target}=balcony.room.door
   return {position:position.clone(),target:target.clone(),fov:aspect<.8?84:77,zoom:1,orthographic:false}
  }
  if(v.mode==='inside'){
   const {inside,inward}=balcony.room
   const target=inside.clone().addScaledVector(inward,-6).addScaledVector(balcony.room.along,-.74)
   target.y-=1.27
   return {position:inside.clone(),target,fov:aspect<.8?84:73,zoom:1,orthographic:false}
  }
  const row=balcony.rows[v.row],center=vec(row[0]).lerp(vec(row.at(-1)!),.5),{nx,nz}=row[0]
  const forward=new Vector3(-nx,0,-nz),across=new Vector3(nz,0,-nx)
  const length=vec(row[0]).distanceTo(vec(row.at(-1)!)),narrow=aspect<.8
  // Frame the first cushion on narrow screens, with space below for the controls.
  const position=center.clone().addScaledVector(across,length*.5+1.72).addScaledVector(forward,narrow?1.05:1.27).setY(center.y+1.53)
  const target=center.clone().addScaledVector(across,narrow?length*.5-.55:-length*.08).addScaledVector(forward,narrow?.17:.47).setY(center.y+(narrow?.78:.65))
  return {position,target,fov:narrow?84:68,zoom:1,orthographic:false}
 }
 // Step through the door but stay in the aisle before the tour moves up
 // against a cabinet or table for its close-up.
 if(room)return v.mode==='view'?cutaway(room,aspect,scene?.height??640):tourPose(room.stop,v.mode==='door'?0:.66,aspect)
 if(v.place==='gate'&&plan.gate)return gatePose(plan.gate,aspect,scene?.items)
 if(v.place==='tunnel'&&plan.portal)return tourPose(plan.portal,plan.portal.hold,aspect)
 if(v.place==='field'&&plan.field){
  if(v.corner)return cornerPose(p,aspect)
  return tourPose(plan.field,plan.field.hold,aspect)
 }
 return framed(l,p,aspect,{fov:31,fill:aspect<.78?.95:.94})
}
export function cornerPose(p:Project,aspect:number):Pose{
 const fov=Math.max(68,Math.min(84,Math.atan(Math.tan(50*Math.PI/360)/aspect)*360/Math.PI))
 return {position:new Vector3(p.sport.width/2+1.5,2.2,-p.sport.length/2-1.9),target:new Vector3(0,4,-Math.min(9,p.sport.length/6)),fov,zoom:1,orthographic:false}
}
