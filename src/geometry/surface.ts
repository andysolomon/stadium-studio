import {BufferAttribute,BufferGeometry,Color,Vector2,ShapeUtils} from 'three'
import {sample,subdivisions,shifted,type Edge,type Plan,type Sample} from '../engine/plan'
import type {Segment} from '../model/project'

export type V={x:number;y:number;z:number}
export const V=(x=0,y=0,z=0):V=>({x,y,z})
export const add=(a:V,b:V)=>V(a.x+b.x,a.y+b.y,a.z+b.z)
export const diff=(a:V,b:V)=>V(a.x-b.x,a.y-b.y,a.z-b.z)
export const move=(a:V,x=0,y=0,z=0)=>V(a.x+x,a.y+y,a.z+z)
export const up=(a:V,y:number)=>move(a,0,y)
export const mul=(a:V,k:number)=>V(a.x*k,a.y*k,a.z*k)
export const length=(a:V)=>Math.hypot(a.x,a.y,a.z)
const unit=(a:V)=>mul(a,1/(length(a)||1))
export const cross=(a:V,b:V)=>V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
export const mix=(a:V,b:V,f:number)=>add(a,mul(diff(b,a),f))
export const radial=(a:Sample,along:number,out=0,y=0)=>move(a,-a.nz*along+a.nx*out,y,a.nx*along+a.nz*out)
export const tangent=(a:Sample)=>V(-a.nz,0,a.nx)
export const outward=(a:Sample)=>V(a.nx,0,a.nz)
export type Tone=Color|string|number
const cache=new Map<string|number,Color>()
export function rgb(color:Tone){
 if(typeof color==='object')return color
 let c=cache.get(color)
 if(!c){c=new Color(color);if(cache.size>=512)cache.clear();cache.set(color,c)}
 return c
}
export const shade=(color:Tone,brightness:number)=>rgb(color).clone().multiplyScalar(brightness)
export const blend=(color:Tone,other:Tone,t:number)=>rgb(color).clone().lerp(rgb(other),t)

/** Indexed, flat-shaded geometry. UVs fit each panel, or can be given in metres. */
export class Surface{
 private capacity=128
 private vertices=new Float32Array(this.capacity*3)
 private normals=new Float32Array(this.capacity*3)
 private colors=new Float32Array(this.capacity*3)
 private uv=new Float32Array(this.capacity*2)
 private indices=new Uint32Array(this.capacity*2)
 private index=0
 size=0
 private space(){
 if(this.size+4<=this.capacity)return
 this.capacity*=2
 const grow=(a:Float32Array)=>{const next=new Float32Array(a.length*2);next.set(a);return next}
 this.vertices=grow(this.vertices);this.normals=grow(this.normals);this.colors=grow(this.colors);this.uv=grow(this.uv)
 const indices=new Uint32Array(this.capacity*2);indices.set(this.indices);this.indices=indices
 }
 private vertex(p:V,n:V,c:Color,u:number,v:number){
 const i=this.size++,j=i*3
 this.vertices[j]=p.x;this.vertices[j+1]=p.y;this.vertices[j+2]=p.z
 this.normals[j]=n.x;this.normals[j+1]=n.y;this.normals[j+2]=n.z
 this.colors[j]=c.r;this.colors[j+1]=c.g;this.colors[j+2]=c.b
 this.uv[i*2]=u;this.uv[i*2+1]=v
 }
 tri(a:V,b:V,c:V,color:Tone){
 const n=cross(diff(b,a),diff(c,a)),r=length(n)
 if(r<1e-9)return
 this.space()
 const normal=mul(n,1/r),paint=rgb(color),i=this.size
 this.vertex(a,normal,paint,0,0);this.vertex(b,normal,paint,1,0);this.vertex(c,normal,paint,.5,1)
 this.indices[this.index++]=i;this.indices[this.index++]=i+1;this.indices[this.index++]=i+2
 }
 quad(a:V,b:V,c:V,d:V,color:Tone,u0=0,v0=0,u1=1,v1=1){
 const n=cross(diff(c,a),diff(d,b)),r=length(n)
 if(r<1e-9)return
 this.space()
 const normal=mul(n,1/r),paint=rgb(color),i=this.size
 this.vertex(a,normal,paint,u0,v0);this.vertex(b,normal,paint,u1,v0);this.vertex(c,normal,paint,u1,v1);this.vertex(d,normal,paint,u0,v1)
 this.indices[this.index++]=i;this.indices[this.index++]=i+1;this.indices[this.index++]=i+2
 this.indices[this.index++]=i;this.indices[this.index++]=i+2;this.indices[this.index++]=i+3
 }
 /** Oriented cuboid with right-handed local axes. x, y, z are full extents. */
 prism(center:V,x:V,y:V,z:V,color:Tone){
 const a=diff(center,mul(add(add(x,y),z),.5)),b=add(a,x),c=add(b,z),d=add(a,z)
 const e=add(a,y),f=add(b,y),g=add(c,y),h=add(d,y)
 this.quad(a,b,c,d,color);this.quad(e,h,g,f,color)
 this.quad(a,e,f,b,color);this.quad(b,f,g,c,color)
 this.quad(c,g,h,d,color);this.quad(d,h,e,a,color)
 }
 box(center:V,w:number,h:number,d:number,color:Tone,yaw=0){
 const sn=Math.sin(yaw),cs=Math.cos(yaw)
 this.prism(center,V(cs*w,0,-sn*w),V(0,h,0),V(sn*d,0,cs*d),color)
 }
 bay(center:Sample,width:number,height:number,depth:number,color:Tone,along=0,out=0,y=0,angle=0){
 this.box(radial(center,along,out,y),width,height,depth,color,Math.atan2(-center.nx,-center.nz)+angle)
 }
 beam(a:V,b:V,width:number,height:number,color:Tone){
 const axis=diff(b,a)
 if(length(axis)<1e-6)return
 const x=unit(cross(Math.abs(axis.y)>.9999*length(axis)?V(0,0,1):V(0,1,0),axis))
 const y=unit(cross(axis,x))
 this.prism(mix(a,b,.5),mul(x,width),mul(y,height),axis,color)
 }
 rod(a:V,b:V,r:number,color:Tone,facets=6,r2=r){
 const axis=diff(b,a),x=unit(cross(Math.abs(axis.y)>.9999*length(axis)?V(0,0,1):V(0,1,0),axis)),y=unit(cross(axis,x))
 let p=add(a,mul(x,r)),q=add(b,mul(x,r2))
 for(let i=1;i<=facets;i++){
 const t=i*Math.PI*2/facets,dir=add(mul(x,Math.cos(t)),mul(y,Math.sin(t)))
 const pp=add(a,mul(dir,r)),qq=add(b,mul(dir,r2))
 this.quad(p,pp,qq,q,color);this.tri(pp,p,a,color);this.tri(q,qq,b,color)
 p=pp;q=qq
 }
 }
 /** Triangulate plan outlines, including concavities and interior water islands. */
 polygon(rings:number[][],y:number,color:Tone,base?:number,wall:Tone=color){
 const paths=rings.map(points=>{
 const path:Vector2[]=[]
 for(let i=0;i+1<points.length;i+=2)path.push(new Vector2(points[i],points[i+1]))
 return path
 }).filter(r=>r.length>=3)
 if(!paths.length)return
 const tris=ShapeUtils.triangulateShape(paths[0],paths.slice(1)),v=paths.flat().map(a=>V(a.x,y,a.y))
 for(const [a,b,c] of tris)this.tri(v[c],v[b],v[a],color)
 if(base!==undefined)for(const [j,path] of paths.entries()){
 const clockwise=ShapeUtils.isClockWise(path)
 if(clockwise===(j===0))path.reverse()
 for(const [i,p] of path.entries()){
 const q=path[(i+1)%path.length]
 this.quad(V(p.x,base,p.y),V(p.x,y,p.y),V(q.x,y,q.y),V(q.x,base,q.y),wall)
 }
 }
 }
 finish(){
 const g=new BufferGeometry()
 const n=this.size
 g.setAttribute('position',new BufferAttribute(this.vertices.slice(0,n*3),3))
 g.setAttribute('normal',new BufferAttribute(this.normals.slice(0,n*3),3))
 g.setAttribute('color',new BufferAttribute(this.colors.slice(0,n*3),3))
 g.setAttribute('uv',new BufferAttribute(this.uv.slice(0,n*2),2))
 g.setIndex(new BufferAttribute(n<65536?new Uint16Array(this.indices.subarray(0,this.index)):this.indices.slice(0,this.index),1))
 g.computeBoundingBox();g.computeBoundingSphere()
 return g
 }
}

