import {clamp,corners,isCorner,segments,sides,type BowlFloor,type Project,type Segment} from '../model/project'
import {around,survey,type Venue} from '../survey/rings'
import {basePoint} from '../survey/base'
import {drawn} from './form'

export type Point = {x:number;z:number;nx:number;nz:number}
export type Sample = Point & {y:number}
export type Edge = {d0:number;d1:number;y0:number;y1:number}
export type Arc = {length:number;table?:Float64Array}
export type Plan=ReturnType<typeof makePlan>
/** Nominal depth of the last row and of the facade behind it on each stand, in side order. */
export type SurveyFit={rows:number[];wall:number[]}
export function floorForSport(sport:Project['sport']):BowlFloor{
 const oval=sport.kind==='Athletics'
 return {length:(oval?192:sport.length)+sport.runoff*2,width:(oval?84:sport.width)+sport.runoff*2,runoff:sport.runoff,oval}
}
export function bowlFloor(p:Project):BowlFloor{
 return p.layout.floor??floorForSport(p.sport)
}
/** Outlines this stadium stands on, when they were measured or drawn rather than worked out from a shape. */
export function venueOf(p:Project):Venue|undefined{
 const {shape,survey:id,form}=p.layout
 if(shape==='Surveyed')return id&&survey(id)
 if(shape==='Freeform')return form&&drawn(form,bowlFloor(p),p.roof.kind==='Freeform'?p.roof.thickness:undefined,corners.map(k=>!p.corners[k].enabled||p.corners[k].type==='Open'))
}
export function makePlan(p:Project){
 // Local plan coordinates (u, v) = (-Z, X). North is the far touchline.
 const kind=p.layout.shape, floor=bowlFloor(p), oval=floor.oval
 let a=floor.length/2
 let b=floor.width/2
 const measured=venueOf(p)
 const ellipse=kind==='Ellipse'||kind==='Surveyed'||kind==='Freeform'
 const straight=kind==='Four stands'||kind==='U-shaped'
 let radius=straight?0:Math.min(p.layout.radius,Math.min(a,b)*.84,floor.runoff*1.84)
 if(oval||kind==='Oval'){
 // Enclose the boundary as well as the pitch corners inside the semicircles.
 if(!oval){const k=.91*b; a+=k*.68;radius=k}
 else radius=Math.min(a-20,b*.96)
 }
 if(kind==='Octagonal')radius=Math.min(radius,floor.runoff*1.6)
 if(measured){a=measured.a;b=measured.b}
 else if(ellipse){
 a*=oval?1.12:Math.SQRT2;b*=oval?1.16:Math.SQRT2
 }
 /** Angles where corner j starts and ends. */
 const joint=(j:number)=>{const at=measured?.joints?.[corners[j]];return at?at.map(d=>d*Math.PI/180):[j*Math.PI/2+Math.PI/6,j*Math.PI/2+Math.PI/3]}
 const parts=segments.map((key,i)=>{
 const j=Math.floor(i/2),corner=isCorner(key),left=sides[j],right=sides[(j+1)%4]
 const stand=p.stands[left],next=p.stands[right]
 const wide=j%2===0, width=wide?a:b,depth=wide?b:a
 const type=p.corners[corners[j]].type
 const enabled=stand.enabled&&(!corner|| (next.enabled&&type!=='Open'&&p.corners[corners[j]].enabled))
 const half=width-radius
 const trimScale=Math.min(1,Math.max(.2,2*half-1)/Math.max(1,stand.start+stand.end))
 const start=-half+stand.start*trimScale, end=half-stand.end*trimScale
 return {key,j,corner,type,enabled,left,right,start,end,width,depth,
 from:corner?joint(j)[0]:i?joint(j-1)[1]:joint(3)[1]-Math.PI*2,to:joint(j)[corner?1:0],
 // Keep an edited stand's endpoints joined to its adjacent corner.
 trimA:stand.end*trimScale,trimB:next.start*Math.min(1,Math.max(.2,2*(depth-radius)-1)/Math.max(1,next.start+next.end))}
 })
 return {a,b,radius,ellipse,parts,venue:measured,survey:undefined as SurveyFit|undefined}
}
export const flat=(d:number,y:number):Edge=>({d0:d,d1:d,y0:y,y1:y})
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export const edgeLerp=(a:Edge,b:Edge,t:number):Edge=>({d0:lerp(a.d0,b.d0,t),d1:lerp(a.d1,b.d1,t),y0:lerp(a.y0,b.y0,t),y1:lerp(a.y1,b.y1,t)})
export const shifted=(a:Edge,d=0,y=0):Edge=>({d0:a.d0+d,d1:a.d1+d,y0:a.y0+y,y1:a.y1+y})
export const level=(a:Edge,y:number):Edge=>({...a,y0:y,y1:y})
export function point(plan:Plan,part:Segment,t:number,d:number):Point{
 const h=plan.parts[segments.indexOf(part)]
 if(plan.ellipse){
 const theta=lerp(h.from,h.to,t)
 if(plan.venue?.corner!==undefined){
 const q=basePoint(plan.venue,theta)
 if(plan.survey)d=surveyed(plan.venue,plan.survey,h,t,theta,d)
 return {x:q.x+q.nx*d,z:q.z+q.nz*d,nx:q.nx,nz:q.nz}
 }
 const s=Math.sin(theta), c=Math.cos(theta),nx0=-c/plan.b,nz0=-s/plan.a
 const inv=1/Math.hypot(nx0,nz0),nx=nx0*inv,nz=nz0*inv
 if(plan.venue&&plan.survey)d=surveyed(plan.venue,plan.survey,h,t,theta,d)
 return {x:-c*plan.b+nx*d,z:-s*plan.a+nz*d,nx,nz}
 }
 const R=plan.radius
 let u:number,v:number,nu=0,nv=-1
 if(!h.corner){u=lerp(h.start,h.end,t);v=-h.depth-d}
 else{
 const r=Math.max(.01,R+d),u0=h.width-R,v0=R-h.depth,ta=h.trimA,tb=h.trimB
 if(h.type==='Square'||R===0){
 u=t<.5?u0-ta+(r+ta)*t*2:u0+r;v=t<.5?v0-r:v0-r+(r+tb)*(t-.5)*2
 if(t>=.5){nu=1;nv=0}
 }else if(h.type==='Diagonal'){
 u=u0-ta+(r+ta)*t;v=v0-r+(r+tb)*t
 nu=(r+tb)/Math.hypot(r+ta,r+tb);nv=-(r+ta)/Math.hypot(r+ta,r+tb)
 }else{
 const f=t*Math.PI/2;nu=Math.sin(f);nv=-Math.cos(f)
 u=u0+r*nu-ta*(1-t);v=v0+r*nv+tb*t
 }
 }
 switch(h.j){
 case 0:return{x:v,z:-u,nx:nv,nz:-nu}
 case 1:return{x:u,z:v,nx:nu,nz:nv}
 case 2:return{x:-v,z:u,nx:-nv,nz:nu}
 default:return{x:-u,z:-v,nx:-nu,nz:-nv}
 }
}
const across=(values:number[],h:Plan['parts'][number],t:number)=>h.corner?lerp(values[h.j],values[(h.j+1)%4],t):values[h.j]
/** Rows keep their true depth behind the measured front row. Whatever stands behind them stretches to the measured wall. */
function surveyed(s:Venue,fit:SurveyFit,h:Plan['parts'][number],t:number,theta:number,d:number){
 const front=around(s.front,theta),outer=around(s.outer,theta)
 const rows=across(fit.rows,h,t),wall=across(fit.wall,h,t),inside=outer-.7
 if(d<=rows)return Math.min(front+d,inside)
 if(d>=wall)return outer+d-wall
 return lerp(Math.min(front+rows,inside),outer,(d-rows)/(wall-rows))
}
export const angleAt=(plan:Plan,part:Segment,t:number)=>{const h=plan.parts[segments.indexOf(part)];return lerp(h.from,h.to,t)}
/** Depth available for rows at this point, where the top of the stand has been measured. */
export function rowLimit(plan:Plan,part:Segment,t:number){
 const s=plan.venue
 if(!s?.rim)return Infinity
 const theta=angleAt(plan,part,t)
 return around(s.rim,theta)-around(s.front,theta)
}
export const wallTop=(plan:Plan,part:Segment,t:number)=>plan.venue?around(plan.venue.wall,angleAt(plan,part,t)):Infinity
export const gradeOf=(plan:Plan)=>plan.venue?.grade??0
export function sample(plan:Plan,part:Segment,t:number,e:Edge,held=true):Sample {
 const d=lerp(e.d0,e.d1,t),y=lerp(e.y0,e.y1,t)
 // Nothing behind a stand may rise past the measured rim beside it. Roofs are the exception.
 return {...point(plan,part,t,d),y:held&&plan.survey&&d>rowLimit(plan,part,t)+1?Math.min(y,wallTop(plan,part,t)):y}
}
export function arc(plan:Plan,part:Segment,e:Edge):Arc{
 const info=plan.parts[segments.indexOf(part)]
 if(!plan.ellipse&&!info.corner)return{length:Math.hypot(info.end-info.start,e.d1-e.d0)}
 if(!plan.ellipse&&e.d0===e.d1&&!info.trimA&&!info.trimB){
 const r=plan.radius+e.d0
 return{length:Math.max(.01,r*(info.type==='Square'||!plan.radius?2:info.type==='Diagonal'?Math.SQRT2:Math.PI/2))}
 }
 const steps=64,table=new Float64Array(steps+1)
 let prev=sample(plan,part,0,e)
 for(let i=1;i<=steps;i++){
 const next=sample(plan,part,i/steps,e)
 table[i]=table[i-1]+Math.hypot(next.x-prev.x,next.z-prev.z);prev=next
 }
 return{length:Math.max(.01,table[steps]),table}
}
export function atDistance(a:Arc,s:number){
 const x=clamp(s,0,a.length)
 if(!a.table)return x/a.length
 let l=0,h=a.table.length-1
 while(l+1<h){const m=(l+h)>>1;if(a.table[m]<x)l=m;else h=m}
 return (l+(x-a.table[l])/Math.max(1e-8,a.table[h]-a.table[l]))/(a.table.length-1)
}
/** Distance along an arc at fraction t. Inverse of atDistance. */
export function distanceAt(a:Arc,t:number){
 if(!a.table)return clamp(t,0,1)*a.length
 const n=a.table.length-1,x=clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(x))
 return lerp(a.table[i],a.table[i+1],x-i)
}
export function subdivisions(plan:Plan,key:Segment){
 const info=plan.parts[segments.indexOf(key)]
 return plan.ellipse?32:!info.corner?1:info.type==='Square'?2:info.type==='Diagonal'?1:24
}

