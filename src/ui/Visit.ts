import {Effect,Schema} from 'effect'
import {UiSchema} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {ArrowLeft,ArrowRight,BookmarkPlus,Check,ChevronLeft,ChevronRight,Compass,LocateFixed,Map,MapPin,Save,Upload} from 'lucide'
import {act,acting,Acting,Action,actions} from '../app/actions'
import {part} from '../app/registry'
import {launch} from '../app/runtime'
import {adjustSite,camera,command,current,edit,editorStore,fmt,metricsStore,notify,problem,set,setSeat,workspace,type Editor} from '../app/store'
import {findDeck,getSeat,middleSeat} from '../engine/layout'
import {attempt,attemptAsync,fail} from '../model/problem'
import {cityLocation,cityNames,lights,neighborhoods,scopedName,tierKey,viewNames,type Location,type Target} from '../model/project'
import {attribution,importMap,siteKey,siteWith,type SiteConfig} from '../site/data'
import {pickFile} from '../storage/files'
import {Button,Numeric,PanelGroup,Select,Toggle} from './controls'
import {Icon} from './icons'
import {PlacementMap} from './PlacementMap'
import {lengthText,type Preferences} from './preferences'
import {LightingEditor} from './Systems'
import {TourPanel} from './Tour'
import {visits} from './StadiumVisit'

