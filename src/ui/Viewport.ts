import {Effect,Schema,Stream} from 'effect'
import {Component,Mount,type View} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {Armchair,ArrowLeft,ArrowRight,Box,Camera,CircleAlert,CircleCheck,Combine,Expand,Eye,Focus,Footprints,Grid2x2,Layers,MapPinned,Minus,MousePointer2,Orbit,PanelRightOpen,PenTool,Plane,Play,Plus,Route,Scan,Scissors,SlidersHorizontal,SquareDashed,Sun,View as ViewIcon,X} from 'lucide'
import {act,acting,Action} from '../app/actions'
import type {MenuItem} from '../app/menus'
import {part} from '../app/registry'
import {isBackdrop,lightInside,roams} from '../app/roam'
import {active,cuts,editorStore,filters,fmt,metricsStore,set,type Editor,type Metrics} from '../app/store'
import {getSeat,seatsIn} from '../engine/layout'
import {seatSection} from '../geometry/naming'
import {cityLocation,lights,scopedName,tierKey,viewNames,views,visualModes} from '../model/project'
import {activeSite,runtime,Stage} from '../render/stage'
import {attribution} from '../site/data'
import {ExplodedSettings,LayerPins} from './Assembly'
import {IconButton,Numeric,SegmentButtons,Toggle} from './controls'
import {LeftTrigger} from './Header'
import {Icon} from './icons'
import {Dropdown,MenuButton} from './menu'
import {lengthText,Units,type Access,type Preferences} from './preferences'
import {at} from './profiles'
import {LiftPad,MovePad,TourMap,TourPlayer,TourRoute,tours} from './Tour'
import {StadiumVisit,VisitLaunch} from './StadiumVisit'

/** Draws the model for as long as its canvas is on the page. Without WebGL 2 the drawings still work. */
const ShowStage=Mount.make('ShowStage',{args:{dark:Schema.Boolean,reduce:Schema.Boolean}},(canvas:HTMLCanvasElement,_,changes)=>Effect.gen(function*(){
 yield* Effect.acquireRelease(Effect.sync(()=>{
 try{runtime.stage=new Stage(canvas)}catch(err){
 console.warn('3D graphics unavailable',err)
 metricsStore.setState({webgl:'fallback'})
 set({view:'Plan',workspace:'Design'})
 }
 }),()=>Effect.sync(()=>{runtime.stage?.dispose();runtime.stage=undefined}))
 yield* Stream.runForEach(changes,({dark,reduce})=>Effect.sync(()=>runtime.stage?.appearance(dark,reduce)))
 return Component.noop
}))
const StageCanvas=(h:Html.H<Action>,{view}:Editor,{dark,reduce}:Access)=>
 h.canvas.key('canvas').class('scene-canvas',view==='Mosaic'?'art-camera':view==='Shape'&&'shape-camera').attrs({hidden:['Model','Shape','Mosaic'].includes(view)?undefined:'',role:'application','aria-label':'Interactive stadium model','aria-describedby':'canvas-help',tabindex:'0'}).onMount(ShowStage({dark,reduce}))

const Chevron=<M>(h:Html.H<M>)=>h.svg.attrs({width:'12',height:'12',viewBox:'0 0 12 12','aria-hidden':'true'}).children(
 h.path.attrs({d:'m2.8 4.3 3.2 3.3 3.2-3.3',stroke:'currentColor',fill:'none','stroke-width':'1.45','stroke-linecap':'round','stroke-linejoin':'round'}))
