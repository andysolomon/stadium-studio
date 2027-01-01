/**
 * The passages from a concourse to the seats. Each runs unbroken from its doorway in the concourse wall, under the rake,
 * to the opening between the rows: a floor, a lining, light, and the number of the block it leads to.
 *
 * A passage is set out along its own line. `d` is how far in from the doorway, `x` how far to one side of the middle and
 * `y` the height over the floor, all in metres, so the same drawing serves a straight stand, a curve and the way the
 * players come out.
 */
import {portalReturn,portalSoffit,tunnelHeight,type Deck,type Row} from '../engine/layout'
import type {Walkway} from '../engine/circulation'
import {seatingFace} from '../engine/walk-section'
import {atDistance,level,sample,shifted,type Plan} from '../engine/plan'
import {isCorner} from '../model/project'
import type {Look} from '../interiors/look'
import {lookOf,sectionNumber} from './naming'
import {Cladding,skinSize,type Skin} from './skins'
import {Lights,Surface,Sweep,V,add,blend,cross,diff,length,mix,mul,radial,shade,type Tone} from './surface'
import type {Signs} from './signage'
import {Parts,tierLift,type Context,type Detail} from './types'

type Point=readonly [number,number]
const unit=(a:V)=>mul(a,1/(length(a)||1)),upward=V(0,1,0)
const lamp='#fff1d6',day='#e9f2ff',ink='#15181b',steelDark='#2a2f33'
/** How much wider each kind of passage is at its doorway than the opening it leads to, on each side, and how tall it is there where the rake allows. */
const form:Record<Look['tunnels'],{flare:number;tall:number}>={
 Precast:{flare:.25,tall:2.75},Arched:{flare:.35,tall:3.1},Canted:{flare:.75,tall:3},Hoops:{flare:.45,tall:3},
 Timber:{flare:.6,tall:2.8},Tiled:{flare:.2,tall:2.8},Steel:{flare:.15,tall:2.9},Mural:{flare:.7,tall:2.9},
}
/** How far a doorway's opening reaches past the tunnel it leads to, on each side. */
export const flareOf=(k:Look)=>form[k.tunnels].flare+.1
export class Passage{
 readonly length:number
 private along:V
 constructor(private door:V,mouth:V,private acrossDoor:V,private acrossMouth:V,private halfDoor:number,private halfMouth:number,private flare:number,readonly height:(d:number)=>number,
  /** How far the floor stands over or under that of the doorway, and where it changes. */
  readonly floor:(d:number)=>number=()=>0,readonly marks:readonly number[]=[]){
  const line=diff(mouth,door);this.length=length(line);this.along=unit(line)
 }
 half(d:number){const f=d/this.length,near=Math.max(0,1-d/Math.min(3.2,this.length*.6));return this.halfDoor+(this.halfMouth-this.halfDoor)*f+this.flare*near*near}
 across(d:number){return unit(mix(this.acrossDoor,this.acrossMouth,Math.max(0,Math.min(1,d/this.length))))}
 get forward(){return this.along}
 /** Where the lining is cut across: every metre and a half, and closer together near the seats, where the ceiling comes down. */
 get cuts(){
  const near=Math.max(0,this.length-5.2),a=Math.ceil(near/1.5),b=Math.max(1,Math.ceil((this.length-near)/.45))
  const even=[...Array.from({length:a},(_,i)=>near*i/a),...Array.from({length:b+1},(_,i)=>near+(this.length-near)*i/b)]
  return this.marks.length?[...even.filter(d=>!this.marks.some(m=>Math.abs(m-d)<.05)),...this.marks].sort((x,y)=>x-y):even
 }
 at(d:number,x:number,y:number){return this.level(d,x,y+this.floor(d))}
 /** The same, with the height taken from the floor at the doorway. */
 level(d:number,x:number,y:number){const a=this.across(d),c=add(this.door,mul(this.along,d));return V(c.x+a.x*x,c.y+y,c.z+a.z*x)}
}
/** Everything a passage is drawn with. */
export type PassagePens={s:Sweep;skins:Cladding;glow:Surface;steel:Surface;print:Surface;lights:Lights;atlas?:Signs;q:Detail}
/** The inside outline of each kind, from the foot of one wall over to the foot of the other, for a half width and a height. */
function profile(style:Look['tunnels'],w:number,h:number):Point[]{
 if(style==='Arched'){
  const rise=Math.min(w*.95,h*.42),n=10
  return[[-w,0],...Array.from({length:n+1},(_,i):Point=>{const a=Math.PI*(1-i/n);return[w*Math.cos(a),h-rise+rise*Math.sin(a)]}),[w,0]]
 }
 if(style==='Canted')return[[-w,0],[-w,h*.42],[-w*.88,h],[w*.88,h],[w,h*.42],[w,0]]
 if(style==='Timber')return[[-w,0],[-w,h-.24],[0,h],[w,h-.24],[w,0]]
 if(style==='Hoops'||style==='Tiled'){
  const r=Math.min(style==='Hoops'?.75:.45,w*.6),n=4,corner=(side:number)=>Array.from({length:n+1},(_,i):Point=>{const a=Math.PI/2*i/n;return[side*(w-r+r*Math.cos(a)),h-r+r*Math.sin(a)]})
  return[[-w,0],...corner(-1),...corner(1).reverse(),[w,0]]
 }
 return[[-w,0],[-w,h],[w,h],[w,0]]
}
/** A flat bar laid along a line of the lining, `wide` along the passage and `deep` off the wall. */
export function strut(on:Surface,a:V,b:V,along:V,inside:V,wide:number,deep:number,tone:Tone,over=deep*.5){
 const axis=diff(b,a),l=length(axis)
 if(l<1e-4)return
 const dir=mul(axis,1/l);let n=unit(cross(dir,along))
 const m=mix(a,b,.5)
 if((inside.x-m.x)*n.x+(inside.y-m.y)*n.y+(inside.z-m.z)*n.z<0)n=mul(n,-1)
 on.prism(add(m,mul(n,deep/2)),mul(along,wide),mul(n,deep),mul(dir,l+2*over),tone)
}
/** A picture or a letter on a flat panel: its middle, and the way someone reading it looks. */
export function plaque(pen:{print:Surface;atlas?:Signs},id:string,at:V,look:V,tall:number,wide?:number,from=0,span=1){
 const cell=pen.atlas?.cells[id]
 if(!cell)return 0
 const w=wide??tall*pen.atlas!.aspect[id],r=mul(unit(cross(look,upward)),w/2),a=diff(at,r),b=add(at,r),h=tall/2,u=(t:number)=>cell[0]+(cell[2]-cell[0])*t
 pen.print.quad(V(a.x,a.y-h,a.z),V(b.x,b.y-h,b.z),V(b.x,b.y+h,b.z),V(a.x,a.y+h,a.z),'#ffffff',u(from),cell[1],u(from+span),cell[3])
 return w
}
/** A board with the word for a block of seats and its number, read by someone looking along `look`. Gives back its width. */
export function numberBoard(pen:PassagePens,at:V,look:V,tall:number,k:Look,number:number,prefix?:string,word=true,board:Tone=k.sign){
 const a=pen.atlas?.aspect,right=unit(cross(look,upward)),digits=String(number).split(''),each=tall*(a?.['digit:0']??.65),lead=prefix&&a?.[prefix]?tall*a[prefix]:0,w=word?tall*(a?.section??3.4):0,total=w+lead+each*digits.length
 pen.s.prism(at,mul(right,total+tall*.5),V(0,tall*1.34,0),mul(look,.08),board)
 if(!a){pen.glow.prism(diff(at,mul(look,.045)),mul(right,total*.7),V(0,tall*.5,0),mul(look,.01),'#fff6db');return total}
 let x=-total/2
 const put=(id:string,width:number)=>{plaque(pen,id,add(diff(at,mul(look,.046)),mul(right,x+width/2)),look,tall);x+=width}
 if(w)put('section',w)
 if(lead)put(prefix!,lead)
 for(const c of digits)put('digit:'+c,each)
 return total
}
type Lining={wall:Skin;tone:Tone;roof:Skin;roofTone:Tone;floor:Skin;floorTone:Tone;base?:Tone;band?:{y:number;h:number;tone:Tone}}
function lining(k:Look):Lining{
 const dark=blend(k.sign,'#14171a',.4),brick=k.walls==='Brick'?k.wall:undefined
 switch(k.tunnels){
  case'Precast':return{wall:'paint',tone:blend(k.wall,'#f5f5f1',.76),roof:'concrete',roofTone:'#c2c1bd',floor:'slab',floorTone:'#9b9b98',band:{y:.02,h:.13,tone:k.accent}}
  case'Arched':return brick?{wall:'brick',tone:brick,roof:'brick',roofTone:shade(brick,1.06),floor:'paving',floorTone:'#8f887c'}:{wall:'paint',tone:'#ece7da',roof:'paint',roofTone:'#f1ede2',floor:'polished',floorTone:'#9b958a',base:k.accent}
  case'Canted':return{wall:'paint',tone:'#dfe1e1',roof:'paint',roofTone:'#eceded',floor:'polished',floorTone:'#565b60'}
  case'Hoops':return{wall:'paint',tone:dark,roof:'paint',roofTone:dark,floor:'polished',floorTone:'#3c4045'}
  case'Timber':return{wall:'timber',tone:k.walls==='Timber'?k.wall:'#bd9164',roof:'timber',roofTone:'#a87f56',floor:'slab',floorTone:'#5b5d5e'}
  case'Tiled':return{wall:'tile',tone:'#f0eee4',roof:'paint',roofTone:'#f3f0e6',floor:'terrazzo',floorTone:'#b9b2a4',base:shade(k.accent,.72),band:{y:1.2,h:.3,tone:k.accent}}
  case'Steel':return{wall:'metal',tone:'#8d979d',roof:'metal',roofTone:'#6b747a',floor:'slab',floorTone:'#75787a'}
  case'Mural':return{wall:'paint',tone:k.accent,roof:'paint',roofTone:'#22262a',floor:'slab',floorTone:'#6b6d6f'}
 }
}
/** Draws a passage from its doorway to its far end. `n` sets its graphics apart from its neighbours'. */
export function drawPassage(pen:PassagePens,p:Passage,k:Look,n:number,named?:{number:number;prefix?:string}){
 const {s,skins,glow,steel,print,lights,q}=pen,style=k.tunnels,L=p.length,m=lining(k),ds=p.cuts,steps=ds.length-1
 const section=(d:number)=>profile(style,p.half(d),p.height(d)),put=(d:number,[x,y]:Point)=>p.at(d,x,y)
 const along=p.forward,mid=(d:number)=>p.at(d,0,p.height(d)*.5)
 // Face the finish into the passage. Its floor carries the player and
 // the outer shell carries the roof. A reversed ceiling acts as a floor
 // projecting down into the opening when converted to solid plates.
 const floor=skins.get(m.floor),g=skinSize[m.floor]
 for(let i=0;i<steps;i++){
  const a=ds[i],b=ds[i+1],pa=section(a),pb=section(b),last=pa.length-2,run=[0]
  for(let j=0;j<=last;j++)run.push(run[j]+Math.hypot(pa[j+1][0]-pa[j][0],pa[j+1][1]-pa[j][1]))
  for(let j=0;j<=last;j++){
   const wall=Math.abs(pa[j+1][1]-pa[j][1])>Math.abs(pa[j+1][0]-pa[j][0])*1.2,kind=wall?m.wall:m.roof,size=skinSize[kind]
   const side=style==='Mural'&&wall
   if(side)s.quad(put(a,pa[j+1]),put(b,pb[j+1]),put(b,pb[j]),put(a,pa[j]),m.tone)
   else{
    // A ceiling is measured from the middle, so that its pattern runs on where it comes down.
    const [u,v]=wall?[run[j],run[j+1]]:[pa[j][0],pa[j+1][0]]
    skins.get(kind).quad(put(a,pa[j+1]),put(b,pb[j+1]),put(b,pb[j]),put(a,pa[j]),wall?m.tone:m.roofTone,a/size,v/size,b/size,u/size)
   }
  }
  const wa=p.half(a),wb=p.half(b)
  floor.quad(p.at(a,wa,0),p.at(a,-wa,0),p.at(b,-wb,0),p.at(b,wb,0),m.floorTone,wa/g,a/g,-wa/g,b/g)
 }
 // Daylight from the far end, and the light of the passage itself.
 lights.add(p.at(L-.3,0,1.9),Math.min(9,L+2),.55,day)
 const spaced=(gap:number,from=0)=>{const c=Math.max(1,Math.round((L-from)/gap));return Array.from({length:c},(_,i)=>from+(L-from)*(i+.5)/c)}
 const ring=(d:number,on:Surface,wide:number,deep:number,tone:Tone,skip=0)=>{const pts=section(d),c=mid(d);for(let j=skip;j<pts.length-1-skip;j++)strut(on,put(d,pts[j]),put(d,pts[j+1]),along,c,wide,deep,tone)}
 /** A line down both walls, or the middle of the ceiling, in lengths that follow the passage. */
 const line=(on:Surface,x:(d:number)=>number,y:(d:number)=>number,wide:number,tall:number,tone:Tone,from=0,to=L)=>{const c=Math.max(1,Math.ceil((to-from)/1.5));for(let i=0;i<c;i++){const a=from+(to-from)*i/c,b=from+(to-from)*(i+1)/c;on.beam(p.at(a,x(a),y(a)),p.at(b,x(b),y(b)),wide,tall,tone)}}
 const both=[-1,1]
 const wash=(gap:number,power:number,reach:number,tone:Tone=lamp)=>{for(const d of spaced(gap))lights.add(p.at(d,0,p.height(d)-.35),reach,power,tone)}
 if(m.base)for(const side of both){line(s,d=>side*(p.half(d)-.012),()=>.5,.02,.98,m.base);line(s,d=>side*(p.half(d)-.02),()=>1.01,.04,.05,shade(m.base,.7))}
 if(m.band)for(const side of both)for(let i=0;i<steps;i++){
  const at=(d:number,y:number)=>p.at(d,side*(p.half(d)-.012),y)
  const {y,h,tone}=m.band,a=ds[i],b=ds[i+1]
  s.quad(at(a,y),at(b,y),at(b,y+h),at(a,y+h),tone)
 }
 if(!q)return
 const clear=(d:number)=>d>1.5&&d<L-1
 switch(style){
  case'Precast':
   wash(3.6,.48,4.8,'#fffaf0')
   for(const d of spaced(3.6)){
    const w=Math.min(.75,p.half(d)*.6),y=p.height(d)-.045
    if(y<tunnelHeight+.06)continue
    steel.beam(p.at(d,-w,y),p.at(d,w,y),.18,.045,steelDark)
    glow.beam(p.at(d,-w+.04,y-.027),p.at(d,w-.04,y-.027),.13,.018,'#fffaf0')
   }
   break
  case'Arched':
   wash(3,.6,4.8,'#ffe3b8')
   for(const d of spaced(3.2))ring(d,s,.42,.09,k.walls==='Brick'?shade(k.wall,.82):blend(k.accent,'#f3efe6',.72),0)
   // Lamps on brackets at the springing of the vault, both sides.
   for(const d of spaced(3.2).map(d=>d+1.6).filter(d=>d<L-.3))for(const side of both){const h=p.height(d),y=h-Math.min(p.half(d)*.95,h*.42)-.1,w=p.half(d);steel.beam(p.at(d,side*w,y),p.at(d,side*(w-.16),y+.02),.05,.05,ink);glow.prism(p.at(d,side*(w-.18),y+.05),mul(along,.16),V(0,.24,0),mul(p.across(d),.14),'#ffdf9e')}
   break
  case'Canted':{
   wash(2.4,.6,5,'#f2f6ff')
   // A recessed light at the junction of each leaning wall and the ceiling.
   for(const side of both)for(let i=0;i<steps;i++){
    const edge=(d:number)=>p.at(d,side*(p.half(d)*.88-.03),p.height(d)-.025)
    glow.beam(edge(ds[i]),edge(ds[i+1]),.045,.025,'#fff8ef')
   }
   break
  }
  case'Hoops':{
   // Rings of light close together toward the seats, so the way out draws people on.
   const tones=['#ffffff',blend(k.accent,'#ffffff',.35),'#ffffff']
   for(const [i,d] of spaced(1.8).entries()){ring(d,glow,.09,.06,tones[(i+n)%2]);ring(d,steel,.2,.035,'#0d0f11');lights.add(p.at(d,0,p.height(d)*.7),3.4,.5,tones[(i+n)%2])}
   for(const side of both)line(glow,d=>side*(p.half(d)-.05),()=>.05,.03,.03,blend(k.accent,'#ffffff',.25))
   break
  }
  case'Timber':
   wash(2.4,.58,4.8,'#ffe2b4')
   for(const d of spaced(2.4)){const w=p.half(d),h=p.height(d);for(const side of both)strut(glow,p.at(d,side*w,h-.26),p.at(d,side*.02,h-.02),along,mid(d),.07,.02,'#ffe6bb',0);for(const side of both)strut(glow,p.at(d,side*(w-.002),.35),p.at(d,side*(w-.002),h-.26),along,mid(d),.07,.02,'#ffe6bb',0)}
   for(const side of both)line(s,d=>side*(p.half(d)-.03),()=>.09,.06,.18,'#2b2420')
   // Somewhere to sit where there is room for it.
   if(L>8)for(const d of spaced(5).filter(clear)){const side=n%2?1:-1,w=p.half(d);if(w<1.25)continue;s.prism(p.at(d,side*(w-.2),.43),mul(along,1.8),V(0,.07,0),mul(p.across(d),.36),'#7a5638');for(const o of [-.7,.7])steel.prism(p.at(d+o,side*(w-.2),.2),mul(along,.05),V(0,.4,0),mul(p.across(d),.3),ink)}
   break
  case'Tiled':
   wash(2.4,.62,4.6,'#fff3da')
   for(const d of spaced(2.4)){const h=p.height(d);glow.rod(p.at(d,0,h-.07),p.at(d,0,h-.01),.2,'#fff3da',10);steel.rod(p.at(d,0,h-.035),p.at(d,0,h-.005),.25,'#3a3f43',10)}
   for(const side of both)for(const y of [m.band!.y,m.band!.y+m.band!.h])line(s,d=>side*(p.half(d)-.018),()=>y,.02,.035,k.second)
   break
  case'Steel':{
   wash(2.8,.56,4.8,'#ffe9c4')
   // Stop the services before the rake brings them down to head height.
   for(const d of spaced(2.8))if(p.height(d)>tunnelHeight+.2){ring(d,s,.2,.03,k.accent);ring(d,s,.05,.17,k.accent);ring(d,s,.2,.2,k.accent)}
   const end=ds.findLast(d=>p.height(d)>=tunnelHeight+.35)??0
   if(end>.5)for(const [x,r,tone] of [[-.55,.05,'#a8382c'],[-.36,.035,'#c9ced1'],[.5,.09,'#b9bec1']] as const)line(s,d=>x*p.half(d),d=>p.height(d)-.16-r,r*2,r*2,tone,0,end)
   for(const d of spaced(2.8).map(d=>d+1.4).filter(d=>d<L-.3)){const side=Math.round(d)%2?1:-1,w=p.half(d),y=Math.min(1.98,p.height(d)-.14);glow.prism(p.at(d,side*(w-.07),y),mul(along,.3),V(0,.14,0),mul(p.across(d),.1),'#ffe9b4');steel.prism(p.at(d,side*(w-.04),y),mul(along,.4),V(0,.24,0),mul(p.across(d),.07),ink)}
   break
  }
  case'Mural':{
   wash(2.2,.72,5,'#ffffff')
   for(const side of both){
    // One picture down each wall, at its true shape.
    const look=mul(p.across(L/2),side),h=(d:number)=>p.height(d)-.04,aspect=4,run=(d:number)=>(d/(2.6*aspect)+n*.31)%1
    const cell=pen.atlas?.cells['mural:'+(n+(side>0?1:0))%3]
    if(!cell)continue
    const onward=unit(cross(look,upward)),forward=onward.x*along.x+onward.z*along.z>0
    // It is cut where the lining is, so that it follows the splay at the doorway and no wall stands through it.
    for(let i=0;i<steps;i++){
     const a=ds[i],b=ds[i+1],u0=run(a);let u1=u0+(b-a)/(2.6*aspect);if(u1>1)u1=1
     const U=(u:number)=>cell[0]+(cell[2]-cell[0])*(forward?u:1-u),x=(d:number)=>side*(p.half(d)-.012),v=(d:number)=>cell[1]+(cell[3]-cell[1])*Math.min(1,h(d)/2.95)
     // The picture is cut by the ceiling where the passage is lower, not squeezed under it.
     const top=Math.min(h(a),h(b)),V1=v(a)
     print.quad(p.at(a,x(a),.02),p.at(b,x(b),.02),p.at(b,x(b),h(b)),p.at(a,x(a),top===h(a)?h(a):h(a)),'#ffffff',U(u0),cell[1],U(u1),V1)
    }
   }
   for(const x of both)line(glow,d=>x*p.half(d)*.35,d=>p.height(d)-.03,.1,.04,'#ffffff')
   for(const d of spaced(2.4).filter(clear)){for(const side of both)s.beam(p.at(d-.3,side*.45,.008),p.at(d+.2,0,.008),.16,.01,k.second)}
   break
  }
 }
 // A tubular rail follows the actual splay, including its short return into the jamb.
 if(style==='Precast'||style==='Canted')for(const side of both){
  const rail=(d:number,offset=.095,y=.95)=>p.at(d,side*(p.half(d)-offset),y)
  steel.rod(rail(.08,0),rail(.08),.025,'#bec3c7')
  steel.rod(rail(L),rail(L,0),.025,'#bec3c7')
  for(let i=0;i<steps;i++)steel.rod(rail(Math.max(.08,ds[i])),rail(ds[i+1]),.025,'#bec3c7')
  for(const d of spaced(1.45))steel.beam(rail(d,0,.87),rail(d,.095,.94),.027,.035,'#888f96')
 }
 else if(q>1&&['Arched','Tiled','Steel'].includes(style))for(const side of both){line(steel,d=>side*(p.half(d)-.09),()=>.98,.045,.045,'#9aa1a5');for(const d of spaced(1.8))steel.beam(p.at(d,side*p.half(d),.93),p.at(d,side*(p.half(d)-.09),.97),.025,.025,'#9aa1a5')}
 // A long passage carries pictures, and its number again for people on their way back in.
 const wall=(d:number,side:number,off=.03)=>({at:(y:number)=>p.at(d,side*(p.half(d)-off),y),look:mul(p.across(d),side)})
 if(named&&!['Mural','Canted','Arched'].includes(style)&&L>7&&p.height(1.9)>2.3){
  const side=n%2?1:-1,w=wall(2.1,side,.05);numberBoard(pen,w.at(1.72),w.look,style==='Hoops'?.62:.44,k,named.number,named.prefix,false)
 }
 if(['Precast','Timber','Tiled','Hoops'].includes(style)&&L>7)for(const [i,d] of spaced(4.2,3.4).entries()){
  if(d>L-1.6)continue
  const side=(i+n)%2?1:-1,w=wall(d,side,.035),id=k.graphics==='Art'?'art:'+(i+n)%4:'poster:'+(i+n)%4,tall=Math.min(1.15,p.height(d)-1.35)
  if(tall<.6||p.half(d)-p.half(d+.6)>.12)continue
  const a=pen.atlas?.aspect[id]??.7
  s.prism(add(w.at(1.18+tall/2),mul(w.look,.012)),mul(along,tall*a+.08),V(0,tall+.08,0),mul(w.look,.03),ink);plaque(pen,id,diff(w.at(1.18+tall/2),mul(w.look,.008)),w.look,tall)
 }

}
/**
 * The doorway in a concourse wall: the wall round the opening up to `top`, the frame that marks it out from the rooms
 * beside it, and the number of the block. `reach` is half the width of the gap left for it in the wall.
 */
