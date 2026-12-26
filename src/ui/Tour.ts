import {Effect,Schema} from 'effect'
import {Component,Mount,UiSchema} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {ArrowDown,ArrowLeft,ArrowRight,ArrowUp,ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Minus,Move,Pause,Pencil,Play,Plus,RotateCcw,X} from 'lucide'
import {Vector3} from 'three'
import {act,acting,Acting,actions,Action} from '../app/actions'
import {part} from '../app/registry'
import {remember} from '../app/remember'
import {editorStore,metricsStore,tourPlan,toursFor,tourStops,walkStore,type Editor} from '../app/store'
import {chooseTour,editStop,endTour,goToStop,lookAround,startTour,stepTour,stopTitle,toggleTour,tourClock,tourLength} from '../app/tour'
import type {Layout} from '../engine/layout'
import {point,type Plan} from '../engine/plan'
import {segments} from '../model/project'
import {runtime} from '../render/stage'
import {tourPose,type Stop} from '../render/tour'
import type {TourId} from '../render/tours'
import {IconButton,PanelGroup,Toggle} from './controls'
import {Icon} from './icons'
import {lengthText,prefsStore,type Preferences} from './preferences'
import {at} from './profiles'

export const tours=actions('tour',{chooseTour,startTour,endTour,goToStop,stepTour,toggleTour,lookAround,editStop})
/** Counts the frames drawn, for what follows the model as it turns. */
export const Renders=part('Renders',metricsStore,m=>m.stats.renders)

