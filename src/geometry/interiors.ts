/**
 * Drawings of the interior modules: what stands on a concourse and on the suite level.
 *
 * Every module is drawn in its own frame, so the same drawing serves a straight stand and a curved corner: `u` runs
 * along the front from the middle, `v` goes in from the front, `y` rises from the floor. All in metres.
 */
import {lerp,type Edge} from '../engine/plan'
import {type Bay,type Room,escalatorPlan,flight,stairPlan} from '../engine/circulation'
import type {EgressCode} from '../interiors/standards'
import {rampLoop} from '../interiors/modules'
import {lowCounter} from '../interiors/standards'
import {type Sweep,type Tone,radial,shade} from './surface'
import type {Detail} from './types'

/** Stone for walls and floors, glass for fronts, lamps for anything lit, steel for stairs and rails. */
export type Pens={s:Sweep;glass:Sweep;glow:Sweep;steel:Sweep}
export type Tones={concrete:Tone;steel:Tone;brand:Tone}
export class Frame{
 /** `into` is +1 where going in from the front is going outward on plan, as it is for a room on the outer wall. */
 constructor(private sweep:Sweep,private edge:Edge,private from:number,private to:number,readonly width:number,private into:1|-1,private front:number,private curved:boolean){}
 at(u:number){return this.sweep.at(lerp(this.from,this.to,u/this.width+.5),this.edge)}
 point(u:number,v:number,y:number){return radial(this.at(u),0,this.front+this.into*v,y)}
 /** A box `du` long, `dv` deep and `dy` tall, standing on `y` with its middle at `u`, `v`. */
 box(on:Sweep,u:number,v:number,y:number,du:number,dv:number,dy:number,tone:Tone){
  if(du>0&&dv>0&&dy>0)on.bay(this.at(u),du,dy,dv,tone,0,this.front+this.into*v,y+dy/2)
 }
 /** The same from `u0` to `u1`, in short pieces where the wall behind it curves. */
 run(on:Sweep,u0:number,u1:number,v:number,y:number,dv:number,dy:number,tone:Tone){
  const n=this.curved?Math.max(1,Math.ceil((u1-u0)/3)):1
  for(let i=0;i<n;i++)this.box(on,u0+(u1-u0)*(i+.5)/n,v,y,(u1-u0)/n+(n>1?.02:0),dv,dy,tone)
 }
 /** Evenly spaced places along the front, a margin in from each end. */
 along(n:number,margin=0){const w=this.width-2*margin;return Array.from({length:Math.max(0,Math.round(n))},(_,i)=>-w/2+w*(i+.5)/Math.max(1,Math.round(n)))}
}
const tile='#d6d8d4',dark='#2c3136',warm='#ffe9bd',cool='#cfe6ff',timber='#6d4c34',metal='#8b9296'
/** Floor finish, side walls, back wall and lid. The floor stands a little proud of the slab so the two never share a face. */
function shell(f:Frame,{s}:Pens,depth:number,h:number,wall:Tone,floor:Tone=shade(wall,.8)){
 const w=f.width
 f.run(s,-w/2,w/2,depth/2,-.28,depth,.3,floor)
 f.run(s,-w/2,w/2,depth-.1,0,.2,h,wall)
 for(const side of [-1,1])f.box(s,side*(w/2-.1),depth/2,0,.2,depth,h,wall)
 f.run(s,-w/2,w/2,depth/2,h-.15,depth,.15,shade(wall,.9))
}
/** A band over the opening with a lit sign in it. */
function fascia(f:Frame,{s,glow}:Pens,h:number,tone:Tone,light:Tone,from=2.25){
 const w=f.width,y=Math.min(from,h-.35)
 f.run(s,-w/2,w/2,.12,y,.24,h-y,tone)
 f.run(glow,-w*.3,w*.3,-.02,y+(h-y)/2-.09,.05,.18,light)
}
/** A serving counter with a lowered length at one end for a wheelchair user, and a staff door at the other. */
function counter(f:Frame,{s}:Pens,front:Tone,top:Tone,height=1.02,door=.9){
 const w=f.width,a=-w/2+.2,low=Math.min(lowCounter.ada.length,w/4),b=w/2-.2-(door?door+.2:0)
 f.run(s,a+low,b,.45,0,.7,height-.05,front);f.run(s,a+low,b,.45,height-.05,.82,.05,top)
 f.box(s,a+low/2,.45,0,low,.7,lowCounter.uk.height-.05,front);f.box(s,a+low/2,.45,lowCounter.uk.height-.05,low,.82,.05,top)
 if(door)f.box(s,w/2-.2-door/2,.1,0,door,.08,2.1,dark)
 return[a+low,b] as const
}
function stand(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,d=bay.depth,kitchen=Math.min(d-.5,2.6)
 shell(f,pen,d,h,'#8f8b83');fascia(f,pen,h,shade(t.brand,.85),warm)
 const [a,b]=counter(f,pen,'#b9a48a','#e6e1d6')
 f.run(steel,a,b,kitchen,0,.75,.9,metal)
 f.run(steel,a,b,kitchen,1.95,.9,.35,'#aeb4b7')
 const n=Math.max(1,Math.round(bay.units))
 for(let i=0;i<n;i++){
  const u=a+(b-a)*(i+.5)/n
  f.box(glow,u,kitchen-.5,2,Math.min(1.25,(b-a)/n-.12),.06,.42,'#fff3d6')
  if(q>1){f.box(s,u,.42,1.02,.3,.26,.3,dark);f.box(s,u+.3,.3,1.02,.16,.16,.22,'#c94f3a')}
 }
}
function bar(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail){
 const {s,glow,steel}=pen,d=bay.depth,w=f.width
 shell(f,pen,d,h,'#3a3431','#4a433e');fascia(f,pen,h,'#241f1d','#ffb04a')
 const [a,b]=counter(f,pen,timber,'#1f1b19',1.1,0)
 f.run(s,-w/2+.2,w/2-.2,d-.38,0,.5,h-.2,'#2a2523')
 for(const y of [1.25,1.7,2.15])if(y<h-.5){f.run(glow,a,b,d-.66,y,.05,.05,'#ffb866');if(q>1)f.run(s,a,b,d-.7,y+.05,.12,.24,'#7a5a2a')}
 for(const u of f.along((b-a)/1.6,.6)){f.box(steel,u,.5,1.1,.07,.07,.34,'#c9ced1');f.box(steel,u,.4,1.38,.07,.26,.06,'#c9ced1')}
}
function toilets(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail){
 const {s,glow}=pen,w=f.width,d=bay.depth,band=bay.kind==='womenWC'?'#8f4a6c':'#3d6488'
 // A way in and a way out where the room is long enough, each hidden from the concourse by a screen.
 const doors=w>7.5?[-w/2+1.5,w/2-1.5]:[0],open=1.3
 shell(f,pen,d,h,tile,'#aab0ae')
 let x=-w/2
 for(const u of [...doors,Infinity]){
  const end=Math.min(u-open/2,w/2)
  f.run(s,x,end,.1,0,.2,h,tile);f.run(s,x,end,-.02,2.2,.05,.3,band)
  if(u===Infinity)break
  f.box(s,u,.1,2.15,open,.2,h-2.15,tile)
  f.box(s,u,1.35,0,open+1,.12,Math.min(2.2,h),shade(tile,.9))
  f.box(s,u,-.32,2.2,.07,.62,.5,band);f.box(glow,u,-.32,2.3,.09,.3,.3,'#ffffff')
  x=u+open/2
 }
 if(q>1&&h>2.6)f.run(glow,-w/2+.4,w/2-.4,-.03,h-.3,.04,.12,'#eef4f3')
}
/** Single rooms that open straight off the concourse: accessible toilets, Changing Places and first aid. */
function cabins(f:Frame,pen:Pens,bay:Bay,h:number){
 const {s,glow}=pen,w=f.width,aid=bay.kind==='firstAid',n=aid?1:Math.max(1,Math.round(bay.units)),wide=aid?1.6:bay.kind==='changingPlaces'?1.2:1
 const wall=aid?'#e9ece8':tile,sign=aid?'#2f9461':'#2f62a8'
 shell(f,pen,bay.depth,h,wall)
 f.run(s,-w/2,w/2,.1,0,.2,h,wall);f.run(s,-w/2,w/2,-.02,2.2,.05,.3,sign)
 for(const u of f.along(n)){
  f.box(s,u,-.03,0,wide,.06,2.1,aid?'#f4f6f3':'#44556b')
  if(aid){f.box(glow,u+wide/2+.6,-.04,1.5,.6,.05,.2,sign);f.box(glow,u+wide/2+.6,-.04,1.3,.2,.05,.6,sign)}
  else f.box(glow,u+wide/2+.35,-.04,1.45,bay.kind==='changingPlaces'?.6:.32,.05,.32,sign)
 }
}
/** A glazed front with mullions and a doorway in the middle. */
function shopfront(f:Frame,{s,glass}:Pens,h:number,frame:Tone,door=2.4){
 const w=f.width,top=Math.min(2.6,h-.4)
 for(const side of [-1,1]){
  const a=side<0?-w/2+.2:door/2,b=side<0?-door/2:w/2-.2
  if(b-a<.4)continue
  f.run(glass,a,b,.06,.12,.04,top-.12,'#9fc0c9');f.run(s,a,b,.06,0,.14,.12,frame)
  for(let u=a;u<=b+.01;u+=(b-a)/Math.max(1,Math.round((b-a)/1.8)))f.box(s,u,.06,0,.07,.12,top,frame)
 }
 f.run(s,-w/2,w/2,.1,top,.22,h-top,frame)
}
function shop(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow}=pen,w=f.width,d=bay.depth,kiosk=bay.kind==='merch'
 shell(f,pen,d,h,'#e7e3da','#c9c2b4')
 if(kiosk){fascia(f,pen,h,t.brand,'#ffffff');counter(f,pen,'#e7e3da',shade(t.brand,.7))}
 else{shopfront(f,pen,h,shade(t.brand,.75));f.run(glow,-w*.25,w*.25,-.03,Math.min(2.6,h-.4)+.08,.05,.2,'#ffffff')}
 // Shirts on the back wall, and tables of folded stock down the middle of a shop.
 const back=kiosk?Math.min(d-.3,2.8):d-.3
 f.run(s,-w/2+.3,w/2-.3,back,0,.3,Math.min(2.3,h-.3),'#f1eee7')
 for(const [i,y] of [.5,1.15,1.8].entries())if(y<h-.7)f.run(s,-w/2+.5,w/2-.5,back-.2,y,.08,.45,i===1?'#f4f1ea':t.brand)
 f.run(glow,-w/2+.6,w/2-.6,back-.6,h-.25,.2,.06,'#fff8e8')
 if(!kiosk&&q>1)for(const u of f.along(w/4.5,1.5))for(const v of d>6?[d*.35,d*.65]:[d*.5]){f.box(s,u,v,0,1.7,.9,.8,'#b9a48a');f.box(s,u,v,.8,1.3,.6,.14,t.brand)}
}
function lounge(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail){
 const {s,glow}=pen,w=f.width,d=bay.depth
 shell(f,pen,d,h,'#4a3f38','#5d4a3a');shopfront(f,pen,h,'#3a2f29',2)
 f.run(s,-w/2+1,w/2-1,d-1.3,0,.7,1.1,timber);f.run(s,-w/2+1,w/2-1,d-1.3,1.1,.82,.05,'#1f1b19')
 f.run(glow,-w/2+1,w/2-1,d-.4,1.6,.05,.5,'#ffb866');f.run(glow,-w/2+.6,w/2-.6,d*.4,h-.24,.25,.06,warm)
 if(q>1)for(const u of f.along(w/3.4,1.2)){f.box(s,u,d*.38,0,1.6,.8,.42,'#8a6f58');f.box(s,u,d*.38-.5,.42,1.6,.2,.4,'#7b6250');f.box(s,u+1.1,d*.38,0,.5,.5,.5,'#2a2523')}
}
/** Rooms the public does not enter: a blank wall, a service door and a louvre where the room needs air. */
function service(f:Frame,pen:Pens,bay:Bay,h:number){
 const {s,steel}=pen,w=f.width,kitchen=bay.kind==='kitchen',door=kitchen?1.8:2.4
 shell(f,pen,bay.depth,h,'#a9aca8')
 f.run(s,-w/2,w/2,.1,0,.2,h,'#a9aca8')
 f.box(steel,0,-.03,0,door,.06,Math.min(2.4,h-.3),'#6f777c')
 for(let y=.3;y<Math.min(2.3,h-.4);y+=.3)f.box(steel,0,-.07,y,door-.1,.03,.04,'#8d9499')
 if(kitchen)for(const side of [-1,1])if(w>door+4)f.run(steel,side>0?door/2+.6:-w/2+.6,side>0?w/2-.6:-door/2-.6,-.03,h-.9,.06,.5,'#565d62')
}
function lift(f:Frame,{s,glow,steel}:Pens,bay:Bay,h:number){
 const w=f.width,d=bay.depth,n=Math.max(1,Math.round(bay.units))
 // The shaft runs from the floor below to a little over this one.
 f.run(s,-w/2,w/2,d/2+.1,-bay.rise,d-.2,bay.rise+h,'#4b5964')
 for(const u of f.along(n))for(const y of [0,-bay.rise]){
  for(const side of [-1,1])f.box(steel,u+side*.28,-.02,y,.54,.06,2.15,'#aab2b7')
  f.box(s,u,-.03,y+2.15,1.3,.08,.3,'#2f3a43');f.box(glow,u,-.08,y+2.24,.4,.04,.1,'#fff5cc')
 }
}
/**
 * A switchback stair or ramp: two runs side by side that turn at a landing each end. It hangs below the floor it serves,
 * its top landing part of that floor, so it is drawn downward from `y = 0`.
 */
