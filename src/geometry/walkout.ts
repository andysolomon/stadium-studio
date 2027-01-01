/**
 * The way the teams come out: a guarded door in the concourse wall, steps down to the level of the field, a passage under
 * the seats, and the opening through the front rows. A venue whose concourse is above its lowest tier has no door there,
 * so the passage starts at the rooms behind the tier instead. Widths, heights and steps are working figures.
 */
import {playersWay,type Layout,type Deck} from '../engine/layout'
import type {Walkway} from '../engine/circulation'
import {walkFace} from '../engine/walk-section'
import {atDistance,flat,level,sample,shifted,type Plan} from '../engine/plan'
import {isFieldSport} from '../model/project'
import type {Look} from '../interiors/look'
import {lookOf} from './naming'
import {Cladding,skinSize,type Skin} from './skins'
import {Lights,Surface,Sweep,V,add,blend,diff,length,mix,mul,radial,shade,type Tone} from './surface'
import {Passage,headroom,plaque,strut} from './tunnels'
import {Parts,tierLift,type Context,type Detail} from './types'
import type {Signs} from './signage'

const unit=(a:V)=>mul(a,1/(length(a)||1)),both=[-1,1] as const
const ink='#15181b',steelTone='#c2c8cc',warm='#fff1d6'
/** How far the opening in the concourse wall reaches past the passage, on each side, in metres. */
export const wayMargin=.35
/** The steps down: the most each may rise, how deep a tread is, how many come between landings, and how long a landing is. */
const steps={rise:.17,going:.3,flight:12,landing:1.5,start:2.4}
export const manners=['Lit','Panelled','Heritage','Painted'] as const
export type Manner=typeof manners[number]
/** How the passage is finished, to go with the tunnels the crowd uses. */
export function mannerOf(k:Look):Manner{
 if(k.tunnels==='Precast')return k.lounge==='Classic'?'Panelled':k.lounge==='Loft'?'Lit':'Painted'
 if(k.tunnels==='Hoops'||k.tunnels==='Canted')return 'Lit'
 if(k.tunnels==='Timber')return 'Panelled'
 return k.tunnels==='Arched'||k.tunnels==='Tiled'?'Heritage':'Painted'
}
type Flight={from:number;n:number;top:number}
export function flightFloor(flights:Flight[],rise:number,going:number,far:number){
 let y=0
 for(const f of flights)y-=rise*Math.max(0,Math.min(f.n,(far-f.from)/going))
 return y
}
export type Walkout={passage:Passage;flights:Flight[];rise:number;going:number;drop:number;closed:boolean;from:number;to:number;stop:number;
 /** Where the passage meets the bottom of its steps. */
 foot:number}
