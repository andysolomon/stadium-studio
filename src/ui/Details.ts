import {Effect,Schema} from 'effect'
import {Command,UiSchema,type View} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {Check,CircleAlert,Monitor,Moon,Sun} from 'lucide'
import {act,acting,Acting,actions,Action} from '../app/actions'
import {part} from '../app/registry'
import {closeDialog,current,fmt,metricsStore,type Editor} from '../app/store'
import {ask} from '../app/workers'
import {baseName,download} from '../export/files'
import {qualityLevels,sides,type Project} from '../model/project'
import type {ChairReport} from '../workers/chair-fit.worker'
import {Button,SegmentButtons,Select,Toggle} from './controls'
import {Modal} from './dialog'
import {Icon} from './icons'
import {lengthText,type Access,type Preferences,type Units} from './preferences'
import {PlanThumb} from './profiles'

type H=Html.H<Action>
const close=act.closeDialog()
export const PreferencesDialog=(h:H,s:Preferences,{systemContrast:high,systemMotion:motion,touch}:Access)=>Modal(h,{title:'Appearance & access',close},[
 h.div.class('stack settings').children(
 h.h3('Appearance'),
 SegmentButtons(h,{label:'Theme',items:[{value:'System',label:'System',icon:Icon(h,Monitor,16)},{value:'Light',label:'Light',icon:Icon(h,Sun,16)},{value:'Dark',label:'Dark',icon:Icon(h,Moon,16)}],value:s.theme,to:theme=>act.setPrefs({theme})}),
 Select(h,{label:'Text size',items:['Standard','Large'],value:s.typeSize,to:typeSize=>act.setPrefs({typeSize})}),
 Toggle(h,{label:'Higher contrast',checked:high||s.contrast,disabled:high,to:contrast=>act.setPrefs({contrast})}),
 Toggle(h,{label:'Reduce motion',checked:motion||s.reduceMotion,disabled:motion,to:reduceMotion=>act.setPrefs({reduceMotion})}),
 Toggle(h,{label:'Large controls',checked:touch||s.targets,disabled:touch,to:targets=>act.setPrefs({targets})}),
 (touch||high||motion)&&h.p.class('help').children('Your device preferences already enable the checked, unavailable settings.'),
 h.h3('Workspace'),
 Select(h,{label:'Dimensions',value:s.units,items:[{value:'m',label:'Meters'},{value:'ft',label:'Feet'}],to:units=>act.setPrefs({units})}),
 Select(h,{label:'3D quality',value:s.quality,items:qualityLevels,to:quality=>act.setPrefs({quality})}),
 Toggle(h,{label:'Ground grid',checked:s.grid,to:grid=>act.setPrefs({grid})}),
 Toggle(h,{label:'Save changes automatically',checked:s.autoSave,to:autoSave=>act.setPrefs({autoSave})}),
 h.p.class('help').children('Preferences stay in this browser. Projects save locally. Use Export to keep a separate copy.'),
 h.div.class('modal-actions').children(Button(h,'button primary','Done').on('click',close)))])

const keyGroups=[
 ['Project',['Save','Ctrl / ⌘ S'],['Save a copy','Ctrl / ⌘ Shift S'],['Open local projects','Ctrl / ⌘ O'],['Import a file','Ctrl / ⌘ Shift O'],['New from preset','Shift N'],['Export','Ctrl / ⌘ E'],['Undo and redo','Ctrl / ⌘ Z · Shift Z']],
 ['Design',['Model, plan, section, mosaic, shape','1 · 2 · 3 · 4 · 5'],['Search project','/'],['Project and properties','[ · ]'],['Frame all or selection','0 · F'],['Hide, isolate, explode','H · I · X'],['Multiple selection','Shift + click'],['Context menu','Shift F10'],['Presentation','P'],['Exit mode','Esc']],
 ['Shape points',['Move 1 m','Arrow keys'],['Move 10 m','Shift + arrows'],['Raise or lower','Page up · Page down'],['Remove','Delete']],
 ['Model',['Move','Drag'],['Turn and tilt','Right drag · Ctrl drag'],['Zoom toward the pointer','Scroll']],
 ['Focused model',['Orbit or look around','Arrow keys'],['Pan','Shift + arrows'],['Zoom','+ · −'],['Walk or fly','W A S D'],['Ride a lift','Page up · Page down'],['Fly down or up','Q · E'],['Move faster','Shift'],['Move between seats','Shift + arrows']],
 ['Tour',['Previous or next stop','← · →'],['Pause or play','Space'],['Take the camera','Drag, or W A S D'],['End tour','Esc']],
 ['Preferences',['Appearance & access',','],['Keyboard shortcuts','?']],
] as const
export const Shortcuts=(h:H)=>Modal(h,{title:'Keyboard shortcuts',close},keyGroups.map(([title,...items])=>
 h.section.key(title).class('key-group').children(h.h3(title),items.map(([action,key])=>h.div.key(action).class('between').children(h.span(action),h.kbd(key))))))