function doorway(pen:PassagePens,p:Passage,k:Look,top:number,reach:number,wallTone:Tone,number:number,prefix:string|undefined,n:number){
 const {s,skins,glow,steel,lights,q}=pen,style=k.tunnels,w=p.half(0),h=p.height(0),pts=profile(style,w,h),along=p.forward,out=mul(along,-1),c=p.at(0,0,h/2)
 const face=(x:number,y:number,o=0)=>add(p.at(0,x,y),mul(out,o))
 const kind:Skin=k.walls==='Open'?'paint':k.walls==='Brick'?'brick':k.walls==='Tile'?'tile':k.walls==='Timber'?'timber':k.walls==='Metal'?'metal':k.walls==='Concrete'?'concrete':'block',size=skinSize[kind],sheet=skins.get(kind)
 const fill=(a:Point,b:Point,e:Point,f:Point)=>sheet.quad(face(...a),face(...b),face(...e),face(...f),wallTone,a[0]/size,a[1]/size,b[0]/size,e[1]/size)
 // The wall either side of the opening and over it, cut to the passage's own outline.
 const peak=Math.max(...pts.map(a=>a[1]))
 for(let j=0;j<pts.length-1;j++){
  const [a,b]=[pts[j],pts[j+1]]
  if(a[0]<b[0]-1e-6&&a[1]+b[1]>h*.6)fill(a,b,[b[0],peak+.001],[a[0],peak+.001])
  if(a[0]<0&&b[0]<=0&&b[1]>a[1])fill([-reach,a[1]],a,b,[-reach,b[1]])
  if(a[0]>0&&b[0]>=0&&b[1]<a[1])fill(b,[reach,b[1]],[reach,a[1]],a)
 }
 if(top>peak)fill([-reach,peak],[reach,peak],[reach,top],[-reach,top])
 const outline=(grow:number):V[]=>profile(style,w+grow,h+grow).map(([x,y])=>face(x,y))
 const frame=(grow:number,on:Surface,deep:number,wide:number,tone:Tone)=>{const o=outline(grow);for(let j=0;j<o.length-1;j++)strut(on,add(o[j],mul(out,deep/2)),add(o[j+1],mul(out,deep/2)),along,c,deep,wide,tone,wide*.5)}
 lights.add(face(0,h-.1,1.1),5,.55,lamp)
 let y=h+.55
 const look=along,tall=.36
 switch(style){
  case'Precast':frame(.1,s,.14,.1,'#d6d5d1');frame(.0,s,.04,.026,k.accent);break
  case'Arched':{
   // A ring of voussoirs, every other one standing proud.
   const o=outline(.02),grow=outline(.34)
   for(let j=0;j<o.length-1;j++){const a=add(o[j],mul(out,.05)),b=add(o[j+1],mul(out,.05)),e=add(grow[j+1],mul(out,.05)),f=add(grow[j],mul(out,.05)),t=k.walls==='Brick'?'#d8cbb6':j%2?k.accent:blend(k.accent,'#f3efe6',.55);s.quad(a,b,e,f,t);s.quad(f,e,diff(e,mul(out,.05)),diff(f,mul(out,.05)),shade(t,.8));s.quad(a,b,diff(b,mul(out,.05)),diff(a,mul(out,.05)),shade(t,.8))}
   y=h+.72;break
  }
  case'Canted':frame(.2,s,.22,.2,blend(k.sign,'#3b4045',.3));frame(.02,glow,.03,.04,'#ffffff');y=h+.6;break
  case'Hoops':frame(.4,s,.12,.4,'#15181b');frame(.06,glow,.16,.07,'#ffffff');lights.add(face(0,1.6,.8),4,.5,blend(k.accent,'#ffffff',.5));y=h+.85;break
  case'Timber':{
   // A lined box standing out from the wall.
   const deep=.5;frame(.12,s,deep,.12,'#8a6141');frame(.0,glow,.04,.03,'#ffe2b0');y=h+.5;break
  }
  case'Tiled':{
   const b=skins.get('tile'),a=w+.5,t=Math.min(top-.02,h+.9)
   for(const [x0,x1,y0,y1] of [[-Math.min(reach,a),-w,0,t],[w,Math.min(reach,a),0,t],[-w,w,h,t]] as const)b.quad(face(x0,y0,.03),face(x1,y0,.03),face(x1,y1,.03),face(x0,y1,.03),shade(k.accent,.82),x0/1.2,y0/1.2,x1/1.2,y1/1.2)
   frame(.05,s,.12,.07,k.second);y=h+.45;break
  }
  case'Steel':frame(.12,s,.04,.22,k.accent);frame(.02,s,.24,.04,k.accent);frame(.24,s,.24,.04,k.accent);y=h+.6;break
  case'Mural':{
   // The whole end of the wall given over to the number.
   const t=Math.min(top-.04,h+1.05);frame(.1,s,.16,.1,k.second)
   if(t-h>.6){s.prism(face(0,(h+.1+t)/2,.05),mul(p.across(0),2*reach),V(0,t-h-.1,0),mul(along,.1),k.accent)}
   y=(h+.1+t)/2;break
  }
 }
 const size2=style==='Mural'?Math.min(.62,(top-h)*.55):Math.min(tall,(top-h-.1)/1.4)
 // If a hanging sign would take away headroom, fix the number to a jamb.
 if(size2>=.2)numberBoard(pen,face(0,Math.min(y,top-size2*.75),.3),look,size2,k,number,prefix,true,style==='Mural'?k.accent:k.sign)
 else if(Math.min(h,top)>=2.43)numberBoard(pen,face(0,Math.min(h-.18,top-.2),.3),look,.24,k,number,prefix,true)
 else numberBoard(pen,face(w+.13,1.55,.19),look,.2,k,number,undefined,false)
 // A blade across the route, read by people walking toward it from either side.
 if(q&&['Tiled','Steel','Timber','Canted','Hoops'].includes(style)&&top>2.6){
  const x=(n%2?1:-1)*(reach-.05),at=face(x,Math.min(2.5,top-.3),.62),across=p.across(0)
  steel.beam(face(x,Math.min(2.5,top-.3)+.26,0),face(x,Math.min(2.5,top-.3)+.26,1),.04,.04,steelDark)
  s.prism(at,mul(out,.66),V(0,.42,0),mul(across,.07),k.accent)
  for(const side of [-1,1]){const l=mul(across,side),each=.2*(pen.atlas?.aspect['digit:0']??.65)*1.4,right=unit(cross(l,upward)),digits=String(number).split('');s.prism(diff(at,mul(l,.04)),mul(right,digits.length*each+.06),V(0,.32,0),mul(l,.01),k.sign);digits.forEach((v,i)=>plaque(pen,'digit:'+v,add(diff(at,mul(l,.048)),mul(right,(i-(digits.length-1)/2)*each)),l,.28))}
 }
 steel.prism(face(0,.012,0),mul(p.across(0),2*w),V(0,.012,0),mul(along,.24),'#b9bec1')
}
/** What a passage ends in where no concourse meets it: a place to ask for help or a doctor, with its desk before a lit wall. */
function endWall(pen:PassagePens,p:Passage,k:Look){
 const {s,steel,glow,lights}=pen,w=p.half(0),h=p.height(0),pts=profile(k.tunnels,w,h),a=p.forward,across=p.across(0),face=(x:number,y:number,o=0)=>add(p.at(0,x,y),mul(a,o))
 for(let j=0;j<pts.length-1;j++)s.tri(face(...pts[j]),face(...pts[j+1]),face(0,.01),k.tunnels==='Hoops'?'#23272b':k.accent)
 // A desk from wall to wall but for the gap its steward goes through, and lit panels behind it.
 const long=2*w-1.1,mid=-w+.1+long/2
 if(long>.9){
  s.prism(face(mid,.5,1.25),mul(across,long),V(0,1,0),mul(a,.5),'#e9e6df');s.prism(face(mid,1.02,1.25),mul(across,long+.06),V(0,.05,0),mul(a,.62),'#2a2f33');s.prism(face(mid,.55,1.51),mul(across,long-.2),V(0,.5,0),mul(a,.02),k.accent)
  s.prism(face(mid-long*.25,1.18,1.2),mul(across,.5),V(0,.3,0),mul(a,.04),'#15181b');steel.prism(face(mid+long*.25,1.12,1.3),mul(across,.34),V(0,.14,0),mul(a,.24),'#1f8552')
 }
 glow.prism(face(0,1.45,.03),mul(across,1.5),V(0,.9,0),mul(a,.03),'#eef4f1');for(const [x,y] of [[.16,.5],[.5,.16]])glow.prism(face(0,1.45,.05),mul(across,x),V(0,y,0),mul(a,.03),'#1f8552')
 if(h>2.3)plaque(pen,'guest',face(0,2.02+Math.min(.18,(h-2.02)/2),.07),mul(a,-1),Math.min(.24,h-2.12))
 lights.add(face(0,2.2,1.6),4.4,.8,lamp)
}
/** The clear height under a tier at a depth, over its tunnels' floor. */
export function headroom(d:Deck,floor:number,opening?:Row){
 const spine=d.front.d0+(d.back.d0-d.front.d0)*.68,beam=d.front.y0+(d.back.y0-d.front.y0)*.68-d.config.thickness-.92-floor
 return(depth:number)=>{
  if(depth>=d.back.d0)return Infinity
  // The underside climbs from one row to the next, so it is lowest at the front of each. A beam runs along under it two thirds of the way back.
  const i=Math.max(0,d.rows.findIndex(r=>r.back.d0>=depth)),row=d.rows[i],from=i?d.rows[i-1].front.y0:row.front.y0,start=row.front.d0-row.landing,f=Math.max(0,Math.min(1,(depth-start)/Math.max(.1,row.back.d0-start)))
  const base=opening&&i===opening.index+1?portalSoffit(d,opening):from-d.config.thickness
  return Math.min(Math.abs(depth-spine)<1.7?beam:Infinity,base+(row.front.y0-d.config.thickness-base)*f-floor-.04)
 }
}
/** Where the passages of a tier run. Each joins the opening between its rows to the concourse, or to the back of its tier where the concourse is not on its level. */
export function passageAxes(plan:Plan,d:Deck,w:Walkway){
 const stop=Math.min(d.config.rows-1,d.config.portalRow-1),row=d.rows[stop],holes=row?.holes.filter(h=>h.kind==='portal')??[]
 if(!holes.length||d.cut&&!w.hosts)return[]
 const floor=w.open?row.front.y0:w.floor,at=(t:number,e:Parameters<typeof shifted>[0],out=0)=>radial({...sample(plan,d.part,t,e),y:floor},0,out)
 // The floor at the mouth is that of the row the opening starts at.
 return holes.map((h,i)=>{
  const [a,b]=w.gallery?.doors[i]??w.portals[i]??[0,0],edge=level(shifted(row.back,.04),floor),start=d.rows.find(r=>r.holes.some(x=>x.kind==='portal'&&x.section===h.section))!
  const base=start.front.y0
  const doorA=w.open?at(a,shifted(d.back,d.config.rear)):seatingFace(plan,d.part,w,a),doorB=w.open?at(b,shifted(d.back,d.config.rear)):seatingFace(plan,d.part,w,b)
  const from=atDistance(row.path,h.start),to=atDistance(row.path,h.end),mouthA=at(from,edge),mouthB=at(to,edge),lift=(v:V)=>V(v.x,base,v.z),A=lift(mix(doorA,doorB,.5)),M=lift(mix(mouthA,mouthB,.5)),L=length(diff(M,A))
  // The landing ends at the first open row. On a surveyed stand the
  // centre of this edge need not be on the covered passage's axis.
  const landing=lift(mix(at(from,start.front),at(to,start.front),.5))
  return {a,b,lobby:w.portals[i]??[a,b],from,to,section:h.section,row,start,base,edge,A,M,L,landing,doorA,doorB,mouthA,mouthB}
 }).filter(x=>x.L>.6)
}

