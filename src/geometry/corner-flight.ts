import {intermediate,type CornerFlight} from '../engine/corner-flight'
import type {Deck} from '../engine/layout'
import {edgeLerp,level,shifted,subdivisions,type Edge} from '../engine/plan'
import {type Sweep,type Tone,type V} from './surface'

/**
 * Carry the adjoining stand's stairs across the corner's half aisle. Split at
 * both sets of breaks, in metres, so that a cross aisle is counted exactly once.
 * The seating terrace and its underside stay on their original row grid.
 */
export function drawFlight(shell:Sweep,trim:Sweep,d:Deck,flight:CornerFlight,q:number,concrete:Tone,pale:Tone){
 const {end,inner,rows,last:final}=flight,lo=Math.min(end,inner),hi=Math.max(end,inner)
 const depth=(e:Edge)=>end?e.d1:e.d0
 // Short of the deck's last row the flight ends on that corner row's back edge, where the rows behind take over.
 const whole=final===d.rows.length-1,close=whole?d.back:d.rows[final].back,limit=depth(d.rows[final].back)
 const thickness=d.config.thickness
 let index=0
 // Use the same knots as Sweep.band. A section is sampled once and shared
 // by the tread, its two returns and the next riser.
 const n=subdivisions(shell.plan,d.part),stations=[lo]
 for(let i=Math.floor(lo*n+.000001)+1;i/n<hi-1e-9;i++)stations.push(i/n)
 stations.push(hi)
 const line=(e:Edge)=>stations.map(t=>shell.at(t,e))
 function band(a:V[],b:V[],color:Tone){
 for(let i=1;i<stations.length;i++){
 shell.quad(a[i-1],a[i],b[i],b[i-1],color,(stations[i-1]-lo)/(hi-lo),0,(stations[i]-lo)/(hi-lo),1)
 }
 }
 const outer=end?stations.length-1:0,inside=end?0:stations.length-1
 let last=line(shifted(d.front,0,-Math.min(d.config.fascia,d.front.y0+.01)))
 let below=shifted(d.front,0,-thickness)
 let foot=shell.at(end,below)
 // Walk both profiles in increasing depth. A single corner tread may meet
 // several risers, or a stand tread may straddle a corner break.
 function tread(start:number,stop:number,y:number,paint:Tone,nosing=false){
 if(!whole)stop=Math.min(stop,limit)
 while(index<=final&&start<stop-1e-8){
 const r=d.rows[index],front=depth(r.front),back=depth(r.back)
 const to=Math.min(back,stop)
 const fraction=(at:number)=>(at-front)/(back-front)
 const edge=(at:number)=>level(edgeLerp(r.front,r.back,fraction(at)),y)
 const a=edge(start),b=edge(to)
 const leading=line(a),trailing=line(b)
 band(last,leading,concrete)
 band(leading,trailing,paint)
 if(nosing&&q===2){
 const lip=shifted(a,0,.005)
 trim.band(lip,shifted(lip,.055),'#f1d493',lo,hi)
 }
 // The cheek ends each unmatched riser on the seat side of the aisle.
 // At the stand, close down to the existing sloping underside.
 const under=shifted(r.back,0,-thickness)
 const side=(i:number,u:V,v:V)=>{
 const p=leading[i],s=trailing[i]
 if(i===0)shell.quad(p,s,v,u,concrete)
 else shell.quad(s,p,u,v,concrete)
 }
 const seatY=shell.at(inner,r.front).y
 side(inside,{...leading[inside],y:seatY},{...trailing[inside],y:seatY})
 // Close the end of the existing cross aisle where its leading edge projects
 // back over the preceding corner tread.
 if(r.landing&&start===front){
 const lip=shell.at(inner,shifted(r.front,-r.landing))
 const step=shell.at(inner,r.front),prior=shell.at(inner,d.rows[index-1].back)
 if(inner===lo)shell.tri(lip,step,prior,concrete)
 else shell.tri(step,lip,prior,concrete)
 }
 const bottom=shell.at(end,edgeLerp(below,under,fraction(to)))
 side(outer,foot,bottom)
 foot=bottom
 last=trailing
 if(to>=back-1e-8){index++;below=under}
 start=to
 nosing=false
 }
 }
 for(const r of rows){
 const next=rows[r.index+1],split=intermediate(r,next,q)
 if(r.landing)tread(r.front.d0-r.landing,r.front.d0,r.front.y0,concrete)
 tread(r.front.d0,split?r.mid.d0:r.back.d0,r.front.y0+.014,pale)
 if(split)tread(r.mid.d0,r.back.d0,(r.front.y0+next.front.y0)/2,pale,true)
 }
 band(last,line(close),concrete)
}
