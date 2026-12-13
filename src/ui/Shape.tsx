import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type KeyboardEvent,type PointerEvent as Press} from 'react'
import {create} from 'zustand'
import {ArrowUp,Copy,Move,MoveVertical,Plus,Trash2} from 'lucide-react'
import {mirrors,openingCovers,sides,type Form,type Project,type Spot} from '../model/project'
import {command,copyProject,current,edit,endPreview,goView,notify,preview,select,set,useEditor,useMetrics,type Editor} from '../app/store'
import {addPoint,applyForm,clearRoof,hasHeight,leastPoints,mirrorForm,movePoint,pointsOf,raiseRoof,removePoint,rimHeight,setPoint,shapeLayers,starterForm,starters,traceForm,twin,type ShapeLayer} from '../engine/reshape'
import {curve,sculpt} from '../engine/form'
import {bowlFloor} from '../engine/plan'
import type {Layout} from '../engine/layout'
import {openProject} from '../storage/library'
import {runtime} from '../render/stage'
import {Numeric,PanelGroup,SegmentButtons,Select,Toggle} from './controls'
import {lengthText,usePrefs} from './preferences'
import {planArc,planCoord} from './profiles'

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

/** The outline as a drag has it now. The model follows as fast as it can be rebuilt. */
const useDraft=create<{form?:Form}>(()=>({}))
const traced=new WeakMap<Layout,Form>()
function formOf(e:Editor){
 if(e.project.layout.shape==='Freeform'&&e.project.layout.form)return e.project.layout.form
 let form=traced.get(e.layout)
 if(!form)traced.set(e.layout,form=traceForm(e.project,e.layout))
 return form
}
const formNow=()=>useDraft.getState().form??formOf(current())
/** A surveyed venue keeps its outline. It can only be reshaped as a copy. */
const fixed=(p:Project)=>p.layout.shape==='Surveyed'
/** Whether the roof on the model is the one these outlines describe, or will be after the first edit. */
const roofed=(p:Project)=>p.layout.shape==='Freeform'?p.roof.kind==='Freeform':p.roof.kind!=='None'
const onRoof=(layer:ShapeLayer)=>layer==='edge'||layer==='lift'
const canEdit=(p:Project,layer:ShapeLayer)=>!fixed(p)&&(!onRoof(layer)||roofed(p))
const apply=(layer:ShapeLayer,form:Form)=>(p:Project)=>applyForm(p,form,layer==='front'||layer==='rim'||p.layout.shape!=='Freeform')

let timer:ReturnType<typeof setTimeout>|undefined
function showDraft(layer:ShapeLayer,form:Form){
 useDraft.setState({form})
 if(timer)return
 // Leave at least as much time between rebuilds as each one takes, so the handle stays under the pointer.
 timer=setTimeout(()=>{
 timer=undefined
 const form=useDraft.getState().form
 if(form)preview(apply(layer,form))
 },Math.min(420,Math.max(24,useMetrics.getState().stats.generation*1.3)))
}
function dropDraft(){clearTimeout(timer);timer=undefined;useDraft.setState({form:undefined})}
function commit(label:string,layer:ShapeLayer,form:Form,group=false){
 dropDraft()
 return edit(label,apply(layer,form),group)
}
function cancel(){dropDraft();endPreview()}
const choose=(point:number)=>{const {shape}=current();if(shape.point!==point)set({shape:{...shape,point}})}
function remove(point:number){
 const {shape:{layer}}=current(),form=formNow(),next=removePoint(form,layer,point)
 if(next===form)return
 if(commit('Remove point',layer,next))choose(Math.max(0,Math.min(point,pointsOf(next,layer).length-1)))
}
function onPointKey(ev:KeyboardEvent,i:number){
 const {shape:{layer}}=current(),form=formNow(),p=pointsOf(form,layer)[i],n=ev.shiftKey?10:1
 const step=({ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]} as Record<string,number[]>)[ev.key]
 const up=ev.key==='PageUp'?n:ev.key==='PageDown'?-n:0
 if(!p||ev.ctrlKey||ev.metaKey||ev.altKey)return
 if(step)commit('Move point',layer,movePoint(form,current().project,layer,i,p.e+step[0],p.s+step[1]),true)
 else if(up&&hasHeight(layer))commit('Change height',layer,setPoint(form,layer,i,{h:p.h+up}),true)
 else if(ev.key==='Delete'||ev.key==='Backspace')remove(i)
 else if(ev.key==='Enter'||ev.key===' ')choose(i)
 else return
 ev.preventDefault();ev.stopPropagation()
}
const place=(p:Spot)=>`${Math.abs(Math.round(p.e))} m ${p.e<0?'west':'east'}, ${Math.abs(Math.round(p.s))} m ${p.s<0?'north':'south'}`

