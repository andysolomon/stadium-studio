import {useEffect,useRef,useState} from 'react'
import {Armchair,Box,Camera,Check,Download,FileJson,FolderArchive,Image,Layers,PenTool} from 'lucide-react'
import {active,fmt,notify,useEditor} from '../app/store'
import {scopedName} from '../model/project'
import {Modal,SegmentButtons,Select,Toggle} from './controls'
import {baseName,capture,download,projectFile,seatCsv,svgFile} from '../export/files'
import {activeSite} from '../render/stage'
import {close} from './Projects'
import type {ModelOptions} from '../export/model'
const choices=[
 {value:'JSON',label:'Project',icon:<FileJson/>,detail:'Editable JSON'},
 {value:'GLB',label:'GLB model',icon:<Box/>,detail:'Binary glTF'},
 {value:'OBJ',label:'OBJ model',icon:<FolderArchive/>,detail:'ZIP with materials'},
 {value:'PNG',label:'Image',icon:<Image/>,detail:'Current camera'},
 {value:'CSV',label:'Seats',icon:<Armchair/>,detail:'Seat schedule'},
 {value:'SVG',label:'Drawing',icon:<PenTool/>,detail:'Plan or section'},
] as const
type Format=typeof choices[number]['value']
export function ExportDialog({shot=false}:{shot?:boolean}){
 const e=useEditor(),p=e.project
 const [format,pick]=useState<Format>(shot?'PNG':e.exportSelection?'GLB':'JSON')
 const [options,choose]=useState<ModelOptions>({format:'GLB',quality:1,seats:true,crowd:!!e.exportSelection&&active(e)==='crowd',context:!!e.exportSelection&&active(e)==='site',scope:e.exportSelection?'Selection':'Everything',selection:e.selected,site:activeSite(e),isolated:e.isolate,expanded:false})
 const update=(a:Partial<ModelOptions>)=>choose(old=>({...old,...a}))
 const [progress,report]=useState<number|null>(null),[err,issue]=useState(''),[scale,resolution]=useState('2×'),[clear,transparent]=useState(false)
 const running=progress!==null
 const [done,complete]=useState('')
 const cancel=useRef<AbortController|undefined>(undefined)
 useEffect(()=>()=>cancel.current?.abort(),[])
 const model=format==='GLB'||format==='OBJ'
 const filename=baseName(p.name)+(model&&options.scope==='Selection'?'-'+baseName(scopedName(p,active(e))):format==='CSV'?'-seats':format==='SVG'?'-'+e.view:'')+'.'+(format==='OBJ'?'zip':format.toLowerCase())
 const write=async()=>{
 const controller=cancel.current=new AbortController(),signal=controller.signal
 const step=(n:number)=>{if(!signal.aborted)report(n)}
 issue('');complete('');step(.01)
 try{
 let file:Blob
 if(format==='JSON')file=projectFile(p)
 else if(format==='PNG')file=await capture(parseFloat(scale),clear)
 else if(format==='CSV')file=await seatCsv(p,e.layout,step)
 else if(format==='SVG')file=svgFile()
 else{
 const {exportModel}=await import('../export/model')
 file=await exportModel(p,e.layout,{...options,format},step,signal)
 }
 if(signal.aborted)return
 if(file.size<4)throw new Error('The file was empty.')
 download(file,filename)
 complete(filename+' · '+(file.size>1048576?(file.size/1048576).toFixed(1)+' MB':Math.ceil(file.size/1024)+' KB'))
 notify('Exported '+filename)
 }catch(error){if(!signal.aborted)issue(error instanceof Error?error.message:'Could not export that file.')}
 finally{if(!signal.aborted)report(null)}
 }
 return <Modal title={shot?'Take a picture':'Export'} close={close} className="export-modal">
 <fieldset className="plain stack" disabled={running}>
 {!shot&&<div className="export-grid">
 {choices.map(c=><button key={c.value} type="button" aria-pressed={format===c.value} disabled={c.value==='PNG'&&e.view!=='Model'||c.value==='SVG'&&!['Section','Plan'].includes(e.view)} onClick={()=>{pick(c.value);issue('');complete('')}}>
 {c.icon}<strong>{c.label}</strong><small>{c.detail}</small>
 </button>)}
 </div>}
 {format==='JSON'&&<p className="help">Includes the editable design, uploaded graphics, saved site, cameras and seed. To reopen it, choose Import project file.</p>}
 {format==='SVG'&&<p className="help">Save the {e.view.toLowerCase()} as a scalable vector drawing with the current colors.</p>}
 {format==='CSV'&&<p className="help">One row for each of the {fmt(e.layout.total)} physical seats, with its ID, location in meters, angle, style, color and occupancy.</p>}
 {format==='PNG'&&<>
 <div className="row shot-header"><Camera size={20}/><span>Current 3D camera, without editing controls</span></div>
 <SegmentButtons label="Image size" value={scale} items={['1×','2×','3×']} onChange={resolution}/>
 <Toggle label="Transparent background" checked={clear} onChange={transparent}/>
 </>}
 {model&&<>
 <Select label="Include" value={options.scope} items={['Everything','Visible','Selection'] as const} onChange={scope=>update({scope})}/>
 {options.scope==='Selection'&&<p className="row help"><Layers size={15}/>{e.selected.map(k=>scopedName(p,k)).join(', ')}</p>}
 <SegmentButtons label="Export detail" items={['Draft','Standard','Fine'] as const} value={(['Draft','Standard','Fine'] as const)[options.quality]} onChange={v=>update({quality:v==='Fine'?2:v==='Draft'?0:1})}/>
 <Toggle label="Seat geometry" checked={options.seats} onChange={seats=>update({seats})}/>
 <Toggle label="Supporters" checked={options.crowd} disabled={!p.crowd.enabled} onChange={crowd=>update({crowd})}/>
 <Toggle label="Site context" checked={options.context} disabled={options.site.kind==='Studio'} onChange={context=>update({context})}/>
 {format==='GLB'&&<Toggle label="Expand repeated geometry" checked={options.expanded} onChange={expanded=>update({expanded})}/>}
 <p className="help">Assembled geometry in meters. Temporary cuts and highlights are excluded. {format==='GLB'&&!options.expanded?'Uses EXT_mesh_gpu_instancing. Expand for viewers without instancing support.':'Expanded seats and crowds can create large files. Draft detail uses less memory.'}</p>
 </>}
 </fieldset>
 {running&&<div className="stack export-progress" role="status"><span>Preparing {format}…</span><progress value={progress} max="1"/></div>}
 {err&&<p role="alert" className="warning">{err}</p>}
 {done&&<div className="row success" role="status"><Check size={16}/>{done}</div>}
 <div className="modal-actions"><button className="button" type="button" onClick={close}>{running?'Cancel':'Close'}</button><span className="grow"/>
 <button type="button" className="button primary" disabled={running} onClick={write}><Download size={16}/>Download {format}</button></div>
 </Modal>
}
