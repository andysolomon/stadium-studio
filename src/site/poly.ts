import {randomAt} from '../model/project'

/** Plan points in metres. x runs east in the site frame, z runs south. */
export type Pt={x:number;z:number}
export const P=(x:number,z:number):Pt=>({x,z})
export const lerp=(a:Pt,b:Pt,t:number)=>P(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)
export const dist=(a:Pt,b:Pt)=>Math.hypot(b.x-a.x,b.z-a.z)
export const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)}

/** Smooth value noise in [0,1], continuous across cells. */
export function noise(seed:number,x:number,z:number){
 const i=Math.floor(x),j=Math.floor(z),fx=x-i,fz=z-j
 const u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz)
 const h=(a:number,b:number)=>randomAt(seed+Math.imul(b,668265263),a)
 const a=h(i,j),b=h(i+1,j),c=h(i,j+1),d=h(i+1,j+1)
 return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
}
export function fbm(seed:number,x:number,z:number,octaves=4){
 let sum=0,amp=.5,f=1,norm=0
 for(let o=0;o<octaves;o++){sum+=noise(seed+o*131,x*f,z*f)*amp;norm+=amp;amp*=.5;f*=2.03}
 return sum/norm
}
export function area(pts:Pt[]){
 let a=0
 for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];a+=p.x*q.z-q.x*p.z}
 return a/2
}
export function centroid(pts:Pt[]){
 let x=0,z=0,a=0
 for(let i=0;i<pts.length;i++){
 const p=pts[i],q=pts[(i+1)%pts.length],c=p.x*q.z-q.x*p.z
 x+=(p.x+q.x)*c;z+=(p.z+q.z)*c;a+=c
 }
 if(Math.abs(a)<1e-9){const n=pts.length||1;return P(pts.reduce((s,p)=>s+p.x,0)/n,pts.reduce((s,p)=>s+p.z,0)/n)}
 return P(x/(3*a),z/(3*a))
}
export const flat=(pts:Pt[])=>pts.flatMap(p=>[p.x,p.z])
export function inside(pts:Pt[],x:number,z:number){
 let c=false
 for(let i=0,j=pts.length-1;i<pts.length;j=i++){
 const a=pts[i],b=pts[j]
 if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)c=!c
 }
 return c
}
/** Drop repeated and collinear points, which make offsets unstable. */
export function clean(pts:Pt[],tol=.05){
 const dedup:Pt[]=[]
 for(const p of pts)if(!dedup.length||dist(dedup[dedup.length-1],p)>tol)dedup.push(p)
 if(dedup.length>1&&dist(dedup[0],dedup[dedup.length-1])<=tol)dedup.pop()
 if(dedup.length<=3)return dedup
 const out:Pt[]=[]
 const n=dedup.length
 for(let i=0;i<n;i++){
  const prev=dedup[(i-1+n)%n],curr=dedup[i],next=dedup[(i+1)%n]
  const ux=curr.x-prev.x,uz=curr.z-prev.z,vx=next.x-curr.x,vz=next.z-curr.z
  const lu=Math.hypot(ux,uz),lv=Math.hypot(vx,vz)
  if(lu>1e-6&&lv>1e-6&&Math.abs(ux*vz-uz*vx)/(lu*lv)<1e-3&&ux*vx+uz*vz>0)continue
  out.push(curr)
 }
 return out.length>=3?out:dedup
}
/**
 * Move each edge of a counter-clockwise polygon inward by its own distance.
 * Returns undefined when the polygon would turn inside out.
 */
