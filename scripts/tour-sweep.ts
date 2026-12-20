// Offline only. The moving camera is tested against actual model triangles in world space.
import {Box3,InstancedMesh,Matrix4,Ray,Triangle,Vector3} from 'three'
import {interiorNear as near} from '../src/render/cameras'
import {tourEase as ease,tourPose,visitApproach,type Stop} from '../src/render/tour'
import {planTours} from '../src/render/tours'
import type {Item} from '../src/render/model'
import type {Project} from '../src/model/project'
import type {Layout} from '../src/engine/layout'

const up=new Vector3(0,1,0)
const down=new Ray(new Vector3(),new Vector3(0,-1,0))
const local=new Triangle(),closest=new Vector3(),scratch=new Vector3()
function share(t:number){
 if(t===0||t===1)return t
 let a=0,b=1
 for(let i=0;i<48;i++){const m=(a+b)/2;if(ease(m)<t)a=m;else b=m}
 return (a+b)/2
}

/** Over a single Catmull-Rom span the eye is a cubic in the eased parameter.
 * Recover its Bezier controls from the two trisection points. Their convex hull
 * bounds the entire motion, including any excursion between the sampled poses. */
export function travel(a:Vector3,p:Vector3,q:Vector3,b:Vector3){
 const x=p.clone().multiplyScalar(27).addScaledVector(a,-8).sub(b)
 const y=q.clone().multiplyScalar(27).sub(a).addScaledVector(b,-8)
 return Math.max(a.distanceTo(b),a.distanceTo(x.clone().multiplyScalar(2).sub(y).divideScalar(18)),a.distanceTo(y.multiplyScalar(2).sub(x).divideScalar(18)))
}
export function sweep(stop:Stop,aspect:number){
 const n=(aspect<.8&&stop.narrow||stop.shots).length-1
 const points=Array.from({length:n+1},(_,i)=>i/n)
 points.push(ease(stop.hold))
 points.sort((a,b)=>a-b)
 const samples:Probe[]=[]
 const pose=(t:number)=>tourPose(stop,t,aspect)
 function span(a:number,b:number){
 if(b-a<1e-12)return
 const t=a===ease(stop.hold)?stop.hold:share(a),start=pose(t),end=pose(share(b)),m=(b-a)/3
 // The walkout elevation follows a piecewise linear flight profile.
 // Bound it by its maximum grade times the horizontal displacement.
 const flat=(v:Vector3)=>stop.descent?v.clone().setY(0):v
 const slope=stop.descent?stop.descent.rise/stop.descent.going:0
 const bound=travel(flat(start.position),flat(pose(share(a+m)).position),flat(pose(share(b-m)).position),flat(end.position))*Math.hypot(1,slope)
 if(!Number.isFinite(bound))throw new Error('Invalid move '+stop.id)
 if(bound>.05||b-a>.04){const mid=(a+b)/2;span(a,mid);span(mid,b);return}
 samples.push(new Probe(start,t,aspect,bound))
 }
 for(let i=1;i<points.length;i++)span(points[i-1],points[i])
 samples.push(new Probe(pose(1),1,aspect,0))
 return samples
}
export class Probe{
 box=new Box3()
 plane:Box3
 eye:Vector3
 gaze:Ray
 foot:Vector3
 right:Vector3
 vertical:Vector3
 radius:number
 risk?:string
 contact?:string
 obstruction?:string
 supported=false
 constructor(pose:ReturnType<typeof tourPose>,readonly t:number,aspect:number,bound:number){
 const {position,target,fov}=pose
 this.eye=position
 const forward=target.clone().sub(position).normalize()
 this.right=forward.clone().cross(up).normalize()
 this.vertical=this.right.clone().cross(forward)
 this.gaze=new Ray(position,forward)
 this.foot=position.clone().setY(position.y-1.66)
 const y=near*Math.tan(fov*Math.PI/360),x=y*aspect
 this.plane=new Box3(new Vector3(-x,-y,near-1e-6),new Vector3(x,y,near+1e-6))
 this.radius=Math.hypot(near,x,y)+bound+1e-6
 this.box.setFromCenterAndSize(position,new Vector3(1,1,1)).expandByPoint(this.foot.clone().addScaledVector(up,-.101))
 }
 check(tri:Triangle,bounds:Box3,name:string){
 if(!bounds.intersectsBox(this.box))return
 const {a,b,c}=tri
 // Two triangles can meet exactly under the eye. Include the shared edge
 // within 0.1 mm instead of losing both sides to ray round-off.
 if(!this.supported&&bounds.distanceToPoint(this.foot)<=.101){
 down.origin.copy(this.eye)
 if(!down.intersectTriangle(a,b,c,false,scratch))tri.closestPointToPoint(this.foot,scratch)
 if(Math.hypot(scratch.x-this.foot.x,scratch.z-this.foot.z)<.0001&&Math.abs(scratch.y-this.foot.y)<=.1&&Math.abs(tri.getNormal(closest).y)>.9)this.supported=true
 }
 if(bounds.distanceToPoint(this.eye)>.5)return
 if(this.gaze.intersectTriangle(a,b,c,false,scratch)&&scratch.distanceTo(this.eye)<.5)this.obstruction??=name
 if(tri.closestPointToPoint(this.eye,closest).distanceTo(this.eye)>this.radius)return
 this.risk??=name
 const project=(v:Vector3,out:Vector3)=>{
 scratch.subVectors(v,this.eye)
 out.set(scratch.dot(this.right),scratch.dot(this.vertical),scratch.dot(this.gaze.direction))
 }
 project(a,local.a);project(b,local.b);project(c,local.c)
 if(this.plane.intersectsTriangle(local))this.contact??=name
 }
}

