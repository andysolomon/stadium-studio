import {useState} from 'react'
import {Armchair,ArrowLeft,ArrowRight,BookmarkPlus,Check,ChevronLeft,ChevronRight,Compass,Dices,Footprints,LocateFixed,Map,MapPin,Orbit,Plane,RefreshCw,Route,Save,SlidersHorizontal,Upload} from 'lucide-react'
import {cityNames,cityLocation,lights,scopedName,tierKey,viewNames,type Location} from '../model/project'
import {architectures,climates,streetPatterns,terrains,waterBodies,type World} from '../model/world'
import {getSeat,middleSeat,findDeck} from '../engine/layout'
import {attribution,importMap,siteWith,siteKey,type SiteConfig} from '../site/data'
import {groups,isGenerated,isPreset,presetNames,randomWorld,recipes,worldOf} from '../site/recipes'
import {pickFile} from '../storage/library'
import {camera,changeTool,command,dialog,edit,fmt,notify,problem,set,stepSeat,useEditor,useMetrics,adjustSite,setSeat,workspace,current} from '../app/store'
import {lengthText,usePrefs} from './preferences'
import {Numeric,PanelGroup,Select,Toggle} from './controls'
import {PlacementMap} from './PlacementMap'
import {SitePlan} from './SitePlan'
import {LightingEditor} from './Systems'
import {TourPanel} from './Tour'

export function worldSummary(w:World){
 const parts:string[]=[w.streets,w.architecture]
 if(w.water!=='None')parts.push(w.water)
 if(w.terrain!=='Flat')parts.push(w.terrain)
 if(w.climate!=='Temperate')parts.push(w.climate)
 return parts.join(' · ')
}
const nextSeed=()=>Math.max(1,Math.floor(Math.random()*2147483645)+1)