type Grab={id:number;layer:ShapeLayer;index:number;mate:number;form:Form;x:number;y:number;from:Spot;scale:number;moved:boolean;label:string}
const line=(points:readonly (readonly [number,number])[],close=true)=>'M'+points.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join('L')+(close?'Z':'')
function Knob({x,y,on,sharp,color}:{x:number;y:number;on:boolean;sharp?:boolean;color:string}){
 const r=on?6.5:5,paint={fill:on?color:'var(--field)',stroke:on?'var(--field)':color,strokeWidth:2}
 return <><circle className="knob-hit" cx={x} cy={y} r="15"/>{sharp?<rect className="knob" x={x-r} y={y-r} width={r*2} height={r*2} transform={`rotate(45 ${x} ${y})`} {...paint}/>:<circle className="knob" cx={x} cy={y} r={r} {...paint}/>}</>
}

/** Handles drawn over the 3D model. Dragging one up or down sets its height. */
function ModelHandles(){
 const e=useEditor(),draft=useDraft(s=>s.form),unit=usePrefs(s=>s.units)
 useMetrics(m=>m.stats.renders)
 const {layout:l,project:p,shape:{layer,point}}=e,form=draft??formOf(e),points=pointsOf(form,layer)
 const grab=useRef<Grab>(undefined),lifts=hasHeight(layer),color=about[layer].color
 const front=l.decks[0]?.front.y0??0
 const path=useMemo(()=>{
 if(layer==='lift')return[]
 const steps=curve(pointsOf(form,layer),layer==='rim'?5:9),surface=layer==='edge'?sculpt(form,p.roof.thickness).height:undefined
 return steps.map(q=>({x:q.s,z:-q.e,y:surface?surface(q.s,-q.e):layer==='wall'?q.h:layer==='rim'?rimHeight(l,q.e,q.s):front}))
 },[form,layer,l,p.roof.thickness])
 const stage=runtime.stage
 if(!stage||onRoof(layer)&&!roofed(p))return null
 const at=(q:{e:number;s:number},h:number)=>stage.screen(q.s,h,-q.e)
 const height=(q:Spot)=>lifts?q.h:layer==='rim'?rimHeight(l,q.e,q.s):front
 function down(ev:Press<SVGGElement>,i:number){
 if(ev.button)return
 choose(i)
 if(!lifts)return
 const q=points[i],low=at(q,q.h),high=at(q,q.h+10)
 ev.currentTarget.setPointerCapture(ev.pointerId)
 // Seen from straight above a metre up has no length on screen, so give it some.
 grab.current={id:ev.pointerId,layer,index:i,mate:twin(form,layer,i),form,x:ev.clientX,y:ev.clientY,from:q,scale:Math.max(.5,(low.y-high.y)/10),moved:false,label:'Change height'}
 }
 function move(ev:Press){
 const g=grab.current
 if(!g||g.id!==ev.pointerId)return
 if(!g.moved&&Math.abs(ev.clientY-g.y)<3)return
 g.moved=true
 showDraft(g.layer,setPoint(g.form,g.layer,g.index,{h:g.from.h-(ev.clientY-g.y)/g.scale},g.mate))
 }
 function end(ev:Press,keep:boolean){
 const g=grab.current
 if(!g||g.id!==ev.pointerId)return
 grab.current=undefined
 const form=useDraft.getState().form
 if(keep&&g.moved&&form)commit(g.label,g.layer,form);else cancel()
 }
 return <svg className="shape-handles" aria-hidden>
 {path.length>0&&<path d={line(path.map(q=>{const v=stage.screen(q.x,q.y,q.z);return[v.x,v.y]}))} fill="none" stroke={color} strokeWidth="1.9"/>}
 {!fixed(p)&&points.map((q,i)=>{
 const on=i===point,head=at(q,height(q)),base=at(q,0),text=lengthText(q.h,unit,unit==='ft'?0:1)
 return <g key={i}>
 {lifts&&<g stroke={color} fill={color} opacity={on?1:.5}><path d={`M${base.x} ${base.y}L${head.x} ${head.y}`} strokeWidth={on?1.6:1} strokeDasharray={on?undefined:'2 3'}/><ellipse cx={base.x} cy={base.y} rx="3" ry="1.8" stroke="none"/></g>}
 <g className={'shape-knob'+(lifts?' lifts':'')} data-knob={i} onPointerDown={ev=>down(ev,i)} onPointerMove={move} onPointerUp={ev=>end(ev,true)} onPointerCancel={ev=>end(ev,false)}><Knob x={head.x} y={head.y} on={on} sharp={q.sharp} color={color}/></g>
 {on&&lifts&&<g className="shape-tip" transform={`translate(${head.x} ${head.y-17})`}><rect x={-(text.length*7.2+16)/2} y="-18" width={text.length*7.2+16} height="22" rx="5"/><text y="-3" textAnchor="middle">{text}</text></g>}
 </g>
 })}
 </svg>
}