// Partition probes, not the stadium. Triangle memory stays independent of stadium size.
class Node{
 box=new Box3()
 left?:Node
 right?:Node
 constructor(private points:Probe[]){
 for(const p of points)this.box.union(p.box)
 if(points.length<=12)return
 const s=this.box.getSize(new Vector3()),k=s.x>=s.y&&s.x>=s.z?'x':s.y>=s.z?'y':'z'
 points.sort((a,b)=>a.eye[k]-b.eye[k])
 const m=points.length>>1
 this.left=new Node(points.slice(0,m));this.right=new Node(points.slice(m))
 }
 touches(bounds:Box3):boolean{
 return this.box.intersectsBox(bounds)&&(!this.left||this.left.touches(bounds)||this.right!.touches(bounds))
 }
 test(tri:Triangle,bounds:Box3,name:string){
 if(!this.box.intersectsBox(bounds))return
 if(this.left){this.left.test(tri,bounds,name);this.right!.test(tri,bounds,name)}
 else for(const p of this.points)p.check(tri,bounds,name)
 }
}
export function inspect(items:Item[],points:Probe[]){
 if(!points.length)return
 const tree=new Node(points.slice()),tri=new Triangle(),bounds=new Box3(),matrix=new Matrix4()
 for(const {mesh,tag} of items){
 if(!mesh.visible)continue
 const g=mesh.geometry,pos=g.getAttribute('position'),idx=g.index
 if(!g.boundingBox)g.computeBoundingBox()
 const name=[tag.part,tag.level,tag.name].filter(x=>x!==undefined).join('/')
 const count=mesh instanceof InstancedMesh?mesh.count:1
 for(let i=0;i<count;i++){
 if(mesh instanceof InstancedMesh){mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld)}
 else matrix.copy(mesh.matrixWorld)
 if(!tree.touches(bounds.copy(g.boundingBox!).applyMatrix4(matrix)))continue
 const point=(v:Vector3,j:number)=>v.fromBufferAttribute(pos,idx?idx.getX(j):j).applyMatrix4(matrix)
 for(let j=0;j<(idx?.count??pos.count);j+=3){
 point(tri.a,j);point(tri.b,j+1);point(tri.c,j+2)
 bounds.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c)
 tree.test(tri,bounds,name)
 }
 }
 }
}
export function audit(p:Project,l:Layout,items:Item[]){
 const plans=planTours(p,l),visit=plans[0].stops
 const candidates=plans.flatMap(plan=>plan.stops.filter(s=>s.target==='concourse'||s.id.startsWith('tunnel')||s.id==='walkout'||s.id==='suite').map(stop=>({tour:plan.id as string,stop})))
 if(l.plan.survey&&p.roof.kind==='None'){
 const a=visitApproach(p,l)
 if(a)for(const stop of [a.concourse,a.tunnel])if(stop)candidates.push({tour:'withheld',stop})
 }
 const paths=candidates.flatMap(({tour,stop})=>[.46,1.6].map(aspect=>({tour,stop,aspect,samples:sweep(stop,aspect)})))
 inspect(items,paths.flatMap(x=>x.samples))
 const rows=paths.map(({tour,stop,aspect,samples})=>{
 const hits=(key:'risk'|'contact'|'obstruction')=>{
 const pts=samples.filter(x=>x[key])
 if(pts.length)return {count:pts.length,first:pts[0].t,last:pts.at(-1)!.t,names:[...new Set(pts.map(x=>x[key]))]}
 }
 const unsupported=samples.filter(x=>!x.supported)
 const previous=tour==='withheld'?visitApproach(p,l)?.concourse:visit[visit.indexOf(stop)-1]
 const joined=stop.joins||tour==='withheld'&&stop.id==='tunnel'
 if(joined){
 if(!previous||previous.id!=='concourse')throw new Error('Missing preceding stop')
 const a=tourPose(previous,1,aspect),b=tourPose(stop,0,aspect)
 if(a.position.distanceTo(b.position)>1e-6||a.target.distanceTo(b.target)>1e-6||a.fov!==b.fov)throw new Error('Discontinuous join')
 }
 return {tour,id:stop.id,place:stop.place,aspect,joined:!!joined,samples:samples.length,risk:hits('risk'),contact:hits('contact'),obstruction:hits('obstruction'),
 unsupported:unsupported.length?{count:unsupported.length,first:unsupported[0].t,last:unsupported.at(-1)!.t}:undefined}
 })
 return {name:p.name,stops:plans.map(t=>[t.id,t.stops.map(s=>s.id)]),rows}
}
