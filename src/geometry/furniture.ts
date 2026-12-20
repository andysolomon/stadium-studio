import type {Frame,Pens} from './interiors'
import type {V} from './surface'

/** The box substrate ends at +10 mm. The textured finish lies 4 mm higher. */
export const roomFloor=(pen:Pens)=>pen.skins ? .014 : .01

type Footprint={points:V[];minX:number;maxX:number;minZ:number;maxZ:number}
function footprint(f:Frame,u:number,v:number,w:number,d:number):Footprint{
 const at=(x:number,z:number)=>f.point(u+x*w/2,v+z*d/2,0)
 const points=[at(-1,-1),at(1,-1),at(1,1),at(-1,1)]
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
 return {points,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)}
}
const cross=(a:V,b:V,p:V)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
function separate(a:V[],b:V[]){
 // Test both axes of the oriented rectangle, including its opposite sides.
 for(let i=0;i<4;i++){
  const x=a[i],y=a[(i+1)%4],sign=Math.sign(cross(x,y,a[(i+2)%4]))
  if(b.every(p=>sign*cross(x,y,p)<=1e-7))return true
 }
 return false
}
function overlaps(a:Footprint,b:Footprint){
 return a.minX<b.maxX&&b.minX<a.maxX&&a.minZ<b.maxZ&&b.minZ<a.maxZ&&!separate(a.points,b.points)&&!separate(b.points,a.points)
}

/** Reserve floor space in world coordinates. Adjacent tangents on a tight
 * curve can put nominally separate furniture in the same physical space. */
export class FurniturePlan{
 private boundary:V[]
 private occupied:Footprint[]=[]
 constructor(private frame:Frame,depth:number){
  const n=frame.divisions(frame.width)
  const edge=(v:number)=>Array.from({length:n+1},(_,i)=>frame.point(frame.width*(i/n-.5),v,0))
  this.boundary=[...edge(.02),...edge(depth-.235).reverse()]
 }
 private contains(p:V){
  let inside=false
  const path=this.boundary
  for(let i=0,j=path.length-1;i<path.length;j=i++){
   const a=path[i],b=path[j]
   if((a.z>p.z)!==(b.z>p.z)&&p.x<a.x+(b.x-a.x)*(p.z-a.z)/(b.z-a.z))inside=!inside
  }
  return inside
 }
 reserve(u:number,v:number,w:number,d:number){
  this.occupied.push(footprint(this.frame.rigid(u,v),u,v,w,d))
 }
 /** Try nearby stations before reporting that the full group cannot fit.
  * Moving the anchor translates the complete assembly, including supports. */
 nearby(u:number,v:number,w:number,d:number){
  for(const [x,y] of [[0,0],[0,-.25],[0,.25],[-.35,0],[.35,0],[-.6,-.3],[.6,-.3],[-.8,0],[.8,0],[0,-.6],[0,.6],[-1.2,-.5],[1.2,-.5]]){
   const frame=this.place(u+x,v+y,w,d)
   if(frame)return {frame,u:u+x,v:v+y}
  }
 }
 /** Return the same rigid frame that passed the fit check. */
 place(u:number,v:number,w:number,d:number){
  if(Math.abs(u)+w/2>this.frame.width/2-.2)return
  const local=this.frame.rigid(u,v),box=footprint(local,u,v,w,d)
  if(!box.points.every(p=>this.contains(p))||this.occupied.some(x=>overlaps(x,box)))return
  // A re-entrant edge can cross the footprint between two supported corners.
  for(let i=0;i<this.boundary.length;i++){
   const a=this.boundary[i],b=this.boundary[(i+1)%this.boundary.length]
   if(!separate(box.points,[a,b])&&box.points.some(p=>cross(a,b,p)<0)&&box.points.some(p=>cross(a,b,p)>0))return
  }
  this.occupied.push(box)
  return local
 }
}