/** Build the lining profile only when drawing or testing the passage shell. */
export function passages(plan:Plan,d:Deck,w:Walkway,k:Look){
 return passageAxes(plan,d,w).map(({a,b,from,to,section,row,start,base,edge,A,M,L,doorA,doorB,mouthA,mouthB})=>{
  const floor=w.open?row.front.y0:w.floor
  const head=Math.max(tunnelHeight,portalSoffit(d,row)-.04-floor),under=headroom(d,floor,row),{flare,tall}=form[k.tunnels]
  const depthAt=(far:number)=>edge.d0+L-far
  const top=w.gallery?.head??w.soffit.inner
  const most=Math.min(tall,w.open?Infinity:Math.max(2.25,top-(top>3.1?.62:.12)))
  // The ceiling comes down under whatever crosses over the passage and stays down from there to the seats, at an easy slope.
  const cell=.4,n=Math.max(1,Math.ceil(L/cell)),line=Array.from({length:n+1},(_,i)=>{const far=L*i/n;return Math.min(most,head+Math.max(0,L-far)*.5,far>L-.01?head:Math.min(under(depthAt(far)),under(Math.max(edge.d0+.02,depthAt(far)-.8))))})
  for(let i=1;i<=n;i++)line[i]=Math.min(line[i],line[i-1]);for(let i=n;i--;)line[i]=Math.max(tunnelHeight,Math.min(line[i],line[i+1]+.4*L/n));line[n]=Math.max(tunnelHeight,line[n])
  const height=(far:number)=>{const f=Math.max(0,Math.min(n-1e-6,far/L*n)),j=Math.floor(f);return line[j]+(line[j+1]-line[j])*(f-j)}
  return{a,b,from,to,section,row,start,base,closed:w.open,passage:new Passage(A,M,unit(diff(doorB,doorA)),unit(diff(mouthB,mouthA)),length(diff(doorB,doorA))/2,length(diff(mouthB,mouthA))/2,w.open?0:flare,height)}
 })
}
type Entrance=ReturnType<typeof passages>[number]
/** The seats reached by turning either way at the landing, in the seat
 * picker's one-based numbering. Fall back to the block on a cut row. */