type H=Html.H<Action>
const pickMap=Effect.gen(function*(){
 const file=yield* pickFile('.geojson,application/geo+json,application/json,.json')
 if(!file)return
 if(file.size>4_000_000)return yield* fail('Use an area under 4 MB.')
 const raw=yield* attemptAsync(()=>file.text())
 yield* attempt(()=>importMap(raw))
 return{raw,name:file.name}
})
/** The preview tries places out. The design keeps the site it was given until one is saved with it. */
const site=actions('site',{
 choose(kind:Location,preview:boolean){
 const e=current(),source=preview?e.site:e.project.site
 const change=(v:SiteConfig)=>{
 if(preview){
 adjustSite(v)
 set({fadeCity:false})
 command('site')
 }else edit('Set environment',p=>p.site=v,false)
 }
 if(kind==='Custom map')launch(Effect.match(pickMap,{onFailure:problem,onSuccess:map=>{
 if(!map)return
 change({...siteWith(kind,source),custom:map.raw})
 notify('Loaded '+map.name+' on this device.')
 }}))
 else change(siteWith(kind,source))
 },
 adjust(values:Partial<SiteConfig>,preview:boolean){
 if(preview)adjustSite(values)
 else edit('Environment settings',p=>Object.assign(p.site,values))
 },
 save(){
 const saved={...current().site}
 if(saved.kind!=='Custom map')delete saved.custom
 edit('Save site with project',p=>p.site=saved,false)
 notify('Site applied to the project.')
 },
 open(){
 const {project}=current()
 if(project.site.kind!=='Studio')adjustSite(project.site)
 workspace('Site preview')
 },
})
const Surroundings=part('Surroundings',metricsStore,({siteId,cityStats,cityLoading,cityError,mapCenter})=>({siteId,cityStats,cityLoading,cityError,mapCenter}))
const SiteMessage=UiSchema.TaggedEnum({...Acting,Expanded:{}})
export const SiteEditor=Html.component({
 name:'SiteEditor',props:Schema.Struct({preview:Schema.Boolean}),model:Schema.Struct({more:Schema.Boolean}),message:SiteMessage,
 reads:{editor:editorStore.shared,around:Surroundings},
}).make({
 init:()=>({more:false}),
 update:{Act:acting,Expanded:$=>({more:!$.model.more})},
 view:(h,{more})=>{
 const {editor:e,around}=h.reads,{preview}=h.props,s=preview?e.site:e.project.site
 const fresh=around.siteId===siteKey(s),stats=fresh?around.cityStats:undefined
 const real=cityLocation(s.kind),mapped=real||s.kind==='Custom map'
 const change=(values:Partial<SiteConfig>)=>site.adjust(values,preview)
 const state=e.view!=='Model'?'Open the model to see surrounding buildings.':!fresh||around.cityLoading?'Loading local map…':around.cityError||(!stats?'':fmt(stats.buildings)+(stats.buildings===1?' building shown. ':' buildings shown. ')+fmt(stats.omitted)+' omitted to clear the venue. '+fmt(stats.estimated)+' heights estimated.')
 return h.div(
 h.div.class('inspector-group site-chooser').children(
 h.h3('City examples'),
 h.div.class('city-list').children(
 cityNames.map(name=>Button(h,'',Icon(h,s.kind===name?Check:MapPin,14),name).key(name).attr('aria-pressed',`${s.kind===name}`).on('click',site.choose(name,preview))),
 Button(h,'',Icon(h,Upload,14),'GeoJSON').key('Custom map').attrs({'aria-pressed':`${s.kind==='Custom map'}`,title:'Open local GeoJSON'}).on('click',site.choose('Custom map',preview))),
 mapped&&[
 PlacementMap(h,{props:{site:s},onEmit:{Placed:({to})=>change(to)}}),
 h.div.class('between map-center').children(
 h.span.class('mono').children(fresh&&around.mapCenter||s.kind),
 h.button.attr('aria-label','Recenter map').on('click',change({east:0,south:0,rotation:0})).children(Icon(h,LocateFixed,16))),
 h.p.class('help').attr('role','status').children(state),
 real&&h.a.class('help').attrs({href:import.meta.env.BASE_URL+'context/NOTICE.txt',rel:'noreferrer',target:'_blank'}).children(attribution)]),
 PanelGroup(h,{title:'Illustrative settings',open:!mapped},[
 h.div.class('scene-choices').children(neighborhoods.filter(k=>!preview||k!=='Studio').map(k=>Button(h,'',k).key(k).attr('aria-pressed',`${s.kind===k}`).on('click',site.choose(k,preview))))]),
 s.kind!=='Studio'&&PanelGroup(h,{title:'Placement'},[
 Numeric(h,{label:'Rotation',value:s.rotation,min:0,max:360,step:1,unit:'°',slider:true,to:rotation=>change({rotation})}),
 ...mapped?[
 Numeric(h,{label:'East',value:s.east,min:-720,max:720,step:1,unit:'m',slider:true,to:east=>change({east})}),
 Numeric(h,{label:'North',value:-s.south,min:-720,max:720,step:1,unit:'m',slider:true,to:v=>change({south:-v})}),
 ]:[Numeric(h,{label:'Height scale',value:s.scale,unit:'%',min:.4,max:2,step:.05,slider:true,to:scale=>change({scale})})],
 Toggle(h,{label:'Street details',checked:s.details,hint:'Illustrative scale figures and forecourt details at standard and fine quality',to:details=>change({details})}),
 preview&&Toggle(h,{label:'Fade near buildings',checked:e.fadeCity,to:fadeCity=>act.set({fadeCity})}),
 preview&&Select(h,{label:'Lighting',value:e.siteMood,items:lights,to:siteMood=>act.set({siteMood})}),
 Button(h,'line-action',Icon(h,Compass,16),(more?'Fewer':'More')+' settings').attr('aria-expanded',`${more}`).on('click',SiteMessage.Expanded()),
 more&&Numeric(h,{label:mapped?'Buildings shown':'Density',value:s.density,unit:'%',min:0,max:1,step:.01,slider:true,to:density=>change({density})}),
 more&&Numeric(h,{label:'Site seed',value:s.seed,min:1,max:2147483646,to:seed=>change({seed})})]),
 h.div.class('inspector-group').children(
 preview?Button(h,'button primary wide',Icon(h,Save,16),'Use this site in Design').on('click',site.save()):Button(h,'button wide',Icon(h,Map,16),'Open site preview').on('click',site.open()),
 h.p.class('help').children((preview?'Trying locations leaves your design unchanged. ':'')+'Terrain is flat. Windows, street details and heights without source data are illustrative. Land ownership, grades and zoning need independent review.')))
 },
})

