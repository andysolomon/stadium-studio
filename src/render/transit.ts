/**
 * What carries a visitor between levels without their walking: the lifts, which are ridden from door to door, and the
 * escalators, whose steps take whoever stands on them. Both are read from the layout, where the drawing gets them too.
 */
import type {Layout} from '../engine/layout'
import {escalatorPlan,flight} from '../engine/circulation'
import {bayFrame} from '../geometry/interiors'
import {machine} from '../geometry/stairs'
import {Sweep} from '../geometry/surface'

/** Where someone stands to take a car: a pace in front of its door, with the way into the car. */
export type Stop={x:number;y:number;z:number;nx:number;nz:number}
/** One car and the floors it opens on, lowest first. */
export type Lift={key:string;stops:Stop[]}
/** How far in front of a lift door its passenger stands, how near to that someone has to be to call it, and how deep the car behind it is. */
export const door={stand:.9,reach:1.5,deep:2.3}

export function lifts(l:Layout){
 const storeys:{part:string;key:string;low:Stop;high:Stop}[]=[]
 for(const d of l.decks){
  const w=l.walks[d.key],s=new Sweep(l.plan,d.part)
  for(const b of w?.bays??[]){
   if(b.kind!=='lift'||b.first===undefined)continue
   const f=bayFrame(s,w,b),n=Math.max(1,Math.round(b.units))
   for(const [i,u] of f.along(n).entries()){
    const at=(y:number):Stop=>{
     const p=f.point(u,-door.stand,y),q=f.point(u,1,y),k=Math.hypot(q.x-p.x,q.z-p.z)||1
     return{x:p.x,y:p.y,z:p.z,nx:(q.x-p.x)/k,nz:(q.z-p.z)/k}
    }
    // Each storey has the door at its foot. The one a shaft ends on has the door at its head too.
    storeys.push({part:d.part,key:d.part+' lift '+b.at.toFixed(3)+' #'+(i+1),low:at(-b.rise),high:at(0)})
   }
  }
 }
 const cars:(Lift&{part:string})[]=[]
 for(const s of storeys.sort((a,b)=>a.low.y-b.low.y)){
  // The same shaft on the storey below: its car stands on the same spot.
  const below=cars.find(c=>{const top=c.stops.at(-1)!;return c.part===s.part&&Math.hypot(top.x-s.low.x,top.z-s.low.z)<1.3&&Math.abs(top.y-s.low.y)<.3})
  if(below)below.stops.push(s.high)
  else cars.push({part:s.part,key:s.key,stops:[s.low,s.high]})
 }
 return cars as Lift[]
}
/** How far in from a stop a place is, and how far to the side of it. */
const from=(s:Stop,x:number,z:number)=>({into:(x-s.x)*s.nx+(z-s.z)*s.nz,aside:(x-s.x)*s.nz-(z-s.z)*s.nx})
/** The car someone at this place is standing at or in, and which of its stops. */
export function liftAt(cars:Lift[],x:number,feet:number,z:number){
 let best:{lift:Lift;stop:number}|undefined,least=door.reach
 for(const lift of cars)for(const [stop,s] of lift.stops.entries()){
  const {into,aside}=from(s,x,z),d=Math.hypot(Math.min(0,into)+Math.max(0,into-door.stand-door.deep),aside)
  if(d<least&&Math.abs(s.y-feet)<.6){least=d;best={lift,stop}}
 }
 return best
}

/** Where someone at one stop of a car is at another: in the same place if they are in the car, and in front of its doors if they are not. */
export function ridden(a:Stop,b:Stop,x:number,z:number){
 const {into,aside}=from(a,x,z)
 return into>door.stand+.1&&Math.abs(aside)<1?{x:b.x+b.nx*into+b.nz*aside,z:b.z+b.nz*into-b.nx*aside,inside:true}:{x:b.x,z:b.z,inside:false}
}

/** A moving stair: the line of its steps on plan from the foot to the head, and the way they run. */
export type Belt={ax:number;az:number;bx:number;bz:number;low:number;high:number;/** Metres of level steps at each end, and how far in from the foot the slope starts. */flat:number;up:boolean}
/** Metres a second, as most public escalators run. */
export const beltSpeed=.5
export function belts(l:Layout){
 const out:Belt[]=[]
 for(const d of l.decks){
  const w=l.walks[d.key],s=new Sweep(l.plan,d.part)
  for(const b of w?.bays??[]){
   if(b.kind!=='escalator'||b.first===undefined)continue
   const f=bayFrame(s,w,b),e=machine(f,b),plan=escalatorPlan(b.rise)
   for(let i=0;i<Math.max(1,Math.round(b.units));i++){
    const v=flight.escalator*(i+.5),a=e.point(e.start,v,-b.rise),c=e.point(e.end,v,0)
    // Machines side by side run opposite ways, the first of them up, as their lamps show.
    out.push({ax:a.x,az:a.z,bx:c.x,bz:c.z,low:a.y,high:c.y,flat:plan.flat,up:i%2===0})
   }
  }
 }
 return out
}
/** The way a belt carries someone whose feet are here, as a unit step on plan, or nothing if they are not on one. */
export function carried(list:Belt[],x:number,feet:number,z:number){
 for(const b of list){
  const dx=b.bx-b.ax,dz=b.bz-b.az,length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length
  const along=(x-b.ax)*ux+(z-b.az)*uz,across=(x-b.ax)*uz-(z-b.az)*ux
  if(along<.05||along>length-.05||Math.abs(across)>.5)continue
  const share=Math.min(1,Math.max(0,(along-b.flat)/(length-2*b.flat))),y=b.low+(b.high-b.low)*share
  if(Math.abs(feet-y)>.45)continue
  const k=b.up?1:-1
  return{x:ux*k,z:uz*k}
 }
}
