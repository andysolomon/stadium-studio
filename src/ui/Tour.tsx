import {useEffect,useMemo,useRef,useState} from 'react'
import {Vector3} from 'three'
import {ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Move,Pause,Pencil,Play,RotateCcw,X} from 'lucide-react'
import {tourPlan,toursFor,tourStops,useEditor,useMetrics} from '../app/store'
import {chooseTour,editStop,endTour,goToStop,lookAround,startTour,stepTour,stopTitle,toggleTour,tourLength,useTourClock} from '../app/tour'
import {segments} from '../model/project'
import {point,type Plan} from '../engine/plan'
import {tourPose,type Stop} from '../render/tour'
import type {TourId} from '../render/tours'
import {runtime} from '../render/stage'
import {lengthText,usePrefs} from './preferences'
import {IconButton,PanelGroup,Toggle} from './controls'
import {MovePad} from './Viewport'

const useStops=()=>{const e=useEditor();return{e,stops:tourStops(e),filled:usePrefs(p=>p.tourCrowd)}}
export function TourSummary(){
 const {stops}=useStops()
 return <p>{stops.length?stops.length+' stops, '+tourLength(stops):'No stops yet'}</p>
}
const about=(stops:Stop[])=>stops.length+' stops, '+tourLength(stops)
export function TourPanel(){
 const {e,stops,filled}=useStops(),prefs=usePrefs(),tours=toursFor(e),chosen=tourPlan(e).id
 if(!stops.length)return <p className="panel-note">Add a stand with seats to take a tour.</p>
 return <>
 {tours.length>1&&<div className="tour-choice" role="group" aria-label="Tours">{tours.map(t=><button type="button" key={t.id} aria-pressed={t.id===chosen} onClick={()=>chooseTour(t.id)}><b>{t.title}</b><small>{t.about}</small><small>{about(t.stops)}</small></button>)}</div>}
 <div className="inspector-group"><button type="button" className="button primary wide tour-start" onClick={()=>startTour()}><Play size={16}/>Start tour</button></div>
 <details className="panel-group" open><summary><ChevronDown size={15}/>Route</summary>
 <ol className="tour-route">{stops.map((s,i)=><li key={s.id}><button type="button" onClick={()=>startTour(s.id)}>
 <span className="tour-number" aria-hidden>{i+1}</span><span><b>{stopTitle(s,filled)}</b><small>{s.place}</small></span>
 </button></li>)}</ol></details>
 <PanelGroup title="Look">
 <Toggle label="Day to night lighting" checked={prefs.tourLight} onChange={tourLight=>prefs.update({tourLight})}/>
 <Toggle label="Fill the stands at the end" checked={prefs.tourCrowd} onChange={tourCrowd=>prefs.update({tourCrowd})}/>
 </PanelGroup>
 <p className="panel-note">The stops come from your current design. Parts it doesn’t have are left out. Your own lighting and crowd settings stay as they are.</p>
 </>
}
/** Where a visitor stands at each stop. The last one is in the air. */
const onFoot=(stops:Stop[])=>stops.filter(s=>s.id!=='house').map((s,i)=>({id:s.id,n:i+1,at:tourPose(s,s.hold,1.6).position}))
/** Round the bowl between stops that are far apart, and straight on to the field. */
function path(points:Vector3[]){
 return points.flatMap((a,i)=>{
 const b=points[i+1]
 if(!b)return[a]
 const ra=Math.hypot(a.x,a.z),rb=Math.hypot(b.x,b.z),from=Math.atan2(a.z,a.x),turn=Math.atan2(Math.sin(Math.atan2(b.z,b.x)-from),Math.cos(Math.atan2(b.z,b.x)-from))
 const straight=i===points.length-2||Math.abs(turn)<.5
 return Array.from({length:straight?1:20},(_,j)=>{
 const t=j/20,r=ra+(rb-ra)*t
 return straight?a:new Vector3(r*Math.cos(from+turn*t),a.y+(b.y-a.y)*t,r*Math.sin(from+turn*t))
 })
 })
}
export function TourRoute(){
 const {stops,filled}=useStops(),stage=runtime.stage
 useMetrics(m=>m.stats.renders)
 const places=useMemo(()=>onFoot(stops),[stops]),line=useMemo(()=>path(places.map(p=>p.at)),[places])
 if(!stage||!places.length)return null
 const w=stage.canvas.clientWidth,h=stage.canvas.clientHeight
 const screen=(v:Vector3)=>{const a=v.clone().project(stage.nav.camera);return{x:(a.x+1)*w/2,y:(1-a.y)*h/2,ahead:a.z>-1&&a.z<1}}
 const d=line.map(screen).filter(a=>a.ahead).map((a,i)=>(i?'L':'M')+a.x.toFixed(1)+' '+a.y.toFixed(1)).join('')
 return <div className="tour-pins" role="group" aria-label="Tour route">
 <svg width={w} height={h} aria-hidden><path className="halo" d={d}/><path d={d}/></svg>
 {places.map(({id,n,at})=>{
 const a=screen(at),stop=stops.find(s=>s.id===id)!
 return a.ahead&&a.x>14&&a.x<w-14&&a.y>14&&a.y<h-14&&<button type="button" key={id} className="tour-pin" style={{left:a.x,top:a.y}} aria-label={'Start at stop '+n+', '+stopTitle(stop,filled)} title={'Start at '+stopTitle(stop,filled)} onClick={()=>startTour(id)}>{n}</button>
 })}
 </div>
}
const outline=(plan:Plan,depth:(part:typeof segments[number])=>number)=>'M'+segments.flatMap(part=>Array.from({length:9},(_,i)=>{const a=point(plan,part,i/8,depth(part));return (-a.z).toFixed(1)+' '+a.x.toFixed(1)})).join('L')+'Z'
function Marker({reach}:{reach:number}){
 const {x,z,heading}=useTourClock()
 const fit=Math.min(1,reach*.94/Math.max(1,Math.abs(x),Math.abs(z))),r=reach*.06
 // The map puts north at the top, where x is negative.
 const turn=heading
 return <g className="you" transform={`translate(${-z*fit} ${x*fit}) rotate(${turn})`}><path d={`M0 0L${r*8} ${-r*5.4}A${r*9.6} ${r*9.6} 0 0 1 ${r*8} ${r*5.4}Z`} fill="url(#tour-sight)"/><circle r={r}/></g>
}
function TourMap(){
 const {e,stops}=useStops(),{layout:l,project:p}=e
 const map=useMemo(()=>{
 const places=onFoot(stops).map(s=>s.at),sides=l.zones
 const back=(part:string)=>{const z=sides.find(z=>z.part===part)!;return z.decks.length?Math.max(z.back.d0,z.back.d1)+p.facade.offset:2}
 return{places,line:path(places).map((a,i)=>(i?'L':'M')+(-a.z).toFixed(1)+' '+a.x.toFixed(1)).join(''),inner:outline(l.plan,()=>0),outer:outline(l.plan,back),reach:Math.max(l.radius,...places.flatMap(a=>[Math.abs(a.x),Math.abs(a.z)]))*1.08}
 },[l,p.facade.offset,stops])
 const r=map.reach
 return <div className="float tour-map"><svg viewBox={[-r,-r,r*2,r*2].join(' ')} role="img" aria-label="Your position in the stadium, north at the top" strokeWidth={r/75}>
 <defs><radialGradient id="tour-sight" gradientUnits="userSpaceOnUse" cx="0" cy="0" r={r*.58}><stop stopColor="var(--accent)" stopOpacity=".6"/><stop offset="1" stopColor="var(--accent)" stopOpacity="0"/></radialGradient></defs>
 <path className="bowl" d={map.outer}/><path className="floor" d={map.inner}/>
 <path className="way" d={map.line} strokeDasharray={`0 ${r/22}`}/>
 {map.places.map((a,i)=><circle key={i} cx={-a.z} cy={a.x} r={r*.032}/>)}
 <Marker reach={r}/>
 </svg></div>
}
function Progress(){const share=useTourClock(c=>c.share);return <b style={{width:share*100+'%'}}/>}

