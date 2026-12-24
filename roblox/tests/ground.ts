/** The game's solid ground for one venue, as parts a walker can be sent round: what ground.luau writes, made into boxes. */
import {BufferAttribute,BufferGeometry} from 'three'
import {luau} from './compare'
import type {Met} from '../../scripts/roam-audit'

/** How thick the server makes a level triangle, under what is drawn. See Solid.floor. */
const thick=.3
export function ground(venue:number,outline=false):Met[]{
 const {jobs}=JSON.parse(luau('ground.luau',String(venue+1),...outline?['outline']:[])) as {jobs:{key:string;boxes:number[];triangles:number[]}[]}
 return jobs.filter(j=>j.boxes.length||j.triangles.length).map(({key,boxes:b,triangles:t})=>{
  const p=new Float32Array(b.length/15*108+t.length/9*18)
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
  for(let i=0;i<t.length;i+=9){
   const a=t.slice(i,i+3),c=t.slice(i+3,i+6),d=t.slice(i+6,i+9),low=(v:number[])=>[v[0],v[1]-thick,v[2]]
   put(a,c,d,low(a),low(c),low(d))
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(p,3))
  return{name:key,solid:{geometry,position:{x:0,y:0,z:0}}}
 })
}
