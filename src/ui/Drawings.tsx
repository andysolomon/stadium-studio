import {useLayoutEffect,useMemo,useRef,useState,type ReactNode,type KeyboardEvent} from 'react'
import {ChevronDown,Eye,EyeOff,Layers,Minus,Plus,Ruler,SlidersHorizontal} from 'lucide-react'
import {active,fmt,goView,openPanel,select,set,useEditor} from '../app/store'
import {clamp,isSide,scopedName,sides,tierKey,targetInfo,type Side} from '../model/project'
import {bowlFloor,flat,sample,shifted,type Edge} from '../engine/plan'
import {hasRoof,roofDepth,type Deck,type Layout} from '../engine/layout'
import type {RiserBlock} from '../engine/event'
import {planArc,planCoord,profilePath} from './profiles'
import {hospitalityStudy} from '../engine/hospitality-study'
import {BandOverlay,BandSummary,SuiteOverlay,SuiteSummary,bandBox} from './SuiteStudy'
import {bandReview,planFit} from '../geometry/band-review'
import {facadeLean,occupiedTop} from '../geometry/facade'
import {Dropdown} from './menu'
import {IconButton,SegmentButtons} from './controls'
import {lengthText,usePrefs} from './preferences'

function press(event:KeyboardEvent,callback:()=>void){
 if(event.key==='Enter'||event.key===' '){event.preventDefault();callback()}
}
export function DrawingFrame({children,controls,legend,name}:{children:ReactNode;controls:ReactNode;legend:ReactNode;name:string}){
 const [zoom,to]=useState(1),ref=useRef<HTMLDivElement>(null)
 const at=useRef({x:.5,y:.5})
 function scale(value:number){
 const el=ref.current!
 at.current={x:(el.scrollLeft+el.clientWidth/2)/el.scrollWidth,y:(el.scrollTop+el.clientHeight/2)/el.scrollHeight}
 to(clamp(value,.85,4))
 }
 useLayoutEffect(()=>{
 const el=ref.current!
 el.scrollLeft=el.scrollWidth*at.current.x-el.clientWidth/2;el.scrollTop=el.scrollHeight*at.current.y-el.clientHeight/2
 },[zoom])
 return <div className={'drawing-view '+name} tabIndex={0} role="region" aria-label={name+' drawing'} onKeyDown={event=>{
 if(['+','=','-','0'].includes(event.key)){event.preventDefault();event.stopPropagation();scale(event.key==='0'?1:event.key==='-'?zoom/1.25:zoom*1.25)}
 }}>
 <div className="drawing-top">{controls}</div>
 <div className="drawing-window" ref={ref}>
 <div className="sheet" style={{width:(zoom*100)+'%',height:(zoom*100)+'%'}}>{children}</div></div>
 <div className="drawing-bottom"><div className="legend">{legend}</div>
 <div className="float">
 <IconButton label="Reduce drawing scale" onClick={()=>scale(zoom/1.25)}><Minus size={16}/></IconButton>
 <button className="mono zoom-value" onClick={()=>scale(1)} title="Reset drawing scale">{Math.round(zoom*100)}%</button>
 <IconButton label="Increase drawing scale" onClick={()=>scale(zoom*1.25)}><Plus size={16}/></IconButton>
 </div></div>
 </div>
}
function blockOutline(l:Layout,d:Deck,index:number){
 const r=d.rows[d.rows.length>>1],cell=r.path.length/d.config.sections,space=Math.min(d.aisleWidth*.46,cell*.28)/r.path.length
 return planArc(l,d.part,d.front,d.back,index/d.config.sections+space,(index+1)/d.config.sections-space)
}
function riserPoints(r:RiserBlock){
 const hw=r.width/2,pt=(along:number,back:number)=>{
  const wx=r.x-r.fx*back+r.fz*along,wz=r.z-r.fz*back-r.fx*along
  return `${(-wz).toFixed(2)} ${wx.toFixed(2)}`
 }
 return `M${pt(-hw,0)} L${pt(hw,0)} L${pt(hw,r.depth)} L${pt(-hw,r.depth)} Z`
}
function FieldPlan(){
 const e=useEditor(),f=e.project.sport,l=e.layout,ev=l.event
 const w=ev.surfaceLength,h=ev.surfaceWidth,ball=f.kind==='Soccer'||f.kind==='Athletics',half=w/2,ts=ev.trackScale
 const concert=f.kind==='Concert'
 return <g className="plan-field" role="button" tabIndex={0} aria-label="Edit playing surface" onClick={()=>select('pitch')} onKeyDown={evKey=>press(evKey,()=>select('pitch'))}>
 {ev.turfCover&&<rect x={-l.plan.a+1} y={-l.plan.b+1} width={(l.plan.a-1)*2} height={(l.plan.b-1)*2} rx={l.plan.ellipse?l.plan.b:l.plan.radius} fill="#6b737a" fillOpacity={.22} stroke="var(--stroke)" strokeWidth=".25"/>}
 {ev.risers.map(r=><path key={r.id} d={riserPoints(r)} fill={r.raked?'#4b7a70':'#526274'} fillOpacity={.52} stroke="var(--panel)" strokeWidth=".24"/>)}
 {ev.standing.map(z=><g key={z.id}>
  <rect x={-z.z-z.l/2} y={z.x-z.w/2} width={z.l} height={z.w} fill="#7e8892" fillOpacity={.28} stroke="var(--ink)" strokeOpacity={.5} strokeDasharray="1.4 1" strokeWidth=".3"/>
  <text x={-z.z} y={z.x+1.1} textAnchor="middle" fill="var(--ink)" opacity={.65} fontFamily="var(--mono)" fontSize={Math.max(2.2,Math.min(4.2,z.l*.25))}>GA</text>
 </g>)}
 {concert&&ev.stage&&<g>
  {ev.stage.kind==='center'?<>
   <circle cx={-ev.stage.z} cy={ev.stage.x} r={ev.stage.w/2} fill="#262c34" stroke="var(--panel)" strokeWidth=".4"/>
   {ev.stage.catwalk&&[-1,1].map(s=><g key={s}>
    <rect x={-(ev.stage!.z+s*(ev.stage!.w/2+ev.stage!.catwalk!.length/2))-ev.stage!.catwalk!.length/2} y={-ev.stage!.catwalk!.width/2} width={ev.stage!.catwalk!.length} height={ev.stage!.catwalk!.width} fill="#2f3640"/>
    <rect x={-(ev.stage!.z+s*(ev.stage!.w/2+ev.stage!.catwalk!.length+ev.stage!.catwalk!.bStageW/2))-ev.stage!.catwalk!.bStageW/2} y={-ev.stage!.catwalk!.bStageW/2} width={ev.stage!.catwalk!.bStageW} height={ev.stage!.catwalk!.bStageW} fill="#262c34"/>
   </g>)}
   <text x={-ev.stage.z} y={ev.stage.x+1.2} textAnchor="middle" fill="#fffdf6" fontFamily="var(--mono)" fontSize={Math.max(2.4,ev.stage.w*.17)}>360°</text>
  </>:<>
   <rect x={-ev.stage.z-ev.stage.l/2} y={ev.stage.x-ev.stage.w/2} width={ev.stage.l} height={ev.stage.w} fill="#262c34" stroke="var(--panel)" strokeWidth=".35"/>
   {ev.stage.wingsW>=1.8&&[-1,1].map(s=><rect key={s} x={-ev.stage!.z-ev.stage!.l*.24} y={s>0?ev.stage!.w/2+.35:-ev.stage!.w/2-ev.stage!.wingsW-.35} width={ev.stage!.l*.48} height={ev.stage!.wingsW} fill="#3c434d"/>)}
   {ev.stage.catwalk&&<>
    <rect x={-(ev.stage.z+ev.stage.l/2+ev.stage.catwalk.length)} y={-ev.stage.catwalk.width/2} width={ev.stage.catwalk.length} height={ev.stage.catwalk.width} fill="#2f3640"/>
    <rect x={-(ev.stage.z+ev.stage.l/2+ev.stage.catwalk.length+ev.stage.catwalk.bStageL)} y={-ev.stage.catwalk.bStageW/2} width={ev.stage.catwalk.bStageL} height={ev.stage.catwalk.bStageW} fill="#262c34"/>
   </>}
   <text x={-ev.stage.z} y={ev.stage.x+1.3} textAnchor="middle" fill="#fffdf6" fontFamily="var(--mono)" fontSize={Math.max(2.5,Math.min(4.6,ev.stage.l*.32))}>STAGE</text>
  </>}
 </g>}
 {ev.foh&&<g>
  <rect x={-ev.foh.z-ev.foh.l/2} y={ev.foh.x-ev.foh.w/2} width={ev.foh.l} height={ev.foh.w} fill="#2e353d" stroke="var(--panel)" strokeWidth=".25"/>
  <text x={-ev.foh.z} y={ev.foh.x+.85} textAnchor="middle" fill="#fffdf6" fontFamily="var(--mono)" fontSize={Math.max(1.8,Math.min(2.8,ev.foh.l*.45))}>FOH</text>
 </g>}
 {ev.delayTowers.map((t,i)=><g key={i} transform={`translate(${-t.z} ${t.x})`}>
  <rect x="-1.2" y="-1.2" width="2.4" height="2.4" fill="#3a4149" stroke="var(--panel)" strokeWidth=".22"/>
  <path d="M-1.2 -1.2L1.2 1.2M-1.2 1.2L1.2 -1.2" stroke="#fffdf6" strokeWidth=".22"/>
 </g>)}
 {!concert&&<g transform={`translate(${-ev.centerZ} 0)`}>
  {ev.platformH>0&&<rect x={-ev.apronL/2} y={-ev.apronW/2} width={ev.apronL} height={ev.apronW} fill="#2d333b" stroke="var(--panel)" strokeWidth=".3"/>}
  {f.kind==='Athletics'&&<>
  <rect x={-92*ts} y={-42*ts} width={184*ts} height={84*ts} rx={42*ts} fill="#ae6554"/>
  <rect x={-81.8*ts} y={-32*ts} width={163.6*ts} height={64*ts} rx={32*ts} fill={f.color}/>
  </>}
  <rect x={-w/2} y={-h/2} width={w} height={h} fill={f.color} rx={f.kind==='Ice hockey'?Math.min(8,h*.35):0}/>
  {Array.from({length:9},(_,i)=><rect key={i} x={-half+i*w/9} width={w/18} y={-h*.5} height={h} fill="white" opacity={.078}/>)}
  <g fill="none" stroke="#fff" strokeWidth={Math.max(.12,w*.0048)} strokeOpacity={.93}>
  <rect x={-w/2} y={-h/2} width={w} height={h} rx={f.kind==='Ice hockey'?Math.min(8,h*.35):0}/>
  <path d={`M0 ${-h/2}V${h/2}`}/>
  {ball&&<><circle r={w*.087}/>{[-1,1].map(v=><g key={v} transform={`scale(${v},1)`}>
  <rect x={w*.343} y={-h*.295} width={w*.157} height={h*.59}/>
  <rect x={w*.448} y={-h*.137} width={w*.052} height={h*.274}/>
  <path d={`M${w*.343} ${-h*.107} Q${w*.27} 0 ${w*.343} ${h*.107}`}/>
  </g>)}</>}
  {f.kind==='American football'&&Array.from({length:21},(_,j)=><path key={j} d={`M${(j-10)*w/24} ${-h/2}V${h/2}`}/>)}
  </g>
 </g>}
 {ev.entranceRamp&&<rect x={-ev.entranceRamp.z1} y={ev.entranceRamp.x-ev.entranceRamp.w/2} width={ev.entranceRamp.z1-ev.entranceRamp.z0} height={ev.entranceRamp.w} fill="#7d2b30" fillOpacity={.85} stroke="var(--panel)" strokeWidth=".22"/>}
 {ev.drape&&<path d={`M${-ev.drape.z} ${-ev.drape.width/2}V${ev.drape.width/2}`} stroke="#1b1f25" strokeWidth="1.2" strokeDasharray="2.4 1.2"/>}
 </g>
}
export function PlanView(){
 const e=useEditor(),{layout:l,project:p}=e
 const [mode,choose]=useState<'Capacity'|'Tiers'>('Capacity')
 const [focus,filter]=useState('All tiers')
 const r=l.radius,h=(l.plan.b+l.maxDepth+14),selected=active(e)
 // The plan study reviews one possible floor at a time and frames it.
 const [studying,studySuites]=useState(false),[picked,pick]=useState<string>()
 const study=useMemo(()=>studying?hospitalityStudy(p,l,planFit(p,l)):undefined,[studying,p,l])
 const unit=usePrefs(s=>s.units),bandKey=(b:{side:string;level:number;floor:number})=>b.side+':'+b.level+':'+b.floor.toFixed(3)
 const bandName=(b:{side:Side;level:number})=>p.stands[b.side].name+' · T'+(b.level+1)
 const bands=study?.proposals??[],own=targetInfo(selected).side
 const band=bands.find(b=>bandKey(b)===picked)??bands.find(b=>b.side===own)??bands[0]
 const review=useMemo(()=>study&&band?bandReview(p,l,study,band):undefined,[study,band,p,l])
 const full=`${-r-7} ${-h} ${r*2+14} ${h*2}`
 const peak=Math.max(1,...l.decks.flatMap(d=>d.bySection))
 const fills=['#a9cec0','#86bca8','#63aa93','#478f7a','#2f7765','#256254','#1e554b']
 const caption=(d:Deck)=>scopedName(p,d.part)+' · '+scopedName(p,d.key)
 function chooseDeck(d:Deck,i:number){
 select(d.key);set({section:i,filter:'Section'})
 }
 const labels=sides.map(k=>{
 const z=l.zones.find(z=>z.part===k)!
 if(!z.enabled||!z.decks.length)return null
 const [x,y]=planCoord(l,k,shifted(z.front,-6),.5),label=k[0].toUpperCase()+k.slice(1)
 return <g key={k} transform={`translate(${x} ${y})`} className="plan-label" role="button" tabIndex={0} aria-label={label+' '+fmt(l.bySide[k])+' seats · Edit '+p.stands[k].name} onClick={()=>select(k)} onKeyDown={ev=>press(ev,()=>select(k))}>
 <rect x={-r*.159} y={-r*.037} width={r*.318} height={r*.074} rx={r*.016} fill={selected===k?'var(--brand)':'var(--panel)'} stroke="var(--line)" strokeWidth={r*.002}/>
 <text textAnchor="middle" fill={selected===k?'var(--on-brand)':'var(--ink)'} fontWeight={550} fontSize={r*.032} y={r*.011}>{label} {fmt(l.bySide[k])}</text>
 </g>
 })
 return <DrawingFrame name="Plan" controls={<>
 <SegmentButtons label="Plan color" items={['Capacity','Tiers'] as const} value={mode} onChange={choose}/>
 <Dropdown label="Visible tiers" items={['All tiers',...Array.from({length:l.tiers},(_,i)=>'Tier '+(i+1))]} value={focus} onChange={filter}/>
 <button type="button" className="drop plan-fit" onClick={()=>{select('stands');openPanel('properties',true)}}><SlidersHorizontal size={15}/>Capacity planner</button>
 {band&&<Dropdown label="Reviewed floor" items={bands.map(b=>({value:bandKey(b),label:bandName(b)+' · '+lengthText(b.floor,unit,2)}))} value={bandKey(band)} onChange={pick}><span className="truncate">{bandName(band)} · {lengthText(band.floor,unit,2)}</span><ChevronDown size={15}/></Dropdown>}
 <button className="drop study-toggle" aria-label="Suite study" title="Review one possible suite floor in plan" aria-pressed={studying} onClick={()=>studySuites(!studying)}><Layers size={15}/><span>Suite study</span></button>
 </>} legend={review?<BandSummary review={review} name={bandName(review)} unknown={study!.unknownFloors}/>:study?<div className="suite-summary" role="status"><strong>Suite study</strong> · No possible floor to review{study.remaining?' · '+study.remaining+' suites unplaced':''}</div>:<><span className="legend-key"><i/>Selected block</span>{mode==='Capacity'&&<span className="swatch-line">Fewer seats <b>{fills.map(c=><i key={c} style={{background:c}}/>)}</b> More</span>}</>}>
 <svg className="draft" role="group" aria-label="Overhead seating plan" viewBox={review?bandBox(l,review):full} data-export-viewbox={review?full:undefined}>
 <path d={`M${-r-5} 0H${r+5}M0 ${-h} V${h}`} stroke="var(--stroke)" strokeDasharray="2 2" strokeWidth=".28"/>
 {l.zones.map(z=>!z.decks.length?null:<path key={z.part} d={planArc(l,z.part,flat(-1,0),shifted(z.back,p.facade.offset+2.7))} fill="var(--panel-2)" stroke="var(--stroke)" strokeWidth=".3"/>)}
 <FieldPlan/>
 {l.decks.map(d=>{
 if(focus!=='All tiers'&&focus!=='Tier '+(d.level+1))return null
 const on=selected===d.key||selected===d.part
 const blocked=l.event.blockedParts.includes(d.part)
 const k=(index:number)=>d.bySection[index]
 return <g key={d.key} opacity={blocked?.34:1}>
 {d.bySection.map((n,i)=>{
 const current=on&&(selected===d.part||e.filter!=='Section'||e.section===i)
 const title=caption(d)+' · Section '+(i+1)+' · '+fmt(k(i))+' seats'
 const colors=['#619883','#416865','#90a7c1','#9f8379']
 const color=n===0?'var(--stroke)':mode==='Tiers'?colors[d.level]:fills[Math.round(n/peak*(fills.length-1))]
 return <path key={i} d={blockOutline(l,d,i)} stroke={current?'var(--accent)':'var(--field)'} strokeWidth={current?.64:.23}
 fill={current?'var(--accent)':color} tabIndex={0} role="button" aria-label={title} aria-pressed={current} onClick={()=>chooseDeck(d,i)} onDoubleClick={()=>{chooseDeck(d,i);goView('Section')}} onKeyDown={ev=>press(ev,()=>chooseDeck(d,i))}>
 <title>{title}</title>
 </path>
 })}
 <g pointerEvents="none" fill="none" stroke="var(--panel)" strokeOpacity=".3" strokeWidth=".145">
 {d.rows.filter((_,i)=>i%2===0).map(r=>{
 const path=planArc(l,d.part,r.mid,shifted(r.mid,.025))
 return <path key={r.index} d={path}/>
 })}
 </g>
 <g pointerEvents="none" fill="var(--panel)">
 {d.rows.flatMap(r=>r.holes.filter(h=>h.kind==='portal'||h.kind==='players').map(h=><path key={r.index+h.kind+h.section} d={planArc(l,d.part,r.front,r.back,h.start/r.path.length,h.end/r.path.length)}/>))}
 </g>
 </g>
 })}
 {review&&<BandOverlay review={review} box={full}/>}
 {labels}
 <g transform={`translate(${r*.924} ${-h*.87})`}><path d="M0 -4L-1.5 2L0 1L1.5 2Z" fill="var(--ink)"/><text textAnchor="middle" fontFamily="var(--mono)" fontSize={r*.034} y={-6} fill="var(--ink)">N</text></g>
 </svg>
 </DrawingFrame>
}

