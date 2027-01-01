/** The leaves of the doors: their two models, where each hangs, and how they give way to someone who comes to them. */
import type {BufferGeometry} from 'three'
import {carAt,carBoxes,leafAt,leafOf,pushed,swing,type Door} from '../geometry/doors'
import {rgb,Surface,V} from '../geometry/surface'

/** A leaf a metre wide and a metre tall, hung from its left edge: the slab, in the door's own colour. */
export function leafModel():BufferGeometry{
 const s=new Surface()
 s.prism(V(.5,.5,0),V(1,0,0),V(0,.994,0),V(0,0,swing.thick),'#ffffff')
 return s.finish()
}
/** What is fixed to it: a window to see who is coming, a bar to push and a plate to kick, on both faces. */
export function fittingsModel():BufferGeometry{
 const s=new Surface()
 for(const side of [-1,1]){
  const z=side*(swing.thick/2+.004)
  s.prism(V(.78,.73,z),V(.2,0,0),V(0,.28,0),V(0,0,.008),'#22282c');s.prism(V(.78,.73,z+side*.002),V(.16,0,0),V(0,.26,0),V(0,0,.01),'#dfeaf0')
  s.prism(V(.5,.44,z+side*.03),V(.8,0,0),V(0,.022,0),V(0,0,.03),'#c9ced1')
  s.prism(V(.5,.07,z),V(.94,0,0),V(0,.12,0),V(0,0,.006),'#aeb5b9')
 }
 return s.finish()
}
/** A lift car, its front at the front of the shaft: what is solid in it, or what is lit. */
export function carModel(lit:boolean):BufferGeometry{
 const s=new Surface()
 for(const b of carBoxes)if(!!b.lit===lit)s.prism(V(b.x,b.y+b.dy/2,b.z),V(b.dx,0,0),V(0,b.dy,0),V(0,0,b.dz),b.tone)
 return s.finish()
}
/** The cars of a design as a visitor on foot meets them: a floor and three walls behind every lift door, at every stop, as the car is there for whoever comes. */
export function carSolids(doors:Door[]):BufferGeometry|undefined{
 const s=new Surface(),lifts=doors.filter(d=>d.slide)
 for(const d of lifts){
  const c=carAt(d)
  for(const b of carBoxes)if(b.solid)s.prism(V(c.x+c.ax*b.x+c.nx*b.z,c.y+b.y+b.dy/2,c.z+c.az*b.x+c.nz*b.z),V(c.ax*b.dx,0,c.az*b.dx),V(0,b.dy,0),V(c.nx*b.dz,0,c.nz*b.dz),b.tone)
 }
 return lifts.length?s.finish():undefined
}
/** The leaves of a deck's doors as rows of numbers for the graphics card, moved as the doors swing. */
export class Hung{
 readonly leaves:{door:number;i:number}[]
 readonly matrices:Float32Array
 readonly colors:Float32Array
 readonly plain:Float32Array
 /** Where the lift cars are, behind doors that slide. */
 readonly cars?:Float32Array
 private angles:number[]
 private wide:number[]
 constructor(readonly doors:Door[]){
  this.leaves=doors.flatMap((d,door)=>Array.from({length:d.leaves},(_,i)=>({door,i})))
  this.matrices=new Float32Array(this.leaves.length*16);this.colors=new Float32Array(this.leaves.length*3);this.plain=new Float32Array(this.leaves.length*3).fill(1)
  this.angles=doors.map(()=>0);this.wide=this.leaves.map(({door,i})=>leafOf(doors[door],i).wide)
  if(doors.some(d=>d.slide))this.cars=new Float32Array(doors.length*16)
  for(const [n,{door}] of this.leaves.entries()){const c=rgb(doors[door].tone);this.colors.set([c.r,c.g,c.b],n*3)}
  this.set()
 }
 private set(){
  for(const [n,{door,i}] of this.leaves.entries()){
   const d=this.doors[door],f=leafAt(d,i,this.angles[door]),w=this.wide[n]
   this.matrices.set([f.ax*w,0,f.az*w,0, 0,d.high,0,0, -f.az,0,f.ax,0, f.x,f.y,f.z,1],n*16)
  }
  // The car is there when its doors are open, and the shaft is clear when they are shut.
  if(this.cars)for(const [n,d] of this.doors.entries()){
   const c=carAt(d),k=this.angles[n]?1:0
   this.cars.set([c.ax*k,0,c.az*k,0, 0,k,0,0, c.nx*k,0,c.nz*k,0, c.x,c.y,c.z,1],n*16)
  }
 }
 /** Turn every door toward where it should be for someone whose feet are here. Says whether anything moved. */
 step(x:number,feet:number,z:number,seconds:number){
  let moved=false
  for(const [i,d] of this.doors.entries()){
   const from=this.angles[i],to=pushed(d,x,feet,z,from)
   if(from===to)continue
   const next=from+(to-from)*(1-Math.exp(-swing.rate*seconds))
   this.angles[i]=Math.abs(to-next)<.004?to:next;moved=true
  }
  if(moved)this.set()
  return moved
 }
}
