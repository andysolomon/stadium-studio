import {useEffect,useLayoutEffect,useRef,type ReactNode} from 'react'
import {AlertCircle,ArrowDown,ArrowLeft,ArrowRight,ArrowUp,Box,CircleCheck,Combine,Expand,Eye,Focus,Grid2x2,Layers,SlidersHorizontal,Camera,MapPinned,Minus,MousePointer2,PanelRightOpen,PenTool,Play,Plus,Scan,Scissors,SquareDashed,Sun,View,X} from 'lucide-react'
import {active,camera,changeTool,command,dialog,filters,fmt,goView,openPanel,reveal,set,setExplosion,stepSeat,useEditor,useMetrics,workspace} from '../app/store'
import {lights,scopedName,viewNames,views,visualModes,cityLocation,tierKey} from '../model/project'
import {getSeat,seatsIn} from '../engine/layout'
import {lengthText,usePrefs} from './preferences'
import {IconButton,Numeric,SegmentButtons,Toggle} from './controls'
import {Assembly} from './Assembly'
import {LeftTrigger} from './Header'
import {Dropdown,Menu,type Action} from './menu'
import {Stage,runtime,activeSite} from '../render/stage'
import {attribution} from '../site/data'
import {visitTools} from './Visit'
import {TourPlayer,TourRoute} from './Tour'
import {startTour} from '../app/tour'
import {edit} from '../app/store'

