/**
 * Every door, and how it opens: where its opening is, how wide and how tall, and which way is in. The walls are drawn with the
 * openings left in them. The leaves are kept apart, because they move: they are double-acting, so they give way to whoever
 * comes to them from either side and close again behind. Lift doors slide, and the car stands behind them when they do. The app and the Roblox game both hang them from this list.
 */
import type {Layout} from '../engine/layout'
import type {Project} from '../model/project'
import {bayFrame,openOnto,type Frame} from './interiors'
import {wallTop} from '../engine/plan'
import {posts,wallColumns} from './frames'
import {lookOf} from './naming'
import {openings} from './openings'
import {liftDoor} from './stairs'
import {doorTop} from './players'
import {blend,shade,Sweep,type Tone} from './surface'
import {teamFrame,teamFitting,teamsOf} from './team-level'
import type {Detail} from './types'
import {waysOut} from './walkout'

export type Door={
 /** The middle of the opening on the floor, and the way through it: into the room it belongs to. */
 x:number;y:number;z:number;nx:number;nz:number
 wide:number;high:number;leaves:1|2;tone:Tone
 /** The kind of room it opens into, and the deck it is drawn with. */
 room:string
 deck:string
 /** The door of a cubicle: a plain panel. */
 stall?:boolean
 /** The doors of a lift, which slide apart behind the wall. */
 slide?:boolean}
/** How thick a leaf is, how near someone comes before it gives way, how far it opens in radians, and how quickly, in shares of the way a second. */
export const swing={thick:.05,reach:2.3,angle:1.5,rate:5,single:1.25,/** How near to the doors of a lift, out on the concourse and in the car. */hail:2,ride:2.7}
/** How far a door opens. Sliding doors count in shares of their own width, and stop short of the side of the shaft. Those that swing turn through an angle: a pair right back against the walls, and a single leaf not quite, as there is often a corner behind it. */
export const widest=(d:{leaves:1|2;stall?:boolean;slide?:boolean})=>d.slide?.72:d.leaves===1&&!d.stall?swing.single:swing.angle
const leavesFor=(wide:number):1|2=>wide>1.3?2:1

