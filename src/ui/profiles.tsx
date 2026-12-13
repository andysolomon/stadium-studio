import {useMemo} from 'react'
import {solve,type Deck,type Layout} from '../engine/layout'
import {sample,subdivisions,type Edge} from '../engine/plan'
import {type Project,type Segment,type Tier} from '../model/project'
import {makePreset} from '../model/presets'

const rad=(n:number)=>n*180/Math.PI
export const rakeAngle=(t:Tier)=>rad(Math.atan(t.rise/t.depth))
export function profilePath(d:Deck,sy=1){
 let result=`M${d.front.d0} ${-d.front.y0*sy}`
 for(const r of d.rows)result+=`H${r.front.d0} V${-r.front.y0*sy} H${r.back.d0}`
 const t=d.config
 return result+`v${t.thickness*sy} L${d.front.d0} ${(-d.front.y0+t.thickness)*sy} Z`
}
export function Steps({angle=28}:{angle?:number}){
 const w=5.9,h=w*Math.tan(angle*Math.PI/180)
 return <svg className="step-design" viewBox="0 0 68 43" fill="none" aria-hidden>
 <path d="M6 36H62M6 31H62M6 26H62M6 21H62M6 16H62M6 11H62" stroke="currentColor" opacity={.15} strokeDasharray="1 4"/>
 <path d={`M8 34 ${('h'+w+'v-'+h).repeat(8)}h3v4L8 38Z`} fill="currentColor" fillOpacity={.08} stroke="currentColor" strokeWidth="1.02" strokeLinejoin="round"/>
 <path d={`M8 30 l47 -${8*h}`} stroke="currentColor" strokeDasharray="2 3" opacity=".55"/>
 </svg>
}
export const sectionAngle=(d:Deck)=>rad(Math.atan2(d.back.y0-d.front.y0,d.back.d0-d.front.d0))
export function MiniSection({d}:{d:Deck}){
 const h=d.back.y0-d.front.y0,w=d.back.d0-d.front.d0
 const k=Math.min(222/Math.max(w,.1),84/Math.max(h,.1))
 const angle=sectionAngle(d)
 return <svg className="mini-section" viewBox="0 0 248 102" aria-hidden>
 <path d="M12 91H233M12 10V91" stroke="currentColor" opacity=".3" fill="none" strokeDasharray="2 4"/>
 <g transform={`translate(${(248-w*k)/2} 87) scale(${k}) translate(${-d.front.d0} ${d.front.y0})`}>
 <path d={profilePath(d)} stroke="var(--accent)" strokeWidth={1.36/k} fill="var(--accent)" fillOpacity={.2} strokeLinejoin="round"/>
 {d.rows.map(r=><circle key={r.index} cx={r.mid.d0} cy={-r.front.y0-.45} r={Math.min(.148,.96/k)} fill="var(--accent)"/>)}
 </g>
 <path d={`M53 90 A35 35 0 0 0 ${18+35*Math.cos(angle*Math.PI/180)} ${90-35*Math.sin(angle*Math.PI/180)}`} stroke="var(--accent)" fill="none" strokeWidth={1.1}/>
 <text x="224" y="83" textAnchor="end" fill="var(--accent)" fontFamily="var(--mono)" fontSize="11">{angle.toFixed(1)}°</text>
 </svg>
}
export function planCoord(l:Layout,part:Segment,e:Edge,t:number){
 const p=sample(l.plan,part,t,e)
 return [-p.z,p.x] as const
}
export function planArc(l:Layout,part:Segment,front:Edge,back:Edge,u=0,v=1){
 const n=Math.max(1,subdivisions(l.plan,part))
 const points=[]
 const m=(a:number)=>u+(v-u)*a/n
 for(let i=0;i<=n;i++)points.push(planCoord(l,part,front,m(i)))
 for(let i=n;i>=0;i--)points.push(planCoord(l,part,back,m(i)))
 return 'M'+points.map(v=>v.map(x=>x.toFixed(2)).join(' ')).join(' L')+' Z'
}
export function TemplatePlan({index}:{index:number}){
 const [p,l]=useMemo(()=>{const project=makePreset(index);return[project,solve(project,false)] as const},[index])
 return <PlanThumb p={p} l={l}/>
}
export function PlanThumb({p,l}:{p:Project;l:Layout}){
 const r=l.radius,ev=l.event,w=ev.surfaceLength,h=ev.surfaceWidth
 return <svg viewBox={`${-r} ${-r*.91} ${r*2} ${r*1.82}`} aria-hidden className="plan-thumb">
 {ev.stage?<>
  <rect x={-l.plan.a+1} y={-l.plan.b+1} width={(l.plan.a-1)*2} height={(l.plan.b-1)*2} rx={l.plan.radius} fill="#6b737a" opacity=".28"/>
  {ev.stage.kind==='center'?<circle cx={-ev.stage.z} cy={ev.stage.x} r={ev.stage.w/2} fill="#262c34"/>:<rect x={-ev.stage.z-ev.stage.l/2} y={ev.stage.x-ev.stage.w/2} width={ev.stage.l} height={ev.stage.w} fill="#262c34"/>}
 </>:<>
  <rect x={-ev.centerZ-w/2} y={-h/2} width={w} height={h} rx=".7" fill={p.sport.color} opacity=".58"/>
  <path d={`M${-ev.centerZ} ${-h/2}v${h}`} stroke="var(--panel)" strokeWidth="1.2"/>
  <circle cx={-ev.centerZ} r={h*.117} fill="none" stroke="var(--panel)" strokeWidth="1.2"/>
 </>}
 {l.decks.map(d=><path key={d.key} d={planArc(l,d.part,d.front,d.back)} fill={d.level%2?p.seating.pattern.secondary:p.seating.pattern.primary} opacity={ev.blockedParts.includes(d.part)?.35:1} stroke="var(--panel)" strokeWidth={r*.017}/>)}
 </svg>
}
