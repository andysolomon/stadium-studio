import {Vector2, type Plane} from 'three'
import {lookAround,stepTour} from '../app/tour'
import {adjustSeat,changeVisit,sitBalcony,sitBowl} from '../app/visit'
import type {VisitDetail} from './visit-detail'
import {active,roaming as free,changeTool,command,contextMenu,current,selectPick,set,stepSeat,editorStore,type Editor, type Pick} from '../app/store'
import type {Navigation} from './navigation'
import type {StadiumModel} from './model'
import {pickAt} from './picking'

export function inputs(canvas:HTMLCanvasElement,nav:Navigation,model:StadiumModel,wake:()=>void,planes:()=>Plane[],hover:(k?:Pick)=>void,detail?:VisitDetail){
 const detach=new AbortController(),signal=detach.signal
 let press:{x:number;y:number;pointer:number;button:number}|undefined
 const pointers=new Map<number,{x:number;y:number}>()
 let lastHover=0,hoverFrame=0
 const screenPoint=(x:number,y:number)=>{
 const r=canvas.getBoundingClientRect()
 return new Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height)
 }
 const pick=(x:number,y:number,e:Editor,hover=false)=>pickAt(model,e.project,e.layout,nav.camera,screenPoint(x,y),e.workspace==='Explore'?'Seat':e.filter,planes(),hover,!!e.visit)
 const chair=(x:number,y:number,v:NonNullable<Editor['visit']>)=>{
  const hit=detail?.pick(nav.camera,screenPoint(x,y),planes())
  if(v.mode!=='suite'||hit?.suite===v.suite)return hit
 }
 const distance=()=>{
 const [a,b]=pointers.values()
 return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0
 }
 canvas.addEventListener('pointerdown',ev=>{
 if(current().visit?.panel)changeVisit({panel:undefined})
 const {clientX:x,clientY:y,pointerId,button}=ev
 pointers.set(pointerId,{x,y})
 press=pointers.size===1?{x,y,pointer:pointerId,button}:undefined
 cancelAnimationFrame(hoverFrame);hover()
 canvas.focus({preventScroll:true})
 if(free(current()))canvas.setPointerCapture(pointerId)
 },{signal})
 canvas.addEventListener('pointermove',ev=>{
 const e=current(),{clientX:x,clientY:y,pointerId}=ev
 const before=pointers.get(pointerId)
 if(before){
 const last=distance()
 pointers.set(pointerId,{x,y})
 if(press&&Math.hypot(press.x-x,press.y-y)>5)press=undefined
 if(free(e)&&e.visit?.mode!=='flight'&&!e.visit?.comparing){
 if(e.visit&&press)return
 if(e.tour){if(press)return;lookAround()}
 if(pointers.size===1)nav.look((before.x-x)*.0046,(before.y-y)*.0046)
 else if(last>3)nav.zoom(distance()/last)
 }
 return
 }
 if(e.visit?.place==='balcony'&&(e.visit.mode==='view'||e.visit.mode==='suite')&&ev.pointerType==='mouse'&&!ev.buttons){
  cancelAnimationFrame(hoverFrame)
  hoverFrame=requestAnimationFrame(()=>{
   const v=current().visit
   if(pointers.size||v?.place!=='balcony'||v.mode!=='view'&&v.mode!=='suite')return
   const hit=chair(x,y,v)
   canvas.style.cursor=hit?'pointer':'grab'
   if(hit&&(v.suite!==hit.suite||v.chair!==hit.chair||v.row!==hit.row))changeVisit(hit)
  })
  return
 }
 if(ev.pointerType!=='mouse'||ev.buttons||e.workspace!=='Design'||e.view==='Shape'||e.context||ev.timeStamp-lastHover<85)return
 lastHover=ev.timeStamp
 cancelAnimationFrame(hoverFrame)
 hoverFrame=requestAnimationFrame(()=>{
 if(pointers.size)return
 const hit=pick(x,y,e,true)
 canvas.style.cursor=hit?'pointer':'grab'
 hover(hit&&active(e)!==hit.target?hit:undefined)
 })
 },{signal})
 canvas.addEventListener('pointerup',ev=>{
 pointers.delete(ev.pointerId)
 const e=current()
 if(!press||e.workspace==='Site preview'||e.view==='Shape'||e.context||e.tool==='Tour'&&!e.visit)return
 const {x,y,pointer,button}=press;press=undefined
 if(ev.pointerId!==pointer||Math.hypot(x-ev.clientX,y-ev.clientY)>5||button===1)return
 if(e.visit){
  if(button!==0)return
  if(e.visit.place==='balcony'&&(e.visit.mode==='view'||e.visit.mode==='suite')){
   const hit=chair(x,y,e.visit)
   if(hit)sitBalcony(hit.row,hit.chair,hit.suite)
  }else if(e.visit.place==='overview'){
   const seat=pick(x,y,e)?.seat
   if(seat)sitBowl(seat)
  }
  return
 }
 if(free(e)&&!e.selecting)return
 const hit=pick(x,y,e)
 if(hit){
 selectPick(hit,ev.shiftKey||ev.metaKey)
 if(e.workspace==='Explore'&&hit.seat)changeTool('Seat')
 if(button===2)contextMenu(x,y)
 }else if(!button&&e.workspace==='Design')set({selected:['root'],seat:undefined})
 },{signal})
 canvas.addEventListener('pointercancel',ev=>{press=undefined;pointers.delete(ev.pointerId)},{signal})
 canvas.addEventListener('pointerleave',()=>{cancelAnimationFrame(hoverFrame);hover();canvas.style.cursor=''},{signal})
 canvas.addEventListener('contextmenu',ev=>ev.preventDefault(),{signal})
 canvas.addEventListener('dblclick',()=>{if(current().workspace==='Design')command(current().view==='Shape'?'fit':'focus')},{signal})
 canvas.addEventListener('wheel',ev=>{if(free(current())){ev.preventDefault();if(current().visit?.mode==='flight'||current().visit?.comparing)return;lookAround();nav.zoom(Math.exp(-ev.deltaY*.0013))}},{signal,passive:false})
 canvas.addEventListener('keydown',ev=>{
 const e=current(),k=ev.key.toLowerCase()
 if(ev.altKey||ev.ctrlKey||ev.metaKey)return
 if(e.visit){
  if(k==='contextmenu'||k==='f10'||e.visit.mode==='flight'||e.visit.comparing)return
  if(ev.shiftKey&&['arrowleft','arrowright'].includes(k)){
   adjustSeat('index',k==='arrowleft'?-1:1);ev.preventDefault();ev.stopPropagation();return
  }
  if(e.visit.mode!=='walking'&&['w','a','s','d','q','e','shift','pageup','pagedown'].includes(k))return
 }
 // Until the visitor takes the camera, the arrows change stops.
 if(e.tour&&e.tour.phase!=='looking'){
 if(k==='arrowright'||k==='arrowleft'){ev.preventDefault();ev.stopPropagation();stepTour(k==='arrowright'?1:-1);return}
 if(['w','a','s','d'].includes(k))lookAround()
 else if(k!=='contextmenu')return
 }
 if(e.tour&&(k==='contextmenu'||k==='f10'))return
 if(free(e)&&(e.visit||e.tool!=='Seat')&&['w','a','s','d','q','e','shift'].includes(k)){
 nav.keys.add(k);wake();ev.preventDefault();ev.stopPropagation();return
 }
 // At a lift, Page Up and Page Down ride it.
 if(free(e)&&(k==='pageup'||k==='pagedown')){command('ride',{y:k==='pageup'?1:-1});ev.preventDefault();ev.stopPropagation();return}
 const x=Number(k==='arrowright')-Number(k==='arrowleft'),y=Number(k==='arrowup')-Number(k==='arrowdown')
 if(x||y){
 ev.preventDefault();ev.stopPropagation()
 if(free(e)){
 if(!e.visit&&e.tool==='Seat'&&ev.shiftKey)stepSeat(x?'index':'row',x||y)
 else nav.look(-x*.127,y*.105)
 }else if(ev.shiftKey)nav.pan(x,y)
 else nav.orbit(x*.126,-y*.12)
 }
 if(e.view!=='Shape'&&(k==='contextmenu'||k==='f10'&&ev.shiftKey)){
 ev.preventDefault()
 const r=canvas.getBoundingClientRect();contextMenu(r.x+r.width*.5,r.y+r.height*.45)
 }
 },{signal})
 const clear=()=>{nav.keys.clear();pointers.clear();press=undefined}
 canvas.addEventListener('blur',clear,{signal})
 window.addEventListener('keyup',ev=>nav.keys.delete(ev.key.toLowerCase()),{signal})
 window.addEventListener('blur',clear,{signal})
 const un=editorStore.subscribe((e,t)=>{
 if(e.view!==t.view||e.workspace!==t.workspace||e.dialog||e.visit?.take!==t.visit?.take){
  clear();cancelAnimationFrame(hoverFrame);canvas.style.cursor=''
 }
 })
 return()=>{detach.abort();cancelAnimationFrame(hoverFrame);un()}
}
