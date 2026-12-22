import {Plane,Quaternion,Raycaster,Spherical,Vector2,Vector3,type OrthographicCamera,type PerspectiveCamera} from 'three'
import {clamp} from '../model/project'

/** The orbit camera the gestures move. OrbitControls has these fields. */
export interface Rig{
 object:PerspectiveCamera|OrthographicCamera
 target:Vector3
 minDistance:number;maxDistance:number
 minZoom:number;maxZoom:number
 maxPolarAngle:number
 update():unknown
}
type Point={x:number;y:number}
type Mode='pan'|'pending'|'transform'|'tilt'|'none'

const up=new Vector3(0,1,0)
/** A finger moves this far before a tap becomes a drag, so a tap that selects does not nudge the view. */
export const slop=4
/** Two fingers move this far before the gesture is read as a tilt or as a pinch, twist and pan. */
const decide=10
/** A twist turns the view only past this angle, so a pinch does not turn it by accident. */
export const twistLock=.14
const mid=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const angle=(a:Point,b:Point)=>Math.atan2(b.y-a.y,b.x-a.x)
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

/**
 * Touch gestures as map apps have them. One finger drags the ground. Two fingers pinch to zoom, twist to turn
 * and move to pan, all about the point between them. Two fingers side by side slid up or down tilt the view.
 * Points are in pixels from the top left of the canvas.
 */