type Fit=ChairReport|'failed'|undefined
const chairs=actions('chairs',{download:(file:Blob)=>download(file,baseName(current().project.name)+'-chair-fit.csv')})
const ChairMessage=UiSchema.TaggedEnum({...Acting,Changed:{},Checked:{result:Schema.Any as Schema.Codec<Fit>}})
const CheckChairs=Command.make('CheckChairs',{args:{project:Schema.Any},mode:'switch'},({project}:{project:Project})=>
 ask<ChairReport>(()=>new Worker(new URL('../workers/chair-fit.worker.ts',import.meta.url),{type:'module'}),project).pipe(Effect.catchCause(()=>Effect.succeed('failed' as const)),Effect.map(result=>ChairMessage.Checked({result}))))
const ChairFit=Html.component({
 name:'ChairFit',props:Schema.Struct({project:Schema.Any as Schema.Codec<Project>,warnings:Schema.Number}),model:Schema.Struct({result:Schema.Any as Schema.Codec<Fit>}),message:ChairMessage,
}).make({
 init:$=>$.set({result:undefined}).run(CheckChairs.make({project:$.props.project})),
 onPropsChange:({project},before)=>project===before.project?undefined:ChairMessage.Changed(),
 update:{
 Act:acting,
 Changed:$=>$.set({result:undefined}).run(CheckChairs.make({project:$.props.project})),
 Checked:($,{result})=>$.set({result}),
 },
 view:(h,{result})=>{
 if(!result||result==='failed')return h.p.class('chair-fit').attr('role','status').children(result?'Chair fit check unavailable. Reopen Project details to retry.':'Checking chair fit…')
 const {counts:c,file,example}=result,issues=c.pairs+c.boundary+c.support
 return h.section.class('chair-fit').attr('aria-label','Chair fit').children(
 h.h3.class('row').children(issues>0&&Icon(h,CircleAlert,16),'Chair fit'),
 !h.props.warnings&&!issues&&c.chairs>0&&h.div.class('row success').children(Icon(h,Check,16),'No layout warnings'),
 h.p.class('help').attr('role','status').children((c.chairs?fmt(c.chairs)+' individual chairs checked at Fine detail.':'No individual chairs to check.')+(c.excluded>0?' '+fmt(c.excluded)+' bench or terrace positions excluded.':'')),
 c.chairs>0&&[
 Facts(h,[['Overlapping pairs',fmt(c.pairs)],['Chairs outside their span',fmt(c.boundary)],['Mounts beyond the tread',fmt(c.support)]]),
 example&&h.p.class('help').children('Overlapping seat IDs include '+example+'.'),
 issues>0&&h.p.class('help').children('Check spacing, direction and row depth. One chair can appear in several counts. Mounts are checked in plan. Seat IDs and capacity are unchanged.'),
 issues>0&&Button(h,'button','Download chair conflicts (CSV)').on('click',chairs.download(file))])
 },
})
const Facts=<M>(h:Html.H<M>,rows:readonly (readonly [string,string|number])[],className='')=>h.div.class('definition-list').children(rows.map(([label,value])=>
 h.div.key(label).class('between').children(h.span(label),h.strong.class(className).children(`${value}`))))
