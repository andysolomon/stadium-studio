import {Effect,Schema} from 'effect'
import {Component,Mount} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {
 Armchair,ArrowLeft,ArrowLeftRight,ArrowRight,Bookmark,BookmarkCheck,Box,Building2,
 ChevronLeft,ChevronRight,Compass,DoorOpen,Download,Footprints,GlassWater,Home,Landmark,Lightbulb,
 Map,MapPin,MoveUp,PanelTopOpen,Play,Route,Scan,Sun,Type,Users,Volume2,VolumeX,X,type IconNode,
} from 'lucide'
import {Vector3} from 'three'
import {actions,Action,acting} from '../app/actions'
import {remember} from '../app/remember'
import {editorStore,fmt,toursFor,type Editor} from '../app/store'
import {tourLength} from '../app/tour'
import {
 adjustSeat,changeVisit,chooseBowl,chooseRoom,chooseSuite,compareView,endWalk,enterRoom,enterSuite,flyIn,goVisit,
 guidedVisit,landVisit,leaveVisit,pinView,setPosture,sitBalcony,startVisit,switchRoomLights,visitWalk,
} from '../app/visit'
import {stopSound,toggleSound} from '../audio/ambience'
import {navigateSeat} from '../engine/layout'
import {saveComparison} from '../export/sightlines'
import {runtime} from '../render/stage'
import {
 canWalk,comparePair,crossesRail,eyeHeight,roomLights,samePoint,viewpoint,visitPoint,visitRoom,visitSuite,type Place,type Visit,
} from '../render/visit'
import {Icon} from './icons'
import {Access,lengthText,Units,type Units as Unit} from './preferences'
import {LiftPad,MovePad,Progress,Renders,TourMap} from './Tour'

type H=Html.H<Action>
export const visits=actions('visits',{
 adjustSeat,changeVisit,chooseBowl,chooseRoom,chooseSuite,compareView,endWalk,enterRoom,enterSuite,flyIn,goVisit,
 guidedVisit,landVisit,leaveVisit,pinView,saveComparison,setPosture,sitBalcony,startVisit,switchRoomLights,toggleSound,visitWalk,
})
const images:Record<Place,IconNode>={overview:Home,gate:Landmark,field:Scan,tunnel:DoorOpen,club:GlassWater,balcony:PanelTopOpen,seat:Armchair}
const control=(h:H,title:string,action:Action,icon?:IconNode,style='',pressed?:boolean)=>
 h.button.class('visit-action',style).attrs({type:'button',title,'aria-label':title,'aria-pressed':pressed===undefined?undefined:pressed?'true':'false'})
 .on('click',action).children(icon&&Icon(h,icon,17),h.span(title))

export const VisitLaunch=(h:H)=>h.button.key('visit').class('visit-launch').attr('type','button')
 .on('click',visits.startVisit()).children(Icon(h,Compass,19),h.span('Visit stadium'),Icon(h,ArrowRight,15))

const Mounted=Mount.make('VisitStadium',{},(el:HTMLElement)=>Effect.acquireRelease(Effect.sync(()=>{
 document.querySelector<HTMLCanvasElement>('.scene-canvas')?.focus({preventScroll:true})
 const fade=(still:HTMLCanvasElement)=>{
  for(const ended of ['animationend','animationcancel'])still.addEventListener(ended,()=>still.remove())
  el.querySelector('.tour-fade')?.replaceChildren(still)
 }
 runtime.onCut=fade
 const chairFrame=()=>el.querySelector('.visit-window')?.getBoundingClientRect()
 runtime.chairFrame=chairFrame
 return ()=>{
  if(runtime.onCut===fade)runtime.onCut=undefined
  if(runtime.chairFrame===chairFrame)runtime.chairFrame=undefined
  stopSound()
  requestAnimationFrame(()=>document.querySelector<HTMLElement>('.visit-launch,.visit-inspector')?.focus({preventScroll:true}))
 }
}),end=>Effect.sync(end)).pipe(Effect.as(Component.noop)))

