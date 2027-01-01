import {edgeLerp,sample} from '../engine/plan'
import {currentDeck,isTable,notify,roaming,walkStore} from '../app/store'
import {finishStop,tourStop,tourClock} from '../app/tour'
import {stopSeconds,tourPose,type Stop} from './tour'
import {changeVisit,landVisit} from '../app/visit'
import {cutOpen,visitPose,visitRoom,visitSuite} from './visit'
import {arrival,flightClear} from './arrival'
import {Euler,MathUtils,MOUSE,OrthographicCamera,PerspectiveCamera,Spherical,Vector3} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {clamp} from '../model/project'
import type {Editor} from '../app/store'
import type {StadiumModel} from './model'
import {boundsFor} from './picking'
import {interiorNear,framed,fromSaved,presetPose,seatPose,type Pose} from './cameras'
import {MapTouch} from './gestures'
import {meets,Walker,type Solid} from './walker'
import {carSolids} from './doors'
import {doorsOf} from '../geometry/doors'
import {belts,beltSpeed,carried,liftAt,lifts,ridden,type Belt,type Lift} from './transit'
import type {Layout} from '../engine/layout'

const up=new Vector3(0,1,0)
export class Navigation{
 readonly perspective=new PerspectiveCamera(27,1,.1,9200)
 readonly ortho=new OrthographicCamera(-100,100,100,-100,.05,10000)
 controls:OrbitControls<PerspectiveCamera|OrthographicCamera>
 camera:PerspectiveCamera|OrthographicCamera=this.perspective
 aspect=1
 fit=true
 keys=new Set<string>()
 private stored?:Pose
 private priorArt?:Pose
 private priorVisit?:{pose:Pose;fit:boolean}
 private walkStart?:Pose
 private flight?:{path:Stop;elapsed:number;last?:number}
 private span=200
 private inside=false
 private walker=new Walker()
 /** The lifts and moving stairs of the design last walked in. */
 private transit?:{layout:Layout;lifts:Lift[];belts:Belt[];cars:Solid[]}
 private changed=false
 private shot=0;private shotAt?:number;private reduce=false
 private tween?:{origin:Pose;goal:Pose;start:number;duration:number}
 /** Metres a second the view keeps sliding at after a flick. */
 private glide?:Vector3
 private touch:MapTouch
 private detach=new AbortController()
 constructor(private canvas:HTMLCanvasElement,private model:StadiumModel,private wake:()=>void){
 this.controls=new OrbitControls<PerspectiveCamera|OrthographicCamera>(this.camera,canvas)
 // As in map apps: drag to move, right drag (or Ctrl, ⌘ or Shift with a drag) to turn and tilt, scroll toward the pointer.
 this.controls.mouseButtons={LEFT:MOUSE.PAN,MIDDLE:MOUSE.DOLLY,RIGHT:MOUSE.ROTATE}
 this.controls.screenSpacePanning=false
 this.controls.zoomToCursor=true
 // Touch is MapTouch's: one finger drags, two pinch, twist, pan and tilt.
 this.controls.touches={ONE:null,TWO:null}
 this.touch=new MapTouch(this.controls,()=>({width:canvas.clientWidth,height:canvas.clientHeight}))
 this.listen()
 this.controls.enableDamping=false
 this.controls.rotateSpeed=.71
 this.controls.panSpeed=.73;this.controls.zoomSpeed=1.045
 this.controls.minDistance=.36;this.controls.maxDistance=3250
 this.controls.minZoom=.18;this.controls.maxZoom=190
 this.controls.maxPolarAngle=Math.PI*.495
 this.controls.addEventListener('change',()=>{this.changed=true;wake()})
 this.controls.addEventListener('start',()=>{this.cancel();this.fit=false;wake()})
 this.controls.addEventListener('end',()=>wake())
 this.perspective.position.set(255,246,214)
 }
 cancel(){this.tween=undefined;this.glide=undefined}
 private listen(){
 const canvas=this.canvas,signal=this.detach.signal,controls=this.controls,touch=this.touch
 const at=(ev:PointerEvent)=>{const r=canvas.getBoundingClientRect();return [ev.clientX-r.left,ev.clientY-r.top] as const}
 canvas.addEventListener('pointerdown',ev=>{
 if(ev.pointerType!=='touch'||!controls.enabled)return
 if(!touch.active)controls.dispatchEvent({type:'start'})
 touch.down(ev.pointerId,...at(ev))
 },{signal})
 canvas.addEventListener('pointermove',ev=>{
 if(!touch.has(ev.pointerId))return
 if(!controls.enabled){touch.cancel();controls.dispatchEvent({type:'end'});return}
 if(touch.move(ev.pointerId,...at(ev),ev.timeStamp))controls.dispatchEvent({type:'change'})
 },{signal})
 const lift=(ev:PointerEvent)=>{
 if(!touch.has(ev.pointerId))return
 const fling=touch.up(ev.pointerId,ev.timeStamp)
 if(touch.active)return
 controls.dispatchEvent({type:'end'})
 if(fling&&ev.type==='pointerup'&&!this.reduce&&controls.enabled){this.glide=fling;this.wake()}
 }
 canvas.addEventListener('pointerup',lift,{signal})
 canvas.addEventListener('pointercancel',lift,{signal})
 }
 pose():Pose{
 return{position:this.camera.position.clone(),target:this.controls.target.clone(),fov:this.perspective.fov,zoom:this.camera.zoom,orthographic:this.camera===this.ortho}
 }
 private resizeOrtho(){
 Object.assign(this.ortho,{left:-this.span*this.aspect/2,right:this.span*this.aspect/2,top:this.span/2,bottom:-this.span/2})
 this.ortho.updateProjectionMatrix()
 }
 resize(aspect:number){
 this.aspect=aspect;this.perspective.aspect=aspect;this.perspective.updateProjectionMatrix();this.resizeOrtho()
 }
 apply(p:Pose){
 const camera=p.orthographic?this.ortho:this.perspective
 if(this.camera!==camera){this.camera=camera;this.controls.object=camera}
 this.perspective.fov=p.fov
 camera.position.copy(p.position)
 this.controls.target.copy(p.target)
 camera.zoom=p.zoom
 this.span=2*Math.tan(p.fov*Math.PI/360)*Math.max(1,p.position.distanceTo(p.target))
 this.resizeOrtho()
 this.perspective.updateProjectionMatrix()
 camera.lookAt(p.target);camera.updateMatrixWorld()
 this.walker.reset()
 this.wake()
 }
 go(p:Pose,animate=false,duration=480){
 this.cancel()
 const origin=this.pose()
 if(!animate||origin.orthographic!==p.orthographic||this.inside){this.apply(p);return}
 this.tween={origin,goal:p,start:performance.now(),duration}
 this.wake()
 }
 private turn(yaw:number,pitch:number){
 this.cancel()
 const c=this.camera
 const rot=new Euler().setFromQuaternion(c.quaternion,'YXZ')
 rot.y+=yaw;rot.x=clamp(rot.x+pitch,-1.53,1.53);rot.z=0
 c.quaternion.setFromEuler(rot)
 this.controls.target.copy(c.position).addScaledVector(c.getWorldDirection(new Vector3()),25)
 c.updateMatrixWorld();this.fit=false;this.wake()
 }
 look(dx:number,dy:number){this.turn(dx,dy)}
 zoom(f:number){
 this.cancel();this.fit=false
 const c=this.camera
 if(this.inside){
 this.perspective.fov=clamp(this.perspective.fov/f,21,101);this.perspective.updateProjectionMatrix()
 }else if(c===this.ortho){
 c.zoom=clamp(c.zoom*f,.11,220);c.updateProjectionMatrix()
 }else{
 const a=c.position.clone().sub(this.controls.target)
 const d=clamp(a.length()/f,.55,3300)
 c.position.copy(this.controls.target).addScaledVector(a.normalize(),d)
 this.controls.update()
 }
 this.wake()
 }
 orbit(dx:number,dy:number){
 this.fit=false;this.cancel()
 const c=this.camera
 const a=new Spherical().setFromVector3(c.position.clone().sub(this.controls.target))
 a.theta+=dx;a.phi=clamp(a.phi+dy,.0001,Math.PI*.494)
 c.position.setFromSpherical(a).add(this.controls.target)
 this.controls.update();this.wake()
 }
 pan(dx:number,dy:number){
 this.cancel();this.fit=false
 const c=this.camera
 const k=(c===this.ortho?this.span/c.zoom:2*c.position.distanceTo(this.controls.target)*Math.tan(this.perspective.fov*Math.PI/360))*.06
 const move=new Vector3(dx,dy,0).applyQuaternion(c.quaternion).multiplyScalar(k)
 c.position.add(move);this.controls.target.add(move)
 this.wake()
 }
 private walk(v:Vector3,e:Editor){
 const moved=this.walker.move([...this.model.items.filter(meets).map(i=>i.mesh),...this.ways(e).cars],this.camera.position,v,e.eye)
 this.controls.target.add(new Vector3(moved.x,moved.y,moved.z))
 }
 private ways({layout,project}:Editor){
 if(this.transit?.layout!==layout){
 const cars=carSolids(doorsOf(project,layout))
 this.transit={layout,lifts:lifts(layout),belts:belts(layout),cars:cars?[{geometry:cars,position:{x:0,y:0,z:0}}]:[]}
 }
 return this.transit
 }
 /** The height of a visitor's feet, who may be stooping under something. */
 private feet(eye:number){return this.camera.position.y-eye+this.walker.stoop}
 private onFoot(e:Editor){return this.inside&&this.camera===this.perspective&&(e.visit?e.visit.mode==='walking':e.tool==='Walk'||e.tour?.phase==='looking')}
 /** Take the lift a visitor is standing at up or down a floor. They face the way its doors open, in the car or out in front of it, wherever they were. */
 private ride(e:Editor,by:number){
 if(!this.onFoot(e))return
 const p=this.camera.position,here=liftAt(this.ways(e).lifts,p.x,this.feet(e.eye),p.z),to=here?.lift.stops[here.stop+Math.sign(by)]
 if(!here||!to)return
 const at=ridden(here.lift.stops[here.stop],to,p.x,p.z),position=new Vector3(at.x,to.y+e.eye,at.z)
 this.cancel()
 this.apply({position,target:new Vector3(at.x-to.nx*25,position.y,at.z-to.nz*25),fov:this.perspective.fov,orthographic:false,zoom:1})
 this.fit=false
 notify('Lift to floor '+(here.stop+Math.sign(by)+1)+' of '+here.lift.stops.length+'.')
 }
 /** Tell the page which lift a visitor has walked up to, if any. */
 private hail(e:Editor){
 const p=this.camera.position,at=this.onFoot(e)?liftAt(this.ways(e).lifts,p.x,this.feet(e.eye),p.z):undefined,shown=walkStore.getState().lift
 if(shown?.stop!==at?.stop||shown?.stops!==at?.lift.stops.length)walkStore.setState({lift:at&&{stop:at.stop,stops:at.lift.stops.length}})
 }
 /** Moving stairs carry whoever stands on them. True while someone is being carried. */
 private carry(e:Editor,delta:number){
 const p=this.camera.position,way=this.onFoot(e)&&carried(this.ways(e).belts,p.x,this.feet(e.eye),p.z)
 if(!way)return false
 this.walk(new Vector3(way.x,0,way.z).multiplyScalar(beltSpeed*delta),e)
 return true
 }
 move(x:number,y:number,z:number,e:Editor){
 const cam=this.camera
 this.cancel()
 const forward=cam.getWorldDirection(new Vector3())
 const right=new Vector3().crossVectors(forward,up).normalize()
 const walking=this.onFoot(e)
 if(walking){forward.y=0;forward.normalize()}
 const delta=right.multiplyScalar(x).addScaledVector(forward,z).addScaledVector(up,y)
 if(walking)this.walk(delta,e)
 else if(!e.visit&&e.tool==='Fly'){cam.position.add(delta);this.controls.target.add(delta)}
 this.wake()
 }
 sync(e:Editor,prev:Editor|undefined,reduce:boolean,resized:boolean,lift:number){
 const c=e.command,site=e.workspace==='Site preview'
 const changedProject=!prev||e.project.id!==prev.project.id
 const navigation=!prev||prev.tool!==e.tool||prev.workspace!==e.workspace||!!prev.tour!==!!e.tour
 const issued=c&&(!prev||prev.command!==c)
 const animate=!reduce&&!changedProject&&!resized&&prev?.explodeBy===e.explodeBy
 this.inside=roaming(e);this.reduce=reduce
 this.controls.enabled=!this.inside
 if(changedProject)this.stored=undefined
 if(prev&&e.workspace!==prev.workspace&&prev.workspace==='Design'&&!changedProject)this.stored=prev.view==='Mosaic'&&this.priorArt?this.priorArt:this.pose()
 const home=()=>framed(e.layout,e.project,this.aspect,{site,lift,fill:e.view==='Shape'?.88:1,fov:site?39:lift?18:27,orthographic:changedProject||navigation||issued&&c.type==='camera'?e.projection:this.camera===this.ortho,table:isTable(e),labels:isTable(e)&&e.labels&&!e.full&&this.canvas.clientWidth>725&&this.canvas.clientHeight>510})
 if(navigation)this.keys.clear()
 if(e.visit){
  this.visit(e,prev,issued?c:undefined,resized)
  return
 }
 if(prev?.visit){
  const restore=this.priorVisit
  this.priorVisit=undefined;this.flight=undefined;this.walkStart=undefined
  this.keys.clear();this.cancel()
  if(restore&&!changedProject&&!e.tour&&e.workspace==='Explore'&&prev.tool===e.tool){
   this.apply(restore.pose);this.fit=restore.fit
   return
  }
 }
 if(e.tour){
 this.follow(e,prev,issued?c:undefined)
 return
 }
 if(prev?.tour&&e.workspace==='Explore'&&e.tool==='Tour'){this.go(home());this.fit=true;return}
 if(e.view==='Mosaic'){
 this.controls.enabled=false
 const d=currentDeck(e)
 if(d){
 if(prev?.view!=='Mosaic')this.priorArt=this.pose()
 const at=sample(e.layout.plan,d.part,.5,edgeLerp(d.front,d.back,.5))
 const span=d.rows[d.rows.length>>1].path.length
 const distance=Math.max(14,Math.min(Math.hypot(at.x,at.z)*1.36,span*.91/Math.max(1,this.aspect*.67)))
 const fov=clamp(360/Math.PI*Math.atan(Math.max(span*1.02/this.aspect,d.back.y0-d.front.y0+13)/(distance*2)),30,95)
 const position=new Vector3(at.x-at.nx*distance,Math.max(1.67,d.front.y0*.36),at.z-at.nz*distance)
 this.cancel()
 if(resized||prev?.view!=='Mosaic'||e.selected!==prev?.selected||e.layout!==prev?.layout)this.apply({position,target:new Vector3(at.x,at.y,at.z),fov,orthographic:false,zoom:1})
 this.fit=false
 }
 return
 }
 if(prev?.view==='Mosaic'&&this.priorArt&&!changedProject){
 this.apply(this.priorArt)
 this.priorArt=undefined
 if(!issued)return
 }
 if(prev&&!changedProject&&e.workspace==='Design'&&prev.workspace!=='Design'&&this.stored){
 this.go(this.stored,animate);this.stored=undefined;this.fit=false;return
 }
 if(this.inside&&e.tool==='Seat'&&e.seat&&(navigation||issued&&c.type==='aim'||e.seat!==prev?.seat||prev?.layout!==e.layout||prev?.seatHeight!==e.seatHeight)){
 const pose=seatPose(e.project,e.layout,e.seat,e.seatHeight)
 if(pose){this.go(pose);this.fit=false;return}
 }
 if(changedProject||resized&&this.fit&&!issued){this.go(home());this.fit=true;return}
 
 if(prev&&e.eye!==prev.eye&&e.tool==='Walk'){
 this.camera.position.y+=e.eye-prev.eye
 this.controls.target.y+=e.eye-prev.eye
 }
 if(!c||!issued)return
 const {type,x=0,y=0,z=0}=c
 if(type==='fit'||type==='site'){this.go(home(),animate&&!navigation);this.fit=true}
 if(type==='camera'&&c.name){
 const pose=c.name==='Aerial'?home():presetPose(c.name,e.project,e.layout,this.aspect,site,lift)
 if(e.tool==='Walk')pose.position.y+=e.eye-1.7
 this.go(pose,animate&&!navigation);this.fit=c.name==='Aerial'
 }
 if(type==='restore'&&c.camera){this.go(fromSaved(c.camera),animate);this.fit=false}
 if(type==='projection'){
 const pose=this.pose(),zoom=pose.zoom
 pose.orthographic=!pose.orthographic;pose.zoom=1
 if(!pose.orthographic)pose.position.sub(pose.target).divideScalar(zoom).add(pose.target)
 this.go(pose)
 }
 if(type==='focus'){
 const {center,radius}=boundsFor(this.model.items,e.selected)
 if(radius<.01){this.go(home(),animate);return}
 const pose=this.pose()
 const axis=pose.position.clone().sub(pose.target).normalize()
 const dist=radius*1.17/Math.sin(pose.fov*Math.PI/360)/Math.min(1,this.aspect)
 pose.target.copy(center);pose.position.copy(center).addScaledVector(axis,dist);pose.zoom=1
 this.go(pose,animate);this.fit=false
 }
 if(type==='fov'&&this.camera===this.perspective){
 this.cancel();this.perspective.fov=clamp(x,12,110);this.perspective.updateProjectionMatrix();this.fit=false
 }
 if(type==='zoom')this.zoom(x)
 if(type==='rotate')this.orbit(x,y)
 if(type==='look')this.look(x,y)
 if(type==='pan')this.pan(x,y)
 if(type==='move')this.move(x,y,z,e)
 if(type==='ride')this.ride(e,y)
 }
 /** The visitor borrows the same camera, including its lens and orbit target. */
 private visit(e:Editor,prev:Editor|undefined,c:Editor['command'],resized:boolean){
  const v=e.visit!,was=prev?.visit,changed=!was||v.take!==was.take
  if(!was)this.priorVisit={pose:this.pose(),fit:this.fit}
  if(changed){this.keys.clear();this.cancel();this.fit=false}
  // A measured roof may completely span the field. Offer the direct route
  // from the outset and recheck on takeoff in case the scene has changed.
  if(v.plan.flight&&(changed||resized)&&v.mode==='view'&&(v.place==='gate'||v.place==='field')){
   const blocked=!flightClear(arrival(e.project,e.layout,v.plan.gate!,this.aspect,this.model.items),this.aspect,this.model.items)
   if(blocked!==!!v.blocked)changeVisit({blocked})
  }
  if(v.mode==='flight'){
   if(changed||resized||this.reduce){
    const path=arrival(e.project,e.layout,v.plan.gate!,this.aspect,this.model.items)
    const safe=!this.reduce&&flightClear(path,this.aspect,this.model.items)
    if(!safe){
     this.flight=undefined
     landVisit(false)
     if(!this.reduce)notify('Taking you straight to the '+v.plan.names.field.toLowerCase()+'. The flight path is obstructed.')
     return
    }
    this.flight={path,elapsed:changed?0:this.flight?.elapsed??0}
   }
   return
  }
  this.flight=undefined
  if(v.mode==='walking'){
   if(changed){
    this.walkStart=this.pose()
    const pose=this.pose(),room=visitRoom(v)??visitSuite(v)?.room
    const floor=room?room.floor:v.place==='field'?0:pose.position.y-(v.place==='gate'?v.plan.gate!.streetEye!:1.66)
    const rise=floor+e.eye-pose.position.y
    pose.position.y+=rise;pose.target.y+=rise
    this.apply(pose)
   }
   if(c?.type==='move')this.move(c.x??0,c.y??0,c.z??0,e)
   if(c?.type==='ride')this.ride(e,c.y??0)
  }else if(changed||resized&&(v.place==='overview'||cutOpen(v)||v.place==='balcony'&&v.mode==='view')){
   const back=was?.mode==='walking'&&was.place===v.place&&was.beforeWalk===v.mode&&this.walkStart
   this.apply(back||visitPose(e.project,e.layout,v,this.aspect,e.seatHeight,e.eye,{items:this.model.items,height:this.canvas.clientHeight}))
   this.walkStart=undefined
  }
  if(c?.type==='look')this.look(c.x??0,c.y??0)
  if(c?.type==='zoom')this.zoom(c.x??1)
 }
 private visiting(e:Editor,time:number){
  const f=this.flight,v=e.visit!
  if(f){
   if(f.last!==undefined)f.elapsed+=clamp(time-f.last,0,150)
   f.last=time
   const k=Math.min(1,f.elapsed/6700)
   this.apply(tourPose(f.path,k*k*(3-2*k),this.aspect))
   if(k===1)landVisit()
  }
  const room=visitRoom(v)??visitSuite(v)?.room
  const at=room&&cutOpen(v)?room.center:this.camera.position
  this.locate(f?Math.min(1,f.elapsed/6700):0,at)
  return !!f
 }
 /** Mark the map with where the camera is and the way it faces. */
 private locate(share:number,at=this.camera.position){
 const g=this.camera.getWorldDirection(new Vector3()),heading=Math.atan2(g.x,-g.z)*180/Math.PI,was=tourClock.getState()
 if(was.share!==share||was.x!==at.x||was.z!==at.z||was.heading!==heading)tourClock.setState({share,x:at.x,z:at.z,heading})
 }
 /** Put the camera on the tour's current stop. A new take or a changed design sets it again. */
 private follow(e:Editor,prev:Editor|undefined,c?:Editor['command']){
 const tour=e.tour!,was=prev?.tour,stop=tourStop(e)!
 if(was?.stop!==tour.stop||was.take!==tour.take&&was.phase!=='looking')this.shot=tour.phase==='playing'&&!this.reduce?0:stop.hold*stopSeconds
 if(!was||was.take!==tour.take||was.phase!==tour.phase||prev.layout!==e.layout)this.shotAt=undefined
 if(!was||was.take!==tour.take||prev.layout!==e.layout){
 this.cancel();this.keys.clear();this.fit=false
 if(tour.phase!=='looking')this.frame(e)
 }
 if(tour.phase!=='looking'||!c)return
 if(c.type==='move')this.move(c.x??0,c.y??0,c.z??0,e)
 if(c.type==='ride')this.ride(e,c.y??0)
 if(c.type==='look')this.look(c.x??0,c.y??0)
 if(c.type==='zoom')this.zoom(c.x??1)
 }
 private frame(e:Editor){
 const stop=tourStop(e)!,share=clamp(this.shot/stopSeconds,0,1)
 this.apply(tourPose(stop,this.reduce?stop.hold:share,this.aspect))
 }
 /** Play the stop in real time. Time spent in a hidden tab or building the next scene does not count. */
 private play(e:Editor,time:number){
 const playing=e.tour!.phase==='playing'&&!e.dialog
 if(playing){
 this.shot+=this.shotAt===undefined?0:Math.min(.5,(time-this.shotAt)/1000);this.shotAt=time
 this.frame(e)
 }else this.shotAt=undefined
 this.locate(clamp(this.shot/stopSeconds,0,1))
 if(playing&&this.shot>=stopSeconds)finishStop()
 return playing
 }
 tick(e:Editor,delta:number,time:number){
 const changed=this.changed
 this.changed=false
 if(this.tween){
 const {start,duration,origin,goal}=this.tween
 const f=clamp((time-start)/duration,0,1)
 const ease=f*f*(3-2*f)
 const pos=origin.position.clone().lerp(goal.position,ease)
 const target=origin.target.clone().lerp(goal.target,ease)
 this.apply({position:pos,target,fov:MathUtils.lerp(origin.fov,goal.fov,ease),orthographic:goal.orthographic,zoom:MathUtils.lerp(origin.zoom,goal.zoom,ease)})
 if(f===1)this.tween=undefined
 }
 if(this.glide){
 const step=this.glide.clone().multiplyScalar(delta)
 this.camera.position.add(step);this.controls.target.add(step)
 this.glide.multiplyScalar(Math.exp(-delta*4.2))
 if(this.inside||!this.controls.enabled||this.glide.length()<this.viewWidth*.02)this.glide=undefined
 this.changed=true
 }
 if(this.inside&&this.keys.size){
 const down=(key:string)=>Number(this.keys.has(key))
 const rate=delta*(e.visit?Math.min(3,e.speed):e.speed)*(this.keys.has('shift')?2.5:1)
 const x=(down('d')-down('a'))*rate,y=(down('e')-down('q'))*rate,z=(down('w')-down('s'))*rate
 if(x||y||z)this.move(x,y,z,e)
 }
 const carried=this.carry(e,delta)
 this.hail(e)
 const touring=e.visit?this.visiting(e,time):!!e.tour&&this.play(e,time)
 if(this.inside&&!e.visit&&!e.tour)this.locate(0)
 const near=this.inside?interiorNear:clamp(this.camera.position.distanceTo(this.controls.target)/236,.05,4)
 if(Math.abs(this.camera.near-near)>.001){this.camera.near=near;this.camera.updateProjectionMatrix()}
 this.camera.updateMatrixWorld()
 return !!this.tween||changed||touring||carried||this.keys.size>0
 }
 get heading(){return Math.atan2(this.camera.matrixWorld.elements[8],this.camera.matrixWorld.elements[10])*180/Math.PI}
 get viewWidth(){
 return this.aspect*(this.camera===this.ortho?this.span/this.ortho.zoom:2*Math.tan(this.perspective.fov*Math.PI/360)*this.perspective.position.distanceTo(this.controls.target))
 }
 dispose(){this.detach.abort();this.controls.dispose()}
}
