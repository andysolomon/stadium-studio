import {getSeat,navigateSeat,type SeatAddress} from '../engine/layout'
import {patternFor,sides,type Project} from '../model/project'
import {canWalk,lightAddress,planVisit,roomLights,samePoint,viewpoint,visitSuite,type Place,type Visit} from '../render/visit'
import {remember} from './remember'
import type {TourId} from '../render/tours'
import {byIdentity} from './registry'
import {current,metricsStore,notify,set,toursFor,type Editor} from './store'
import {startTour} from './tour'

/** A visit borrows the canvas. Leave the previous tool, selection, panels and all
 * persistent project values alone, including when turning the lights on and off. */
export function startVisit(){
 const e=current()
 if(e.visit||e.tour||e.workspace!=='Explore')return
 if(metricsStore.getState().webgl!=='available'){notify('Visits need WebGL 2.');return}
 const plan=byIdentity(planVisit(e.project,e.layout,toursFor(e),e.seat))
 if(plan.places.length<2){notify('Add a stand with seats to visit this stadium.');return}
 const fromSeat=e.tool==='Seat'&&plan.seat
 set({context:undefined,visit:{
  plan,revision:e.revision,place:fromSeat?'seat':'overview',mode:fromSeat?'seated':'view',
  suite:plan.recommended,room:0,row:0,chair:0,seat:plan.seat,take:0,corner:false,
  dimmed:[],light:'Golden hour',crowd:e.project.crowd.enabled,sound:false,map:true,lettering:false,
 }})
}
export function leaveVisit(){if(current().visit)set({visit:undefined})}
export function guidedVisit(route:TourId){
 if(!current().visit||!toursFor(current()).some(r=>r.id===route))return
 set({route})
 startTour()
}
export function changeVisit(change:Partial<Visit>){
 const {visit}=current()
 if(visit)set({visit:{...visit,...change}})
}
function frame(change:Partial<Visit>){
 const {visit}=current()
 if(visit)changeVisit({take:visit.take+1,panel:undefined,comparing:false,...change})
}
export function goVisit(place:Place,corner=false){
 const v=current().visit
 if(!v?.plan.places.includes(place))return
 frame({place,mode:place==='seat'?'seated':'view',corner:place==='field'&&corner&&v.plan.flight&&!v.blocked})
}
export function chooseBowl(){
 if(current().visit?.plan.seat)frame({place:'overview',mode:'picking',corner:false})
}
export function flyIn(){
 const v=current().visit
 if(v?.plan.flight&&!v.blocked)frame({place:'field',mode:'flight',corner:true})
}
export function landVisit(clear=true){
 if(current().visit?.mode==='flight')frame({mode:'view',corner:clear})
}
export function visitWalk(){
 const v=current().visit
 if(!v||!canWalk(v))return
 frame({mode:'walking',beforeWalk:v.mode==='door'||v.mode==='inside'?v.mode:'view'})
 if(typeof document!=='undefined')requestAnimationFrame(()=>document.querySelector<HTMLCanvasElement>('.scene-canvas')?.focus({preventScroll:true}))
}
export function endWalk(){
 const v=current().visit
 if(v?.mode==='walking')frame({mode:v.beforeWalk??'view',beforeWalk:undefined})
}
export function enterRoom(mode:'view'|'door'|'inside'){
 if(current().visit?.place==='club')frame({mode})
}
export function switchRoomLights(){
 const v=current().visit
 if(!v||v.place!=='club'&&v.place!=='balcony')return
 const address=lightAddress(v)
 changeVisit({dimmed:roomLights(v)?[...v.dimmed,address]:v.dimmed.filter(i=>i!==address)})
}
export function chooseRoom(room:number){
 if(current().visit?.plan.rooms[room])frame({place:'club',room,mode:'view'})
}
export function chooseSuite(suite:number){
 const v=current().visit
 if(v?.plan.suites[suite])frame({place:'balcony',suite,chair:0,row:0,mode:v.place==='balcony'&&(v.mode==='suite'||v.mode==='inside'||v.mode==='door')?v.mode:'view'})
}
export function enterSuite(mode:'suite'|'door'|'inside'|'view'){
 if(current().visit?.place==='balcony')frame({mode})
}
export function sitBowl(seat:SeatAddress){
 const e=current()
 if(!e.visit?.plan.places.includes('seat')||!getSeat(e.project,e.layout,seat))return
 frame({place:'seat',seat,mode:'seated'})
}
export function sitBalcony(row:number,chair:number,suite=current().visit?.suite){
 const {visit:v}=current()
 if(v?.place==='balcony'&&suite!==undefined&&v.plan.suites[suite]?.rows[row]?.[chair])frame({suite,row,chair,mode:'seated',fromCutaway:v.mode==='suite'})
}
export function adjustSeat(axis:'row'|'index'|'section',by:number){
 const e=current(),v=e.visit
 if(!v||v.comparing||v.panel||v.mode!=='view'&&v.mode!=='suite'&&!viewpoint(v))return
 const suite=visitSuite(v)
 if(suite){
  if(axis==='row'){
   const row=v.row+by
   if(suite.rows[row])frame({row,chair:Math.min(v.chair,suite.rows[row].length-1)})
  }else{
   const n=suite.rows[v.row].length
   const chair=(v.chair+by+n)%n
   if(v.mode==='view'||v.mode==='suite')changeVisit({chair})
   else frame({chair})
  }
 }else if(v.place==='seat'&&v.seat){
  frame({seat:navigateSeat(e.project,e.layout,v.seat,axis,by)})
 }
}
export function setPosture(mode:'seated'|'standing'){
 const v=current().visit
 if(v&&viewpoint(v))frame({mode})
}
export function pinView(){
 const v=current().visit
 if(!v)return
 const at=viewpoint(v)
 if(at)changeVisit({pin:samePoint(at,v.pin)?undefined:at})
}
export function compareView(){
 const v=current().visit
 if(v&&viewpoint(v))changeVisit({comparing:!v.comparing,panel:undefined})
}
export function visitBack(){
 const v=current().visit
 if(!v)return
 if(v.panel)changeVisit({panel:undefined})
 else if(v.comparing)compareView()
 else if(v.mode==='walking')endWalk()
 else if(v.mode==='flight')landVisit()
 else if(v.mode==='picking')goVisit('overview')
 else if(v.place==='balcony'&&v.mode!=='view')enterSuite(v.mode==='inside'||v.mode==='door'||v.fromCutaway&&viewpoint(v)?'suite':'view')
 else if(v.place==='club'&&v.mode!=='view')enterRoom('view')
 else leaveVisit()
}
/** A reversible mosaic preview. Set only the highest populated tier on each
 * straight stand. Preserve section-specific art and all original patterns. */