/** The light over the model, which a site preview has its own of. */
const lightOf=(e:Editor)=>e.workspace==='Site preview'?e.siteMood:lightInside(e)
const setLight=(e:Editor,preset:typeof lights[number])=>{
 if(e.workspace==='Site preview')return act.set({siteMood:preset})
 const change=act.change('Lighting preset','lighting',{preset})
 // Asked for by name, a backdrop is shown inside too.
 return roams(e)&&isBackdrop(preset)?act.all(act.setPrefs({skyInside:false}),change):change
}
const CompactViewMenu=(h:Html.H<Action>,e:Editor)=>{
 const items:MenuItem[]=[
 {label:'Present',icon:Expand,action:act.set({full:true})},
 {label:'Take a picture',icon:Camera,action:act.dialog('shot')},
 ...lights.map((preset,i)=>({label:preset,separator:!i,checked:lightOf(e)===preset,icon:Sun,action:setLight(e,preset)})),
 ...e.workspace==='Design'?visualModes.map((visual,i)=>({label:visual,separator:!i,checked:e.visual===visual,icon:ViewIcon,action:act.set({visual})})):[],
 ]
 return h.div.key('compact').class('float compact-settings').children(MenuButton(h,{label:'View options',align:'end',items,width:203},[Icon(h,SlidersHorizontal,17)]))
}
const CameraMenu=Html.component({
 name:'CameraMenu',props:Schema.Struct({design:Schema.Boolean,players:Schema.Boolean,entry:Schema.Boolean}),model:Schema.Null,message:Action,reads:{flat:part('Projection',metricsStore,m=>m.stats.projection)},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {flat}=h.reads,name=flat?'Orthographic':'Perspective'
 const items:MenuItem[]=[
 ...[false,true].map(projection=>({label:projection?'Orthographic':'Perspective',checked:flat===projection,action:flat===projection?act.all():act.set({projection,command:{type:'projection'}})})),
 ...viewNames.filter(k=>k==='Players’ tunnel'?h.props.players:k==='Entrance hall'?h.props.entry:h.props.design||k!=='Section').map((k,i)=>({label:k,action:act.camera(k),separator:!i})),
 {label:'Saved cameras',separator:true,action:act.dialog('cameras')},
 ]
 return h.div.class('float').children(MenuButton(h,{key:'camera',label:'Camera and projection · '+name,className:'drop',items,width:214},[Icon(h,Box,16),h.span.class('projection-name').children(name),Chevron(h)]))
 },
})
const CompassDial=Html.component({name:'CompassDial',model:Schema.Null,message:Action,reads:{north:part('North',metricsStore,m=>m.stats.north)}}).make({
 init:()=>null,update:acting,
 view:h=>{
 const top=Math.round((h.reads.north-90)*100)/100
 return h.button.class('compass-dial').attrs({type:'button','aria-label':'Top view',title:'Top view'}).on('click',act.camera('Top')).children(
 h.svg.attrs({viewBox:'0 0 72 72',width:'66',height:'66','aria-hidden':'true'}).children(
 h.circle.attrs({cx:'36',cy:'36',r:'25',fill:'var(--panel)','fill-opacity':'.79',stroke:'var(--stroke)'}),
 h.g.attr('transform',`rotate(${top} 36 36)`).children(
 Array.from({length:24},(_,i)=>h.path.key(`${i}`).attrs(at({d:i%6===0?'M36 13v4':'M36 13v2',transform:`rotate(${15*i} 36 36)`,stroke:'currentColor','stroke-opacity':i%6===0?.9:.47}))),
 h.path.attrs({d:'M36 19L30.5 36L36 33L41.5 36Z',fill:'var(--accent)'}),
 h.path.attrs({d:'M36 53L30.5 36L36 39L41.5 36Z',fill:'var(--quiet)'})),
 h.svgText.attrs(at({x:36+30*Math.sin(top*Math.PI/180),y:39-30*Math.cos(top*Math.PI/180),fill:'currentColor','font-size':10,'font-weight':650,'text-anchor':'middle'})).children('N')))
 },
})
const Scale=Html.component({name:'Scale',model:Schema.Null,message:Action,reads:{scale:part('Scale',metricsStore,m=>m.stats.scale),unit:Units}}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {scale,unit}=h.reads,k=scale*(unit==='ft'?.3048:1)
 const width=[.05,.1,.25,.5,1,2,5,10,20,25,50,100,200,500,1000,2000].filter(x=>x*k<=88).at(-1)??.05
 return h.div.class('scale-line').attr('aria-hidden','true').children(h.span(`${width} ${unit}`),h.i.style({width:`${Math.max(10,width*k)}px`}))
 },
})
const ModeTools=(h:Html.H<Action>,e:Editor,{grid}:Preferences)=>{
 const cutaway=e.visual==='Cutaway'
 return h.div.key('tools').class('float tool-strip').children(
 Dropdown(h,{label:'Selection filter',value:e.filter,items:filters,to:filter=>act.set({filter}),className:'icon-button'+(e.filter!=='Component'?' is-on':''),width:171},[Icon(h,MousePointer2,17),h.span.class('corner-arrow')]),
 IconButton(h,'Grid',Icon(h,Grid2x2,16)).attr('aria-pressed',`${grid}`).on('click',act.setPrefs({grid:!grid})),
 IconButton(h,'Section cut',Icon(h,Scissors,16)).attr('aria-pressed',`${cutaway}`).on('click',act.set({visual:cutaway?'Realistic':'Cutaway'})),
 IconButton(h,'Frame selection',Icon(h,Focus,17)).on('click',act.command('focus')))
}
const CutControls=(h:Html.H<Action>,{cut:c}:Editor)=>h.div.key('cut').class('float cut-strip').children(
 h.div.class('between').children(Dropdown(h,{label:'Cut type',items:cuts,value:c.type,to:type=>act.set({cut:{...c,type}})}),
 IconButton(h,'Close cut',Icon(h,X,16)).on('click',act.set({visual:'Realistic'}))),
 c.type!=='Horizontal'&&Numeric(h,{label:'Angle',min:0,max:360,value:c.angle,slider:true,unit:'°',to:angle=>act.set({cut:{...c,angle}})}),
 Numeric(h,{label:'Offset',min:-.5,max:.5,step:.01,value:c.offset,slider:true,unit:'%',to:offset=>act.set({cut:{...c,offset}})}),
 Toggle(h,{label:'Reverse',checked:c.invert,to:invert=>act.set({cut:{...c,invert}})}))