export function chooseSite(kind:Location,preview=true){
 const e=current(),source=preview?e.site:e.project.site
 const change=(v:SiteConfig)=>{
 if(preview){
 adjustSite(v)
 set({fadeCity:false})
 command('site')
 }else edit('Set environment',p=>p.site=v,false)
 }
 if(kind==='Custom map'){
 pickFile('.geojson,application/geo+json,application/json,.json',async f=>{
 try{
 if(f.size>4_000_000)throw new Error('Use an area under 4 MB.')
 const raw=await f.text()
 importMap(raw)
 change({...siteWith(kind,source),custom:raw})
 notify('Loaded '+f.name+' on this device.')
 }catch(err){problem(err)}
 })
 }else change(siteWith(kind,source))
}
export function SiteEditor({preview=false}:{preview?:boolean}){
 const e=useEditor(),s=preview?e.site:e.project.site
 const metrics=useMetrics()
 const fresh=metrics.siteId===siteKey(s)
 const stats=fresh?metrics.cityStats:undefined
 const cityLoading=!fresh||metrics.cityLoading
 const cityError=fresh?metrics.cityError:''
 const mapCenter=fresh?metrics.mapCenter:''
 const real=cityLocation(s.kind),mapped=real||s.kind==='Custom map',generated=isGenerated(s.kind)
 const world=worldOf(s)
 const setValue=(v:Partial<SiteConfig>)=>{
  if(preview)adjustSite(v)
  else edit('Environment settings',p=>Object.assign(p.site,v))
 }
 const setWorld=(patch:Partial<World>)=>{
  setValue({kind:'Generated',world:{...world,...patch}})
 }
 const randomize=()=>{
  const seed=nextSeed()
  setValue({kind:'Generated',seed,world:randomWorld(seed)})
 }
 const [more,show]=useState(false)
 return <>
 <div className="inspector-group site-chooser">
 <h3>City examples</h3>
 <div className="city-list">
 {cityNames.map(name=><button type="button" key={name} aria-pressed={s.kind===name} onClick={()=>chooseSite(name,preview)}>
 {s.kind===name?<Check size={14}/>:<MapPin size={14}/>}{name}
 </button>)}
 <button type="button" aria-pressed={s.kind==='Custom map'} onClick={()=>chooseSite('Custom map',preview)} title="Open local GeoJSON"><Upload size={14}/>GeoJSON</button>
 </div>
 {mapped&&<>
 <PlacementMap site={s} place={setValue}/>
 <div className="between map-center"><span className="mono">{mapCenter||s.kind}</span><button aria-label="Recenter map" onClick={()=>setValue({east:0,south:0,rotation:0})}><LocateFixed size={16}/></button></div>
 <p className="help" role="status">{e.view!=='Model'?'Open the model to see surrounding buildings.':cityLoading?'Loading local map…':cityError||(!stats?'':fmt(stats.buildings)+(stats.buildings===1?' building shown. ':' buildings shown. ')+fmt(stats.omitted)+' omitted to clear the venue. '+fmt(stats.estimated)+' heights estimated.')}</p>
 {real&&<a className="help" href={import.meta.env.BASE_URL+'context/NOTICE.txt'} rel="noreferrer" target="_blank">{attribution}</a>}
 </>}
 </div>
 <PanelGroup title="Illustrative settings" open={!mapped}>
  <div className="scene-choices">
   {!preview&&<button type="button" className="scene-full" aria-pressed={s.kind==='Studio'} onClick={()=>chooseSite('Studio',preview)}>Studio</button>}
   {groups.map(group=><div key={group} className="scene-group-wrap">
    <span className="scene-group">{group}</span>
    {presetNames.filter(k=>recipes[k].group===group).map(k=><button type="button" key={k} aria-pressed={s.kind===k} onClick={()=>chooseSite(k,preview)}>{k}</button>)}
   </div>)}
  </div>
  {generated&&<div className="site-preview-card">
   <SitePlan site={s}/>
   <p className="help">{isPreset(s.kind)?recipes[s.kind].about:worldSummary(world)}</p>
   <div className="site-actions">
    {s.kind!=='Generated'&&<button type="button" className="button" onClick={()=>setValue({kind:'Generated',world})}><SlidersHorizontal size={15}/>Customize</button>}
    <button type="button" className="button" onClick={randomize}><Dices size={15}/>Randomize</button>
    <button type="button" className="button" onClick={()=>setValue({seed:nextSeed()})} title="Generate another layout with the same recipe"><RefreshCw size={15}/>New seed</button>
   </div>
  </div>}
  {!generated&&<button type="button" className="button wide" onClick={randomize}><Dices size={15}/>Generate random environment</button>}
 </PanelGroup>
 {s.kind==='Generated'&&<PanelGroup title="Environment" open>
  <Select label="Streets" value={world.streets} items={streetPatterns} onChange={streets=>setWorld({streets})}/>
  <Select label="Water" value={world.water} items={waterBodies} onChange={water=>setWorld({water})}/>
  <Select label="Terrain" value={world.terrain} items={terrains} onChange={terrain=>setWorld({terrain})}/>
  <Select label="Climate" value={world.climate} items={climates} onChange={climate=>setWorld({climate})}/>
  <Select label="Architecture" value={world.architecture} items={architectures} onChange={architecture=>setWorld({architecture})}/>
  <Numeric label="Block size" value={world.block} min={36} max={220} step={2} unit="m" slider onChange={block=>setWorld({block})}/>
  <Numeric label="Building height" value={world.height} min={3} max={160} step={.5} unit="m" slider onChange={height=>setWorld({height})}/>
  <Numeric label="Towers" value={world.towers} min={0} max={1} step={.01} unit="%" slider onChange={towers=>setWorld({towers})}/>
  <Numeric label="Greenery" value={world.green} min={0} max={1} step={.01} unit="%" slider onChange={green=>setWorld({green})}/>
  <Numeric label="Parking" value={world.parking} min={0} max={1} step={.01} unit="%" slider onChange={parking=>setWorld({parking})}/>
  <Numeric label="Plazas" value={world.plazas} min={0} max={1} step={.01} unit="%" slider onChange={plazas=>setWorld({plazas})}/>
  <Toggle label="Sports fields" checked={world.sports} onChange={sports=>setWorld({sports})}/>
  <Toggle label="Rail line" checked={world.rail} onChange={rail=>setWorld({rail})}/>
  <Toggle label="Open space" checked={world.open} onChange={open=>setWorld({open})}/>
 </PanelGroup>}
 {s.kind!=='Studio'&&<>
 <PanelGroup title="Placement">
 <Numeric label="Rotation" value={s.rotation} min={0} max={360} step={1} unit="°" slider onChange={rotation=>setValue({rotation})}/>
 {mapped?<>
 <Numeric label="East" value={s.east} min={-720} max={720} step={1} unit="m" slider onChange={east=>setValue({east})}/>
 <Numeric label="North" value={-s.south} min={-720} max={720} step={1} unit="m" slider onChange={v=>setValue({south:-v})}/>
 </>:<Numeric label="Height scale" value={s.scale} unit="%" min={.4} max={2} step={.05} slider onChange={scale=>setValue({scale})}/>}
 <Toggle label="Street details" checked={s.details} onChange={details=>setValue({details})} hint="Illustrative scale figures and forecourt details at standard and fine quality"/> 
 {preview&&<Toggle label="Fade near buildings" checked={e.fadeCity} onChange={fadeCity=>set({fadeCity})}/>}
 {preview&&<Select label="Lighting" value={e.siteMood} items={lights} onChange={siteMood=>set({siteMood})}/>}
 <button type="button" className="line-action" onClick={()=>show(!more)} aria-expanded={more}><Compass size={16}/>{more?'Fewer':'More'} settings</button>
 {more&&<>
 <Numeric label={mapped?'Buildings shown':'Density'} value={s.density} unit="%" min={0} max={1} step={.01} slider onChange={density=>setValue({density})}/>
 <Numeric label="Site seed" value={s.seed} min={1} max={2147483646} onChange={seed=>setValue({seed})}/>
 </>}
 </PanelGroup>
 </>}
 <div className="inspector-group">
  {preview?<button className="button primary wide" type="button" onClick={()=>{
   const saved={...s}
   if(saved.kind!=='Custom map')delete saved.custom
   if(saved.kind!=='Generated')delete saved.world
   edit('Save site with project',p=>p.site=saved,false)
   notify('Site applied to the project.')
  }}><Save size={16}/>Use this site in Design</button>:
  <button className="button wide" type="button" onClick={()=>{if(s.kind!=='Studio')adjustSite(s);workspace('Site preview')}}><Map size={16}/>Open site preview</button>}
  <p className="help">{preview?'Trying locations leaves your design unchanged. ':''}{mapped?'Terrain is flat. ':'Terrain follows the selected setting and is illustrative. '}Windows, street details and heights without source data are illustrative. Land ownership, grades and zoning need independent review.</p>
 </div>
 </>
}
export const visitTools=[
 {value:'Orbit',label:'Orbit',icon:<Orbit size={16}/>},
 {value:'Walk',label:'Walk',icon:<Footprints size={16}/>},
 {value:'Fly',label:'Fly',icon:<Plane size={16}/>},
 {value:'Seat',label:'Seat',icon:<Armchair size={16}/>},
 {value:'Tour',label:'Tour',icon:<Route size={16}/>},
] as const
export function SeatStepper(){
 const e=useEditor(),unit=usePrefs(p=>p.units)
 const {seat:k,layout:l,project:p}=e
 const d=k?findDeck(l,tierKey(k.part,k.level)):undefined
 const seat=k&&getSeat(p,l,k)
 if(!seat||!k||!d)return <div className="inspector-group"><button type="button" className="button" onClick={()=>changeTool('Seat')}>Choose available seat</button></div>
 const row=d.rows[k.row]
 const key=tierKey(seat.part,seat.level)
 const clearance=row.clearance
 return <PanelGroup title="Spectator position">
 <Select label="Tier" value={key} items={l.decks.filter(d=>d.count).map(d=>({value:d.key,label:scopedName(p,d.part)+' · '+scopedName(p,d.key)}))} onChange={value=>{
 const deck=findDeck(l,value)
 const pos=deck&&middleSeat(deck)
 if(pos)setSeat(pos)
 }}/>
 <div className="step-rack">
 {(['section','row','index'] as const).map((key,i)=>{
 const label=['Section','Row','Seat'][i],current=[seat.section,k.row,k.index][i]
 const max=[d.bySection.length,d.rows.length,row.count][i]
 return <div key={key} className="between visit-step">
 <span>{label}</span>
 <div><button aria-label={'Previous '+label.toLowerCase()} disabled={current===0} onClick={()=>stepSeat(key,-1)}>{key==='section'?<ArrowLeft size={15}/>:<ChevronLeft size={16}/>}</button>
 <span className="mono">{current+1}</span>
 <button aria-label={'Next '+label.toLowerCase()} disabled={current>=max-1} onClick={()=>stepSeat(key,1)}>{key==='section'?<ArrowRight size={15}/>:<ChevronRight size={16}/>}</button></div>
 </div>
 })}
 </div>
 <Numeric label="Seated eye" value={e.seatHeight} min={.8} max={1.9} unit="m" step={.01} onChange={seatHeight=>set({seatHeight})}/>
 <div className="sub-info between"><span>To field center</span><strong>{lengthText(Math.hypot(seat.pos.x,seat.pos.z,seat.pos.y+e.seatHeight),unit)}</strong></div>
 <div className="sub-info between"><span>Design clearance</span><strong>{isFinite(clearance)?Math.round(clearance)+' mm':'First row'}</strong></div>
 <button className="button wide" type="button" onClick={()=>{set({tool:'Orbit',selecting:true});command('fit')}}>Pick another seat</button>
 </PanelGroup>
}
export function VisitEditor(){
 const e=useEditor()
 const fov=useMetrics(m=>Math.round(m.stats.fov)),orthographic=useMetrics(m=>m.stats.projection)
 if(e.tool==='Tour')return <TourPanel/>
 return <>
 {e.tool==='Seat'&&<SeatStepper/>}
 <PanelGroup title="Camera">
 <Select label="Viewpoint" value="Choose a view" items={['Choose a view',...viewNames.filter(k=>k!=='Section')]} onChange={v=>{const k=viewNames.find(n=>n===v);if(k)camera(k)}}/>
 {e.tool==='Walk'&&<Numeric label="Eye height" unit="m" min={1} max={2.4} step={.01} value={e.eye} onChange={eye=>set({eye})}/>}
 {['Fly','Walk'].includes(e.tool)&&<Numeric label="Move speed" min={.5} max={30} value={e.speed} step={.5} unit="m/s" onChange={speed=>set({speed})}/>}
 <Numeric label="Field of view" value={fov} min={12} max={110} step={1} unit="°" slider disabled={orthographic} onChange={x=>command('fov',{x})}/>
 <button type="button" className="button wide" onClick={()=>dialog('cameras')}><BookmarkPlus size={16}/>Saved cameras</button>
 </PanelGroup>
 <LightingEditor/>
 <p className="panel-note">{e.tool==='Orbit'?'Drag to orbit. Use two fingers to pan or zoom. Select a stand’s seats to take a seat.':e.tool==='Seat'?'Drag or press the arrow keys to look around. Hold Shift with the arrows to change seats.':'Drag to look. Move with W, A, S and D. '+(e.tool==='Fly'?'Use Q and E to descend and rise.':'The walk tool follows nearby floors and steps.')}</p>
 </>
}