/** The line the teams walk, from the door to the last row over their heads. */
export function walkoutOf(plan:Plan,d:Deck,w:Walkway|undefined):Walkout|undefined{
 if(!d.players||!w?.players)return
 const row=d.rows[d.players.stop],h=row.holes.find(h=>h.kind==='players')!,closed=w.open||!w.hosts||!w.accessible,top=closed?0:w.floor
 const at=(t:number,e:Parameters<typeof shifted>[0],out=0)=>radial({...sample(plan,d.part,t,e),y:top},0,out)
 const [a,b]=w.players,from=atDistance(row.path,h.start),to=atDistance(row.path,h.end),edge=shifted(row.back,.04)
 const doorA=closed?at(a,shifted(d.back,d.config.rear)):walkFace(plan,d.part,w,'inner',a),doorB=closed?at(b,shifted(d.back,d.config.rear)):walkFace(plan,d.part,w,'inner',b),mouthA=at(from,edge),mouthB=at(to,edge)
 const A=mix(doorA,doorB,.5),M=mix(mouthA,mouthB,.5),L=length(diff(M,A))
 // Full landings if there is room for them, and then without.
 const count=Math.ceil(top/steps.rise-1e-6),rise=count?top/count:0
 let flights:Flight[]=[],foot=0
 for(const landing of [steps.landing,0]){
  flights=[];foot=steps.start
  for(let i=0;i<count;){const n=count-i<=steps.flight+3||!landing?count-i:steps.flight;flights.push({from:foot,n,top:-i*rise});foot+=n*steps.going;i+=n;if(i<count)foot+=landing}
  if(foot<=L-1.2)break
 }
 if(!count)foot=0
 if(foot>L-1.2||L<3)return
 const floor=(far:number)=>flightFloor(flights,rise,steps.going,far)
 const under=headroom(d,0),most=closed?2.9:Math.min(3,Math.max(2.3,w.soffit.inner-.12)),cell=.3,n=Math.max(1,Math.ceil(L/cell))
 const line=Array.from({length:n+1},(_,i)=>{const far=L*i/n,depth=edge.d0+L-far;return Math.max(playersWay.height-.1,Math.min(most,...[-.4,0,.4].map(o=>under(Math.max(edge.d0+.02,depth+o))-top-floor(far))))})
 const height=(far:number)=>{const f=Math.max(0,Math.min(n-1e-6,far/L*n)),j=Math.floor(f);return line[j]+(line[j+1]-line[j])*(f-j)}
 const passage=new Passage(A,M,unit(diff(doorB,doorA)),unit(diff(mouthB,mouthA)),length(diff(doorB,doorA))/2,length(diff(mouthB,mouthA))/2,0,height,floor,flights.flatMap(f=>[f.from,f.from+f.n*steps.going]))
 return{passage,flights,rise,going:steps.going,drop:top,closed,from,to,stop:d.players.stop,foot}
}
/** Start on the flat landing beside the rail, looking toward the field. */
export function playersPoint(l:Layout){
 // In an arena they come in at the corners. The home side's way is the last of them going round.
 const c=l.decks.findLast(d=>d.players?.width&&!l.walks[d.key])
 if(c){const t=atDistance(c.rows[0].path,c.players!.at*c.rows[0].path.length);return{part:c.part,at:sample(l.plan,c.part,t,flat(14,0)),look:sample(l.plan,c.part,t,flat(2,0))}}
 const d=l.decks.find(d=>l.walks[d.key]?.players),p=d&&walkoutOf(l.plan,d,l.walks[d.key])?.passage
 if(!p||!d)return
 return {part:d.part,at:p.at(1.55,.72,0),look:p.at(Math.min(9,p.length),.72,0)}
}
type Pen={s:Sweep;skins:Cladding;glow:Surface;steel:Surface;print:Surface;lights:Lights;atlas?:Signs;q:Detail}
type Finish={wall:Skin;tone:Tone;dado?:Tone;lid:Tone;floor:Skin;floorTone:Tone}
function finish(m:Manner,k:Look):Finish{
 switch(m){
  case'Lit':return{wall:'paint',tone:blend(k.accent,'#23282e',.72),lid:'#15181b',floor:'polished',floorTone:'#3d4349'}
  case'Panelled':return{wall:'timber',tone:k.walls==='Timber'?k.wall:'#a67a50',lid:'#2b2724',floor:'slab',floorTone:'#45484b'}
  case'Heritage':return k.walls==='Brick'?{wall:'brick',tone:k.wall,lid:'#efe9dc',floor:'paving',floorTone:'#857d72'}:{wall:'tile',tone:'#f1efe6',dado:shade(k.accent,.8),lid:'#f1ede2',floor:'terrazzo',floorTone:'#a9a398'}
 }
 return{wall:'block',tone:'#eceae4',dado:k.accent,lid:'#d9d8d2',floor:'slab',floorTone:'#6f7275'}
}
/** Square to a line across the passage, on the side `way` points to. On a measured outline the passage itself leans a little from it. */
const square=(across:V,way:V)=>{const n=unit(V(-across.z,0,across.x));return n.x*way.x+n.z*way.z<0?mul(n,-1):n}
/** A sign that hangs across the passage, read by whoever walks toward the field. */
function overhead(pen:Pen,p:Passage,d:number,id:string,tall:number){
 const a=pen.atlas?.aspect[id]??5,wide=Math.min(2*p.half(d)-.5,tall*a),h=wide/a,y=p.height(d)-h/2-.16,look=square(p.across(d),p.forward)
 pen.s.prism(p.at(d,0,y),mul(p.across(d),wide+.16),V(0,h+.14,0),mul(look,.1),ink)
 for(const side of both){plaque(pen,id,diff(p.at(d,0,y),mul(look,side*.056)),mul(look,side),h,wide);pen.steel.beam(p.at(d,side*wide*.4,y+h/2+.06),p.at(d,side*wide*.4,p.height(d)),.03,.03,ink)}
}
/** A pair of doors in the side of the passage, with the name of who uses them over it. */
function sideDoor(pen:Pen,p:Passage,d:number,side:-1|1,id:string,tone:Tone){
 const look=square(p.forward,mul(p.across(d),side)),at=(o:number,y:number,off:number)=>add(p.at(d,side*(p.half(d)-off),y),mul(p.forward,o)),b=mul(p.forward,1)
 pen.s.prism(at(0,1.08,.03),mul(b,1.84),V(0,2.16,0),mul(look,.06),ink)
 for(const o of both){pen.s.prism(at(o*.43,1.04,.07),mul(b,.82),V(0,2.06,0),mul(look,.05),tone);pen.glow.prism(at(o*.43,1.5,.1),mul(b,.18),V(0,.62,0),mul(look,.012),'#ffe7bd');pen.steel.prism(at(o*.1,1.02,.13),mul(b,.03),V(0,.46,0),mul(look,.04),steelTone)}
 const tall=Math.min(.24,p.height(d)-2.24)
 if(tall>.1)plaque(pen,id,at(0,2.2+tall/2,.05),look,tall)
 pen.lights.add(at(0,2.2,1),3.2,.35,warm)
}
function draw(pen:Pen,x:Walkout,k:Look,m:Manner){
 const {s,skins,glow,steel,lights,q}=pen,p=x.passage,L=p.length,f=finish(m,k),ds=p.cuts,along=p.forward
 const stepped=(a:number,b:number)=>x.flights.some(v=>a>=v.from-1e-6&&b<=v.from+v.n*x.going+1e-6),mat=skins.get(f.floor),g=skinSize[f.floor],size=skinSize[f.wall],wall=skins.get(f.wall)
 for(let i=0;i<ds.length-1;i++){
  const a=ds[i],b=ds[i+1],wa=p.half(a),wb=p.half(b),ha=p.height(a),hb=p.height(b),low=stepped(a,b)?-.3:0
  for(const side of both){
   const at=(d:number,y:number)=>p.at(d,side*p.half(d),y)
   // Coursed by the level of the building, so brick and tile run straight past the steps.
   const v=(d:number,y:number)=>(p.floor(d)+y)/size
   if(Math.abs(p.floor(a)-p.floor(b))<1e-6)wall.quad(at(a,low),at(b,low),at(b,hb),at(a,ha),f.tone,a/size,v(a,low),b/size,v(a,Math.max(ha,hb)))
   else wall.quad(at(a,low),at(b,low),at(b,hb),at(a,ha),f.tone,a/size,low/size,b/size,Math.max(ha,hb)/size)
  }
  s.quad(p.at(a,wa,ha),p.at(b,wb,hb),p.at(b,-wb,hb),p.at(a,-wa,ha),f.lid)
  if(!low)mat.quad(p.at(a,wa,0),p.at(a,-wa,0),p.at(b,-wb,0),p.at(b,wb,0),f.floorTone,wa/g,a/g,-wa/g,b/g)
 }
 for(const v of x.flights)for(let i=0;i<v.n;i++){
  // Each tread is a block, and its front edge is marked.
  const d=v.from+x.going*(i+.5),y=v.top-(i+1)*x.rise,w=p.half(d)
  s.prism(p.level(d,0,y-.12),mul(p.across(d),2*w),V(0,.24,0),mul(along,x.going+.01),shade(f.floorTone,i%2?1.12:1.02))
  if(q)s.prism(p.level(d+x.going/2-.03,0,y+.004),mul(p.across(d),2*w-.1),V(0,.01,0),mul(along,.05),'#e9c34a')
 }
 /** A line along both walls or the ceiling that follows the steps. */
 const line=(on:Surface,xs:(d:number)=>number,y:(d:number)=>number,wide:number,tall:number,tone:Tone,from=0,to=L)=>{const c=[from,...ds.filter(d=>d>from+.05&&d<to-.05),to];for(let i=0;i<c.length-1;i++)on.beam(p.at(c[i],xs(c[i]),y(c[i])),p.at(c[i+1],xs(c[i+1]),y(c[i+1])),wide,tall,tone)}
 const spaced=(gap:number,from=0,to=L)=>{const c=Math.max(1,Math.round((to-from)/gap));return Array.from({length:c},(_,i)=>from+(to-from)*(i+.5)/c)}
 lights.add(p.at(L-.3,0,1.9),Math.min(9,L+2),.6,'#e9f2ff')
 if(f.dado)for(const side of both){for(let i=0;i<ds.length-1;i++){const at=(d:number,y:number)=>p.at(d,side*(p.half(d)-.014),y),low=stepped(ds[i],ds[i+1])?-.3:0;s.quad(at(ds[i],low),at(ds[i+1],low),at(ds[i+1],1.19),at(ds[i],1.19),f.dado)}line(s,d=>side*(p.half(d)-.02),()=>1.21,.04,.05,k.second)}
 // Matting for studs, from the foot of the steps to the field.
 const matW=(d:number)=>p.half(d)*.62
 for(let i=0;i<ds.length-1;i++){const a=ds[i],b=ds[i+1];if(a<x.foot-1e-6)continue;s.quad(p.at(a,-matW(a),.01),p.at(a,matW(a),.01),p.at(b,matW(b),.01),p.at(b,-matW(b),.01),m==='Lit'?'#22262a':'#2d3235')}
 for(const side of both)line(m==='Lit'?glow:s,d=>side*(matW(d)+.05),()=>.012,.07,.012,m==='Lit'?blend(k.accent,'#ffffff',.25):k.accent,x.foot)
 if(!q)return
 const flat=Math.max(x.foot,x.drop?0:1.5),run=L-flat,tall=(d:number)=>p.height(d)
 const ring=(d:number,on:Surface,wide:number,deep:number,tone:Tone)=>{const w=p.half(d),h=tall(d),c=p.at(d,0,h/2),pts=[p.at(d,-w,0),p.at(d,-w,h),p.at(d,w,h),p.at(d,w,0)];for(let i=0;i<3;i++)strut(on,pts[i],pts[i+1],along,c,wide,deep,tone)}
 // Frames of light stand closer together toward the field. Doors and pictures keep to the wall between them.
 const n=Math.max(3,Math.round(L/2.3)),rings=m==='Lit'?Array.from({length:n},(_,i)=>L*(1-((n-i-.5)/n)**1.15)).filter(d=>!stepped(d,d)):[]
 const between=rings.slice(1).map((d,i)=>({d:(d+rings[i])/2,gap:d-rings[i]})).filter(v=>v.d>flat+.4),near=(d:number)=>between.reduce((b,v)=>v.gap>2.1&&Math.abs(v.d-d)<Math.abs(b-d)?v.d:b,between.length?Infinity:d)
 const doors=run>9?[{d:near(flat+2.2),side:1 as const,id:'team:away'},...run>15?[{d:near(flat+5.8),side:-1 as const,id:'team:officials'}]:[]].filter(v=>v.d<L-1.5):[]
 const busy=(d:number,side:number,half:number)=>doors.some(v=>v.side===side&&Math.abs(v.d-d)<half+1)
 const picture=(d:number,side:number,id:string,high:number,y:number,frame:Tone,wide?:number,from=0,span=1)=>{
  if(busy(d,side,(wide??high)/2))return
  const look=square(along,mul(p.across(d),side)),at=p.at(d,side*(p.half(d)-.045),y),w=wide??high*(pen.atlas?.aspect[id]??1)
  s.prism(add(at,mul(look,.02)),mul(along,w+.1),V(0,high+.1,0),mul(look,.03),frame);plaque(pen,id,diff(at,mul(look,.002)),look,high,w,from,span)
 }
 switch(m){
  case'Lit':{
   // Frames of light that close up toward the field.
   const glowing=blend(k.accent,'#ffffff',.3)
   // Down the steps the light runs in a thread along each wall, with a wash from overhead.
   if(x.foot)for(const side of both){line(glow,d=>side*(p.half(d)-.03),()=>.34,.04,.05,glowing,0,x.foot);line(glow,d=>side*(p.half(d)-.06),d=>tall(d)-.05,.06,.05,'#ffffff',0,x.foot)}
   for(const d of spaced(2.2,0,Math.max(1,x.foot)))lights.add(p.at(d,0,tall(d)-.4),5.2,1,'#e9efff')
   for(const [i,d] of rings.entries()){const tone=i%2?glowing:'#ffffff';ring(d,steel,.26,.05,'#0b0c0e');ring(d,glow,.1,.075,tone);lights.add(p.at(d,0,tall(d)*.6),4,.6,tone)}
   for(const [i,v] of between.entries())if(v.gap>1.9&&i%2)for(const side of both)if(tall(v.d)>2.3)picture(v.d,side,'mural:1',.62,1.62,'#0b0c0e',1.54,0,.62)
   break
  }
  case'Panelled':{
   for(const d of spaced(2.6)){lights.add(p.at(d,0,tall(d)-.3),4.8,.62,'#ffe6bf');strut(glow,p.at(d,-.9,tall(d)-.01),p.at(d,.9,tall(d)-.01),along,p.at(d,0,1),.14,.04,warm,0)}
   for(const side of both){line(s,d=>side*(p.half(d)-.04),()=>.1,.08,.2,'#26201c');line(glow,d=>side*(p.half(d)-.05),d=>tall(d)-.12,.05,.04,'#ffe2b0')}
   // Shirts from the venue's past, framed, with a light over each.
   for(const [i,d] of spaced(2.7,flat,L-1.2).entries())for(const side of both){
    if(busy(d,side,.5))continue
    const high=1,y=1.55,look=square(along,mul(p.across(d),side)),at=(o:number,yy:number,off:number)=>add(p.at(d,side*(p.half(d)-off),yy),mul(along,o))
    s.prism(at(0,y,.04),mul(along,.92),V(0,high+.1,0),mul(look,.06),'#2b1f17');s.prism(at(0,y,.075),mul(along,.8),V(0,high,0),mul(look,.012),'#f1ece0')
    const tone=(i+(side>0?1:0))%3===0?k.second:(i+(side>0?1:0))%3===1?k.accent:shade(k.accent,.7)
    s.prism(at(0,y-.08,.09),mul(along,.42),V(0,.62,0),mul(look,.02),tone);s.prism(at(0,y+.17,.09),mul(along,.74),V(0,.16,0),mul(look,.02),tone)
    plaque(pen,'digit:'+(i*2+(side>0?3:7))%10,at(0,y-.06,.104),look,.26);steel.prism(at(0,y+high/2+.14,.14),mul(along,.4),V(0,.05,0),mul(look,.1),'#b08d57');lights.add(at(0,y+.6,.5),2.2,.4,'#ffe2b0')
   }
   break
  }
  case'Heritage':{
   for(const d of spaced(3)){lights.add(p.at(d,0,tall(d)-.3),4.8,.6,'#ffe9c9');const c=p.at(d,0,tall(d)-.02);steel.rod(c,diff(c,V(0,.1,0)),.2,ink,10);glow.rod(diff(c,V(0,.1,0)),diff(c,V(0,.2,0)),.17,'#fff0d2',10)}
   for(const d of spaced(3.2))ring(d,s,.3,.07,k.walls==='Brick'?shade(k.wall,.78):'#ded8c9')
   // The years the place has seen, on boards along both walls.
   for(const [i,d] of spaced(3.2,flat,L-1).entries())picture(d,i%2?1:-1,'art:'+i%4,Math.min(1,tall(d)-1.35),1.75,'#3a2d22')
   break
  }
  case'Painted':{
   for(const d of spaced(2.5)){lights.add(p.at(d,0,tall(d)-.3),4.8,.62,'#fff6e6');for(const side of both)strut(glow,p.at(d-.55,side*.5,tall(d)-.02),p.at(d+.55,side*.5,tall(d+.55>L?L:d+.55)-.02),p.across(d),p.at(d,0,1),.1,.05,'#fff8ea',0)}
   // Chevrons that point the way out, and pipes left in view overhead.
   for(const d of spaced(1.6,flat+.3,L-.6))for(const side of both){if(busy(d,side,.35))continue;const at=(o:number,y:number)=>add(p.at(d,side*(p.half(d)-.03),y),mul(along,o));s.beam(at(-.22,.24),at(.22,.6),.03,.2,k.second);s.beam(at(.22,.6),at(-.22,.96),.03,.2,k.second)}
   for(const [o,r,tone] of [[-.82,.06,'#a8382c'],[-.68,.04,'#c9ced1'],[.78,.09,'#b9bec1']] as const)line(steel,d=>o*p.half(d),d=>tall(d)-.04-r,r*2,r*2,tone)
   for(const [i,d] of spaced(4.4,flat,L-1.4).entries())picture(d,i%2?1:-1,'mural:'+i%2,.72,1.8,ink,1.79,0,.62)
   break
  }
 }
 // Handrails down the steps, and one in the middle between them.
 for(const v of x.flights){const a=v.from-.3,b=v.from+v.n*x.going+.3;for(const side of [-1,0,1]){const o=(d:number)=>side*(p.half(d)-.1);line(steel,o,()=>.95,.05,.05,m==='Heritage'||m==='Panelled'?'#b08d57':steelTone,Math.max(.1,a),b);if(!side)for(let i=0;i<=v.n;i+=4){const d=v.from+x.going*i;steel.beam(p.at(d,0,0),p.at(d,0,.95),.045,.045,steelTone)}}}
 overhead(pen,p,Math.min(L*.4,x.foot+1.2),'title',.5)
 for(const v of doors)sideDoor(pen,p,v.d,v.side,v.id,'#39424a')
}
/** The guarded door in the concourse wall, with the rooms' own wall made good round it. */
function door(pen:Pen,p:Passage,k:Look,top:number){
 const {s,skins,steel,glow,lights}=pen,w=p.half(0),reach=w+wayMargin+.04,h=Math.min(2.5,p.height(0)-.06,top-.06),across=p.across(0),look=square(across,p.forward),out=mul(look,-1),face=(x:number,y:number,o=0)=>add(p.at(0,x,y),mul(out,o))
 const kind:Skin=k.walls==='Open'?'paint':k.walls==='Brick'?'brick':k.walls==='Tile'?'tile':k.walls==='Timber'?'timber':k.walls==='Metal'?'metal':k.walls==='Concrete'?'concrete':'block',size=skinSize[kind],sheet=skins.get(kind)
 const fill=(a:number,b:number,y0:number,y1:number)=>{if(b-a>.01&&y1-y0>.01)sheet.quad(face(a,y0),face(b,y0),face(b,y1),face(a,y1),k.wall,a/size,y0/size,b/size,y1/size)}
 fill(-reach,-w,0,top);fill(w,reach,0,top);fill(-w,w,h,top)
 // A deep frame in the venue's colour marks it out from the ways to the seats.
 for(const side of both){s.prism(face(side*(w+.1),h/2,.12),mul(across,.2),V(0,h,0),mul(out,.26),k.accent);s.prism(face(side*(w-.07),h/2,.02),mul(across,.06),V(0,h,0),mul(out,.1),ink)}
 const tall=Math.min(.46,top-h-.12),sign=pen.atlas?.aspect['team:way']??6.4
 s.prism(face(0,h+.1,.12),mul(across,2*w+.4),V(0,.2,0),mul(out,.26),k.accent)
 if(tall>.24){const high=Math.min(tall,(2*w)/sign);s.prism(face(0,h+.24+high/2,.1),mul(across,high*sign+.12),V(0,high+.08,0),mul(out,.16),ink);plaque(pen,'team:way',face(0,h+.24+high/2,.19),look,high)}
 else plaque(pen,'team:way',face(0,h+.1,.26),look,.17)
 glow.prism(face(0,h-.02,.1),mul(across,2*w-.2),V(0,.025,0),mul(out,.05),warm);lights.add(face(0,h-.2,1),4.4,.6,warm)
 // Doors stand folded back inside, and a rope across the way keeps the public out.
 for(const side of both){const at=p.at(.75,side*(w-.06),1.08);s.prism(at,mul(p.forward,1.2),V(0,2.1,0),mul(across,.05),'#39424a');glow.prism(diff(at,mul(across,side*.03)),mul(p.forward,.2),V(0,.7,0),mul(across,.01),'#ffe7bd')}
 if(!pen.q)return
 const posts=[-w+.1,-.62,.62,w-.1].map(x=>face(x,0,.75))
 for(const c of posts){steel.rod(c,add(c,V(0,.96,0)),.026,'#b08d57',6);steel.rod(c,add(c,V(0,.03,0)),.15,'#b08d57',8)}
 for(const [a,b] of [[0,1],[2,3]])for(let i=0;i<6;i++){const sag=(t:number)=>add(mix(posts[a],posts[b],t),V(0,.88-.5*t*(1-t),0));s.beam(sag(i/6),sag((i+1)/6),.045,.045,k.accent)}
}
/** Where no concourse meets it, the passage ends at the doors of the dressing room. */
function shut(pen:Pen,p:Passage,k:Look){
 const {s,steel,glow,lights}=pen,w=p.half(0),h=p.height(0),across=p.across(0),a=square(across,p.forward),face=(x:number,y:number,o=0)=>add(p.at(0,x,y),mul(a,o))
 s.quad(face(-w,0),face(w,0),face(w,h),face(-w,h),k.accent)
 for(const side of both){s.prism(face(side*.5,1.05,.05),mul(across,.97),V(0,2.1,0),mul(a,.06),'#2b3136');glow.prism(face(side*.5,1.5,.085),mul(across,.22),V(0,.7,0),mul(a,.01),'#ffe7bd');steel.prism(face(side*.09,1.02,.12),mul(across,.03),V(0,.5,0),mul(a,.04),steelTone)}
 plaque(pen,'team:home',face(0,2.15+Math.min(.3,h-2.2)/2,.04),mul(a,-1),Math.min(.3,h-2.25))
 lights.add(face(0,2.1,1),4.4,.7,warm)
}
/**
 * The end that lies open between the front rows, and what reaches from it toward the field: a concertina of hoops and
 * cloth at a football ground, a padded chute at an American one, and a short pad in an arena, where the boards are close.
 */
