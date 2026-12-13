import {useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,Box,Check,Copy,FolderOpen,Image,Plus,Shuffle,Trash2,Upload} from 'lucide-react'
import {type SavedCamera} from '../model/project'
import {makePreset,templates,variationScopes,vary,type Variation} from '../model/presets'
import {solve} from '../engine/layout'
import {confirmAction,copyProject,current,dialog,edit,fmt,notify,problem,set,useEditor,command} from '../app/store'
import {importProject,library,openProject,projectById,remove,saveCopy,type ProjectCard} from '../storage/library'
import {runtime} from '../render/stage'
import {savePose} from '../render/cameras'
import {Modal,IconButton,Numeric,Select} from './controls'
import {PlanThumb} from './profiles'

export const close=()=>{set({dialog:undefined,exportSelection:false})}
export function Presets(){
 const [term,filter]=useState('')
 const [category,pick]=useState('All')
 const [index,choose]=useState(0)
 const list=useMemo(()=>templates.map((t,i)=>{
 const p=makePreset(i),l=solve(p,false)
 const category=i===16||i===17||i===1?'Schools & local':(i>=11&&i<=14)||p.sport.kind.startsWith('Basketball')||p.sport.kind==='Ice hockey'||p.sport.kind==='Tennis'?'Arenas':t.sport==='American football'?'Football':'Stadiums'
 return{...t,index:i,kind:p.sport.kind,total:l.total,shape:p.layout.shape,category}
 }),[])
 const results=list.filter(t=>(category==='All'||(category==='Famous venues'?!!t.famous:category===t.category))&&[t.name,t.kind,t.subtitle,t.shape].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
 const chosen=results.find(t=>t.index===index)??results[0]
 const create=()=>{if(chosen)void openProject(makePreset(chosen.index))}
 return <Modal title="Preset library" close={close} className="library-modal">
 <div className="preset-controls"><input type="search" aria-label="Search presets" placeholder="Find a sport, venue or shape" className="input" value={term} onChange={ev=>filter(ev.target.value)}/>
 <Select compact label="Venue type" items={['All','Famous venues','Stadiums','Football','Arenas','Schools & local']} value={category} onChange={pick}/></div>
 <div className="preset-grid">
 {results.map(t=><button key={t.index} type="button" className="preset-card" aria-pressed={chosen===t} onClick={()=>choose(t.index)} onDoubleClick={()=>openProject(makePreset(t.index))}>
 <img src={import.meta.env.BASE_URL+'presets/'+t.index+'.webp'} alt="" width={620} height={372}/>
 <span className="preset-details">
 <span className="between"><strong>{t.name}</strong>{chosen===t&&<Check size={15}/>}</span>
 <span className="muted">{t.subtitle}</span>
 <span className="mono">{fmt(t.total)} seats</span>
 </span>
 </button>)}
 {!results.length&&<div className="empty">No matches. Try another sport or category.</div>}
 </div>
 <div className="modal-actions">
 <button type="button" className="button file-link" onClick={()=>dialog('library')}><FolderOpen size={15}/>Open local</button><span className="grow"/>
 <button type="button" className="button primary" disabled={!chosen} onClick={create}><Plus size={17}/>Create {chosen?.name}</button>
 </div>
 </Modal>
}
export function Library(){
 const [rows,fill]=useState<ProjectCard[]>()
 const e=useEditor()
 const [error,alert]=useState('')
 useEffect(()=>{void library().then(fill).catch(()=>alert('The browser library is unavailable here. Import a project file to work locally.'))},[])
 const open=async(id:string,copy=false)=>{
 try{
 if(!copy&&id===current().project.id){close();return}
 const p=await projectById(id)
 await openProject(copy?copyProject(p):p)
 }catch(e){alert(e instanceof Error?e.message:'Unable to open project.')}
 }
 return <Modal title="Local projects" close={close} className="local-modal">
 <p className="help">Saved in this browser on this device. Export a project file to move your work between devices.</p>
 {error&&<p className="warning" role="alert">{error}</p>}
 <div className="local-list">
 {!rows&&!error&&<div className="empty">Opening library…</div>}
 {rows&&!rows.length&&<div className="empty"><Box size={25}/>No local projects yet. Save a project to see it here.</div>}
 {rows?.map(row=><div className="local-item" key={row.id}>
 <button type="button" className="row grow" onClick={()=>void open(row.id)}>
 <span className="swatch" style={{background:row.colors[0],borderColor:row.colors[1]}}/>
 <span className="grow">
 <strong className="truncate">{row.name}{row.id===e.project.id?' · Open':''}</strong>
 <small>{row.kind} · {fmt(row.capacity)} seats</small>
 <small>{new Date(row.modified).toLocaleString()}</small>
 </span></button>
 <IconButton label={'Duplicate '+row.name} onClick={()=>void open(row.id,true)}><Copy size={15}/></IconButton>
 <IconButton label={'Delete '+row.name} disabled={row.id===e.project.id} onClick={()=>confirmAction({title:'Delete '+row.name+'?',detail:'This removes the copy stored in this browser. This action cannot be undone.',action:'Delete',danger:true,run:()=>void remove(row.id).then(()=>dialog('library')).catch(problem)})}><Trash2 size={16}/></IconButton>
 </div>)}
 </div>
 <div className="modal-actions"><button type="button" className="button" onClick={importProject}><Upload size={16}/>Import file</button>
 <span className="grow"/><button type="button" className="button primary" onClick={()=>dialog('presets')}><Plus size={16}/>New project</button></div>
 </Modal>
}
export function ProjectName({copy=false}:{copy?:boolean}){
 const p=useEditor(e=>e.project)
 const [name,rename]=useState(copy?p.name+' copy':p.name)
 const ok=()=>{if(!name.trim())return
 if(copy)void saveCopy(name.trim())
 else{
 edit('Rename project',draft=>{
 if(draft.equipment.name===draft.name.slice(0,34))draft.equipment.name=name.trim().slice(0,34)
 draft.name=name.trim()
 },false)
 close()
 }}
 return <Modal title={copy?'Save a copy':'Rename project'} close={close}>
 <form className="stack" onSubmit={e=>{e.preventDefault();ok()}}>
 <label className="stack">Project name<input className="input" data-initial-focus type="text" autoComplete="off" value={name} maxLength={70} onChange={e=>rename(e.target.value)} onFocus={e=>e.target.select()}/></label>
 <div className="modal-actions"><button type="button" className="button" onClick={close}>Cancel</button>
 <button type="submit" className="button primary" disabled={!name.trim()}>{copy?'Save a copy':'Rename'}</button></div>
 </form>
 </Modal>
}
export function VariationDialog(){
 const p=useEditor(e=>e.project)
 const [seed,generate]=useState(p.seed===2147483646?1:p.seed+1),[scope,change]=useState<Variation>('All')
 const [draft,l]=useMemo(()=>{
 const v=structuredClone(p);vary(v,scope,seed)
 return[v,solve(v,false)] as const
 },[p,scope,seed])
 const apply=()=>{
 edit('Generate variation',p=>Object.assign(p,draft),false)
 close();command('fit')
 }
 return <Modal title="Generate variation" close={close} description="Try a repeatable variation. Locked components retain their settings.">
 <div className="variation-preview"><PlanThumb p={draft} l={l}/><div>
 <strong>{fmt(l.total)} seats</strong>
 <span>{draft.layout.shape}</span><span>{draft.facade.style}</span><span>{draft.roof.kind} roof</span><span>{draft.site.kind}</span>
 </div></div>
 <Select label="Change" items={variationScopes} value={scope} onChange={change}/>
 <Numeric label="Seed" value={seed} min={1} max={2147483646} onChange={generate}/>
 <div className="modal-actions"><button type="button" className="button" onClick={()=>generate(1+Math.floor(Math.random()*2147483645))}><Shuffle size={15}/>New seed</button>
 <button type="button" className="button primary" onClick={apply}>Apply variation</button></div>
 </Modal>
}
export function Cameras(){
 const e=useEditor(),p=e.project
 const [name,rename]=useState('View '+(p.cameras.length+1))
 const add=()=>{
 const stage=runtime.stage
 if(!stage||!name.trim())return
 const pose=savePose(stage.nav.pose(),name.trim())
 if(edit('Save camera',p=>p.cameras.push(pose),false)){rename('View '+(p.cameras.length+2));notify('Camera saved.')}
 }
 const open=(camera:SavedCamera)=>{
 close();set({tool:'Orbit',view:'Model',projection:camera.orthographic,command:{type:'restore',camera}})
 }
 return <Modal title="Saved cameras" close={close}>
 {e.view==='Model'&&<form className="row" onSubmit={ev=>{ev.preventDefault();add()}}>
 <input type="text" className="input grow" maxLength={70} value={name} aria-label="Camera name" onChange={ev=>rename(ev.target.value)}/>
 <button type="submit" className="button primary" disabled={p.cameras.length>=60||!name.trim()}>Save camera</button>
 </form>}
 {!p.cameras.length&&<div className="empty"><Image size={24}/>Saved viewpoints travel with this project.</div>}
 <div className="local-list">
 {p.cameras.map(c=><div key={c.id} className="local-item">
 <button type="button" className="line-action" onClick={()=>open(c)}><span className="truncate">{c.name}</span><span className="grow"/><ArrowUpRight size={16}/></button>
 <IconButton label={'Remove '+c.name} onClick={()=>edit('Remove camera',p=>p.cameras=p.cameras.filter(v=>v.id!==c.id),false)}><Trash2 size={16}/></IconButton>
 </div>)}
 </div>
 </Modal>
}
