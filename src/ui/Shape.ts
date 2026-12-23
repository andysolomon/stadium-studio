import {Effect,Fiber,Schema} from 'effect'
import {Command,Component,Mount,UiSchema} from 'effect/ui'
import {Html,HtmlCommand,HtmlMount} from 'effect/ui/html'
import {ArrowUp,Copy,Move,MoveVertical,Plus,Trash2} from 'lucide'
import {acting,Acting,actions,Action} from '../app/actions'
import {byIdentity,store} from '../app/registry'
import {remember} from '../app/remember'
import {launch} from '../app/runtime'
import {command,copyProject,current,edit,editorStore,endPreview,goView,metricsStore,notify,preview,problem,select,set,type Editor} from '../app/store'
import {addPoint,applyForm,clearRoof,hasHeight,leastPoints,mirrorForm,movePoint,pointsOf,raiseRoof,removePoint,rimHeight,sculptRoof,setPoint,shapeLayers,starterForm,starters,traceForm,twin,type ShapeLayer} from '../engine/reshape'
import {curve,sculpt} from '../engine/form'
import type {Layout} from '../engine/layout'
import {bowlFloor} from '../engine/plan'
import {attempt} from '../model/problem'
import {mirrors,openingCovers,type Form,type Project,type Spot} from '../model/project'
import {runtime} from '../render/stage'
import {openProject} from '../storage/library'
import {Button,Numeric,PanelGroup,SegmentButtons,Select,Toggle} from './controls'
import {Icon} from './icons'
import {lengthText,Units} from './preferences'
import {at,planArc,planCoord} from './profiles'
import {Renders} from './Tour'

type H=Html.H<Action>

const about:Record<ShapeLayer,{name:string;color:string;text:string}>={
 front:{name:'Front row',color:'var(--shape-front)',text:'Where the first row of seats sits around the pitch.'},
 rim:{name:'Seating',color:'var(--shape-rim)',text:'Where the last row ends. Push it out to add rows on that side.'},
 wall:{name:'Outer wall',color:'var(--shape-wall)',text:'The face of the building. Its height can change all the way round.'},
 edge:{name:'Roof edge',color:'var(--shape-edge)',text:'The outline of the roof. It can reach well past the building.'},
 lift:{name:'Roof surface',color:'var(--shape-lift)',text:'Lift points pull the roof up or down between its edges.'},
}
export const layerName=(layer:ShapeLayer)=>about[layer].name
const mirrorNames={Off:'No mirror','North and south':'Mirror north to south','East and west':'Mirror east to west'}
const coverNames={Open:'Open to the sky',Film:'Clear film',Solid:'Solid roof'}

type Frame={k:number;x:number;y:number}
/** The outline as a drag has it now. The model follows as fast as it can be rebuilt, and the plan keeps its `frame`. */
export const draftStore=store<'Outline',{form?:Form;frame?:Frame}>('Outline',{})
const traced=new WeakMap<Layout,Form>()
function formOf(e:Editor){
 if(e.project.layout.shape==='Freeform'&&e.project.layout.form)return e.project.layout.form
 let form=traced.get(e.layout)
 if(!form)traced.set(e.layout,form=traceForm(e.project,e.layout))
 return form
}
const formNow=()=>draftStore.getState().form??formOf(current())
/** A surveyed venue keeps its outline. It can only be reshaped as a copy. */
const fixed=(p:Project)=>p.layout.shape==='Surveyed'
/** Whether the roof on the model is the one these outlines describe, or will be after the first edit. */
const roofed=(p:Project)=>p.layout.shape==='Freeform'?p.roof.kind==='Freeform':p.roof.kind!=='None'
const onRoof=(layer:ShapeLayer)=>layer==='edge'||layer==='lift'
const canEdit=(p:Project,layer:ShapeLayer)=>!fixed(p)&&(!onRoof(layer)||roofed(p))
const apply=(layer:ShapeLayer,form:Form)=>(p:Project)=>applyForm(p,form,layer==='front'||layer==='rim'||p.layout.shape!=='Freeform')

