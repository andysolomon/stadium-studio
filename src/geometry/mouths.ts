/**
 * The end of the teams' way that lies open between the front rows, and what reaches from it toward the field. Each kind
 * is drawn from the same few measures, so any of them fits any tier that has a way out. Sizes are working figures.
 */
import {playersWay,type Deck} from '../engine/layout'
import {level,sample,shifted,type Plan} from '../engine/plan'
import type {Look} from '../interiors/look'
import type {Cladding} from './skins'
import {Lights,Surface,Sweep,V,add,blend,diff,length,mix,mul,radial,shade,type Tone} from './surface'
import {plaque} from './tunnels'
import type {Detail} from './types'
import type {Signs} from './signage'

export type Pen={s:Sweep;skins:Cladding;glow:Surface;steel:Surface;print:Surface;panes:Surface;lights:Lights;atlas?:Signs;q:Detail}
export const both=[-1,1] as const
const unit=(a:V)=>mul(a,1/(length(a)||1)),ink='#15181b',steelTone='#c2c8cc',clear='#cfe3ea'
/** Square to a line across the passage, on the side `way` points to. On a measured outline the passage itself leans a little from it. */
export const square=(across:V,way:V)=>{const n=unit(V(-across.z,0,across.x));return n.x*way.x+n.z*way.z<0?mul(n,-1):n}
type Opening={pen:Pen;on:Surface;k:Look;
 /** `o` runs out toward the field from the last row over the passage, `u` to one side of the middle. */
 at:(o:number,u:number,y:number)=>V;out:V;across:V
 /** Half the width, how far the rows reach over the floor, how far what is drawn here may reach, and the height under the last row. */
 w:number;deep:number;reach:number;lintel:number;
 /** How high the front row stands, and whether there is open ground before it. */
 front:number;field:boolean;lit:boolean}