const ExplorePrompts=(h:Html.H<Action>,e:Editor,properties:boolean)=>{
 const k=e.seat,s=k&&getSeat(e.project,e.layout,k)
 if(e.tool==='Seat'&&k&&s)return h.div.key('seat').class('float seat-float').children(
 IconButton(h,'Move one seat left',Icon(h,ArrowLeft,16)).disabled(k.index<1).on('click',act.stepSeat('index',-1)),
 h.button.class('seat-id').attr('type','button').on('click',act.openPanel('properties',true)).children(
 h.span(`${scopedName(e.project,k.part)} · ${scopedName(e.project,tierKey(k.part,k.level))}`),
 h.strong(`Section ${seatSection(e.project,e.layout,k,s.section)} · Row ${k.row+1} · Seat ${k.index+1}`)),
 IconButton(h,'Move one seat right',Icon(h,ArrowRight,16)).on('click',act.stepSeat('index',1)))
 if(e.tool==='Orbit')return e.selecting?h.div.key('hint').class('visit-hint').children('Choose a seat in the bowl'):h.div.key('entry').class('visit-entry').children(VisitLaunch(h),h.span('Or select a seat in the bowl'))
 if(e.tool==='Tour')return !properties&&h.button.key('start').class('float tour-start-float').attr('type','button').on('click',tours.startTour()).children(Icon(h,Play,16),'Start tour')
 return MovePad(h,e.tool==='Fly')
}
const viewIcons={Model:Box,Shape:PenTool,Plan:SquareDashed,Section:Combine,Mosaic:Grid2x2}
const visitTools=[['Orbit',Orbit],['Walk',Footprints],['Fly',Plane],['Seat',Armchair],['Tour',Route]] as const
const siteCameras={Aerial:'Aerial',Street:'Entrance',Top:'Top'} as const

