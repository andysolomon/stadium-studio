import {isCorner} from '../model/project'
import {atDistance,level} from './plan'
import {findDeck,type Deck,type Layout,type Row} from './layout'

/** The joint is inside the seat-free half aisle for its entire length. One station
 * keeps successive strips connected even as the radius and the row length change.
 * `last` is the last corner row it reaches: an opening on either bank ends it at the
 * corner row before, and the rows behind keep their own steps. */
export type CornerFlight={end:0|1;inner:number;rows:Row[];last:number}

function blocked(r:Row,end:number,inner:number){
 return r.holes.some(h=>(h.kind==='cut'||h.kind==='players'||h.kind==='portal')&&
 (end===0?atDistance(r.path,h.start)<=inner+1e-8:atDistance(r.path,h.end)>=inner-1e-8))
}
/** Where a row's walking surface starts at the joint, counting its cross aisle. */
const start=(r:Row,depth:number)=>depth-r.landing
export function cornerFlight(l:Pick<Layout,'decks'|'plan'>,d:Deck):CornerFlight|undefined{
 if(!isCorner(d.part))return
 const part=l.plan.parts.find(p=>p.key===d.part)!
 const left=findDeck(l,part.left+':'+d.level),right=findDeck(l,part.right+':'+d.level)
 if(!left||!right||left.rows.length===right.rows.length)return
 const end=left.rows.length>right.rows.length?0:1
 const stand=end===0?left:right
 const depth=(r:Row)=>end?r.front.d1:r.front.d0
 // Never run an aisle across a measured opening on either bank. Stop at the corner row that
 // holds the first stand row with one: that row still has its levels, but no aisle at the joint.
 const open=stand.rows.find(r=>blocked(r,1-end,1-end))
 let last=d.rows.length-1
 if(open){
 const at=start(open,open.front.d0)
 last=d.rows.findLastIndex(r=>start(r,depth(r))<at-1e-8)
 }
 let inner=1-end
 for(const r of d.rows.slice(0,last+1)){
 const half=Math.min(d.config.aisle/2,r.path.length/d.config.sections*.32)
 const station=atDistance(r.path,end===0?half:r.path.length-half)
 // Even on a steep transverse slope leave material above the original underside.
 const uphill=end?r.front.y0-r.front.y1:r.front.y1-r.front.y0
 const limit=uphill>0?d.config.thickness/(2*uphill):1
 const t=end?Math.max(station,1-limit):Math.min(station,limit)
 inner=end===0?Math.min(inner,t):Math.max(inner,t)
 }
 const cut=d.rows.findIndex((r,i)=>i<=last&&blocked(r,end,inner))
 if(cut>=0)last=cut-1
 if(last<0||Math.abs(inner-end)<1e-8)return
 return {end,inner,last,rows:stand.rows}
}
/** Whether the flight takes the end of this corner row. */
export const takes=(flight:CornerFlight|undefined,r:Row)=>!!flight&&r.index<=flight.last

/** The step sits halfway up the local rise. Landings keep their entire depth. */
export function intermediate(r:Row,next:Row|undefined,q:number){
 return !!(q&&next&&!next.landing&&next.front.y0-r.front.y0>=.2)
}

/** Continue the last step through the rear landing. The same runs carry its guard. */
export function landingRuns(d:Deck,flight?:CornerFlight){
 if(!flight||flight.last<d.rows.length-1||d.config.rear<=.05)return [{from:0,to:1,edge:d.back}]
 const {end,inner,rows}=flight
 const high=level(d.back,rows.at(-1)!.back.y0)
 return [{from:0,to:inner,edge:end?d.back:high},{from:inner,to:1,edge:end?high:d.back}]
}