/** Lines of equal height across the roof. */
function contours(form:Form,thickness:number,T:(e:number,s:number)=>readonly [number,number]){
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
}
type Frame={k:number;x:number;y:number}
/** Seats, aisles and pitch as built, in metres. The outlines go on top in pixels. */
function Ground({l,p,k}:{l:Layout;p:Project;k:number}){
 const ev=l.event,w=ev.surfaceLength,h=ev.surfaceWidth
 const [blocks,aisles]=useMemo(()=>[
 l.decks.map(d=>planArc(l,d.part,d.front,d.back)).join(''),
 l.decks.map(d=>Array.from({length:d.config.sections+1},(_,i)=>line([planCoord(l,d.part,d.front,i/d.config.sections),planCoord(l,d.part,d.back,i/d.config.sections)],false)).join('')).join(''),
 ],[l])
 return <g>
 <path d={blocks} fill="var(--shape-seats)" stroke="var(--panel)" strokeWidth={1.4/k}/>
 <path d={aisles} fill="none" stroke="var(--panel)" strokeOpacity=".75" strokeWidth={.8/k}/>
 {ev.stage?<rect x={-ev.stage.z-ev.stage.l/2} y={ev.stage.x-ev.stage.w/2} width={ev.stage.l} height={ev.stage.w} rx={ev.stage.kind==='center'?ev.stage.w/2:0} fill="#262c34"/>:
 <g transform={`translate(${-ev.centerZ} 0)`}><rect x={-w/2} y={-h/2} width={w} height={h} rx={p.sport.kind==='Ice hockey'?Math.min(8,h*.35):0} fill={p.sport.color}/><g fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth={1.1/k}><path d={`M0 ${-h/2}V${h/2}`}/><circle r={h*.13}/></g></g>}
 </g>
}
function OutlinePlan(){
 const e=useEditor(),draft=useDraft(s=>s.form),unit=usePrefs(s=>s.units)
 const {layout:l,project:p,shape:{layer,point}}=e,form=draft??formOf(e),points=pointsOf(form,layer)
 const box=useRef<SVGSVGElement>(null),grab=useRef<Grab>(undefined),held=useRef<Frame>(undefined),focus=useRef(false)
 const [size,measure]=useState({w:0,h:0})
 useLayoutEffect(()=>{
 const el=box.current!,read=()=>measure({w:el.clientWidth,h:el.clientHeight})
 const seen=new ResizeObserver(read);seen.observe(el);read()
 return()=>seen.disconnect()
 },[])
 useEffect(()=>{if(focus.current){focus.current=false;box.current?.querySelector<SVGElement>(`[data-point="${point}"]`)?.focus()}})
 const shown=roofed(p),editable=canEdit(p,layer)
 const lines=useMemo(()=>({front:curve(form.front),rim:curve(form.rim),wall:curve(form.wall),edge:curve(form.roof.edge)}),[form])
 const hole=useMemo(()=>{
 if(!shown)return[]
 const roof=sculpt(form,p.roof.thickness)
 return Array.from({length:90},(_,i)=>{const t=i*Math.PI/45,r=roof.reach(t).inner;return{e:-(roof.center.z+Math.sin(t)*r),s:roof.center.x+Math.cos(t)*r}})
 },[form,shown,p.roof.thickness])
 // The drawing keeps still while a point moves.
 const frame=useMemo(()=>{
 const all=[...lines.wall,...shown?lines.edge:[]],es=all.map(q=>q.e),ss=all.map(q=>q.s)
 const e0=Math.min(...es),e1=Math.max(...es),s0=Math.min(...ss),s1=Math.max(...ss)
 const side=size.w<520?52:120,k=Math.max(.05,Math.min((size.w-side)/(e1-e0),(size.h-64)/(s1-s0)))
 return{k,x:size.w/2-(e0+e1)/2*k,y:size.h/2-6-(s0+s1)/2*k}
 },[lines,shown,size])
 const f=draft&&held.current?held.current:held.current=frame
 const T=(e:number,s:number)=>[f.x+e*f.k,f.y+s*f.k] as const
 const trace=(path:readonly {e:number;s:number}[])=>line(path.map(q=>T(q.e,q.s)))
 const level=useMemo(()=>layer==='lift'&&shown&&size.w?contours(form,p.roof.thickness,T):undefined,[form,layer,shown,p.roof.thickness,f.k,f.x,f.y])
 const spot=(ev:Press)=>{const r=box.current!.getBoundingClientRect();return{e:(ev.clientX-r.left-f.x)/f.k,s:(ev.clientY-r.top-f.y)/f.k}}
 function down(ev:Press<SVGSVGElement>){
 if(ev.button||!editable||grab.current)return
 const el=ev.target as Element,at=spot(ev),key=el.closest('[data-point]')?.getAttribute('data-point')
 let next=form,index=Number(key),label='Move point',moved=false
 if(key==null){
 const add=layer==='lift'?el.closest('[data-roof]'):el.closest('[data-line]')
 if(!add)return
 const surface=sculpt(form,p.roof.thickness),made=addPoint(form,layer,at.e,at.s,(e,s)=>surface.height(s,-e))
 if(!made){notify(`${layerName(layer)} already has all the points it can hold.`);return}
 next=made.form;index=made.index;label='Add point';moved=true;focus.current=true
 }
 ev.currentTarget.setPointerCapture(ev.pointerId)
 choose(index)
 grab.current={id:ev.pointerId,layer,index,mate:twin(next,layer,index),form:next,x:ev.clientX,y:ev.clientY,from:pointsOf(next,layer)[index],scale:1,moved,label}
 if(moved)useDraft.setState({form:next})
 }
 function move(ev:Press){
 const g=grab.current
 if(!g||g.id!==ev.pointerId)return
 if(!g.moved&&Math.hypot(ev.clientX-g.x,ev.clientY-g.y)<3)return
 g.moved=true
 showDraft(g.layer,movePoint(g.form,p,g.layer,g.index,g.from.e+(ev.clientX-g.x)/f.k,g.from.s+(ev.clientY-g.y)/f.k,g.mate))
 }
 function end(ev:Press,keep:boolean){
 const g=grab.current
 if(!g||g.id!==ev.pointerId)return
 grab.current=undefined
 const form=useDraft.getState().form
 if(keep&&g.moved&&form)commit(g.label,g.layer,form);else cancel()
 }
 const color=about[layer].color,metres=unit==='ft'?150*.3048:50,bar=metres*f.k,right=size.w-18,[cx,cy]=T(0,0)
 return <svg ref={box} className={'shape-plan'+(editable?'':' is-fixed')} role="group" aria-label="Stadium outline" onPointerDown={down} onPointerMove={move} onPointerUp={ev=>end(ev,true)} onPointerCancel={ev=>end(ev,false)}>
 {size.w>0&&<>
 <path d={trace(lines.wall)} fill="var(--panel-2)" stroke="var(--shape-wall)" strokeOpacity={layer==='wall'?0:.7}/>
 <g transform={`translate(${f.x} ${f.y}) scale(${f.k})`}><Ground l={l} p={p} k={f.k}/></g>
 {shown&&<path data-roof d={trace(lines.edge)+trace(hole)} fillRule="evenodd" fill="var(--shape-edge)" fillOpacity={onRoof(layer)?.13:.04} stroke="var(--shape-edge)" strokeOpacity={onRoof(layer)?.9:.38} strokeDasharray={onRoof(layer)?undefined:'4 4'} strokeWidth={onRoof(layer)?1.8:1}/>}
 {shown&&layer==='lift'&&<path data-roof d={trace(hole)} fill="transparent"/>}
 {level&&<><clipPath id="shape-roof"><path d={trace(lines.edge)}/></clipPath><path clipPath="url(#shape-roof)" d={level.d} fill="none" stroke="var(--shape-edge)" strokeOpacity=".5" pointerEvents="none"/></>}
 {form.mirror!=='Off'&&!fixed(p)&&<path d={form.mirror==='North and south'?`M0 ${cy}H${size.w}`:`M${cx} 0V${size.h}`} stroke="var(--accent)" strokeDasharray="2 5" pointerEvents="none"/>}
 {layer!=='lift'&&(shown||layer!=='edge')&&<><path d={trace(lines[layer])} fill="none" stroke={color} strokeWidth="2.2" pointerEvents="none"/>{editable&&<path data-line className="shape-line" d={trace(lines[layer])}/>}</>}
 {l.clash&&<g transform={`translate(${T(-l.clash.z,l.clash.x).join(' ')})`} className="shape-clash" pointerEvents="none"><circle r="15" fillOpacity=".18"/><circle r="4.5"/></g>}
 {editable&&points.map((q,i)=>{
 const [x,y]=T(q.e,q.s)
 return <g key={i} className="shape-knob" data-point={i} role="button" tabIndex={0} aria-pressed={i===point} aria-label={`${layerName(layer)} point ${i+1} of ${points.length}, ${place(q)}${hasHeight(layer)?', '+Math.round(q.h)+' m high':''}`} onFocus={()=>choose(i)} onKeyDown={ev=>onPointKey(ev,i)}><Knob x={x} y={y} on={i===point} sharp={q.sharp} color={color}/></g>
 })}
 <g className="shape-marks" pointerEvents="none">
 <g transform={`translate(${right-8} 30)`} textAnchor="middle"><text>N</text><path d="M0 6l4 13-4-3-4 3z" fill="currentColor"/></g>
 <path d={`M${right-bar} ${size.h-18}v4h${bar}v-4`} fill="none" stroke="currentColor"/><text x={right} y={size.h-24} textAnchor="end">{unit==='ft'?'150 ft':'50 m'}</text>
 </g>
 </>}
 </svg>
}
export function ShapeView(){
 const e=useEditor(),{layer,inside}=e.shape,p=e.project,form=useDraft(s=>s.form)??formOf(e)
 const ready=useMetrics(s=>s.webgl==='available')
 useEffect(()=>{
 // Escape lets go of a point without moving it.
 const stop=(ev:globalThis.KeyboardEvent)=>{if(ev.key==='Escape'&&useDraft.getState().form){ev.preventDefault();ev.stopPropagation();cancel()}}
 window.addEventListener('keydown',stop,true)
 return()=>{window.removeEventListener('keydown',stop,true);cancel()}
 },[])
 const pick=(layer:ShapeLayer)=>set({shape:{layer,point:0,inside}})
 const editable=canEdit(p,layer)
 return <>
 {ready&&<><ModelHandles/>
 {!fixed(p)&&<p className="shape-hint over-model">{hasHeight(layer)&&<MoveVertical size={14}/>}{hasHeight(layer)?'Drag a point up or down to set its height. Drag the background to turn the model.':'This line follows the seats. Drag the background to turn the model.'}</p>}</>}
 <div className={'shape-window'+(ready?'':' only-map')}>
 <div className="shape-head between">
 <SegmentButtons label="Outline to edit" className="shape-layers" items={shapeLayers.map(value=>({value,label:about[value].name,icon:<i className="shape-dot" style={{background:about[value].color}}/>}))} value={layer} onChange={pick}/>
 <div className="shape-pick"><Select compact label="Outline" items={shapeLayers.map(value=>({value,label:about[value].name}))} value={layer} onChange={pick}/></div>
 <div className="shape-mirror"><Select compact label="Mirror" items={mirrors.map(value=>({value,label:mirrorNames[value]}))} value={form.mirror} disabled={fixed(p)} onChange={mirror=>{edit('Mirror outlines',q=>applyForm(q,mirrorForm(form,mirror)),false);choose(0)}}/></div>
 </div>
 <div className="shape-sheet"><OutlinePlan/>
 <p className="shape-hint">{fixed(p)?<>The surveyed outline is fixed.</>:editable?<><Move size={14}/>{layer==='lift'?'Drag to move a lift point. Click inside the roof to add one.':'Drag a point to move it. Click the line to add one.'}</>:'This design has no sculpted roof.'}</p>
 </div>
 </div>
 </>
}