function switchback(f:Frame,{s,glass,steel}:Pens,bay:Bay,q:Detail,t:Tones,code:EgressCode,ramp:boolean){
 const w=f.width,d=bay.depth,each=(d-flight.wall)/2,run=w-2*flight.landing,rise=bay.rise
 const plan=ramp?{flights:Math.max(1,Math.ceil(rise/(rampLoop/2)-1e-9)),steps:0}:stairPlan(rise,code,w),drop=rise/plan.flights
 const lane=(j:number)=>j%2?each+flight.wall+each/2:each/2,white=shade(t.concrete,1.04)
 for(let j=0;j<plan.flights;j++){
  const from=j%2?-1:1,top=-j*drop,v=lane(j)
  const a=f.point(from*run/2,v,top-.14),b=f.point(-from*run/2,v,top-drop-.14)
  s.beam(a,b,each,.24,white)
  if(q>1&&plan.steps)for(let i=0;i<plan.steps;i++){
   const k=(i+.5)/plan.steps
   f.box(s,from*run*(.5-k),v,top-drop*(i+1)/plan.steps,run/plan.steps+.01,each,drop/plan.steps,white)
  }
  // A handrail each side of the run, and the landing it arrives at across both runs.
  for(const side of [-1,1]){
   const p=f.point(from*run/2,v+side*(each/2-.05),top+.95),r=f.point(-from*run/2,v+side*(each/2-.05),top-drop+.95)
   steel.beam(p,r,.05,.06,t.steel)
   if(q>1)for(let i=0;i<=3;i++){const u=from*run*(.5-i/3);f.box(steel,u,v+side*(each/2-.05),top-drop*i/3,.04,.04,.95,t.steel)}
  }
  if(j<plan.flights-1)f.box(s,-from*(run/2+flight.landing/2),d/2,top-drop-.2,flight.landing,d,.2,white)
 }
 // Posts carry the landings, and a glazed balustrade guards the well on this floor.
 for(const u of [-w/2+.15,w/2-.15])for(const v of [.15,d-.15])f.box(steel,u,v,-rise,.22,.22,rise,t.steel)
 const edge=w/2-flight.landing
 f.run(glass,-w/2,edge,.04,.1,.03,1,'#a9c6cd');f.run(steel,-w/2,edge,.04,1.1,.07,.05,t.steel)
 f.box(glass,-w/2+.04,d/2,.1,.03,d,1,'#a9c6cd');f.box(steel,-w/2+.04,d/2,1.1,.07,d,.05,t.steel)
 f.box(glass,edge,each+flight.wall+each/2,.1,.03,each,1,'#a9c6cd')
}
function escalators(f:Frame,{s,glass,steel}:Pens,bay:Bay,q:Detail,t:Tones){
 const w=f.width,plan=escalatorPlan(bay.rise),n=Math.max(1,Math.round(bay.units)),land=(w-plan.run)/2,slope=plan.run-2*plan.flat
 for(let k=0;k<plan.legs;k++){
  const from=k%2?-1:1,top=-k*plan.drop
  for(let i=0;i<n;i++){
   const v=flight.escalator*(i+.5),end=(u:number,y:number)=>f.point(u,v,y)
   const a=from*slope/2,b=-a
   // The moving steps between a level length at each end, on a truss, between glass balustrades.
   s.beam(end(a,top-.45),end(b,top-plan.drop-.45),1.15,.9,'#39424a')
   steel.beam(end(a,top+.02),end(b,top-plan.drop+.02),1,.05,'#1d2226')
   for(const [x,y] of [[a,top],[b,top-plan.drop]] as const){const out=x+Math.sign(x||from)*plan.flat/2;f.box(s,out,v,y-.9,plan.flat,1.15,.9,'#39424a');f.box(steel,out,v,y,plan.flat,1,.03,'#aab2b7')}
   for(const side of [-1,1]){
    glass.beam(end(a,top+.5),end(b,top-plan.drop+.5),.03,.9,'#a9c6cd')
    const p=f.point(a,v+side*.52,top+.98),r=f.point(b,v+side*.52,top-plan.drop+.98)
    steel.beam(p,r,.09,.07,'#16191c')
   }
   if(q>1)for(let j=0,m=Math.round(slope/.8);j<m;j++){const u=lerp(a,b,(j+.5)/m);f.box(steel,u,v,top-plan.drop*(j+.5)/m-.02,.36,.98,.06,'#4c555c')}
  }
  if(k<plan.legs-1)f.box(s,-from*(plan.run/2+land/2),bay.depth/2,top-plan.drop-.2,land,bay.depth,.2,shade(t.concrete,1.04))
 }
 for(const u of [-w/2+.15,w/2-.15])for(const v of [.15,bay.depth-.15])f.box(steel,u,v,-bay.rise,.22,.22,bay.rise,t.steel)
 const edge=w/2-land
 f.run(glass,-w/2,edge,.04,.1,.03,1,'#a9c6cd');f.run(steel,-w/2,edge,.04,1.1,.07,.05,t.steel)
 f.box(glass,-w/2+.04,bay.depth/2,.1,.03,bay.depth,1,'#a9c6cd')
}
/** How much of a stair, ramp or escalator opens the floor it leaves: everything but the landing people step off from. */
export function well(bay:Bay):[number,number]|undefined{
 if(bay.kind!=='stair'&&bay.kind!=='ramp'&&bay.kind!=='escalator')return
 const landing=bay.kind==='escalator'?(bay.width-escalatorPlan(bay.rise).run)/2:flight.landing
 return[bay.from,lerp(bay.from,bay.to,1-landing/bay.width)]
}
export function drawBay(f:Frame,pen:Pens,bay:Bay,q:Detail,t:Tones,code:EgressCode){
 const h=bay.head
 switch(bay.kind){
  case'stand':return stand(f,pen,bay,h,q,t)
  case'bar':return bar(f,pen,bay,h,q)
  case'womenWC':case'menWC':return toilets(f,pen,bay,h,q)
  case'accessibleWC':case'changingPlaces':case'firstAid':return cabins(f,pen,bay,h)
  case'shop':case'merch':return shop(f,pen,bay,h,q,t)
  case'lounge':return lounge(f,pen,bay,h,q)
  case'kitchen':case'cellar':case'pantry':return service(f,pen,bay,h)
  case'lift':return lift(f,pen,bay,h)
  case'stair':return switchback(f,pen,bay,q,t,code,false)
  case'ramp':return switchback(f,pen,bay,q,t,code,true)
  case'escalator':return escalators(f,pen,bay,q,t)
 }
}
/** What stands in a room on the suite level, behind its glass. A suite is drawn by the suites themselves. */
export function drawRoom(f:Frame,{s,glow,steel}:Pens,room:Room,depth:number,h:number,q:Detail,t:Tones,balcony:number){
 const w=f.width,n=Math.max(1,Math.round(room.units))
 switch(room.kind){
  case'lounge':
   f.run(s,-w/2+1,w/2-1,depth-1.2,0,.7,1.1,timber);f.run(s,-w/2+1,w/2-1,depth-1.2,1.1,.82,.05,'#1f1b19')
   f.run(glow,-w/2+1,w/2-1,depth-.3,1.5,.05,.6,'#ffb866')
   if(q>1)for(const u of f.along(w/2.8,1)){f.box(s,u,depth*.38,0,.7,.7,1.05,'#3a302a');f.box(s,u,depth*.38,1.05,.9,.9,.05,'#d9cdb8')}
   return
  case'commentary':
   // A desk at the glass for each position, with its monitors, and a screen between one position and the next.
   for(const u of f.along(n,.1)){
    f.box(s,u,.55,0,w/n-.25,.75,.74,'#2b3036');f.box(s,u,.3,.74,w/n-.7,.08,.32,dark);f.box(glow,u,.35,.8,w/n-.8,.03,.2,cool)
    f.box(s,u+w/n/2-.05,1,0,.06,1.9,1.5,'#3d444b')
    if(q>1)for(const k of [-.35,0,.35])f.box(s,u+k,1.15,0,.42,.42,.46,'#1b1e21')
   }
   return
  case'control':
   f.run(s,-w/2+.6,w/2-.6,.6,0,.85,.76,'#2b3036');f.run(glow,-w/2+.8,w/2-.8,.4,.82,.04,.26,cool)
   f.run(s,-w/2+.5,w/2-.5,depth-.25,.9,.1,1.3,dark);f.run(glow,-w/2+.7,w/2-.7,depth-.32,1,.04,1.1,'#9fd0ff')
   return
  case'studio':
   // A lit set against one wall of each studio, and a desk facing the glass.
   for(const u of f.along(n)){
    const each=w/n
    f.box(s,u,depth-.3,0,each-.8,.1,h-.3,'#20252a');f.box(glow,u,depth-.38,.6,each-1.6,.04,1.5,t.brand)
    f.box(s,u,depth*.55,0,2.2,.8,.76,'#e9e6df');f.box(glow,u,depth*.3,h-.3,each-1.4,.3,.06,'#ffffff')
    if(q>1)for(const k of [-1,1]){f.box(steel,u+k*1.5,depth*.25,0,.08,.08,1.5,metal);f.box(s,u+k*1.5,depth*.25,1.5,.3,.5,.26,dark)}
   }
   return
  case'press':
   // Stepped rows of desks, each a continuous worktop.
   for(const [i,v] of [.7,2,3.3].entries())if(v<depth-.6){
    f.run(s,-w/2+.4,w/2-.4,v+.55,0,1.3,i*.3+.001,'#5a5f63')
    f.run(s,-w/2+.5,w/2-.5,v,i*.3,.46,.74,'#d8d3c8')
    if(q>1)f.run(glow,-w/2+.7,w/2-.7,v-.1,i*.3+.78,.03,.08,cool)
   }
   return
  case'pantry':
   f.run(s,-w/2+.15,w/2-.15,.3,0,.12,h-.1,'#62676b');f.run(steel,-w/2+.6,w/2-.6,depth-.5,0,.6,1.8,metal)
   return
  case'camera':{
   // A steel deck on the balcony, railed at the sides, with each camera on its own stand.
   const deck=Math.max(2,balcony),y=.32
   f.run(steel,-w/2,w/2,-deck/2,y-.1,deck,.1,'#3a4046')
   for(const side of [-1,1])f.box(steel,side*(w/2-.04),-deck/2,y,.05,deck,1.05,t.steel)
   for(const u of f.along(n)){
    f.box(steel,u,-deck*.55,y,.09,.09,1.35,'#22272b');f.box(steel,u,-deck*.55,y,.7,.7,.05,'#22272b')
    f.box(s,u,-deck*.55-.1,y+1.35,.3,.75,.32,'#15181a');f.box(s,u,-deck*.55-.6,y+1.42,.16,.3,.18,'#3b4248')
    f.box(steel,u,-deck*.55+.75,y,.5,.5,.5,'#2b3036')
   }
   return
  }
 }
}
