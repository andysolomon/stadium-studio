/**
 * The doors of the rooms on a concourse. A room is drawn with its doorways left open and the leaves are hung apart
 * from it (see doors.ts), so both read where the doorways are from here.
 */
import type {Bay} from '../engine/circulation'
import type {Look} from '../interiors/look'
import type {Frame} from './interiors'
import type {Sweep,Tone} from './surface'
import type {Detail} from './types'

/** One doorway: its middle along the front, how far in its wall stands, its width and height, the foot of its leaves over the floor, and their colour. */
export type Opening={at:number;v:number;wide:number;high:number;rise:number;tone:Tone
 /** The door of a cubicle: a plain panel, with no frame round it and no window in it. */
 stall?:boolean}
/** Evenly spaced places along a front this wide, a margin in from each end. */
const spread=(w:number,n:number,margin=0)=>Array.from({length:n},(_,i)=>-w/2+margin+(w-2*margin)*(i+.5)/n)
/** How many rooms a row of single rooms has, and how wide the door of each is. */
export const cabinsOf=(bay:Bay)=>bay.kind==='firstAid'?{n:1,wide:1.6}:{n:Math.max(1,Math.round(bay.units)),wide:bay.kind==='changingPlaces'?1.2:1}
/** The ways into a washroom, and out of it where it is long enough, and how wide each is. A screen stands behind each, half a metre wider at either side. */
export const washroomWays=(w:number)=>({at:w>7.5?[-w/2+1.5,w/2-1.5]:[0],wide:1.3})
/** The cubicles along the back of a washroom: the middle of each, the line of their doors, and the width of one. None opens where its door would be up against a screen or the basins on the side wall. */
export function stallsOf(f:Frame,bay:Bay,posts:readonly {x:number;z:number}[]=[]){
 // A shallow room has no screens, and its cubicles are as small as they come.
 const w=bay.width,shallow=bay.depth<3.5,v=bay.depth-(shallow?1.4:1.6),wide=shallow?.64:.68,ways=washroomWays(w),tight=!shallow&&v<2.35,scale=real(f,v),n=Math.max(1,Math.floor((w-.6)*scale/.96))
 const at=spread(w,n,.3).filter(u=>u+wide/2<w/2-1/scale&&!(tight&&ways.at.some(x=>Math.abs(x-u)*scale<ways.wide/2+.5+wide/2))
  // Nor where the side wall, round a bend, stands closer to it than along the front.
  &&[-w/2,w/2].every(e=>{const c=f.point(u,v,0),a=f.point(e,v,0);return Math.hypot(c.x-a.x,c.z-a.z)>=wide/2+.15})
  // Nor where a column of the stand comes down in it.
  &&!posts.some(q=>{const c=f.point(u,v+.5,0);return Math.hypot(c.x-q.x,c.z-q.z)<1.05}))
 return{at,v,each:Math.min(1.2,(w-.6)*scale/n),wide,shallow}
}
/** How long a metre of the front is on the ground at this depth, where it is shortest. Round a corner a room narrows toward the field. */
export function real(f:Frame,v:number){
 const w=f.width,n=Math.max(1,Math.round(w/2))
 let least=Infinity
 for(let i=0;i<n;i++){const a=f.point(-w/2+w*i/n,v,0),b=f.point(-w/2+w*(i+1)/n,v,0);least=Math.min(least,Math.hypot(b.x-a.x,b.z-a.z)*n/w)}
 return least
}
/** How far a line straight in from the front at `u` drifts along it in the first metre: nothing in a square room. */
function lean(f:Frame,u:number){
 const a=f.point(u-1,.1,0),b=f.point(u,.1,0),c=f.point(u,1.1,0),long=Math.hypot(b.x-a.x,b.z-a.z)||1
 return{long,drift:((c.x-b.x)*(b.x-a.x)+(c.z-b.z)*(b.z-a.z))/long}
}
/** Where the front of a room bends inside it, some of it is much shorter on the ground than along the walkway. The doorway there, in the middle of a room `wide` along the front and as broad on the ground as a door has to be. Nothing where the front runs true. */
function onGround(f:Frame,u:number,width:number,door:number){
 const n=32,places=Array.from({length:n+1},(_,i)=>u-width/2+width*i/n),run=[0]
 for(let i=1;i<=n;i++){const a=f.point(places[i-1],.1,0),b=f.point(places[i],.1,0);run.push(run[i-1]+Math.hypot(b.x-a.x,b.z-a.z))}
 const long=run[n]
 if(long/width>=.9)return
 const at=(s:number)=>{let i=1;while(i<n&&run[i]<s)i++;return places[i-1]+(places[i]-places[i-1])*(s-run[i-1])/Math.max(1e-6,run[i]-run[i-1])}
 const half=Math.min(door,long-.4)/2,a=at(long/2-half),b=at(long/2+half)
 return{at:(a+b)/2,wide:b-a}
}
/** The gap beside a serving counter, measured along its front, where the staff go in and out, and how much of it the door takes. Where the side of the room runs in at a slant the gap is wider by as much as the wall leans across it, and the door keeps to the counter's end, clear of that wall. */
function staffSide(f:Frame){
 const {long,drift}=lean(f,f.width/2-.2),scale=Math.min(1,real(f,.5),real(f,.9),long)
 return{gap:(1.08+Math.min(.7,Math.abs(drift)))/scale,door:1.08/scale}
}
export const staffGap=(f:Frame)=>staffSide(f).gap
const staffHigh=(h:number)=>Math.min(2.1,h-.5)
/** The frame of that gap, from the end of the counter to the wall. */
export function staffWay(f:Frame,s:Sweep,end:number,h:number){
 const ink='#2c3136',top=staffHigh(h),{gap,door}=staffSide(f),wall=f.width/2-.2,jamb=wall-gap+door
 f.box(s,end+.05,.1,0,.1,.14,top+.08,ink);f.run(s,wall-gap-.05,jamb,.1,top,.14,.08,ink)
 if(wall-jamb>.02)f.run(s,jamb-.03,wall,.1,0,.14,top+.08,ink);else f.box(s,wall+.02,.1,0,.05,.14,top+.08,ink)
}
/** Whether this room is served over a counter with a gap for the staff at its end. */
const served=(bay:Bay,k?:Look)=>bay.kind==='merch'||bay.kind==='stand'&&!['Market','Carvery'].includes(bay.place===undefined?'':k?.places[bay.place]?.style??'')

