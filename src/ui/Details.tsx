import {useEffect,useState} from 'react'
import type {ChairReport} from '../workers/chair-fit.worker'
import {baseName,download} from '../export/files'
import {AlertCircle,Check,Monitor,Moon,Sun} from 'lucide-react'
import {fmt,useEditor,useMetrics} from '../app/store'
import {qualityLevels,sides} from '../model/project'
import {Modal,SegmentButtons,Select,Toggle} from './controls'
import {lengthText,usePrefs,useMedia} from './preferences'
import {close} from './Projects'
import {PlanThumb} from './profiles'

export function PreferencesDialog(){
 const s=usePrefs(),change=s.update
 const high=useMedia('(prefers-contrast: more)'),motion=useMedia('(prefers-reduced-motion: reduce)'),coarse=useMedia('(pointer: coarse)')
 return <Modal title="Appearance & access" close={close}>
 <div className="stack settings">
 <h3>Appearance</h3>
 <SegmentButtons label="Theme" items={[{value:'System',label:'System',icon:<Monitor size={16}/>},{value:'Light',label:'Light',icon:<Sun size={16}/>},{value:'Dark',label:'Dark',icon:<Moon size={16}/>}]} value={s.theme} onChange={theme=>change({theme})}/>
 <Select label="Text size" items={['Standard','Large'] as const} value={s.typeSize} onChange={typeSize=>change({typeSize})}/>
 <Toggle label="Higher contrast" checked={high||s.contrast} disabled={high} onChange={contrast=>change({contrast})}/>
 <Toggle label="Reduce motion" checked={motion||s.reduceMotion} disabled={motion} onChange={reduceMotion=>change({reduceMotion})}/>
 <Toggle label="Large controls" checked={coarse||s.targets} disabled={coarse} onChange={targets=>change({targets})}/>
 {(coarse||high||motion)&&<p className="help">Your device preferences already enable the checked, unavailable settings.</p>}
 <h3>Workspace</h3>
 <Select label="Dimensions" value={s.units} onChange={units=>change({units})} items={[{value:'m',label:'Meters'},{value:'ft',label:'Feet'}] as const}/>
 <Select label="3D quality" value={s.quality} items={qualityLevels} onChange={quality=>change({quality})}/>
 <Toggle label="Ground grid" checked={s.grid} onChange={grid=>change({grid})}/>
 <Toggle label="Save changes automatically" checked={s.autoSave} onChange={autoSave=>change({autoSave})}/>
 <p className="help">Preferences stay in this browser. Projects save locally. Use Export to keep a separate copy.</p>
 <div className="modal-actions"><button type="button" className="button primary" onClick={close}>Done</button></div>
 </div>
 </Modal>
}
export function Shortcuts(){
 const groups=[
 ['Project',['Save','Ctrl / ⌘ S'],['Save a copy','Ctrl / ⌘ Shift S'],['Open local projects','Ctrl / ⌘ O'],['Import a file','Ctrl / ⌘ Shift O'],['New from preset','Shift N'],['Export','Ctrl / ⌘ E'],['Undo and redo','Ctrl / ⌘ Z · Shift Z']],
 ['Design',['Model, plan, section, mosaic, shape','1 · 2 · 3 · 4 · 5'],['Search project','/'],['Project and properties','[ · ]'],['Frame all or selection','0 · F'],['Hide, isolate, explode','H · I · X'],['Multiple selection','Shift + click'],['Context menu','Shift F10'],['Presentation','P'],['Exit mode','Esc']],
 ['Shape points',['Move 1 m','Arrow keys'],['Move 10 m','Shift + arrows'],['Raise or lower','Page up · Page down'],['Remove','Delete']],
 ['Model',['Move','Drag'],['Turn and tilt','Right drag · Ctrl drag'],['Zoom toward the pointer','Scroll']],
 ['Focused model',['Orbit or look around','Arrow keys'],['Pan','Shift + arrows'],['Zoom','+ · −'],['Walk or fly','W A S D'],['Fly down or up','Q · E'],['Move faster','Shift'],['Move between seats','Shift + arrows']],
 ['Tour',['Previous or next stop','← · →'],['Pause or play','Space'],['Take the camera','Drag, or W A S D'],['End tour','Esc']],
 ['Preferences',['Appearance & access',','],['Keyboard shortcuts','?']],
 ] as const
 return <Modal title="Keyboard shortcuts" close={close}>
 {groups.map(([title,...items])=><section key={title} className="key-group"><h3>{title}</h3>{items.map(([action,key])=><div key={action} className="between"><span>{action}</span><kbd>{key}</kbd></div>)}</section>)}
 </Modal>
}
function ChairFit(){
 const project=useEditor(e=>e.project),warnings=useEditor(e=>e.layout.warnings.length)
 const [result,show]=useState<ChairReport|'failed'>()
 useEffect(()=>{
 show(undefined)
 let worker:Worker|undefined
 try{
 worker=new Worker(new URL('../workers/chair-fit.worker.ts',import.meta.url),{type:'module'})
 worker.onmessage=({data}:{data:ChairReport})=>{show(data);worker?.terminate()}
 worker.onerror=()=>{show('failed');worker?.terminate()}
 worker.postMessage(project)
 }catch{worker?.terminate();show('failed')}
 return ()=>worker?.terminate()
 },[project])
 if(!result||result==='failed')return <p className="chair-fit" role="status">{result?'Chair fit check unavailable. Reopen Project details to retry.':'Checking chair fit…'}</p>
 const {counts:c,file,example}=result
 const issues=c.pairs+c.boundary+c.support
 return <section aria-label="Chair fit" className="chair-fit">
 <h3 className="row">{issues>0?<AlertCircle size={16}/>:null}Chair fit</h3>
 {!warnings&&!issues&&c.chairs>0&&<div className="row success"><Check size={16}/>No layout warnings</div>}
 <p className="help" role="status">{c.chairs?fmt(c.chairs)+' individual chairs checked at Fine detail.':'No individual chairs to check.'} {c.excluded>0&&fmt(c.excluded)+' bench or terrace positions excluded.'}</p>
 {c.chairs>0&&<>
 <div className="definition-list">
 <div className="between"><span>Overlapping pairs</span><strong>{fmt(c.pairs)}</strong></div>
 <div className="between"><span>Chairs outside their span</span><strong>{fmt(c.boundary)}</strong></div>
 <div className="between"><span>Mounts beyond the tread</span><strong>{fmt(c.support)}</strong></div>
 </div>
 {example&&<p className="help">Overlapping seat IDs include {example}.</p>}
 {issues>0&&<>
 <p className="help">Check spacing, direction and row depth. One chair can appear in several counts. Mounts are checked in plan. Seat IDs and capacity are unchanged.</p>
 <button type="button" className="button" onClick={()=>download(file,baseName(project.name)+'-chair-fit.csv')}>Download chair conflicts (CSV)</button>
 </>}
 </>}
 </section>
}
export function Statistics(){
 const {project:p,layout:l}=useEditor(),stats=useMetrics(m=>m.stats),unit=usePrefs(s=>s.units)
 const area=unit==='ft'?l.footprint/.3048**2:l.footprint
 const ev=l.event
 const rows:[string,string|number][]=[
 ['Physical seats',fmt(l.total)],['Target',fmt(p.layout.target)],['Reserved spaces',fmt(l.reserved)],
 ...(ev.active?[
  ['Event layout',ev.config.layout] as [string,string],
  ['Event capacity',fmt(ev.eventCapacity)] as [string,string],
  ...(ev.floorSeats?[['Temporary floor seats','+'+fmt(ev.floorSeats)] as [string,string]]:[]),
  ...(ev.standingCapacity?[['Standing pit (GA)','+'+fmt(ev.standingCapacity)] as [string,string]]:[]),
  ...(ev.blockedBowlSeats?[['Curtained bowl seats','−'+fmt(ev.blockedBowlSeats)] as [string,string]]:[]),
 ]:[]),
 ['Seating sections',fmt(l.sections)],['Maximum tiers',l.tiers],['Suites',l.suites],
 ['Approximate roof cover',Math.round(l.roofCoverage*100)+'%'],['Height',lengthText(l.height,unit)],
 ['Envelope area',fmt(Math.round(area))+' '+unit+'²'],
 ]
 return <Modal title="Project details" close={close} className="stats-modal">
 <div className="stats-main"><PlanThumb p={p} l={l}/><div><h3>{p.name}</h3><p>{p.sport.kind}</p><p>{p.layout.shape}</p></div></div>
 {l.warnings.length>0&&<div className="diagnostics">{l.warnings.map(v=><div key={v} className="row"><AlertCircle size={15}/><span>{v}</span></div>)}</div>}
 <ChairFit/>
 <h3>Capacity and dimensions</h3>
 <div className="definition-list">{rows.map(([label,n])=><div key={label} className="between"><span>{label}</span><strong className="mono">{n}</strong></div>)}</div>
 <h3>Capacity by stand</h3>
 <div className="definition-list">{sides.map(k=><div key={k} className="between"><span>{p.stands[k].name}</span><strong className="mono">{fmt(l.bySide[k])}</strong></div>)}</div>
 <h3>Last model frame</h3>
 <div className="definition-list">
 {[['Rendered triangles',fmt(stats.triangles)],['Draw calls',fmt(stats.calls)],['Generation',Math.round(stats.generation)+' ms'],['Recent frame rate',stats.fps?stats.fps+' fps':'Idle']].map(([label,v])=><div className="between" key={label}><span>{label}</span><strong className="mono">{v}</strong></div>)}
 </div>
 <p className="help">Seat counts include the modeled seating layout across all stands, including temporarily hidden components. Sightlines, envelope measurements and clearances are design estimates. They do not certify code compliance.</p>
 </Modal>
}
export function Guide(){
 return <Modal title="Studio guide" close={close}>
 <div className="guide stack">
 <h3>Shape the bowl</h3>
 <p>Pick a stand in the project tree or click a tier directly in the model. Change row count, pitch or spacing in Properties. Link opposing stands to apply future edits together.</p>
 <h3>Draw your own outline</h3>
 <p>Shape holds five outlines: front row, seating, outer wall, roof edge and roof surface. Drag a point on the plan to move it, or drag the same point up and down on the model to set its height. Pushing the seating out adds rows. Famous venues open as a copy, so the original stays accurate.</p>
 <h3>Check the plan</h3>
 <p>Plan shows actual seating blocks around the field. Select a block, then open Section to inspect its tier and sightlines. The capacity planner tries unlocked dimensions and reports the resulting seat count.</p>
 <p>Open Project details to check individual chairs against their neighbours and treads. Download the conflict list and match the IDs to the seat CSV. The check keeps your chosen capacity and direction.</p>
 <h3>Paint a stand</h3>
 <p>In Mosaic, choose Text, Image or Pattern. Preview its position on real seats, then apply it. Section patterns have priority over tier, stand and stadium colors.</p>
 <h3>Step inside</h3>
 <p>Choose Explore, then Seat for the view from a chair. Drag to look around. Outside a seat, the model moves like a map: drag to move, right drag to turn and tilt, and scroll to zoom. On a touch screen, drag one finger to move, pinch to zoom, twist to turn and slide two fingers up or down to tilt. The properties panel includes seat, row and section controls.</p>
 <h3>Take the tour</h3>
 <p>In Explore, choose Tour to visit the stadium stop by stop, from the gates to the farthest seat, or pick a shorter tour of the food, the tunnels and stairs, the clubs, or the team’s rooms. Drag to look around, then resume. Edit opens the part you are looking at in Design. The tour’s lighting and crowd are for show and never change your project.</p>
 <h3>Try a location</h3>
 <p>Site preview lets you change the surroundings without rebuilding the venue. Use a school campus, a city sample, or import a local WGS84 GeoJSON FeatureCollection up to 4 MB. Building polygons can include height in meters or floor counts. Line features represent roads.</p>
 <h3>Keep your work</h3>
 <p>Local projects belong to this browser profile. Export a JSON file for a portable, editable project. Model exports contain the assembled geometry. An image captures the current view.</p>
 <a href={import.meta.env.BASE_URL+'context/NOTICE.txt'} rel="noreferrer" target="_blank">City and venue data credits and licenses</a>
 </div>
 </Modal>
}
export function ConfirmDialog(){
 const confirmation=useEditor(e=>e.confirmation)
 if(!confirmation)return null
 return <Modal title={confirmation.title} close={close} description={confirmation.detail}>
 <div className="modal-actions">
 <button type="button" data-initial-focus className="button" onClick={close}>Cancel</button>
 <button type="button" className={'button '+(confirmation.danger?'danger':'primary')} onClick={()=>{close();confirmation.run()}}>{confirmation.action}</button>
 </div>
 </Modal>
}