/** What the opening is built of where it is part of the building. */
function masonry(k:Look):Tone{return k.walls==='Painted'||k.walls==='Open'?'#d8d0be':k.walls==='Metal'?blend(k.wall,'#4c565c',.5):k.wall}
/** A hoop over the way, as points from one foot round to the other: `half` wide, `h` high, with corners of `r`. */
function hoop(m:Opening,o:number,half:number,h:number,r=.7,g=0){
 const pts:[number,number][]=[[-half,.05],[-half,h-r]]
 for(let i=1;i<6;i++){const a=Math.PI/2*i/6;pts.push([-half+r-r*Math.cos(a),h-r+r*Math.sin(a)])}
 pts.push([-half+r,h],[half-r,h])
 for(let i=5;i;i--){const a=Math.PI/2*i/6;pts.push([half-r+r*Math.cos(a),h-r+r*Math.sin(a)])}
 pts.push([half,h-r],[half,.05])
 return pts.map(([u,y])=>m.at(o,u*(1-g),y*(1-g)))
}
/** An arch set into the opening and a pier to each side of it at the front row, in the stone, brick or steel of the building. */
function flush(m:Opening){
 const {pen,on,k,at,out,across,w,deep,lintel}=m,body=masonry(k),pale=shade(body,1.14),dark=shade(body,.82),steel=k.walls==='Metal',hw=w-.2,o=.17
 for(const u of both){
  for(let i=0,n=pen.q?5:1,spring=steel?lintel:lintel-.62;i<n;i++)on.prism(at(o,u*(w-.11),spring*(i+.5)/n),mul(across,.22),V(0,spring/n-(n>1?.02:0),0),mul(out,i%2?.34:.3),i%2?pale:body)
  // A pier ends the wall of the front row, with a cap on it.
  const high=Math.max(1.15,m.front+.5),p=deep+.16
  on.prism(at(p,u*(w+.2),high/2),mul(across,.36),V(0,high,0),mul(out,.36),body);on.prism(at(p,u*(w+.2),high+.05),mul(across,.46),V(0,.1,0),mul(out,.46),pale)
  if(pen.q&&!steel)on.prism(at(p,u*(w+.2),.12),mul(across,.42),V(0,.24,0),mul(out,.42),dark)
  if(m.lit)pen.glow.prism(at(p,u*(w+.2),high+.16),mul(across,.2),V(0,.14,0),mul(out,.2),'#fff3d8')
 }
 if(steel){
  // A plate girder on two posts, with a knee at each corner and its bolts on show.
  on.prism(at(o,0,lintel-.12),mul(across,2*w-.02),V(0,.24,0),mul(out,.32),k.accent)
  for(const u of both){on.beam(at(o,u*(w-.2),lintel-.72),at(o,u*(w-.72),lintel-.22),.14,.1,dark);if(pen.q)for(let i=0;i<4;i++)pen.steel.rod(at(o+.16,u*(w-.24-i*.14),lintel-.12),at(o+.2,u*(w-.24-i*.14),lintel-.12),.03,steelTone,6)}
 }else{
  const spring=lintel-.62,rise=.57,n=pen.q?11:7,point=(i:number,g=0)=>{const a=Math.PI*i/n;return at(o,-Math.cos(a)*(hw+g),spring+Math.sin(a)*(rise+g))}
  for(let i=0;i<n;i++){
   const a=point(i,.06),b=point(i+1,.06),key=i===(n-1)/2
   on.beam(a,b,key?.38:.32,.14,key?k.accent:i%2?pale:body)
   for(const f of [-.13,.13]){const c=point(i,.1),d=point(i+1,.1),lift=(v:V)=>add(V(v.x,at(0,0,lintel).y,v.z),mul(out,f)),face=f>0?body:shade(body,.7);on.quad(add(c,mul(out,f)),add(d,mul(out,f)),lift(d),lift(c),face)}
   if(m.lit)pen.glow.beam(add(point(i,-.02),mul(out,.16)),add(point(i+1,-.02),mul(out,.16)),.04,.05,blend(k.accent,'#ffffff',.55))
  }
 }
}
/** Hoops on wheels with cloth or clear sheet between them, run out over the heads of the teams. */
function cover(m:Opening,see:boolean){
 const {pen,on,k,at,w,reach,lintel}=m,start=.3,n=Math.max(3,Math.round((reach-start)/(see?.8:.62))),half=w-.1,h=Math.min(2.5,lintel-.04)
 for(let i=0;i<n;i++){
  const o0=start+(reach-start)*i/n,o1=start+(reach-start)*(i+1)/n,A=hoop(m,o0,half,h),C=hoop(m,o1,half,h),last=A.length-1
  if(see){
   for(let j=0;j<last;j++)pen.panes.quad(A[j],A[j+1],C[j+1],C[j],clear)
   for(const j of [1,7,8,last-1])if(pen.q||j===7)pen.steel.beam(A[j],C[j],.035,.035,steelTone)
  }else{
   // Each length is drawn in at its middle, as cloth hangs between hoops.
   const B=hoop(m,(o0+o1)/2,half,h,.7,.035),banded=k.cloth==='Banded'&&i%2
   for(let j=0;j<last;j++){const tone=banded||k.cloth==='Stripe'&&(j===3||j===last-4)?k.second:k.accent;on.quad(A[j],A[j+1],B[j+1],B[j],tone);on.quad(B[j],B[j+1],C[j+1],C[j],shade(tone,.88))}
  }
  if(pen.q||see)for(let j=0;j<last;j++)pen.steel.beam(C[j],C[j+1],.045,.045,see?k.accent:steelTone)
  if(pen.q)for(const u of both)pen.steel.rod(at(o1,u*half-.03,.06),at(o1,u*half+.03,.06),.055,ink,8)
 }
}
/** A flat roof on slim posts, glazed down both sides, so the teams are seen all the way out. */
function glazed(m:Opening){
 const {pen,on,k,at,out,across,w,deep,lintel}=m,end=m.reach+.15,h=Math.min(2.5,lintel-.06),half=w-.07,from=.25,long=end-from
 on.prism(at(from+long/2,0,h+.07),mul(across,2*w+.3),V(0,.12,0),mul(out,long),'#eceeee')
 on.prism(at(end+.02,0,h+.08),mul(across,2*w+.34),V(0,.26,0),mul(out,.06),k.accent);plaque(pen,'title',at(end+.055,0,h+.08),mul(out,-1),.2)
 pen.glow.prism(at(from+long/2,0,h-.005),mul(across,.1),V(0,.02,0),mul(out,long-.3),'#fdf6e6')
 const n=Math.max(2,Math.round(long/1.25))
 for(const u of both){
  for(let i=0;i<=n;i++)pen.steel.prism(at(from+long*i/n,u*half,h/2),mul(across,.07),V(0,h,0),mul(out,.07),'#39424a')
  // Inside the rows there is a wall to each side already. The glass starts at its top and comes down to the ground beyond it.
  for(let i=0;i<n;i++){const a=from+long*i/n,b=from+long*(i+1)/n,low=b>deep+.3?.12:m.front+.08;if(h-low>.3)pen.panes.quad(at(a,u*half,low),at(b,u*half,low),at(b,u*half,h),at(a,u*half,h),clear)}
  if(pen.q)pen.steel.beam(at(deep,u*half,1.02),at(end,u*half,1.02),.05,.05,steelTone)
 }
}
/** Pads on both sides out to the edge of the field, in the two colours by turns, under a padded lintel. */
function padded(m:Opening){
 const {pen,on,k,at,out,across,w,deep,lintel}=m,long=Math.max(.5,m.reach-deep),n=Math.max(1,Math.round(long/1.1)),high=m.field?1.5:1.1
 for(const u of both){
  for(let i=0;i<n;i++)on.prism(at(deep+long*(i+.5)/n,u*(w+.14),high/2),mul(out,long/n-.03),V(0,high,0),mul(across,.28),i%2?k.second:k.accent)
  pen.steel.beam(at(deep,u*(w+.14),high+.08),at(deep+long,u*(w+.14),high+.08),.05,.05,steelTone)
  on.prism(at(.14,u*(w-.1),lintel/2),mul(across,.2),V(0,lintel,0),mul(out,.28),k.second)
 }
 on.prism(at(.14,0,lintel-.1),mul(across,2*w-.4),V(0,.2,0),mul(out,.28),k.accent)
}
/** Fat tubes of air, side by side, with the venue's name over the way through. */
function inflated(m:Opening){
 const {pen,on,k,at,out,across,w,deep}=m,r=m.field?.36:.26,rings=m.field?3:1,half=w+r+.05,h=m.field?3:2.75
 for(let i=0;i<rings;i++){
  const o=deep+r+.1+i*r*1.75,line=hoop(m,o,half,h,1.15),tone=i%2?k.second:k.accent
  // Each length runs on a little into the next, so no gap opens on the outside of a bend.
  for(let j=0;j<line.length-1;j++){const way=mul(unit(diff(line[j+1],line[j])),r*.14);on.rod(diff(line[j],way),add(line[j+1],way),r,tone,pen.q?10:7)}
  for(const u of both)on.prism(at(o,u*half,.05),mul(across,2*r+.16),V(0,.1,0),mul(out,2*r),ink)
 }
 const o=deep+2*r+.14+(rings-1)*r*1.75
 on.prism(at(o,0,h+.02),mul(across,2.7),V(0,.5,0),mul(out,.08),ink);plaque(pen,'title',at(o+.05,0,h+.02),mul(out,-1),.32)
 if(pen.q&&m.field)for(const u of both)on.beam(at(deep+r,u*(half+.2),h-.9),at(deep+r,u*(half+1.15),.02),.025,.025,'#e9e6dc')
}
/** Two low gates that stand open onto a wide mat, and a rail along the top of each wall. */
function gated(m:Opening){
 const {pen,on,k,at,w,deep}=m,o=deep+.1,high=1.2,reach=m.field?w-.05:.9
 for(const u of both){
  const side=u*(w+.1),far=side+u*.18
  pen.steel.rod(at(o,side,0),at(o,side,1.75),.065,ink,8);pen.steel.rod(at(o,side,1.75),at(o,side,1.84),.085,k.accent,8)
  // Each leaf is folded back along the side of the mat.
  const A=at(o+.08,side,0),B=at(o+.08+reach,far,0),leaf=(t:number,y:number)=>add(mix(A,B,t),V(0,y,0))
  for(const y of [.14,high])pen.steel.beam(leaf(0,y),leaf(1,y),.05,.05,k.accent)
  for(const t of [0,1])pen.steel.beam(leaf(t,.14),leaf(t,high),.05,.05,k.accent)
  if(pen.q)for(let i=1;i<9;i++)pen.steel.beam(leaf(i/9,.14),leaf(i/9,high),.022,.022,steelTone)
  pen.steel.beam(leaf(0,.14),leaf(1,high),.03,.03,k.accent)
  pen.steel.beam(at(.1,u*(w+.04),m.lintel+.2),at(deep,u*(w+.04),m.front+.95),.05,.05,steelTone)
 }
 // A mat as wide as the gates lets a whole squad, or a cart, through.
 const wide=m.field?w+.9:w+.15,end=m.field?m.reach+1.9:m.reach+.4,tone='#5d6265'
 on.quad(at(o+.1,-w,.014),at(o+.1,w,.014),at(end,wide,-.03),at(end,-wide,-.03),tone)
 if(pen.q)for(let i=1;i<4;i++){const t=i/4,y=.02-.046*t,half=w+(wide-w)*t-.15;on.beam(at(o+.1+(end-o-.1)*t,-half,y),at(o+.1+(end-o-.1)*t,half,y),.07,.01,'#dadfd8')}
}
/** A heavy curtain drawn to both sides, under a pelmet with the venue's colours on it, and a short pad at each corner. */
function curtained(m:Opening){
 const {pen,on,k,at,out,across,w,deep,lintel}=m,cloth=blend(k.accent,'#ffffff',.1),top=lintel-.06
 pen.steel.beam(at(.16,-w+.02,top),at(.16,w-.02,top),.05,.05,steelTone)
 on.prism(at(.27,0,lintel-.16),mul(across,2*w-.04),V(0,.3,0),mul(out,.05),k.accent);on.prism(at(.3,0,lintel-.29),mul(across,2*w-.04),V(0,.05,0),mul(out,.03),k.second)
 for(const u of both){
  const n=pen.q?8:4,wide=.48,fold=(i:number,y:number)=>at(.16+(i%2?.075:-.075),u*(w-.04-wide*(y<.1?1.12:1)*i/n),y)
  for(let i=0;i<n;i++)on.quad(fold(i,.04),fold(i+1,.04),fold(i+1,top),fold(i,top),i%2?cloth:shade(cloth,.72))
  on.prism(at(.16,u*(w-.28),1.15),mul(across,.52),V(0,.08,0),mul(out,.22),k.second)
  const long=Math.max(.35,m.reach-deep);on.prism(at(deep+long/2,u*(w+.12),.55),mul(out,long),V(0,1.1,0),mul(across,.24),k.accent)
 }
}
/** The opening through the front rows at one tunnel, from `from` to `to` along the tier, and the field entrance it has. */
export function mouth(pen:Pen,on:Surface,plan:Plan,d:Deck,x:{from:number;to:number;stop:number},k:Look,floor:Tone,field:boolean){
 const row=d.rows[x.stop],near=level(d.front,0),far=level(shifted(row.back,.04),0),end=(t:number,e:typeof near)=>radial(sample(plan,d.part,t,e),0)
 const a0=end(x.from,near),b0=end(x.to,near),a1=end(x.from,far),b1=end(x.to,far),c0=mix(a0,b0,.5),c1=mix(a1,b1,.5),deep=length(diff(c1,c0)),out=unit(diff(c0,c1)),across=unit(diff(b0,a0)),w=Math.min(length(diff(b0,a0)),length(diff(b1,a1)))/2
 const at=(o:number,u:number,y:number)=>add(add(c1,mul(out,o)),add(mul(across,u),V(0,y,0)))
 const reach=deep+(field?Math.min(2.6,d.front.d0+.8):Math.min(.6,d.front.d0)),lintel=Math.max(playersWay.height,row.front.y0-d.config.thickness+.06)
 const m:Opening={pen,on,k,at,out,across,w,deep,reach,lintel,front:d.front.y0,field,lit:k.passage==='Lit'||k.passage==='Screens'}
 on.quad(at(-.1,-w,.012),at(-.1,w,.012),at(deep,w,.012),at(deep,-w,.012),shade(floor,.62));on.quad(at(deep,-w,.012),at(deep,w,.012),at(reach+.9,w,-.04),at(reach+.9,-w,-.04),shade(floor,.62))
 for(const side of both)on.beam(at(0,side*(w-.12),.016),at(deep,side*(w-.12),.016),.08,.01,k.accent)
 // The walls through the rows, as high as the rows beside them: in the venue's colour, dark behind a curtain, or of what the arch is built of.
 const built=k.entrance==='Flush arch',body=built?shade(masonry(k),.94):k.entrance==='Arena curtain'?'#2c3136':k.accent
 for(const side of both){
  const y=d.front.y0,v=side*(w-.025);on.quad(at(0,v,0),at(deep,v,0),at(deep,v,y),at(0,v,lintel),body)
  if(!pen.q)continue
  if(built)for(let i=1;i*.42<lintel-.2;i++){const h=i*.42,o=h<=y?deep:deep*(lintel-h)/Math.max(.1,lintel-y);on.beam(at(.36,v-side*.008,h),at(o,v-side*.008,h),.016,.02,shade(body,.78))}
  else if(k.entrance!=='Glass sides'&&k.entrance!=='Clear cover')for(let i=0;i<3;i++){const o=deep*(.25+.25*i);on.beam(at(o-.2,v-side*.012,.1),at(o+.2,v-side*.012,y*.86),.02,.2,k.second)}
 }
 const brow=row.back.y0+.16-lintel
 if(brow>.2){const face=square(across,out),c=at(.05,0,lintel+brow/2);on.prism(c,mul(across,2*w),V(0,brow,0),mul(face,.06),ink);plaque(pen,'title',add(c,mul(face,.036)),mul(face,-1),Math.min(brow*.8,(2*w-.3)/(pen.atlas?.aspect.title??8)))}
 switch(k.entrance){
  case'Flush arch':return flush(m)
  case'Cloth cover':return cover(m,false)
  case'Clear cover':return cover(m,true)
  case'Glass sides':return glazed(m)
  case'Padded chute':return padded(m)
  case'Inflatable arch':return inflated(m)
  case'Field gate':return gated(m)
 }
 curtained(m)
}