export function TourPlayer(){
 const {e,stops,filled}=useStops(),unit=usePrefs(p=>p.units)
 const tour=e.tour!,at=stops.findIndex(s=>s.id===tour.stop),stop=stops[at]
 const fade=useRef<HTMLDivElement>(null),play=useRef<HTMLButtonElement>(null)
 // Folded down to the stop's name so the view is clear. Stays folded from stop to stop.
 const [folded,setFolded]=useState(false)
 useEffect(()=>{
 play.current?.focus({preventScroll:true})
 runtime.onCut=still=>{
 for(const ended of ['animationend','animationcancel'])still.addEventListener(ended,()=>still.remove())
 fade.current?.replaceChildren(still)
 }
 return()=>{
 runtime.onCut=undefined
 requestAnimationFrame(()=>document.querySelector<HTMLElement>('.tour-start,.tour-start-float')?.focus({preventScroll:true}))
 }
 },[])
 if(!stop)return null
 const {phase}=tour,looking=phase==='looking',done=phase==='done'
 const [label,icon]=phase==='playing'?['Pause',<Pause key="pause" size={17}/>]:done?['Play again',<RotateCcw key="again" size={17}/>]:['Play',<Play key="play" size={17}/>]
 return <section className="tour" aria-label="Stadium tour">
 <div className="tour-fade" ref={fade} aria-hidden/>
 <div className="tour-top"><button type="button" className="float tour-end" onClick={endTour}><X size={17}/>End tour</button>
 {toursFor(e).length>1&&<select className="float tour-pick" aria-label="Choose a tour" value={tourPlan(e).id} onChange={v=>chooseTour(v.target.value as TourId)}>{toursFor(e).map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select>}</div>
 <TourMap/>
 {looking?<>
 <MovePad/>
 <div className="float tour-free"><span>Drag to look. Use the arrows or W, A, S and D to walk.</span><button type="button" className="button primary" onClick={toggleTour}><Play size={16}/>Resume tour</button></div>
 </>:folded?<div className="tour-card folded">
 <div aria-live="polite" aria-atomic="true"><h1>{stopTitle(stop,filled)}</h1></div>
 <IconButton label="Show details" className="tour-fold" aria-expanded={false} onClick={()=>setFolded(false)}><ChevronUp size={18}/></IconButton>
 </div>:<div className="tour-card">
 <IconButton label="Hide details" className="tour-fold" aria-expanded onClick={()=>setFolded(true)}><ChevronDown size={18}/></IconButton>
 <div aria-live="polite" aria-atomic="true"><p className="tour-place">{stop.place}</p><h1>{stopTitle(stop,filled)}</h1><p className="tour-line">{stop.line}</p></div>
 <dl>{stop.facts.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{typeof value==='number'?lengthText(value,unit):value}</dd></div>)}</dl>
 <div className="actions"><button type="button" className="button" onClick={lookAround}><Move size={16}/>Look around</button><button type="button" className="button" onClick={editStop}><Pencil size={15}/>{stop.edit}</button></div>
 </div>}
 <div className="float tour-bar">
 <div className="tour-controls">
 <IconButton label="Previous stop" disabled={at===0} onClick={()=>stepTour(-1)}><ChevronLeft size={18}/></IconButton>
 <button type="button" ref={play} className="tour-play" aria-label={label} title={label} onClick={toggleTour}>{icon}</button>
 <IconButton label="Next stop" disabled={at===stops.length-1} onClick={()=>stepTour(1)}><ChevronRight size={18}/></IconButton>
 </div>
 <div className="tour-rail" role="group" aria-label="Stops">{stops.map((s,i)=><button type="button" key={s.id} aria-current={i===at?'step':undefined} aria-label={stopTitle(s,filled)} className={i<at?'seen':''} onClick={()=>goToStop(s.id)}>
 <i aria-hidden>{i===at&&<Progress/>}</i><span>{stopTitle(s,filled)}</span>
 </button>)}</div>
 <span className="tour-count mono">{at+1} / {stops.length}</span>
 </div>
 </section>
}