export function openings(f:Frame,bay:Bay,h:number,k:Look|undefined,q:Detail,posts?:readonly {x:number;z:number}[]):Opening[]{
 const w=bay.width,wall={v:.1,rise:.015}
 if(served(bay,k)){const {gap,door}=staffSide(f);return[{...wall,at:w/2-.2-gap+door/2,wide:door-.1,high:staffHigh(h),tone:'#4a5258'}]}
 switch(bay.kind){
  case'kitchen':case'cellar':case'pantry':return[{...wall,at:0,wide:Math.min(w-.8,1.8),high:Math.min(2.2,h-.4),tone:bay.kind==='cellar'?'#7d868b':'#8d979c'}]
  case'accessibleWC':case'changingPlaces':case'firstAid':{
   // In a room that runs in at a slant the door stands a little to the side it leans to, clear of the other wall.
   const {n,wide}=cabinsOf(bay)
   return spread(w,n).map(u=>{
    const fits=onGround(f,u,w/n,wide)
    if(fits)return{...wall,...fits,high:Math.min(2.1,h-.4),tone:bay.kind==='firstAid'?'#e6ebe7':'#44556b'}
    const aside=Math.max(-.2,Math.min(.2,lean(f,u).drift*.5));return{...wall,at:u+aside,wide:Math.min(wide,w/n-.3)-Math.abs(aside)*.4,high:Math.min(2.1,h-.4),tone:bay.kind==='firstAid'?'#e6ebe7':'#44556b'}})
  }
  case'womenWC':case'menWC':{
   if(q<2)return[]
   const row=stallsOf(f,bay,posts),tone=k?.accent??(bay.kind==='womenWC'?'#8f4a6c':'#3d6488')
   return row.at.map(at=>({at,v:row.v,wide:row.wide,high:1.9,rise:.14,tone,stall:true}))
  }
 }
 return[]
}
