import {Box3,BufferAttribute,BufferGeometry,Color,Sphere,Vector2,ShapeUtils} from 'three'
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
/** How far off the small faces of a room stop being drawn, in metres. A pixel of a screen 900 high is then about 9 cm across. */
export const farOff=90
export type Tone=Color|string|number
type SlabTone=Tone|{edge:Tone;top?:Tone;bottom?:Tone}
const cache=new Map<string|number,Color>()
export function rgb(color:Tone){
 if(typeof color==='object')return color
 let c=cache.get(color)
 if(!c){c=new Color(color);if(cache.size>=512)cache.clear();cache.set(color,c)}
 return c
}
export const shade=(color:Tone,brightness:number)=>rgb(color).clone().multiplyScalar(brightness)
export const blend=(color:Tone,other:Tone,t:number)=>rgb(color).clone().lerp(rgb(other),t)

/** Vertical opaque spans, in metres. For each nearby lamp, store the plane
 * in lamp-relative coordinates and a unit interval along the partition. */
type Partition={a:V;b:V;height:number}
type Blocker={nx:number;nz:number;ux:number;uz:number;start:number;low:number;high:number}
function obstructed(walls:Blocker[],dx:number,dy:number,dz:number){
 for(const w of walls){
  // Along the ray, 1 / distance is the fraction from the source to the wall.
  const distance=w.nx*dx+w.nz*dz
  if(distance<=1+1e-6)continue
  const y=dy/distance
  if(y<w.low||y>w.high)continue
  const u=w.start+(w.ux*dx+w.uz*dz)/distance
  if(u>=-1e-6&&u<=1+1e-6)return true
 }
 return false
}