/** Project the target again after a look or zoom. An always-centered reticle
 * would label the wrong patch of grass once the visitor turns their head. */
const Target=Html.component({name:'VisitTarget',model:Schema.Null,message:Action,reads:{renders:Renders}}).make({
 init:()=>null,update:acting,
 view:h=>{
  const camera=runtime.stage?.nav.camera
  if(!camera)return h.text('')
  const p=new Vector3().project(camera)
  if(p.z<=-1||p.z>=1||Math.abs(p.x)>.98||Math.abs(p.y)>.98)return h.text('')
  return h.i.class('visit-aim').attr('aria-hidden','true').style({left:(p.x+1)*50+'%',top:(1-p.y)*50+'%'})
 },
})

const railAt=remember((e:Editor['project'],l:Editor['layout'],bay:Visit['plan']['suites'][number],row:number,chair:number,eye:number)=>{
 const at=bay.rows[row][chair]
 return crossesRail(e,l,bay,new Vector3(at.x,at.y+eye,at.z))
})
function SeatView(h:H,e:Editor,v:Visit,unit:Unit){
 const at=viewpoint(v)!,suite=visitSuite(v),{name,address,position}=visitPoint(e.project,e.layout,v,at)
 const height=eyeHeight(v,e.seatHeight,e.eye),eye=lengthText(height,unit,2)
 const toCenter=lengthText(position.setY(position.y+height).length(),unit,1)
 const cap=suite&&railAt(e.project,e.layout,suite,v.row,v.chair,height)
 const pinned=samePoint(at,v.pin),other=v.pin&&!pinned&&visitPoint(e.project,e.layout,v,v.pin)
 const step=(axis:'index'|'row',by:number)=>{
  const label=axis==='index'?'seat':'row',s=v.seat
  const next=s&&navigateSeat(e.project,e.layout,s,axis,by)
  const disabled=suite?axis==='row'&&!suite.rows[v.row+by]:!s||!next||next.index===s.index&&next.row===s.row
  return control(h,(by===1?'Next ':'Previous ')+label,visits.adjustSeat(axis,by),by===1?ChevronRight:ChevronLeft,'symbol').disabled(disabled)
 }
 return [
  h.div.key('address').class('visit-address').attrs({'aria-live':'polite','aria-atomic':'true'}).children(
   h.b(name+' · '+address),
   h.span(eye+' eye height · '+toCenter+' to center'+(suite?(cap?' · Rail crosses center':' · Center clears rail'):''))),
  h.div.key('chair').class('visit-tools').children(
   h.div.class('visit-pair').children(step('index',-1),
    suite?control(h,'Chairs',visits.goVisit('balcony'),Armchair):control(h,'Bowl',visits.chooseBowl(),Box),step('index',1)),
   (!suite||suite.rows.length>1)&&h.div.class('visit-pair').children(step('row',-1),h.span('Row'),step('row',1)),
   h.div.class('visit-pair').children(
    control(h,'Seated',visits.setPosture('seated'),undefined,'',v.mode==='seated'),
    control(h,'Stand',visits.setPosture('standing'),undefined,'',v.mode==='standing')),
   control(h,pinned?'Unpin seat':'Pin seat',visits.pinView(),pinned?BookmarkCheck:Bookmark,'pin',pinned),
   control(h,other?'Compare seats':'Compare heights',visits.compareView(),ArrowLeftRight,'gold compare').attr('title',other?'Compare with '+other.name+' · '+other.address:'Seated and standing views from this chair')),
 ]
}
function Comparison(h:H,e:Editor,v:Visit,unit:Unit){
 const views=comparePair(e.project,e.layout,v,e.seatHeight,e.eye)!
 const seats=!samePoint(views[0].where,views[1].where)
 return h.div.key('compare').class('visit-split').attr('role','group').attr('aria-label',seats?'Seat comparison':'Eye height comparison').children(
  views.map(({where,position,name,address,height,standing},i)=>{
   const cap=where.place==='balcony'&&crossesRail(e.project,e.layout,v.plan.suites[where.suite],position)
   const posture=(standing?'Standing':'Seated')+' · '+lengthText(height,unit,2)
   const title=seats?(i?'Selected':'Pinned')+' · '+name:posture
   const detail=seats?address+' · '+posture:lengthText(position.length(),unit)+' to center'
   return h.div.key(String(i)).class('visit-half').children(
    h.i.class('visit-aim').attr('aria-hidden','true'),
    h.div.class('visit-address').children(h.b(title),h.span(detail+(cap?' · Rail crosses center':''))))
  }),
  h.div.key('actions').class('visit-tools','comparison-tools').children(
   control(h,'Close comparison',visits.compareView(),X),
   control(h,'Save PNG',visits.saveComparison(unit),Download,'gold').attr('title','Save this comparison as a PNG')))
}

