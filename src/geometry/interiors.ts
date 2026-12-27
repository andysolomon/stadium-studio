/**
 * Drawings of the interior modules: what stands on a concourse and on the suite level.
 *
 * Every module is drawn in its own frame, so the same drawing serves a straight stand and a curved corner: `u` runs
 * along the front from the middle, `v` goes in from the front, `y` rises from the floor. All in metres.
 */
import {atDistance,distanceAt,lerp,type Arc,type Edge,type Sample} from '../engine/plan'
import {bar,club,room,stand} from './food'
import {dressing,press} from './players'
import {escalators,lift,switchback} from './stairs'
import {bayChord,chordPoint,frontage,straight,walkFace} from '../engine/walk-section'
import {escalatorPlan,type Bay,type Room,type Band,type Walkway} from '../engine/circulation'
import type {EgressCode} from '../interiors/standards'
import {lowCounter} from '../interiors/standards'
import {blend,type Lights,type Sweep,type Tone,radial,shade} from './surface'
import type {Look} from '../interiors/look'
import type {Signs} from './signage'
import {skinSize,type Cladding,type Skin} from './skins'
import type {Detail,Inscription} from './types'

/** Stone for walls and floors, glass for fronts, lamps for anything lit, steel for stairs and rails, and print for lettered signs where the venue's sign image is at hand. */
export type Pens={s:Sweep;glass:Sweep;glow:Sweep;steel:Sweep;print?:Sweep;atlas?:Signs;labels?:Inscription[];words?:Record<string,string>
 /** Surfaces with a picture to them, and the lamps whose light is worked into everything drawn. */
 skins?:Cladding;lights?:Lights;visit?:boolean}
