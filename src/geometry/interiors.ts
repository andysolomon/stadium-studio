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
import type {Look} from '../interiors/look'
import type {Signs} from './signage'
import type {Detail} from './types'

/** Stone for walls and floors, glass for fronts, lamps for anything lit, steel for stairs and rails, and print for lettered signs where the venue's sign image is at hand. */
export type Pens={s:Sweep;glass:Sweep;glow:Sweep;steel:Sweep;print?:Sweep;atlas?:Signs}
export type Tones={concrete:Tone;steel:Tone;brand:Tone;look?:Look}
/** Which way lettering runs along a front for someone facing it. */
const reading=1
export class Frame{
 /** `into` is +1 where going in from the front is going outward on plan, as it is for a room on the outer wall. */
 constructor(private sweep:Sweep,private edge:Edge,private from:number,private to:number,readonly width:number,private into:1|-1,private front:number,private curved:boolean){}
 /**
  * The place `u` along the front, facing square to the wall there. A measured outline gives each point a direction
  * out from the middle of the ground, which can lean well away from square, so on a wall that bends the facing is
  * taken from the wall itself.
  */
 at(u:number){
  const t=lerp(this.from,this.to,u/this.width+.5),a=this.sweep.at(t,this.edge)
  if(!this.curved)return a
  const p=this.sweep.at(t-.002,this.edge),q=this.sweep.at(t+.002,this.edge),dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)
  if(d<1e-6)return a
  const side=dz*a.nx-dx*a.nz<0?-1:1
  return{...a,nx:side*dz/d,nz:-side*dx/d}
 }
 point(u:number,v:number,y:number){return radial(this.at(u),0,this.front+this.into*v,y)}
 /** A point `along` the wall from `u` in a straight line, as the faces of a box standing at `u` run. */
 beside(u:number,along:number,v:number,y:number){return radial(this.at(u),along,this.front+this.into*v,y)}
 /** A box `du` long, `dv` deep and `dy` tall, standing on `y` with its middle at `u`, `v`. */
 box(on:Sweep,u:number,v:number,y:number,du:number,dv:number,dy:number,tone:Tone){
  if(du>0&&dv>0&&dy>0)on.bay(this.at(u),du,dy,dv,tone,0,this.front+this.into*v,y+dy/2)
 }
 /** The same from `u0` to `u1`, in short pieces where the wall behind it curves. */
 run(on:Sweep,u0:number,u1:number,v:number,y:number,dv:number,dy:number,tone:Tone){
  const n=this.curved?Math.max(1,Math.ceil((u1-u0)/3)):1
  for(let i=0;i<n;i++)this.box(on,u0+(u1-u0)*(i+.5)/n,v,y,(u1-u0)/n+(n>1?.02:0),dv,dy,tone)
 }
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
  this.picture(pen.print,cell,u-half,u+half,v,y+(height-h)/2,h,0,1,1.5)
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
function shell(f:Frame,{s}:Pens,depth:number,h:number,wall:Tone,floor:Tone=shade(wall,.8)){
 const w=f.width
 f.run(s,-w/2,w/2,depth/2,-.28,depth,.3,floor)
 f.run(s,-w/2,w/2,depth-.1,0,.2,h,wall)
 for(const side of [-1,1])f.box(s,side*(w/2-.1),depth/2,0,.2,depth,h,wall)
 f.run(s,-w/2,w/2,depth/2,h-.15,depth,.15,shade(wall,.9))
}
/** A band over the opening, lettered where the venue's signs are at hand and lit where they are not. */
function fascia(f:Frame,pen:Pens,h:number,tone:Tone,light:Tone,sign?:string,from=2.25){
 const {s,glow}=pen,w=f.width,y=Math.min(from,h-.35)
 f.run(s,-w/2,w/2,.12,y,.24,h-y,tone)
 if(!(sign&&f.sign(pen,sign,0,-.012,y+.06,Math.min(.62,h-y-.12),w-.5)))f.run(glow,-w*.3,w*.3,-.02,y+(h-y)/2-.09,.05,.18,light)
 // Downlights under the band wash the counter.
 f.run(glow,-w/2+.3,w/2-.3,.3,y-.03,.12,.03,warm)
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
const grounds=(k:Look)=>[k.accent,k.sign,k.second]
function stand(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones,i:number){
 const {s,glow,steel}=pen,d=bay.depth,back=Math.min(d-.4,2.9),k=t.look
 shell(f,pen,d,h,'#e3e2dc','#5d6163')
 fascia(f,pen,h,k?grounds(k)[i%k.stands.length%3]:shade(t.brand,.85),warm,k&&'stand:'+i%k.stands.length)
 const [a,b]=counter(f,pen,k?.counter??'#b9a48a','#d9dcdc')
 // The line cooks work behind a partition, with menu boards over the back counter. An open kitchen has a glass screen there, and the fire in view behind it.
 if(k?.kitchens){
  f.run(pen.glass,-f.width/2+.2,f.width/2-.2,back,.9,.04,Math.max(.2,Math.min(1.3,h-1.9)),'#a9c6cd');f.run(s,-f.width/2+.2,f.width/2-.2,back,0,.12,.9,'#3a3f43')
  if(d-back>1)for(const u of f.along(Math.max(1,Math.round(f.width/3)),.9)){f.box(steel,u,back+.7,0,1.4,.8,.9,'#4a5055');f.box(glow,u,back+.7,.9,1.1,.5,.1,'#ff8a3c');f.box(steel,u,back+.7,h-.9,1.5,.9,.5,'#8b9296')}
 }else f.run(s,-f.width/2+.2,f.width/2-.2,back,0,.12,h,'#cfd2cf')
 f.run(steel,a,b,back-.45,0,.75,.9,metal);f.run(steel,a,b,back-.45,.9,.78,.04,'#c4cacd')
 const n=Math.max(1,Math.round(bay.units)),boards=Math.max(1,Math.min(n,Math.floor((b-a)/1.55)))
 for(let j=0;j<boards;j++){
  const u=a+(b-a)*(j+.5)/boards
  if(!f.sign(pen,'menu:'+(i+j)%3,u,back-.07,1.72,.78,(b-a)/boards-.12))f.box(glow,u,back-.07,1.8,Math.min(1.25,(b-a)/boards-.12),.06,.5,'#fff3d6')
 }
 for(let j=0;j<n;j++){
  const u=a+(b-a)*(j+.5)/n
  // A till at each point of sale, and what is kept hot behind it.
  f.box(s,u,.36,1.02,.28,.22,.26,dark);f.box(glow,u,.3,1.1,.2,.02,.13,cool)
  if(q>1){f.box(steel,u,back-.45,.94,.6,.5,.34,j%2?'#9aa1a5':'#b7bcbf');f.box(glow,u,back-.69,1,.46,.02,.2,j%2?'#ffd9a0':'#ffe9c4')}
 }
 if(q>1){
  // A drinks fridge at the door end, and a rail that turns the queue along the front.
  f.box(steel,b-.45,back-.42,0,.8,.7,1.9,'#2b3034');f.box(glow,b-.45,back-.78,.25,.66,.02,1.5,'#dff1ff')
  for(const u of f.along(Math.max(2,(b-a)/2.4),.5)){f.box(steel,u,-1.25,0,.06,.06,.95,'#2a2f33');f.box(steel,u,-1.25,0,.3,.3,.03,'#2a2f33')}
  f.run(s,a+.3,b-.3,-1.25,.86,.04,.06,k?.accent??t.brand)
 }
}
function bar(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones,i:number){
 const {s,glow,steel}=pen,d=bay.depth,w=f.width,k=t.look,place=bay.place,style=place===undefined?undefined:k?.places[place]?.style
 const pub=style==='Pub',tap=style==='Taproom'
 shell(f,pen,d,h,pub?'#8a4f37':tap?'#565a5d':'#3a3431',pub?'#5a4030':'#4a433e')
 fascia(f,pen,h,pub?'#1d3329':place!==undefined||i%2===0?'#17130f':k?.accent??'#241f1d',tap?'#ff6aa9':'#ffb04a',k&&(place!==undefined?'place:'+place:'bar:'+i%k.bars.length))
 const [a,b]=counter(f,pen,pub?'#6b4a34':tap?'#8d9195':timber,pub||tap?k?.counter??'#b08a5b':'#1f1b19',1.1,0)
 if(style==='Kegs'&&q){
  // A wall of kegs over the back bar, stacked to the ceiling.
  const each=.56,rows=Math.max(1,Math.floor((h-1.3)/each)),cols=Math.min(90,Math.floor((w-.6)/each))
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)f.box(s,(c-(cols-1)/2)*each+(r%2?each*.25:0),d-.72,1+r*each,each-.1,.4,each-.1,c%7===3?'#c9ced1':'#a71930')
 }
 if(tap&&q){
  // Brewing tanks stand in view behind the counter, under a line of neon.
  for(const u of f.along(Math.max(1,Math.round(w/3.2)),1.2)){f.box(steel,u,d-1,0,1.1,1.1,Math.min(2.3,h-.5),'#c7ccd0');f.box(steel,u,d-1,Math.min(2.3,h-.5),.7,.7,.2,'#aab0b4')}
  f.run(glow,a,b,d-.42,Math.min(2.5,h-.4),.04,.06,'#ff6aa9')
 }
 f.run(steel,a,b,.2,.18,.05,.05,'#b08d57')
 // The back bar: fridges under a shelf, bottles on lit shelves over it, and screens where the room is tall enough.
 f.run(s,-w/2+.2,w/2-.2,d-.38,0,.5,h-.2,'#2a2523')
 f.run(steel,a,b,d-.72,0,.5,.9,'#22272a');f.run(glow,a+.1,b-.1,d-.98,.12,.02,.66,'#cfe9ff')
 for(const [j,y] of [1.2,1.62,2.04].entries())if(y<h-.6&&style!=='Kegs'){
  f.run(glow,a,b,d-.66,y,.05,.04,'#ffb866')
  if(q>1)f.run(s,a+.1,b-.1,d-.72,y+.04,.12,.26,['#7a5a2a','#3f6b4a','#8a3b2e'][j])
 }
 const taps=Math.max(1,Math.round((b-a)/2.2))
 for(const u of f.along(taps,.7)){f.box(steel,u,.5,1.1,.08,.08,.36,'#c9ced1');f.box(steel,u,.5,1.42,.5,.1,.08,'#c9ced1');if(q>1)for(const x of [-.16,0,.16])f.box(s,u+x,.44,1.3,.035,.035,.13,'#15181a')}
 if(h>2.95)for(const u of f.along(Math.max(1,Math.round(w/7)),1.5))f.sign(pen,'screen:'+(i&1),u,d-.66,h-1.02,.78)
 if(q>1){
  // Lamps over the counter, and tables to stand at in front of it.
  for(const u of f.along((b-a)/1.8,.5)){f.box(steel,u,.45,2.05,.02,.02,Math.max(.05,h-2.3),'#15181a');f.box(glow,u,.45,1.93,.2,.2,.14,'#ffc77a')}
  if(w>7)for(const u of f.along(w/3.2,1.4)){f.box(steel,u,-1.5,0,.08,.08,1.04,'#2a2f33');f.box(s,u,-1.5,1.04,.62,.62,.04,timber);f.box(steel,u,-1.5,0,.4,.4,.03,'#2a2f33')}
 }
}
function toilets(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,women=bay.kind==='womenWC',band=t.look?.accent??(women?'#8f4a6c':'#3d6488'),id=women?'women':'men'
 // A way in and a way out where the room is long enough, each hidden from the concourse by a screen.
 const doors=w>7.5?[-w/2+1.5,w/2-1.5]:[0],open=1.3
 shell(f,pen,d,h,tile,'#aab0ae')
 let x=-w/2
 for(const u of [...doors,Infinity]){
  const end=Math.min(u-open/2,w/2)
  f.run(s,x,end,.1,0,.2,h,tile);f.run(s,x,end,-.015,0,.03,1.15,shade(band,.92));f.run(s,x,end,-.02,1.15,.04,.07,shade(band,.6))
  if(u===Infinity)break
  f.box(s,u,.1,2.15,open,.2,h-2.15,tile)
  f.box(s,u,1.35,0,open+1,.12,Math.min(2.2,h),shade(tile,.9))
  // Lettered over the doorway, with the figure at eye height beside it.
  if(!f.sign(pen,id,u,-.012,2.22,Math.min(.34,h-2.3),open+1.2)){f.box(s,u,-.32,2.2,.07,.62,.5,band);f.box(glow,u,-.32,2.3,.09,.3,.3,'#ffffff')}
  f.sign(pen,'mark:'+id,u+(u<0?1:-1)*(open/2+.42),-.035,1.38,.46)
  x=u+open/2
 }
 if(q>1){
  // Cubicles down the back, basins and a lit mirror down one side.
  f.run(s,-w/2+.3,w/2-.3,d-1.55,0,.05,2,'#8c9aa3')
  for(const u of f.along(Math.max(1,Math.round((w-.6)/.95)),.3))f.box(steel,u+.3,d-1.59,.95,.04,.03,.12,'#c9ced1')
  f.box(s,w/2-.5,d*.5,.78,.55,Math.max(.6,d-3.2),.1,'#eef0ee');f.box(glow,w/2-.23,d*.5,1.2,.03,Math.max(.6,d-3.2),.7,'#eaf3f5')
  if(h>2.6)f.run(glow,-w/2+.4,w/2-.4,-.03,h-.3,.04,.12,'#eef4f3')
 }
}
/** Single rooms that open straight off the concourse: accessible toilets, Changing Places and first aid. */
function cabins(f:Frame,pen:Pens,bay:Bay,h:number){
 const {s,glow}=pen,w=f.width,aid=bay.kind==='firstAid',n=aid?1:Math.max(1,Math.round(bay.units)),wide=aid?1.6:bay.kind==='changingPlaces'?1.2:1
 const wall=aid?'#e9ece8':tile,sign=aid?'#1f8552':'#2456a0',id=aid?'aid':'accessible'
 shell(f,pen,bay.depth,h,wall)
 f.run(s,-w/2,w/2,.1,0,.2,h,wall);f.run(s,-w/2,w/2,-.015,0,.03,1.15,shade(sign,1.05));f.run(s,-w/2,w/2,-.02,1.15,.04,.07,shade(sign,.7))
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
  f.run(glass,a,b,.06,.12,.04,top-.12,'#9fc0c9');f.run(s,a,b,.06,0,.14,.12,frame)
  for(let u=a;u<=b+.01;u+=(b-a)/Math.max(1,Math.round((b-a)/1.8)))f.box(s,u,.06,0,.07,.12,top,frame)
 }
 f.run(s,-w/2,w/2,.1,top,.22,h-top,frame)
 return sign?f.sign(pen,sign,0,-.012,top+.05,Math.min(.6,h-top-.1),w-.6):0
}
/** A hall of the venue's history behind a glazed front: lit cases down the room and pictures along its back wall. */
function museum(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow}=pen,w=f.width,d=bay.depth,k=t.look,brand=k?.accent??t.brand
 shell(f,pen,d,h,'#2b2d31','#3b3d40')
 if(!shopfront(f,pen,h,'#17191c',2.6,'place:'+bay.place))f.run(glow,-w*.25,w*.25,-.03,Math.min(2.6,h-.4)+.08,.05,.2,'#ffffff')
 f.run(s,-w/2+.3,w/2-.3,d-.24,0,.1,Math.min(2.6,h-.2),brand)
 for(const [i,u] of f.along(Math.max(1,Math.round((w-1)/2.6)),.9).entries())f.sign(pen,i%3===2?'poster:'+i%4:'art:'+i%4,u,d-.3,.9,Math.min(1.4,h-1.3))
 f.run(glow,-w/2+.6,w/2-.6,d-.7,h-.22,.2,.05,'#fff3dc')
 if(q<2)return
 for(const u of f.along(w/3.6,1.6))for(const v of d>6?[d*.32,d*.6]:[d*.45]){
  f.box(s,u,v,0,1.3,.7,.9,'#17191c');f.box(pen.glass,u,v,.9,1.3,.7,.7,'#bcd3d8');f.box(glow,u,v,.92,1.1,.5,.04,'#fff0c8');f.box(s,u,v,.98,.4,.3,.34,['#d9b23c','#c9ced1',brand][Math.abs(Math.round(u))%3])
 }
}
function shop(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,kiosk=bay.kind==='merch',k=t.look,brand=k?.accent??t.brand,second=k?.second??'#f4f1ea',sign=k&&(bay.place!==undefined?'place:'+bay.place:'shop')
 if(bay.place!==undefined&&k?.places[bay.place]?.kind==='museum')return museum(f,pen,bay,h,q,t)
 shell(f,pen,d,h,'#e7e3da','#c9c2b4')
 if(kiosk){fascia(f,pen,h,brand,'#ffffff',sign);counter(f,pen,'#e7e3da',shade(brand,.7))}
 else if(!shopfront(f,pen,h,shade(brand,.75),2.4,sign))f.run(glow,-w*.25,w*.25,-.03,Math.min(2.6,h-.4)+.08,.05,.2,'#ffffff')
 // Shirts on the back wall, and tables of folded stock down the middle of a shop.
 const back=kiosk?Math.min(d-.3,2.8):d-.3
 f.run(s,-w/2+.3,w/2-.3,back,0,.3,Math.min(2.3,h-.3),'#f1eee7')
 for(const [i,y] of [.5,1.15,1.8].entries())if(y<h-.7)f.run(s,-w/2+.5,w/2-.5,back-.2,y,.08,.45,i===1?second:brand)
 f.run(glow,-w/2+.6,w/2-.6,back-.6,h-.25,.2,.06,'#fff8e8')
 if(kiosk||q<2)return
 for(const u of f.along(w/4.5,1.5))for(const v of d>6?[d*.35,d*.65]:[d*.5]){f.box(s,u,v,0,1.7,.9,.8,'#b9a48a');f.box(s,u,v,.8,1.3,.6,.14,brand);f.box(s,u+.3,v,.94,.5,.5,.1,second)}
 // Dressed figures in the window, rails of shirts down the sides, and a till by the door.
 for(const u of f.along(Math.max(2,Math.round(w/5)),1.2)){
  if(Math.abs(u)<1.9)continue
  f.box(steel,u,.7,0,.05,.05,1,'#c9ced1');f.box(s,u,.7,1,.46,.24,.62,u>0?brand:second);f.box(s,u,.7,1.62,.2,.2,.24,'#d8c3ae')
 }
 for(const side of [-1,1]){f.box(steel,side*(w/2-.55),d*.5,1.55,.04,Math.max(1,d-2.4),.04,'#c9ced1');f.box(s,side*(w/2-.55),d*.5,.85,.5,Math.max(1,d-2.6),.68,side>0?brand:second)}
 f.box(s,1.9,1.4,0,1.6,.6,1,'#2b3034');f.box(glow,1.9,1.4,1.02,.3,.3,.24,cool)
}
function lounge(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow}=pen,w=f.width,d=bay.depth
 shell(f,pen,d,h,'#4a3f38','#5d4a3a');shopfront(f,pen,h,'#17130f',2,t.look&&(bay.place!==undefined?'place:'+bay.place:'club'))
 f.run(s,-w/2+1,w/2-1,d-1.3,0,.7,1.1,timber);f.run(s,-w/2+1,w/2-1,d-1.3,1.1,.82,.05,'#1f1b19')
 f.run(glow,-w/2+1,w/2-1,d-.4,1.6,.05,.5,'#ffb866');f.run(glow,-w/2+.6,w/2-.6,d*.4,h-.24,.25,.06,warm)
 // A host's desk at the door.
 f.box(s,-1.9,-.7,0,.7,.5,1.1,'#17130f');f.box(glow,-1.9,-.96,.5,.5,.02,.3,'#ffb866')
 if(q>1)for(const u of f.along(w/3.4,1.2)){f.box(s,u,d*.38,0,1.6,.8,.42,'#8a6f58');f.box(s,u,d*.38-.5,.42,1.6,.2,.4,'#7b6250');f.box(s,u+1.1,d*.38,0,.5,.5,.5,'#2a2523')}
}
/** Rooms the public does not enter: a blank wall, a service door and a louvre where the room needs air. */
function service(f:Frame,pen:Pens,bay:Bay,h:number){
 const {s,steel}=pen,w=f.width,kitchen=bay.kind==='kitchen',door=kitchen?1.8:2.4,top=Math.min(2.4,h-.3)
 shell(f,pen,bay.depth,h,'#a9aca8')
 f.run(s,-w/2,w/2,.1,0,.2,h,'#a9aca8');f.run(s,-w/2,w/2,-.015,0,.03,1.15,'#8f9391')
 f.box(steel,0,-.03,0,door,.06,top,'#6f777c')
 for(let y=.3;y<Math.min(2.3,h-.4);y+=.3)f.box(steel,0,-.07,y,door-.1,.03,.04,'#8d9499')
 f.sign(pen,'staff',door/2+.9,-.035,1.5,.2,w/2-door/2-.3)
 if(kitchen)for(const side of [-1,1])if(w>door+4)f.run(steel,side>0?door/2+.6:-w/2+.6,side>0?w/2-.6:-door/2-.6,-.03,h-.9,.06,.5,'#565d62')
}
function lift(f:Frame,pen:Pens,bay:Bay,h:number){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,n=Math.max(1,Math.round(bay.units))
 // The shaft runs from the floor below to a little over this one.
 f.run(s,-w/2,w/2,d/2+.1,-bay.rise,d-.2,bay.rise+h,'#4b5964')
 for(const y of [0,-bay.rise]){
  for(const u of f.along(n)){
   for(const side of [-1,1])f.box(steel,u+side*.28,-.02,y,.54,.06,2.15,'#aab2b7')
   f.box(steel,u,-.03,y+2.15,1.3,.08,.12,'#7d868c');f.box(glow,u,-.08,y+2.3,.3,.04,.1,'#fff5cc')
   // The call buttons, on the wall beside each car.
   f.box(steel,u+.82,-.03,y+.95,.12,.04,.3,'#c9ced1');f.box(glow,u+.82,-.055,y+1.04,.05,.02,.12,'#ffd27a')
  }
  if(h>2.75)f.sign(pen,'lifts',0,-.012,y+2.42,Math.min(.3,h-2.5),w-.3)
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
/** Draws a module. `i` counts the modules along its concourse, so neighbours take different names and colours. */
export function drawBay(f:Frame,pen:Pens,bay:Bay,q:Detail,t:Tones,code:EgressCode,i=0){
 const h=bay.head
 switch(bay.kind){
  case'stand':return stand(f,pen,bay,h,q,t,i)
  case'bar':return bar(f,pen,bay,h,q,t,i)
  case'womenWC':case'menWC':return toilets(f,pen,bay,h,q,t)
  case'accessibleWC':case'changingPlaces':case'firstAid':return cabins(f,pen,bay,h)
  case'shop':case'merch':return shop(f,pen,bay,h,q,t)
  case'lounge':return lounge(f,pen,bay,h,q,t)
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