const lettering=remember((p:Project,l:Editor['layout']):Project['seating']=>{
 const overrides={...p.seating.overrides}
 const title=(p.equipment.name.trim()||p.name).toUpperCase()
 const initials=title.split(/\s+/).map(word=>word[0]).join('')
 for(const side of sides){
  const d=l.decks.findLast(d=>d.part===side&&d.count>0)
  if(!d)continue
  const a=patternFor(p,side,d.level),color=parseInt(a.primary.slice(1),16)
  const light=(color>>16)*.299+((color>>8)&255)*.587+(color&255)*.114
  const text=(title.length>14||side==='east'||side==='west')&&initials.length>1?initials:title
  overrides[d.key]={...a,kind:'Lettering',text:text.slice(0,32),ink:light>150?'#152122':'#fffaeb',scope:'Each stand',
   align:'Center',font:'Inter',weight:900,track:.065,size:.82,x:0,y:0,rotate:0,mirror:false,flip:false,stretch:1}
 }
 return {...p.seating,overrides}
})
export function visitProject(e:Editor){
 const {visit:v,project:p}=e
 if(!v)return p
 // Visitors on the same chair as the camera would fill the frame.
 const enabled=v.crowd&&v.place!=='seat'&&!v.comparing&&v.mode!=='picking'
 return {...p,seating:v.lettering?lettering(p,e.layout):p.seating,lighting:{...p.lighting,preset:v.light},
  crowd:{...p.crowd,enabled,attendance:v.crowd&&!p.crowd.enabled?.88:p.crowd.attendance}}
}
