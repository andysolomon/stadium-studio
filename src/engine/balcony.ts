import {suiteRows} from '../interiors/modules'
import {arc,atDistance,distanceAt,lerp,sample,shifted,subdivisions,type Edge,type Plan,type Sample} from './plan'
import {suiteFront,upperSuites} from './suite-section'
import {suite} from '../interiors/standards'
import type {Layout,Zone} from './layout'
import {isCorner,type Project,type Segment} from '../model/project'

/** Metres above the balcony slab. The bottom of the cap bears on the glass. */
export const balconyGuard={top:1,cap:.08}
export const balconyChair={width:.49,depth:.4,height:.5,back:.12,backOffset:.16,setback:.64}
type Span={from:number;to:number}

/** Work in the plane of the actual slab facets, including the clipped ends
 * of the bay. A nominal depth step on a survey can stretch or contract. */
export function balconyRows(plan:Plan,part:Segment,floor:Edge,span:Span,depth:number,requested:number){
 const rows:Sample[][]=[]
 if(depth<=.89||!requested)return rows
 const {from,to}=span,n=subdivisions(plan,part),nose=shifted(floor,-depth)
 const edge=(t:number,e:Edge)=>{
  const i=Math.min(n-1,Math.floor(t*n)),a=sample(plan,part,i/n,e),b=sample(plan,part,(i+1)/n,e)
  return {x:lerp(a.x,b.x,t*n-i),z:lerp(a.z,b.z,t*n-i),y:lerp(a.y,b.y,t*n-i)}
 }
 const ts=[from]
 for(let i=Math.floor(from*n)+1;i<n&&i/n<to;i++)ts.push(i/n)
 ts.push(to)
 const rear=ts.map(t=>edge(t,floor)),front=ts.map(t=>edge(t,nose))
 const a=rear[0],b=rear.at(-1)!,length=Math.hypot(b.x-a.x,b.z-a.z)
 if(length<1e-6||[...rear,...front].some(p=>Math.abs(p.y-a.y)>1e-5))return rows
 const ux=(b.x-a.x)/length,uz=(b.z-a.z)/length
 const sign=(front[0].x-a.x)*uz-(front[0].z-a.z)*ux>0?1:-1
 const vx=sign*uz,vz=-sign*ux
 const project=(p:typeof a)=>({u:(p.x-a.x)*ux+(p.z-a.z)*uz,v:(p.x-a.x)*vx+(p.z-a.z)*vz})
 const glass=rear.map(project),rail=front.map(project)
 const back=Math.max(...glass.map(p=>p.v)),limit=Math.min(...rail.map(p=>p.v))
 const seat=balconyChair,available=limit-back
 // Keep a single row on existing shallow balconies. A second needs both
 // full treads, and is only used for seats that did not fit the first.
 const maxRows=available+1e-6>=suiteRows*suite.tread?suiteRows:1
 for(let row=0;row<maxRows&&requested>0;row++){
  const v=back+seat.setback+row*suite.tread
  const near=v-seat.backOffset-seat.back/2,far=v+seat.depth/2
  if(far+.05>limit+1e-6)break
  const end=(i:number,d:number)=>lerp(glass[i].u,rail[i].u,(d-glass[i].v)/(rail[i].v-glass[i].v))
  const lo=Math.max(end(0,near),end(0,far)),hi=Math.min(end(ts.length-1,near),end(ts.length-1,far))
  const count=Math.min(requested,Math.floor((hi-lo+1e-6)/suite.seatWidth))
  if(count<=0)break
  rows.push(Array.from({length:count},(_,j)=>{
   const u=(lo+hi)/2+(j-(count-1)/2)*suite.seatWidth
   return {x:a.x+u*ux+v*vx,y:a.y,z:a.z+u*uz+v*vz,nx:-vx,nz:-vz}
  }))
  requested-=count
 }
 return rows
}

/** Fixed balcony seats in the furnished Standard and Fine models. Programme
 * guests also include standing and stool places and remain a separate unit. */
export function balconyReport(p:Project,l:Layout){
 const a=p.suites
 let fitted=0,twoRows=0
 const count=(z:Zone,floor:Edge,r:Span)=>{
  const rows=balconyRows(l.plan,z.part,floor,r,a.balcony,a.seats)
  for(const row of rows)fitted+=row.length
  if(rows.length===2)twoRows++
 }
 /** Suites with no interior plan of their own stand side by side along their floor. */
 const beside=(z:Zone,floor:Edge,n:number,lo:number,hi:number)=>{
  const path=arc(l.plan,z.part,floor),from=distanceAt(path,lo),wide=(distanceAt(path,hi)-from)/Math.max(1,n)
  for(let i=0;i<n;i++)count(z,floor,{from:atDistance(path,from+wide*i),to:atDistance(path,from+wide*(i+1))})
 }
 const stacked=!!(a.corners||a.above||a.open)
 for(const z of l.zones){
  if(stacked)for(const f of upperSuites(p,z))beside(z,f.floor,f.count,f.from,f.to)
  if(!z.suites)continue
  const floor=suiteFront(z.decks[a.location]),rooms=isCorner(z.part)?undefined:l.interiors?.rooms[z.part]
  if(rooms){for(const r of rooms)if(r.kind==='suite')count(z,floor,r)}
  else if(stacked)beside(z,floor,z.suites,z.suiteFit?.from??0,z.suiteFit?.to??1)
 }
 return {requested:l.suites*a.seats,fitted,illustrated:a.detail?fitted:0,twoRows}
}