/** A doorway in a wall, from jamb to jamb. On a wall that bends, the way in is square to the line between them. */
function inWall(f:Frame,at:number,wide:number,v:number,rise:number){
 const a=f.point(at-wide/2,v,rise),b=f.point(at+wide/2,v,rise),into=f.point(at,v+1,rise),x=(a.x+b.x)/2,z=(a.z+b.z)/2,long=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=-(b.z-a.z)/long,nz=(b.x-a.x)/long,way=(into.x-x)*nx+(into.z-z)*nz<0?-1:1
 return{x,y:a.y,z,nx:nx*way,nz:nz*way,wide:long}
}
/** The car of a lift, in metres: its doors stand this far behind the front of the shaft and open this wide. */
const cabin={line:.19,door:1.2,half:.98,back:2.42,high:2.3}
/** One box of a lift car: its middle across the doorway, its foot over the floor, its middle in from the front of the shaft, and its size the same ways. */
export type CarBox={x:number;y:number;z:number;dx:number;dy:number;dz:number;tone:Tone;/** What is solid to someone in the car. */solid?:boolean;lit?:boolean}
export const carBoxes:readonly CarBox[]=(()=>{
 const {half,back,high}=cabin,wall='#c3c9cc',trim='#8b969e',long=back-.24,mid=.24+long/2,out:CarBox[]=[]
 const box=(x:number,y:number,z:number,dx:number,dy:number,dz:number,tone:Tone,more:Partial<CarBox>={})=>{out.push({x,y,z,dx,dy,dz,tone,...more})}
 box(0,-.06,(.09+back)/2,2*half,.08,back-.09,'#4b5054',{solid:true})
 for(const side of [-1,1]){
  box(side*(half-.02),.02,mid,.04,high-.02,long,wall,{solid:true})
  box(side*(half+.6)/2,.02,.255,half-.6,high-.02,.03,wall,{solid:true})
  box(side*(half-.08),.9,mid,.035,.04,long-.5,trim)
 }
 box(0,.02,back-.02,2*half,high-.02,.04,wall,{solid:true})
 box(0,high,(.24+back)/2,2*half,.05,long,'#e9ebea',{solid:true})
 box(0,2.16,.255,1.2,high-2.16,.03,wall,{solid:true})
 // A mirror over the rail at the back, the light, and the buttons beside the door.
 box(0,1.05,back-.045,1.5,.95,.01,'#dfeaf0');box(0,.9,back-.08,1.6,.04,.035,trim)
 box(0,high-.03,mid,1.2,.03,1.2,'#fffaf0',{lit:true})
 box(.8,.95,.275,.2,.5,.012,trim);for(const y of [1.03,1.13,1.23,1.33])box(.8,y,.284,.05,.05,.01,'#ffca73',{lit:true})
 return out
})()
/** The place of a lift car behind its door: the foot of it at the front of the shaft, the way across and the way in. */
export const carAt=(d:Door)=>({x:d.x-d.nx*cabin.line,y:d.y,z:d.z-d.nz*cabin.line,ax:d.nz,az:-d.nx,nx:d.nx,nz:d.nz})
export function doorsOf(p:Project,l:Layout,q:Detail=1):Door[]{
 const k=lookOf(p,l),out:Door[]=[],t=teamsOf(p,l)
 const hang=(deck:string,room:string,f:Frame,at:number,wide:number,high:number,tone:Tone)=>{
  out.push({...inWall(f,at,wide,.12,.02),high,leaves:leavesFor(wide),tone,room,deck})
 }
 if(t){
  const s=new Sweep(l.plan,t.part),tones:Partial<Record<string,Tone>>={home:k.accent,away:'#5b646b',medical:'#5f8f86'}
  for(const r of t.rooms){
   if(r.kind==='interviews')continue
   const {f,turn}=teamFrame(s,t,r.band,r.u0,r.u1),x=teamFitting(t,r,turn,'')
   hang(t.deck,r.kind,f,x.at,x.wide,doorTop(t.height),tones[r.kind]??blend(k.accent,'#39424a',.75))
  }
 }
 for(const d of l.decks){
  const w=l.walks[d.key]
  if(!w?.hosts)continue
  const s=new Sweep(l.plan,d.part),z=l.zones.find(z=>z.decks.includes(d))!,columns=q>1?[...posts(l,p,z),...wallColumns(l,p,z)]:undefined
  for(const b of w.bays){
   // Where the wall is too low for a room, none is drawn.
   if(b.band==='outer'&&wallTop(l.plan,d.part,b.at)-w.floor<2.2)continue
   const f=bayFrame(s,w,b)
   if(b.kind==='lift'){
    // Every storey draws the doorway at its foot, and the last the one at its head too.
    for(const u of f.along(Math.max(1,Math.round(b.units))))for(const y of b.last?[-b.rise,0]:[-b.rise]){
     const g=f.rigid(u,0),way=inWall(g,u,cabin.door,cabin.line,0)
     out.push({...way,y:g.point(u,0,y).y,high:2.14,leaves:2,tone:liftDoor(k.stairs),room:'lift',deck:d.key,slide:true})
    }
    continue
   }
   const list=openings(f,b,b.head,k,q,columns)
   if(list.length){
    // A leaf or a pair goes by the width on the ground, which round a bend is less than along the front.
    for(const o of list){const way=inWall(o.stall?f.rigid(o.at,o.v):f,o.at,o.wide,o.v,o.rise);out.push({...way,high:o.high,leaves:o.stall?1:leavesFor(Math.min(way.wide,o.wide)),tone:o.tone,room:b.kind,deck:d.key,...o.stall?{stall:true}:{}})}
   }
   const kind=b.place===undefined?undefined:k.places[b.place]?.kind
   if(kind!=='dressing'&&kind!=='press')continue
   const x=openOnto(b)
   hang(d.key,kind,f,x.at,x.wide,doorTop(b.head),k.accent)
  }
  if(w.players&&!w.below){
   // The guarded doors from the concourse, where the teams come down from it.
   for(const {passage:way} of waysOut(p,l,d)){
    const at=way.at(0,0,.01),to=way.at(1,0,.01),far=Math.hypot(to.x-at.x,to.z-at.z),wide=2*way.half(0)-.2
    out.push({x:at.x,y:at.y,z:at.z,nx:(to.x-at.x)/far,nz:(to.z-at.z)/far,wide,high:Math.min(2.5,way.height(0)-.06,w.soffit.inner-.06),leaves:leavesFor(wide),tone:shade(k.accent,.7),room:'players',deck:d.key})
   }
  }
 }
 return out
}
/** The frame stands a little into the opening. A leaf hangs this far in from the jamb, so that it clears the frame when it stands open. */
const inset=.06,snug=.012
/** The hinge of one leaf, the way it lies when it is shut, and the side it hangs on. */
export function leafOf(d:Door,i:number){
 const side=d.leaves===1?-1:i?1:-1,ax=-d.nz,az=d.nx,to=d.wide/2-(d.slide?0:d.stall?snug:inset),wide=2*to/d.leaves-.012
 return{x:d.x+ax*side*to,y:d.y,z:d.z+az*side*to,ax:-ax*side,az:-az*side,wide,side}
}
/** Where a leaf is when its door has opened this far: its foot at the hinge, or the end farther from the middle where it slides, and the way it lies from there. */
export function leafAt(d:Door,i:number,held:number){
 const f=leafOf(d,i)
 if(d.slide)return{x:f.x-f.ax*f.wide*held,y:f.y,z:f.z-f.az*f.wide*held,ax:f.ax,az:f.az}
 // Shut, a leaf lies along the wall. Turned, its free edge goes into the room, or out of it where the angle is negative.
 const c=Math.cos(held),s=Math.sin(held)
 return{x:f.x,y:f.y,z:f.z,ax:f.ax*c+d.nx*s,az:f.az*c+d.nz*s}
}
/** The angle a door turns toward for someone who stands here, positive into its room, or 0 where no one is near it. `held` is the angle it is at. */
export function pushed(d:Door,x:number,feet:number,z:number,held:number){
 const dx=x-d.x,dz=z-d.z,through=dx*d.nx+dz*d.nz,along=Math.abs(-dx*d.nz+dz*d.nx)
 if(Math.abs(feet-d.y)>1.2||Math.hypot(through,Math.max(0,along-d.wide/2))>(!d.slide?swing.reach:through>0?swing.ride:swing.hail))return 0
 if(d.slide)return widest(d)
 // A door that has begun to open goes on the same way, and does not turn back on someone in the doorway.
 if(Math.abs(held)>.08)return Math.sign(held)*widest(d)
 return through>0?-widest(d):widest(d)
}
