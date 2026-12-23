import {Effect,Schema} from 'effect'
import {Component,Mount} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {ArrowUpRight,ChevronRight,PanelRightClose,Settings2,X} from 'lucide'
import {act,acting,Action} from '../app/actions'
import {artStore} from '../app/art'
import {active,editorStore,fmt,type Editor} from '../app/store'
import {findDeck,seatsIn} from '../engine/layout'
import {isCorner,isSide,scopedName,targetInfo,tierKey,type Target} from '../model/project'
import {Capacity,CornersEditor} from './Capacity'
import {Button,IconButton} from './controls'
import {Icon} from './icons'
import {Dropdown} from './menu'
import {MosaicEditor} from './Mosaic'
import {prefsStore,type Units} from './preferences'
import {SelectionMenu,TargetSummary} from './SceneTree'
import {draftStore,layerName,ShapeEditor,shapeSummary} from './Shape'
import {ConcourseEditor,CrowdEditor,EquipmentEditor,FacadeEditor,LightingEditor,RoofEditor,SeatingEditor,StructureEditor,SuitesEditor} from './Systems'
import {PitchEditor,StandEditor,TierEditor} from './TierEditor'
import {TourSummary} from './Tour'
import {SiteEditor,VisitEditor} from './Visit'

type H=Html.H<Action>
function editorOf(h:H,e:Editor){
 const k=active(e),{side,tier,corner}=targetInfo(k)
 if(corner)return CornersEditor(h,e,corner)
 if(tier!==null)return TierEditor(h,e,side,tier)
 if(isSide(k))return StandEditor(h,e,k)
 switch(k){
 case 'pitch':return PitchEditor(h,e)
 case 'corners':return CornersEditor(h,e)
 case 'seats':return SeatingEditor(h,e)
 case 'suites':return SuitesEditor(h,e)
 case 'concourse':return ConcourseEditor(h,e)
 case 'structure':return StructureEditor(h,e)
 case 'roof':return RoofEditor(h,e)
 case 'facade':return FacadeEditor(h,e)
 case 'equipment':return EquipmentEditor(h,e)
 case 'lighting':return LightingEditor(h,e)
 case 'crowd':return CrowdEditor(h,e)
 case 'site':return SiteEditor(h,{props:{preview:false}})
 default:return Capacity(h,{})
 }
}
/** Starts the panel at the top for each thing it shows. */
const FromTop=Mount.make('FromTop',{},(el:HTMLElement)=>Effect.sync(()=>{
 el.closest('.inspector-scroll')?.scrollTo({top:0})
 return Component.noop
}))
const Body=Html.component({
 name:'InspectorBody',model:Schema.Null,message:Action,reads:{editor:editorStore.shared,prefs:prefsStore.shared,art:artStore.shared,draft:draftStore.shared},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {editor:e,prefs,draft}=h.reads
 return h.div.class('inspector-body').onMount(FromTop()).children(
 e.workspace==='Site preview'?SiteEditor(h,{props:{preview:true}}):e.workspace==='Explore'?VisitEditor(h,e,prefs):e.view==='Mosaic'?MosaicEditor(h,e):e.view==='Shape'?ShapeEditor(h,e,prefs.units,draft.form):editorOf(h,e))
 },
})
/** The properties of what is selected, or of the view that is open. */
export const Inspector=(h:H,e:Editor,unit:Units)=>{
 const k=active(e),{project:p,layout:l}=e
 const {part,side,tier}=targetInfo(k),d=findDeck(l,k)
 const visit=e.workspace==='Explore',site=e.workspace==='Site preview',design=!visit&&!site,art=design&&e.view==='Mosaic',form=design&&e.view==='Shape'
 const name=site?e.site.kind:visit?e.tool:art?'Seat mosaic':form?layerName(e.shape.layer):scopedName(p,k)
 const total=design&&!form?seatsIn(l,k):l.total
 const crumb=(k:Target)=>Button(h,'truncate',scopedName(p,k)).key(k).on('click',act.select(k))
 const home=part?isCorner(part)?'corners':'stands':'root'
 const names=part&&tier!==null?(isSide(part)?p.stands[part].tiers:l.zones.find(z=>z.part===part)?.decks??[]).map((_,i)=>({value:tierKey(part,i),label:scopedName(p,tierKey(part,i))})):[]
 return h.aside.key('properties').class('panel properties').attr('aria-label','Properties').children(
 h.div.class('panel-top').children(
 h.h2(visit?'Explore':site?'Site preview':'Properties'),h.span.class('grow'),
 IconButton(h,'Appearance and accessibility',Icon(h,Settings2,16)).on('click',act.dialog('settings')),
 IconButton(h,'Close properties',e.mode==='desktop'?Icon(h,PanelRightClose,16):Icon(h,X,19)).on('click',act.openPanel('properties',false))),
 h.div.class('inspector-scroll').children(
 h.div.class('inspector-head').children(
 form?h.span.class('eyebrow').children('Shape'):design?h.div.class('crumbs').children(
 k==='root'?h.span('Project'):crumb(home),
 tier!==null&&[Icon(h,ChevronRight,12),crumb(part??side)],
 h.span.class('grow'),SelectionMenu(h,e)):h.span.class('eyebrow').children(site?'Location':'Camera mode'),
 h.div.class('inspector-title').children(
 h.h1(name),
 design&&!form&&tier!==null&&names.length>1&&Dropdown(h,{label:'Change selected tier',items:names,value:k,to:v=>act.select(v),className:'icon-button',align:'end'},[Icon(h,ChevronRight,18,'down')])),
 design&&d&&!art&&!form&&h.p(`${d.bySection.length} sections · ${d.rows.length} rows · ${fmt(d.count)} seats`),
 form&&h.p(shapeSummary(e,unit)),
 art&&h.p(`${scopedName(p,part??side)} · ${scopedName(p,k)}`),
 site&&h.p('Previewing '+p.name),
 visit&&(e.tool==='Tour'?TourSummary(h,e):h.p(`${p.name} · ${fmt(l.total)} seats`))),
 e.selected.length>1&&design&&!form&&TargetSummary(h,e),
 Body(h,{key:[k,e.workspace,e.view,p.id,e.tool].join('.')})),
 h.button.class('inspector-footer').attrs({title:'View capacity and project details',type:'button'}).on('click',act.dialog('stats')).children(
 h.span(!design||form?'Physical seats':d?'Tier seats':part?'Stand seats':'Physical seats',h.strong(fmt(total))),
 h.span(total===l.total?'Target seats':'Total seats',h.strong(fmt(total===l.total?p.layout.target:l.total))),
 Icon(h,ArrowUpRight,17)))
}
