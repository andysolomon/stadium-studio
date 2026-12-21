import type {Deck} from './layout'
import type {Segment} from '../model/project'
import {atDistance,distanceAt,lerp,sample,shifted,subdivisions,type Arc,type Plan,type Edge,type Sample} from './plan'
import type {Band,Bay,Walkway} from './circulation'

/** Use the ellipse arc table, the other plans’ mesh facets and the survey interpolation breaks. */
export function walkStations(plan:Plan,part:Segment,path:Arc){
 const n=plan.ellipse&&path.table?path.table.length-1:subdivisions(plan,part)
 const points=Array.from({length:n+1},(_,i)=>i/n)
 if(plan.venue){
 const h=plan.parts.find(h=>h.key===part)!,a=h.from*180/Math.PI,b=h.to*180/Math.PI
 for(let i=Math.floor(a)+1;i<b;i++)points.push((i-a)/(b-a))
 }
 return distinctStations(points)
}
export function distinctStations(points:number[]){
 return points.sort((a,b)=>a-b).filter((x,i)=>!i||x-points[i-1]>1e-8)
}

export function clearWidth(plan:Plan,part:Segment,stations:number[],a:Edge,b:Edge){
 let width=Infinity
 for(const t of stations){
 const p=sample(plan,part,t,a,false),q=sample(plan,part,t,b,false)
 // A diagonal or trimmed return can also have separation along the frontage.
 const dot=(nx:number,nz:number)=>(q.x-p.x)*nx+(q.z-p.z)*nz
 width=Math.min(width,dot(p.nx,p.nz),dot(q.nx,q.nz))
 }
 return Math.max(0,width)
}

/** Station at the given number of metres along the shared setting-out line. */
export function walkStation(w:Walkway,t:number,metres:number){
 return atDistance(w.path,distanceAt(w.path,t)+metres)
}
export function frontage(w:Walkway,a:number,b:number){
 return distanceAt(w.path,b)-distanceAt(w.path,a)
}
/** Open the space the room layout leaves to either side of a portal.
 * Of the 1.5 m each side, keep 20 cm for the wall against the room. */
export function galleryEntry(w:Walkway,a:number,b:number):[number,number]{
 return [walkStation(w,a,-1.3),walkStation(w,b,1.3)]
}

/** True metre offsets at the solved floor. A clamped survey depth is not a metre
 * offset and the top of the rim must not tilt or collapse an occupied floor. */
export function walkFace(plan:Plan,part:Segment,w:Walkway,band:Band,t:number,into=0):Sample{
 const outer=band==='outer',p=sample(plan,part,t,w[band],false)
 const offset=outer?into-w.bands.outer:w.apron-into
 return {x:p.x+p.nx*offset,y:w.floor,z:p.z+p.nz*offset,nx:p.nx,nz:p.nz}
}

export const walkSlab=.28
export const walkClearance=2.3
export function walkHeight(w:Walkway,ratio:number){
 return w.open?w.soffit.outer:lerp(w.soffit.inner,w.soffit.outer,ratio)
}
export function walkSection(plan:Plan,part:Segment,w:Walkway,t:number){
 const inner=walkFace(plan,part,w,'inner',t),outer=walkFace(plan,part,w,'outer',t)
 const dx=outer.x-inner.x,dz=outer.z-inner.z
 const width=Math.min(dx*inner.nx+dz*inner.nz,dx*outer.nx+dz*outer.nz)
 return {inner,outer,width}
}

export type Well={from:number;to:number;bay:Bay}

/** The seating-side face. Rooms and the teams' route stay on the main aisle. */
export function seatingFace(plan:Plan,part:Segment,w:Walkway,t:number):Sample{
 return w.gallery?sample(plan,part,t,w.gallery.edge,false):walkFace(plan,part,w,'inner',t)
}

/** Distance inwards from the walkway edge to the first point under the
 * actual soffit with the requested headroom. A landing is part of the run
 * between consecutive backs. Both ends of each corner can have different rises. */
export function rakeLimit(plan:Plan,d:Deck,inner:Edge,stations:number[],head:number){
 const level=inner.y0+d.config.thickness+head+.05
 let limit=Infinity
 for(const t of stations){
 const rows=d.rows
 let lo=0,hi=rows.length
 while(lo<hi){
 const mid=(lo+hi)>>1,b=rows[mid].back
 if(lerp(b.y0,b.y1,t)<level)lo=mid+1
 else hi=mid
 }
 const b=rows[lo]?.back
 if(!b){
 const origin=sample(plan,d.part,t,inner,false),end=sample(plan,d.part,t,shifted(d.back,d.config.rear),false)
 limit=Math.min(limit,(origin.x-end.x)*origin.nx+(origin.z-end.z)*origin.nz)
 continue
 }
 const a=rows[lo-1]?.back??rows[0].front
 const y=lerp(a.y0,a.y1,t),rise=lerp(b.y0,b.y1,t)-y
 const f=rise>0?Math.max(0,(level-y)/rise):0
 const origin=sample(plan,d.part,t,inner,false),start=sample(plan,d.part,t,a,false),end=sample(plan,d.part,t,b,false)
 limit=Math.min(limit,(origin.x-lerp(start.x,end.x,f))*origin.nx+(origin.z-lerp(start.z,end.z,f))*origin.nz)
 }
 return limit
}
