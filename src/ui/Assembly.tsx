import {useEffect,useRef,useState} from 'react'
import {Vector3} from 'three'
import {ChevronDown,Layers,SlidersHorizontal} from 'lucide-react'
import {active,isTable,select,set,useEditor,useMetrics} from '../app/store'
import {tierLabel,scopedName,isSide,targetInfo,type Target} from '../model/project'
import {sample,edgeLerp,type Edge} from '../engine/plan'
import {roofSection} from '../geometry/roof'
import {runtime} from '../render/stage'
import {Numeric,SegmentButtons,Toggle} from './controls'

function ExplodedSettings(){
 const e=useEditor()
 const [open,show]=useState(false)
 const wrap=useRef<HTMLDivElement>(null)
 const trigger=useRef<HTMLButtonElement>(null)
 useEffect(()=>{
 if(!open)return
 const outside=(ev:Event)=>{if(!wrap.current?.contains(ev.target as Node))show(false)}
 document.addEventListener('pointerdown',outside,true)
 document.addEventListener('focusin',outside,true)
 return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('focusin',outside,true)}
 },[open])
 return <div className="assembly-controls" ref={wrap} onKeyDown={ev=>{
 if(ev.key==='Escape'&&open){ev.preventDefault();ev.stopPropagation();show(false);trigger.current?.focus()}
 }}>
 <button ref={trigger} type="button" aria-label={'Assembly settings · '+e.assembly} aria-expanded={open} className="float layer-button" onClick={()=>show(!open)}>
 <Layers size={16}/><span>{e.assembly}</span><ChevronDown size={14}/>
 </button>
 {open&&<div className="float assembly-settings" role="group" aria-label="Assembly settings">
 <div className="row"><SlidersHorizontal size={16}/><strong>Exploded view</strong></div>
 <SegmentButtons items={['Model table','All parts'] as const} label="Visible layers" value={e.assembly} onChange={assembly=>set({assembly,command:{type:'fit'}})}/>
 <p className="help">{isTable(e)?'Trace each tier and the roof. Select a layer to see its properties.':'Show the pitch, concourses, suites, decks and roof in their original finishes.'}</p>
 <Numeric label="Separation" value={e.explodeBy/100} unit="%" min={.08} max={1} step={.01} slider onChange={v=>set({explodeBy:Math.round(v*100),command:{type:'fit'}})}/>
 {isTable(e)&&<Toggle label="Layer labels" checked={e.labels} onChange={labels=>set({labels,command:{type:'fit'}})}/>}
 </div>}
 </div>
}

type Mark={n:number;x:number;y:number;label:string;target:Target;selected:boolean}
/** Attach each leader to the rightmost visible sample of its layer as the model rotates. */
function LayerPins(){
 const stage=runtime.stage,e=useEditor(),{project:p,layout:l}=e
 useMetrics(m=>m.stats.renders)
 if(!stage||!isTable(e)||!e.labels)return null
 const w=stage.canvas.clientWidth,h=stage.canvas.clientHeight
 if(w<=725||h<=510)return null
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
 if(x>mark.x&&v.z>=-1&&v.z<=1){mark.x=x;mark.y=(1-v.y)*h/2}
 }
 }
 if(mark.x>5&&mark.x<w-100&&mark.y>95&&mark.y<h-85)marks.push(mark)
 }
 const min=w-148,max=Math.max(...marks.map(m=>m.x))
 const left=Math.min(min,Math.max(w*.75,max+60))
 const clean=marks.filter((m,i)=>left-m.x>9&&!marks.some((o,j)=>j<i&&Math.abs(m.y-o.y)<43))
 return <div className="layer-pins" role="group" aria-label="Model layers">
 {clean.map(m=><button key={m.n} type="button" className="layer-pin" aria-pressed={m.selected} title={'Select '+scopedName(p,m.target)} style={{left,top:m.y}} onClick={()=>select(m.target)}>
 <i style={{width:left-m.x}} aria-hidden/><span className="mono">{String(m.n).padStart(2,'0')}</span>{m.label}
 </button>)}
 </div>
}
export function Assembly(){return <><ExplodedSettings/><LayerPins/></>}