let rebuild:Fiber.Fiber<void>|undefined
function showDraft(layer:ShapeLayer,form:Form){
 draftStore.setState({form:byIdentity(form)})
 // Leave at least as much time between rebuilds as each one takes, so the handle stays under the pointer.
 rebuild??=launch(Effect.andThen(Effect.sleep(Math.min(420,Math.max(24,metricsStore.getState().stats.generation*1.3))),Effect.sync(()=>{
 rebuild=undefined
 const {form}=draftStore.getState()
 if(form)preview(apply(layer,form))
 })))
}
function dropDraft(){
 if(rebuild)launch(Fiber.interrupt(rebuild))
 rebuild=undefined
 draftStore.setState({form:undefined,frame:undefined})
}
function commit(label:string,layer:ShapeLayer,form:Form,group=false){
 dropDraft()
 return edit(label,apply(layer,form),group)
}
function cancel(){grab=undefined;dropDraft();endPreview()}
const choose=(point:number)=>{const {shape}=current();if(shape.point!==point)set({shape:{...shape,point}})}

type Press={id:number;x:number;y:number}
/** The point under a pointer, from the press to the release. `to` is the outline once the pointer has moved that far. */
type Grab=Press&{layer:ShapeLayer;moved:boolean;label:string;upright:boolean;to:(dx:number,dy:number)=>Form}
let grab:Grab|undefined
const points=actions('point',{
 choose,
 remove(point:number){
 const {shape:{layer}}=current(),form=formNow(),next=removePoint(form,layer,point)
 if(next===form)return
 if(commit('Remove point',layer,next))choose(Math.max(0,Math.min(point,pointsOf(next,layer).length-1)))
 },
 nudge(i:number,east:number,south:number){
 const {project,shape:{layer}}=current(),form=formNow(),p=pointsOf(form,layer)[i]
 commit('Move point',layer,movePoint(form,project,layer,i,p.e+east,p.s+south),true)
 },
 lift(i:number,up:number){
 const {shape:{layer}}=current(),form=formNow()
 commit('Change height',layer,setPoint(form,layer,i,{h:pointsOf(form,layer)[i].h+up}),true)
 },
 /** Takes hold of a point on the plan. */
 take(i:number,press:Press,frame:Frame){if(!grab)hold(formNow(),i,press,frame,false)},
 /** Takes hold of a point on the model. It moves up and down only, by `scale` pixels to the metre. */
 raise(i:number,press:Press,scale:number){
 choose(i)
 const {shape:{layer}}=current()
 if(!hasHeight(layer))return
 const form=formNow(),{h}=pointsOf(form,layer)[i],mate=twin(form,layer,i)
 grab={...press,layer,moved:false,upright:true,label:'Change height',to:(_,dy)=>setPoint(form,layer,i,{h:h-dy/scale},mate)}
 },
 drag({id,x,y}:Press){
 if(grab?.id!==id)return
 const dx=x-grab.x,dy=y-grab.y
 if(!grab.moved&&Math.hypot(grab.upright?0:dx,dy)<3)return
 grab.moved=true
 showDraft(grab.layer,grab.to(dx,dy))
 },
 drop(id:number,keep:boolean){
 const held=grab,{form}=draftStore.getState()
 if(held?.id!==id)return
 grab=undefined
 if(keep&&held.moved&&form)commit(held.label,held.layer,form);else cancel()
 },
})
function hold(form:Form,i:number,press:Press,frame:Frame,added:boolean){
 const {project,shape:{layer}}=current(),from=pointsOf(form,layer)[i],mate=twin(form,layer,i)
 choose(i)
 grab={...press,layer,moved:added,upright:false,label:added?'Add point':'Move point',to:(dx,dy)=>movePoint(form,project,layer,i,from.e+dx/frame.k,from.s+dy/frame.k,mate)}
 draftStore.setState({frame,form:added?byIdentity(form):undefined})
}
/** What a key does to the point that has the focus. */
function keyAction(layer:ShapeLayer,i:number,{key,shift,ctrl,alt,meta}:{key:string;shift:boolean;ctrl:boolean;alt:boolean;meta:boolean}){
 const n=shift?10:1,step=({ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]} as Record<string,[number,number]>)[key]
 if(ctrl||meta||alt)return
 if(step)return points.nudge(i,...step)
 if(hasHeight(layer)&&(key==='PageUp'||key==='PageDown'))return points.lift(i,key==='PageUp'?n:-n)
 if(key==='Delete'||key==='Backspace')return points.remove(i)
 return key==='Enter'||key===' '?points.choose(i):undefined
}
const place=(p:Spot)=>`${Math.abs(Math.round(p.e))} m ${p.e<0?'west':'east'}, ${Math.abs(Math.round(p.s))} m ${p.s<0?'north':'south'}`

