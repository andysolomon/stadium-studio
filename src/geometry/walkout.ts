/**
 * The way the teams come out. Where there is a storey under the concourse the teams have a level of their own there, and
 * the passage runs flat from its corridor, under the seats, to the opening through the front rows. At a ground too low for
 * that it starts at a guarded door in the concourse wall and goes down by steps. Widths, heights and steps are working figures.
 */
import {playersWay,type Layout,type Deck} from '../engine/layout'
import {walkFace} from '../engine/walk-section'
import {atDistance,flat,sample,shifted} from '../engine/plan'
import {isFieldSport} from '../model/project'
import type {Project} from '../model/project'
import type {Look} from '../interiors/look'
import {both,mouth,square,type Pen} from './mouths'
import {lookOf} from './naming'
import {tunnelView} from './players'
import {Cladding,skinSize,type Skin} from './skins'
import {Lights,Surface,Sweep,V,add,blend,diff,length,mix,mul,radial,shade,type Tone} from './surface'
import {Passage,headroom,plaque,strut} from './tunnels'
import {Parts,tierLift,type Context} from './types'
import {teamPoint,teamsOf,type TeamLevel} from './team-level'
import {teamLevel} from './team-draw'

const unit=(a:V)=>mul(a,1/(length(a)||1))
const ink='#15181b',steelTone='#c2c8cc',warm='#fff1d6'
/** How far the opening in the concourse wall reaches past the passage, on each side, in metres. */
export const wayMargin=.35
/** The steps down: the most each may rise, how deep a tread is, how many come between landings, and how long a landing is. */
const steps={rise:.17,going:.3,flight:12,landing:1.5,start:2.4}
type Flight={from:number;n:number;top:number}
export function flightFloor(flights:Flight[],rise:number,going:number,far:number){
 let y=0
 for(const f of flights)y-=rise*Math.max(0,Math.min(f.n,(far-f.from)/going))
 return y
}
export type Walkout={passage:Passage;flights:Flight[];rise:number;going:number;drop:number;closed:boolean;
 /** The rooms it comes from, where the teams have their own level. */
 teams?:TeamLevel;from:number;to:number;stop:number;
 /** Where the passage meets the bottom of its steps. */
 foot:number;
 /** The stretch of one wall that is glass, with a club behind it: the side it is on, and how far along it starts and ends. */
 club?:{side:1|-1;from:number;to:number}}
