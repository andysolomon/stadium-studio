import {Effect,Queue,Schema,Stream} from 'effect'
import {Component,Mount,UiSchema} from 'effect/ui'
import {Html,HtmlCommand} from 'effect/ui/html'
import {ChevronDown,Layers,SlidersHorizontal} from 'lucide'
import {Vector3} from 'three'
import {act,acting,Acting,Action} from '../app/actions'
import {active,editorStore,isTable} from '../app/store'
import {edgeLerp,sample,type Edge} from '../engine/plan'
import {roofSection} from '../geometry/roof'
import {isSide,scopedName,targetInfo,tierLabel,type Target} from '../model/project'
import {runtime} from '../render/stage'
import {Numeric,SegmentButtons,Toggle} from './controls'
import {Icon} from './icons'
import {Renders} from './Tour'

/** Reports a press or a focus outside of the element that holds this one. */
const Outside=Mount.makeStream('Outside',{},(el:HTMLElement)=>Stream.callback<void>(queue=>Effect.acquireRelease(Effect.sync(()=>{
 const over=new AbortController()
 for(const name of ['pointerdown','focusin'])document.addEventListener(name,ev=>{
 if(!el.parentElement?.contains(ev.target as Node))Queue.offerUnsafe(queue,undefined)
 },{capture:true,signal:over.signal})
 return over
}),over=>Effect.sync(()=>over.abort()))))
const Trigger=Html.ref('trigger','button')
const SettingsMessage=UiSchema.TaggedEnum({...Acting,Toggled:{},Left:{},Escaped:{}})
export const ExplodedSettings=Html.component({
 name:'ExplodedSettings',model:Schema.Struct({open:Schema.Boolean}),message:SettingsMessage,reads:{editor:editorStore.shared},
}).make({
 init:()=>({open:false}),
 update:{
 Act:acting,
 Toggled:$=>$.set({open:!$.model.open}),
 Left:$=>$.set({open:false}),
 Escaped:$=>$.set({open:false}).run(HtmlCommand.focus(Trigger,()=>Component.noop)),
 },
 view:(h,{open})=>{
 const e=h.reads.editor,table=isTable(e)
 return h.div.class('assembly-controls').on('keydown',({key})=>key==='Escape'&&open?SettingsMessage.Escaped():undefined,{preventDefault:true}).children(
 h.button.ref(Trigger).class('float layer-button').attrs({type:'button','aria-label':'Assembly settings · '+e.assembly,'aria-expanded':`${open}`}).on('click',SettingsMessage.Toggled()).children(
 Icon(h,Layers,16),h.span(e.assembly),Icon(h,ChevronDown,14)),
 open&&h.div.class('float assembly-settings').attrs({role:'group','aria-label':'Assembly settings'}).onMount(Outside().pipe(Mount.map(()=>SettingsMessage.Left()))).children(
 h.div.class('row').children(Icon(h,SlidersHorizontal,16),h.strong('Exploded view')),
 SegmentButtons(h,{label:'Visible layers',items:['Model table','All parts'],value:e.assembly,to:assembly=>act.set({assembly,command:{type:'fit'}})}),
 h.p.class('help').children(table?'Trace each tier and the roof. Select a layer to see its properties.':'Show the pitch, concourses, suites, decks and roof in their original finishes.'),
 Numeric(h,{label:'Separation',value:e.explodeBy/100,unit:'%',min:.08,max:1,step:.01,slider:true,to:v=>act.set({explodeBy:Math.round(v*100),command:{type:'fit'}})}),
 table&&Toggle(h,{label:'Layer labels',checked:e.labels,to:labels=>act.set({labels,command:{type:'fit'}})})))
 },
})

type Mark={n:number;x:number;y:number;label:string;target:Target;selected:boolean}
/** Attach each leader to the rightmost visible sample of its layer as the model rotates. */
export const LayerPins=Html.component({
 name:'LayerPins',model:Schema.Null,message:Action,reads:{editor:editorStore.shared,renders:Renders},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {stage}=runtime,e=h.reads.editor,{project:p,layout:l}=e
 if(!stage||!isTable(e)||!e.labels)return h.text('')
 const w=stage.canvas.clientWidth,b=stage.canvas.clientHeight
 if(w<=725||b<=510)return h.text('')
 const info=targetInfo(active(e)),marks:Mark[]=[]
 const roof=l.tiers
 const v=new Vector3()
 for(let level=0;level<=roof;level++){
 const isRoof=level===roof
 const deck=l.decks.find(d=>d.part===info.part&&d.level===level)??l.decks.find(d=>d.level===level&&isSide(d.part))
 if(!isRoof&&!deck)continue
 const key=isRoof?'roof':deck!.key
 const mark:Mark={n:level+1,x:-Infinity,y:0,label:isRoof?'Roof':tierLabel(level,l.tiers),target:key,selected:isRoof?active(e)==='roof':level===info.tier}
 for(const z of l.zones){
 const d=z.decks[level]
 if(!z.decks.length||!isRoof&&!d)continue
 const part=stage.model.items.find(i=>i.mesh.visible&&i.tag.part===z.part&&(isRoof?i.tag.layer==='roof':i.tag.target===d.key))
 if(!part)continue
 const edge:Edge=isRoof?roofSection({p,l,q:1,image:()=>undefined},z,.47):edgeLerp(d.front,d.back,.53)
 for(let j=1;j<=6;j++){
 const a=sample(l.plan,z.part,j/7,edge)
 v.set(a.x,a.y+part.mesh.position.y+.55,a.z).project(stage.nav.camera)
 const x=(v.x+1)*w/2
 if(x>mark.x&&v.z>=-1&&v.z<=1){mark.x=x;mark.y=(1-v.y)*b/2}
 }
 }
 if(mark.x>5&&mark.x<w-100&&mark.y>95&&mark.y<b-85)marks.push(mark)
 }
 const min=w-148,max=Math.max(...marks.map(m=>m.x))
 const left=Math.min(min,Math.max(w*.75,max+60))
 const clean=marks.filter((m,i)=>left-m.x>9&&!marks.some((o,j)=>j<i&&Math.abs(m.y-o.y)<43))
 return h.div.class('layer-pins').attrs({role:'group','aria-label':'Model layers'}).children(clean.map(m=>
 h.button.key(`${m.n}`).class('layer-pin').attrs({type:'button','aria-pressed':`${m.selected}`,title:'Select '+scopedName(p,m.target)}).style({left:`${left}px`,top:`${m.y}px`}).on('click',act.select(m.target)).children(
 h.i.attr('aria-hidden','true').style({width:`${left-m.x}px`}),h.span.class('mono').children(String(m.n).padStart(2,'0')),m.label)))
 },
})
