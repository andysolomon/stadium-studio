import {Box3,CatmullRomCurve3,InstancedMesh,Matrix4,Triangle,Vector3} from 'three'
import type {Project} from '../model/project'
import type {Layout} from '../engine/layout'
import {interiorNear} from './cameras'
import {tourPose,type Stop} from './tour'
import type {Item} from './model'
import {cornerPose,gatePose} from './visit'

/** Stay outside the entrance until we can clear the structure. Pass through the
 * actual opening and stop just beyond the flag. This is only a candidate. */
export function arrival(p:Project,l:Layout,gate:Stop,aspect:number,items?:Item[]):Stop{
 const start=gatePose(gate,aspect,items),{x,z}=start.position
 const {height:h,plan:{a,b}}=l,end=cornerPose(p,16/9)
 const way=(x:number,y:number,z:number,up:number,along:number)=>({
  position:new Vector3(x,y,z),target:new Vector3(0,up,along),
 })
 const shots=[
  start,way(x+2,h*.72,z-6,h*.59,z*.45),
  way(x*.78,h+15,-.44*a,h*.37,-5),way(b*.9,h+14,-.59*a,7,-6),
  way(b*.59,h*.63,-.64*a,4,-7),
  {position:end.position.clone().lerp(new Vector3(b*.61,h*.55,-.59*a),.35),target:end.target},end,
 ]
 return {...gate,shots,narrow:undefined,id:'roof-arrival',title:'Field arrival',hold:.5,fov:end.fov}
}

/** A cubic stays in the convex hull of its four Bezier control points. Recover
 * the two inner controls from the positions at one and two thirds. Bound the
 * entire path, including all positions skipped by a slow frame or a quick scrub. */
export function flightBounds(stop:Stop,aspect:number){
 const curve=new CatmullRomCurve3(stop.shots.map(s=>s.position))
 const reach=interiorNear*Math.tan(tourPose(stop,0,aspect).fov*Math.PI/360)
 const radius=Math.hypot(interiorNear,reach,reach*aspect)+.075
 const boxes:Box3[]=[]
 const n=(stop.shots.length-1)*24
 for(let i=0;i<n;i++){
  const a=curve.getPoint(i/n),b=curve.getPoint((i+1)/n)
  const x=curve.getPoint((i+1/3)/n).multiplyScalar(27).addScaledVector(a,-8).sub(b)
  const y=curve.getPoint((i+2/3)/n).multiplyScalar(27).sub(a).addScaledVector(b,-8)
  const c=x.clone().multiplyScalar(2).sub(y).divideScalar(18)
  const d=y.multiplyScalar(2).sub(x).divideScalar(18)
  boxes.push(new Box3().setFromPoints([a,b,c,d]).expandByScalar(radius))
 }
 return boxes
}
/** Visit mode uses unexploded geometry. Work in model space, reject most
 * batches by their bounds and test only the triangles near the camera. */
export function flightClear(stop:Stop,aspect:number,items:Item[]){
 if(!Number.isFinite(aspect)||aspect<=0)return false
 const boxes=flightBounds(stop,aspect)
 const triangle=new Triangle(),span=new Box3()
 const local=new Matrix4(),unit=new Matrix4()
 const low=new Vector3(),high=new Vector3()
 for(const {mesh} of items){
  if(!mesh.visible)continue
  const {geometry:g}=mesh
  const group=mesh instanceof InstancedMesh?mesh:g
  if(!group.boundingBox)group.computeBoundingBox()
  const bounds=group.boundingBox!.clone().applyMatrix4(mesh.matrixWorld)
  const near=boxes.filter(b=>b.intersectsBox(bounds))
  if(!near.length)continue
  // A curved stand's overall box can extend well onto the pitch. Check
  // the actual chair and spectator transforms before rejecting the route.
  if(mesh instanceof InstancedMesh){
   if(!g.boundingBox)g.computeBoundingBox()
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,local);local.premultiply(mesh.matrixWorld)
    span.copy(g.boundingBox!).applyMatrix4(local)
    if(near.some(box=>box.intersectsBox(span)))return false
   }
   continue
  }
  span.makeEmpty()
  for(const b of near)span.union(b)
  const pos=g.getAttribute('position'),index=g.index
  const vertex=(i:number)=>index?index.getX(i):i
  const identity=mesh.matrixWorld.equals(unit)
  for(let i=0,n=index?.count??pos.count;i<n;i+=3){
   const {a,b,c}=triangle
   a.fromBufferAttribute(pos,vertex(i));b.fromBufferAttribute(pos,vertex(i+1));c.fromBufferAttribute(pos,vertex(i+2))
   if(!identity){a.applyMatrix4(mesh.matrixWorld);b.applyMatrix4(mesh.matrixWorld);c.applyMatrix4(mesh.matrixWorld)}
   low.copy(a).min(b).min(c);high.copy(a).max(b).max(c)
   if(low.x>span.max.x||low.y>span.max.y||low.z>span.max.z||high.x<span.min.x||high.y<span.min.y||high.z<span.min.z)continue
   for(const box of near){
    if(low.x>box.max.x||low.y>box.max.y||low.z>box.max.z||high.x<box.min.x||high.y<box.min.y||high.z<box.min.z)continue
    if(box.intersectsTriangle(triangle))return false
   }
  }
 }
 return true
}
