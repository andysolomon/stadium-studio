/**
 * The floor at the level of the field in an arena whose lowest tier stands over its back of house: a passage in from each
 * corner of the field, a corridor all the way round, and rooms on both sides of it. Everything is placed by how far it is
 * along the middle of the corridor and how far behind the front row, in metres.
 */
import {eventLevel,type EventRoom} from '../survey/crypto'
import {basePoint} from '../survey/base'
import {angleAt,atDistance} from './plan'
import type {Layout} from './layout'
import type {Project} from '../model/project'

export type Place={x:number;z:number;nx:number;nz:number}
export type CroftRoom=EventRoom&{side:'in'|'out';d0:number;d1:number;height:number;
 /** Where its doors are, along the corridor, and how wide. */
 doors:{at:number;width:number}[]}
export type CroftMouth={at:number;width:number;/** Where the seats stop covering it, behind the front row. */start:number}
export type Undercroft={length:number;corridor:readonly [number,number];height:number;rooms:CroftRoom[];mouths:CroftMouth[];
 place:(s:number,d:number)=>Place}

/** What hangs under the seats: the slab and the beams that carry it. */
const hung=1.15
export function planUndercroft(p:Project,l:Pick<Layout,'plan'|'decks'|'walks'>):Undercroft|undefined{
 const v=l.plan.venue,low=l.decks.filter(d=>d.level===0)
 if(!p.concourse.undercroft||v?.corner===undefined||!low.length)return
 const c=eventLevel.corridor,mid=(c[0]+c[1])/2,long=2*(v.a-v.corner),wide=2*(v.b-v.corner),round=(v.corner+mid)*Math.PI/2,length=2*(long+wide)+4*round
 // Each side of the corridor in turn, from the middle of the -X one, with the angle it starts at.
 const runs=[[long/2,0],[round,30],[wide,60],[round,120],[long,150],[round,210],[wide,240],[round,300],[long/2,330]]
 const spans=[30,30,60,30,60,30,60,30,30]
 const angle=(s:number)=>{
  let m=((s%length)+length)%length
  for(const [i,[run,from]] of runs.entries()){if(m<=run||i===runs.length-1)return from+spans[i]*m/run;m-=run}
  return 0
 }
 const along=(degree:number)=>{
  let s=0
  for(const [i,[run,from]] of runs.entries()){if(degree<=from+spans[i])return s+run*(degree-from)/spans[i];s+=run}
  return length
 }
 const place=(s:number,d:number):Place=>{const q=basePoint(v,angle(s)*Math.PI/180);return{x:q.x+q.nx*d,z:q.z+q.nz*d,nx:q.nx,nz:q.nz}}
 // The floor over the corridor, and the first row with room to stand under.
 const over=Math.min(...Object.values(l.walks).filter(w=>w!==undefined).map(w=>w.floor),...low.map(d=>d.back.y0))
 const height=Math.min(eventLevel.height,over-.9),inside=Math.min(3,height)
 if(height<2.6)return
 const inner=Math.max(eventLevel.inner,...low.map(d=>d.rows.find(r=>r.front.y0-hung>=inside)?.front.d0??Infinity))
 const mouths:CroftMouth[]=low.flatMap(d=>{
  if(!d.players?.width)return[]
  const row=d.rows[d.players.stop],path=d.rows[0].path
  return[{at:along(angleAt(l.plan,d.part,atDistance(path,d.players.at*path.length))*180/Math.PI),width:d.players.width,start:row.front.d0}]
 })
 const rooms:CroftRoom[]=[]
 for(const r of eventLevel.outside){
  const w=r.to-r.from,hall=r.kind==='marshalling',far=hall?eventLevel.hall:r.kind==='club'?eventLevel.outer+2:eventLevel.outer
  const wall=Math.min(...[r.from,(r.from+r.to)/2,r.to].map(s=>v.outer[Math.floor(angle(s)/360*v.outer.length)%v.outer.length]))-.8
  // A big hall has wide ways in, and a wide room two doors.
  const at=(r.from+r.to)/2,doors=hall?[{at:r.from+8,width:5},{at:r.to-8,width:5}]:w>20?[{at:r.from+6,width:2},{at:r.to-6,width:2}]:[{at:r.kind==='press'?r.from+2.4:at,width:w>10?1.9:1.3}]
  rooms.push({...r,side:'out',d0:c[1],d1:Math.min(far,wall),height:hall||r.kind==='plant'?height:Math.min(3.2,height),doors})
 }
 if(c[0]-inner>4)for(const r of eventLevel.inside){
  if(mouths.some(m=>[0,-length,length].some(o=>r.from<m.at+o+m.width*.85+.6&&r.to>m.at+o-m.width*.85-.6)))continue
  const at=(r.from+r.to)/2
  rooms.push({...r,side:'in',d0:inner,d1:c[0],height:inside,doors:r.kind==='suite'?[{at:r.from+1.2,width:1.1}]:[{at,width:r.kind==='store'?2.4:1.2}]})
 }
 return{length,corridor:c,height,rooms,mouths,place}
}