export type Tones={concrete:Tone;steel:Tone;brand:Tone;look?:Look}
/** Which way lettering runs along a front for someone facing it. */
const reading=1
export class Frame{
 private start:number
 private end:number
 /** `into` is +1 where going in from the front is going outward on plan, as it is for a room on the outer wall. */
 constructor(private sweep:Sweep,private edge:Edge,from:number,to:number,readonly width:number,private into:1|-1,private front:number,private curved:boolean,private path?:Arc,private locate?:(t:number,v:number)=>Sample){
  // Measured room cuts interpolate in metres, including intermediate fittings.
  this.start=path?distanceAt(path,from):from
  this.end=path?distanceAt(path,to):to
 }
 /**
  * The place `u` along the front, facing square to the wall there. A measured outline gives each point a direction
  * out from the middle of the ground, which can lean well away from square, so on a wall that bends the facing is
  * taken from the wall itself.
  */
 private station(u:number){
  const station=lerp(this.start,this.end,u/this.width+.5)
  return this.path?atDistance(this.path,station):station
 }
 at(u:number,v=0){
  const t=this.station(u)
  const at=(r:number)=>this.locate?this.locate(r,v):this.sweep.at(r,this.edge)
  const a=at(t)
  if(!this.curved)return a
  const p=at(t-.002),q=at(t+.002),dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)
  if(d<1e-6)return a
  const side=dz*a.nx-dx*a.nz<0?-1:1
  return{...a,nx:side*dz/d,nz:-side*dx/d}
 }
 point(u:number,v:number,y:number){return this.locate?radial(this.locate(this.station(u),v),0,0,y):radial(this.at(u),0,this.front+this.into*v,y)}
 /** Use one tangent plane for a freestanding assembly. A curved bay still
  * locates the anchor, but the legs and seat share its rigid axes. */
 rigid(u:number,v:number){
  const at={...this.at(u,v),...this.point(u,v,0)}
  return new Frame(this.sweep,this.edge,-this.width/2,this.width/2,this.width,this.into,0,false,undefined,
   (x,d)=>({...at,...radial(at,x-u,(d-v)*this.into)}))
 }
 divisions(width:number){return this.curved?Math.max(1,Math.ceil(width/3)):1}
 /** A point `along` the wall from `u` in a straight line, as the faces of a box standing at `u` run. */
 beside(u:number,along:number,v:number,y:number){return radial(this.at(u,v),along,this.locate?0:this.front+this.into*v,y)}
 /** A box `du` long, `dv` deep and `dy` tall, standing on `y` with its middle at `u`, `v`. */
 box(on:Sweep,u:number,v:number,y:number,du:number,dv:number,dy:number,tone:Tone){
  if(du<=0||dv<=0||dy<=0||on.coarse&&on.slight(du+dv+dy-Math.max(du,dv,dy)-Math.min(du,dv,dy),Math.max(du,dv,dy)))return
  // Nothing set down at or a little over the floor shows its underside, and there are a great many such things.
  on.standing=y>=0&&y<1.2&&dy>.02;on.bay(this.at(u,v),du,dy,dv,tone,0,this.locate?0:this.front+this.into*v,y+dy/2);on.standing=false
 }
 /** The same from `u0` to `u1`, in short pieces where the wall behind it curves. */
 run(on:Sweep,u0:number,u1:number,v:number,y:number,dv:number,dy:number,tone:Tone){
  const n=this.divisions(u1-u0)
  for(let i=0;i<n;i++)this.box(on,u0+(u1-u0)*(i+.5)/n,v,y,(u1-u0)/n+(n>1?.02:0),dv,dy,tone)
 }
 /** Use the same stations and height for an opaque run and its light
  * barrier. A continuous centre line keeps adjoining chords closed. */
 partition(pen:Pens,u0:number,u1:number,v:number,y:number,dv:number,dy:number,tone:Tone){
  this.run(pen.s,u0,u1,v,y,dv,dy,tone)
  if(!pen.lights||u1<=u0||dy<=0)return
  const n=this.divisions(u1-u0)
  let a=this.point(u0,v,y)
  for(let i=1;i<=n;i++){
   const b=this.point(lerp(u0,u1,i/n),v,y)
   pen.lights.partition(a,b,dy)
   a=b
  }
 }
 /** The two solid returns between a room's front and its rear wall. */
 returns(pen:Pens,depth:number,h:number,tone:Tone){
  for(const side of [-1,1]){
   const u=side*(this.width/2-.1)
   // The frontage of a skewed room can lean well away from its
   // sides. A square box there can project into the adjacent stair.
   const a=this.point(u,.04,0),b=this.point(u,depth,0)
   pen.s.beam({...a,y:a.y+h/2},{...b,y:b.y+h/2},.2,h,tone)
   pen.lights?.partition(a,b,h)
  }
 }
 /** Glazing and its sill must terminate at their jambs. The width on the
  * setting-out arc is not the chord at a recessed or diagonal frontage. */
 chord(on:Sweep,u0:number,u1:number,v:number,y:number,dv:number,dy:number,tone:Tone){
  const n=this.divisions(u1-u0)
  let a=this.point(u0,v,y+dy/2)
  for(let i=1;i<=n;i++){
   const b=this.point(lerp(u0,u1,i/n),v,y+dy/2)
   on.beam(a,b,dv,dy,tone)
   a=b
  }
 }
 /** A length of the front faced in brick, tile, timber or the like, `out` from the line of the wall. Where nothing is at hand to face it with, it is plain. */
 clad(pen:Pens,kind:Skin,u0:number,u1:number,v:number,y0:number,y1:number,tone:Tone){
  if(u1-u0<.01||y1-y0<.01)return
  const on=pen.skins?.get(kind)??pen.s,size=skinSize[kind],n=this.divisions(u1-u0)
  for(let i=0;i<n;i++){const a=lerp(u0,u1,i/n),b=lerp(u0,u1,(i+1)/n);on.quad(this.point(a,v,y0),this.point(b,v,y0),this.point(b,v,y1),this.point(a,v,y1),tone,a/size,y0/size,b/size,y1/size)}
 }
 /** A floor or a ceiling of the same, from `v0` in to `v1`. */
 lay(pen:Pens,kind:Skin,u0:number,u1:number,v0:number,v1:number,y:number,tone:Tone){
  const on=pen.skins?.floor(kind)??pen.s,n=this.divisions(u1-u0)
  for(let i=0;i<n;i++){const a=lerp(u0,u1,i/n),b=lerp(u0,u1,(i+1)/n);on.quad(this.point(a,v0,y),this.point(b,v0,y),this.point(b,v1,y),this.point(a,v1,y),tone)}
 }
 /** A lamp in the room, for the light it gives. What it looks like is drawn apart from it. */
 lamp(pen:Pens,u:number,v:number,y:number,reach:number,power:number,tone?:Tone){pen.lights?.add(this.point(u,v,y),reach,power,tone)}
 /** +1 where lettering on this front runs toward greater `u`, -1 where it runs the other way. */
 get reads(){return reading*this.into}
 /**
  * A flat sign lettered from the venue's sign image, facing whoever stands in front: its middle at `u`, its foot at `y`.
  * It is as wide as its lettering needs, up to `most`, and gives back the width it took, or 0 where there is no image.
  */
 sign(pen:Pens,id:string,u:number,v:number,y:number,height:number,most=Infinity){
  const cell=pen.atlas?.cells[id]
  if(!cell||!pen.print||height<=0||most<=0)return 0
  let w=height*pen.atlas!.aspect[id],h=height
  if(w>most){h*=most/w;w=most}
  const half=this.reads*w/2
  const text=pen.words?.[id],base=y+(height-h)/2
  if(text&&pen.labels&&h>=.13){
   const at=(x:number)=>this.point(x,this.curved?v-.02:v,base)
   pen.labels.push({left:at(u-half),right:at(u+half),height:h,text,exit:id==='exit'})
  }
  this.picture(pen.print,cell,u-half,u+half,v,base,h,0,1,1.5)
  return w
 }
 /**
  * Part of the sign image on the front, from where its left edge is to where its right edge is. On a wall that bends it
  * is laid in strips that follow the wall, a little proud of it so no strip sinks into a straight length of wall behind.
  */
 private picture(on:Sweep,cell:readonly [number,number,number,number],from:number,to:number,v:number,y:number,h:number,t0:number,t1:number,strip:number){
  const n=this.curved?Math.max(1,Math.ceil(Math.abs(to-from)/strip)):1,out=this.curved?v-.02:v
  for(let i=0;i<n;i++){
   const a=lerp(from,to,i/n),b=lerp(from,to,(i+1)/n),ta=lerp(cell[0],cell[2],lerp(t0,t1,i/n)),tb=lerp(cell[0],cell[2],lerp(t0,t1,(i+1)/n))
   on.quad(this.point(a,out,y),this.point(b,out,y),this.point(b,out,y+h),this.point(a,out,y+h),'#ffffff',ta,cell[1],tb,cell[3])
  }
 }
 /**
  * A graphic over a length of the front, from `u0` to `u1` and `height` tall. It shows `span` of the picture's width
  * starting `from` along it, so a short wall can carry part of a long mural at its true shape.
  */
 panel(pen:Pens,id:string,u0:number,u1:number,v:number,y:number,height:number,from=0,span=1){
  const cell=pen.atlas?.cells[id]
  if(!cell||!pen.print||height<=0||u1-u0<=0)return false
  // Lettering runs with `reads`, so the picture's left edge is at whichever end that makes the start.
  const [a,b]=this.reads>0?[u0,u1]:[u1,u0]
  this.picture(pen.print,cell,a,b,v,y,height,from,from+span,2.5)
  return true
 }
 /** Evenly spaced places along the front, a margin in from each end. */
 along(n:number,margin=0){const w=this.width-2*margin;return Array.from({length:Math.max(0,Math.round(n))},(_,i)=>-w/2+w*(i+.5)/Math.max(1,Math.round(n)))}
}
const tile='#d6d8d4',dark='#2c3136',warm='#ffe9bd',cool='#cfe6ff',timber='#6d4c34',metal='#8b9296'
/** Floor finish, side walls, back wall and lid. The floor stands a little proud of the slab so the two never share a face. */
function shell(f:Frame,pen:Pens,depth:number,h:number,wall:Tone,floor:Tone=shade(wall,.8)){
 const {s}=pen,w=f.width
 f.run(s,-w/2,w/2,depth/2,-.28,depth,.3,floor)
 f.partition(pen,-w/2,w/2,depth-.1,0,.2,h,wall)
 // The side walls and the lid stop just behind the front, so they never share a face with what is lettered on it.
 f.returns(pen,depth,h,wall)
 f.run(s,-w/2,w/2,depth/2+.02,h-.15,depth-.04,.15,shade(wall,.9))
}
/** A band over the opening, lettered where the venue's signs are at hand and lit where they are not. */
function fascia(f:Frame,pen:Pens,h:number,tone:Tone,light:Tone,sign?:string,from=2.25){
 const {glow}=pen,w=f.width,y=Math.min(from,h-.35)
 f.partition(pen,-w/2,w/2,.12,y,.24,h-y,tone)
 if(!(sign&&f.sign(pen,sign,0,-.012,y+.06,Math.min(.62,h-y-.12),w-.5)))f.run(glow,-w*.3,w*.3,-.02,y+(h-y)/2-.09,.05,.18,light)
 // Downlights under the band wash the counter, and light the sign and the floor before it.
 f.run(glow,-w/2+.3,w/2-.3,.3,y-.03,.12,.03,warm)
 for(const u of f.along(Math.max(1,Math.round(w/3.4)))){f.lamp(pen,u,.9,y-.25,4.2,.6,'#ffe6bd');f.lamp(pen,u,-.9,y+.3,3.2,.34,'#ffe6bd')}
}
/** A serving counter with a lowered length at one end for a wheelchair user, and a staff door at the other. */
function counter(f:Frame,{s}:Pens,front:Tone,top:Tone,height=1.02,door=.9){
 const w=f.width,a=-w/2+.2,low=Math.min(lowCounter.ada.length,w/4),b=w/2-.2-(door?door+.2:0)
 f.run(s,a+low,b,.45,0,.7,height-.05,front);f.run(s,a+low,b,.45,height-.05,.82,.05,top)
 f.run(s,a+low,b,.085,.1,.03,.12,shade(front,.6))
 f.box(s,a+low/2,.45,0,low,.7,lowCounter.uk.height-.05,front);f.box(s,a+low/2,.45,lowCounter.uk.height-.05,low,.82,.05,top)
 if(door)f.box(s,w/2-.2-door/2,.1,0,door,.08,2.1,dark)
 return[a+low,b] as const
}
type Wash={wall:Skin;tone:Tone;inside:Skin;tile:Tone;floor:Tone;stall:Tone;top:Tone;trim:Tone}
/** How a venue's washrooms are finished, to go with the walls outside them. */
function washroom(k:Look|undefined,band:Tone):Wash{
 switch(k?.walls){
  case'Brick':return{wall:'brick',tone:k.wall,inside:'tile',tile:'#f1ece0',floor:'#4b4f52',stall:'#3f5a4a',top:'#2c3033',trim:'#b08d57'}
  case'Tile':return{wall:'tile',tone:k.wall,inside:'tile',tile:band,floor:'#d9d6cc',stall:'#f1efe8',top:'#f1efe8',trim:'#c9ced1'}
  case'Timber':return{wall:'timber',tone:k.wall,inside:'tile',tile:'#dfe8e4',floor:'#8d8a82',stall:'#b98d5f',top:'#ece8de',trim:'#2c3033'}
  case'Metal':return{wall:'metal',tone:k.wall,inside:'tile',tile:'#e7e9e8',floor:'#55595c',stall:band,top:'#b9bec1',trim:'#c9ced1'}
  case'Concrete':return{wall:'concrete',tone:k.wall,inside:'tile',tile:'#5d6c72',floor:'#9c9a94',stall:'#e2ddd2',top:'#d6d1c5',trim:'#2c3033'}
 }
 return{wall:'paint',tone:tile,inside:'tile',tile:blend(band,'#f4f2ec',.72),floor:'#aab0ae',stall:band,top:'#f1f2ee',trim:'#c9ced1'}
}
function toilets(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,women=bay.kind==='womenWC',k=t.look,band=k?.accent??(women?'#8f4a6c':'#3d6488'),id=women?'women':'men',o=washroom(k,band),plain=o.wall==='paint'
 // A way in and a way out where the room is long enough, each hidden from the concourse by a screen.
 const doors=w>7.5?[-w/2+1.5,w/2-1.5]:[0],open=1.3
 shell(f,pen,d,h,o.tile,o.floor)
 let x=-w/2
 for(const u of [...doors,Infinity]){
  const end=Math.min(u-open/2,w/2)
  f.partition(pen,x,end,.1,0,.2,h,o.tone)
  if(plain){f.run(s,x,end,-.015,0,.03,1.15,shade(band,.92));f.run(s,x,end,-.02,1.15,.04,.07,shade(band,.6))}
  else if(end-x>.2){f.clad(pen,o.wall,x,end,-.006,0,h,o.tone);f.run(s,x,end,-.02,0,.04,.14,shade(band,.8))}
  if(u===Infinity)break
  // The doorway is lined in the tile of the room behind it, so it shows from along the concourse.
  f.partition(pen,u-open/2,u+open/2,.1,2.15,.2,h-2.15,o.tone);for(const side of [-1,1])f.box(s,u+side*(open/2+.04),-.02,0,.1,.06,2.2,o.trim);f.box(s,u,-.02,2.15,open+.18,.06,.06,o.trim)
  const deep=Math.min(2.2,h);f.partition(pen,u-open/2-.5,u+open/2+.5,1.35,0,.12,deep,o.tile);if(pen.skins)f.clad(pen,o.inside,u-open/2-.5,u+open/2+.5,1.28,0,deep,o.tile);f.box(glow,u,1.2,2.28,open+.4,.06,.04,'#fff4dc');f.lamp(pen,u,.7,2,2.4,.6,'#fff4dc')
  // Lettered over the doorway, with the figure at eye height beside it.
  if(!f.sign(pen,id,u,-.012,2.28,Math.min(.34,h-2.36),open+1.2)){f.box(s,u,-.32,2.2,.07,.62,.5,band);f.box(glow,u,-.32,2.3,.09,.3,.3,'#ffffff')}
  f.sign(pen,'mark:'+id,u+(u<0?1:-1)*(open/2+.48),-.035,1.38,.46)
  x=u+open/2
 }
 // A long front carries a picture and somewhere to wait.
 if(w>11&&pen.atlas&&doors.length>1){const n=Math.floor((w-6)/5);for(let i=0;i<n;i++){const u=-w/2+3+(w-6)*(i+.5)/n;f.sign(pen,(k?.graphics==='Art'?'art:':'poster:')+(i+(women?0:2))%4,u,-.03,1.28,Math.min(1.3,h-1.55));f.box(s,u,-.25,.42,1.7,.4,.06,k?.walls==='Metal'?'#22262a':timber);for(const side of [-.7,.7])f.box(steel,u+side,-.25,0,.05,.36,.42,o.trim)}}
 if(q>1){
  // Cubicles down the back with their doors, and basins under lit mirrors down the middle and one side.
  const back=d-1.55,n=Math.max(1,Math.round((w-.6)/.95))
  f.run(s,-w/2+.3,w/2-.3,back,.12,.05,1.95,o.stall);f.run(steel,-w/2+.3,w/2-.3,back,2.07,.06,.05,o.trim)
  for(const u of f.along(n,.3)){f.box(s,u-.46,back-.03,.12,.03,.03,1.95,shade(o.stall,.75));f.box(steel,u+.3,back-.05,.95,.04,.03,.12,'#c9ced1')}
  f.box(s,w/2-.5,d*.5,.78,.55,Math.max(.6,d-3.2),.1,o.top);f.box(glow,w/2-.23,d*.5,1.2,.03,Math.max(.6,d-3.2),.7,'#eaf3f5')
  if(d>4.4)for(const u of f.along(Math.max(1,Math.round((w-3)/3.2)),1.6)){f.box(s,u,d*.44,.76,1.9,.5,.1,o.top);f.box(s,u,d*.44,0,1.5,.1,.76,o.tile);f.box(glow,u,d*.44,1.15,1.7,.03,.8,'#eaf3f5');for(const x of [-.5,.5]){f.box(s,u+x,d*.44-.1,.83,.4,.3,.05,'#ffffff');f.box(steel,u+x,d*.44-.02,.86,.03,.03,.18,o.trim)}}
 }
 for(const u of f.along(Math.max(1,Math.round(w/4))))f.lamp(pen,u,d*.5,h-.4,4.5,.5,'#f4f7f4')
}
/** Single rooms that open straight off the concourse: accessible toilets, Changing Places and first aid. */
function cabins(f:Frame,pen:Pens,bay:Bay,h:number){
 const {s,glow}=pen,w=f.width,aid=bay.kind==='firstAid',n=aid?1:Math.max(1,Math.round(bay.units)),wide=aid?1.6:bay.kind==='changingPlaces'?1.2:1
 const wall=aid?'#e9ece8':tile,sign=aid?'#1f8552':'#2456a0',id=aid?'aid':'accessible'
 shell(f,pen,bay.depth,h,wall)
 f.partition(pen,-w/2,w/2,.1,0,.2,h,wall);f.run(s,-w/2,w/2,-.015,0,.03,1.15,shade(sign,1.05));f.run(s,-w/2,w/2,-.02,1.15,.04,.07,shade(sign,.7))
 const lettered=f.sign(pen,id,0,-.012,2.22,Math.min(.34,h-2.3),w-.4)
 if(!lettered)f.run(s,-w/2,w/2,-.02,2.2,.05,.3,sign)
 for(const u of f.along(n)){
  f.box(s,u,-.03,0,wide,.06,2.1,aid?'#f4f6f3':'#44556b');f.box(s,u+wide/2-.12,-.07,.95,.04,.05,.22,'#c9ced1')
  if(aid)f.box(glow,u-wide/4,-.065,1.2,.34,.02,.6,'#dfeee6')
  if(f.sign(pen,'mark:'+(aid?'aid':'accessible'),u+wide/2+.36,-.035,1.38,.44))continue
  if(aid){f.box(glow,u+wide/2+.6,-.04,1.5,.6,.05,.2,sign);f.box(glow,u+wide/2+.6,-.04,1.3,.2,.05,.6,sign)}
  else f.box(glow,u+wide/2+.35,-.04,1.45,bay.kind==='changingPlaces'?.6:.32,.05,.32,sign)
 }
}
/** A glazed front with mullions and a doorway in the middle. */
function shopfront(f:Frame,pen:Pens,h:number,frame:Tone,door=2.4,sign?:string){
 const {s,glass}=pen,w=f.width,top=Math.min(2.6,h-.4)
 for(const side of [-1,1]){
  const a=side<0?-w/2+.2:door/2,b=side<0?-door/2:w/2-.2
  if(b-a<.4)continue
  f.chord(glass,a,b,.06,.12,.04,top-.12,'#9fc0c9');f.chord(s,a,b,.06,0,.14,.12,frame)
  for(let u=a;u<=b+.01;u+=(b-a)/Math.max(1,Math.round((b-a)/1.8)))f.box(s,u,.06,0,.07,.12,top,frame)
 }
 f.partition(pen,-w/2,w/2,.1,top,.22,h-top,frame)
 return sign?f.sign(pen,sign,0,-.012,top+.05,Math.min(.6,h-top-.1),w-.6):0
}
/** A hall of the venue's history behind a glazed front: lit cases down the room and pictures along its back wall. */
function museum(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow}=pen,w=f.width,d=bay.depth,k=t.look,brand=k?.accent??t.brand
 room(f,pen,d,h,'paint','#4a4e54','#5a4636','boards','#34373b')
 for(const u of f.along(Math.max(1,Math.round(w/3.6))))for(const v of d>6?[d*.32,d*.6]:[d*.45])f.lamp(pen,u,v,1.5,3.4,.8,'#ffe2ad')
 for(const u of f.along(Math.max(1,Math.round(w/3))))f.lamp(pen,u,d-1,h-.5,3.6,.7,'#fff0d4')
 if(!shopfront(f,pen,h,'#17191c',2.6,'place:'+bay.place))f.run(glow,-w*.25,w*.25,-.03,Math.min(2.6,h-.4)+.08,.05,.2,'#ffffff')
 f.run(s,-w/2+.3,w/2-.3,d-.24,0,.1,Math.min(2.6,h-.2),brand)
 for(const [i,u] of f.along(Math.max(1,Math.round((w-1)/2.6)),.9).entries())f.sign(pen,i%3===2?'poster:'+i%4:'art:'+i%4,u,d-.3,.9,Math.min(1.4,h-1.3))
 f.run(glow,-w/2+.6,w/2-.6,d-.7,h-.22,.2,.05,'#fff3dc')
 if(!q)return
 for(const u of f.along(w/3.6,1.6))for(const v of d>6?[d*.32,d*.6]:[d*.45]){
  f.box(s,u,v,0,1.3,.7,.9,'#17191c');f.box(pen.glass,u,v,.9,1.3,.7,.7,'#bcd3d8');f.box(glow,u,v,.92,1.1,.5,.04,'#fff0c8');
  // A cup on a plinth, a ball, or a folded shirt, by turns.
  const kind=Math.abs(Math.round(u/1.7))%3,metal:Tone=Math.abs(Math.round(u))%2?'#d9b23c':'#c9ced1',up=(y:number)=>f.point(u,v,y)
  if(kind===0){f.box(s,u,v,.96,.2,.2,.1,'#2a1d16');s.rod(up(1.06),up(1.2),.05,metal,8);s.rod(up(1.2),up(1.24),.2,metal,10);s.rod(up(1.24),up(1.44),.26,metal,10);for(const x of [-.17,.17])f.box(s,u+x,v,1.27,.05,.03,.13,metal)}
  else if(kind===1){f.box(s,u,v,.96,.16,.16,.08,'#2a1d16');for(const [y,r] of [[1.04,.14],[1.1,.22],[1.16,.24],[1.22,.22],[1.28,.14]] as const)s.rod(up(y),up(y+.06),r,y===1.16?brand:'#efebe0',10)}
  else{f.box(s,u,v,.96,.62,.42,.05,brand);f.box(s,u,v,1.01,.2,.2,.01,'#ffffff')}
 }
}
/** How a club shop is fitted out: the wall behind the shirts, the floor, and the furniture. */
const fitouts:Record<Look['lounge'],{wall:Skin;tone:Tone;floor:Skin;under:Tone;wood:Tone;lid:Tone}>={
 Classic:{wall:'timber',tone:'#7a5a42',floor:'boards',under:'#8a6a4c',wood:'#5b4030',lid:'#efe7d6'},Modern:{wall:'paint',tone:'#f1efe9',floor:'polished',under:'#c9c8c2',wood:'#f4f2ec',lid:'#f4f2ec'},
 Loft:{wall:'brick',tone:'#9c5a45',floor:'polished',under:'#8a8c8e',wood:'#a57a50',lid:'#3b3f43'},Coastal:{wall:'boards',tone:'#e9ece8',floor:'boards',under:'#cdb08a',wood:'#d0b084',lid:'#f6f4ee'}}
