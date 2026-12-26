import {Vector3,type PerspectiveCamera} from 'three'
import type {StadiumModel} from '../../src/render/model'
import {Walker,meets} from '../../src/render/walker'

// Enter from the camera's actual footprint. Movement uses the editor's floor,
// step and obstacle checks. The preset has a level pitch and a level club.
export function walkFrom(model:StadiumModel,camera:PerspectiveCamera,canvas:HTMLCanvasElement,eyeAt:number,draw:()=>void) {
  const walker=new Walker()
  const solids=model.items.filter(meets).map(i=>i.mesh)
  const position=camera.position.clone()
  position.y=eyeAt+1.68
  const facing=camera.getWorldDirection(new Vector3())
  let yaw=Math.atan2(facing.x,facing.z),pitch=Math.asin(facing.y)
  const target=new Vector3()
  function aim() {
    target.set(Math.sin(yaw),Math.tan(pitch),Math.cos(yaw)).add(position)
  }
  aim()
  function step(forward:number,side:number){
    const x=Math.sin(yaw),z=Math.cos(yaw)
    walker.move(solids,position,{x:x*forward-z*side,z:z*forward+x*side},1.68)
    aim();draw()
  }
  const controller=new AbortController(),options={signal:controller.signal}
  let drag:PointerEvent|undefined,raf=0,prev=0
  canvas.style.cursor='grab'
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    drag=e;canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing'
  },options)
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.pointerId!==e.pointerId)return
    yaw+=(e.clientX-drag.clientX)*.005
    pitch=Math.min(1.4,Math.max(-1.4,pitch+(e.clientY-drag.clientY)*.005))
    drag=e;aim();draw()
  },options)
  canvas.addEventListener('lostpointercapture',()=>{drag=undefined;canvas.style.cursor='grab'},options)
  const keys=new Set<string>()
  const axis=(k:string,a:string)=>Number(keys.has(k)||keys.has(a))
  function move(now:number) {
    if(!keys.size){raf=0;return}
    const dist=Math.max(0,Math.min(.1,(now-prev)*.001))*2.6
    const f=axis('w','arrowup')-axis('s','arrowdown'),r=axis('d','arrowright')-axis('a','arrowleft')
    const scale=dist/Math.max(1,Math.hypot(f,r))
    if(f||r)step(f*scale,r*scale)
    prev=now;raf=requestAnimationFrame(move)
  }
  window.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase()
    if(e.metaKey||e.altKey||e.ctrlKey||!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return
    e.preventDefault();keys.add(k)
    if(!raf){prev=performance.now()-16;move(performance.now())}
  },options)
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),options)
  window.addEventListener('blur',()=>keys.clear(),options)
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-step]')){
    const [f,r]=button.dataset.step!.split(',').map(Number)
    button.addEventListener('click',()=>step(f*.7,r*.7),options)
  }
  return {
    pose:{position,target,fov:camera.fov},
    dispose(){controller.abort();cancelAnimationFrame(raf);canvas.style.cursor=''},
  }
}