const seats=actions('seat',{
 tier(target:Target){
 const deck=findDeck(current().layout,target),seat=deck&&middleSeat(deck)
 if(seat)setSeat(seat)
 },
 view(name:string){const view=viewNames.find(n=>n===name);if(view)camera(view)},
})
const SeatStepper=(h:H,e:Editor,unit:Preferences['units'])=>{
 const {seat:k,layout:l,project:p}=e
 const d=k?findDeck(l,tierKey(k.part,k.level)):undefined,seat=k&&getSeat(p,l,k)
 if(!seat||!k||!d)return h.div.class('inspector-group').children(Button(h,'button','Choose available seat').on('click',act.changeTool('Seat')))
 const row=d.rows[k.row],{clearance}=row
 const steps=[['section','Section',seat.section,d.bySection.length],['row','Row',k.row,d.rows.length],['index','Seat',k.index,row.count]] as const
 return PanelGroup(h,{title:'Spectator position'},[
 Select(h,{label:'Tier',value:tierKey(seat.part,seat.level),items:l.decks.filter(d=>d.count).map(d=>({value:d.key,label:scopedName(p,d.part)+' · '+scopedName(p,d.key)})),to:seats.tier}),
 h.div.class('step-rack').children(steps.map(([axis,label,at,count])=>h.div.key(axis).class('between visit-step').children(
 h.span(label),
 h.div(
 h.button.attr('aria-label','Previous '+label.toLowerCase()).disabled(at===0).on('click',act.stepSeat(axis,-1)).children(axis==='section'?Icon(h,ArrowLeft,15):Icon(h,ChevronLeft,16)),
 h.span.class('mono').children(`${at+1}`),
 h.button.attr('aria-label','Next '+label.toLowerCase()).disabled(at>=count-1).on('click',act.stepSeat(axis,1)).children(axis==='section'?Icon(h,ArrowRight,15):Icon(h,ChevronRight,16)))))),
 Numeric(h,{label:'Seated eye',value:e.seatHeight,min:.8,max:1.9,unit:'m',step:.01,to:seatHeight=>act.set({seatHeight})}),
 h.div.class('sub-info between').children(h.span('To field center'),h.strong(lengthText(Math.hypot(seat.pos.x,seat.pos.z,seat.pos.y+e.seatHeight),unit))),
 h.div.class('sub-info between').children(h.span('Design clearance'),h.strong(isFinite(clearance)?Math.round(clearance)+' mm':'First row')),
 Button(h,'button wide','Pick another seat').on('click',act.all(act.set({tool:'Orbit',selecting:true}),act.command('fit')))])
}
/** The camera's own angle, which the model changes too as it zooms. */
const FieldOfView=Html.component({
 name:'FieldOfView',model:Schema.Null,message:Action,reads:{fov:part('Fov',metricsStore,m=>Math.round(m.stats.fov)),flat:part('Flat',metricsStore,m=>m.stats.projection)},
}).make({
 init:()=>null,update:acting,
 view:h=>Numeric(h,{label:'Field of view',value:h.reads.fov,min:12,max:110,step:1,unit:'°',slider:true,disabled:h.reads.flat,to:x=>act.command('fov',{x})}),
})
const choose='Choose a view'
export const VisitEditor=(h:H,e:Editor,prefs:Preferences)=>e.tool==='Tour'?TourPanel(h,e,prefs):[
 e.tool!=='Orbit'&&h.div.class('inspector-group').children(Button(h,'button primary wide visit-inspector',Icon(h,Compass,16),'Visit stadium').on('click',visits.startVisit())),
 e.tool==='Seat'&&SeatStepper(h,e,prefs.units),
 PanelGroup(h,{title:'Camera'},[
 Select(h,{label:'Viewpoint',value:choose,items:[choose,...viewNames.filter(k=>k==='Players’ tunnel'?Object.values(e.layout.walks).some(w=>!!w.players):k==='Entrance hall'?Object.values(e.layout.walks).some(w=>w.gates.length):k!=='Section')] as string[],to:seats.view}),
 e.tool==='Walk'&&Numeric(h,{label:'Eye height',unit:'m',min:1,max:2.4,step:.01,value:e.eye,to:eye=>act.set({eye})}),
 ['Fly','Walk'].includes(e.tool)&&Numeric(h,{label:'Move speed',min:.5,max:30,value:e.speed,step:.5,unit:'m/s',to:speed=>act.set({speed})}),
 FieldOfView(h,{}),
 Button(h,'button wide',Icon(h,BookmarkPlus,16),'Saved cameras').on('click',act.dialog('cameras'))]),
 e.tool!=='Orbit'&&PanelGroup(h,{title:'From inside'},[
 Toggle(h,{label:'Location map',checked:prefs.mapInside,to:mapInside=>act.setPrefs({mapInside})}),
 Toggle(h,{label:'Sky in place of a studio backdrop',checked:prefs.skyInside,to:skyInside=>act.setPrefs({skyInside})})]),
 LightingEditor(h,e),
 h.p.class('panel-note').children(e.tool==='Orbit'?'Drag to move, as on a map. Right drag to turn and tilt. On a touch screen, pinch to zoom, twist to turn and slide two fingers up or down to tilt. Select a stand’s seats to take a seat.':e.tool==='Seat'?'Drag or press the arrow keys to look around. Hold Shift with the arrows to change seats.':'Drag to look. Move with W, A, S and D. '+(e.tool==='Fly'?'Use Q and E to descend and rise.':'The walk tool follows floors and steps, and stops at walls and rails. Stand on an escalator to be carried. At a lift, press Page Up or Page Down to ride it.')),
]