export function inset(pts:Pt[],d:number|number[]):Pt[]|undefined{
 const n=pts.length
 if(n<3||area(pts)<=1)return
 const at=(i:number)=>typeof d==='number'?d:d[(i+n)%n]
 const lines=pts.map((a,i)=>{
  const b=pts[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1
  const nx=-dz/len,nz=dx/len,k=at(i)
  return{x:a.x+nx*k,z:a.z+nz*k,dx:dx/len,dz:dz/len,nx,nz,k}
 })
 const out:Pt[]=[]
 for(let i=0;i<n;i++){
  const a=lines[(i-1+n)%n],b=lines[i],v=pts[i]
  const cross=a.dx*b.dz-a.dz*b.dx
  if(Math.abs(cross)<.04){
   const k=(a.k+b.k)/2
   out.push(P(v.x+(a.nx+b.nx)/2*k,v.z+(a.nz+b.nz)/2*k))
   continue
  }
  const t=((b.x-a.x)*b.dz-(b.z-a.z)*b.dx)/cross
  let p=P(a.x+a.dx*t,a.z+a.dz*t)
  const lim=Math.max(a.k,b.k,1)*3.2
  const dd=dist(v,p)
  if(dd>lim)p=lerp(v,p,lim/dd)
  out.push(p)
 }
 // Every edge must keep its direction, and the polygon its winding.
 for(let i=0;i<n;i++){
  const a=pts[i],b=pts[(i+1)%n],p=out[i],q=out[(i+1)%n]
  if((b.x-a.x)*(q.x-p.x)+(b.z-a.z)*(q.z-p.z)<=0)return
 }
 if(area(out)<=1)return
 return out
}
/** Keep the side of a polygon where (p-o)·n >= 0. */
export function clip(pts:Pt[],o:Pt,nx:number,nz:number){
 const out:Pt[]=[]
 const push=(p:Pt)=>{if(!out.length||dist(out[out.length-1],p)>1e-5)out.push(p)}
 const side=(p:Pt)=>(p.x-o.x)*nx+(p.z-o.z)*nz
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],sa=side(a),sb=side(b)
  if(sa>=0)push(a)
  if((sa>=0)!==(sb>=0)){
   const denom=sa-sb
   if(Math.abs(denom)>1e-9)push(lerp(a,b,sa/denom))
  }
 }
 if(out.length>1&&dist(out[0],out[out.length-1])<=1e-5)out.pop()
 return out
}
export type Box={c:Pt;ux:number;uz:number;len:number;wid:number}
/** Smallest oriented rectangle around a polygon, with u along its long side. */
export function bounds(pts:Pt[]):Box{
 let best:Box|undefined,bestArea=Infinity
 for(let i=0;i<pts.length;i++){
 const a=pts[i],b=pts[(i+1)%pts.length],len=dist(a,b)
 if(len<.5)continue
 const ux=(b.x-a.x)/len,uz=(b.z-a.z)/len
 let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity
 for(const p of pts){
 const u=p.x*ux+p.z*uz,v=-p.x*uz+p.z*ux
 u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)
 }
 const ar=(u1-u0)*(v1-v0)
 if(ar<bestArea){
 bestArea=ar
 const cu=(u0+u1)/2,cv=(v0+v1)/2,c=P(cu*ux-cv*uz,cu*uz+cv*ux)
 best=u1-u0>=v1-v0?{c,ux,uz,len:u1-u0,wid:v1-v0}:{c,ux:-uz,uz:ux,len:v1-v0,wid:u1-u0}
 }
 }
 return best??{c:centroid(pts),ux:1,uz:0,len:1,wid:1}
}
/** Corner points of an oriented rectangle, counter-clockwise. */
export function rect(c:Pt,ux:number,uz:number,len:number,wid:number):Pt[]{
 const hx=ux*len/2,hz=uz*len/2,wx=-uz*wid/2,wz=ux*wid/2
 return [P(c.x-hx-wx,c.z-hz-wz),P(c.x+hx-wx,c.z+hz-wz),P(c.x+hx+wx,c.z+hz+wz),P(c.x-hx+wx,c.z-hz+wz)]
}
/** Split a convex polygon in two across its long side, near the middle. */
export function halve(pts:Pt[],t=.5):[Pt[],Pt[]]{
 const b=bounds(pts),o=P(b.c.x+b.ux*b.len*(t-.5),b.c.z+b.uz*b.len*(t-.5))
 return [clip(pts,o,-b.ux,-b.uz),clip(pts,o,b.ux,b.uz)]
}
export function length(pts:Pt[],closed=false){
 let s=0
 for(let i=1;i<pts.length;i++)s+=dist(pts[i-1],pts[i])
 return closed&&pts.length>1?s+dist(pts[pts.length-1],pts[0]):s
}
/** Walk a polyline and report evenly spaced stations with their heading. */
export function stations(pts:Pt[],step:number,start=step/2,end=0){
 const out:{p:Pt;dx:number;dz:number}[]=[]
 const total=length(pts)
 let s=0,next=start
 for(let i=1;i<pts.length;i++){
 const a=pts[i-1],b=pts[i],len=dist(a,b)
 if(len<1e-6)continue
 while(next<=s+len&&next<=total-end){
 const t=(next-s)/len
 out.push({p:lerp(a,b,t),dx:(b.x-a.x)/len,dz:(b.z-a.z)/len})
 next+=step
 }
 s+=len
 }
 return out
}
/** The part of a polyline between two distances along it. */
export function trim(pts:Pt[],from:number,to:number){
 const out:Pt[]=[]
 let s=0
 for(let i=1;i<pts.length;i++){
 const a=pts[i-1],b=pts[i],len=dist(a,b)
 if(s+len>=from&&s<=to){
 if(!out.length)out.push(lerp(a,b,Math.max(0,(from-s)/(len||1))))
 out.push(s+len<=to?b:lerp(a,b,(to-s)/(len||1)))
 }
 s+=len
 }
 return out
}