const about=(stops:Stop[])=>stops.length+' stops, '+tourLength(stops)
export const TourSummary=(h:Html.H<Action>,e:Editor)=>{const stops=tourStops(e);return h.p(stops.length?about(stops):'No stops yet')}
export const TourPanel=(h:Html.H<Action>,e:Editor,prefs:Preferences)=>{
 const stops=tourStops(e),list=toursFor(e),chosen=tourPlan(e).id
 if(!stops.length)return h.p.class('panel-note').children('Add a stand with seats to take a tour.')
 return[
 list.length>1&&h.div.class('tour-choice').attrs({role:'group','aria-label':'Tours'}).children(list.map(t=>
 h.button.key(t.id).attrs({type:'button','aria-pressed':`${t.id===chosen}`}).on('click',tours.chooseTour(t.id)).children(h.b(t.title),h.small(t.about),h.small(about(t.stops))))),
 h.div.class('inspector-group').children(h.button.class('button primary wide tour-start').attr('type','button').on('click',tours.startTour()).children(Icon(h,Play,16),'Start tour')),
 h.details.class('panel-group').attr('open','').children(h.summary(Icon(h,ChevronDown,15),'Route'),
 h.ol.class('tour-route').children(stops.map((s,i)=>h.li.key(s.id).children(h.button.attr('type','button').on('click',tours.startTour(s.id)).children(
 h.span.class('tour-number').attr('aria-hidden','true').children(`${i+1}`),h.span(h.b(stopTitle(s,prefs.tourCrowd)),h.small(s.place))))))),
 PanelGroup(h,{title:'Look'},[
 Toggle(h,{label:'Day to night lighting',checked:prefs.tourLight,to:tourLight=>act.setPrefs({tourLight})}),
 Toggle(h,{label:'Fill the stands at the end',checked:prefs.tourCrowd,to:tourCrowd=>act.setPrefs({tourCrowd})})]),
 h.p.class('panel-note').children('The stops come from your current design. Parts it doesn’t have are left out. Your own lighting and crowd settings stay as they are.'),
 ]
}
/** Where a visitor stands at each stop. The last one is in the air. */
const onFoot=(stops:Stop[])=>stops.filter(s=>s.id!=='house').map((s,i)=>({id:s.id,n:i+1,at:tourPose(s,s.hold,1.6).position}))
/** Round the bowl between stops that are far apart, and straight on to the field. */
function path(points:Vector3[]){
 return points.flatMap((a,i)=>{
 const b=points[i+1]
 if(!b)return[a]
 const ra=Math.hypot(a.x,a.z),rb=Math.hypot(b.x,b.z),from=Math.atan2(a.z,a.x),turn=Math.atan2(Math.sin(Math.atan2(b.z,b.x)-from),Math.cos(Math.atan2(b.z,b.x)-from))
 const straight=i===points.length-2||Math.abs(turn)<.5
 return Array.from({length:straight?1:20},(_,j)=>{
 const t=j/20,r=ra+(rb-ra)*t
 return straight?a:new Vector3(r*Math.cos(from+turn*t),a.y+(b.y-a.y)*t,r*Math.sin(from+turn*t))
 })
 })
}
const routeOf=remember((stops:Stop[])=>{const places=onFoot(stops);return{places,line:path(places.map(p=>p.at))}})
const Crowded=part('TourCrowd',prefsStore,p=>p.tourCrowd)
export const TourRoute=Html.component({
 name:'TourRoute',model:Schema.Null,message:Action,reads:{editor:editorStore.shared,filled:Crowded,renders:Renders},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {stage}=runtime,stops=tourStops(h.reads.editor),{places,line}=routeOf(stops)
 if(!stage||!places.length)return h.text('')
 const w=stage.canvas.clientWidth,b=stage.canvas.clientHeight
 const screen=(v:Vector3)=>{const a=v.clone().project(stage.nav.camera);return{x:(a.x+1)*w/2,y:(1-a.y)*b/2,ahead:a.z>-1&&a.z<1}}
 const d=line.map(screen).filter(a=>a.ahead).map((a,i)=>(i?'L':'M')+a.x.toFixed(1)+' '+a.y.toFixed(1)).join('')
 return h.div.class('tour-pins').attrs({role:'group','aria-label':'Tour route'}).children(
 h.svg.attrs({width:`${w}`,height:`${b}`,'aria-hidden':'true'}).children(h.path.class('halo').attr('d',d),h.path.attr('d',d)),
 places.map(({id,n,at})=>{
 const a=screen(at),title=stopTitle(stops.find(s=>s.id===id)!,h.reads.filled)
 return a.ahead&&a.x>14&&a.x<w-14&&a.y>14&&a.y<b-14&&h.button.key(id).class('tour-pin').style({left:`${a.x}px`,top:`${a.y}px`})
 .attrs({type:'button','aria-label':'Start at stop '+n+', '+title,title:'Start at '+title}).on('click',tours.startTour(id)).children(`${n}`)
 }))
 },
})
const outline=(plan:Plan,depth:(part:typeof segments[number])=>number)=>'M'+segments.flatMap(part=>Array.from({length:9},(_,i)=>{const a=point(plan,part,i/8,depth(part));return (-a.z).toFixed(1)+' '+a.x.toFixed(1)})).join('L')+'Z'
const mapOf=remember((l:Layout,offset:number,stops:Stop[])=>{
 const {places:stands,line}=routeOf(stops),places=stands.map(s=>s.at)
 const back=(part:string)=>{const z=l.zones.find(z=>z.part===part)!;return z.decks.length?Math.max(z.back.d0,z.back.d1)+offset:2}
 return{places,line:line.map((a,i)=>(i?'L':'M')+(-a.z).toFixed(1)+' '+a.x.toFixed(1)).join(''),inner:outline(l.plan,()=>0),outer:outline(l.plan,back),reach:Math.max(l.radius,...places.flatMap(a=>[Math.abs(a.x),Math.abs(a.z)]))*1.08}
})
const Marker=Html.component({name:'TourMarker',props:Schema.Struct({reach:Schema.Number}),model:Schema.Null,message:Action,reads:{clock:tourClock.shared}}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {x,z,heading}=h.reads.clock,{reach}=h.props
 // The map puts north at the top, where x is negative.
 const fit=Math.min(1,reach*.94/Math.max(1,Math.abs(x),Math.abs(z))),r=reach*.06
 return h.g.class('you').attr('transform',`translate(${-z*fit} ${x*fit}) rotate(${heading})`).children(
 h.path.attrs({d:`M0 0L${r*8} ${-r*5.4}A${r*9.6} ${r*9.6} 0 0 1 ${r*8} ${r*5.4}Z`,fill:'url(#tour-sight)'}),h.circle.attr('r',`${r}`))
 },
})
const noRoute:Stop[]=[]
/** The field is to scale with the outline. Its long axis runs from west to east. */
function playingSurface<M>(h:Html.H<M>,e:Editor,r:number){
 const {length,width,kind}=e.project.sport,x=length/2,y=width/2
 const soccer=kind==='Soccer',basketball=kind.startsWith('Basketball')
 const area=Math.min(16.5,x*.38),half=Math.min(20.16,y*.62)
 const lines=[`M0 ${-y}V${y}`]
 if(soccer)for(const i of [-1,1])lines.push(`M${x*i} ${-half}h${-area*i}v${2*half}h${area*i}`)
 if(kind==='American football')for(const i of [-1,1])lines.push(`M${x*i*5/6} ${-y}V${y}`)
 return h.g.class('visit-field').attr('stroke-width',String(Math.min(r*.016,width/14))).children(
  h.rect.attrs(at({x:-x,y:-y,width:length,height:width,rx:kind==='Ice hockey'?width*.3:0})),
  !['Concert','Boxing','Custom'].includes(kind)&&h.path.attr('d',lines.join('')),
  (soccer||basketball)&&h.circle.attr('r',String(Math.min(y*.29,soccer?9.15:1.8))))
}
export const TourMap=<M>(h:Html.H<M>,e:Editor)=>{
 const {reach:r,...map}=mapOf(e.layout,e.project.facade.offset,e.visit?noRoute:tourStops(e))
 return h.div.class('float tour-map').children(h.svg.attrs({viewBox:[-r,-r,r*2,r*2].join(' '),role:'img','aria-label':'Your position in the stadium, north at the top','stroke-width':`${r/75}`}).children(
 h.defs(h.radialGradient.id('tour-sight').attrs(at({gradientUnits:'userSpaceOnUse',cx:0,cy:0,r:r*.58})).children(h.stop.attrs({'stop-color':'var(--accent)','stop-opacity':'.6'}),h.stop.attrs({offset:'1','stop-color':'var(--accent)','stop-opacity':'0'}))),
 h.path.class('bowl').attr('d',map.outer),h.path.class('floor').attr('d',map.inner),
 e.visit&&!e.project.hidden.includes('pitch')&&!e.layout.event.active&&playingSurface(h,e,r),
 h.path.class('way').attrs({d:map.line,'stroke-dasharray':`0 ${r/22}`}),
 map.places.map((a,i)=>h.circle.key(`${i}`).attrs(at({cx:-a.z,cy:a.x,r:r*.032}))),
 Marker(h,{props:{reach:r}})))
}
export const Progress=Html.component({name:'TourProgress',model:Schema.Null,message:Action,reads:{share:part('TourShare',tourClock,c=>c.share)}}).make({
 init:()=>null,update:acting,view:h=>h.b.style({width:h.reads.share*100+'%'}),
})
export const MovePad=<M>(h:Html.H<M|Action>,fly=false,step=1.6)=>h.div.class('float dpad').attrs({role:'group','aria-label':'Movement pad'}).children(
 IconButton(h,'Move forward',Icon(h,ArrowUp,17)).on('click',act.command('move',{z:step})),
 IconButton(h,'Move left',Icon(h,ArrowLeft,17)).on('click',act.command('move',{x:-step})),
 IconButton(h,'Move back',Icon(h,ArrowDown,17)).on('click',act.command('move',{z:-step})),
 IconButton(h,'Move right',Icon(h,ArrowRight,17)).on('click',act.command('move',{x:step})),
 fly&&[IconButton(h,'Ascend',Icon(h,Plus,17)).on('click',act.command('move',{y:3})),IconButton(h,'Descend',Icon(h,Minus,17)).on('click',act.command('move',{y:-3}))])