function open(pen:Pen,on:Surface,plan:Plan,d:Deck,x:Walkout,k:Look,m:Manner,kind:string){
 const row=d.rows[x.stop],near=level(d.front,0),far=level(shifted(row.back,.04),0),end=(t:number,e:typeof near)=>radial(sample(plan,d.part,t,e),0)
 const a0=end(x.from,near),b0=end(x.to,near),a1=end(x.from,far),b1=end(x.to,far),c0=mix(a0,b0,.5),c1=mix(a1,b1,.5),deep=length(diff(c1,c0)),out=unit(diff(c0,c1)),across=unit(diff(b0,a0)),w=Math.min(length(diff(b0,a0)),length(diff(b1,a1)))/2
 /** `o` runs out toward the field from the last row over the passage, `u` to one side of the middle. */
 const at=(o:number,u:number,y:number)=>add(add(c1,mul(out,o)),add(mul(across,u),V(0,y,0)))
 const field=isFieldSport(kind as Parameters<typeof isFieldSport>[0]),reach=deep+(field?Math.min(2.6,d.front.d0+.8):Math.min(.6,d.front.d0)),lintel=Math.max(playersWay.height,row.front.y0-d.config.thickness+.06)
 const floor=finish(m,k).floorTone
 on.quad(at(-.1,-w,.012),at(-.1,w,.012),at(deep,w,.012),at(deep,-w,.012),shade(floor,.62));on.quad(at(deep,-w,.012),at(deep,w,.012),at(reach+.9,w,-.04),at(reach+.9,-w,-.04),shade(floor,.62))
 for(const side of both)on.beam(at(0,side*(w-.12),.016),at(deep,side*(w-.12),.016),.08,.01,k.accent)
 // The walls through the rows take the venue's colour, as high as the rows beside them.
 for(const side of both){const y=d.front.y0,v=side*(w-.025);on.quad(at(0,v,0),at(deep,v,0),at(deep,v,y),at(0,v,lintel),k.accent);if(pen.q)for(let i=0;i<3;i++){const o=deep*(.25+.25*i);on.beam(at(o-.2,v-side*.012,.1),at(o+.2,v-side*.012,y*.86),.02,.2,k.second)}}
 const brow=row.back.y0+.16-lintel
 if(brow>.2){const face=square(across,out),c=at(.05,0,lintel+brow/2);on.prism(c,mul(across,2*w),V(0,brow,0),mul(face,.06),ink);plaque(pen,'title',add(c,mul(face,.036)),mul(face,-1),Math.min(brow*.8,(2*w-.3)/(pen.atlas?.aspect.title??8)))}
 if(kind==='American football'){
  // Pads on both sides out to the edge of the field, in the two colours by turns.
  const n=Math.max(1,Math.round((reach-deep)/1.1))
  for(const side of both)for(let i=0;i<n;i++)on.prism(at(deep+(reach-deep)*(i+.5)/n,side*(w+.12),.62),mul(out,(reach-deep)/n-.03),V(0,1.3,0),mul(across,.24),i%2?k.second:k.accent)
  for(const side of both)pen.steel.beam(at(deep,side*(w+.12),1.4),at(reach,side*(w+.12),1.4),.05,.05,steelTone)
 }else if(field){
  // Hoops on wheels with cloth between them, run out over the heads of the teams.
  const start=.3,n=Math.max(3,Math.round((reach-start)/.62)),half=w-.1,h=Math.min(2.5,lintel-.04),arch=(o:number,g=0):V[]=>{const r=.7,pts:[number,number][]=[[-half,.05],[-half,h-r]];for(let i=1;i<6;i++){const a=Math.PI/2*i/6;pts.push([-half+r-r*Math.cos(a),h-r+r*Math.sin(a)])}pts.push([-half+r,h],[half-r,h]);for(let i=5;i;i--){const a=Math.PI/2*i/6;pts.push([half-r+r*Math.cos(a),h-r+r*Math.sin(a)])}pts.push([half,h-r],[half,.05]);return pts.map(([u,y])=>at(o,u*(1-g),y*(1-g)))}
  for(let i=0;i<n;i++){
   const o0=start+(reach-start)*i/n,o1=start+(reach-start)*(i+1)/n,A=arch(o0),B=arch((o0+o1)/2,.035),C=arch(o1),tone=i%2?k.second:k.accent
   // Each length is drawn in at its middle, as cloth hangs between hoops.
   for(let j=0;j<A.length-1;j++){on.quad(A[j],A[j+1],B[j+1],B[j],tone);on.quad(B[j],B[j+1],C[j+1],C[j],shade(tone,.88))}
   if(pen.q)for(let j=0;j<C.length-1;j++)pen.steel.beam(C[j],C[j+1],.045,.045,steelTone)
   if(pen.q)for(const u of both)pen.steel.rod(at(o1,u*half-.03,.06),at(o1,u*half+.03,.06),.055,ink,8)
  }
 }else for(const side of both)on.prism(at((deep+reach)/2,side*(w+.1),.5),mul(out,Math.max(.1,reach-deep)),V(0,1,0),mul(across,.2),k.accent)
}
export function walkout(ctx:Context,d:Deck){
 const {p,l,q}=ctx,w=l.walks[d.key],k=lookOf(p,l),x=walkoutOf(l.plan,d,w)
 if(!x||!w)return[]
 const make=()=>{const s=new Sweep(l.plan,d.part);s.grain=q?1.1:Infinity;return s}
 const s=make(),skins=new Cladding(make),print=make(),glow=new Surface(),steel=new Surface(),outer=new Surface(),bare=new Surface(),lights=new Lights('#6a6a6c'),m=mannerOf(k)
 const pen:Pen={s,skins,glow,steel,print,lights,atlas:ctx.signs,q},t=x.passage
 draw(pen,x,k,m)
 if(x.closed)shut(pen,t,k);else door(pen,t,k,w.soffit.inner)
 open({...pen,print:bare},outer,l.plan,d,x,k,m,p.sport.kind)
 // From outside, a concrete box round the passage and its steps.
 const c=shade(p.structure.concrete,.72),ds=t.cuts
 for(let j=0;j<ds.length-1;j++){
  const a=ds[j],b=ds[j+1],r=(v:number)=>t.half(v)+.16,h=(v:number)=>t.height(v)+.14,low=-.4
  for(const side of both)outer.quad(t.at(a,side*r(a),low),t.at(b,side*r(b),low),t.at(b,side*r(b),h(b)),t.at(a,side*r(a),h(a)),c)
  outer.quad(t.at(a,-r(a),h(a)),t.at(b,-r(b),h(b)),t.at(b,r(b),h(b)),t.at(a,r(a),h(a)),c);outer.quad(t.at(a,-r(a),low),t.at(b,-r(b),low),t.at(b,r(b),low),t.at(a,r(a),low),shade(p.structure.concrete,.5))
 }
 for(const sheet of [s,print,...skins.all.map(x=>x[1])])sheet.bake(lights)
 const parts=new Parts({part:d.part,layer:'stands',target:d.key,level:d.level,lift:tierLift(d.level)},true)
 parts.emit(outer,'Players’ tunnel structure','stone',{cast:false,plateDepth:.14})
 parts.emit(s,'Players’ tunnel lining','interior',{cast:false})
 for(const [kind,sheet] of skins.all)parts.emit(sheet,'Players’ tunnel '+kind,'interior',{cast:false,map:ctx.skins?.(kind),lent:true})
 parts.emit(glow,'Players’ tunnel lighting','lamp',{cast:false})
 parts.emit(steel,'Players’ tunnel rails and doors','metal',{cast:false,plateDepth:.035})
 for(const sheet of [print,bare])parts.emit(sheet,'Players’ tunnel signs','graphic',{cast:false,map:ctx.signs?.map,lent:true})
 return parts.list
}
