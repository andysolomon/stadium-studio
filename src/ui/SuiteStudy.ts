import type {Html} from 'effect/ui/html'
import {flight} from '../engine/circulation'
import type {HospitalityStudy} from '../engine/hospitality-study'
import type {Layout} from '../engine/layout'
import {flat,shifted} from '../engine/plan'
import {suiteSlab} from '../engine/suite-section'
import type {BandReview,Column} from '../geometry/band-review'
import {minimumRoute} from '../interiors/standards'
import type {Side} from '../model/project'
import {lengthText,type Units} from './preferences'
import {at,planArc,planCoord,Title} from './profiles'

/** Project the proposed stops from a real shaft station into the stand cut.
 * Dashes distinguish this projection from the selected section's structure. */
export const SuiteOverlay=<M>(h:Html.H<M>,study:HospitalityStudy,side:Side,unit:Units)=>{
 const bands=[...study.current,...study.proposals].filter(b=>b.side===side)
 return h.g.class('suite-study').attr('data-study-only','').children(
 study.links.filter(link=>link.side===side).map(({level,stops,shaft,at:share})=>h.g.key(`link ${level}`).class('study-link').children(
 Title(h,`Projected stair at ${(share*100).toFixed(1)}% of stand · ${stops.map(y=>lengthText(y,unit)).join(' → ')}`),
 h.path.attr('d',`M${shaft} ${-stops[0]}V${-stops.at(-1)!}`),
 bands.filter(b=>b.level===level).map(b=>h.g.key(`${b.floor}`).children(
 h.path.attr('d',`M${b.back} ${-b.floor}H${shaft}`),h.circle.attrs(at({cx:shaft,cy:-b.floor,r:.28})))))),
 bands.map(b=>{
 const proposed='limit' in b,depth=b.back-b.front
 return h.g.key(b.level+'-'+b.floor).class(proposed?'study-option':'study-built').children(
 Title(h,`${proposed?'Possible':'Modelled'} · ${b.count} suites · floor ${lengthText(b.floor,unit,2)} · ${lengthText(depth,unit)} deep · ${lengthText(b.height,unit)} high`),
 h.rect.attrs(at({x:b.front,y:-b.floor-b.height,width:depth,height:b.height})),
 h.path.attr('d',`M${b.front-b.balcony} ${-b.floor}H${b.back}v${suiteSlab}H${b.front}v${-suiteSlab}`),
 h.svgText.attrs(at({x:b.front+depth/2,y:-b.floor-b.height/2,'text-anchor':'middle','dominant-baseline':'central'})).style({fontSize:Math.min(1.35,depth/3)+'px'}).children(`${proposed?'+':''}${b.count}`))
 }))
}
export const SuiteSummary=<M>(h:Html.H<M>,{requested,existing,remaining,proposals,current,rejected,unknownFloors}:HospitalityStudy,side:Side,enabled:boolean,unit:Units)=>{
 const extra=proposals.reduce((n,x)=>n+x.count,0),here=proposals.filter(x=>x.side===side)
 const built=current.find(b=>b.side===side)?.count??0
 const reason=rejected.filter(x=>x.side===side).map(x=>'T'+(x.level+1)+' '+x.reason.toLowerCase()).join(' · ')
 const status=!enabled?'Suites off on this stand':here.length?
 '+'+here.reduce((n,x)=>n+x.count,0)+' at '+here.map(x=>lengthText(x.floor,unit,2)).join(', ')+' · projected stair':
 reason||(remaining?'No eligible gap':'No additional demand')
 return h.div.class('suite-summary').attr('role','status').children(
 h.div(h.strong('Suite study'),` · ${existing} modelled · +${extra} possible · ${remaining} of ${requested} unplaced`),
 h.div(`This stand · ${built} modelled · ${status}${unknownFloors?' · Actual floor levels unknown':''}`))
}

/** Plan of one possible floor: rooms on their glazing, the corridor behind,
 * each exit with its link and landing, and every post or well in the way. */