async function reshapeCopy(){
 const e=current()
 try{
 const form=traceForm(e.project,e.layout),next=structuredClone(copyProject(e.project,e.project.name+' reshaped'))
 applyForm(next,form);clearRoof(next)
 await openProject(next,false,()=>goView('Shape'))
 }catch(err){notify(err instanceof Error?err.message:'Unable to copy this venue.',true)}
}
function Outlines({name}:{name:string}){
 const p=starterForm(name,{length:121,width:84,runoff:8,oval:false}),d=(points:Spot[])=>line(curve(points,8).map(q=>[q.e,q.s]))
 return <svg viewBox="-225 -130 385 260" aria-hidden><path d={d(p.roof.edge)} fill="var(--selected)" stroke="var(--accent)" strokeWidth="4"/><path d={d(p.rim)+d(p.front)} fillRule="evenodd" fill="var(--shape-seats)"/><rect x="-52" y="-34" width="105" height="68" fill="#5d8f45"/></svg>
}
export function shapeSummary(e:Editor){
 const form=formOf(e),{layer}=e.shape,points=pointsOf(form,layer)
 if(onRoof(layer)&&!roofed(e.project))return'No sculpted roof'
 if(layer==='lift')return points.length+' lift point'+(points.length===1?'':'s')
 const path=curve(points),wide=(k:'e'|'s')=>Math.max(...path.map(q=>q[k]))-Math.min(...path.map(q=>q[k])),unit=usePrefs.getState().units
 return`${fixed(e.project)?'':points.length+' points · '}${lengthText(wide('e'),unit,0)} by ${lengthText(wide('s'),unit,0)}`
}
export function ShapeEditor(){
 const e=useEditor(),draft=useDraft(s=>s.form),{layout:l,project:p,shape:{layer,point}}=e,unit=usePrefs(s=>s.units)
 const form=draft??formOf(e),points=pointsOf(form,layer),q=points[point],o=form.roof.opening
 const change=useCallback((label:string,next:Form)=>commit(label,layer,next,true),[layer])
 const opening=(label:string,v:Partial<typeof o>)=>change(label,{...form,roof:{...form.roof,opening:{...o,...v}}})
 function start(name:string){
 edit('Start from '+name,p=>{
 applyForm(p,starterForm(name,p.layout.floor??bowlFloor(p)))
 for(const k of sides)p.stands[k].roof=true
 p.roof.kind='Freeform';clearRoof(p)
 },false)
 set({shape:{...current().shape,layer:'edge',point:0}});command('fit')
 }
 if(fixed(p))return <div className="inspector-group">
 <p className="help">{about[layer].text}</p>
 <p className="help">{p.name} is built from survey data, so its outline is fixed here. Reshape a copy to draw on it. This project stays as it is.</p>
 <button type="button" className="button primary wide" onClick={()=>void reshapeCopy()}><Copy size={15}/>Reshape a copy</button>
 </div>
 return <>
 <div className="inspector-group">
 <p className="help">{about[layer].text}</p>
 {p.layout.shape!=='Freeform'&&<p className="help">Moving a point turns this bowl into a drawn one. Undo brings the old shape back.</p>}
 {l.clash&&<div className="shape-alert" role="status"><p>{l.clash.gap<0?'The roof cuts into the seats':'The roof is too close to the seats'} at the red marker. It needs to be {lengthText(l.clash.need,unit,0)} high there.</p>
 <button type="button" className="button" onClick={()=>edit('Raise the roof',p=>{if(p.layout.form&&l.clash)p.layout.form=raiseRoof(p.layout.form,l.clash);clearRoof(p)},false)}><ArrowUp size={15}/>Raise the roof to clear</button></div>}
 {onRoof(layer)&&!roofed(p)&&<button type="button" className="button primary wide" onClick={()=>edit('Sculpt the roof',p=>{applyForm(p,form,p.layout.shape!=='Freeform');for(const k of sides)p.stands[k].roof=true;p.roof.kind='Freeform';clearRoof(p)},false)}><Plus size={15}/>{p.roof.kind==='None'?'Add a sculpted roof':'Replace the roof with a sculpted one'}</button>}
 </div>
 {canEdit(p,layer)&&(q?<div className="inspector-group">
 <div className="between"><h3>Point {point+1}</h3><button type="button" className="icon-button" aria-label="Delete point" title="Delete point" disabled={points.length<=leastPoints(layer)} onClick={()=>remove(point)}><Trash2 size={15}/></button></div>
 <Numeric label={q.e<0?'West of center':'East of center'} value={Math.abs(q.e)} min={-380} max={380} step={.5} decimals={1} unit="m" onChange={v=>change('Move point',movePoint(form,p,layer,point,q.e<0?-v:v,q.s))}/>
 <Numeric label={q.s<0?'North of center':'South of center'} value={Math.abs(q.s)} min={-380} max={380} step={.5} decimals={1} unit="m" onChange={v=>change('Move point',movePoint(form,p,layer,point,q.e,q.s<0?-v:v))}/>
 {hasHeight(layer)&&<Numeric label="Height" value={q.h} min={layer==='wall'?3:2} max={160} step={.5} decimals={1} unit="m" onChange={h=>change('Change height',setPoint(form,layer,point,{h}))}/>}
 {layer!=='lift'&&<Toggle label="Sharp corner" checked={!!q.sharp} onChange={sharp=>change('Sharp corner',setPoint(form,layer,point,{sharp}))}/>}
 </div>:<div className="inspector-group"><p className="help">Click inside the roof to add a lift point.</p></div>)}
 {onRoof(layer)&&roofed(p)&&<PanelGroup title="Opening over the pitch">
 <Select label="Covering" items={openingCovers.map(value=>({value,label:coverNames[value]}))} value={o.cover} onChange={cover=>opening('Opening cover',{cover})}/>
 <Numeric label="Length" value={o.length} min={16} max={260} unit="m" slider onChange={length=>opening('Opening length',{length})}/>
 <Numeric label="Width" value={o.width} min={14} max={260} unit="m" slider onChange={width=>opening('Opening width',{width})}/>
 </PanelGroup>}
 <PanelGroup title="Start from">
 <div className="shape-starts">{starters.map(name=><button type="button" key={name} onClick={()=>start(name)}><Outlines name={name}/>{name}</button>)}</div>
 <p className="help">This replaces all five outlines. Undo brings yours back.</p>
 </PanelGroup>
 {roofed(p)&&<div className="inspector-group"><button type="button" className="button wide" onClick={()=>{goView('Model');select('roof')}}>Roof panels and colors</button></div>}
 </>
}