export class Sweep extends Surface{
 /** `held` keeps the shape below a measured or drawn wall. Roofs are free of it. */
 constructor(public plan:Plan,public part:Segment,private held=true){super()}
 at(t:number,e:Edge){return sample(this.plan,this.part,t,e,this.held)}
 /** Keep common curve knots and split square corners exactly at the joint. */
 band(a:Edge,b:Edge,color:Tone,from=0,to=1){
 if(to-from<1e-8)return
 const n=subdivisions(this.plan,this.part)
 let t=from,p=this.at(t,a),q=this.at(t,b)
 for(let i=Math.floor(from*n+.000001)+1;t<to-1e-9;i++){
 const next=Math.min(to,i/n),r=this.at(next,a),s=this.at(next,b)
 this.quad(p,r,s,q,color,(t-from)/(to-from),0,(next-from)/(to-from),1)
 t=next;p=r;q=s
 }
 }
 slab(a:Edge,b:Edge,thickness:number,color:Tone,from=0,to=1,shadeBottom=.68){
 const c=shifted(b,0,-thickness),d=shifted(a,0,-thickness)
 this.band(a,b,color,from,to);this.band(b,c,color,from,to);this.band(c,d,shade(color,shadeBottom),from,to);this.band(d,a,color,from,to)
 this.quad(this.at(from,a),this.at(from,b),this.at(from,c),this.at(from,d),color)
 this.quad(this.at(to,d),this.at(to,c),this.at(to,b),this.at(to,a),color)
 }
 /**
  * A sheet between two lines, each a true distance out from its edge and a height above it. `band` stretches with a
  * measured wall; this does not, so it stays in step with rooms set out in metres.
  */
 ribbon(a:Edge,outA:number,yA:number,b:Edge,outB:number,yB:number,color:Tone,from=0,to=1){
 if(to-from<1e-8)return
 const n=subdivisions(this.plan,this.part),at=(t:number,e:Edge,out:number,y:number)=>radial(this.at(t,e),0,out,y)
 let t=from,p=at(t,a,outA,yA),q=at(t,b,outB,yB)
 for(let i=Math.floor(from*n+.000001)+1;t<to-1e-9;i++){
 const next=Math.min(to,i/n),r=at(next,a,outA,yA),s=at(next,b,outB,yB)
 this.quad(p,r,s,q,color,(t-from)/(to-from),0,(next-from)/(to-from),1)
 t=next;p=r;q=s
 }
 }
 trim(edge:Edge,w:number,h:number,color:Tone,from=0,to=1){
 const a=shifted(edge,-w/2,h/2),b=shifted(edge,w/2,h/2)
 this.slab(a,b,h,color,from,to)
 }
}