function shop(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,kiosk=bay.kind==='merch',k=t.look,brand=k?.accent??t.brand,second=k?.second??'#f4f1ea',sign=k&&(bay.place!==undefined?'place:'+bay.place:'shop'),o=fitouts[k?.lounge??'Modern']
 if(bay.place!==undefined&&k?.places[bay.place]?.kind==='museum')return museum(f,pen,bay,h,q,t)
 if(bay.place!==undefined&&k?.places[bay.place]?.kind==='dressing')return dressing(f,pen,bay,h,q,t)
 if(bay.place!==undefined&&k?.places[bay.place]?.kind==='press')return press(f,pen,bay,h,q,t)
 room(f,pen,d,h,o.wall,o.tone,o.under,o.floor,o.lid)
 if(kiosk){fascia(f,pen,h,brand,'#ffffff',sign);counter(f,pen,shade(brand,.8),o.wood)}
 else if(!shopfront(f,pen,h,shade(brand,.75),2.4,sign))f.run(glow,-w*.25,w*.25,-.03,Math.min(2.6,h-.4)+.08,.05,.2,'#ffffff')
 // Shirts hang face out along the back wall in two rows, home and away by turns, with caps and scarves on a shelf over them.
 const back=kiosk?Math.min(d-.3,2.8):d-.3,n=Math.max(2,Math.floor((w-1)/(q>1?.62:1.24))),each=(w-1)/n
 if(kiosk)f.run(s,-w/2+.2,w/2-.2,back+.1,0,.12,h-.1,o.tone)
 for(let i=0;i<n;i++){
  const u=-w/2+.5+each*(i+.5),home=Math.floor(i/4)%2===0,a:Tone=home?brand:second,b:Tone=home?second:brand
  for(const y of h>2.7?[.35,1.2]:[.75]){f.box(s,u,back-.12,y,each*.62,.1,.62,a);f.box(s,u,back-.12,y+.42,each*.92,.09,.2,a);if(q>1){f.box(s,u,back-.175,y+.16,each*.62,.012,.07,b);f.box(s,u,back-.175,y+.54,each*.22,.012,.08,b)}}
  if(q&&h>2.6){f.box(s,u,back-.18,2.05,each*.5,.24,.14,i%3?b:a)}
 }
 f.run(s,-w/2+.4,w/2-.4,back-.16,2,.34,.04,o.wood);f.run(glow,-w/2+.5,w/2-.5,back-.3,1.97,.04,.02,'#fff3dc')
 for(const u of f.along(Math.max(1,Math.round(w/3.6)))){f.box(glow,u,d*.5,h-.17,.9,.4,.02,'#fff8e8');f.lamp(pen,u,kiosk?1.4:d*.5,h-.4,Math.max(4.2,d*.75),.6,'#fff6e4')}
 if(kiosk||!q)return
 for(const [r,v] of (d>6?[d*.35,d*.65]:[d*.5]).entries())for(const [j,u] of f.along(w/4.5,1.5).entries()){
  f.box(s,u,v,0,1.5,.75,.72,o.wood);f.box(s,u,v,.72,1.7,.9,.05,shade(o.wood,1.12))
  for(let c=0;c<3;c++)for(const z of q>1?[-.2,.2]:[0])f.box(s,u-.52+c*.52,v+z,.77,.4,q>1?.32:.6,.06+.05*((c+j+r+(z>0?1:0))%3),(c+j+r)%3===0?'#2b3034':(c+j)%2?brand:second)
 }
 // Dressed figures in the window, rails of shirts down the sides, and tills by the door.
 for(const u of f.along(Math.max(2,Math.round(w/5)),1.2)){
  if(Math.abs(u)<1.9)continue
  const a:Tone=u>0?brand:second
  f.box(s,u,.72,0,.7,.6,.16,o.wood);for(const x of [-.09,.09])f.box(s,u+x,.72,.16,.13,.15,.78,'#23272a');f.box(s,u,.72,.94,.4,.22,.58,a);for(const x of [-.26,.26])f.box(s,u+x,.72,1.18,.13,.16,.34,a);f.box(s,u,.72,1.52,.1,.1,.08,'#d8c3ae');f.box(s,u,.72,1.6,.18,.2,.23,'#d8c3ae')
 }
 for(const side of [-1,1]){f.box(steel,side*(w/2-.55),d*.5,1.6,.04,Math.max(1,d-2.4),.04,'#c9ced1');const m=Math.max(3,Math.round((d-2.6)/(q>1?.16:.32)));for(let i=0;i<m;i++)f.box(s,side*(w/2-.55),1.3+(d-2.6)*(i+.5)/m,.85,.5,q>1?.07:.16,.72,(i+(side>0?0:2))%5<3?brand:i%2?second:'#2b3034')}
 f.box(s,2.4,1.5,0,2,.6,1,o.wood);f.box(s,2.4,1.5,1,2.1,.7,.04,shade(brand,.8));for(const x of [1.9,2.9])f.box(glow,x,1.5,1.04,.3,.06,.24,cool)
}
/** Rooms the public does not enter: a blank wall, a service door and a louvre where the room needs air. */
function service(f:Frame,pen:Pens,bay:Bay,h:number){
 const {s,steel}=pen,w=f.width,kitchen=bay.kind==='kitchen',door=kitchen?1.8:2.4,top=Math.min(2.4,h-.3)
 shell(f,pen,bay.depth,h,'#a9aca8')
 f.partition(pen,-w/2,w/2,.1,0,.2,h,'#a9aca8');f.run(s,-w/2,w/2,-.015,0,.03,1.15,'#8f9391')
 f.box(steel,0,-.03,0,door,.06,top,'#6f777c')
 for(let y=.3;y<Math.min(2.3,h-.4);y+=.3)f.box(steel,0,-.07,y,door-.1,.03,.04,'#8d9499')
 f.sign(pen,'staff',door/2+.9,-.035,1.5,.2,w/2-door/2-.3)
 if(kitchen)for(const side of [-1,1])if(w>door+4)f.run(steel,side>0?door/2+.6:-w/2+.6,side>0?w/2-.6:-door/2-.6,-.03,h-.9,.06,.5,'#565d62')
}
// A room, its shaft opening, the structure check and a visit share this frame.
export function walkFrame(s:Sweep,w:Walkway,band:Band,from=0,to=1,width=frontage(w,from,to),route=false){
 const curved=s.plan.ellipse||s.plan.parts.some(h=>h.key===s.part&&h.corner&&h.type==='Rounded')
 const sign=route?-1:1
 return new Frame(s,w[band],from,to,width,band==='outer'?sign:sign===1?-1:1,0,curved,w.path,
 (t,v)=>walkFace(s.plan,s.part,w,band,t,sign*v))
}
/** The frame a bay is drawn in. An escalator is straight from end to end, on the chord of a wall that bends. */
export function bayFrame(s:Sweep,w:Walkway,bay:Bay){
 if(!straight(bay))return walkFrame(s,w,bay.band,bay.from,bay.to,bay.width)
 const c=bayChord(s.plan,s.part,w,bay.band,bay.from,bay.to,escalatorPlan(bay.rise).landing),width=c.length+2*c.inset
 return new Frame(s,w[bay.band],-width/2,width/2,width,c.into,0,false,undefined,
  (u,v)=>({...chordPoint(c,u,v,w.floor),nx:c.nx,nz:c.nz}))
}
/** Where a straight bay meets the wall it stands on: the landing at each end, which follows the wall,
 * how deep the band is there, and how far the wall stands behind the front of the machines. */