/** The lamps of a room, kept by where they stand so each point need only ask those near it. */
export class Lights{
 private partitions:Partition[]=[]
 private blockers:Blocker[][]=[]
 private dirty=false
 private cells=new Map<number,number[]>()
 private data:number[]=[]
 /** `ambient` is the light there is everywhere, before any lamp. */
 constructor(private ambient:Tone='#6f6f70',private most=1.12){}
 private static cell=5
 private key(x:number,z:number){return(Math.floor(x/Lights.cell)+2048)*4096+Math.floor(z/Lights.cell)+2048}
 add(p:V,reach:number,power:number,tone:Tone='#fff2dc'){
 this.dirty=true
 const i=this.data.length,c=rgb(tone),s=Lights.cell
 this.data.push(p.x,p.y,p.z,reach*reach,c.r*power,c.g*power,c.b*power)
 for(let x=Math.floor((p.x-reach)/s);x<=Math.floor((p.x+reach)/s);x++)for(let z=Math.floor((p.z-reach)/s);z<=Math.floor((p.z+reach)/s);z++){
 const k=this.key(x*s+.01,z*s+.01),list=this.cells.get(k)
 if(list)list.push(i);else this.cells.set(k,[i])
 }
 }
 /** Endpoints lie on the bottom of the wall. Openings are left out. */
 partition(a:V,b:V,height:number){
  if(height<=0)return
  this.partitions.push({a,b,height})
  this.dirty=true
 }
 // Build once after all rooms are drawn. Reuse the lamp grid, including
 // sources outside a room, so the order of adjoining bays is immaterial.
 private prepare(){
  this.dirty=false
  const d=this.data,s=Lights.cell,seen=new Set<number>()
  this.blockers=[]
  for(const {a,b,height} of this.partitions){
   const x=b.x-a.x,z=b.z-a.z,len2=x*x+z*z
   if(len2<1e-12)continue
   const ux=x/len2,uz=z/len2
   seen.clear()
   for(let cx=Math.floor(Math.min(a.x,b.x)/s);cx<=Math.floor(Math.max(a.x,b.x)/s);cx++)
   for(let cz=Math.floor(Math.min(a.z,b.z)/s);cz<=Math.floor(Math.max(a.z,b.z)/s);cz++){
    for(const i of this.cells.get(this.key(cx*s+.01,cz*s+.01))??[]){
     if(seen.has(i))continue
     seen.add(i)
     const dx=d[i]-a.x,dz=d[i+2]-a.z,low=a.y-d[i+1],high=low+height
     const start=ux*dx+uz*dz,t=Math.max(0,Math.min(1,start))
     if((dx-t*x)**2+(dz-t*z)**2+Math.max(0,low,-high)**2>=d[i+3])continue
     const cross=x*dz-z*dx
     if(Math.abs(cross)<1e-7)continue
     const list=this.blockers[i]??=[]
     list.push({nx:z/cross,nz:-x/cross,ux,uz,start,low,high})
    }
   }
  }
 }
 at(x:number,y:number,z:number,nx:number,ny:number,nz:number,out:number[]){
 if(this.dirty)this.prepare()
 const a=rgb(this.ambient),d=this.data
 // What faces down sees less of the room's light than what faces up or stands.
 const base=.9+.1*Math.abs(ny)
 let r=a.r*base,g=a.g*base,b=a.b*base
 for(const i of this.cells.get(this.key(x,z))??[]){
 const dx=d[i]-x,dy=d[i+1]-y,dz=d[i+2]-z,q=dx*dx+dy*dy+dz*dz,f=1-q/d[i+3]
 if(f<=0)continue
 const walls=this.blockers[i]
 if(walls&&obstructed(walls,-dx,-dy,-dz))continue
 const facing=.3+.7*Math.abs(dx*nx+dy*ny+dz*nz)/(Math.sqrt(q)+.25),k=f*f*facing
 r+=d[i+4]*k;g+=d[i+5]*k;b+=d[i+6]*k
 }
 const top=Math.max(r,g,b),k=top>this.most?this.most/top:1
 out[0]=r*k;out[1]=g*k;out[2]=b*k
 }
}
/** Indexed, flat-shaded geometry. UVs fit each panel, or can be given in metres. */
export class Surface{
 /** The longest a panel is drawn. A longer one is divided, so light worked out at its corners falls evenly across it. */
 grain=Infinity
 /** Where this is set, pictures lie over the ground at this many metres each, whatever the shape of the panel. */
 world=0
 /** Leaves out small faces altogether, for a concourse that is drawn only to be seen from outside. */
 coarse=false
 private capacity=128
 private vertices=new Float32Array(this.capacity*3)
 private normals=new Float32Array(this.capacity*3)
 private colors=new Float32Array(this.capacity*3)
 private uv=new Float32Array(this.capacity*2)
 private indices=new Uint32Array(this.capacity*2)
 private index=0
 size=0
 /** Set while drawing something that stands on a floor, whose underside no one can see. */
 standing=false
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
 this.uv[i*2]=this.world?p.x/this.world:u;this.uv[i*2+1]=this.world?p.z/this.world:v
 }
 tri(a:V,b:V,c:V,color:Tone){
 const n=cross(diff(b,a),diff(c,a)),r=length(n)
 if(r<1e-9)return
 if(this.coarse&&this.slightSolid(length(diff(b,a)),length(diff(c,b)),length(diff(a,c))))return
 this.space()
 const normal=mul(n,1/r),paint=rgb(color),i=this.size
 this.vertex(a,normal,paint,0,0);this.vertex(b,normal,paint,1,0);this.vertex(c,normal,paint,.5,1)
 this.indices[this.index++]=i;this.indices[this.index++]=i+1;this.indices[this.index++]=i+2
 }
 quad(a:V,b:V,c:V,d:V,color:Tone,u0=0,v0=0,u1=1,v1=1){
 if(this.coarse||this.grain<Infinity){
 const along=Math.max(length(diff(b,a)),length(diff(c,d))),up=Math.max(length(diff(d,a)),length(diff(c,b)))
 if(this.coarse&&this.slight(along,up))return
 // A thin strip shows little of how light falls on it, so it is divided less.
 const g=Math.min(along,up)<.25?this.grain*3:this.grain,m=Math.max(1,Math.ceil(along/g-.01)),k=Math.max(1,Math.ceil(up/g-.01))
 if(m>1||k>1){
 const at=(i:number,j:number)=>mix(mix(a,b,i/m),mix(d,c,i/m),j/k),u=(i:number)=>u0+(u1-u0)*i/m,v=(j:number)=>v0+(v1-v0)*j/k
 for(let i=0;i<m;i++)for(let j=0;j<k;j++)this.panel(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),color,u(i),v(j),u(i+1),v(j+1))
 return
 }
 }
 this.panel(a,b,c,d,color,u0,v0,u1,v1)
 }
 /** Whether a face this long and this wide is left out. At its sharpest, a concourse seen from outside shows 20 cm in about two pixels. */
 slight(a:number,b:number){return Math.min(a,b)<.2||Math.max(a,b)<1.2}
 // Only the two longest edges determine whether any face survives.
 private slightSolid(a:number,b:number,c:number){
 const short=Math.min(a,b),long=Math.max(a,b)
 return this.slight(long,Math.max(short,c))
 }
 private panel(a:V,b:V,c:V,d:V,color:Tone,u0:number,v0:number,u1:number,v1:number){
 const n=cross(diff(c,a),diff(d,b)),r=length(n)
 if(r<1e-9)return
 this.space()
 const normal=mul(n,1/r),paint=rgb(color),i=this.size
 this.vertex(a,normal,paint,u0,v0);this.vertex(b,normal,paint,u1,v0);this.vertex(c,normal,paint,u1,v1);this.vertex(d,normal,paint,u0,v1)
 this.indices[this.index++]=i;this.indices[this.index++]=i+1;this.indices[this.index++]=i+2
 this.indices[this.index++]=i;this.indices[this.index++]=i+2;this.indices[this.index++]=i+3
 }
 /** Oriented cuboid with right-handed local axes. x, y, z are full extents. */
 prism(center:V,x:V,y:V,z:V,color:Tone,top:Tone=color){
 const lx=length(x),ly=length(y),lz=length(z)
 if(this.coarse&&this.slightSolid(lx,ly,lz))return
 // Two crossed strips for a wire. Keep their original axis order.
 const wire=.031
 const long=ly<wire&&lz<wire&&lx>.3?x:lx<wire&&lz<wire&&ly>.3?y:lx<wire&&ly<wire&&lz>.3?z:undefined
 if(long){
 const start=diff(center,mul(long,.5))
 for(const v of [x,y,z]){
 if(v===long)continue
 const p=diff(start,mul(v,.5)),q=add(p,v)
 this.quad(p,q,add(q,long),add(p,long),color)
 }
 return
 }
 const a=diff(center,mul(add(add(x,y),z),.5)),b=add(a,x),c=add(b,z),d=add(a,z)
 const e=add(a,y),f=add(b,y),g=add(c,y),h=add(d,y)
 // The ends of a thin bar are too small to see, and there are a great many thin bars.
 const thin=.075
 if(!(lx<thin&&lz<thin&&ly>.3)){if(!this.standing)this.quad(a,b,c,d,color);this.quad(e,h,g,f,top)}
 if(!(lx<thin&&ly<thin&&lz>.3)){this.quad(a,e,f,b,color);this.quad(c,g,h,d,color)}
 if(!(ly<thin&&lz<thin&&lx>.3)){this.quad(b,f,g,c,color);this.quad(d,h,e,a,color)}
 }
 box(center:V,w:number,h:number,d:number,color:Tone,yaw=0,top?:Tone){
 const sn=Math.sin(yaw),cs=Math.cos(yaw)
 this.prism(center,V(cs*w,0,-sn*w),V(0,h,0),V(sn*d,0,cs*d),color,top)
 }
 bay(center:Sample,width:number,height:number,depth:number,color:Tone,along=0,out=0,y=0,angle=0,top?:Tone){
 this.box(radial(center,along,out,y),width,height,depth,color,Math.atan2(-center.nx,-center.nz)+angle,top)
 }
 beam(a:V,b:V,width:number,height:number,color:Tone){
 const axis=diff(b,a)
 if(length(axis)<1e-6)return
 const x=unit(cross(Math.abs(axis.y)>.9999*length(axis)?V(0,0,1):V(0,1,0),axis))
 const y=unit(cross(axis,x))
 this.prism(mix(a,b,.5),mul(x,width),mul(y,height),axis,color)
 }
 /** A beam hung from the line a to b, as deep as h0 at a and h1 at b, so it can grow shallower where something stands under it. */
 haunch(a:V,b:V,width:number,h0:number,h1:number,color:Tone,first=true,last=true){
 const axis=diff(b,a)
 if(length(axis)<1e-6)return
 const x=mul(unit(cross(V(0,1,0),axis)),width/2)
 const A=up(diff(a,x),-h0),B=up(add(a,x),-h0),C=up(add(b,x),-h1),D=up(diff(b,x),-h1),E=diff(a,x),F=add(a,x),G=add(b,x),H=diff(b,x)
 this.quad(A,B,C,D,color);this.quad(E,H,G,F,color)
 if(first)this.quad(A,E,F,B,color)
 if(last)this.quad(C,G,H,D,color)
 this.quad(B,F,G,C,color);this.quad(D,H,E,A,color)
 }
 rod(a:V,b:V,r:number,color:Tone,facets=6,r2=r){
 const axis=diff(b,a)
 if(this.coarse&&this.slight(2*Math.max(r,r2),length(axis)))return
 const x=unit(cross(Math.abs(axis.y)>.9999*length(axis)?V(0,0,1):V(0,1,0),axis)),y=unit(cross(axis,x))
 let p=add(a,mul(x,r)),q=add(b,mul(x,r2))
 for(let i=1;i<=facets;i++){
 const t=i*Math.PI*2/facets,dir=add(mul(x,Math.cos(t)),mul(y,Math.sin(t)))
 const pp=add(a,mul(dir,r)),qq=add(b,mul(dir,r2))
 this.quad(p,pp,qq,q,color);this.tri(pp,p,a,color);this.tri(q,qq,b,color)
 p=pp;q=qq
 }
 }
 /** Triangulate plan outlines, including concavities and interior water islands. */
 polygon(rings:number[][],y:number,color:Tone,base?:number,wall:Tone=color,panel?:(a:V,b:V)=>void){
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
 if(panel)panel(V(p.x,base,p.y),V(q.x,base,q.y))
 else this.quad(V(p.x,base,p.y),V(p.x,y,p.y),V(q.x,y,q.y),V(q.x,base,q.y),wall)
 }
 }
 }
 /**
  * Work the light of a set of lamps into the colours, for rooms that are drawn as lit and not lit by the scene. Only
  * registered opaque partitions block lamps. Keep the two-sided response for visible panels.
  */
 bake(lights:Lights,from=0,to=this.size){
 const out=[0,0,0]
 for(let i=from,j=from*3,end=Math.min(to,this.size);i<end;i++,j+=3){
 lights.at(this.vertices[j],this.vertices[j+1],this.vertices[j+2],this.normals[j],this.normals[j+1],this.normals[j+2],out)
 this.colors[j]*=out[0];this.colors[j+1]*=out[1];this.colors[j+2]*=out[2]
 }
 }
 tint([r,g,b]:readonly [number,number,number]){
 for(let j=0;j<this.size*3;j+=3){this.colors[j]*=r;this.colors[j+1]*=g;this.colors[j+2]*=b}
 }
 /** How much of the index holds faces broad enough to see from far off. Set by `sort`. */
 broad=0
 /**
  * Puts the small and thin faces after the broad ones, so a model seen from far away can leave them out by drawing less
  * of the same geometry. At `farOff` a face this thin covers about a pixel.
  */
 private sort(to:Uint16Array|Uint32Array,thin=.12,small=.6){
 const p=this.vertices,from=this.indices
 let first=0,last=this.index
 for(let i=0;i<this.index;i+=3){
 const a=from[i]*3,b=from[i+1]*3,c=from[i+2]*3
 const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
 const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
 const long2=Math.max(x*x+y*y+z*z,u*u+v*v+w*w,(u-x)**2+(v-y)**2+(w-z)**2)
 // Twice the area is the longest side times the altitude. Compare squares
 // without a square root and keep the historical tie break at both cutoffs.
 const area2=(y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2
 let broad=long2>=small*small&&area2>=thin*thin*long2
 if(Math.abs(long2-small*small)<1e-12||Math.abs(area2-thin*thin*long2)<1e-12*long2*long2){
 const ab=Math.hypot(x,y,z),bc=Math.hypot(p[b]-p[c],p[b+1]-p[c+1],p[b+2]-p[c+2]),ca=Math.hypot(u,v,w)
 const long=Math.max(ab,bc,ca),h=(ab+bc+ca)/2
 broad=long>=small&&2*Math.sqrt(Math.max(0,h*(h-ab)*(h-bc)*(h-ca)))/(long||1)>=thin
 }
 let j=first
 if(broad)first+=3;else j=last-=3
 to[j]=from[i];to[j+1]=from[i+1];to[j+2]=from[i+2]
 }
 this.broad=first
 }
 finish(sorted=false){
 const g=new BufferGeometry(),n=this.size,p=this.vertices.slice(0,n*3)
 const index=n<65536?new Uint16Array(this.index):new Uint32Array(this.index)
 if(sorted&&!this.coarse)this.sort(index)
 else index.set(this.indices.subarray(0,this.index))
 if(this.coarse)this.broad=this.index
 g.setAttribute('position',new BufferAttribute(p,3))
 g.setAttribute('normal',new BufferAttribute(this.normals.slice(0,n*3),3))
 g.setAttribute('color',new BufferAttribute(this.colors.slice(0,n*3),3))
 g.setAttribute('uv',new BufferAttribute(this.uv.slice(0,n*2),2))
 g.setIndex(new BufferAttribute(index,1))
 // These are static, tightly packed Float32 positions. Reuse their box for
 // the sphere centre rather than scanning for the same extrema twice.
 const box=g.boundingBox=new Box3(),sphere=g.boundingSphere=new Sphere()
 const {min,max}=box
 for(let i=0;i<p.length;i+=3){
 min.x=Math.min(min.x,p[i]);min.y=Math.min(min.y,p[i+1]);min.z=Math.min(min.z,p[i+2])
 max.x=Math.max(max.x,p[i]);max.y=Math.max(max.y,p[i+1]);max.z=Math.max(max.z,p[i+2])
 }
 const center=box.getCenter(sphere.center)
 let radius2=0
 for(let i=0;i<p.length;i+=3){
 const x=p[i]-center.x,y=p[i+1]-center.y,z=p[i+2]-center.z
 radius2=Math.max(radius2,x*x+y*y+z*z)
 }
 sphere.radius=Math.sqrt(radius2)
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
 slab(a:Edge,b:Edge,thickness:number,color:SlabTone,from=0,to=1,shadeBottom=.68){
 this.slabTo(a,b,shifted(b,0,-thickness),shifted(a,0,-thickness),color,from,to,shadeBottom)
 }
 /** Close a slab against a separately solved underside, retaining the bearing line. */
 slabTo(a:Edge,b:Edge,c:Edge,d:Edge,finish:SlabTone,from=0,to=1,shadeBottom=.68){
 // Finish the existing faces without overlaying a second coplanar surface.
 const {edge:color,top,bottom}=typeof finish==='object'&&'edge' in finish?finish:{edge:finish}
 this.band(a,b,top??color,from,to);this.band(b,c,color,from,to);this.band(c,d,bottom??shade(color,shadeBottom),from,to);this.band(d,a,color,from,to)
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