/** What stands over the model or the drawing: the view, its tools and the cameras. */
const Tools=(h:Html.H<Action>,e:Editor,ready:boolean,prefs:Preferences)=>{
 const p=e.project,desk=e.mode==='desktop',phone=e.mode==='phone',design=e.workspace==='Design',site=e.workspace==='Site preview',visit=e.workspace==='Explore'
 const properties=desk?e.panels.properties:e.compactPanel==='properties',tree=desk?e.panels.project:e.compactPanel==='project'
 const model=e.view==='Model',overview=!visit||e.tool==='Orbit'||e.tool==='Tour'
 const aimed=e.command?.type==='camera'?e.command.name:undefined
 return[
 h.div.key('view').class('view-top').children(
 h.div.class('float-group').children(
 design&&!phone&&!tree&&h.div.key('tree').class('float').children(LeftTrigger(h,e)),
 design?SegmentButtons(h,{label:'Design view',className:'view-pills float',items:views.map(value=>({value,label:value,icon:Icon(h,viewIcons[value],value==='Mosaic'?15:16),disabled:value==='Model'&&!ready})),value:e.view,to:act.goView})
 :h.button.key('back').class('float back-design').attr('type','button').on('click',act.workspace('Design')).children(Icon(h,ArrowLeft,16),h.span('Design'))),
 h.div.class('float-group end').children(
 e.view==='Shape'&&ready&&h.button.key('inside').class('float see-inside').attrs({type:'button','aria-pressed':`${e.shape.inside}`,title:'Take the roof off the model'}).on('click',act.set({shape:{...e.shape,inside:!e.shape.inside}})).children(Icon(h,Eye,16),h.span('See inside')),
 model&&CompactViewMenu(h,e),
 model&&h.div.key('settings').class('float scene-settings').children(
 design&&Dropdown(h,{label:'Display style',value:e.visual,items:visualModes,align:'end',className:'icon-button'+(e.visual!=='Realistic'?' is-on':''),to:visual=>act.set({visual})},[Icon(h,ViewIcon,17)]),
 Dropdown(h,{label:'Lighting setting',items:lights,value:lightOf(e),to:preset=>setLight(e,preset),className:'drop mood',align:'end'},[Icon(h,Sun,17),h.span(lightOf(e)),Chevron(h)]),
 IconButton(h,'Present',Icon(h,Expand,16)).on('click',act.set({full:true}))),
 !properties&&!phone&&h.div.key('properties').class('float').children(IconButton(h,'Open properties',Icon(h,PanelRightOpen,17)).on('click',act.openPanel('properties',true))))),
 ...model?[
 design&&ModeTools(h,e,prefs),
 design&&e.visual==='Cutaway'&&CutControls(h,e),
 design&&e.isolate.length>0&&h.button.key('isolated').class('float isolation-note').attr('type','button').on('click',act.all(act.reveal(),act.command('fit'))).children('Isolated · Show all ',Icon(h,X,14)),
 design&&e.filter!=='Component'&&h.button.key('filter').class('float filter-note').on('click',act.set({filter:'Component'})).children(`${e.filter} selection `,Icon(h,X,14)),
 overview&&CompassDial(h,{}),
 visit&&!overview&&prefs.mapInside&&h.div.key('where').class('roam-map').children(TourMap(h,e)),
 visit&&ExplorePrompts(h,e,properties),
 visit&&e.tool==='Walk'&&LiftPad(h,{}),
 visit&&e.tool==='Tour'&&TourRoute(h,{}),
 site&&h.button.key('location').class('float location-chip').attr('type','button').on('click',act.openPanel('properties',true)).children(Icon(h,MapPinned,16),e.site.kind),
 h.div.key('bottom').class('view-bottom').children(
 h.div.class('view-camera').children(overview&&[Scale(h,{}),CameraMenu(h,{props:{design,players:Object.values(e.layout.walks).some(w=>!!w.players),entry:Object.values(e.layout.walks).some(w=>w.gates.length)}})]),
 design?SegmentButtons(h,{className:'float model-switch',label:'Assembly',items:[{value:'built',label:'Assembled',icon:Icon(h,Box,16)},{value:'apart',label:'Exploded',icon:Icon(h,Layers,16)}],value:e.exploded?'apart':'built',to:v=>act.setExplosion(v==='apart')})
 :visit?SegmentButtons(h,{className:'float model-switch explore-tools',label:'Navigation mode',items:visitTools.map(([value,icon])=>({value,label:value,icon:Icon(h,icon,16)})),value:e.tool,to:act.changeTool})
 :SegmentButtons(h,{className:'float model-switch site-tools',label:'Site camera',value:aimed==='Top'?'Top':aimed==='Entrance'?'Street':'Aerial',items:['Aerial','Street','Top'],to:v=>act.camera(siteCameras[v])}),
 h.div.class('float zoom-tools').children(
 IconButton(h,'Zoom out',Icon(h,Minus,15)).on('click',act.command('zoom',{x:.8})),
 IconButton(h,'Frame stadium',Icon(h,Scan,17)).on('click',overview?act.command('fit'):act.changeTool('Orbit')),
 IconButton(h,'Zoom in',Icon(h,Plus,15)).on('click',act.command('zoom',{x:1.25})))),
 design&&e.exploded&&ExplodedSettings(h,{}),design&&e.exploded&&LayerPins(h,{}),
 phone&&design&&h.button.key('selection').class('selection-phone float').attr('type','button').on('click',act.openPanel('properties',true)).children(
 h.span.class('truncate').children(scopedName(p,active(e))),h.span.class('mono').children(fmt(seatsIn(e.layout,active(e)))+' seats')),
 ]:[],
 ]
}
export const Viewport=<C extends View.Children<Action>>(h:Html.H<Action>,{editor:e,webgl,access,prefs}:{editor:Editor;webgl:Metrics['webgl'];access:Access;prefs:Preferences},drawings:C)=>{
 const ready=webgl==='available',model=e.view==='Model'
 return h.main.key('scene').class('scene',!model&&'drawing-scene').id('workspace').attrs({'aria-label':'Stadium workspace',tabindex:'-1'}).children(
 h.p.id('canvas-help').class('sr-only').children(e.visit?'Choose a destination to visit. Drag or use the arrow keys to look around. While walking use W, A, S and D. Shift with left or right moves between seats. Escape returns to the previous view.':'Drag to move the model as on a map, right drag to turn and tilt it, and scroll to zoom. On a touch screen, pinch to zoom, twist to turn and slide two fingers up or down to tilt. Use arrow keys to orbit, Shift and arrows to pan, plus and minus to zoom. Press F to frame the selection or 0 for the full stadium. All components are available in the project tree.'),
 StageCanvas(h,e,access),
 !model&&drawings,
 e.full?h.button.key('exit').class('exit-present float').attr('type','button').on('click',act.set({full:false})).children(Icon(h,X,17),'Exit presentation'):e.visit?StadiumVisit(h,{}):e.tour?TourPlayer(h,{}):Tools(h,e,ready,prefs),
 cityLocation(activeSite(e).kind)&&model&&!e.project.hidden.includes('site')&&h.a.key('attribution').class('attribution').attrs({href:import.meta.env.BASE_URL+'context/NOTICE.txt',target:'_blank',rel:'noreferrer'}).children(attribution),
 !ready&&webgl!=='checking'&&h.div.key('fallback').class('fallback-label').children(Icon(h,CircleAlert,15),'WebGL 2 unavailable · Drawing tools active'))
}
export const Status=Html.component({
 name:'Status',model:Schema.Null,message:Action,reads:{editor:editorStore.shared,stats:part('Stats',metricsStore,m=>m.stats),unit:Units},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {editor:e,stats,unit}=h.reads,l=e.layout,warning=l.warnings.length,open=act.dialog('stats')
 const facts=Object.entries({Seats:fmt(l.total),Tiers:l.tiers,Sections:l.sections,Height:lengthText(l.height,unit),Roof:Math.round(l.roofCoverage*100)+'%',Suites:l.suites})
 return h.footer.class('bottom').children(
 h.button.class('valid',!!warning&&'warning').attr('type','button').on('click',open).children(Icon(h,warning?CircleAlert:CircleCheck,14),warning?warning+' note'+(warning!==1?'s':''):'Valid layout'),
 h.span.class('divider'),
 h.button.class('metrics').attrs({type:'button',title:'Open project statistics'}).on('click',open).children(facts.map(([k,v],i)=>h.span.key(k).class('metric',i>=4&&'mobile-hide').children(k,h.b(`${v}`)))),
 h.span.class('sr-only').attr('role','status').children(`${fmt(l.total)} seats in ${l.sections} sections`),
 e.view==='Model'&&h.button.class('render-stats mono').attrs({type:'button',title:'Rendering details'}).on('click',open).children(
 h.span(`${stats.triangles>1e6?(stats.triangles/1e6).toFixed(2)+'M':Math.round(stats.triangles/1000)+'k'} tris`),
 h.span(`${stats.calls} draws`),h.span(stats.fps>0?stats.fps+' fps':Math.round(stats.generation)+' ms')))
 },
})