function levelAt(d:Deck){return (d.front.y0+d.back.y0)/2}
function Dim({a,b,y,label}:{a:number;b:number;y:number;label:string}){
 return <g className="measure"><path d={`M${a} ${y-1}v2m0 -1 H${b}m0 -1v2`}/>
 <text x={(a+b)/2} y={y-.84} textAnchor="middle">{label}</text></g>
}
export function SectionView(){
 const e=useEditor(),p=e.project,l=e.layout,unit=usePrefs(s=>s.units)
 const initial=targetInfo(active(e)),fallback=l.zones.find(z=>z.decks.length&&isSide(z.part))!
 const side:Side=p.stands[initial.side].enabled?initial.side:fallback.side
 const z=l.zones.find(v=>v.part===side)!,decks=z.decks
 const [studying,studySuites]=useState(false)
 const study=useMemo(()=>studying?hospitalityStudy(p,l,planFit(p,l)):undefined,[studying,p,l])
 const [lines,sight]=useState(true),[measure,rule]=useState(true)
 const d=decks[Math.min(initial.tier??0,decks.length-1)]
 const floor=bowlFloor(p)
 const focus=-(side==='north'||side==='south'?l.plan.b-(floor.width/2-floor.runoff):l.plan.a-(floor.length/2-floor.runoff))
 const own=l.plan.venue?.drawn&&l.plan.venue,at=sides.indexOf(side)*90
 const last=own?own.outer[at]:z.back.d0+p.facade.offset,height=l.height
 // A drawn roof is cut where it crosses the middle of the stand.
 const sculpt=p.roof.kind==='Freeform'?l.plan.venue?.drawn?.roof:undefined,canopy:[number,number][][]=[]
 if(sculpt)for(let d=focus,run:[number,number][]|undefined;d<last+150;d++){
 const q=sample(l.plan,side,.5,flat(d,0),false)
 if(sculpt.covers(q.x,q.z)){if(!run)canopy.push(run=[]);run.push([d,sculpt.height(q.x,q.z)])}else run=undefined
 }
 const start=Math.min(focus-6,-13),range=Math.max(last,(canopy.at(-1)?.at(-1)?.[0]??0)-6)-start+20
 const stroke=Math.max(.074,range/615)
 const vh=height+16
 const roof=hasRoof(p,z.side)
 const lip=last-roofDepth(p,z),roofY=l.roofY,outer=last+1,top=own?own.wall[at]:roofY
 const deckPath=(edge:Edge)=>edge.d0+' '+(-edge.y0)
 const sampleRow=d.rows.at(-1)!
 const ev=l.event,sideSpan=side==='north'||side==='south'?l.plan.b:l.plan.a
 const nearRiser=ev.risers.find(r=>r.raked&&(side==='north'?r.fx>0:side==='south'?r.fx<0:side==='east'?r.fz>0:r.fz<0))
 const riserFrontX=nearRiser?(side==='north'||side==='south'?Math.abs(nearRiser.x)-sideSpan:Math.abs(nearRiser.z)-sideSpan):0
 return <DrawingFrame name="Section" controls={<>
 <Dropdown label="Stand section" items={sides.map(value=>({value,label:p.stands[value].name,disabled:!p.stands[value].enabled}))} value={side} onChange={s=>select(tierKey(s,Math.min(d.level,p.stands[s].tiers.length-1)))}><span className="truncate">{p.stands[side].name}</span><ChevronDown size={15}/></Dropdown>
 <button className="drop" aria-pressed={lines} onClick={()=>sight(!lines)}>{lines?<Eye size={15}/>:<EyeOff size={15}/>}Sightlines</button>
 <IconButton label="Dimensions" aria-pressed={measure} onClick={()=>rule(!measure)}><Ruler size={16}/></IconButton>
 <button className="drop study-toggle" aria-label="Suite study" title="Study possible suite floors in this section only" aria-pressed={studying} onClick={()=>studySuites(!studying)}><Layers size={15}/><span>Suite study</span></button>
 </>} legend={study?<SuiteSummary study={study} side={side} enabled={p.suites.enabled&&p.stands[side].suites}/>:<span className="legend-key"><i/>{scopedName(p,d.key)} · {d.maxRake.toFixed(1)}° max · {isFinite(sampleRow.clearance)?Math.round(sampleRow.clearance)+' mm at rear':'One row'}</span>}>
 <svg className="draft section-sheet" role="group" aria-label={p.stands[side].name+' cross section'} viewBox={`${start} ${-height-9} ${range} ${vh}`} style={{'--dimension-size':range*.0175+'px','--section-weight':stroke} as React.CSSProperties}>
 <path className="section-ground" d={`M${start+1} 0H${last+(measure?4:16)}`}/>
 {ev.active&&<g className="profile-structure" opacity={.72}>
  {nearRiser&&(()=>{
   const x0=Math.max(start+1,riserFrontX),x1=Math.min(-.4,riserFrontX+nearRiser.depth),topY=nearRiser.baseY+(nearRiser.rows-1)*nearRiser.rise
   return x1>x0?<path d={`M${x0} 0V${-nearRiser.baseY}L${x1} ${-topY}V0Z`} fill="var(--accent)" fillOpacity={.14}/>:null
  })()}
  {ev.platformH>0&&<rect x={Math.max(start+1,-sideSpan)} y={-ev.platformH} width={Math.min(sideSpan,Math.max(3,Math.min(ev.apronW,ev.apronL)/2))} height={ev.platformH} fill="var(--ink)" fillOpacity={.18}/>}
  {ev.stage&&<rect x={Math.max(start+1,-sideSpan)} y={-ev.stage.h} width={Math.min(sideSpan,Math.max(4,ev.stage.l/2))} height={ev.stage.h} fill="var(--ink)" fillOpacity={.22}/>}
 </g>}
 <text x={start+1} y={3.65}>Pitch level</text>
 {measure&&<g className="measure">{[0,...decks.map(k=>k.back.y0),...(roof&&!sculpt?[roofY]:[])].map((y,i)=><g key={i}>
 <path d={`M${last-3} ${-y}h8`} strokeDasharray=".7 .6"/><circle cx={last+5} cy={-y} r=".24"/><text x={last+6} y={-y+.45}>{lengthText(y,unit)}</text></g>)}</g>}
 <g className="profile-structure">
 {p.stands[side].facade&&<path d={`M${last} 0 L${last} ${-Math.min(top,p.facade.taper<0?occupiedTop(l,z):0)} L${last+facadeLean(p,l,z,top)} ${-top}`}/>}
 {canopy.map((run,i)=><path key={i} d={'M'+run.map(([d,y])=>`${d} ${-y}`).join('L')+'L'+[...run].reverse().map(([d,y])=>`${d} ${p.roof.thickness-y}`).join('L')+'Z'}/>)}
 {roof&&!sculpt&&<>
 <path d={`M${outer} ${-roofY} H${lip}v${p.roof.thickness} H${outer} Z M${outer} ${-roofY+p.roof.trussDepth}H${lip}V${-roofY}`}/>
 {Array.from({length:10},(_,i)=><path key={i} d={`M${lip+(outer-lip)*i/10} ${-roofY}l${(outer-lip)/20} ${p.roof.trussDepth}l${(outer-lip)/20} ${-p.roof.trussDepth}`}/>)}
 {measure&&<Dim a={lip} b={outer} y={-roofY-3.5} label={lengthText(outer-lip,unit)}/>}
 </>}
 {decks.map(k=>{
 const walk=l.walks[k.key],edge=walk.gallery?.edge??walk.inner,x=k.back.d0-k.config.depth*7
 return <g key={k.key}>
 <path d={`M${k.back.d0} ${-k.back.y0}H${last} M${x} 0V${-levelAt(k)}L${k.back.d0} ${-k.back.y0} M${last-1} 0V${-top+1}`}/>
 <path d={`M${deckPath(edge)}H${walk.outer.d0}v.48H${edge.d0}Z`}/>
 <path d={`M${x-1.6} 0v-.6h3.2V0 M${last-2.5} 0v-.6h3V0`}/>
 </g>
 })}
 </g>
 {decks.map(k=>{
 const on=d.key===k.key,selectTier=()=>select(k.key)
 return <g key={k.key} role="button" aria-pressed={on} aria-label={scopedName(p,k.key)+', '+k.rows.length+' rows'} onClick={selectTier} onKeyDown={ev=>press(ev,selectTier)} tabIndex={0} className={on?'current-deck':'other-deck'}>
 <path d={profilePath(k)} className="deck-slice"/>
 {k.rows.map(r=><path key={r.index} d={`M${r.mid.d0-.25} ${-r.mid.y0-.43}h.43l.082 -.45 M${r.mid.d0} ${-r.mid.y0-.43}v.43`}/>)}
 <path d={`M${k.front.d0-.4} ${-k.front.y0-2}l-2.5 -2.1h-5`}/>
 <text x={k.front.d0-2.8} y={-k.front.y0-5} textAnchor="end">{scopedName(p,k.key)}</text>
 </g>
 })}
 {measure&&<Dim a={d.front.d0} b={d.back.d0} y={4.3} label={lengthText(d.back.d0-d.front.d0,unit)}/>}
 {lines&&<g className="sightlines">
 <circle cx={focus} cy={0} r=".38"/>
 {d.rows.filter((_,i)=>i===0||i===d.rows.length-1||i%Math.ceil(d.rows.length/5)===0).map(r=><g key={r.index}>
 <path d={`M${focus} 0L${r.mid.d0} ${-r.mid.y0-d.config.eye}`}/>
 <circle cx={r.mid.d0} cy={-r.mid.y0-d.config.eye} r=".17"/>
 </g>)}
 </g>}
 {study&&<SuiteOverlay study={study} side={side}/>}
 </svg>
 </DrawingFrame>
}