const line=(points:readonly (readonly [number,number])[],close=true)=>'M'+points.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join('L')+(close?'Z':'')
const Knob=<M>(h:Html.H<M>,{x,y,on,sharp,color}:{x:number;y:number;on:boolean;sharp?:boolean;color:string})=>{
 const r=on?6.5:5,paint={fill:on?color:'var(--field)',stroke:on?'var(--field)':color,'stroke-width':2}
 return[
 h.circle.class('knob-hit').attrs(at({cx:x,cy:y,r:15})),
 sharp?h.rect.class('knob').attrs(at({x:x-r,y:y-r,width:r*2,height:r*2,transform:`rotate(45 ${x} ${y})`,...paint})):h.circle.class('knob').attrs(at({cx:x,cy:y,r,...paint})),
 ]
}

const outlineOver=remember((form:Form,layer:ShapeLayer,l:Layout,thickness:number,front:number)=>{
 if(layer==='lift')return[]
 const steps=curve(pointsOf(form,layer),layer==='rim'?5:9),surface=layer==='edge'?sculpt(form,thickness).height:undefined
 return steps.map(q=>({x:q.s,z:-q.e,y:surface?surface(q.s,-q.e):layer==='wall'?q.h:layer==='rim'?rimHeight(l,q.e,q.s):front}))
})
/** Handles drawn over the 3D model. Dragging one up or down sets its height. */
const ModelHandles=Html.component({
 name:'ModelHandles',model:Schema.Null,message:Action,reads:{editor:editorStore.shared,draft:draftStore.shared,unit:Units,renders:Renders},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {editor:e,draft,unit}=h.reads,{layout:l,project:p,shape:{layer,point}}=e,{stage}=runtime
 if(!stage||onRoof(layer)&&!roofed(p))return h.text('')
 const form=draft.form??formOf(e),lifts=hasHeight(layer),{color}=about[layer],front=l.decks[0]?.front.y0??0
 const path=outlineOver(form,layer,l,p.roof.thickness,front)
 const spot=(q:{e:number;s:number},height:number)=>stage.screen(q.s,height,-q.e)
 const height=(q:Spot)=>lifts?q.h:layer==='rim'?rimHeight(l,q.e,q.s):front
 return h.svg.class('shape-handles').attr('aria-hidden','true').children(
 path.length>0&&h.path.attrs({d:line(path.map(q=>{const v=stage.screen(q.x,q.y,q.z);return[v.x,v.y]})),fill:'none',stroke:color,'stroke-width':'1.9'}),
 !fixed(p)&&pointsOf(form,layer).map((q,i)=>{
 const on=i===point,head=spot(q,height(q)),base=spot(q,0),text=lengthText(q.h,unit,unit==='ft'?0:1),wide=text.length*7.2+16
 // Seen from straight above a metre up has no length on screen, so give it some.
 const scale=Math.max(.5,(spot(q,q.h).y-spot(q,q.h+10).y)/10)
 return h.g.key(`${i}`).children(
 lifts&&h.g.attrs(at({stroke:color,fill:color,opacity:on?1:.5})).children(
 h.path.attrs({d:`M${base.x} ${base.y}L${head.x} ${head.y}`,'stroke-width':on?'1.6':'1','stroke-dasharray':on?undefined:'2 3'}),
 h.ellipse.attrs(at({cx:base.x,cy:base.y,rx:3,ry:1.8,stroke:'none'}))),
 h.g.class('shape-knob',lifts&&'lifts').attr('data-knob',`${i}`)
 .on('pointerdown',({button,pointerId:id,x,y})=>button?undefined:points.raise(i,{id,x,y},scale),{capturePointer:true})
 .on('pointermove',({pointerId:id,x,y})=>points.drag({id,x,y})).on('pointerup',({pointerId})=>points.drop(pointerId,true)).on('pointercancel',({pointerId})=>points.drop(pointerId,false))
 .children(Knob(h,{x:head.x,y:head.y,on,sharp:q.sharp,color})),
 on&&lifts&&h.g.class('shape-tip').attr('transform',`translate(${head.x} ${head.y-17})`).children(
 h.rect.attrs(at({x:-wide/2,y:-18,width:wide,height:22,rx:5})),h.svgText.attrs({y:'-3','text-anchor':'middle'}).children(text)))
 }))
 },
})

