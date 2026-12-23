import {Schema} from 'effect'
import {UiSchema} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {ArrowUpRight,ChevronRight,LoaderCircle,PenTool,Target as Crosshair} from 'lucide'
import {act,acting,Acting,actions,type Action} from '../app/actions'
import {runCapacity} from '../app/capacity'
import {command,current,edit,editorStore,fmt,type Editor} from '../app/store'
import {oneOf} from '../model/checks'
import {setShape} from '../model/presets'
import {corners,cornerTypes,labels,shapes,sides,type Corner,type Project,type Side} from '../model/project'
import {Button,Numeric,PanelGroup,SegmentButtons,Select,Toggle} from './controls'
import {Icon} from './icons'
import {PlanThumb} from './profiles'

type Shape=Project['layout']['shape'];type CornerSpec=Project['corners'][Corner]
const bowl=actions('bowl',{
 shape(shape:Shape){edit('Change shape',p=>setShape(p,shape),false);command('fit')},
 corner:(label:string,corner:Corner,values:Partial<CornerSpec>)=>edit(label,p=>Object.assign(p.corners[corner],values)),
 matchCorners:(from:Corner)=>edit('Apply to all corners',p=>{for(const k of corners)p.corners[k]={...p.corners[from]}}),
 fit(side?:Side){
 if(current().project.layout.mode!=='Target')edit('Capacity mode',p=>p.layout.mode='Target')
 runCapacity(side)
 },
})
const rounded:Shape[]=['Custom','Asymmetric','Rounded rectangle','Octagonal','Open end','Horseshoe']
const Scope=oneOf(['All',...sides])
const CapacityMessage=UiSchema.TaggedEnum({...Acting,Limited:{scope:Scope}})
/** The bowl's shape, its capacity, and what the fit may change to reach the target. */
export const Capacity=Html.component({
 name:'Capacity',model:Schema.Struct({scope:Scope}),message:CapacityMessage,reads:{editor:editorStore.shared},
}).make({
 init:()=>({scope:'All' as const}),
 update:{Act:acting,Limited:($,{scope})=>$.set({scope})},
 view:(h,{scope})=>{
 const {project:p,layout:l,busy}=h.reads.editor,a=p.layout,diff=l.total-a.target
 const change=(label:string,values:Partial<typeof a>)=>act.change(label,'layout',values)
 return h.div(
 PanelGroup(h,{title:'Bowl layout'},[
 h.button.class('plan-link').attr('aria-label','Open seating plan').on('click',act.goView('Plan')).children(PlanThumb(h,p,l),Icon(h,ArrowUpRight,16)),
 Select(h,{label:'Shape',items:shapes.filter(s=>s==='Surveyed'?a.survey:s!=='Freeform'||a.form),value:a.shape,to:bowl.shape}),
 Numeric(h,{label:'Corner radius',value:a.radius,min:0,max:60,step:.5,unit:'m',disabled:!rounded.includes(a.shape),to:radius=>change('Corner radius',{radius})}),
 Button(h,'button wide',Icon(h,PenTool,15),a.shape==='Freeform'?'Edit the outline':'Draw the outline').on('click',act.goView('Shape'))]),
 PanelGroup(h,{title:'Capacity'},[
 SegmentButtons(h,{label:'Generation mode',items:['Geometry','Target'],value:a.mode,to:mode=>change('Capacity mode',{mode})}),
 h.div.class('capacity-result').children(h.span.class('muted').children('Physical seats'),h.strong(fmt(l.total))),
 Numeric(h,{label:'Target seats',value:a.target,min:100,max:300000,step:1,to:target=>change('Set target',{target,mode:'Target'})}),
 h.div.class('capacity-meter').attrs({role:'img','aria-label':fmt(l.total)+' of '+fmt(a.target)+' seats'}).children(h.span.style({width:Math.min(100,l.total/a.target*100)+'%'})),
 h.p.class('help').children(`${!diff?'On target':fmt(Math.abs(diff))+(diff>0?' over':' under')+' target'} · ${fmt(l.reserved)} reserved spaces`),
 ...a.mode==='Target'?[
 Select(h,{label:'Adjust',items:[{value:'All',label:'All stands'},...sides.map(value=>({value,label:p.stands[value].name,disabled:!p.stands[value].enabled}))],value:scope,to:scope=>CapacityMessage.Limited({scope})}),
 Toggle(h,{label:'Allow spacing changes',checked:!a.lockSpacing,to:v=>change('Spacing lock',{lockSpacing:!v})}),
 Toggle(h,{label:'Allow corner changes',checked:!a.lockCorners,disabled:scope!=='All',to:v=>change('Corner lock',{lockCorners:!v})}),
 Toggle(h,{label:'Allow tier changes',checked:!a.lockTiers,disabled:scope!=='All',to:v=>change('Tier count lock',{lockTiers:!v})}),
 h.p.class('help').children('Fitting adjusts unlocked rows. Final counts exclude aisles, portals and reserved spaces.'),
 ]:[],
 Button(h,'button primary wide',busy?Icon(h,LoaderCircle,16,'spin'):Icon(h,Crosshair,16),busy||'Fit to target').disabled(!!busy).on('click',bowl.fit(scope==='All'?undefined:scope))]),
 PanelGroup(h,{title:'Seats by stand'},[
 ...sides.map(k=>Button(h,'line-action',h.span.class('truncate').children(p.stands[k].name),h.span.class('grow'),h.span.class('mono').children(fmt(l.bySide[k])),Icon(h,ChevronRight,14)).key(k).on('click',act.select(k))),
 h.p.class('help').children('Adjacent stands share their corner blocks.')]))
 },
})
export const CornersEditor=(h:Html.H<Action>,{project:p,layout:l}:Editor,which?:Corner)=>[
 ...(which?[which]:corners).map(k=>{
 const spec=p.corners[k],z=l.zones.find(z=>z.part===k)!
 return PanelGroup(h,{title:labels[k]},[
 Toggle(h,{label:'Connect stands',checked:spec.enabled,to:enabled=>bowl.corner('Toggle corner',k,{enabled})}),
 Select(h,{key:k+' type',label:'Connection',items:cornerTypes,value:spec.type,to:type=>bowl.corner('Corner style',k,{type})}),
 Numeric(h,{key:k+' sections',label:'Sections',value:spec.sections,buttons:true,min:1,max:12,disabled:!z.decks.length,to:sections=>bowl.corner('Corner sections',k,{sections})}),
 h.p.class('help').children(z.enabled?z.extra||fmt(z.capacity)+' seats across '+z.decks.length+' tier'+(z.decks.length===1?'':'s'):'Open corner')])
 }),
 which&&h.div.class('inspector-group').children(Button(h,'button wide','Apply to all corners').on('click',bowl.matchCorners(which))),
]