export type Site={ends:[Frame,Frame];depth:number;back:number}
export function baySite(s:Sweep,w:Walkway,bay:Bay):Site|undefined{
 if(!straight(bay))return
 const c=bayChord(s.plan,s.part,w,bay.band,bay.from,bay.to,escalatorPlan(bay.rise).landing),depth=Math.max(w.bands[bay.band],c.shift+bay.depth)
 return{ends:[walkFrame(s,w,bay.band,bay.from,c.from),walkFrame(s,w,bay.band,c.to,bay.to)],depth,back:depth-c.shift}
}
/** Draws a module. `i` counts the modules along its concourse, so neighbours take different names and colours. `top` says no shaft comes down on it from a level above. */
export function drawBay(f:Frame,pen:Pens,bay:Bay,q:Detail,t:Tones,code:EgressCode,i=0,top=true,site?:Site){
 const h=bay.head
 switch(bay.kind){
  case'stand':return stand(f,pen,bay,h,q,t,i)
  case'bar':return bar(f,pen,bay,h,q,t,i)
  case'womenWC':case'menWC':return toilets(f,pen,bay,h,q,t)
  case'accessibleWC':case'changingPlaces':case'firstAid':return cabins(f,pen,bay,h)
  case'shop':case'merch':return shop(f,pen,bay,h,q,t)
  case'lounge':shopfront(f,pen,h,'#17130f',2,t.look&&(bay.place!==undefined?'place:'+bay.place:'club'));return club(f,pen,bay,h,q,t,i)
  case'kitchen':case'cellar':case'pantry':return service(f,pen,bay,h)
  case'lift':return lift(f,pen,bay,h,q,t)
  case'stair':return switchback(f,pen,bay,q,t,code,false,top)
  case'ramp':{
   if(!bay.spiral)return switchback(f,pen,bay,q,t,code,true,top)
   const w=f.width,d=bay.depth
   for(const side of [-1,1]){
    const u=side*(w/2-.09)
    f.box(pen.s,u,d/2,0,.18,d,h,t.concrete)
    f.box(pen.steel,u,0,0,.19,.16,h,t.look?.accent??t.brand)
   }
   f.box(pen.s,0,-.06,2.34,w,.14,.36,t.look?.sign??t.steel)
   f.sign(pen,'spiral',0,-.14,2.38,.29,w-.3)
   f.box(pen.glow,0,d/2,h-.09,2,.16,.06,'#fff4e0')
   return
  }
  case'escalator':return escalators(f,pen,bay,q,t,top,site)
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