/** Shown to a visitor who has walked up to a lift: which floor its car is at, and the way up and down from there. */
export const LiftPad=Html.component({name:'LiftPad',model:Schema.Null,message:Action,reads:{lift:part('Lift',walkStore,w=>w.lift)}}).make({
 init:()=>null,update:acting,
 view:h=>{
  const lift=h.reads.lift
  return !lift?h.text(''):h.div.class('float lift-pad').attrs({role:'group','aria-label':'Lift'}).children(
   h.span.attrs({'aria-live':'polite'}).children('Lift · Floor '+(lift.stop+1)+' of '+lift.stops),
   IconButton(h,'Lift up',Icon(h,ChevronUp,17)).disabled(lift.stop>=lift.stops-1).on('click',act.command('ride',{y:1})),
   IconButton(h,'Lift down',Icon(h,ChevronDown,17)).disabled(lift.stop<1).on('click',act.command('ride',{y:-1})))
 },
})

/** Puts the focus on the play button for the length of the tour, and fades the last view out where the tour jumps. */
const Playing=Mount.make('PlayTour',{},(el:HTMLElement)=>Effect.acquireRelease(Effect.sync(()=>{
 const focus=()=>el.querySelector<HTMLElement>('.tour-play')?.focus({preventScroll:true})
 focus()
 // WebKit gives the surrounding viewport focus on mouse down, even when
 // Pause already has it. Keep the same control ready for Space or Enter.
 const press=(event:MouseEvent)=>{if(event.target instanceof Element&&event.target.closest('.tour-play'))focus()}
 el.addEventListener('click',press)
 const fade=(still:HTMLCanvasElement)=>{
 for(const ended of ['animationend','animationcancel'])still.addEventListener(ended,()=>still.remove())
 el.querySelector('.tour-fade')?.replaceChildren(still)
 }
 runtime.onCut=fade
 return ()=>{
  el.removeEventListener('click',press)
  if(runtime.onCut===fade)runtime.onCut=undefined
  requestAnimationFrame(()=>document.querySelector<HTMLElement>('.tour-start,.tour-start-float')?.focus({preventScroll:true}))
 }
}),end=>Effect.sync(end)).pipe(Effect.as(Component.noop)))
const PlayerMessage=UiSchema.TaggedEnum({...Acting,Folded:{folded:Schema.Boolean}})
export const TourPlayer=Html.component({
 name:'TourPlayer',
 /** Folded down to the stop's name so the view is clear. Stays folded from stop to stop. */
 model:Schema.Struct({folded:Schema.Boolean}),message:PlayerMessage,reads:{editor:editorStore.shared,prefs:prefsStore.shared},
}).make({
 init:()=>({folded:false}),
 update:{Act:acting,Folded:($,{folded})=>$.set({folded})},
 view:(h,{folded})=>{
 const e=h.reads.editor,{units,tourCrowd:filled}=h.reads.prefs,stops=tourStops(e),here=stops.findIndex(s=>s.id===e.tour?.stop),stop=stops[here]
 if(!stop)return h.text('')
 const phase=e.tour!.phase,list=toursFor(e)
 const [label,icon]=phase==='playing'?['Pause',Icon(h,Pause,17)] as const:phase==='done'?['Play again',Icon(h,RotateCcw,17,'lucide-rotate-ccw')] as const:['Play',Icon(h,Play,17)] as const
 return h.section.class('tour').attr('aria-label','Stadium tour').onMount(Playing()).children(
 h.div.class('tour-fade').attr('aria-hidden','true'),
 h.div.class('tour-top').children(h.button.class('float tour-end').attr('type','button').on('click',tours.endTour()).children(Icon(h,X,17),'End tour'),
 list.length>1&&h.select.class('float tour-pick').attr('aria-label','Choose a tour').value(tourPlan(e).id).on('change',({value})=>tours.chooseTour(value as TourId)).children(list.map(t=>h.option.key(t.id).attr('value',t.id).children(t.title)))),
 TourMap(h,e),
 phase==='looking'?[
 MovePad(h),LiftPad(h,{}),
 h.div.class('float tour-free').children(h.span('Drag to look. Use the arrows or W, A, S and D to walk.'),h.button.class('button primary').attr('type','button').on('click',tours.toggleTour()).children(Icon(h,Play,16),'Resume tour')),
 ]:folded?h.div.key('folded').class('tour-card folded').children(
 h.div.attrs({'aria-live':'polite','aria-atomic':'true'}).children(h.h1(stopTitle(stop,filled))),
 IconButton(h,'Show details',Icon(h,ChevronUp,18),'tour-fold').attr('aria-expanded','false').on('click',PlayerMessage.Folded({folded:false})),
 ):h.div.key('card').class('tour-card').children(
 IconButton(h,'Hide details',Icon(h,ChevronDown,18),'tour-fold').attr('aria-expanded','true').on('click',PlayerMessage.Folded({folded:true})),
 h.div.attrs({'aria-live':'polite','aria-atomic':'true'}).children(h.p.class('tour-place').children(stop.place),h.h1(stopTitle(stop,filled)),h.p.class('tour-line').children(stop.line)),
 h.dl(stop.facts.map(([name,value])=>h.div.key(name).children(h.dt(name),h.dd(typeof value==='number'?lengthText(value,units):value)))),
 h.div.class('actions').children(h.button.class('button').attr('type','button').on('click',tours.lookAround()).children(Icon(h,Move,16),'Look around'),h.button.class('button').attr('type','button').on('click',tours.editStop()).children(Icon(h,Pencil,15),stop.edit))),
 h.div.class('float tour-bar').children(
 h.div.class('tour-controls').children(
 IconButton(h,'Previous stop',Icon(h,ChevronLeft,18)).disabled(here===0).on('click',tours.stepTour(-1)),
 h.button.class('tour-play').attrs({type:'button','aria-label':label,title:label}).on('click',tours.toggleTour()).children(icon),
 IconButton(h,'Next stop',Icon(h,ChevronRight,18)).disabled(here===stops.length-1).on('click',tours.stepTour(1))),
 h.div.class('tour-rail').attrs({role:'group','aria-label':'Stops'}).children(stops.map((s,i)=>h.button.key(s.id).class(i<here&&'seen').attrs({type:'button','aria-current':i===here?'step':undefined,'aria-label':stopTitle(s,filled)}).on('click',tours.goToStop(s.id)).children(
 h.i.attr('aria-hidden','true').children(i===here&&Progress(h,{})),h.span(stopTitle(s,filled))))),
 h.span.class('tour-count mono').children(`${here+1} / ${stops.length}`)))
 },
})
