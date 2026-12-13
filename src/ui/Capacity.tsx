import {useState} from 'react'
import {ArrowUpRight,ChevronRight,LoaderCircle,PenTool,Target as Crosshair} from 'lucide-react'
import {type Corner,type Side,shapes,sides,corners,cornerTypes,labels} from '../model/project'
import {setShape} from '../model/presets'
import type {FitResult} from '../engine/capacity'
import {current,edit,fmt,notify,problem,select,set,useEditor,command,goView} from '../app/store'
import {Numeric,PanelGroup,Select,Toggle,SegmentButtons} from './controls'
import {PlanThumb} from './profiles'

export function runCapacity(side?:Side){
 const e=current()
 if(e.busy)return
 const worker=new Worker(new URL('../workers/capacity.worker.ts',import.meta.url),{type:'module'})
 const finish=()=>{set({busy:''});worker.terminate()}
 set({busy:'Fitting capacity'})
 worker.onmessage=({data}:{data:{ok:boolean;result:FitResult;error:string}})=>{
 finish()
 if(!data.ok){notify(data.error,true);return}
 if(current().revision!==e.revision){notify('Project changed during fitting. Run the fit again.');return}
 if(data.result.changed){
 edit('Fit capacity',p=>Object.assign(p,data.result.project),false)
 if(current().view==='Model')command('fit')
 }
 const diff=data.result.achieved-e.project.layout.target
 notify(diff===0?'Capacity target reached.':data.result.changed?fmt(data.result.achieved)+' seats · '+fmt(Math.abs(diff))+(diff>0?' above':' below')+' target':'No closer fit found. Try unlocking a parameter.')
 }
 worker.onerror=()=>{finish();problem(new Error('Unable to run capacity fitting.'))}
 worker.postMessage({project:e.project,side})
}
export function Capacity({compact=false}:{compact?:boolean}){
 const e=useEditor(),p=e.project,l=e.layout,a=p.layout
 const [scope,limit]=useState<Side|'All'>('All')
 const diff=e.layout.total-a.target
 return <>
 {!compact&&<PanelGroup title="Bowl layout">
 <button className="plan-link" onClick={()=>goView('Plan')} aria-label="Open seating plan"><PlanThumb l={l} p={p}/><ArrowUpRight size={16}/></button>
 <Select label="Shape" items={shapes.filter(s=>s==='Surveyed'?a.survey:s!=='Freeform'||a.form)} value={a.shape} onChange={v=>{edit('Change shape',p=>setShape(p,v),false);command('fit')}}/>
 <Numeric label="Corner radius" value={a.radius} min={0} max={60} step={.5} unit="m" disabled={!['Custom','Asymmetric','Rounded rectangle','Octagonal','Open end','Horseshoe'].includes(a.shape)} onChange={v=>edit('Corner radius',p=>p.layout.radius=v)}/>
 <button type="button" className="button wide" onClick={()=>goView('Shape')}><PenTool size={15}/>{a.shape==='Freeform'?'Edit the outline':'Draw the outline'}</button>
 </PanelGroup>}
 <PanelGroup title="Capacity">
 <SegmentButtons label="Generation mode" items={['Geometry','Target'] as const} value={a.mode} onChange={v=>edit('Capacity mode',p=>p.layout.mode=v)}/>
 <div className="capacity-result"><span className="muted">Physical seats</span><strong>{fmt(l.total)}</strong></div>
 <Numeric label="Target seats" value={a.target} min={100} max={300000} step={1} onChange={v=>edit('Set target',p=>{p.layout.target=v;p.layout.mode='Target'})}/>
 <div className="capacity-meter" role="img" aria-label={fmt(l.total)+' of '+fmt(a.target)+' seats'}><span style={{width:Math.min(100,l.total/a.target*100)+'%'}}/></div>
 <p className="help">{!diff?'On target':fmt(Math.abs(diff))+(diff>0?' over':' under')+' target'} · {fmt(l.reserved)} reserved spaces</p>
 {a.mode==='Target'||compact?<>
 <Select label="Adjust" items={[{value:'All',label:'All stands'},...sides.map(value=>({value,label:p.stands[value].name,disabled:!p.stands[value].enabled}))] as const} value={scope} onChange={limit}/>
 <Toggle label="Allow spacing changes" checked={!a.lockSpacing} onChange={v=>edit('Spacing lock',p=>p.layout.lockSpacing=!v)}/>
 <Toggle label="Allow corner changes" checked={!a.lockCorners} disabled={scope!=='All'} onChange={v=>edit('Corner lock',p=>p.layout.lockCorners=!v)}/>
 <Toggle label="Allow tier changes" checked={!a.lockTiers} disabled={scope!=='All'} onChange={v=>edit('Tier count lock',p=>p.layout.lockTiers=!v)}/>
 <p className="help">Fitting adjusts unlocked rows. Final counts exclude aisles, portals and reserved spaces.</p>
 </>:null}
 <button type="button" className="button primary wide" disabled={!!e.busy} onClick={()=>{
 if(a.mode!=='Target')edit('Capacity mode',p=>p.layout.mode='Target')
 runCapacity(scope==='All'?undefined:scope)
 }}>{e.busy?<LoaderCircle className="spin" size={16}/>:<Crosshair size={16}/>}{e.busy||'Fit to target'}</button>
 </PanelGroup>
 <PanelGroup title="Seats by stand">
 {sides.map(k=><button key={k} className="line-action" onClick={()=>select(k)} type="button"><span className="truncate">{p.stands[k].name}</span><span className="grow"/><span className="mono">{fmt(l.bySide[k])}</span><ChevronRight size={14}/></button>)}
 <p className="help">Adjacent stands share their corner blocks.</p>
 </PanelGroup>
 </>
}
export function CornersEditor({which}:{which?:Corner}){
 const e=useEditor(),p=e.project
 return <>
 {(which?[which]:corners).map(k=>{
 const spec=p.corners[k]
 const z=e.layout.zones.find(z=>z.part===k)!
 return <PanelGroup title={labels[k]} key={k}>
 <Toggle label="Connect stands" checked={spec.enabled} onChange={v=>edit('Toggle corner',p=>p.corners[k].enabled=v)}/>
 <Select label="Connection" items={cornerTypes} value={spec.type} onChange={v=>edit('Corner style',p=>p.corners[k].type=v)}/>
 <Numeric label="Sections" value={spec.sections} buttons min={1} max={12} disabled={!z.decks.length} onChange={v=>edit('Corner sections',p=>p.corners[k].sections=v)}/>
 <p className="help">{z.enabled?z.extra||fmt(z.capacity)+' seats across '+z.decks.length+' tier'+(z.decks.length===1?'':'s'):'Open corner'}</p>
 </PanelGroup>
 })}
 {which&&<div className="inspector-group"><button className="button wide" type="button" onClick={()=>edit('Apply to all corners',p=>{for(const k of corners)p.corners[k]={...p.corners[which]}})}>Apply to all corners</button></div>}
 </>
}