function BalconyView(h:H,v:Visit){
 const bay=visitSuite(v)!,row=bay.rows[v.row],suites=v.plan.suites
 const choose=h.select.attr('aria-label','Choose suite').value(String(v.suite)).on('change',({value})=>visits.chooseSuite(Number(value)))
  .children(suites.map((s,i)=>h.option.key(String(i)).attr('value',String(i)).children(s.title)))
 if(v.mode==='suite'||v.mode==='door'||v.mode==='inside')return [
  h.div.key('suite').class('visit-tools','suite-tools').children(choose,
   h.div.class('visit-pair').children(
    control(h,'Cutaway',visits.enterSuite('suite'),Box,'',v.mode==='suite'),
    control(h,'Door',visits.enterSuite('door'),DoorOpen,'',v.mode==='door'),
    control(h,'Inside',visits.enterSuite('inside'),Building2,'',v.mode==='inside'),
    control(h,'Chairs',visits.enterSuite('view'),Armchair)),
   !!bay.room.lamps.length&&control(h,'Table lamps',visits.switchRoomLights(),Lightbulb,'compact-label',roomLights(v)),
   v.mode==='suite'&&control(h,'Sit in chair '+(v.chair+1),visits.sitBalcony(v.row,v.chair),Armchair,'gold'),
   canWalk(v)&&control(h,'Walk here',visits.visitWalk(),Footprints,'gold')),
 ]
 return [
  h.div.key('address').class('visit-address').children(h.b('Choose a balcony chair'),h.span('Select a chair or use the arrows')),
  h.div.key('balcony').class('visit-tools').children(
   choose,control(h,'View suite',visits.enterSuite('suite'),Box),
   bay.rows.length>1&&h.select.attr('aria-label','Balcony row').value(String(v.row)).on('change',({value})=>visits.adjustSeat('row',Number(value)-v.row))
    .children(bay.rows.map((_,i)=>h.option.key(String(i)).attr('value',String(i)).children('Row '+(i+1)))),
   h.div.class('visit-pair').children(
    control(h,'Previous chair',visits.adjustSeat('index',-1),ChevronLeft,'symbol').disabled(row.length<2),
    control(h,'Sit in chair '+(v.chair+1),visits.sitBalcony(v.row,v.chair),Armchair,'gold'),
    control(h,'Next chair',visits.adjustSeat('index',1),ChevronRight,'symbol').disabled(row.length<2))),
 ]
}
function ClubView(h:H,v:Visit){
 const {rooms}=v.plan,room=rooms[v.room]
 return [
  rooms.length===1&&h.div.key('room').class('visit-address').children(h.b(room.title)),
  h.div.key('club').class('visit-tools').children(
   rooms.length>1&&h.select.attr('aria-label','Choose room').value(String(v.room)).on('change',({value})=>visits.chooseRoom(Number(value)))
    .children(rooms.map((r,i)=>h.option.key(String(i)).attr('value',String(i)).children(r.title))),
   h.div.class('visit-pair').children(
    control(h,'Cutaway',visits.enterRoom('view'),Box,'',v.mode==='view'),
    control(h,'Door',visits.enterRoom('door'),DoorOpen,'',v.mode==='door'),
    control(h,'Inside',visits.enterRoom('inside'),Building2,'',v.mode==='inside')),
   control(h,'Accent lights',visits.switchRoomLights(),Lightbulb,'compact-label',roomLights(v)),
   canWalk(v)&&control(h,'Walk here',visits.visitWalk(),Footprints,'gold')),
 ]
}
function choices(h:H,e:Editor,v:Visit,unit:Unit,reduce:boolean){
 const {plan,place,mode}=v,flight=plan.flight&&!reduce&&!v.blocked
 if(mode==='walking')return [
  h.div.key('hint').class('visit-address').children(h.b('Drag or use arrow keys to look'),h.span('Walk with W, A, S, D or the movement pad')),
  h.div.key('walk').class('visit-tools').children(control(h,'End walk',visits.endWalk(),ArrowLeft,'gold'))]
 if(mode==='flight')return h.div.key('flight').class('visit-tools').children(
  h.span.class('visit-progress').children(Progress(h,{})),control(h,'Skip flight',visits.landVisit(),ArrowRight))
 if(mode==='picking')return [
  h.div.key('hint').class('visit-address').children(h.b('Select a seat in the bowl'),h.span('Zoom in or drag to rotate')),
  h.div.key('actions').class('visit-tools').children(
   control(h,'Return to overview',visits.goVisit('overview'),ArrowLeft),
   control(h,'Take a seat',visits.goVisit('seat'),Armchair,'gold'))]
 if(viewpoint(v))return SeatView(h,e,v,unit)
 if(place==='balcony')return BalconyView(h,v)
 if(place==='club')return ClubView(h,v)
 const next=plan.places[1],gate=place==='gate',overview=place==='overview'
 return [
  h.div.key('actions').class('visit-tools').children(
   overview&&control(h,next==='gate'?(plan.gate?.streetEye!==undefined?'Go to gates':'Arrive'):'Go to '+plan.names[next].toLowerCase(),visits.goVisit(next),ArrowRight,'gold reverse'),
   overview&&plan.seat&&control(h,'Choose a seat',visits.chooseBowl(),Armchair),
   canWalk(v)&&control(h,'Walk here',visits.visitWalk(),Footprints,gate?'':'gold'),
   gate&&plan.places.includes('field')&&(flight?control(h,'Fly to '+plan.names.field.toLowerCase(),visits.flyIn(),MoveUp,'gold'):control(h,'Go to '+plan.names.field.toLowerCase(),visits.goVisit('field'),ArrowRight,'gold')),
   place==='field'&&flight&&control(h,v.corner?'Replay flight':'Fly in',visits.flyIn(),MoveUp),
   place==='field'&&!v.corner&&plan.flight&&!v.blocked&&control(h,e.project.sport.kind==='Soccer'?'Corner flag':'Field corner',visits.goVisit('field',true),MapPin),
   place==='field'&&v.corner&&control(h,'Midfield',visits.goVisit('field'),MapPin),
   place==='tunnel'&&plan.places.includes('field')&&control(h,'Go to '+plan.names.field.toLowerCase(),visits.goVisit('field'),ArrowRight)),
 ]
}