export function StageCanvas({dark,reduce}:{dark:boolean;reduce:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 const view=useEditor(e=>e.view)
 useLayoutEffect(()=>{
 let stage:Stage|undefined
 try{
 stage=runtime.stage=new Stage(ref.current!)
 stage.appearance(dark,reduce)
 }catch(err){
 console.warn('3D graphics unavailable',err)
 useMetrics.setState({webgl:'fallback'})
 set({view:'Plan',workspace:'Design'})
 }
 return()=>{stage?.dispose();runtime.stage=undefined}
 },[])
 useEffect(()=>{runtime.stage?.appearance(dark,reduce)},[dark,reduce])
 return <canvas ref={ref} hidden={!['Model','Shape','Mosaic'].includes(view)} className={'scene-canvas'+(view==='Mosaic'?' art-camera':view==='Shape'?' shape-camera':'')} role="application" aria-label="Interactive stadium model" aria-describedby="canvas-help" tabIndex={0}/>
}
function CompactViewMenu(){
 const e=useEditor(),site=e.workspace==='Site preview',light=site?e.siteMood:e.project.lighting.preset
 const items:Action[]=[
 {label:'Present',icon:<Expand/>,run:()=>set({full:true})},
 {label:'Take a picture',icon:<Camera/>,run:()=>dialog('shot')},
 ...lights.map((preset,i)=>({label:preset,separator:!i,checked:light===preset,icon:<Sun/>,run:()=>{if(site)set({siteMood:preset});else edit('Lighting preset',p=>p.lighting.preset=preset)}})),
 ...(e.workspace==='Design'?visualModes.map((visual,i)=>({label:visual,separator:!i,checked:e.visual===visual,icon:<View/>,run:()=>set({visual})})):[]),
 ]
 return <div className="float compact-settings"><Menu label="View options" align="end" items={items} width={203}><SlidersHorizontal size={17}/></Menu></div>
}
function CameraMenu(){
 const e=useEditor()
 const projection=useMetrics(m=>m.stats.projection)
 const items:Action[]=[
 {label:'Perspective',checked:!projection,run:()=>{if(projection)set({projection:false,command:{type:'projection'}})}},
 {label:'Orthographic',checked:projection,run:()=>{if(!projection)set({projection:true,command:{type:'projection'}})}},
 ...viewNames.filter(k=>e.workspace==='Design'||k!=='Section').map((k,i)=>({label:k,run:()=>camera(k),separator:!i})),
 {label:'Saved cameras',separator:true,run:()=>dialog('cameras')}
 ]
 return <Menu className="drop" label={'Camera and projection · '+(projection?'Orthographic':'Perspective')} items={items} width={214}><Box size={16}/><span className="projection-name">{projection?'Orthographic':'Perspective'}</span><Chevron/></Menu>
}
function Chevron(){return <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="m2.8 4.3 3.2 3.3 3.2-3.3" stroke="currentColor" fill="none" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round"/></svg>}
function CompassDial(){
 const angle=useMetrics(s=>s.stats.north)
 const top=Math.round((angle-90)*100)/100
 return <button type="button" className="compass-dial" aria-label="Top view" title="Top view" onClick={()=>camera('Top')}>
 <svg viewBox="0 0 72 72" width="66" height="66" aria-hidden>
 <circle cx="36" cy="36" r="25" fill="var(--panel)" fillOpacity=".79" stroke="var(--stroke)"/>
 <g transform={`rotate(${top} 36 36)`}>
 {Array.from({length:24},(_,i)=><path d={i%6===0?'M36 13v4':'M36 13v2'} transform={`rotate(${15*i} 36 36)`} key={i} stroke="currentColor" strokeOpacity={i%6===0?.9:.47}/>)}
 <path d="M36 19L30.5 36L36 33L41.5 36Z" fill="var(--accent)"/>
 <path d="M36 53L30.5 36L36 39L41.5 36Z" fill="var(--quiet)"/>
 </g>
 <text x={36+30*Math.sin(top*Math.PI/180)} y={39-30*Math.cos(top*Math.PI/180)} fill="currentColor" fontSize="10" fontWeight="650" textAnchor="middle">N</text>
 </svg>
 </button>
}
function Scale(){
 const scale=useMetrics(s=>s.stats.scale),unit=usePrefs(p=>p.units)
 const k=scale*(unit==='ft'?.3048:1)
 const width=[.05,.1,.25,.5,1,2,5,10,20,25,50,100,200,500,1000,2000].filter(x=>x*k<=88).at(-1)??.05
 return <div className="scale-line" aria-hidden><span>{width} {unit}</span><i style={{width:Math.max(10,width*k)}}/></div>
}
function ModeTools(){
 const e=useEditor(),prefs=usePrefs()
 return <div className="float tool-strip">
 <Dropdown label="Selection filter" value={e.filter} items={filters} onChange={filter=>set({filter})} className={'icon-button'+(e.filter!=='Component'?' is-on':'')} width={171}><MousePointer2 size={17}/><span className="corner-arrow"/></Dropdown>
 <IconButton label="Grid" aria-pressed={prefs.grid} onClick={()=>prefs.update({grid:!prefs.grid})}><Grid2x2 size={16}/></IconButton>
 <IconButton label="Section cut" aria-pressed={e.visual==='Cutaway'} onClick={()=>set({visual:e.visual==='Cutaway'?'Realistic':'Cutaway'})}><Scissors size={16}/></IconButton>
 <IconButton label="Frame selection" onClick={()=>command('focus')}><Focus size={17}/></IconButton>
 </div>
}
function CutControls(){
 const e=useEditor(),c=e.cut
 return <div className="float cut-strip">
 <div className="between"><Dropdown label="Cut type" items={['Vertical','Horizontal','Quarter'] as const} value={c.type} onChange={type=>set({cut:{...c,type}})}/>
 <IconButton label="Close cut" onClick={()=>set({visual:'Realistic'})}><X size={16}/></IconButton></div>
 {c.type!=='Horizontal'&&<Numeric label="Angle" min={0} max={360} value={c.angle} onChange={angle=>set({cut:{...c,angle}})} slider unit="°"/>}
 <Numeric label="Offset" min={-.5} max={.5} step={.01} value={c.offset} onChange={offset=>set({cut:{...c,offset}})} slider unit="%"/>
 <Toggle label="Reverse" checked={c.invert} onChange={invert=>set({cut:{...c,invert}})}/>
 </div>
}
function ExplorePrompts(){
 const e=useEditor()
 const k=e.seat,s=k&&getSeat(e.project,e.layout,k)
 if(e.tool==='Seat'&&k&&s)return <div className="float seat-float">
 <IconButton label="Move one seat left" disabled={k.index<1} onClick={()=>stepSeat('index',-1)}><ArrowLeft size={16}/></IconButton>
 <button type="button" className="seat-id" onClick={()=>openPanel('properties',true)}>
 <span>{scopedName(e.project,k.part)} · {scopedName(e.project,tierKey(k.part,k.level))}</span>
 <strong>Section {s.section+1} · Row {k.row+1} · Seat {k.index+1}</strong>
 </button>
 <IconButton label="Move one seat right" onClick={()=>stepSeat('index',1)}><ArrowRight size={16}/></IconButton>
 </div>
 if(e.tool==='Orbit')return <div className="visit-hint">{e.selecting?'Choose a seat in the bowl':'Select a seat to see its view'}</div>
 if(e.tool==='Tour')return (e.mode==='desktop'?e.panels.properties:e.compactPanel==='properties')?null:<button type="button" className="float tour-start-float" onClick={()=>startTour()}><Play size={16}/>Start tour</button>
 return <MovePad fly={e.tool==='Fly'}/>
}
export function MovePad({fly=false}:{fly?:boolean}){
 return <div className="float dpad" role="group" aria-label="Movement pad">
 <IconButton label="Move forward" onClick={()=>command('move',{z:1.6})}><ArrowUp size={17}/></IconButton>
 <IconButton label="Move left" onClick={()=>command('move',{x:-1.6})}><ArrowLeft size={17}/></IconButton>
 <IconButton label="Move back" onClick={()=>command('move',{z:-1.6})}><ArrowDown size={17}/></IconButton>
 <IconButton label="Move right" onClick={()=>command('move',{x:1.6})}><ArrowRight size={17}/></IconButton>
 {fly&&<><IconButton label="Ascend" onClick={()=>command('move',{y:3})}><Plus size={17}/></IconButton><IconButton label="Descend" onClick={()=>command('move',{y:-3})}><Minus size={17}/></IconButton></>}
 </div>
}
export function Viewport({dark,reduce,drawings}:{dark:boolean;reduce:boolean;drawings:ReactNode}){
 const e=useEditor(),p=e.project
 const webgl=useMetrics(m=>m.webgl),ready=webgl==='available'
 const desk=e.mode==='desktop',phone=e.mode==='phone',design=e.workspace==='Design',site=e.workspace==='Site preview',visit=e.workspace==='Explore'
 const visible=desk?e.panels.properties:e.compactPanel==='properties'
 const model=e.view==='Model',overview=!visit||e.tool==='Orbit'||e.tool==='Tour'
 const environment=activeSite(e)
 const openTree=desk?e.panels.project:e.compactPanel==='project'
 return <main className={'scene'+(model?'':' drawing-scene')} id="workspace" aria-label="Stadium workspace" tabIndex={-1}>
 <p id="canvas-help" className="sr-only">Drag to move the model as on a map, right drag to turn and tilt it, and scroll to zoom. On a touch screen, pinch to zoom, twist to turn and slide two fingers up or down to tilt. Use arrow keys to orbit, Shift and arrows to pan, plus and minus to zoom. Press F to frame the selection or 0 for the full stadium. All components are available in the project tree.</p>
 <StageCanvas dark={dark} reduce={reduce}/>
 {!model&&drawings}
 {e.full?<button className="exit-present float" type="button" onClick={()=>set({full:false})}><X size={17}/>Exit presentation</button>:e.tour?<TourPlayer/>:<>
 <div className="view-top">
 <div className="float-group">
 {design&&!phone&&!openTree&&<div className="float"><LeftTrigger/></div>}
 {design?<SegmentButtons label="Design view" className="view-pills float" items={views.map((value,i)=>({value,label:value,icon:[<Box key="model" size={16}/>,<PenTool key="shape" size={16}/>,<SquareDashed key="plan" size={16}/>,<Combine key="section" size={16}/>,<Grid2x2 key="art" size={15}/>][i],disabled:i===0&&!ready}))} value={e.view} onChange={goView}/>:
 <button type="button" className="float back-design" onClick={()=>workspace('Design')}><ArrowLeft size={16}/><span>Design</span></button>}
 </div>
 <div className="float-group end">
 {e.view==='Shape'&&ready&&<button type="button" className="float see-inside" aria-pressed={e.shape.inside} title="Take the roof off the model" onClick={()=>set({shape:{...e.shape,inside:!e.shape.inside}})}><Eye size={16}/><span>See inside</span></button>}
 {model&&<CompactViewMenu/>}
 {model&&<div className="float scene-settings">
 {design&&<Dropdown label="Display style" value={e.visual} items={visualModes} align="end" className={'icon-button'+(e.visual!=='Realistic'?' is-on':'')} onChange={visual=>set({visual})}><View size={17}/></Dropdown>}
 <Dropdown label="Lighting setting" items={lights} value={site?e.siteMood:p.lighting.preset} onChange={preset=>site?set({siteMood:preset}):edit('Lighting preset',p=>p.lighting.preset=preset)} className="drop mood" align="end"><Sun size={17}/><span>{site?e.siteMood:p.lighting.preset}</span><Chevron/></Dropdown>
 <IconButton label="Present" onClick={()=>set({full:true})}><Expand size={16}/></IconButton>
 </div>}
 {!visible&&!phone&&<div className="float"><IconButton label="Open properties" onClick={()=>openPanel('properties',true)}><PanelRightOpen size={17}/></IconButton></div>}
 </div>
 </div>
 {model&&<>
 {design&&<ModeTools/>}
 {design&&e.visual==='Cutaway'&&<CutControls/>}
 {design&&e.isolate.length>0&&<button className="float isolation-note" type="button" onClick={()=>{reveal();command('fit')}}>Isolated · Show all <X size={14}/></button>}
 {design&&e.filter!=='Component'&&<button className="float filter-note" onClick={()=>set({filter:'Component'})}>{e.filter} selection <X size={14}/></button>}
 {overview&&<CompassDial/>}
 {visit&&<ExplorePrompts/>}
 {visit&&e.tool==='Tour'&&<TourRoute/>}
 {site&&<button className="float location-chip" type="button" onClick={()=>openPanel('properties',true)}><MapPinned size={16}/>{e.site.kind}</button>}
 <div className="view-bottom">
 <div className="view-camera">
 {overview&&<><Scale/><div className="float"><CameraMenu/></div></>}
 </div>
 {design?<SegmentButtons className="float model-switch" label="Assembly" items={[{value:'built',label:'Assembled',icon:<Box size={16}/>},{value:'apart',label:'Exploded',icon:<Layers size={16}/>}]} value={e.exploded?'apart':'built'} onChange={v=>setExplosion(v==='apart')}/>:visit?
 <SegmentButtons className="float model-switch explore-tools" label="Navigation mode" items={visitTools} value={e.tool} onChange={changeTool}/>:
 <SegmentButtons className="float model-switch site-tools" label="Site camera" value={e.command?.type==='camera'&&e.command.name==='Top'?'Top':e.command?.type==='camera'&&e.command.name==='Entrance'?'Street':'Aerial'} items={['Aerial','Street','Top']} onChange={v=>camera(v==='Street'?'Entrance':v==='Top'?'Top':'Aerial')}/>}
 <div className="float zoom-tools">
 <IconButton label="Zoom out" onClick={()=>command('zoom',{x:.8})}><Minus size={15}/></IconButton>
 <IconButton label="Frame stadium" onClick={()=>{if(!overview)changeTool('Orbit');else command('fit')}}><Scan size={17}/></IconButton>
 <IconButton label="Zoom in" onClick={()=>command('zoom',{x:1.25})}><Plus size={15}/></IconButton>
 </div>
 </div>
 {design&&e.exploded&&<Assembly/>}
 {phone&&design&&<button type="button" className="selection-phone float" onClick={()=>openPanel('properties',true)}>
 <span className="truncate">{scopedName(p,active(e))}</span><span className="mono">{fmt(seatsIn(e.layout,active(e)))} seats</span>
 </button>}
 </>}
 </>}
 {cityLocation(environment.kind)&&model&&!p.hidden.includes('site')&&<a href={import.meta.env.BASE_URL+'context/NOTICE.txt'} target="_blank" rel="noreferrer" className="attribution">{attribution}</a>}
 {!ready&&webgl!=='checking'&&<div className="fallback-label"><AlertCircle size={15}/>WebGL 2 unavailable · Drawing tools active</div>}
 </main>
}
export function Status(){
 const e=useEditor(),l=e.layout,stats=useMetrics(m=>m.stats),unit=usePrefs(p=>p.units)
 const warning=l.warnings.length
 return <footer className="bottom">
 <button className={'valid'+(warning?' warning':'')} type="button" onClick={()=>dialog('stats')}>{warning?<AlertCircle size={14}/>:<CircleCheck size={14}/>}{warning?warning+' note'+(warning!==1?'s':''):'Valid layout'}</button>
 <span className="divider"/>
 <button type="button" className="metrics" title="Open project statistics" onClick={()=>dialog('stats')}>
 {Object.entries({Seats:fmt(l.total),Tiers:l.tiers,Sections:l.sections,Height:lengthText(l.height,unit),Roof:Math.round(l.roofCoverage*100)+'%',Suites:l.suites}).map(([k,v],i)=><span key={k} className={'metric'+(i>=4?' mobile-hide':'')}>{k}<b>{v}</b></span>)}
 </button>
 <span className="sr-only" role="status">{fmt(l.total)} seats in {l.sections} sections</span>
 {e.view==='Model'&&<button type="button" className="render-stats mono" onClick={()=>dialog('stats')} title="Rendering details">
 <span>{stats.triangles>1e6?(stats.triangles/1e6).toFixed(2)+'M':Math.round(stats.triangles/1000)+'k'} tris</span>
 <span>{stats.calls} draws</span><span>{stats.fps>0?stats.fps+' fps':Math.round(stats.generation)+' ms'}</span>
 </button>}
 </footer>
}