/** The line the teams walk, from the corridor of their rooms or the door of a concourse to the last row over their heads. `away` asks for the visitors' own, where they have one. */
export function walkoutOf(p:Project,l:Layout,d:Deck,away=false):Walkout|undefined{
 const w=l.walks[d.key],plan=l.plan,span=away?w?.away:w?.players,section=away?d.players?.away?.section:d.players?.section
 if(!d.players||!w||!span||section===undefined)return
 const row=d.rows[d.players.stop],h=row.holes.find(h=>h.kind==='players'&&h.section===section)!,from=atDistance(row.path,h.start),to=atDistance(row.path,h.end),edge=shifted(row.back,.04)
 if(w.below){
  const teams=teamsOf(p,l)
  if(!teams)return
  const c=teams.corridor.v0,half=playersWay.width/2,mouth=teams.mouths[away?1:0],a=teamPoint(teams,mouth.u-half,c),b=teamPoint(teams,mouth.u+half,c),at=(t:number)=>radial({...sample(plan,d.part,t,edge),y:0},0)
  const mouthA=at(from),mouthB=at(to),M=mix(mouthA,mouthB,.5),under=headroom(d,0),most=Math.min(3,teams.height)
  const height=(far:number)=>Math.max(playersWay.height-.1,Math.min(most,...[-.4,0,.4].map(o=>under(Math.max(edge.d0+.02,edge.d0+c-mouth.v-far+o)))))
  const long=length(diff(M,mix(a,b,.5))),room=away?undefined:teams.rooms.find(r=>r.kind==='club'),pane=room?Math.min(room.v1-room.v0-.35,long-1.4):0
  const club=room&&pane>2?{side:room.u0>0?1 as const:-1 as const,from:.45,to:pane}:undefined
  return{passage:new Passage(mix(a,b,.5),M,teams.across,unit(diff(mouthB,mouthA)),half,length(diff(mouthB,mouthA))/2,0,height,undefined,club?[club.from,club.to]:[]),club,flights:[],rise:0,going:steps.going,drop:0,closed:true,from,to,stop:d.players.stop,foot:0,teams}
 }
 const closed=w.open||!w.hosts||!w.accessible,top=closed?0:w.floor
 const at=(t:number,e:Parameters<typeof shifted>[0],out=0)=>radial({...sample(plan,d.part,t,e),y:top},0,out),[a,b]=span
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
/** Every way out the teams of a tier have: one for both, or one each. */
export const waysOut=(p:Project,l:Layout,d:Deck):Walkout[]=>[false,true].flatMap(away=>{const x=walkoutOf(p,l,d,away);return x?[x]:[]})
/** Where a visit to the teams' way starts: in the corridor of their rooms, or on the flat landing beside the rail, looking toward the field. */
export function playersPoint(p:Project,l:Layout){
 // In an arena they come in at the corners. The home side's way is the last of them going round.
 const c=l.decks.findLast(d=>d.players?.width&&!l.walks[d.key])
 if(c){const t=atDistance(c.rows[0].path,c.players!.at*c.rows[0].path.length);return{part:c.part,at:sample(l.plan,c.part,t,flat(14,0)),look:sample(l.plan,c.part,t,flat(2,0))}}
 const d=l.decks.find(d=>l.walks[d.key]?.players),x=d&&walkoutOf(p,l,d),t=x?.passage
 if(!x||!t||!d)return
 if(x.teams)return{part:d.part,at:t.at(-1.2,0,0),look:t.at(Math.min(9,t.length),0,0)}
 return {part:d.part,at:t.at(1.55,.72,0),look:t.at(Math.min(9,t.length),.72,0)}
}
type Manner=Look['passage']
type Finish={wall:Skin;tone:Tone;dado?:Tone;lid:Tone;floor:Skin;floorTone:Tone}
function finish(m:Manner,k:Look):Finish{
 switch(m){
  case'Concrete':return{wall:'concrete',tone:'#a9a69e',lid:'#8d8b85',floor:'slab',floorTone:'#77787a'}
  case'Mosaic':return{wall:'tile',tone:'#ece7da',lid:'#e7e1d3',floor:'terrazzo',floorTone:'#b9b2a5'}
  case'Screens':return{wall:'paint',tone:'#1c2024',lid:'#121417',floor:'polished',floorTone:'#33383d'}
  case'Club':return{wall:'timber',tone:'#5b4636',lid:'#211d1a',floor:'polished',floorTone:'#4b4844'}
  case'Lit':return{wall:'paint',tone:blend(k.accent,'#23282e',.72),lid:'#15181b',floor:'polished',floorTone:'#3d4349'}
  case'Panelled':return{wall:'timber',tone:k.walls==='Timber'?k.wall:'#a67a50',lid:'#2b2724',floor:'slab',floorTone:'#45484b'}
  case'Heritage':return k.walls==='Brick'?{wall:'brick',tone:k.wall,lid:'#efe9dc',floor:'paving',floorTone:'#857d72'}:{wall:'tile',tone:'#f1efe6',dado:shade(k.accent,.8),lid:'#f1ede2',floor:'terrazzo',floorTone:'#a9a398'}
 }
 return{wall:'block',tone:'#eceae4',dado:k.accent,lid:'#d9d8d2',floor:'slab',floorTone:'#6f7275'}
}
/** A sign that hangs across the passage, read by whoever walks toward the field. */
function overhead(pen:Pen,p:Passage,d:number,id:string,tall:number){
 const a=pen.atlas?.aspect[id]??5,wide=Math.min(2*p.half(d)-.5,tall*a),h=wide/a,y=p.height(d)-h/2-.16,look=square(p.across(d),p.forward)
 pen.s.prism(p.at(d,0,y),mul(p.across(d),wide+.16),V(0,h+.14,0),mul(look,.1),ink)
 for(const side of both){plaque(pen,id,diff(p.at(d,0,y),mul(look,side*.056)),mul(look,side),h,wide);pen.steel.beam(p.at(d,side*wide*.4,y+h/2+.06),p.at(d,side*wide*.4,p.height(d)),.03,.03,ink)}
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
   if(x.club?.side===side&&a>x.club.from-1e-6&&b<x.club.to+1e-6)for(const [y0,ya,yb] of [[0,tunnelView.sill,tunnelView.sill],[tunnelView.head,ha,hb]])wall.quad(at(a,y0),at(b,y0),at(b,yb),at(a,ya),f.tone,a/size,y0/size,b/size,Math.max(ya,yb)/size)
   else if(Math.abs(p.floor(a)-p.floor(b))<1e-6)wall.quad(at(a,low),at(b,low),at(b,hb),at(a,ha),f.tone,a/size,v(a,low),b/size,v(a,Math.max(ha,hb)))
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
 const flat=Math.max(x.foot,x.drop?0:1.5),tall=(d:number)=>p.height(d)
 const ring=(d:number,on:Surface,wide:number,deep:number,tone:Tone)=>{const w=p.half(d),h=tall(d),c=p.at(d,0,h/2),pts=[p.at(d,-w,0),p.at(d,-w,h),p.at(d,w,h),p.at(d,w,0)];for(let i=0;i<3;i++)strut(on,pts[i],pts[i+1],along,c,wide,deep,tone)}
 // Frames of light stand closer together toward the field. Pictures keep to the wall between them.
 const n=Math.max(3,Math.round(L/2.3)),rings=m==='Lit'?Array.from({length:n},(_,i)=>L*(1-((n-i-.5)/n)**1.15)).filter(d=>!stepped(d,d)):[]
 const between=rings.slice(1).map((d,i)=>({d:(d+rings[i])/2,gap:d-rings[i]})).filter(v=>v.d>flat+.4)
 const picture=(d:number,side:number,id:string,high:number,y:number,frame:Tone,wide?:number,from=0,span=1)=>{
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
  case'Concrete':{
   // The marks of the boards it was cast against, and one line of light down a side.
   for(const d of spaced(2.6))lights.add(p.at(d,.9,tall(d)-.3),5,.72,'#f3f4ef')
   line(glow,d=>p.half(d)-.09,d=>tall(d)-.05,.1,.06,'#fbfbf4');line(steel,d=>-p.half(d)+.14,d=>tall(d)-.1,.14,.1,'#85898a')
   for(const side of both){
    for(let y=.5;y<2.2;y+=.5)line(s,d=>side*(p.half(d)-.004),()=>y,.01,.014,shade(f.tone,.72))
    for(const d of spaced(1.25))for(const y of [.75,1.75]){const look=square(along,mul(p.across(d),side)),c=p.at(d,side*(p.half(d)-.006),y);s.rod(c,diff(c,mul(look,.008)),.03,shade(f.tone,.5),6)}
   }
   for(const [i,d] of spaced(5,flat,L-1).entries())picture(d,i%2?-1:1,'title',.34,1.5,shade(f.tone,.6))
   break
  }
  case'Mosaic':{
   // A ribbon of small tiles in the venue's colours that rises and falls along both walls.
   const tile=.19,n=Math.max(1,Math.floor((L-.4)/tile)),gold='#cfa64a'
   for(const d of spaced(2.8)){lights.add(p.at(d,0,tall(d)-.3),5,.72,'#fff3dd');strut(glow,p.at(d,-.55,tall(d)-.015),p.at(d,.55,tall(d)-.015),along,p.at(d,0,1),.16,.03,'#fff6e4',0)}
   for(let i=0;i<n;i++){
    const d=.2+tile*i
    if(stepped(d,d))continue
    const wave=Math.round(2.2*Math.sin(i*.22)+1.1*Math.sin(i*.51))
    for(const side of both)for(let j=-2;j<=2;j++){
     const tone=Math.abs(j)===2?gold:j?shade(k.accent,1+.16*((i+j+4)%3-1)):k.second,y=1.35+(wave+j)*tile,at=(o:number,h:number)=>p.at(d+o,side*(p.half(d+o)-.008),h)
     s.quad(at(.01,y),at(tile-.01,y),at(tile-.01,y+tile-.02),at(.01,y+tile-.02),tone)
    }
   }
   for(const side of both){line(s,d=>side*(p.half(d)-.02),()=>.09,.04,.18,shade(k.accent,.6));line(s,d=>side*(p.half(d)-.02),d=>tall(d)-.06,.04,.05,gold)}
   break
  }
  case'Screens':{
   // Pictures from end to end along both walls, in black frames, with a bar of light between each two.
   const gap=2.3
   for(const d of spaced(gap,flat+.2,L-.4)){lights.add(p.at(d,0,1.5),4.6,.85,'#dfe9ff')
    for(const side of both)if(!stepped(d,d)){const n=Math.round(d/gap)+(side>0?1:0),high=Math.min(1.2,tall(d)-1.05);picture(d,side,n%3===2?'mural:'+n%2:'screen:'+n%2,high,1.45,'#07080a',high*16/9,0,n%3===2?.44:1)}
   }
   for(const side of both){line(glow,d=>side*(p.half(d)-.05),()=>.08,.04,.05,blend(k.accent,'#ffffff',.25));line(glow,d=>side*p.half(d)*.45,d=>tall(d)-.02,.05,.03,'#e9f0ff')}
   if(x.foot)for(const d of spaced(2.2,0,x.foot))lights.add(p.at(d,0,tall(d)-.4),5,1,'#e9efff')
   break
  }
  case'Club':{
   for(const d of spaced(2.4)){lights.add(p.at(d,0,tall(d)-.3),4.6,.6,'#ffe9c8');const c=p.at(d,0,tall(d)-.01);glow.rod(c,diff(c,V(0,.03,0)),.12,'#fff0d2',10)}
   for(const side of both){line(steel,d=>side*(p.half(d)-.03),()=>.07,.05,.14,'#b08d57');line(glow,d=>side*(p.half(d)-.05),d=>tall(d)-.1,.04,.03,'#ffdca6')}
   if(x.club){
    // Slim posts in the glass, a brass rail before it, and a deep sill and beam through to the club.
    const {side,from,to}=x.club,n=Math.max(1,Math.round((to-from)/1.5)),mid=(from+to)/2,post=(d:number,o:number,y:number)=>p.at(d,side*(p.half(d)+o),y)
    for(let i=0;i<=n;i++)steel.beam(post(from+(to-from)*i/n,.02,tunnelView.sill),post(from+(to-from)*i/n,.02,tunnelView.head),.05,.05,ink)
    for(let i=0;i<n;i++){const a=from+(to-from)*i/n,b=from+(to-from)*(i+1)/n;pen.panes.quad(post(a,.02,tunnelView.sill),post(b,.02,tunnelView.sill),post(b,.02,tunnelView.head),post(a,.02,tunnelView.head),'#d5e4e8')}
    for(const [y,t] of [[tunnelView.sill-.03,.06],[tunnelView.head+.03,.06]])s.prism(post(mid,.25,y),mul(along,to-from),V(0,t,0),mul(p.across(mid),.5),'#3a2c20')
    steel.beam(post(from,-.06,1.02),post(to,-.06,1.02),.045,.045,'#b08d57')
   }
   for(const [i,d] of spaced(2.5,flat,L-1).entries())for(const side of both)if(x.club?.side!==side||d>x.club.to+.6)picture(d,side,'art:'+(i+(side>0?2:0))%4,.95,1.5,'#b08d57')
   break
  }
  case'Painted':{
   for(const d of spaced(2.5)){lights.add(p.at(d,0,tall(d)-.3),4.8,.62,'#fff6e6');for(const side of both)strut(glow,p.at(d-.55,side*.5,tall(d)-.02),p.at(d+.55,side*.5,tall(d+.55>L?L:d+.55)-.02),p.across(d),p.at(d,0,1),.1,.05,'#fff8ea',0)}
   // Chevrons that point the way out, and pipes left in view overhead.
   for(const d of spaced(1.6,flat+.3,L-.6))for(const side of both){const at=(o:number,y:number)=>add(p.at(d,side*(p.half(d)-.03),y),mul(along,o));s.beam(at(-.22,.24),at(.22,.6),.03,.2,k.second);s.beam(at(.22,.6),at(-.22,.96),.03,.2,k.second)}
   for(const [o,r,tone] of [[-.82,.06,'#a8382c'],[-.68,.04,'#c9ced1'],[.78,.09,'#b9bec1']] as const)line(steel,d=>o*p.half(d),d=>tall(d)-.04-r,r*2,r*2,tone)
   for(const [i,d] of spaced(4.4,flat,L-1.4).entries())picture(d,i%2?1:-1,'mural:'+i%2,.72,1.8,ink,1.79,0,.62)
   break
  }
 }
 // Handrails down the steps, and one in the middle between them.
 for(const v of x.flights){const a=v.from-.3,b=v.from+v.n*x.going+.3;for(const side of [-1,0,1]){const o=(d:number)=>side*(p.half(d)-.1);line(steel,o,()=>.95,.05,.05,m==='Heritage'||m==='Panelled'||m==='Club'?'#b08d57':steelTone,Math.max(.1,a),b);if(!side)for(let i=0;i<=v.n;i+=4){const d=v.from+x.going*i;steel.beam(p.at(d,0,0),p.at(d,0,.95),.045,.045,steelTone)}}}
 overhead(pen,p,Math.min(L*.4,x.foot+1.2),'title',.5)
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
 // A rope either side of the doors keeps the public out.
 if(!pen.q)return
 const posts=[-w+.1,-.62,.62,w-.1].map(x=>face(x,0,.75))
 for(const c of posts){steel.rod(c,add(c,V(0,.96,0)),.026,'#b08d57',6);steel.rod(c,add(c,V(0,.03,0)),.15,'#b08d57',8)}
 for(const [a,b] of [[0,1],[2,3]])for(let i=0;i<6;i++){const sag=(t:number)=>add(mix(posts[a],posts[b],t),V(0,.88-.5*t*(1-t),0));s.beam(sag(i/6),sag((i+1)/6),.045,.045,k.accent)}
}
/** Where no rooms stand behind it, the passage ends in a wall with the venue's name on it. */
function stop(pen:Pen,p:Passage,k:Look){
 const {s,lights}=pen,w=p.half(0),h=p.height(0),across=p.across(0),a=square(across,p.forward),face=(x:number,y:number,o=0)=>add(p.at(0,x,y),mul(a,o))
 s.quad(face(-w,0),face(w,0),face(w,h),face(-w,h),k.accent)
 plaque(pen,'title',face(0,1.6,.02),mul(a,-1),Math.min(.5,(2*w-.4)/(pen.atlas?.aspect.title??8)))
 lights.add(face(0,2.1,1),4.4,.7,warm)
}
export function walkout(ctx:Context,d:Deck){
 const {p,l,q}=ctx,w=l.walks[d.key],k=lookOf(p,l),ways=waysOut(p,l,d)
 if(!ways.length||!w)return[]
 const make=()=>{const s=new Sweep(l.plan,d.part);s.grain=q?1.1:Infinity;return s}
 const s=make(),skins=new Cladding(make),print=make(),glow=new Sweep(l.plan,d.part),steel=new Sweep(l.plan,d.part),glass=new Sweep(l.plan,d.part),outer=new Surface(),bare=new Surface(),lights=new Lights('#6a6a6c'),m=k.passage
 const pen:Pen={s,skins,glow,steel,print,panes:glass,lights,atlas:ctx.signs,q},c=shade(p.structure.concrete,.72)
 for(const [i,x] of ways.entries()){
  const t=x.passage,ds=t.cuts
  draw(pen,x,k,m)
  if(x.teams){if(!i)teamLevel({s,glass,glow,steel,print,lights,skins,atlas:ctx.signs},x.teams,k,{concrete:p.structure.concrete,steel:p.structure.steel,brand:p.equipment.brand,look:k},q)}
  else if(x.closed)stop(pen,t,k)
  else door(pen,t,k,w.soffit.inner)
  mouth({...pen,print:bare},outer,l.plan,d,x,k,finish(m,k).floorTone,isFieldSport(p.sport.kind))
  // From outside, a concrete box round the passage and its steps.
  for(let j=0;j<ds.length-1;j++){
   const a=ds[j],b=ds[j+1],r=(v:number)=>t.half(v)+.16,h=(v:number)=>t.height(v)+.14,low=-.4
   for(const side of both){
    const seen=x.club?.side===side&&a>x.club.from-1e-6&&b<x.club.to+1e-6
    for(const [y0,ya,yb] of seen?[[low,tunnelView.sill,tunnelView.sill],[tunnelView.head,h(a),h(b)]]:[[low,h(a),h(b)]])outer.quad(t.at(a,side*r(a),y0),t.at(b,side*r(b),y0),t.at(b,side*r(b),yb),t.at(a,side*r(a),ya),c)
   }
   outer.quad(t.at(a,-r(a),h(a)),t.at(b,-r(b),h(b)),t.at(b,r(b),h(b)),t.at(a,r(a),h(a)),c);outer.quad(t.at(a,-r(a),low),t.at(b,-r(b),low),t.at(b,r(b),low),t.at(a,r(a),low),shade(p.structure.concrete,.5))
  }
 }
 for(const sheet of [s,print,...skins.all.map(x=>x[1])])sheet.bake(lights)
 const parts=new Parts({part:d.part,layer:'stands',target:d.key,level:d.level,lift:tierLift(d.level)},true)
 parts.emit(outer,'Players’ tunnel structure','stone',{cast:false,plateDepth:.14})
 parts.emit(s,'Players’ tunnel lining','interior',{cast:false})
 for(const [kind,sheet] of skins.all)parts.emit(sheet,'Players’ tunnel '+kind,'interior',{cast:false,map:ctx.skins?.(kind),lent:true})
 parts.emit(glow,'Players’ tunnel lighting','lamp',{cast:false})
 parts.emit(steel,'Players’ tunnel rails and doors','metal',{cast:false,plateDepth:.035})
 parts.emit(glass,'Players’ tunnel glazing','glass',{cast:false})
 for(const sheet of [print,bare])parts.emit(sheet,'Players’ tunnel signs','graphic',{cast:false,map:ctx.signs?.map,lent:true})
 return parts.list
}