function VisitPanel(h:H,e:Editor,v:Visit){
 const tours=v.panel==='tours',heading=tours?'Guided tours':'Atmosphere'
 return h.div.key('options').class('visit-panel').attrs({role:'group','aria-label':heading}).children(
  h.div.class('between').children(h.h2(heading),control(h,'Close options',visits.changeVisit({panel:undefined}),X,'symbol')),
  tours?toursFor(e).map(t=>h.button.key(t.id).class('visit-route').attr('type','button').on('click',visits.guidedVisit(t.id)).children(
   Icon(h,Play,16),h.span(h.b(t.title),h.small(t.stops.length+' stops · '+tourLength(t.stops))))):[
   h.div.class('visit-lighting').attrs({role:'group','aria-label':'Time of day'}).children(
    (['Daylight','Golden hour','Sunset','Night'] as const).map(light=>control(h,light,visits.changeVisit({light}),undefined,'',v.light===light).key(light))),
   control(h,'Fill the stands',visits.changeVisit({crowd:!v.crowd}),Users,'option',v.crowd),
   v.plan.seat&&control(h,'Venue lettering',visits.changeVisit({lettering:!v.lettering}),Type,'option',v.lettering),
   control(h,'Show map',visits.changeVisit({map:!v.map}),Map,'option',v.map),
   h.p('These settings last for this visit.'+(v.place==='seat'?' The bowl stays clear for your seat view.':''))])
}