export class MapTouch{
 private points=new Map<number,Point>()
 private start=new Map<number,Point>()
 private plane=new Plane()
 private mode:Mode='none'
 private moved=false
 private twist=0
 private turning=false
 private trail:{time:number;shift:Vector3;pixels:number}[]=[]
 private ray=new Raycaster()
 constructor(private rig:Rig,private size:()=>{width:number;height:number}){}
 get active(){return this.points.size>0}
 has(id:number){return this.points.has(id)}
 down(id:number,x:number,y:number){
 this.points.set(id,{x,y})
 this.reset()
 }
 /** Returns whether the camera moved. */
 move(id:number,x:number,y:number,time:number){
 const before=this.points.get(id)
 if(!before)return false
 const ids=[...this.points.keys()],prior=ids.map(k=>({...this.points.get(k)!}))
 this.points.set(id,{x,y})
 if(this.mode==='pan'){
 const s=this.start.get(id)!
 if(!this.moved&&Math.hypot(x-s.x,y-s.y)<slop)return false
 const from=this.moved?before:s
 this.moved=true
 return this.drag(from,{x,y},time)
 }
 if(this.mode==='none')return false
 const [a,b]=ids.map(k=>this.points.get(k)!)
 if(this.mode==='pending'){
 const [a0,b0]=ids.map(k=>this.start.get(k)!)
 const da={x:a.x-a0.x,y:a.y-a0.y},db={x:b.x-b0.x,y:b.y-b0.y}
 // Fingers report one at a time, so wait for both unless one alone has gone far, as in a pinch against a still thumb.
 const near=Math.min(Math.hypot(da.x,da.y),Math.hypot(db.x,db.y)),far=Math.max(Math.hypot(da.x,da.y),Math.hypot(db.x,db.y))
 if(far<decide||near<decide/2&&far<decide*4)return false
 const upright=(d:Point)=>Math.abs(d.y)>Math.abs(d.x)*1.7&&Math.abs(d.y)>3
 const sideBySide=Math.abs(a0.x-b0.x)>Math.abs(a0.y-b0.y)
 const together=Math.sign(da.y)===Math.sign(db.y)&&Math.abs(gap(a,b)-gap(a0,b0))<.5*Math.min(Math.abs(da.y),Math.abs(db.y))
 this.mode=sideBySide&&upright(da)&&upright(db)&&together?'tilt':'transform'
 this.moved=true
 // The movement that decided the gesture counts, so the view does not lag the fingers.
 return this.mode==='tilt'?this.tilt(a0,b0,a,b):this.transform(a0,b0,a,b)
 }
 const [pa,pb]=prior
 return this.mode==='tilt'?this.tilt(pa,pb,a,b):this.transform(pa,pb,a,b)
 }
 /** Returns the speed in metres a second to keep gliding at when a one finger drag is let go in motion. */
 up(id:number,time:number){
 if(!this.points.has(id))return undefined
 const fling=this.mode==='pan'&&this.moved&&this.points.size===1?this.fling(time):undefined
 this.points.delete(id)
 if(this.points.size)this.reset()
 else this.mode='none'
 return fling
 }
 cancel(){this.points.clear();this.start.clear();this.mode='none';this.trail=[]}
 private reset(){
 this.start=new Map([...this.points].map(([k,p])=>[k,{...p}]))
 this.mode=this.points.size===1?'pan':this.points.size===2?'pending':'none'
 this.moved=false;this.twist=0;this.turning=false;this.trail=[]
 const all=[...this.points.values()]
 if(all.length)this.choosePlane({x:all.reduce((s,p)=>s+p.x,0)/all.length,y:all.reduce((s,p)=>s+p.y,0)/all.length})
 }
 private get reach(){
 const c=this.rig.object
 const d=c.position.distanceTo(this.rig.target)
 return 'isOrthographicCamera' in c&&c.isOrthographicCamera?Math.max(d,(c.top-c.bottom)/c.zoom):d
 }
 /** The ground through the orbit target, or, where the fingers are on the sky, a plane facing the camera. */
 private choosePlane(at:Point){
 const {target}=this.rig
 this.plane.setFromNormalAndCoplanarPoint(up,target)
 if(this.cast(at))return
 const facing=this.rig.object.getWorldDirection(new Vector3()).negate()
 this.plane.setFromNormalAndCoplanarPoint(facing,target)
 }
 private cast(p:Point){
 const {width,height}=this.size(),c=this.rig.object
 c.updateMatrixWorld()
 this.ray.setFromCamera(new Vector2(p.x/width*2-1,1-p.y/height*2),c)
 const hit=this.ray.ray.intersectPlane(this.plane,new Vector3())
 if(!hit||hit.distanceTo(c.position)>this.reach*12)return undefined
 return hit
 }
 private shift(v:Vector3){
 this.rig.object.position.add(v);this.rig.target.add(v)
 }
 /** Moves the view so the ground point under `from` is under `to`. */
 private anchor(ground:Vector3,to:Point){
 const now=this.cast(to)
 if(!now)return undefined
 const v=ground.clone().sub(now)
 this.shift(v)
 return v
 }
 private drag(from:Point,to:Point,time:number){
 const ground=this.cast(from)
 const v=ground&&this.anchor(ground,to)
 if(!v)return false
 this.rig.update()
 this.trail.push({time,shift:v,pixels:Math.hypot(to.x-from.x,to.y-from.y)})
 if(this.trail.length>8)this.trail.shift()
 return true
 }
 private fling(time:number){
 const recent=this.trail.filter(s=>time-s.time<=90)
 if(recent.length<2||time-recent.at(-1)!.time>45)return undefined
 const seconds=Math.max(.016,(time-recent[0].time)/1000)
 const pixels=recent.slice(1).reduce((s,p)=>s+p.pixels,0)/seconds
 if(pixels<240)return undefined
 return recent.slice(1).reduce((s,p)=>s.add(p.shift),new Vector3()).divideScalar(seconds)
 }
 private transform(a0:Point,b0:Point,a1:Point,b1:Point){
 const c=this.rig.object,{target}=this.rig
 const ground=this.cast(mid(a0,b0))
 if(!ground)return false
 let turn=wrap(angle(a1,b1)-angle(a0,b0))
 if(!this.turning){
 this.twist+=turn
 turn=0
 if(Math.abs(this.twist)>twistLock){this.turning=true;turn=this.twist-Math.sign(this.twist)*twistLock}
 }
 if(turn){
 // Content follows the fingers: a clockwise twist on screen turns the camera the other way about the ground.
 const q=new Quaternion().setFromAxisAngle(up,turn)
 c.position.sub(ground).applyQuaternion(q).add(ground)
 target.sub(ground).applyQuaternion(q).add(ground)
 c.quaternion.premultiply(q)
 }
 const f=gap(a1,b1)/Math.max(1,gap(a0,b0))
 if('isOrthographicCamera' in c&&c.isOrthographicCamera){
 c.zoom=clamp(c.zoom*f,this.rig.minZoom,this.rig.maxZoom);c.updateProjectionMatrix()
 }else{
 const d=c.position.distanceTo(target),k=clamp(d/f,this.rig.minDistance,this.rig.maxDistance)/d
 c.position.sub(ground).multiplyScalar(k).add(ground)
 target.sub(ground).multiplyScalar(k).add(ground)
 }
 this.anchor(ground,mid(a1,b1))
 this.rig.update()
 return true
 }
 private tilt(a0:Point,b0:Point,a1:Point,b1:Point){
 const {height}=this.size(),c=this.rig.object,{target}=this.rig
 const dy=(a1.y-a0.y+b1.y-b0.y)/2
 // Sliding up leans the view toward the horizon, as in map apps.
 const s=new Spherical().setFromVector3(c.position.clone().sub(target))
 s.phi=clamp(s.phi-dy/Math.max(1,height)*Math.PI*.9,1e-4,this.rig.maxPolarAngle)
 c.position.setFromSpherical(s).add(target)
 this.rig.update()
 return true
 }
}