export const BandOverlay=<M>(h:Html.H<M>,l:Layout,r:BandReview,box:string)=>{
 const {side}=r,usable=r.exits.filter(x=>x.link)
 const ends=[r.walls[0],r.walls.at(-1)!,...usable.flatMap(x=>[x.from,x.to])]
 const from=Math.min(...ends),to=Math.max(...ends),aisle=shifted(r.end,r.corridor)
 const post=(c:Column)=>{
 const [x,y]=planCoord(l,side,flat(c.depth,0),c.u),bad=c.zone==='room'||c.passage!==undefined&&c.passage<minimumRoute
 return h.rect.key(c.tier+':'+c.u).class('band-post',bad&&'conflict').attrs(at({x:x-r.post/2,y:y-r.post/2,width:r.post,height:r.post})).children(
 Title(h,`${bad?(c.zone==='room'?'Post in suite '+(c.room!+1):'Post narrows corridor to '+c.passage!.toFixed(2)+' m'):c.zone==='wall'?'Post in partition':'Post clear of route'}${c.moved!==undefined?' · transferred out of the suites':''} · tier ${c.tier+1} frame`))
 }
 const [x,y,width,height]=box.split(' ')
 // A veil fades the seats, as the next tier overhangs the band in plan. It leaves with the study.
 return h.g.class('band-study').attr('data-study-only','').children(
 h.rect.class('band-veil').attrs({x,y,width,height}),
 r.balcony>0&&h.path.class('band-balcony').attr('d',planArc(l,side,shifted(r.face,-r.balcony),r.face,r.walls[0],r.walls.at(-1))),
 h.path.class('band-corridor').attr('d',planArc(l,side,r.end,aisle,from,to)).children(Title(h,`Corridor ${+r.corridor.toFixed(3)} m`)),
 r.lane&&h.path.class('band-lane').attr('d',planArc(l,side,shifted(r.end,r.lane.offset),aisle,from,to)).children(
 Title(h,`Clear route behind ${r.bypass?'fixed':'transferred'} posts · ${r.lane.width.toFixed(2)} m`)),
 usable.map(x=>h.g.key(x.kind+x.at).class('band-exit',x.kind).children(
 h.path.class('band-link').attr('d',planArc(l,side,aisle,flat(x.front-flight.landing,0),x.link![0],x.link![1])),
 h.path.class('band-landing').attr('d',planArc(l,side,flat(x.front-flight.landing,0),flat(x.front,0),x.from,x.to)),
 h.path.attr('d',planArc(l,side,flat(x.front,0),flat(x.front+x.depth,0),x.from,x.to)).children(Title(h,`${x.kind==='stair'?'Stair':'Lift'} · ${x.distance.toFixed(1)} m from corridor to landing`)))),
 r.rooms.map(room=>{
 const bad=room.column||room.downstand||room.well||room.blocked||!room.directions
 return h.path.key(`room ${room.index}`).class('band-room',bad&&'conflict').attr('d',planArc(l,side,r.face,r.end,room.from,room.to)).children(
 Title(h,`Suite ${room.index+1} · ${room.width.toFixed(2)} m wide · ${bad?'conflict':'clear'} · ${isFinite(room.stairs)?room.stairs.toFixed(1)+' m to a stair, '+(room.directions>1?'two directions':'one direction'):'no stair reachable'}${room.lift!==undefined?' · '+room.lift.toFixed(1)+' m to a lift':' · no lift reachable'}`))
 }),
 r.wells.map(w=>h.path.key(w.kind+w.from).class('band-well').attr('d',planArc(l,side,flat(w.near,0),flat(w.far,0),w.from,w.to)).children(Title(h,w.kind+' well'))),
 r.columns.map(post))
}
/** The part of the plan the review covers, with a margin, as a view box. */
export function bandBox(l:Layout,r:BandReview){
 const deep=Math.max(r.end.d0+r.corridor,...r.exits.map(x=>x.front+x.depth))+4
 const near=shifted(r.face,-r.balcony-4),far=flat(deep,0)
 const points=Array.from({length:41},(_,i)=>i/40).flatMap(u=>[planCoord(l,r.side,near,u),planCoord(l,r.side,far,u)])
 const xs=points.map(q=>q[0]),ys=points.map(q=>q[1]),x=Math.min(...xs),y=Math.min(...ys)
 return `${x} ${y} ${Math.max(...xs)-x} ${Math.max(...ys)-y}`
}
export const BandSummary=<M>(h:Html.H<M>,r:BandReview,name:string,unknown:boolean,unit:Units)=>{
 const posts=r.columns.filter(c=>c.zone==='room').length,pinch=r.pinches
 const shut=r.rooms.filter(x=>x.blocked).length
 const issues=[posts&&posts+' posts in suites',pinch&&pinch+' corridor pinches',r.wells.length&&r.wells.length+' wells',
 shut&&shut+(shut===1?' door':' doors')+' blocked'].filter(Boolean)
 const e=r.escape,s=r.stepFree
 return h.div.class('suite-summary').attr('role','status').children(
 h.div(h.strong('Band review'),` · ${name} · floor ${lengthText(r.floor,unit,2)}${r.aligned?' · walls on post lines':''}${r.transfers?' · '+r.transfers.posts+(r.transfers.posts===1?' post':' posts')+' transferred · corridor '+lengthText(r.corridor,unit,2):''} · ${r.clear} of ${r.count} suites clear${r.lane?' · '+lengthText(r.lane.width,unit,2)+' clear behind posts':''}${r.bypass?' · corridor '+lengthText(r.corridor,unit,2):''}${issues.length?' · '+issues.join(' · '):''}`),
 h.div(`${e.stairs} stairs · ${e.cut?e.cut+' suites cut off · ':''}${e.oneWay} one way · longest ${lengthText(e.longest,unit)} · ${s.lifts?s.reached+' reach a lift, longest '+lengthText(s.longest??0,unit):'No lift'}${r.headroom===undefined?'':' · rakers '+lengthText(r.headroom,unit)+' above floor'}${unknown?' · Actual floor levels unknown':''}`))
}
