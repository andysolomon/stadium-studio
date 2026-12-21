import {type HospitalityStudy} from '../engine/hospitality-study'
import {suiteSlab} from '../engine/suite-section'
import {flight} from '../engine/circulation'
import type {Layout} from '../engine/layout'
import {flat,shifted} from '../engine/plan'
import {type BandReview,type Column} from '../geometry/band-review'
import {minimumRoute} from '../interiors/standards'
import {useEditor} from '../app/store'
import {planArc,planCoord} from './profiles'
import type {Side} from '../model/project'
import {lengthText,usePrefs} from './preferences'

type Props={study:HospitalityStudy;side:Side}

/** Project the proposed stops from a real shaft station into the stand cut.
 * Dashes distinguish this projection from the selected section's structure. */
export function SuiteOverlay({study,side}:Props){
 const unit=usePrefs(s=>s.units)
 const bands=[...study.current,...study.proposals].filter(b=>b.side===side)
 return <g className="suite-study" data-study-only="">
 {study.links.filter(link=>link.side===side).map(({level,stops,shaft,at})=>
  <g className="study-link" key={level}>
   <title>Projected stair at {(at*100).toFixed(1)}% of stand · {stops.map(y=>lengthText(y,unit)).join(' → ')}</title>
   <path d={`M${shaft} ${-stops[0]}V${-stops.at(-1)!}`}/>
   {bands.filter(b=>b.level===level).map(b=><g key={b.floor}>
    <path d={`M${b.back} ${-b.floor}H${shaft}`}/><circle cx={shaft} cy={-b.floor} r=".28"/>
   </g>)}
  </g>)}
 {bands.map(b=>{
  const proposed='limit' in b,depth=b.back-b.front
  return <g key={b.level+'-'+b.floor} className={proposed?'study-option':'study-built'}>
   <title>{proposed?'Possible':'Modelled'} · {b.count} suites · floor {lengthText(b.floor,unit,2)} · {lengthText(depth,unit)} deep · {lengthText(b.height,unit)} high</title>
   <rect x={b.front} y={-b.floor-b.height} width={depth} height={b.height}/>
   <path d={`M${b.front-b.balcony} ${-b.floor}H${b.back}v${suiteSlab}H${b.front}v${-suiteSlab}`}/>
   <text x={b.front+depth/2} y={-b.floor-b.height/2} textAnchor="middle" dominantBaseline="central" style={{fontSize:Math.min(1.35,depth/3)+'px'}}>{proposed?'+':''}{b.count}</text>
  </g>
 })}
 </g>
}

export function SuiteSummary({study,side,enabled}:{enabled:boolean}&Props){
 const unit=usePrefs(s=>s.units)
 const {requested,existing,remaining,proposals,current,rejected,unknownFloors}=study
 const extra=proposals.reduce((n,x)=>n+x.count,0)
 const here=proposals.filter(x=>x.side===side)
 const built=current.find(b=>b.side===side)?.count??0
 const missing=rejected.filter(x=>x.side===side)
 const reason=missing.map(x=>'T'+(x.level+1)+' '+x.reason.toLowerCase()).join(' · ')
 const status=!enabled?'Suites off on this stand':here.length?
  '+'+here.reduce((n,x)=>n+x.count,0)+' at '+here.map(x=>lengthText(x.floor,unit,2)).join(', ')+' · projected stair':
  reason||(remaining?'No eligible gap':'No additional demand')
 return <div className="suite-summary" role="status">
  <div><strong>Suite study</strong> · {existing} modelled · +{extra} possible · {remaining} of {requested} unplaced</div>
  <div>This stand · {built} modelled · {status}{unknownFloors?' · Actual floor levels unknown':''}</div>
 </div>
}

/** Plan of one possible floor: rooms on their glazing, the corridor behind,
 * each exit with its link and landing, and every post or well in the way. */