function rowSign(pen:PassagePens,on:Surface,x:Entrance,side:number,c:V,look:V,across:V,tall:number,wide:number){
 const {atlas}=pen,{start,section}=x
 if(!atlas)return false
 const gap=start.holes.find(h=>h.section===section&&h.kind==='portal')!
 const span=start.spans.find(s=>s.section===section&&s.count>0&&(side?s.start===gap.end:s.end===gap.start))
 if(!span)return false
 const seats=span.count===1?String(span.first+1):[span.first+1,span.first+span.count].join('–')
 const lines=[['Row',...String(start.index+1)],['Seats',...seats]]
 const ratio=(id:string)=>atlas.aspect['row:'+id],w=Math.max(...lines.map(line=>line.reduce((s,id)=>s+ratio(id),0)))
 const h=Math.min(tall,wide/w)
 on.prism(add(c,mul(look,.012)),mul(across,(w+.4)*h),V(0,2.3*h,0),mul(look,.012),'#f6f6f4')
 for(const [i,line] of lines.entries()){
  let at=-w*h/2
  for(const id of line){
   const width=ratio(id)*h
   plaque(pen,'row:'+id,add(add(c,V(0,(.5-i)*h,0)),mul(across,at+width/2)),look,h)
   at+=width
  }
 }
 return true
}
/**
 * The end of a passage that lies open between the rows. The floor changes to the same concrete as the seating, with a
 * drain where the cover stops, and a strip to show the edge of the row in front. Both walls carry directions.
 */