const FrameFacts=Html.component({name:'FrameFacts',model:Schema.Null,message:Action,reads:{stats:part('FrameStats',metricsStore,m=>m.stats)}}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {stats}=h.reads
 return Facts(h,[['Rendered triangles',fmt(stats.triangles)],['Draw calls',fmt(stats.calls)],['Generation',Math.round(stats.generation)+' ms'],['Recent frame rate',stats.fps?stats.fps+' fps':'Idle']],'mono')
 },
})
export const Statistics=(h:H,{project:p,layout:l}:Editor,unit:Units)=>{
 const ev=l.event,area=unit==='ft'?l.footprint/.3048**2:l.footprint
 return Modal(h,{title:'Project details',close,className:'stats-modal'},[
 h.div.class('stats-main').children(PlanThumb(h,p,l),h.div(h.h3(p.name),h.p(p.sport.kind),h.p(p.layout.shape))),
 l.warnings.length>0&&h.div.class('diagnostics').children(l.warnings.map(v=>h.div.key(v).class('row').children(Icon(h,CircleAlert,15),h.span(v)))),
 ChairFit(h,{props:{project:p,warnings:l.warnings.length}}),
 h.h3('Capacity and dimensions'),
 Facts(h,[
 ['Physical seats',fmt(l.total)],['Target',fmt(p.layout.target)],['Reserved spaces',fmt(l.reserved)],
 ...ev.active?[
 ['Event layout',ev.config.layout],
 ['Event capacity',fmt(ev.eventCapacity)],
 ...ev.floorSeats?[['Temporary floor seats','+'+fmt(ev.floorSeats)] as const]:[],
 ...ev.standingCapacity?[['Standing pit (GA)','+'+fmt(ev.standingCapacity)] as const]:[],
 ...ev.blockedBowlSeats?[['Curtained bowl seats','−'+fmt(ev.blockedBowlSeats)] as const]:[],
 ] as const:[],
 ['Seating sections',fmt(l.sections)],['Maximum tiers',l.tiers],['Suites',l.suites],
 ['Approximate roof cover',Math.round(l.roofCoverage*100)+'%'],['Height',lengthText(l.height,unit)],
 ['Envelope area',fmt(Math.round(area))+' '+unit+'²'],
 ],'mono'),
 h.h3('Capacity by stand'),
 h.div.class('definition-list').children(sides.map(k=>h.div.key(k).class('between').children(h.span(p.stands[k].name),h.strong.class('mono').children(fmt(l.bySide[k]))))),
 h.h3('Last model frame'),
 FrameFacts(h,{}),
 h.p.class('help').children('Seat counts include the modeled seating layout across all stands, including temporarily hidden components. Sightlines, envelope measurements and clearances are design estimates. They do not certify code compliance.')])
}
const guide:[string,...string[]][]=[
 ['Shape the bowl','Pick a stand in the project tree or click a tier directly in the model. Change row count, pitch or spacing in Properties. Link opposing stands to apply future edits together.'],
 ['Draw your own outline','Shape holds five outlines: front row, seating, outer wall, roof edge and roof surface. Drag a point on the plan to move it, or drag the same point up and down on the model to set its height. Pushing the seating out adds rows. Famous venues open as a copy, so the original stays accurate.'],
 ['Check the plan','Plan shows actual seating blocks around the field. Select a block, then open Section to inspect its tier and sightlines. The capacity planner tries unlocked dimensions and reports the resulting seat count.','Open Project details to check individual chairs against their neighbours and treads. Download the conflict list and match the IDs to the seat CSV. The check keeps your chosen capacity and direction.'],
 ['Paint a stand','In Mosaic, choose Text, Image or Pattern. Preview its position on real seats, then apply it. Section patterns have priority over tier, stand and stadium colors.'],
 ['Step inside','Choose Explore, then Seat for the view from a chair. Drag to look around. Outside a seat, the model moves like a map: drag to move, right drag to turn and tilt, and scroll to zoom. On a touch screen, drag one finger to move, pinch to zoom, twist to turn and slide two fingers up or down to tilt. The properties panel includes seat, row and section controls.'],
 ['Take the tour','In Explore, choose Tour to visit the stadium stop by stop, from the gates to the farthest seat, or pick a shorter tour of the food, the tunnels and stairs, the clubs, or the team’s rooms. Drag to look around, then resume. Edit opens the part you are looking at in Design. The tour’s lighting and crowd are for show and never change your project.'],
 ['Try a location','Site preview lets you change the surroundings without rebuilding the venue. Use a school campus, a city sample, or import a local WGS84 GeoJSON FeatureCollection up to 4 MB. Building polygons can include height in meters or floor counts. Line features represent roads.'],
 ['Keep your work','Local projects belong to this browser profile. Export a JSON file for a portable, editable project. Model exports contain the assembled geometry. An image captures the current view.'],
]
export const Guide=(h:H)=>Modal(h,{title:'Studio guide',close},[
 h.div.class('guide stack').children(
 ...guide.flatMap(([title,...text]):View.Content<Action>[]=>[h.h3(title),...text.map(t=>h.p(t))]),
 h.a.attrs({href:import.meta.env.BASE_URL+'context/NOTICE.txt',rel:'noreferrer',target:'_blank'}).children('City and venue data credits and licenses'))])

const answer=actions('confirm',{yes(){const {confirmation}=current();closeDialog();confirmation?.run()}})
export const ConfirmDialog=(h:H,{title,detail,action,danger}:NonNullable<Editor['confirmation']>)=>Modal(h,{title,close,description:detail},[
 h.div.class('modal-actions').children(
 Button(h,'button','Cancel').attr('data-initial-focus','').on('click',close),
 Button(h,danger?'button danger':'button primary',action).on('click',answer.yes()))])