export function BandOverlay({review:r,box}:{review:BandReview;box:string}){
 const l=useEditor(s=>s.layout),side=r.side
 const usable=r.exits.filter(x=>x.link)
 const ends=[r.walls[0],r.walls.at(-1)!,...usable.flatMap(x=>[x.from,x.to])]
 const from=Math.min(...ends),to=Math.max(...ends),aisle=shifted(r.end,r.corridor)
 const post=(c:Column)=>{
  const [x,y]=planCoord(l,side,flat(c.depth,0),c.u),bad=c.zone==='room'||c.passage!==undefined&&c.passage<minimumRoute
  return <rect key={c.tier+':'+c.u} className={bad?'band-post conflict':'band-post'} x={x-r.post/2} y={y-r.post/2} width={r.post} height={r.post}>
   <title>{bad?(c.zone==='room'?'Post in suite '+(c.room!+1):'Post narrows corridor to '+c.passage!.toFixed(2)+' m'):c.zone==='wall'?'Post in partition':'Post clear of route'}{c.moved!==undefined?' · transferred out of the suites':''} · tier {c.tier+1} frame</title>
  </rect>
 }
 const [x,y,w,h]=box.split(' ').map(Number)
 // A veil fades the seats, as the next tier overhangs the band in plan. It leaves with the study.
 return <g className="band-study" data-study-only="">
  <rect className="band-veil" x={x} y={y} width={w} height={h}/>
  {r.balcony>0&&<path className="band-balcony" d={planArc(l,side,shifted(r.face,-r.balcony),r.face,r.walls[0],r.walls.at(-1))}/>}
  <path className="band-corridor" d={planArc(l,side,r.end,aisle,from,to)}><title>Corridor {+r.corridor.toFixed(3)} m</title></path>
  {r.lane&&<path className="band-lane" d={planArc(l,side,shifted(r.end,r.lane.offset),aisle,from,to)}>
   <title>Clear route behind {r.bypass?'fixed':'transferred'} posts · {r.lane.width.toFixed(2)} m</title>
  </path>}
  {usable.map(x=><g key={x.kind+x.at} className={'band-exit '+x.kind}>
   <path className="band-link" d={planArc(l,side,aisle,flat(x.front-flight.landing,0),x.link![0],x.link![1])}/>
   <path className="band-landing" d={planArc(l,side,flat(x.front-flight.landing,0),flat(x.front,0),x.from,x.to)}/>
   <path d={planArc(l,side,flat(x.front,0),flat(x.front+x.depth,0),x.from,x.to)}><title>{x.kind==='stair'?'Stair':'Lift'} · {x.distance.toFixed(1)} m from corridor to landing</title></path>
  </g>)}
  {r.rooms.map(room=>{
   const bad=room.column||room.downstand||room.well||room.blocked||!room.directions
   return <path key={room.index} className={bad?'band-room conflict':'band-room'} d={planArc(l,side,r.face,r.end,room.from,room.to)}>
    <title>Suite {room.index+1} · {room.width.toFixed(2)} m wide · {bad?'conflict':'clear'} · {isFinite(room.stairs)?room.stairs.toFixed(1)+' m to a stair, '+(room.directions>1?'two directions':'one direction'):'no stair reachable'}{room.lift!==undefined?' · '+room.lift.toFixed(1)+' m to a lift':' · no lift reachable'}</title>
   </path>
  })}
  {r.wells.map(w=><path key={w.kind+w.from} className="band-well" d={planArc(l,side,flat(w.near,0),flat(w.far,0),w.from,w.to)}><title>{w.kind} well</title></path>)}
  {r.columns.map(post)}
 </g>
}

/** The part of the plan the review covers, with a margin, as a view box. */
export function bandBox(l:Layout,r:BandReview){
 const deep=Math.max(r.end.d0+r.corridor,...r.exits.map(x=>x.front+x.depth))+4
 const near=shifted(r.face,-r.balcony-4),far=flat(deep,0)
 const points=Array.from({length:41},(_,i)=>i/40).flatMap(u=>[planCoord(l,r.side,near,u),planCoord(l,r.side,far,u)])
 const xs=points.map(q=>q[0]),ys=points.map(q=>q[1]),x=Math.min(...xs),y=Math.min(...ys)
 return `${x} ${y} ${Math.max(...xs)-x} ${Math.max(...ys)-y}`
}

export function BandSummary({review:r,name,unknown}:{review:BandReview;name:string;unknown:boolean}){
 const unit=usePrefs(s=>s.units)
 const posts=r.columns.filter(c=>c.zone==='room').length,pinch=r.pinches
 const shut=r.rooms.filter(x=>x.blocked).length
 const issues=[posts&&posts+' posts in suites',pinch&&pinch+' corridor pinches',r.wells.length&&r.wells.length+' wells',
  shut&&shut+(shut===1?' door':' doors')+' blocked'].filter(Boolean)
 const e=r.escape,s=r.stepFree
 return <div className="suite-summary" role="status">
  <div><strong>Band review</strong> · {name} · floor {lengthText(r.floor,unit,2)}{r.aligned?' · walls on post lines':''}{r.transfers?' · '+r.transfers.posts+(r.transfers.posts===1?' post':' posts')+' transferred · corridor '+lengthText(r.corridor,unit,2):''} · {r.clear} of {r.count} suites clear{r.lane?' · '+lengthText(r.lane.width,unit,2)+' clear behind posts':''}{r.bypass?' · corridor '+lengthText(r.corridor,unit,2):''}{issues.length?' · '+issues.join(' · '):''}</div>
  <div>{e.stairs} stairs · {e.cut?e.cut+' suites cut off · ':''}{e.oneWay} one way · longest {lengthText(e.longest,unit)} · {s.lifts?s.reached+' reach a lift, longest '+lengthText(s.longest??0,unit):'No lift'}{r.headroom===undefined?'':' · rakers '+lengthText(r.headroom,unit)+' above floor'}{unknown?' · Actual floor levels unknown':''}</div>
 </div>
}
