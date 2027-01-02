/** The game's solid ground for one venue, as parts a walker can be sent round: what ground.luau writes, made into boxes. */
import {BufferAttribute,BufferGeometry} from 'three'
import {luau} from './compare'
import type {Met} from '../../scripts/roam-audit'
import type {Project} from '../../src/model/project'

/** The standalone Luau runtime has no HttpService. Pass the JSON tree
 * as typed arguments, so an imported project is checked as data. */
function projectArgs(x:unknown):string[]{
 if(Array.isArray(x))return ['a'+x.length,...x.flatMap(projectArgs)]
 if(x&&typeof x==='object'){
  const entries=Object.entries(x).filter(([,v])=>v!=null)
  return ['o'+entries.length,...entries.flatMap(([k,v])=>[k,...projectArgs(v)])]
 }
 return [typeof x==='string'?'s'+x:typeof x==='number'?'n'+x:x?'t':'f']
}
/** The blocks as they come: fifteen numbers a box and ten a triangle. See ground.luau. */
export function blocks(venue:number|Project,outline=false){
 const args=typeof venue==='number'?[String(venue+1)]:['import',...projectArgs(venue)]
 return (JSON.parse(luau('ground.luau',outline?'outline':'complete',...args)) as {jobs:{key:string;name:string;boxes:number[];triangles:number[]}[]}).jobs
}
export function ground(venue:number|Project,outline=false):Met[]{
 return blocks(venue,outline).filter(j=>j.boxes.length||j.triangles.length).map(({key,boxes:b,triangles:t})=>{
  const p=new Float32Array(b.length/15*108+t.length/10*72)
  let n=0
  const put=(...v:number[][])=>{for(const [x,y,z] of v){p[n++]=x;p[n++]=y;p[n++]=z}}
  for(let i=0;i<b.length;i+=15){
   const [cx,cy,cz,ux,uy,uz,nx,ny,nz,long,deep,wide]=b.slice(i,i+12),wx=uy*nz-uz*ny,wy=uz*nx-ux*nz,wz=ux*ny-uy*nx
   const at=(u:number,v:number,w:number)=>[cx+ux*u*long/2+nx*v*deep/2+wx*w*wide/2,cy+uy*u*long/2+ny*v*deep/2+wy*w*wide/2,cz+uz*u*long/2+nz*v*deep/2+wz*w*wide/2]
   // Each face of the box as two triangles.
   for(const axis of [0,1,2])for(const side of [-1,1]){
    const corner=(a:number,c:number)=>{const k=[0,0,0];k[axis]=side;k[(axis+1)%3]=a;k[(axis+2)%3]=c;return at(k[0],k[1],k[2])}
    put(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,-1),corner(1,1),corner(-1,1))
   }
  }
  for(let i=0;i<t.length;i+=10){
   const a=t.slice(i,i+3),b=t.slice(i+3,i+6),c=t.slice(i+6,i+9),thick=t[i+9]
   // The two Roblox wedges fill one triangular prism, perpendicular
   // to its surface. Include all three sides, including stair edges.
   const [u,v,w]=b.map((x,j)=>x-a[j]),[d,e,f]=c.map((x,j)=>x-a[j])
   const normal=[v*f-w*e,w*d-u*f,u*e-v*d],length=Math.hypot(...normal)
   if(length<1e-9)continue
   const scale=(normal[1]>0?-thick:thick)/length
   const low=(p:number[])=>p.map((x,j)=>x+normal[j]*scale)
   put(a,b,c,low(a),low(c),low(b))
   for(const [x,y] of [[a,b],[b,c],[c,a]])put(x,y,low(y),x,low(y),low(x))
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(p.subarray(0,n),3))
  return{name:key,solid:{geometry,position:{x:0,y:0,z:0}}}
 })
}
