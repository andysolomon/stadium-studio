/**
 * Ways between the levels: stairs, ramps, escalators and lifts. The flights are set out by the code the venue is
 * designed to, so every kind has the same rises, goings and landings. What differs is how they are built: the treads,
 * what guards them, and the shaft they stand in.
 *
 * Each hangs below the floor it serves, its top landing part of that floor, so it is drawn downward from `y = 0`.
 */
import {lerp} from '../engine/plan'
import {type Bay,escalatorPlan,flight,stairPlan,topLanding} from '../engine/circulation'
import {rampLoop} from '../interiors/modules'
import type {EgressCode} from '../interiors/standards'
import type {Look} from '../interiors/look'
import type {Frame,Pens,Tones} from './interiors'
import type {Skin} from './skins'
import {blend,shade,type Tone,type V} from './surface'
import type {Detail} from './types'

const ink='#1d2124',bulb='#fff0d2'
type Guard='rails'|'mesh'|'glass'|'solid'|'iron'
type Build={tread:Tone;riser:Tone;under:Tone;edge:Tone;guard:Guard;rail:Tone;shaft?:Skin;wall:Tone;back:'glass'|'wall';closed:boolean;round:boolean;open:boolean}
/** What each kind of stair is made of, in the venue's colours. */
function build(k:Look|undefined,t:Tones):Build{
 const accent:Tone=k?.accent??t.brand,second:Tone=k?.second??'#f3efe6',wall:Tone=k?.wall??t.concrete,white=shade(t.concrete,1.04)
 switch(k?.stairs){
  case'Core':return{tread:'#8f9294',riser:'#7c7f81',under:accent,edge:second,guard:'solid',rail:'#c9ced1',shaft:'paint',wall:accent,back:'wall',closed:true,round:false,open:false}
  case'Steel':return{tread:'#70787d',riser:'#70787d',under:accent,edge:'#e3b53c',guard:'mesh',rail:accent,wall:blend(wall,'#8d9498',.3),back:'glass',closed:false,round:false,open:true}
  case'Glass':return{tread:'#b98d5f',riser:'#a67c50',under:'#eceae4',edge:'#5b4330',guard:'glass',rail:'#b98d5f',wall:'#eceae4',back:'glass',closed:false,round:false,open:false}
  case'Curved':return{tread:'#d9d6cd',riser:'#cbc8bf',under:'#f3f0e8',edge:accent,guard:'solid',rail:'#b98d5f',wall:'#f3f0e8',back:'glass',closed:false,round:true,open:false}
  case'Brick':return{tread:'#b3aa9b',riser:'#9c9385',under:'#cfc6b6',edge:'#efe7d4',guard:'iron',rail:ink,shaft:'brick',wall:k.walls==='Brick'?k.wall:'#9a5a45',back:'wall',closed:true,round:false,open:false}
 }
 return{tread:shade(white,.9),riser:shade(white,.78),under:white,edge:'#e3b53c',guard:'rails',rail:t.steel,shaft:'concrete',wall:shade(white,.95),back:'glass',closed:false,round:false,open:false}
}
/** A guard along a slope or a level, from one floor point to another, with its handrail. */
function guard(pen:Pens,a:V,b:V,o:Build,q:Detail,lit=true){
 const {s,glass,steel,glow}=pen,up=(v:V,y:number)=>({...v,y:v.y+y}),n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/(q>1?1.2:1.9))),at=(i:number,m:number)=>({x:lerp(a.x,b.x,i/m),y:lerp(a.y,b.y,i/m),z:lerp(a.z,b.z,i/m)})
 if(o.guard==='solid'){s.beam(up(a,.46),up(b,.46),.1,1.02,o.under);steel.beam(up(a,1.03),up(b,1.03),.12,.05,o.rail);if(lit&&q)glow.beam(up(a,.985),up(b,.985),.125,.025,'#ffedc9');return}
 if(o.guard==='glass'){
  glass.beam(up(a,.5),up(b,.5),.025,.92,'#a9c6cd');steel.beam(up(a,1),up(b,1),.07,.05,o.rail);if(lit&&q)glow.beam(up(a,.965),up(b,.965),.03,.02,'#fff3dc')
  if(q>1)for(let i=0;i<=n;i++)steel.beam(at(i,n),up(at(i,n),.16),.05,.05,'#c9ced1')
  return
 }
 steel.beam(up(a,1),up(b,1),.055,.055,o.rail)
 if(!q)return
 for(let i=0;i<=n;i++)steel.beam(at(i,n),up(at(i,n),1),.045,.045,o.rail)
 if(o.guard==='rails')for(const y of q>1?[.3,.55,.78]:[.35,.68])steel.beam(up(a,y),up(b,y),.025,.025,o.rail)
 else if(o.guard==='mesh'){steel.beam(up(a,.12),up(b,.12),.04,.04,o.rail);const m=n*(q>1?6:4);for(let i=0;i<m;i++)steel.beam(up(at(i,m),.12),up(at(i+1,m),.97),.012,.012,'#30363a');for(let i=0;i<m;i++)steel.beam(up(at(i,m),.97),up(at(i+1,m),.12),.012,.012,'#30363a')}
 else{const m=n*(q>1?9:7);for(let i=0;i<=m;i++)steel.beam(up(at(i,m),.06),up(at(i,m),.98),.018,.018,o.rail);steel.beam(up(a,.1),up(b,.1),.03,.03,o.rail)}
}
/** The shaft round a stair or an escalator: side walls, a back of glass or wall, a lid where nothing comes down from above, and a front where it is closed off from the concourse. */
function shaft(f:Frame,pen:Pens,o:Build,bay:Bay,h:number,q:Detail,k:Look|undefined,sign:'stairs'|'escalator',top:boolean,land:number){
 const {s,glow,glass,steel}=pen,w=f.width,d=bay.depth,low=-bay.rise,high=top?h:0,tall=high-low,skin=o.shaft??'paint'
 for(const side of [-1,1]){
  f.box(s,side*(w/2-.03),d/2,low,.06,d,tall,o.wall)
  if(o.shaft&&pen.skins){const a=f.point(side*(w/2-.065),0,0),b=f.point(side*(w/2-.065),d,0),on=pen.skins.get(skin),v=(p:V,y:number)=>({...p,y:p.y+y}),size=skin==='brick'?1.8:skin==='concrete'?2.4:3;on.quad(v(a,low),v(b,low),v(b,high),v(a,high),o.wall,0,low/size,d/size,high/size)}
 }
 if(o.back==='wall'){f.box(s,0,d-.04,low,w,.08,tall,o.wall);f.clad(pen,skin,-w/2,w/2,d-.085,low,high,o.wall)}
 else{
  // Glass to the outside, so people know where they are as they climb.
  f.box(glass,0,d-.06,low,w,.03,tall,'#b9d0d6')
  const cols=Math.max(2,Math.round(w/1.7)),rows=Math.max(1,Math.round(tall/1.5))
  if(q){for(let i=0;i<=cols;i++)f.box(steel,-w/2+.06+(w-.12)*i/cols,d-.1,low,.06,.1,tall,ink);for(let i=0;i<=rows;i++)f.box(steel,0,d-.1,low+tall*i/rows-.03,w,.08,.06,ink)}
 }
 if(top){f.box(s,0,d/2,high-.12,w,d,.12,blend(o.wall,'#ffffff',.3));f.box(glow,0,d/2,high-.145,w*.6,.14,.03,bulb);f.lamp(pen,0,d/2,high-.5,6,.7,bulb)}
 // Light all the way down.
 for(let y=-1.2;y>low+.5;y-=3.1){f.lamp(pen,0,d*.5,y,5,.62,bulb);for(const side of [-1,1])if(q)f.box(glow,side*(w/2-.09),d/2,y,.04,.9,.12,bulb)}
 f.lamp(pen,0,d*.35,low+2.3,4.6,.5,bulb)
 const open=(y:number,head:number)=>{
  // A head over the way in, lettered.
  f.box(s,0,.07,y+head,w,.14,.42,k?.sign??ink)
  if(!f.sign(pen,sign,0,-.012,y+head+.04,.34,w-.4))f.box(glow,0,-.01,y+head+.1,.9,.02,.2,bulb)
 }
 if(bay.rise>2.9)open(low,2.32)
 if(o.closed){
  // The front is walled above the way in, with the way out at the top beside a solid parapet.
  if(bay.rise>3.1){f.box(s,0,.06,low+2.74,w,.1,bay.rise-2.74-.25,o.wall);f.clad(pen,skin,-w/2,w/2,-.002,low+2.74,-.25,o.wall)}
  if(k?.stairs==='Brick'&&bay.rise>2.9)for(const side of [-1,1])f.box(s,side*(w/2-.16),-.03,low,.32,.14,2.32,shade(o.wall,.86))
  const edge=w/2-land;f.box(s,(-w/2+edge)/2,.06,0,edge+w/2,.1,Math.min(h,2.32),o.wall);f.clad(pen,skin,-w/2,edge,-.002,0,Math.min(h,2.32),o.wall)
  if(h>2.8)open(0,2.32)
  // Openings in the wall of the stair give onto the concourse.
  if(edge+w/2>2.2){const c=(-w/2+edge)/2,wide=Math.min(1.7,edge+w/2-.8);f.box(steel,c,-.012,.95,wide+.14,.03,1.14,k?.stairs==='Brick'?'#d8cbb6':k?.second??'#ffffff');f.box(glow,c,-.03,1.02,wide,.02,1,blend(o.wall,'#fff3dc',.72));if(q)for(const x of [-.33,0,.33])f.box(steel,c+wide*x,-.045,1.02,.03,.02,1,ink)}
 }else if(h>2.8)open(0,2.32)
}
export function switchback(f:Frame,pen:Pens,bay:Bay,q:Detail,t:Tones,code:EgressCode,ramp:boolean,top=true){
 const {s,steel,glow}=pen,k=t.look,o=build(k,t),w=f.width,d=bay.depth,each=(d-flight.wall)/2,run=w-2*flight.landing,rise=bay.rise
 const plan=ramp?{flights:Math.max(1,Math.ceil(rise/(rampLoop/2)-1e-9)),steps:0}:stairPlan(rise,code,w),drop=rise/plan.flights
 const lane=(j:number)=>j%2?each+flight.wall+each/2:each/2
 for(let j=0;j<plan.flights;j++){
  const from=j%2?-1:1,y0=-j*drop,v=lane(j),n=plan.steps,at=(u:number,out:number,y:number)=>f.point(u,v+out,y)
  if(o.open&&n){
   // Open treads between two channels.
   for(const side of [-1,1])s.beam(at(from*run/2,side*(each/2-.05),y0-.16),at(-from*run/2,side*(each/2-.05),y0-drop-.16),.07,.3,o.under)
  }else s.beam(at(from*run/2,0,y0-(n?.24:.12)),at(-from*run/2,0,y0-drop-(n?.24:.12)),each-.04,n?.16:.22,o.under)
  if(q&&n)for(let i=0;i<n;i++){
   const a=from*run*(.5-i/n),b=from*run*(.5-(i+1)/n),y=y0-drop*(i+1)/n,h=drop/n,e=each/2-.04,nose=a+(b-a)*.16
   if(o.open){f.box(s,(a+b)/2,v,y-.045,Math.abs(b-a)+.03,each-.12,.045,o.tread);f.box(s,nose,v,y+.001,.05,each-.12,.006,o.edge);continue}
   s.quad(at(a,-e,y),at(b,-e,y),at(b,e,y),at(a,e,y),o.tread);s.quad(at(a,-e,y),at(a,e,y),at(a,e,y+h),at(a,-e,y+h),o.riser)
   // The nose of the step above is marked so each edge can be seen going down.
   if(q>1||i%2===0||i===n-1)s.quad(at(b-(b-a)*.2,-e,y+.004),at(b,-e,y+.004),at(b,e,y+.004),at(b-(b-a)*.2,e,y+.004),o.edge)
   if(q>1||o.guard!=='solid')for(const side of [-1,1])s.tri(at(a,side*e,y+h),at(a,side*e,y-.12),at(b,side*e,y-.12),o.riser)
  }
  for(const side of [-1,1]){const off=side*(each/2-(side>0===j%2>0?.2:.07));guard(pen,at(from*run/2,off,y0),at(-from*run/2,off,y0-drop),o,q)}
  // The landing the flight comes down to, across both runs.
  if(j<plan.flights-1){
   const y=y0-drop,c=-from*run/2,L=flight.landing
   if(o.round){
    const m=q>1?14:8,p=(i:number,r:number)=>{const a=-Math.PI/2+Math.PI*i/m;return f.point(c-from*Math.cos(a)*L*r,d/2+Math.sin(a)*d/2*r,y)},hub=f.point(c,d/2,y),up=(v:V,h:number)=>({...v,y:v.y+h})
    for(let i=0;i<m;i++){const a=p(i,.97),b=p(i+1,.97);s.tri(hub,a,b,o.tread);s.tri(up(hub,-.2),up(a,-.2),up(b,-.2),o.under);s.beam(up(a,.42),up(b,.42),.1,1.24,o.under);steel.beam(up(a,1.05),up(b,1.05),.12,.05,o.rail);if(q)glow.beam(up(a,-.215),up(b,-.215),.05,.02,'#ffedc9')}
   }else{
    f.box(s,c-from*L/2,d/2,y-.2,L,d,.2,o.under);f.box(s,c-from*L/2,d/2,y,L-.02,d-.14,.008,o.tread)
    if(o.guard!=='rails'||q)guard(pen,f.point(c-from*(L-.1),.1,y),f.point(c-from*(L-.1),d-.16,y),o,q,false);guard(pen,f.point(c,.08,y),f.point(c-from*(L-.1),.08,y),o,q,false)
   }
   if(q&&o.guard!=='glass'&&!o.round)f.box(glow,c-from*L/2,d/2,y-.225,.9,.16,.025,bulb)
  }
 }
 const edge=w/2-topLanding(bay)
 if(!o.closed&&!o.round&&q)for(const u of [-w/2+.17,w/2-.17])for(const v of [.17,d-.22])f.box(steel,u,v,-rise,.2,.2,rise,o.guard==='glass'?'#d9dcdc':o.rail)
 shaft(f,pen,o,bay,bay.head,q,k,'stairs',top,flight.landing)
 // What guards the well on this floor.
 if(!o.closed)guard(pen,f.point(-w/2+.06,.06,0),f.point(edge,.06,0),o,q,false)
 guard(pen,f.point(edge,each+flight.wall,0),f.point(edge,d-.14,0),o,q,false)
 f.box(s,edge+flight.landing/2,d/2,.001,flight.landing-.06,d-.16,.008,o.tread)
}
export function escalators(f:Frame,pen:Pens,bay:Bay,q:Detail,t:Tones,top=true){
 const {s,glass,steel,glow}=pen,k=t.look,o=build(k,t),w=f.width,plan=escalatorPlan(bay.rise),n=Math.max(1,Math.round(bay.units)),land=topLanding(bay),slope=plan.run-2*plan.flat,kind=k?.stairs??'Concrete'
 const truss=kind==='Steel',clad:Tone=kind==='Core'?k!.accent:kind==='Curved'||kind==='Glass'?'#eceae4':kind==='Brick'?'#5a4634':'#39424a',led=kind==='Core'||kind==='Curved'||kind==='Glass'
 for(let j=0;j<plan.legs;j++){
  const from=j%2?-1:1,y0=-j*plan.drop
  for(let i=0;i<n;i++){
   const v=flight.escalator*(i+.5),end=(u:number,y:number,out=0)=>f.point(u,v+out,y),a=from*slope/2,b=-a
   // The moving steps between a level length at each end, on a truss, between glass balustrades.
   if(truss&&q){
    for(const side of [-.55,.55]){for(const y of [-.06,-.86])s.beam(end(a,y0+y,side),end(b,y0-plan.drop+y,side),.09,.09,k!.accent);const m=Math.max(3,Math.round(slope/1.1));for(let x=0;x<m;x++){const u0=lerp(a,b,x/m),u1=lerp(a,b,(x+1)/m),h=(u:number)=>y0-plan.drop*(a-u)/(a-b);s.beam(end(u0,h(u0)-(x%2?.86:.06),side),end(u1,h(u1)-(x%2?.06:.86),side),.05,.05,k!.accent)}}
   }else s.beam(end(a,y0-.45),end(b,y0-plan.drop-.45),1.15,.9,clad)
   if(led&&q)for(const side of [-.585,.585])glow.beam(end(a,y0-.12,side),end(b,y0-plan.drop-.12,side),.02,.06,'#ffffff')
   steel.beam(end(a,y0+.02),end(b,y0-plan.drop+.02),1,.05,ink)
   for(const [x,y] of [[a,y0],[b,y0-plan.drop]] as const){const out=x+Math.sign(x||from)*plan.flat/2;f.box(s,out,v,y-.9,plan.flat,1.15,.9,truss?'#4a5157':clad);f.box(steel,out,v,y,plan.flat,1,.03,'#aab2b7');f.box(s,x+Math.sign(x||from)*.1,v,y+.032,.12,1,.004,'#e3b53c')}
   for(const side of [-1,1]){
    glass.beam(end(a,y0+.5,side*.53),end(b,y0-plan.drop+.5,side*.53),.03,.9,'#a9c6cd')
    steel.beam(end(a,y0+.98,side*.53),end(b,y0-plan.drop+.98,side*.53),.09,.07,'#16191c')
    for(const [x,y] of [[a,y0],[b,y0-plan.drop]] as const){const out=x+Math.sign(x||from)*plan.flat*.8;glass.beam(end(x,y+.5,side*.53),end(out,y+.5,side*.53),.03,.9,'#a9c6cd');steel.beam(end(x,y+.98,side*.53),end(out,y+.98,side*.53),.09,.07,'#16191c')}
   }
   if(q)for(let x=0,m=Math.round(slope/.42);x<m;x++){const u=lerp(a,b,(x+.5)/m),y=y0-plan.drop*(x+.5)/m;s.quad(end(u-.2,y+.1,-.47),end(u+.2,y+.1,-.47),end(u+.2,y+.1,.47),end(u-.2,y+.1,.47),x%2?'#5c656b':'#6b757b')}
  }
  if(j<plan.legs-1)f.box(s,-from*(plan.run/2+land/2),bay.depth/2,y0-plan.drop-.2,land,bay.depth,.2,o.tread)
 }
 shaft(f,pen,{...o,closed:false},bay,bay.head,q,k,'escalator',top,land)
 const edge=w/2-land
 guard(pen,f.point(-w/2+.06,.06,0),f.point(edge,.06,0),o,q,false)
}
export function lift(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,glass,steel}=pen,k=t.look,w=f.width,d=bay.depth,n=Math.max(1,Math.round(bay.units)),kind=k?.stairs??'Concrete',clear=kind==='Glass'||kind==='Steel'
 const tone:Tone=kind==='Core'?k!.accent:kind==='Curved'?'#f3f0e8':kind==='Brick'?(k!.walls==='Brick'?k!.wall:'#9a5a45'):kind==='Glass'?'#e2e2dd':'#4b5964',skin:Skin=kind==='Brick'?'brick':kind==='Concrete'?'concrete':kind==='Steel'?'metal':'paint',door:Tone=kind==='Brick'?'#b08d57':kind==='Curved'?blend(k!.accent,'#f3f0e8',.35):'#aab2b7'
 // The shaft runs from the floor below to a little over this one.
 f.run(s,-w/2,w/2,d/2+(clear?.7:.1),-bay.rise,d-(clear?1.4:.2),bay.rise+h,clear?'#33393d':tone)
 for(const y of bay.rise>2.8?[0,-bay.rise]:[0]){
  if(clear){
   // A glass front shows the car and what it hangs on.
   f.run(glass,-w/2,w/2,.04,y+2.25,.03,Math.max(.1,h-2.25),'#b9d0d6');for(const side of [-1,1])f.box(s,side*(w/2-.1),.3,y,.2,.6,h,tone)
   for(const u of f.along(n)){for(const side of [-1,1])f.box(steel,u+side*.95,.35,y,.06,.06,h,'#c9ced1');if(h>2.8)for(const x of [-.2,0,.2])f.box(steel,u+x,.4,y+2.3,.02,.02,h-2.3,ink)}
  }else f.clad(pen,skin,-w/2,w/2,-.004,y,y+h,kind==='Concrete'?'#b9b7b0':tone)
  for(const [i,u] of f.along(n).entries()){
   if(kind==='Brick'){f.box(s,u,-.02,y,1.5,.06,2.45,'#d8cbb6')}
   else f.box(steel,u,-.015,y,1.36,.05,2.36,kind==='Core'?k!.second:'#7d868c')
   for(const side of [-1,1])f.box(steel,u+side*.28,-.045,y,.54,.04,2.15,door)
   f.box(s,u,-.07,y,.012,.01,2.15,ink);f.box(glow,u,-.065,y+2.2,.34,.03,.1,'#fff5cc')
   // The call buttons, on the wall beside each car.
   f.box(steel,u+.86,-.03,y+.95,.12,.04,.3,'#c9ced1');f.box(glow,u+.86,-.055,y+1.04,.05,.02,.12,'#ffd27a')
   if(q>1&&pen.atlas)f.sign(pen,'digit:'+(i+1)%10,u-.92,-.03,y+1.5,.34)
  }
  if(h>2.75){f.box(s,0,-.02,y+2.46,w,.05,.4,k?.sign??ink);f.sign(pen,'lifts',0,-.05,y+2.5,Math.min(.32,h-2.5),w-.3)}
  f.lamp(pen,0,-.8,y+2.4,3.6,.45,bulb)
 }
}
