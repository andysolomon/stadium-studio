/** What someone inside the stadium is near enough to see in detail. The self-guided visit, the guided tours and the
 * walking tools all describe it the same way, so a room looks the same however a visitor got there. */
import {Vector3} from 'three'
import {remember} from '../app/remember'
import {tourStop} from '../app/tour'
import type {Editor} from '../app/store'
import type {Layout} from '../engine/layout'
import type {Project} from '../model/project'
import type {Stop} from './tour'
import {balconies,cutOpen,roomLights,roomView,visitRoom,visitSuite,type Balcony,type RoomVisit} from './visit'

export type CloseUp={
 layout:Layout
 room?:RoomVisit
 /** The suites along the stand being visited, and the one in view. */
 suites:Balcony[];suite?:Balcony
 lit:boolean
 /** Opened up and seen from outside, as a model of the room. */
 cut:boolean
 /** Inside the suite, or looking into it, where its furniture and lamps show. */
 interior:boolean
 /** The chair that would be taken by a click. */
 chair?:{suite:number;row:number;chair:number}
}
const none:Balcony[]=[]
const detailed=['lounge','shop']
/** Sample a stop's room once. Its identity says whether the view has moved to another room. */
const views=new WeakMap<Stop,RoomVisit>()
function stopRoom(l:Layout,stop:Stop){
 const at=stop.room,bay=at&&l.walks[at.deck]?.bays[at.bay]
 if(!bay||!detailed.includes(bay.kind))return
 let view=views.get(stop)
 if(!view)views.set(stop,view=roomView(l,stop))
 return view
}
const suitesOf=remember((p:Project,l:Layout)=>balconies(p,l))
/** The tour's suite stop stands at the rail of one real suite. */
function stopSuite(p:Project,l:Layout,stop:Stop){
 if(stop.id!=='suite')return
 const eye=stop.shots[stop.shots.length>>1].position,suites=suitesOf(p,l)
 let suite:Balcony|undefined,near=6
 for(const s of suites){
  const d=s.room.front.distanceTo(eye)
  if(d<near){near=d;suite=s}
 }
 return suite&&{suite,suites}
}
export function closeUp(e:Editor):CloseUp|undefined{
 const v=e.visit,l=e.layout
 if(v){
  const chair=v.place==='balcony'&&(v.mode==='view'||v.mode==='suite')?{suite:v.suite,row:v.row,chair:v.chair}:undefined
  return {layout:v.plan.layout,room:visitRoom(v),suites:v.plan.suites,suite:visitSuite(v),lit:roomLights(v),cut:cutOpen(v),
   interior:['suite','inside','door','walking'].includes(v.mode),chair}
 }
 const stop=tourStop(e)
 if(!stop)return
 return {layout:l,room:stopRoom(l,stop),suites:none,...stopSuite(e.project,l,stop),lit:true,cut:false,interior:true}
}
/** Standing in the stadium with the project's own tools, a visit or a tour. The open ground outside is paved for them. */
export const onSite=(e:Editor)=>!!e.visit||e.workspace==='Explore'&&e.view==='Model'&&(e.tool==='Tour'?!!e.tour:e.tool!=='Orbit')

export type Standing={view:Pick<RoomVisit,'corners'|'floor'>;deck:string;holds:(p:Vector3)=>boolean}
/** Every club and shop someone could walk into. */
export const walkInRooms=remember((l:Layout):Standing[]=>l.decks.flatMap(d=>{
 const w=l.walks[d.key]
 if(!w?.hosts||!w.accessible)return []
 return w.bays.flatMap((bay,index)=>{
  if(!detailed.includes(bay.kind))return []
  const view=roomView(l,{title:'',room:{deck:d.key,bay:index}}),{front,inward,along,floor,height}=view,from=new Vector3()
  return [{view,deck:d.key,holds:(p:Vector3)=>{
   from.subVectors(p,front)
   const v=from.dot(inward)
   return p.y>floor&&p.y<floor+height&&v>-.3&&v<bay.depth+.3&&Math.abs(from.dot(along))<bay.width/2+.3
  }}]
 })
}))
