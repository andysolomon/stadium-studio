import {walkClearance} from '../engine/walk-section'
/** What is over people's heads on a concourse: the soffit, what hangs from it, its lights, and the frames that mark each bay. */
import type {Look} from '../interiors/look'
import {roomHeight} from '../engine/circulation'
import type {Frame,Pens} from './interiors'
import {blend,shade,type Sweep,type Tone,type V} from './surface'
import type {Detail} from './types'

const dark='#2a2f33',bulb='#fff1d6'
export type Over={
 /** Runs along the route, `v` going across it from one line of rooms to the other. */
 route:Frame;length:number;span:number
 /** The ceiling's height at each point across. */
 height:(v:number)=>number
 /** Draws a strip of soffit the length of the stand between two places across the route. */
 strip:(v0:number,y0:number,v1:number,y1:number,tone:Tone)=>void
 columns:number[]
 /** Whether a post can stand at `u` on one side of the route: not in a doorway, nor before a counter. */
 post:(u:number,side:-1|1)=>boolean
 signs:boolean;tall:number}
/** A bent bar through a list of places. */
const bend=(on:Sweep,pts:V[],w:number,h:number,tone:Tone)=>{for(let i=1;i<pts.length;i++)on.beam(pts[i-1],pts[i],w,h,tone)}
/** How far a vault comes down at its sides, where there is the height for one. `room` is what is over a person's head. */
export const vaultDip=(k:Look,room:number,span:number)=>k.ceiling==='Vaulted'&&room>=.5&&span>3?Math.min(.75,room-.2):0
export function ceiling(pen:Pens,lit:Sweep,o:Over,k:Look,q:Detail){
 const {route:f,length:len,span,height}=o,{steel,glow}=pen,mid=span/2,top=height(mid),room=Math.min(height(0),height(span),top)-walkClearance,at=(u:number,v:number,drop:number)=>f.point(u,v,height(v)-drop)
 const finished=k.ceiling==='Finished',tone:Tone=finished?'#e6e3db':k.soffit
 const dip=vaultDip(k,room,span),vault=dip>0,arch=(v:number)=>height(v)-dip*Math.pow(2*v/span-1,2)
 if(vault){for(let i=0;i<8;i++){const a=span*i/8,b=span*(i+1)/8;o.strip(a,arch(a),b,arch(b),'#ece8df')}}
 else o.strip(0,height(0),span,height(span),k.ceiling==='Baffles'?shade(k.sign,.8):tone)
 if(span<=2.4)return
 const along=(gap:number,margin=.8)=>f.along(Math.max(1,Math.round(len/gap)),margin)
 if(finished&&q>1){
  // A finished ceiling is laid in tiles on a grid.
  const grid=shade(tone,.78)
  for(const u of f.along(Math.min(160,Math.round(len/1.2))))lit.beam(at(u,.05,.006),at(u,span-.05,.006),.03,.012,grid)
  for(let v=1.2;v<span-.4;v+=1.2)f.run(lit,-len/2,len/2,v,height(v)-.012,.03,.012,grid)
 }
 // A beam across the route at every column, no deeper than leaves the hung signs in view.
 const spare=room-(o.signs?o.tall+.06:0),drop=Math.min(top>4.4?.8:.48,spare),structural=k.ceiling==='Exposed'||k.ceiling==='Open'
 if(structural&&span>3){
  if(drop>.01&&k.ribs==='None')for(const t of o.columns){const u=(t-.5)*len;lit.beam(at(u,.2,drop/2),at(u,span-.2,drop/2),.4,drop,shade(k.soffit,.82))}
  // Under the beams an air duct, a cable tray and the sprinkler main.
  if(room>=1)f.run(steel,-len/2+.8,len/2-.8,span*.27,height(span*.27)-.95,.62,.36,'#b9bec1')
  if(room>=.4){
   f.run(steel,-len/2+.8,len/2-.8,span*.74,height(span*.74)-Math.min(.62,room-.1),.32,.06,'#7d858a')
   f.run(steel,-len/2+.8,len/2-.8,span*.6,height(span*.6)-Math.min(.58,room-.12),.07,.07,'#a8382c')
  }
 }
 if(k.ceiling==='Baffles'&&room>.3){
  // Fins hung across the route, close enough that the dark soffit only shows from right below.
  const deep=Math.min(.42,room-.12),gap=Math.max(.75,len/220),wood=k.walls==='Timber'||k.lounge==='Coastal'||k.lounge==='Classic'
  for(const [i,u] of along(gap,.3).entries())lit.beam(at(u,.25,deep/2+.05),at(u,span-.25,deep/2+.05),.07,deep,wood?['#b98d5f','#a87c50','#c59a6c'][i%3]:i%6===0?k.accent:'#d9dbd9')
 }
 if(k.ceiling==='Panels'&&room>.35){
  // Rafts with a gap between one and the next, some in the venue's colour.
  const each=3.4
  for(const [i,u] of along(each,.4).entries()){const wide=span*.62,v=i%2?span*.4:span*.6,y=height(v)-Math.min(.42,room-.15);f.box(lit,u,v,y,each-.35,wide,.06,i%5===2?blend(k.accent,'#f3efe6',.15):'#efece4');f.box(glow,u,v,y+.07,each-.6,wide-.3,.015,bulb);f.lamp(pen,u,v,height(v)-.1,3.4,.5,bulb)}
 }
 if(vault){
  // A cove along each side throws its light up the vault, and a rib marks each bay.
  for(const v of [.16,span-.16])f.run(glow,-len/2+.4,len/2-.4,v,arch(v)-.16,.07,.05,'#ffe7bf')
  for(const u of along(4.6)){bend(lit,Array.from({length:9},(_,i)=>f.point(u,span*i/8,arch(span*i/8)-.05)),.28,.1,blend(k.accent,'#f3efe6',.72));for(const v of [.5,span-.5])f.lamp(pen,u,v,arch(v)-.3,4.6,.42,'#ffe7bf')}
 }
 frames(pen,lit,o,k,vault?arch:height,room)
 lamps(pen,o,k,q,vault?arch:height)
}
/** The frames of the building where they come into the concourse. */
function frames(pen:Pens,lit:Sweep,o:Over,k:Look,height:(v:number)=>number,room:number){
 if(k.ribs==='None'||o.span<3)return
 const {route:f,length:len,span}=o,n=Math.max(1,Math.round(len/7)),us=o.columns.length>1?o.columns.map(t=>(t-.5)*len).filter(u=>Math.abs(u)<len/2-.5):f.along(n),side=[-1,1] as const,v=(s:number,off:number)=>s<0?off:span-off
 const tone:Tone=k.ribs==='Struts'?k.accent:k.walls==='Brick'?shade(k.wall,.8):k.walls==='Timber'?'#8a6141':blend(k.soffit,'#f3efe6',.35)
 for(const u of us){
  const stands=side.map(s=>o.post(u,s))
  if(k.ribs==='Portals'||k.ribs==='Arches'){
   const deep=Math.min(.34,room-.1)
   for(const [i,s] of side.entries())if(stands[i]){f.box(lit,u,v(s,.16),0,.42,.32,height(v(s,.16)),tone);f.box(lit,u,v(s,.335),0,.46,.03,.9,k.accent)}
   if(deep>.12)lit.beam(f.point(u,.05,height(.05)-deep/2),f.point(u,span-.05,height(span-.05)-deep/2),.42,deep,tone)
   if(k.ribs==='Arches'&&room>.45)for(const s of side){
    // The corner between post and beam is filled with a curve.
    const r=Math.min(1.5,span*.36,height(v(s,.1))-1.9),y=height(v(s,.1))-deep
    for(let i=0;i<5;i++){const a=Math.PI/2*i/5,b=Math.PI/2*(i+1)/5,p=(t:number)=>f.point(u,v(s,.06+r*(1-Math.cos(t))),y-r*(1-Math.sin(t)));lit.beam(p(a),p(b),.4,.2,tone)}
   }
  }else if(k.ribs==='Fins'){
   for(const [i,s] of side.entries())for(const d of [-.55,0,.55]){const h=height(v(s,.2));if(stands[i])f.box(lit,u+d,v(s,.17),0,.07,.34,h,d?'#e8e6df':k.accent);else if(h>roomHeight+.3)f.box(lit,u+d,v(s,.17),roomHeight+.1,.07,.34,h-roomHeight-.1,d?'#e8e6df':k.accent)}
  }else if(room>.5)for(const s of side){
   // Steel props that spring from the wall over head height and lean out to the slab.
   const foot=f.point(u,v(s,.08),2.15),y=(x:number)=>height(v(s,x))-.04
   for(const [du,x] of [[-1.5,span*.3],[1.5,span*.3],[0,span*.42]] as const)pen.steel.rod(foot,f.point(u+du,v(s,x),y(x)),.07,tone,7,.05)
   f.box(pen.steel,u,v(s,.06),1.95,.3,.12,.34,dark)
  }
 }
}
/** The lights down the route. Where the ceiling is tall they come down to a storey and a bit above the floor. */
function lamps(pen:Pens,o:Over,k:Look,q:Detail,height:(v:number)=>number){
 const {route:f,length:len,span}=o,{glow,steel}=pen,mid=span/2,top=height(mid),room=top-2.25,flush=k.ceiling==='Finished'||k.ceiling==='Vaulted'&&k.lamps==='Linear'||room<.35
 const hang=flush?0:Math.min(Math.max(.3,top-roomHeight-.4),room-.1),cord=(u:number,v:number,y:number)=>{if(q>1)f.box(steel,u,v,y,.015,.015,height(v)-y,dark)}
 const each=(gap:number)=>f.along(Math.max(1,Math.round(len/gap)),.8)
 const shine=(u:number,v=mid,y=top-Math.max(.25,hang),power=.62,tone:Tone=bulb)=>f.lamp(pen,u,v,y,Math.max(5.6,span*.62+2.4),power,tone)
 if(k.lamps==='Pendants'&&hang>.28){
  for(const [i,u] of each(2.3).entries()){
   const v=mid+(i%2?1:-1)*span*.17,y=height(v)-hang-(i%3)*.08,c=f.point(u,v,y)
   steel.rod({...c,y:c.y},{...c,y:c.y+.26},.3,i%4===1?k.accent:dark,10,.07);glow.rod({...c,y:c.y-.01},{...c,y:c.y+.02},.23,'#ffe0a8',10);cord(u,v,y+.26)
   if(i%2)shine(u,mid,top-hang-.1,.64,'#ffe6bc')
  }
 }else if(k.lamps==='Rings'&&span>3){
  const r=Math.min(1.05,span*.26),n=16
  for(const u of each(4.8)){
   const y=top-Math.max(.05,hang*.7),p=(i:number)=>{const a=i*Math.PI*2/n;return f.point(u+r*Math.cos(a),mid+r*Math.sin(a),y)}
   for(let i=0;i<n;i++){glow.beam(p(i),p(i+1),.09,.06,'#fff6e6');steel.beam({...p(i),y:p(i).y+.055},{...p(i+1),y:p(i+1).y+.055},.12,.05,dark)}
   for(const i of [0,5,10])cord(u+r*Math.cos(i*Math.PI*2/n),mid+r*Math.sin(i*Math.PI*2/n),y+.06)
   shine(u,mid,y-.1,.74,'#fff4e2')
  }
 }else if(k.lamps==='Zigzag'&&span>3){
  for(const [i,u] of each(2.1).entries()){
   const d=(i%2?1:-1)*Math.min(.75,span*.2),y=top-Math.max(.04,hang*.6)
   glow.beam(f.point(u-.85,mid-d,y),f.point(u+.85,mid+d,y),.09,.05,'#ffffff');if(hang)steel.beam(f.point(u-.87,mid-d,y+.055),f.point(u+.87,mid+d,y+.055),.12,.06,dark)
   if(i%2)shine(u,mid,y-.1,.66,'#f7f7ff')
  }
 }else if(k.lamps==='Bulkheads'){
  for(const [i,u] of each(2.7).entries()){
   const v=i%2?span*.24:span*.76,c=f.point(u,v,height(v)-.11);glow.rod(c,{...c,y:c.y+.1},.2,'#ffe9c0',10);steel.rod({...c,y:c.y+.05},{...c,y:c.y+.11},.25,dark,10);shine(u,v,height(v)-.3,.56,'#ffe9c0')
  }
 }else for(const u of each(4.6)){
  shine(u)
  if(!hang){f.box(glow,u,mid,top-.03,2.3,.22,.025,'#fff4dc');continue}
  f.box(glow,u,mid,top-hang,2.3,.11,.05,'#ffeccb');f.box(steel,u,mid,top-hang+.05,2.34,.15,.05,dark)
  for(const x of [-1,1])cord(u+x,mid,top-hang+.1)
 }
}
