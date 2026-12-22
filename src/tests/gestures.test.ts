import {describe,expect,it} from 'vitest'
import {OrthographicCamera,PerspectiveCamera,Spherical,Vector3} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {MapTouch,slop,twistLock} from '../render/gestures'

const width=400,height=800
function rig(position=new Vector3(60,180,140),ortho=false){
 const camera=ortho?new OrthographicCamera(-100,100,200,-200,.1,5000):new PerspectiveCamera(39,width/height,.1,9000)
 camera.position.copy(position)
 const controls=new OrbitControls(camera)
 Object.assign(controls,{minDistance:.36,maxDistance:3250,minZoom:.18,maxZoom:190,maxPolarAngle:Math.PI*.495})
 controls.target.set(0,4,0);controls.update()
 return {camera,controls,touch:new MapTouch(controls,()=>({width,height}))}
}
/** Where a point in the world shows on the canvas, in pixels. */
function screen(camera:PerspectiveCamera|OrthographicCamera,p:Vector3){
 camera.updateMatrixWorld()
 const v=p.clone().project(camera)
 return {x:(v.x+1)/2*width,y:(1-v.y)/2*height}
}
/** The ground at the orbit target's height under a canvas point. */
function ground(camera:PerspectiveCamera|OrthographicCamera,x:number,y:number,level=4){
 camera.updateMatrixWorld()
 const near=new Vector3(x/width*2-1,1-y/height*2,-1).unproject(camera),far=new Vector3(x/width*2-1,1-y/height*2,1).unproject(camera)
 return near.clone().lerp(far,(level-near.y)/(far.y-near.y))
}
/** Moves fingers from their first points to their last in even steps. */
function slide(touch:MapTouch,from:[number,number][],to:[number,number][],steps=12,t0=0){
 from.forEach(([x,y],id)=>touch.down(id,x,y))
 for(let s=1;s<=steps;s++)from.forEach(([x,y],id)=>touch.move(id,x+(to[id][0]-x)*s/steps,y+(to[id][1]-y)*s/steps,t0+s*16))
}
const heading=(c:PerspectiveCamera|OrthographicCamera,target:Vector3)=>new Spherical().setFromVector3(c.position.clone().sub(target)).theta

describe('map gestures',()=>{
 it('drags the ground under one finger',()=>{
 for(const ortho of [false,true]){
 const {camera,touch}=rig(undefined,ortho)
 const held=ground(camera,150,500)
 slide(touch,[[150,500]],[[260,380]])
 const now=screen(camera,held)
 expect(now.x).toBeCloseTo(260,1);expect(now.y).toBeCloseTo(380,1)
 }
 })
 it('leaves the view alone for a tap',()=>{
 const {camera,touch}=rig(),before=camera.position.clone()
 touch.down(0,200,400)
 expect(touch.move(0,200+slop-1,400,16)).toBe(false)
 touch.up(0,32)
 expect(camera.position.distanceTo(before)).toBe(0)
 })
 it('zooms about the point between two fingers',()=>{
 for(const ortho of [false,true]){
 const {camera,controls,touch}=rig(undefined,ortho)
 const centre=ground(camera,200,450),distance=camera.position.distanceTo(controls.target),zoom=camera.zoom
 slide(touch,[[150,450],[250,450]],[[100,450],[300,450]])
 const now=screen(camera,centre)
 expect(now.x).toBeCloseTo(200,1);expect(now.y).toBeCloseTo(450,1)
 if(ortho)expect(camera.zoom/zoom).toBeCloseTo(2,3)
 else expect(distance/camera.position.distanceTo(controls.target)).toBeCloseTo(2,3)
 }
 })
 it('turns the ground with a twist, the way the fingers turn',()=>{
 const {camera,controls,touch}=rig(new Vector3(0,300,1))
 const a=ground(camera,140,400),b=ground(camera,260,400)
 const turn=.7,r=60
 slide(touch,[[140,400],[260,400]],[[200-r*Math.cos(turn),400-r*Math.sin(turn)],[200+r*Math.cos(turn),400+r*Math.sin(turn)]],20)
 const pa=screen(camera,a),pb=screen(camera,b)
 // A clockwise twist on the screen turns the line between the grabbed points clockwise too.
 expect(Math.atan2(pb.y-pa.y,pb.x-pa.x)).toBeCloseTo(turn-twistLock,2)
 expect(heading(camera,controls.target)).not.toBeCloseTo(0,2)
 })
 it('does not turn for a small twist during a pinch',()=>{
 const {camera,controls,touch}=rig(),before=heading(camera,controls.target)
 const turn=twistLock*.7,r=90
 slide(touch,[[150,400],[250,400]],[[200-r*Math.cos(turn),400-r*Math.sin(turn)],[200+r*Math.cos(turn),400+r*Math.sin(turn)]])
 expect(heading(camera,controls.target)).toBeCloseTo(before,6)
 })
 it('tilts toward the horizon when two fingers slide up together',()=>{
 const {camera,controls,touch}=rig()
 const polar=()=>new Spherical().setFromVector3(camera.position.clone().sub(controls.target)).phi
 const before=polar(),theta=heading(camera,controls.target),target=controls.target.clone()
 slide(touch,[[140,500],[260,500]],[[140,380],[260,380]])
 expect(polar()).toBeGreaterThan(before+.3)
 expect(heading(camera,controls.target)).toBeCloseTo(theta,6)
 expect(controls.target.distanceTo(target)).toBeLessThan(1e-9)
 touch.up(0,400);touch.up(1,400)
 slide(touch,[[140,380],[260,380]],[[140,700],[260,700]],12,500)
 expect(polar()).toBeLessThan(.05)
 })
 it('glides on after a quick flick but not after a slow drag',()=>{
 const quick=rig()
 slide(quick.touch,[[200,600]],[[200,300]],6)
 expect(quick.touch.up(0,6*16+5)?.length()).toBeGreaterThan(0)
 const slow=rig()
 slide(slow.touch,[[200,600]],[[200,580]],12)
 expect(slow.touch.up(0,12*16+5)).toBeUndefined()
 })
 it('starts over when a finger lifts mid gesture',()=>{
 const {camera,touch}=rig()
 slide(touch,[[150,450],[250,450]],[[120,450],[280,450]])
 touch.up(1,300)
 const held=ground(camera,120,450)
 touch.move(0,150,420,316);touch.move(0,180,380,332)
 const now=screen(camera,held)
 expect(now.x).toBeCloseTo(180,1);expect(now.y).toBeCloseTo(380,1)
 })
})