/** Lines of equal height across the roof. */
const contours=remember((form:Form,thickness:number,k:number,x:number,y:number)=>{
 const T=(e:number,s:number)=>[x+e*k,y+s*k] as const
 const roof=sculpt(form,thickness),path=curve(form.roof.edge),cell=7
 const es=path.map(q=>q.e),ss=path.map(q=>q.s),e0=Math.min(...es),s0=Math.min(...ss)
 const nx=Math.ceil((Math.max(...es)-e0)/cell),ny=Math.ceil((Math.max(...ss)-s0)/cell)
 const grid=Array.from({length:nx+1},(_,i)=>Array.from({length:ny+1},(_,j)=>roof.height(s0+j*cell,-e0-i*cell)))
 const flat=grid.flat(),span=Math.max(...flat)-Math.min(...flat),step=span>45?10:span>18?5:2
 let d=''
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
 const e=e0+i*cell,s=s0+j*cell
 if(!roof.covers(s+cell/2,-e-cell/2))continue
 const at=[[e,s,grid[i][j]],[e+cell,s,grid[i+1][j]],[e+cell,s+cell,grid[i+1][j+1]],[e,s+cell,grid[i][j+1]]]
 const hs=at.map(v=>v[2])
 for(let h=Math.ceil(Math.min(...hs)/step)*step;h<Math.max(...hs);h+=step){
 const cut:(readonly [number,number])[]=[]
 for(let k=0;k<4;k++){const a=at[k],b=at[(k+1)%4];if((a[2]-h)*(b[2]-h)<0){const t=(h-a[2])/(b[2]-a[2]);cut.push(T(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))}}
 if(cut.length>1)d+=line(cut.slice(0,2),false)
 }
 }
 return{d,step}
})
const paths=remember((l:Layout)=>[
 l.decks.map(d=>planArc(l,d.part,d.front,d.back)).join(''),
 l.decks.map(d=>Array.from({length:d.config.sections+1},(_,i)=>line([planCoord(l,d.part,d.front,i/d.config.sections),planCoord(l,d.part,d.back,i/d.config.sections)],false)).join('')).join(''),
])
/** Seats, aisles and pitch as built, in metres. The outlines go on top in pixels. */
const Ground=<M>(h:Html.H<M>,l:Layout,p:Project,{k,x,y}:Frame)=>{
 const {surfaceLength:w,surfaceWidth:d,stage,centerZ}=l.event,[blocks,aisles]=paths(l)
 return h.g.attr('transform',`translate(${x} ${y}) scale(${k})`).children(
 h.path.attrs(at({d:blocks,fill:'var(--shape-seats)',stroke:'var(--panel)','stroke-width':1.4/k})),
 h.path.attrs(at({d:aisles,fill:'none',stroke:'var(--panel)','stroke-opacity':.75,'stroke-width':.8/k})),
 stage?h.rect.attrs(at({x:-stage.z-stage.l/2,y:stage.x-stage.w/2,width:stage.l,height:stage.w,rx:stage.kind==='center'?stage.w/2:0,fill:'#262c34'})):
 h.g.attr('transform',`translate(${-centerZ} 0)`).children(
 h.rect.attrs(at({x:-w/2,y:-d/2,width:w,height:d,rx:p.sport.kind==='Ice hockey'?Math.min(8,d*.35):0,fill:p.sport.color})),
 h.g.attrs(at({fill:'none',stroke:'#fff','stroke-opacity':.75,'stroke-width':1.1/k})).children(h.path.attr('d',`M0 ${-d/2}V${d/2}`),h.circle.attr('r',`${d*.13}`))))
}
const linesOf=remember((form:Form)=>({front:curve(form.front),rim:curve(form.rim),wall:curve(form.wall),edge:curve(form.roof.edge)}))
const holeOf=remember((form:Form,thickness:number)=>{
 const roof=sculpt(form,thickness)
 return Array.from({length:90},(_,i)=>{const t=i*Math.PI/45,r=roof.reach(t).inner;return{e:-(roof.center.z+Math.sin(t)*r),s:roof.center.x+Math.cos(t)*r}})
})
/** Fits the outlines into the drawing. */
function frameOf(all:{e:number;s:number}[],w:number,h:number):Frame{
 const es=all.map(q=>q.e),ss=all.map(q=>q.s)
 const e0=Math.min(...es),e1=Math.max(...es),s0=Math.min(...ss),s1=Math.max(...ss)
 const side=w<520?52:120,k=Math.max(.05,Math.min((w-side)/(e1-e0),(h-64)/(s1-s0)))
 return{k,x:w/2-(e0+e1)/2*k,y:h/2-6-(s0+s1)/2*k}
}
const Point=Html.ref('point','g')
const PlanMessage=UiSchema.TaggedEnum({...Acting,Sized:{size:Schema.Struct({width:Schema.Number,height:Schema.Number})},Added:{press:Schema.Any,frame:Schema.Any},Taken:{point:Schema.Number}})
/** Adds a point where the outline or the roof was pressed, and takes hold of it. */
const Add=Command.make('AddPoint',{args:{press:Schema.Any,frame:Schema.Any}},({press,frame:f}:{press:Press;frame:Frame})=>Effect.sync(()=>{
 if(grab)return Component.noop
 const {project:p,shape:{layer}}=current(),form=formNow(),surface=sculpt(form,p.roof.thickness),box=document.querySelector('.shape-plan')!.getBoundingClientRect()
 const made=addPoint(form,layer,(press.x-box.left-f.x)/f.k,(press.y-box.top-f.y)/f.k,(e,s)=>surface.height(s,-e))
 if(!made){notify(`${layerName(layer)} already has all the points it can hold.`);return Component.noop}
 hold(made.form,made.index,press,f,true)
 return PlanMessage.Taken({point:made.index})
}))
const OutlinePlan=Html.component({
 name:'OutlinePlan',model:Schema.Struct({width:Schema.Number,height:Schema.Number}),message:PlanMessage,
 reads:{editor:editorStore.shared,draft:draftStore.shared,unit:Units},
}).make({
 init:()=>({width:0,height:0}),
 update:{
 Act:acting,
 Sized:($,{size})=>$.set(size),
 Added:($,{press,frame})=>$.run(Add.make({press,frame})),
 Taken:($,{point})=>$.run(HtmlCommand.focus(Point.at(`${point}`),()=>Component.noop)),
 },
 view:(h,{width,height})=>{
 const {editor:e,draft,unit}=h.reads,{layout:l,project:p,shape:{layer,point}}=e,form=draft.form??formOf(e)
 const shown=roofed(p),editable=canEdit(p,layer),lines=linesOf(form),{color}=about[layer]
 const plan=h.svg.class('shape-plan',!editable&&'is-fixed').attrs({role:'group','aria-label':'Stadium outline'}).onMount(HtmlMount.Size().pipe(Mount.map(({width,height})=>PlanMessage.Sized({size:{width:Math.round(width),height:Math.round(height)}}))))
 .on('pointermove',({pointerId:id,x,y})=>points.drag({id,x,y})).on('pointerup',({pointerId})=>points.drop(pointerId,true)).on('pointercancel',({pointerId})=>points.drop(pointerId,false))
 if(!width)return plan
 // The drawing keeps still while a point moves.
 const frame=draft.frame??frameOf([...lines.wall,...shown?lines.edge:[]],width,height),{k}=frame
 const T=(e:number,s:number)=>[frame.x+e*k,frame.y+s*k] as const
 const trace=(path:readonly {e:number;s:number}[])=>line(path.map(q=>T(q.e,q.s)))
 const hole=shown?trace(holeOf(form,p.roof.thickness)):'',roof=onRoof(layer)
 const level=layer==='lift'&&shown?contours(form,p.roof.thickness,k,frame.x,frame.y):undefined
 const add=({button,pointerId:id,x,y}:{button:number;pointerId:number;x:number;y:number})=>button||!editable?undefined:PlanMessage.Added({press:{id,x,y},frame})
 const canopy=()=>layer==='lift'?h.path.attr('data-roof','').on('pointerdown',add,{capturePointer:true}):h.path.attr('data-roof','')
 const metres=unit==='ft'?150*.3048:50,bar=metres*k,right=width-18,[cx,cy]=T(0,0)
 return plan.children(
 h.path.attrs(at({d:trace(lines.wall),fill:'var(--panel-2)',stroke:'var(--shape-wall)','stroke-opacity':layer==='wall'?0:.7})),
 Ground(h,l,p,frame),
 shown&&canopy().attrs({d:trace(lines.edge)+hole,'fill-rule':'evenodd',fill:'var(--shape-edge)','fill-opacity':roof?'.13':'.04',stroke:'var(--shape-edge)','stroke-opacity':roof?'.9':'.38','stroke-dasharray':roof?undefined:'4 4','stroke-width':roof?'1.8':'1'}),
 shown&&layer==='lift'&&canopy().attrs({d:hole,fill:'transparent'}),
 level&&[h.clipPath.id('shape-roof').children(h.path.attr('d',trace(lines.edge))),h.path.attrs({'clip-path':'url(#shape-roof)',d:level.d,fill:'none',stroke:'var(--shape-edge)','stroke-opacity':'.5','pointer-events':'none'})],
 form.mirror!=='Off'&&!fixed(p)&&h.path.attrs({d:form.mirror==='North and south'?`M0 ${cy}H${width}`:`M${cx} 0V${height}`,stroke:'var(--accent)','stroke-dasharray':'2 5','pointer-events':'none'}),
 layer!=='lift'&&(shown||layer!=='edge')&&[
 h.path.attrs({d:trace(lines[layer]),fill:'none',stroke:color,'stroke-width':'2.2','pointer-events':'none'}),
 editable&&h.path.class('shape-line').attrs({'data-line':'',d:trace(lines[layer])}).on('pointerdown',add,{capturePointer:true})],
 l.clash&&h.g.class('shape-clash').attrs({transform:`translate(${T(-l.clash.z,l.clash.x).join(' ')})`,'pointer-events':'none'}).children(h.circle.attrs({r:'15','fill-opacity':'.18'}),h.circle.attr('r','4.5')),
 editable&&pointsOf(form,layer).map((q,i,{length})=>{
 const [x,y]=T(q.e,q.s)
 return h.g.key(`${i}`).ref(Point.at(`${i}`)).class('shape-knob').attrs({'data-point':`${i}`,role:'button',tabindex:'0','aria-pressed':`${i===point}`,'aria-label':`${layerName(layer)} point ${i+1} of ${length}, ${place(q)}${hasHeight(layer)?', '+Math.round(q.h)+' m high':''}`})
 .on('pointerdown',({button,pointerId:id,x,y})=>button?undefined:points.take(i,{id,x,y},frame),{capturePointer:true})
 .on('focus',points.choose(i)).on('keydown',key=>keyAction(layer,i,key),{preventDefault:true}).children(Knob(h,{x,y,on:i===point,sharp:q.sharp,color}))
 }),
 h.g.class('shape-marks').attr('pointer-events','none').children(
 h.g.attrs({transform:`translate(${right-8} 30)`,'text-anchor':'middle'}).children(h.svgText('N'),h.path.attrs({d:'M0 6l4 13-4-3-4 3z',fill:'currentColor'})),
 h.path.attrs({d:`M${right-bar} ${height-18}v4h${bar}v-4`,fill:'none',stroke:'currentColor'}),h.svgText.attrs(at({x:right,y:height-24,'text-anchor':'end'})).children(unit==='ft'?'150 ft':'50 m')))
 },
})
/** Escape lets go of a point without moving it. So does leaving the view. */
const LetGo=Mount.make('LetGo',{},()=>Effect.acquireRelease(Effect.sync(()=>{
 const over=new AbortController()
 window.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&draftStore.getState().form){ev.preventDefault();ev.stopPropagation();cancel()}},{capture:true,signal:over.signal})
 return over
}),over=>Effect.sync(()=>{over.abort();cancel()})).pipe(Effect.as(Component.noop)))
const outline=actions('outline',{
 pick:(layer:ShapeLayer)=>set({shape:{layer,point:0,inside:current().shape.inside}}),
 mirror(mirror:Form['mirror']){
 const form=formNow()
 edit('Mirror outlines',p=>applyForm(p,mirrorForm(form,mirror)),false);choose(0)
 },
 change:(label:string,form:Form)=>commit(label,current().shape.layer,form,true),
 raiseRoof(){
 const {clash}=current().layout
 edit('Raise the roof',p=>{if(p.layout.form&&clash)p.layout.form=raiseRoof(p.layout.form,clash);clearRoof(p)},false)
 },
 sculptRoof(){const form=formNow();edit('Sculpt the roof',p=>sculptRoof(p,form,p.layout.shape!=='Freeform'),false)},
 start(name:string){
 edit('Start from '+name,p=>sculptRoof(p,starterForm(name,p.layout.floor??bowlFloor(p))),false)
 set({shape:{...current().shape,layer:'edge',point:0}});command('fit')
 },
 copy(){
 const e=current()
 launch(attempt(()=>{
 const form=traceForm(e.project,e.layout),next=structuredClone(copyProject(e.project,e.project.name+' reshaped'))
 applyForm(next,form);clearRoof(next)
 return next
 }).pipe(Effect.flatMap(next=>openProject(next,false,()=>goView('Shape'))),Effect.catch(error=>Effect.sync(()=>problem(error)))))
 },
 roofPanels(){goView('Model');select('roof')},
})
const ShapeWindow=Html.component({
 name:'ShapeWindow',props:Schema.Struct({ready:Schema.Boolean}),model:Schema.Null,message:Action,reads:{editor:editorStore.shared,draft:draftStore.shared},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {editor:e,draft}=h.reads,p=e.project,{layer}=e.shape,form=draft.form??formOf(e)
 return h.div.class('shape-window',!h.props.ready&&'only-map').onMount(LetGo()).children(
 h.div.class('shape-head between').children(
 SegmentButtons(h,{label:'Outline to edit',className:'shape-layers',items:shapeLayers.map(value=>({value,label:about[value].name,icon:h.i.class('shape-dot').style({background:about[value].color})})),value:layer,to:outline.pick}),
 h.div.class('shape-pick').children(Select(h,{compact:true,label:'Outline',items:shapeLayers.map(value=>({value,label:about[value].name})),value:layer,to:outline.pick})),
 h.div.class('shape-mirror').children(Select(h,{compact:true,label:'Mirror',items:mirrors.map(value=>({value,label:mirrorNames[value]})),value:form.mirror,disabled:fixed(p),to:outline.mirror}))),
 h.div.class('shape-sheet').children(OutlinePlan(h,{}),
 h.p.class('shape-hint').children(fixed(p)?'The surveyed outline is fixed.':canEdit(p,layer)?[Icon(h,Move,14),layer==='lift'?'Drag to move a lift point. Click inside the roof to add one.':'Drag a point to move it. Click the line to add one.']:'This design has no sculpted roof.')))
 },
})
/** The outlines, drawn over the model and on a plan. Without 3D graphics there is only the plan. */
export const ShapeView=(h:H,{project:p,shape:{layer}}:Editor,ready:boolean)=>[
 ready&&ModelHandles(h,{}),
 ready&&!fixed(p)&&h.p.class('shape-hint over-model').children(
 hasHeight(layer)&&Icon(h,MoveVertical,14),hasHeight(layer)?'Drag a point up or down to set its height. Right drag the background, or twist two fingers, to turn the model.':'This line follows the seats. Right drag the background, or twist two fingers, to turn the model.'),
 ShapeWindow(h,{props:{ready}}),
]