export const StadiumVisit=Html.component({
 name:'StadiumVisit',model:Schema.Null,message:Action,reads:{editor:editorStore.shared,access:Access,unit:Units},
}).make({
 init:()=>null,update:acting,
 view:h=>{
  const {editor:e,access,unit}=h.reads,v=e.visit
  if(!v)return h.text('')
  const {plan,place,mode}=v,room=visitRoom(v),bay=visitSuite(v)
  const walking=mode==='walking',flying=mode==='flight'
  const placeName=(walking?room?.title:room?.stop.place)??bay?.title??(place==='overview'?fmt(e.layout.total)+' seats · '+e.project.sport.kind:
   place==='gate'?plan.gate?.place:place==='tunnel'?plan.portal?.place:place==='field'&&v.corner?(e.project.sport.kind==='Soccer'?'Corner flag':'Field corner'):plan.names[place])
  const toggle=(panel:Visit['panel'])=>visits.changeVisit({panel:v.panel===panel?undefined:panel})
  return h.section.class('venue-visit',walking&&'on-foot',flying&&'in-flight').attrs({'aria-label':'Stadium visit'}).onMount(Mounted()).children(
   h.div.key('fade').class('tour-fade').attr('aria-hidden','true'),
   h.div.key('header').class('visit-header').children(
    h.div.class('visit-venue').children(control(h,'Exit visit',visits.leaveVisit(),ArrowLeft,'symbol exit'),
     h.div.class('visit-title').attrs({'aria-live':'polite','aria-atomic':'true'}).children(
      h.h1.class('truncate').children(e.project.name),
      h.p.class('truncate').children(flying?'Flying over the stands':(walking?'Walking from ':'')+placeName))),
    h.div.class('visit-utility').children(
     control(h,'Guided tours',toggle('tours'),Route,'compact-label').attr('aria-expanded',v.panel==='tours'?'true':'false'),
     control(h,'Atmosphere',toggle('atmosphere'),Sun,'symbol').attr('aria-expanded',v.panel==='atmosphere'?'true':'false'),
     control(h,'Stadium sound',visits.toggleSound(),v.sound?Volume2:VolumeX,'symbol',v.sound))),
   v.map&&!v.panel&&place!=='overview'&&!flying&&!v.comparing&&TourMap(h,e),
   bay&&mode==='view'&&!v.panel&&h.button.key('preview').class('visit-peek').attrs({type:'button','aria-label':'Open seated view from chair '+(v.chair+1)})
    .on('click',visits.sitBalcony(v.row,v.chair,v.suite)).children(
     h.span.class('visit-window').children(h.i.class('visit-aim').attr('aria-hidden','true')),
     h.span.class('visit-caption').children(h.b((bay.rows.length>1?'Row '+(v.row+1)+' · ':'')+'Chair '+(v.chair+1)),h.span('Seated view'),Icon(h,ArrowRight,15))),
   v.panel&&VisitPanel(h,e,v),
   walking&&[MovePad(h,false,.75),LiftPad(h,{})],
   !v.comparing&&viewpoint(v)&&Target(h,{}),
   v.comparing?Comparison(h,e,v,unit):h.div.key('dock').class('visit-dock').children(
    h.div.key(place).class('visit-current').children(choices(h,e,v,unit,access.reduce)),
    h.nav.key('destinations').class('visit-destinations').attr('aria-label','Visit destinations').children(
     plan.places.map(id=>h.button.key(id).attrs({type:'button','aria-label':plan.names[id],title:plan.names[id],'aria-current':place===id?'location':undefined})
      .on('click',visits.goVisit(id)).children(Icon(h,images[id],17),h.span(plan.names[id]))))))
 },
})