function mouth(pen:PassagePens,on:Surface,paving:Surface,plan:Plan,d:Deck,x:Entrance,k:Look,number:number,prefix:string|undefined,concrete:Tone){
 const near=x.start.front,far=shifted(x.row.back,.04),end=(f:number,e:typeof near)=>radial({...sample(plan,d.part,f,e),y:x.base},0)
 const a0=end(x.from,near),b0=end(x.to,near),a1=end(x.from,far),b1=end(x.to,far),L=length(diff(mix(a1,b1,.5),mix(a0,b0,.5)))
 if(L<.6)return
 // `o` runs from the row in front back to the cover, and `u` from one wall to the other.
 const at=(o:number,u:number,y=0)=>{const v=mix(mix(a0,a1,o/L),mix(b0,b1,o/L),u);return V(v.x,v.y+y,v.z)},wide=length(diff(b0,a0)),floor=shade(concrete,.84)
 const strip=(o:number,p:number,u:number,w:number,y:number,c:Tone)=>on.quad(at(o,u,y),at(o,w,y),at(p,w,y),at(p,u,y),c)
 // Lay the exposed slab in the light of the stadium, across the walk.
 // Keep the expansion joints transverse, with no stripes leading away
 // from the door between the rows.
 const bays=Math.max(1,Math.round(L/2.4))
 paving.quad(at(0,0,.01),at(0,1,.01),at(L,1,.01),at(L,0,.01),floor,.01,0,.99,bays)
 strip(0,.09,0,1,.018,'#e0b93f')
 strip(L-.18,L-.08,0,1,.018,'#4c5255')
 const slots=Math.floor(wide/.1);for(let i=0;i<slots;i++)strip(L-.17,L-.09,(i+.15)/slots,(i+.62)/slots,.022,'#a1a6a7')
 const cheek=portalReturn(x.start,x.row)
 const lead=length(diff(mix(end(x.from,cheek),end(x.to,cheek),.5),mix(a0,b0,.5)))
 if(L-lead<.6)return
 const top=Math.max(tunnelHeight,portalSoffit(d,x.row)-x.base),height=(o:number)=>.34+(top-.34)*(o-lead)/(L-lead)
 for(const u of [0,1]){
  // The opening tapers on curved stands. Mount everything in the plane
  // of this wall so the far end of a sign can't disappear into concrete.
  const tangent=unit(diff(at(L,u),at(0,u))),normal=cross(tangent,upward),inward=diff(at(L,1-u),at(L,u))
  const look=mul(normal,normal.x*inward.x+normal.z*inward.z>0?-1:1),onward=cross(look,upward)
  const beside=(d:number,y:number,inset:number)=>add(at(d,u,y),mul(look,-inset))
  const o=L-Math.min(.88,L*.3),tall=Math.min(.28,(height(o-.46)-1.06)*.65)
  if(tall<.16)continue
  const c=beside(o,Math.min(1.42,height(o-.46)-tall*.7-.04),.055)
  if(k.tunnels==='Precast'&&rowSign(pen,on,x,u,c,look,onward,Math.min(.21,tall*.75),(L-lead)*.45))continue
  const ids=['mark:stairs',...(prefix&&pen.atlas?.aspect[prefix]?[prefix]:[]),...String(number).split('').map(n=>'digit:'+n)],each=ids.map(id=>tall*(pen.atlas?.aspect[id]??.65)),total=each.reduce((m,n)=>m+n,0)
  if(total>L*.5)continue
  on.prism(add(c,mul(look,.012)),mul(onward,total+tall*.4),V(0,tall*1.22,0),mul(look,.012),k.sign)
  let run=-total/2
  for(const [i,id] of ids.entries()){plaque(pen,id,add(c,mul(onward,run+each[i]/2)),look,tall);run+=each[i]}
 }
}
export function tunnels(ctx:Context,d:Deck){
 const {p,l,q}=ctx,w=l.walks[d.key],k=lookOf(p,l)
 if(!w)return[]
 const list=passages(l.plan,d,w,k)
 if(!list.length)return[]
 const make=()=>{const s=new Sweep(l.plan,d.part);s.grain=q?1.1:Infinity;return s}
 const s=make(),skins=new Cladding(make),print=make(),glow=new Surface(),steel=new Surface(),outer=new Surface(),paving=new Surface(),sign=new Sweep(l.plan,d.part),lights=new Lights('#68686a')
 const pen:PassagePens={s,skins,glow,steel,print,lights,atlas:ctx.signs,q},prefix=k.prefixes[d.level]?'prefix:'+d.level:undefined,concrete=p.structure.concrete
 for(const [i,x] of list.entries()){
  const {passage:t}=x,number=sectionNumber(l,d,x.section,k.numbering==='Plain'),n=x.section+d.level+['north','ne','east','se','south','sw','west','nw'].indexOf(d.part)
  drawPassage(pen,t,k,n+i%2,{number,prefix})
  if(x.closed)endWall(pen,t,k)
  else doorway(pen,t,k,w.gallery?.head??w.soffit.inner,t.half(0)+.14,k.wall,number,prefix,n)
  // From outside it is a concrete box that spans whatever is under it.
  const cuts=t.cuts,c=shade(concrete,.72)
  // A passage that ends in a wall is closed by its box too, or people could walk out through the wall.
  if(x.closed){const r=t.half(0)+.16,h=t.height(0)+.14;outer.quad(t.at(0,-r,-.24),t.at(0,r,-.24),t.at(0,r,h),t.at(0,-r,h),c)}
  for(let j=0;j<cuts.length-1;j++){
   const a=cuts[j],b=cuts[j+1],r=(v:number)=>t.half(v)+.16,h=(v:number)=>t.height(v)+.14
   for(const side of [-1,1])outer.quad(t.at(a,side*r(a),-.24),t.at(b,side*r(b),-.24),t.at(b,side*r(b),h(b)),t.at(a,side*r(a),h(a)),c)
   outer.quad(t.at(a,-r(a),h(a)),t.at(b,-r(b),h(b)),t.at(b,r(b),h(b)),t.at(a,r(a),h(a)),c);outer.quad(t.at(a,-r(a),-.24),t.at(b,-r(b),-.24),t.at(b,r(b),-.24),t.at(a,r(a),-.24),shade(concrete,.5))
  }
  // The sports bowl supplies the retaining sides and guards. Leave
  // the lining and handrails at the threshold, where the roof ends.
  const back=shifted(x.row.back,.04),tone=lining(k).tone
  if(q)mouth(pen,outer,paving,l.plan,d,x,k,number,prefix,concrete)
  // Over the mouth, the number again for people coming back from their seats.
  const brow=sample(l.plan,d.part,(x.from+x.to)/2,level(back,x.base)),lintel=Math.max(tunnelHeight,portalSoffit(d,x.row)-x.base),tall=x.row.back.y0+.16-x.base-lintel
  if(tall>.2){
   const c=radial({...brow,y:x.base},0,-.03,lintel+tall/2),wide=(x.b-x.a)*w.length
   outer.prism(c,mul(t.across(t.length),Math.min(wide,2*t.half(t.length))),V(0,tall,0),mul(t.forward,.04),tone)
   if(q)numberBoard({...pen,s:sign},add(c,mul(t.forward,.06)),mul(t.forward,-1),Math.min(.3,tall*.62),k,number,prefix,false)
  }
 }
 for(const sheet of [s,print,...skins.all.map(x=>x[1])])sheet.bake(lights)
 const parts=new Parts({part:d.part,layer:isCorner(d.part)?'corners':'stands',target:d.key,level:d.level,lift:tierLift(d.level)},true)
 parts.emit(sign,'Tunnel numbers','stone',{cast:false})
 parts.emit(outer,'Tunnel structure','stone',{cast:false,plateDepth:.14})
 parts.emit(paving,'Seating landings','stone',{cast:false,map:ctx.skins?.('slab'),lent:true})
 parts.emit(s,'Tunnel lining','interior',{cast:false,plateDepth:.035})
 for(const [kind,sheet] of skins.all)parts.emit(sheet,'Tunnel '+kind,'interior',{cast:false,map:ctx.skins?.(kind),lent:true})
 parts.emit(glow,'Tunnel lighting','lamp',{cast:false})
 parts.emit(steel,'Tunnel rails and doors','metal',{cast:false,plateDepth:.035})
 parts.emit(print,'Tunnel signs and graphics','graphic',{cast:false,map:ctx.signs?.map,lent:true})
 return parts.list
}