const outlinesOf=remember(()=>starters.map(name=>{
 const p=starterForm(name,{length:121,width:84,runoff:8,oval:false}),d=(points:Spot[])=>line(curve(points,8).map(q=>[q.e,q.s]))
 return{name,edge:d(p.roof.edge),seats:d(p.rim)+d(p.front)}
}))
export function shapeSummary(e:Editor,unit:Units){
 const form=formOf(e),{layer}=e.shape,points=pointsOf(form,layer)
 if(onRoof(layer)&&!roofed(e.project))return'No sculpted roof'
 if(layer==='lift')return points.length+' lift point'+(points.length===1?'':'s')
 const path=curve(points),wide=(k:'e'|'s')=>Math.max(...path.map(q=>q[k]))-Math.min(...path.map(q=>q[k]))
 return`${fixed(e.project)?'':points.length+' points · '}${lengthText(wide('e'),unit,0)} by ${lengthText(wide('s'),unit,0)}`
}
export const ShapeEditor=(h:H,e:Editor,unit:Units,draft?:Form)=>{
 const {layout:l,project:p,shape:{layer,point}}=e
 if(fixed(p))return h.div.class('inspector-group').children(
 h.p.class('help').children(about[layer].text),
 h.p.class('help').children(p.name+' is built from survey data, so its outline is fixed here. Reshape a copy to draw on it. This project stays as it is.'),
 Button(h,'button primary wide',Icon(h,Copy,15),'Reshape a copy').on('click',outline.copy()))
 const form=draft??formOf(e),list=pointsOf(form,layer),q=list[point],o=form.roof.opening
 const move=(e:number,s:number)=>outline.change('Move point',movePoint(form,p,layer,point,e,s))
 const opening=(label:string,v:Partial<typeof o>)=>outline.change(label,{...form,roof:{...form.roof,opening:{...o,...v}}})
 return[
 h.div.class('inspector-group').children(
 h.p.class('help').children(about[layer].text),
 p.layout.shape!=='Freeform'&&h.p.class('help').children('Moving a point turns this bowl into a drawn one. Undo brings the old shape back.'),
 l.clash&&h.div.class('shape-alert').attr('role','status').children(
 h.p(`${l.clash.gap<0?'The roof cuts into the seats':'The roof is too close to the seats'} at the red marker. It needs to be ${lengthText(l.clash.need,unit,0)} high there.`),
 Button(h,'button',Icon(h,ArrowUp,15),'Raise the roof to clear').on('click',outline.raiseRoof())),
 onRoof(layer)&&!roofed(p)&&Button(h,'button primary wide',Icon(h,Plus,15),p.roof.kind==='None'?'Add a sculpted roof':'Replace the roof with a sculpted one').on('click',outline.sculptRoof())),
 canEdit(p,layer)&&(q?h.div.class('inspector-group').children(
 h.div.class('between').children(h.h3(`Point ${point+1}`),Button(h,'icon-button',Icon(h,Trash2,15)).attrs({'aria-label':'Delete point',title:'Delete point'}).disabled(list.length<=leastPoints(layer)).on('click',points.remove(point))),
 Numeric(h,{key:'east',label:q.e<0?'West of center':'East of center',value:Math.abs(q.e),min:-380,max:380,step:.5,decimals:1,unit:'m',to:v=>move(q.e<0?-v:v,q.s)}),
 Numeric(h,{key:'south',label:q.s<0?'North of center':'South of center',value:Math.abs(q.s),min:-380,max:380,step:.5,decimals:1,unit:'m',to:v=>move(q.e,q.s<0?-v:v)}),
 hasHeight(layer)&&Numeric(h,{label:'Height',value:q.h,min:layer==='wall'?3:2,max:160,step:.5,decimals:1,unit:'m',to:v=>outline.change('Change height',setPoint(form,layer,point,{h:v}))}),
 layer!=='lift'&&Toggle(h,{label:'Sharp corner',checked:!!q.sharp,to:sharp=>outline.change('Sharp corner',setPoint(form,layer,point,{sharp}))}))
 :h.div.class('inspector-group').children(h.p.class('help').children('Click inside the roof to add a lift point.'))),
 onRoof(layer)&&roofed(p)&&PanelGroup(h,{title:'Opening over the pitch'},[
 Select(h,{label:'Covering',items:openingCovers.map(value=>({value,label:coverNames[value]})),value:o.cover,to:cover=>opening('Opening cover',{cover})}),
 Numeric(h,{label:'Length',value:o.length,min:16,max:260,unit:'m',slider:true,to:length=>opening('Opening length',{length})}),
 Numeric(h,{label:'Width',value:o.width,min:14,max:260,unit:'m',slider:true,to:width=>opening('Opening width',{width})})]),
 PanelGroup(h,{title:'Start from'},[
 h.div.class('shape-starts').children(outlinesOf().map(({name,edge,seats})=>Button(h,'',
 h.svg.attrs({viewBox:'-225 -130 385 260','aria-hidden':'true'}).children(
 h.path.attrs({d:edge,fill:'var(--selected)',stroke:'var(--accent)','stroke-width':'4'}),h.path.attrs({d:seats,'fill-rule':'evenodd',fill:'var(--shape-seats)'}),
 h.rect.attrs({x:'-52',y:'-34',width:'105',height:'68',fill:'#5d8f45'})),name).key(name).on('click',outline.start(name)))),
 h.p.class('help').children('This replaces all five outlines. Undo brings yours back.')]),
 roofed(p)&&h.div.class('inspector-group').children(Button(h,'button wide','Roof panels and colors').on('click',outline.roofPanels())),
 ]
}
