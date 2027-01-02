/**
 * Ways between the levels: stairs, ramps, escalators and lifts. The flights are set out by the code the venue is
 * designed to, so every kind has the same rises, goings and landings. What differs is how they are built: the treads,
 * what guards them, and the shaft they stand in.
 *
 * Each hangs below the floor it serves, its top landing part of that floor, so it is drawn downward from `y = 0`.
 */
import {lerp} from '../engine/plan'
import {type Bay,escalatorPlan,flight,rampPlan,stairPlan} from '../engine/circulation'
import type {EgressCode} from '../interiors/standards'
import type {Look} from '../interiors/look'
import type {Frame,Pens,Site,Tones} from './interiors'
import type {Skin} from './skins'
import {blend,shade,mix,up,type Surface,type Tone,type V} from './surface'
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
/** A guard along a slope or a level, from one floor point to another, with its handrail. Its parts are set out for one
 * a metre high and drawn a little taller: beside an open well it must not be hopped over. */
const tall=1.1
function guard(pen:Pens,a:V,b:V,o:Build,q:Detail,lit=true){
 const {s,glass,steel,glow}=pen,up=(v:V,y:number)=>({...v,y:v.y+y*tall}),n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/(q>1?1.2:1.9))),at=(i:number,m:number)=>({x:lerp(a.x,b.x,i/m),y:lerp(a.y,b.y,i/m),z:lerp(a.z,b.z,i/m)})
 if(o.guard==='solid'){s.beam(up(a,.46),up(b,.46),.1,1.02*tall,o.under);steel.beam(up(a,1.03),up(b,1.03),.12,.05,o.rail);if(lit&&q)glow.beam(up(a,.985),up(b,.985),.125,.025,'#ffedc9');return}
 if(o.guard==='glass'){
  glass.beam(up(a,.5),up(b,.5),.025,.92*tall,'#a9c6cd');steel.beam(up(a,1),up(b,1),.07,.05,o.rail);if(lit&&q)glow.beam(up(a,.965),up(b,.965),.03,.02,'#fff3dc')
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
/** A short blade over a level threshold. Keeping it on the aisle side
 * leaves the rising handrails and the approach completely clear. */
function sign(f:Frame,pen:Pens,k:Look|undefined,id:string,u:number,y:number,span:number){
 const w=Math.min(span,id==='escalator'?2.35:1.85)
 f.box(pen.s,u,-.075,y+2.34,w,.12,.38,k?.sign??ink)
 f.sign(pen,id,u,-.14,y+2.38,.3,w-.12)
}
/** The storeys meet at the slab. Only the last one has a roof. A straight
 * machine has its back wall and roof over `span` alone, and no end walls:
 * its landings are closed by the wall they follow. */
function shaft(f:Frame,pen:Pens,o:Build,bay:Bay,q:Detail,top:boolean,span?:[number,number]){
 const {s,glow,glass,steel}=pen,d=bay.depth,low=-bay.rise,high=top?Math.max(2.8,bay.head):0,tall=high-low
 const from=span?.[0]??-f.width/2,w=(span?.[1]??f.width/2)-from,mid=from+w/2
 if(!span)for(const side of [-1,1]){
  const u=mid+side*(w/2-.05)
  const a=f.point(u,.02,low),b=f.point(u,d,low)
  s.beam(up(a,tall/2),up(b,tall/2),.1,tall,o.wall)
  if(q)f.box(steel,u,.06,low,.12,.14,tall,o.rail)
 }
 if(o.back==='wall'){
  f.run(s,from,from+w,d-.05,low,.1,tall,o.wall)
  f.clad(pen,o.shaft??'paint',from,from+w,d-.106,low,high,o.wall)
 }else{
  const cols=Math.ceil(w/1.6)
  for(let i=0;i<cols;i++){
   const a=f.point(from+w*i/cols,d-.04,low),b=f.point(from+w*(i+1)/cols,d-.04,low)
   glass.quad(a,up(a,tall),up(b,tall),b,'#c1d4da')
   if(q)steel.beam(a,up(a,tall),.065,.085,o.rail)
  }
  if(q)for(let y=low+.1;y<high;y+=2.45)f.run(steel,from,from+w,d-.072,y,.09,.075,ink)
 }
 if(top){
  f.run(s,from,from+w,d/2,high-.12,d,.12,blend(o.wall,'#ffffff',.3))
  f.run(glow,from+.45,from+w-.45,d/2,high-.15,.12,.03,bulb)
  f.lamp(pen,mid,d/2,high-.38,6,.7,bulb)
 }
 for(let y=low+2.25;y<high-.12;y+=3.2){
  for(const side of [-1,1]){
   const u=mid+side*(w/2-.12)
   f.lamp(pen,u,d*.5,y,5,.7,bulb)
   if(q)f.box(glow,u,d/2,y,.04,.9,.12,bulb)
  }
 }
}

/** The front of a shaft between two concourses, from the ceiling of the one below, `clear` metres over its floor, to the
 * floor above. Between the two it passes the space over that ceiling, which nobody should see over the handrail or be
 * able to climb into. The ends of a straight machine follow the wall, so its front turns to meet them. */
export function shaftFront(f:Frame,pen:Pens,bay:Bay,clear:number,tone:Tone,site?:Site){
 const low=clear-.06-bay.rise,high=-.02,v=.03
 if(high-low<.25)return
 if(!site){f.run(pen.s,-f.width/2,f.width/2,v,low,.06,high-low,tone);return}
 const {start}=machine(f,bay),end=f.width/2-(start+f.width/2),[a,b]=site.ends
 const line=[a.point(-a.width/2,v,low),a.point(a.width/2,v,low),f.point(start,v,low),f.point(end,v,low),b.point(-b.width/2,v,low),b.point(b.width/2,v,low)]
 for(let i=1;i<line.length;i++)if(Math.hypot(line[i].x-line[i-1].x,line[i].z-line[i-1].z)>.01)pen.s.beam(up(line[i-1],(high-low)/2),up(line[i],(high-low)/2),.06,high-low,tone)
}

/** In a bowl sunk into the ground, the lowest stop is under the street, with no lobby to come out into. It gets a small
 * landing of its own, walled off from the frame of the building around it. */
export function footRoom(f:Frame,pen:Pens,bay:Bay,tone:Tone){
 const y=-bay.rise,half=f.width/2,deep=2.2,tall=Math.min(2.7,bay.rise-.4),t=.12,{s}=pen
 deck(f,pen,-half,half,y,y,-deep,.02,.2,tone)
 f.run(s,-half,half,-deep-t,y-.2,t,tall+.2,tone)
 for(const side of [-1,1])f.box(s,side*(half-t/2),-deep/2,y-.2,t,deep,tall+.2,tone)
 deck(f,pen,-half,half,y+tall+t,y+tall+t,-deep-t,.02,t,tone)
 // From its ceiling up to the concourse floor the shaft stays closed.
 if(bay.rise-tall-t>.05)f.run(s,-half,half,.0,y+tall,.06,bay.rise-tall-.02,tone)
}

/** A flight can run either way and its room can face in or out.
 * The upper face must carry a player in all four orientations. */
function topFace(s:Surface,a:V,b:V,c:V,d:V,color:Tone,down=false){
 const up=(c.z-a.z)*(d.x-b.x)>(c.x-a.x)*(d.z-b.z)
 if(up!==down)s.quad(a,b,c,d,color)
 else s.quad(d,c,b,a,color)
}

/** Horizontal slab or sloping waist between two cross sections. End
 * sections are vertical, so adjoining runs share their full bearing. */
function deck(f:Frame,pen:Pens,a:number,b:number,y:number,z:number,near:number,far:number,thick:number,tone:Tone,under:Tone=tone){
 const s=pen.s,p=f.point(a,near,y),q=f.point(b,near,z),r=f.point(b,far,z),t=f.point(a,far,y),low=(v:V)=>up(v,-thick)
 topFace(s,p,q,r,t,tone)
 topFace(s,low(p),low(q),low(r),low(t),under,true)
 for(const [a,b] of [[p,q],[q,r],[r,t],[t,p]])s.quad(a,low(a),low(b),b,under)
}
/** A slab under the foot of a shaft that comes down to the street, level with its last tread. */
function footing(f:Frame,pen:Pens,bay:Bay,tone:Tone){
 if(bay.ground)deck(f,pen,-f.width/2,f.width/2,-bay.rise,-bay.rise,-.6,bay.depth,.3,tone,shade(tone,.7))
}
export function switchback(f:Frame,pen:Pens,bay:Bay,q:Detail,t:Tones,code:EgressCode,ramp:boolean,top=true){
 const {s,steel,glow}=pen,k=t.look,o=build(k,t),w=f.width,d=bay.depth,each=(d-flight.wall)/2,L=flight.landing,limit=w/2-L
 const steps=stairPlan(bay.rise,code,w),slope=rampPlan(bay.rise,code),flights=ramp?slope.flights:steps.flights
 const exit=bay.exit??1
 let y=0
 for(let j=0;j<flights;j++){
  const dir=j%2?-exit:exit,v=dir>0?each/2:each/2+each+flight.wall
  const at=(u:number,out:number,h:number)=>f.point(u,v+out,h),e=each/2-.065
  const n=steps.counts[j],drop=ramp?slope.drop:n*steps.riser,z=y-drop
  const a=dir*limit,b=-a
  const hand=(a:number,b:number,y:number,z:number)=>{
   for(const side of [-1,1])guard(pen,at(a,side*(e-.045),y),at(b,side*(e-.045),z),o,q)
  }
  if(ramp){
   const run=(2*limit-slope.landing*(slope.runs-1))/slope.runs
   for(let i=0;i<slope.runs;i++){
    const u=a-dir*i*(run+slope.landing),end=u-dir*run,h=y-drop*i/slope.runs,next=y-drop*(i+1)/slope.runs
    deck(f,pen,u,end,h,next,v-e,v+e,.2,o.tread,o.under);hand(u,end,h,next)
    if(i<slope.runs-1){
     deck(f,pen,end,end-dir*slope.landing,next,next,v-e,v+e,.2,o.tread,o.under)
     hand(end,end-dir*slope.landing,next,next)
    }
   }
  }else{
   // n risers enclose n-1 goings. Extend a landing to take up any
   // unused length instead of stretching the treads to fit the shaft.
   const tread=steps.going,h=steps.riser,end=a-dir*(n-1)*tread
   if(o.open){
    for(const side of [-1,1])s.beam(at(a,side*(e-.06),y-.16),at(end,side*(e-.06),z-.16),.09,.28,o.under)
   }else deck(f,pen,a,end,y-h,z,v-e,v+e,.17,o.under)
   if(q)for(let i=0;i<n;i++){
    const x=a-dir*tread*i,level=y-h*(i+1),next=x-dir*tread
    if(!o.open){
     s.quad(at(x,-e,level),at(x,e,level),at(x,e,level+h),at(x,-e,level+h),o.riser)
     s.quad(at(x-dir*.003,-e,level+h-.055),at(x-dir*.003,e,level+h-.055),at(x-dir*.003,e,level+h),at(x-dir*.003,-e,level+h),o.edge)
    }
    if(i===n-1)break
    if(o.open)f.box(s,(x+next)/2,v,level-.045,tread+.01,e*2,.045,o.tread)
    else{
     topFace(s,at(x,-e,level),at(next,-e,level),at(next,e,level),at(x,e,level),o.tread)
     for(const side of [-e,e])s.tri(at(x,side,level),at(next,side,level),at(next,side,level-h),o.riser)
    }
    topFace(s,at(next+dir*.055,-e,level+.003),at(next,-e,level+.003),at(next,e,level+.003),at(next+dir*.055,e,level+.003),o.edge)
   }
   hand(a,end,y,z+h)
   if(Math.abs(b-end)>.001){
    deck(f,pen,end,b,z,z,v-e,v+e,.2,o.tread,o.under)
    hand(end,b,z+h,z)
   }
  }
  if(j<flights-1){
   const edge=b-dir*(L-.1)
   deck(f,pen,b,b-dir*L,z,z,.04,d-.05,.21,o.tread,o.under)
   guard(pen,f.point(edge,.1,z),f.point(edge,d-.13,z),o,q,false)
   for(const x of [.09,d-.14])guard(pen,f.point(b,x,z),f.point(edge,x,z),o,q,false)
   if(q)f.box(glow,(b+edge)/2,d/2,z-.23,.8,.13,.02,bulb)
  }
  y=z
 }
 shaft(f,pen,o,bay,q,top)
 footing(f,pen,bay,o.tread)
 // The well and its guard change ends together after an odd flight.
 const edge=exit*limit,other=-exit*(w/2-.08)
 guard(pen,f.point(other,.045,0),f.point(edge,.045,0),o,q,false)
 if(top)guard(pen,f.point(edge,exit>0?each+flight.wall:.07,0),f.point(edge,exit>0?d-.09:each,0),o,q,false)
 for(const u of [-w/2+.12,w/2-.12]){
  for(const v of [.13,d-.16])f.box(steel,u,v,-bay.rise,.19,.19,bay.rise,o.rail)
 }
 const id=ramp?'ramp':'stairs'
 sign(f,pen,k,id,exit*(w-L)/2,0,L)
 if(bay.first){
  const entry=flights%2?-exit:exit
  sign(f,pen,k,id,entry*(w-L)/2,-bay.rise,L)
  // Close off the underside beside the entrance at the foot of a core.
  const a=-entry*w/2,b=entry*limit
  f.run(s,Math.min(a,b),Math.max(a,b),.035,-bay.rise,.07,1.03,o.wall)
 }
}

/** A straight truss between the two combs, in the straight frame of its
 * bay. The boarding landing is the same on every level of a bank, so a
 * shorter machine leaves more floor where it lets people off. */
export function machine(f:Frame,bay:Bay){
 const e=escalatorPlan(bay.rise),start=-f.width/2+e.landing,end=start+e.run
 const point=(x:number,v:number,h:number)=>f.point(x,v,h)
 return{start,end,lower:start+e.flat,upper:end-e.flat,point}
}

/** The landings of a straight bank follow the wall behind them. Each has the end wall of the
 * bay, glass along the outer wall and its share of the roof, and a return closes the gap
 * between that glass and the straight glass behind the machines. */
function landings(f:Frame,pen:Pens,o:Build,bay:Bay,q:Detail,top:boolean,site:Site,span:[number,number]){
 const {s,glass,steel}=pen,low=-bay.rise,high=top?Math.max(2.8,bay.head):0,tall=high-low,d=site.depth,pane='#c1d4da'
 for(const [i,g] of site.ends.entries()){
  const w=g.width,u=(i?1:-1)*(w/2-.05),a=g.point(u,.02,low),b=g.point(u,d,low)
  s.beam(up(a,tall/2),up(b,tall/2),.1,tall,o.wall)
  if(q)g.box(steel,u,.06,low,.12,.14,tall,o.rail)
  const p=g.point(-w/2,d-.04,low),r=g.point(w/2,d-.04,low)
  glass.quad(p,up(p,tall),up(r,tall),r,pane)
  if(q)for(const v of [p,r])steel.beam(v,up(v,tall),.065,.085,o.rail)
  if(top)g.run(s,-w/2,w/2,d/2,high-.12,d,.12,blend(o.wall,'#ffffff',.3))
  // From the end of the straight glass back to the wall.
  if(site.back-bay.depth>.06){
   const x=span[i],near=f.point(x,bay.depth-.04,low),far=f.point(x,site.back-.04,low)
   glass.quad(near,up(near,tall),up(far,tall),far,pane)
  }
 }
}
export function escalators(f:Frame,pen:Pens,bay:Bay,q:Detail,t:Tones,top=true,site?:Site){
 const {s,glass,steel,glow}=pen,k=t.look,o=build(k,t),w=f.width,h=bay.rise
 const {start,end,lower,upper,point}=machine(f,bay),n=Math.max(1,Math.round(bay.units))
 const casework=blend(t.steel,'#343c42',.55),trim='#bcc6cb',rubber='#202629',step='#515b61',yellow='#f6c04a'
 const bottom=-h,run=upper-lower
 for(let i=0;i<n;i++){
  const v=flight.escalator*(i+.5),at=(x:number,z:number,y:number)=>point(x,v+z,y)
  // A boxed truss and the enclosed step return. The inclined casing and
  // both end pits meet at vertical sections, with no exposed diagonal web.
  const section=(a:number,b:number,y:number,z:number)=>{
   const half=.698
   for(const j of [-half,half]){
    s.quad(at(a,j,y-.84),at(b,j,z-.84),at(b,j,z+.07),at(a,j,y+.07),casework)
    steel.beam(at(a,j,y+.07),at(b,j,z+.07),.072,.066,trim)
    s.beam(at(a,j,y-.78),at(b,j,z-.78),.04,.075,shade(casework,.74))
   }
   s.quad(at(a,-half,y-.84),at(b,-half,z-.84),at(b,half,z-.84),at(a,half,y-.84),casework)
   for(const side of [-1,1]){
    const inboard=side*.51,outboard=side*.698
    steel.quad(at(a,inboard,y+.13),at(b,inboard,z+.13),at(b,outboard,z+.13),at(a,outboard,y+.13),trim)
    steel.quad(at(a,inboard,y-.105),at(b,inboard,z-.105),at(b,inboard,z+.13),at(a,inboard,y+.13),'#79868e')
    glass.quad(at(a,side*.612,y+.12),at(b,side*.612,z+.12),at(b,side*.612,z+.96),at(a,side*.612,y+.96),'#a3c8d4')
    if(q)glow.beam(at(a,side*.558,y+.145),at(b,side*.558,z+.145),.025,.018,'#fff2ce')
   }
  }
  section(start,lower,bottom,bottom);section(lower,upper,bottom,0);section(upper,end,0,0)
  // Full treads and risers, with grooves across the landing plates and
  // yellow demarcation on every nose. Keep all of the return enclosed.
  const tread=(a:number,b:number,y:number,marked:boolean)=>{
   topFace(steel,at(a,-.504,y),at(b,-.504,y),at(b,.504,y),at(a,.504,y),step)
   const nose=marked?.032:.012
   topFace(s,at(a,-.505,y+.004),at(a+nose,-.505,y+.004),at(a+nose,.505,y+.004),at(a,.505,y+.004),marked?yellow:rubber)
   if(q>1)for(const side of [-1,1])s.beam(at(a,side*.479,y+.004),at(b,side*.479,y+.004),.019,.006,yellow)
  }
  const m=Math.ceil(h/.2)
  if(!q)topFace(s,at(lower,-.51,bottom),at(lower,.51,bottom),at(upper,.51,0),at(upper,-.51,0),step)
  else for(let j=0;j<m;j++){
   const a=lower+run*j/m,b=lower+run*(j+1)/m,y=bottom+h*(j+1)/m
   steel.quad(at(a,-.505,y-h/m),at(a,.505,y-h/m),at(a,.505,y),at(a,-.505,y),'#394148')
   tread(a,b,y,true)
  }
  for(const [x,y,dir] of [[start,bottom,1],[end,0,-1]]){
   const flat=lower-start,count=Math.round(flat/.4)
   for(let j=0;j<count;j++){
    const a=x+dir*j*flat/count,b=a+dir*flat/count
    tread(Math.min(a,b),Math.max(a,b),y,false)
   }
   s.quad(at(x,-.698,y-.84),at(x,.698,y-.84),at(x,.698,y),at(x,-.698,y),casework)
   const plate=(a:number,b:number,c:Tone,dy:number)=>topFace(steel,at(x-dir*a,-.62,y+dy),at(x-dir*a,.62,y+dy),at(x-dir*b,.62,y+dy),at(x-dir*b,-.62,y+dy),c)
   plate(0,.85,trim,.012);plate(-.07,.02,yellow,.018)
   if(q)for(let j=1;j<9;j++)plate(j*.09,j*.09+.009,step,.018)
   for(const side of [-1,1]){
    const z=side*.612
    // The handrail wraps around the newel and returns through a boot.
    let prev=at(x+.08*dir,z,y+.965)
    for(let j=1;j<=10;j++){
     const theta=Math.PI*j/10,next=at(x+dir*(.08-.37*Math.sin(theta)),z,y+.595+.37*Math.cos(theta))
     glass.tri(at(x+.1*dir,z,y+.595),prev,next,'#a3c8d4')
     steel.beam(prev,next,.09,.067,rubber);prev=next
    }
    steel.beam(prev,at(x+dir*.28,z,y+.13),.09,.067,rubber)
    steel.beam(at(x-.17*dir,z,y+.13),at(x+.37*dir,z,y+.13),.19,.24,casework)
    if(q){
     const lamp=i%2===(dir===1?0:1)?'#60e3a3':'#f05f51'
     glow.beam(at(x-.181*dir,z,y+.09),at(x-.181*dir,z,y+.17),.088,.025,lamp)
    }
   }
  }
  // Rounded transitions between the horizontal and inclined handrails.
  for(const z of [-.612,.612]){
   const rail=(a:V,b:V)=>steel.beam(a,b,.09,.067,rubber)
   let prev=at(start+.08,z,bottom+.965)
   for(const [x,y,dir] of [[lower,bottom,1],[upper,0,-1]]){
    const c=at(x,z,y+.965),a=at(x-.32,z,y+.965-(dir<0?.32*h/run:0)),b=at(x+.32,z,y+.965+(dir>0?.32*h/run:0))
    rail(prev,a);prev=a
    for(let j=1;j<=5;j++){
     const t=j/5,next=mix(mix(a,c,t),mix(c,b,t),t)
     rail(prev,next);prev=next
    }
   }
   rail(prev,at(end-.08,z,.965))
  }
 }
 const glazed={...o,back:'glass' as const},span:[number,number]=[start,w/2-(start+w/2)]
 if(site){
  shaft(f,pen,glazed,bay,q,top,span)
  landings(f,pen,glazed,bay,q,top,site,span)
 }else shaft(f,pen,glazed,bay,q,top)
 footing(f,pen,bay,shade(t.concrete,.9))
 // Guard only the void. Both level approaches stay open to the aisle.
 const g={...o,guard:'glass' as const,rail:'#606c73'}
 const pieces=f.divisions(end-start)
 for(let i=0;i<pieces;i++)guard(pen,f.point(lerp(start,end,i/pieces),.025,0),f.point(lerp(start,end,(i+1)/pieces),.025,0),g,q,false)
 // A landing stops at the void beside the machines, and the one over the foot of the last flight stops at nothing but void.
 const deep=(site?.back??bay.depth)-.06,beside=flight.escalator*n
 for(const [x,from] of [[start,top?.025:beside],[end,beside]])if(deep-from>.35)guard(pen,f.point(x,from,0),f.point(x,deep,0),g,q,false)
 sign(f,pen,k,'escalator',end+1.17,0,2.28)
 if(bay.first)sign(f,pen,k,'escalator',-w/2+1.25,-h,2.28)
 if(!top)sign(f,pen,k,'escalator',-w/2+1.25,0,2.28)
}

/** The colour of the lift doors that go with this kind of stair. */
export const liftDoor=(kind?:string):Tone=>kind==='Brick'?'#b08d57':'#b5bfc5'
/** One continuous hoistway per car. Its front has a sill, a doorway, jambs and a header at each stop. Nothing spans
 * the car path: the doors slide and the car comes, so both are kept apart from the drawing (see doors.ts). */
export function lift(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,glass,steel}=pen,k=t.look,w=f.width,d=bay.depth,n=Math.max(1,Math.round(bay.units)),kind=k?.stairs??'Concrete',clear=kind==='Glass'||kind==='Steel'
 const wall=kind==='Core'?k!.accent:kind==='Brick'?k!.wall:kind==='Curved'?'#f3f0e8':t.concrete,metal='#8b969e'
 const low=-bay.rise,high=bay.last?Math.max(3.4,h):0,height=high-low
 f.run(s,-w/2,w/2,d-.075,low,.15,height,wall)
 for(let j=0;j<=n;j++){
  const u=(w-.14)*(j/n-.5)
  s.beam(f.point(u,.02,low+height/2),f.point(u,d,low+height/2),.14,height,wall)
 }
 if(bay.last)f.run(s,-w/2,w/2,d/2,high-.16,d,.16,wall)
 if(bay.first)f.run(s,-w/2,w/2,d/2,low-.22,d,.22,wall)
 for(const [i,u] of f.along(n).entries()){
  for(const side of [-1,1]){
   f.box(steel,u+side*1.04,d/2,low,.075,.08,height,metal)
   if(clear)f.box(steel,u+side*.46,d-.28,low,.025,.025,height,ink)
  }
  const front=(y:number,head:number)=>{
   const half=w/(2*n)
   for(const side of [-1,1]){
    f.box(s,u+side*(half+.6)/2,.079,y,half-.6,.15,2.18,wall)
    f.box(steel,u+side*.63,-.014,y,.09,.14,2.25,metal)
   }
   f.box(steel,u,-.02,y,1.26,.22,.022,metal)
   f.box(steel,u,-.015,y+2.16,1.35,.14,.1,metal)
   f.box(clear?glass:s,u,.075,y+2.18,2*half,.15,head-2.18,clear?'#a6c6cf':wall)
   f.box(s,u,-.03,y+2.27,.4,.075,.14,ink)
   glow.beam(f.point(u-.059,-.075,y+2.31),f.point(u,-.075,y+2.365),.028,.025,'#fff5cc')
   glow.beam(f.point(u,-.075,y+2.365),f.point(u+.059,-.075,y+2.31),.028,.025,'#fff5cc')
   f.box(steel,u+.88,-.028,y+.92,.155,.05,.38,metal)
   for(const z of [1.03,1.18])f.box(glow,u+.88,-.058,y+z,.058,.02,.055,'#ffca73')
   if(q&&pen.atlas)f.sign(pen,'digit:'+(i+1)%10,u-.92,-.04,y+1.5,.32)
   f.lamp(pen,u,-.8,y+2.32,3.6,.6,bulb)
  }
  // Each storey builds its bottom door, only the roof builds the last one.
  front(low,bay.rise)
  if(bay.last)front(0,high)
 }
 if(bay.rise>=2.8)sign(f,pen,k,'lifts',0,low,w-.2)
 if(bay.last)sign(f,pen,k,'lifts',0,0,w-.2)
}
