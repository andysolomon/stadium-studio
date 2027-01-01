/**
 * The rooms of the players' side: the dressing rooms, and those of everyone who works with a team or writes about it. On
 * the teams' own level they open off its corridor, and at a ground too low for one the home dressing room and the press
 * room open off the concourse. Their sizes are working figures, not taken from a rule.
 */
import {furnishing,room} from './food'
import {FurniturePlan,roomFloor} from './furniture'
import type {Frame,Pens,Tones} from './interiors'
import {blend,shade,type Tone} from './surface'
import type {Detail} from './types'

/** What a room is fitted to: its depth, its sign, where along its front the doorway is, and the posts that stand in it, all in its own frame. */
export type Fitting={depth:number;sign:string;at:number;wide:number;posts:readonly (readonly [number,number])[];post:number
 /** The colour of the corridor it fronts, which then has only a dado of the room's own. */
 face?:Tone
 /** The side on which a club looks through glass into the teams' tunnel. */
 glass?:-1|1}
const ink='#15181b',steelTone='#c9ced1'
/** The glass between a club and the teams' tunnel, from its sill to the beam over it. */
export const tunnelView={sill:.42,head:2.12}
/** How tall the doorway of a room this high is. */
export const doorTop=(h:number)=>Math.min(2.4,h-.42)
/** The ceiling of the corridor hangs this far under the full height. A sign keeps below it. */
export const lidDepth=.17
/** The frame of a doorway in a wall, from jamb to jamb. The leaves are not part of the room: they swing, and are drawn on their own. */
export function surround(f:Frame,pen:Pens,at:number,wide:number,top:number,tone:Tone){
 const {s}=pen
 for(const side of [-1,1])f.box(s,at+side*(wide/2+.04),.1,0,.12,.32,top+.08,tone)
 f.box(s,at,.1,top-.02,wide+.2,.32,.1,tone)
}
/** The wall to the way outside: the venue's colour, a doorway, and the room's name over it. */
function entrance(f:Frame,pen:Pens,h:number,brand:Tone,x:Fitting){
 const {s,glow}=pen,w=f.width,top=doorTop(h),a=x.at-x.wide/2,b=x.at+x.wide/2
 for(const [from,to,side] of [[-w/2,a,-1],[b,w/2,1]] as const){
  f.partition(pen,from,to,.12,0,.24,h,x.face??shade(brand,.62));f.run(s,from,to,-.01,0,.02,.16,ink)
  if(x.face){f.run(s,from,to,-.008,.16,.016,.94,brand);f.run(s,from,to,-.012,1.1,.024,.05,ink);continue}
  // Broad stripes lean toward the door from each side.
  for(let i=0;i<3;i++){const u=x.at+side*(x.wide/2+.5+i*.5);if(Math.abs(u)<w/2-.2)f.box(s,u,-.012,.16,.2,.02,h-.5,i%2?'#f3f0e8':brand)}
 }
 f.partition(pen,a,b,.12,top,.24,h-top,x.face??shade(brand,.62));surround(f,pen,x.at,x.wide,top,ink)
 if(!f.sign(pen,x.sign,x.at,-.065,top+.1,Math.min(.42,h-lidDepth-top-.1),Math.min(w-.4,4.4)))f.box(glow,x.at,-.03,top+.2,1.6,.03,.16,'#fff6db')
 f.lamp(pen,x.at,-.9,2.4,3.4,.4,'#fff1d6')
}
/** Whether a thing this large can stand here: clear of the posts, of the way in from the door and of the walls. */
const spaceIn=(f:Frame,x:Fitting)=>(u:number,v:number,du:number,dv:number)=>Math.abs(u)+du/2<f.width/2-.2&&v-dv/2>.3&&v+dv/2<x.depth-.2
 &&!(Math.abs(u-x.at)<x.wide/2+du/2+.15&&v-dv/2<2.1)&&!x.posts.some(([a,b])=>Math.abs(a-u)<x.post+du/2+.05&&Math.abs(b-v)<x.post+dv/2+.05)
const lamps=(f:Frame,pen:Pens,x:Fitting,h:number,power=.62)=>{const n=Math.max(1,Math.round(x.depth/5));for(const u of f.along(Math.max(1,Math.round(f.width/4.4))))for(let i=0;i<n;i++){const v=x.depth*(i+.5)/n;f.lamp(pen,u,v,h-.35,5.6,power,'#fff6e6');f.box(pen.glow,u,v,h-.18,1.5,.3,.02,'#fff8ea')}}
/** Stalls round three walls, each with a seat, a locker over it and a shirt hung ready; a table in the middle, a treatment couch, and a board for tactics. */
export function dressing(f:Frame,pen:Pens,x:Fitting,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=x.depth,fits=spaceIn(f,x),k=t.look,o=furnishing(k,t),brand=k?.accent??t.brand,second=k?.second??'#f3efe6',timber=k?.lounge==='Classic'||k?.lounge==='Coastal'
 room(f,pen,d,h,'paint','#e4e3de','#4a4e52','polished','#f1efe9');entrance(f,pen,h,brand,x)
 const floor=roomFloor(pen),mat=floor+.012
 f.run(s,-w/2+.3,w/2-.3,d*.5,floor,Math.max(.4,d*.34),.012,shade(brand,.7))
 const body:Tone=timber?o.wood:'#2a2e32',stall=(u:number,v:number,along:boolean,i:number)=>{
  // Standing on the back wall, or against a side wall and turned to face the middle.
  const local=f.rigid(u,v)
  const put=(x:number,out:number,y:number,dx:number,dz:number,dy:number,tone:Tone,on=s)=>along?local.box(on,u+x,v-out,y,dx,dz,dy,tone):local.box(on,u-Math.sign(u)*out,v+x,y,dz,dx,dy,tone)
  put(0,.02,0,.86,.05,2.05,shade(body,1.2));for(const x of [-.43,.43])put(x,.28,0,.04,.56,2.05,body)
  put(0,.3,.42,.82,.54,.1,brand);put(0,.28,floor,.82,.5,.42-floor,body);put(0,.28,1.74,.82,.5,.31,body);put(0,.54,1.84,.5,.012,.1,second)
  put(0,.16,.92,.46,.1,.62,i%2?brand:shade(brand,1.12));put(0,.16,1.36,.66,.09,.18,i%2?brand:shade(brand,1.12));if(q>1){put(0,.215,1.04,.2,.01,.26,'#ffffff');put(-.28,.36,.1,.12,.28,.1,'#e9e6df');put(-.12,.36,.1,.12,.28,.1,'#e9e6df')}
  put(0,.5,1.72,.7,.03,.02,'#fff3dc',glow)
 }
 const n=Math.max(2,Math.floor((w-1.6)/.9)),gap=(w-1.6)/n
 const stands=(u:number,v:number)=>!x.posts.some(([a,b])=>Math.abs(a-u)<x.post+.5&&Math.abs(b-v)<x.post+.5)
 for(let i=0;i<n;i++){const u=-w/2+.8+gap*(i+.5);if(stands(u,d-.5))stall(u,d-.22,true,i)}
 for(const side of [-1,1])for(let i=0,m=Math.floor((d-2.2)/.9);i<m;i++)if(stands(side*(w/2-.5),1.2+.9*(i+.5)))stall(side*(w/2-.22),1.2+.9*(i+.5),false,i)
 for(const u of f.along(Math.max(1,Math.round(w/4)))){f.lamp(pen,u,d*.5,h-.35,Math.max(4.6,d),.62,'#fff6e6');f.lamp(pen,u,d-1.1,1.8,2.4,.3,'#fff0d0')}
 // An oval of light over each of the team's tables: one in a room for a squad of 23, more in one for 53.
 const groups=f.along(Math.max(1,Math.round(w/10))).map(u=>[0,.9,-.9,1.8,-1.8].map(o=>u+o).find(u=>fits(u,d*.5,2,1)))
 for(const u of groups){
  if(u===undefined)continue
  const a=Math.min(w/groups.length*.3,3.2),b=Math.min(d*.2,2.4),m=20
  for(let i=0;i<m;i++){const p=i/m*Math.PI*2,r=(i+1)/m*Math.PI*2;glow.beam(f.point(u+Math.cos(p)*a,d*.5+Math.sin(p)*b,h-.3),f.point(u+Math.cos(r)*a,d*.5+Math.sin(r)*b,h-.3),.1,.06,'#fff8e8')}
 }
 if(!q)return
 for(const u of groups){
  if(u===undefined)continue
  const table=f.rigid(u,d*.5)
  table.box(s,u,d*.5,mat,1.6,.5,.82-mat,body);table.box(s,u,d*.5,.82,2,.8,.05,o.top)
  for(const k of [-.7,-.5,-.3])table.box(s,u+k,d*.5,.87,.09,.09,.24,'#8fc6e0');table.box(s,u+.4,d*.5,.87,.5,.36,.12,'#e0b13c')
 }
 const u=w*.3,left=-w*.3
 if(w>9&&groups.length<2&&fits(u,d*.46,1.9,.7)){const couch=f.rigid(u,d*.46);couch.box(s,u,d*.46,.62,1.9,.7,.14,'#23272a');for(const x of [-.75,.75])couch.box(steel,u+x,d*.46,mat,.06,.6,.62-mat,steelTone)}
 if(w>8&&groups.length<2&&fits(left,d*.44,1.8,.5)){
  // The board for tactics, on wheels, with the pitch marked on it.
  const u=left,v=d*.44,board=f.rigid(u,v);board.box(s,u,v,.85,1.7,.05,1.05,'#f7f7f3');board.box(s,u,v-.03,.95,1.5,.012,.85,'#3f8a52');board.box(s,u,v-.04,.95,.02,.012,.85,'#ffffff');for(const x of [-.5,-.3,.25,.5,.1])board.box(s,u+x,v-.045,1.1+Math.abs(x),.07,.012,.07,x<0?brand:'#e0b13c');for(const x of [-.8,.8])board.box(steel,u+x,v,mat,.05,.5,.85-mat,steelTone)
 }
}
/** Rows of chairs facing a table on a low stage, with the venue's name repeated behind it, and cameras on tripods at the back. */
export function press(f:Frame,pen:Pens,fit:Fitting,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=fit.depth,k=t.look,brand=k?.accent??t.brand
 room(f,pen,d,h,'paint','#9aa0a4','#6f757a','polished','#dcdcd7');entrance(f,pen,h,brand,fit)
 // The stage stands at one end, so the room looks along its length.
 const x=-w/2+1.5,floor=roomFloor(pen),stage=f.rigid(x,d*.5)
 stage.box(s,x,d*.5,floor,2.4,d-.6,.2-floor,'#22262a');stage.box(s,x-1.15,d*.5,.2,.1,d-1,Math.min(2.5,h-.45),shade(brand,.8))
 const rows=Math.floor(Math.min(2.3,h-.6)/.46),cols=Math.max(3,Math.floor((d-1.2)/.62))
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)stage.box(s,x-1.095,.6+(d-1.2)*(c+.5)/cols,.36+r*.46,.012,.36,.16,(r+c)%2?blend(brand,'#ffffff',.82):shade(brand,1.35))
 stage.box(s,x+.3,d*.5,.2,.7,Math.min(3.6,d-1.6),.76,ink);stage.box(s,x+.3,d*.5,.96,.8,Math.min(3.8,d-1.4),.04,'#e4e1da');stage.box(s,x+.66,d*.5,.36,.012,1.8,.4,brand)
 for(const v of [-.9,0,.9]){stage.box(s,x-.35,d*.5+v,.2,.5,.5,.5,'#2b3034');stage.box(s,x-.6,d*.5+v,.6,.08,.5,.6,'#2b3034');stage.box(steel,x+.35,d*.5+v,1,.03,.03,.26,ink);stage.box(s,x+.28,d*.5+v,1.24,.12,.05,.05,ink)}
 f.lamp(pen,x+1.4,d*.5,h-.4,4.4,.8,'#fff6e6');for(const u of f.along(Math.max(1,Math.round(w/4))))f.lamp(pen,u,d*.5,h-.4,4.6,.42,'#fff3e0')
 for(const u of f.along(Math.max(2,Math.round(w/2.6)),1))f.box(glow,u,d*.5,h-.18,.2,d-1.8,.02,'#fff6e0')
 if(!q)return
 // Chairs either side of the way in, and lights and cameras behind them.
 const brandSeat=blend(brand,'#23272a',.45),plan=new FurniturePlan(f,d)
 plan.reserve(x,d*.5,2.4,d-.6)
 plan.reserve(fit.at,1.3,Math.max(2.2,fit.wide),2.6)
 for(const [u,v] of fit.posts)plan.reserve(u,v,2*fit.post+.1,2*fit.post+.1)
 plan.reserve(w/2-1.1,d*.5,1.4,d)
 // Fill the original row first. If a curved wall or aisle clips a chair,
 // the side nearest the entrance may still have a clear place.
 for(let u=x+2.5;u<w/2-2.2;u+=.95){
 const places=[]
 for(let v=1.5;v<d-.7;v+=.62)if(Math.abs(u-fit.at)>=1.2||v>=2.6)places.push(v)
 let left=places.length
 for(const station of [...places,.88]){
  if(!left)break
  const v=Math.abs(u-fit.at)<1.35&&station>=2.6?Math.max(2.84,station):station
  const chair=plan.place(u,v,.5,.46)
  if(!chair)continue
  chair.box(s,u,v,.42,.46,.46,.06,brandSeat)
  chair.box(s,u+.22,v,.46,.05,.46,.44,brandSeat)
  chair.box(steel,u,v,floor,.36,.36,.42-floor,ink)
  left--
 }
 }
 for(const v of [d*.3,d*.55,d*.8]){const u=w/2-1.1,eye=f.point(u,v,1.5);for(const [a,b] of [[-.35,-.3],[-.35,.3],[.4,0]] as const)steel.rod(f.point(u+a,v+b,0),eye,.02,ink,5);f.box(s,u,v,1.46,.44,.18,.22,ink);f.box(s,u-.3,v,1.5,.2,.13,.14,'#2b3034')}
 for(const v of [.9,d-.9]){const u=w/2-2.1;f.box(steel,u,v,0,.04,.04,2.1,ink);f.box(glow,u-.06,v,2,.05,.4,.3,'#fffaf0')}
}
/** Couches in a row, cupboards along the back, and a pair of cold baths where there is the floor for them. */
export function treatment(f:Frame,pen:Pens,x:Fitting,h:number,q:Detail,t:Tones){
 const {s,steel}=pen,w=f.width,d=x.depth,brand=t.look?.accent??t.brand,fits=spaceIn(f,x)
 room(f,pen,d,h,'paint','#e9ebe8','#8d979a','polished','#f4f3ee');entrance(f,pen,h,brand,x);lamps(f,pen,x,h)
 f.run(s,-w/2+.25,w/2-.25,d-.5,0,.55,.9,'#dfe2e0');f.run(s,-w/2+.25,w/2-.25,d-.5,.9,.6,.04,'#5b6468');f.run(s,-w/2+.25,w/2-.25,d-.38,1.55,.32,Math.min(.6,h-1.9),'#f2f3f0')
 if(!q)return
 const floor=roomFloor(pen),baths=w>9
 if(baths)for(const k of [0,1]){const u=w/2-1.3,v=d*.42+k*1.7;if(fits(u,v,1.9,1.2)){f.box(steel,u,v,floor,1.9,1.1,.72,'#c3cacd');f.box(s,u,v,.72,1.7,.9,.012,'#7fb6c9')}}
 // Each couch stands foot to the middle of the room, with a stool at its head.
 const from=-w/2+1.1,to=baths?w/2-2.6:w/2-.9
 for(const row of d>9?[d*.36,d*.66]:[d*.5])for(let u=from;u<=to;u+=1.75){
  if(!fits(u,row,.8,2.1))continue
  f.box(s,u,row,.6,.72,1.95,.13,shade(brand,.8));f.box(s,u,row+.72,.73,.5,.36,.09,'#f2f0ea')
  for(const a of [-.75,.75])f.box(steel,u,row+a,floor,.55,.06,.6-floor,steelTone)
 }
}
/** Five places to change, a table to fill in the report at, and their own shower wall. */
export function officials(f:Frame,pen:Pens,x:Fitting,h:number,q:Detail,t:Tones){
 const {s,steel}=pen,w=f.width,d=x.depth,brand=t.look?.accent??t.brand,o=furnishing(t.look,t),fits=spaceIn(f,x)
 room(f,pen,d,h,'paint','#dfdcd3','#585d61','polished','#f1efe9');entrance(f,pen,h,brand,x);lamps(f,pen,x,h)
 const n=Math.max(3,Math.min(6,Math.floor((w-.6)/.8)))
 for(const u of f.along(n,.3)){if(x.posts.some(([a,b])=>Math.abs(a-u)<x.post+.4&&b>d-1.2-x.post))continue;f.box(s,u,d-.45,0,.04,.5,2,'#31373c');f.box(s,u,d-.24,0,.76,.05,2,'#454c52');f.box(s,u,d-.5,.42,.76,.44,.06,o.wood);f.box(s,u,d-.34,1.0,.42,.08,.62,'#e6d23c');f.box(s,u,d-.5,1.72,.76,.44,.05,'#31373c')}
 if(!q)return
 const floor=roomFloor(pen),v=Math.min(d*.5,d-2.3),u=[x.at>0?-w/2+1.1:w/2-1.1,x.at>0?w/2-1.1:-w/2+1.1].find(u=>fits(u,v,1,1.6))
 if(u===undefined)return
 f.box(s,u,v,.72,.8,1.4,.04,o.top);f.box(steel,u,v,floor,.1,1,.72-floor,ink);f.box(s,u,v+.2,.76,.22,.3,.015,'#f6f5f0')
}
/** The doctor's room: a couch under a lamp, a desk, and a locked cupboard with the cross on it. */
export function medical(f:Frame,pen:Pens,x:Fitting,h:number,q:Detail,t:Tones){
 const {s,steel,glow}=pen,w=f.width,d=x.depth,brand=t.look?.accent??t.brand,fits=spaceIn(f,x)
 room(f,pen,d,h,'paint','#eef1ef','#a9b7b6','polished','#f7f7f3');entrance(f,pen,h,brand,x);lamps(f,pen,x,h,.7)
 f.box(s,-w*.22,d-.42,0,Math.min(1.8,w*.45),.44,Math.min(2,h-.4),'#f6f7f4');f.sign(pen,'mark:aid',-w*.22,d-.66,1.2,.42)
 f.box(s,w*.24,d-.5,0,Math.min(1.7,w*.42),.6,.86,'#dfe5e2');f.box(steel,w*.24,d-.5,.86,Math.min(1.7,w*.42),.62,.03,'#c3cacd')
 if(!q)return
 const floor=roomFloor(pen),v=Math.max(3.1,d*.5),u=[x.at>=0?-w/2+.75:w/2-.75,x.at>=0?w/2-.75:-w/2+.75].find(u=>fits(u,v,.8,2))
 if(u===undefined)return
 f.box(s,u,v,.62,.7,1.9,.13,'#3f6f86');f.box(s,u,v+.7,.75,.5,.34,.08,'#ffffff');for(const a of [-.7,.7])f.box(steel,u,v+a,floor,.5,.06,.62-floor,steelTone)
 f.box(glow,u,v,Math.min(2.2,h-.5),.5,.5,.05,'#ffffff');f.lamp(pen,u,v,Math.min(2,h-.6),2.6,.5,'#ffffff')
}
/** Desks in rows for the writers, a screen at each place, and the match on the wall. */
export function media(f:Frame,pen:Pens,x:Fitting,h:number,q:Detail,t:Tones){
 const {s,steel,glow}=pen,w=f.width,d=x.depth,brand=t.look?.accent??t.brand,o=furnishing(t.look,t),fits=spaceIn(f,x)
 room(f,pen,d,h,'paint','#c9cdcf','#5d646a','polished','#e9e8e2');entrance(f,pen,h,brand,x);lamps(f,pen,x,h,.55)
 for(const u of f.along(Math.max(1,Math.round(w/3.4)),.6)){f.box(s,u,d-.24,1.4,1.7,.08,Math.min(1,h-1.9),ink);if(!f.panel(pen,'screen:0',u-.8,u+.8,d-.29,1.45,Math.min(.9,h-2)))f.box(glow,u,d-.29,1.45,1.6,.01,Math.min(.9,h-2),'#a9c6d8')}
 if(!q)return
 const floor=roomFloor(pen)
 for(let v=2.9;v<d-1;v+=1.7)for(let u=-w/2+1;u<=w/2-.9;u+=1.25){
  if(!fits(u,v,1.25,1.5))continue
  f.box(s,u,v,.72,1.2,.6,.035,o.top);f.box(steel,u,v,floor,.06,.5,.72-floor,steelTone)
  f.box(s,u,v+.12,.755,.36,.02,.24,ink);f.box(glow,u,v+.108,.775,.32,.004,.2,'#c8dcea');f.box(s,u,v-.08,.755,.34,.22,.012,'#30363b')
  f.box(s,u,v-.62,.44,.44,.44,.05,'#39424a');f.box(s,u,v-.84,.5,.44,.05,.42,'#39424a');f.box(steel,u,v-.62,floor,.34,.34,.44-floor,ink)
 }
}
/** Shelves of folded kit round the walls, a table to lay a match out on, and trunks for an away day. */
export function kit(f:Frame,pen:Pens,x:Fitting,h:number,q:Detail,t:Tones){
 const {s,steel}=pen,w=f.width,d=x.depth,brand=t.look?.accent??t.brand,second=t.look?.second??'#f3efe6',o=furnishing(t.look,t),fits=spaceIn(f,x),high=Math.min(2.1,h-.35)
 room(f,pen,d,h,'paint','#d3d3cd','#6a6f72','polished','#e9e8e2');entrance(f,pen,h,brand,x);lamps(f,pen,x,h)
 const shelf=(u:number,v:number,long:number,across:boolean)=>{
  if(!fits(u,v,across?long:.45,across?.45:long))return
  const put=(a:number,y:number,la:number,lb:number,dy:number,tone:Tone,on=s)=>across?f.box(on,u+a,v,y,la,lb,dy,tone):f.box(on,u,v+a,y,lb,la,dy,tone)
  for(let y=.3;y<high;y+=.45){put(0,y,long,.42,.03,'#9aa1a5');if(q)for(let i=0,n=Math.floor(long/.42);i<n;i++)put(-long/2+(i+.5)*long/n,y+.03,.3,.34,.1+.08*((i*7+Math.round(y*9))%4),(i+Math.round(y*5))%3?brand:second)}
  for(const e of [-1,1])put(e*long/2,0,.04,.42,high,steelTone,steel)
 }
 for(const u of f.along(Math.max(1,Math.round(w/2)),.3))shelf(u,d-.48,Math.max(.8,(w-.8)/Math.max(1,Math.round(w/2))-.08),true)
 for(const side of [-1,1])for(let v=2.9;v<d-1.6;v+=1.9)shelf(side*(w/2-.48),v,1.8,false)
 if(!q)return
 const floor=roomFloor(pen)
 if(fits(0,d*.52,1.8,.9)){f.box(s,0,d*.52,.88,1.8,.9,.05,o.top);for(const a of [-.75,.75])f.box(steel,a,d*.52,floor,.06,.7,.88-floor,steelTone);for(const a of [-.5,0,.5])f.box(s,a,d*.52,.93,.36,.5,.05,a?brand:second)}
 if(w>5.5&&fits(x.at>0?-w/2+1.6:w/2-1.6,1.3,1.1,.7)){const u=x.at>0?-w/2+1.6:w/2-1.6;f.box(s,u,1.3,floor,1.1,.66,.7,ink);f.box(steel,u,1.3,.4,1.12,.68,.04,steelTone)}
}
/** Where players stop on their way out to answer a question: a lit backdrop of the venue's colours, open to the corridor, with a rail in front of it. */
export function interviews(f:Frame,pen:Pens,x:Fitting,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=x.depth,brand=t.look?.accent??t.brand,top=Math.min(2.6,h-.42),a=x.at-x.wide/2,b=x.at+x.wide/2
 room(f,pen,d,h,'paint',blend(brand,'#9aa1a6',.3),'#4a5157','polished','#c9cbc8')
 const face=x.face??shade(brand,.62)
 f.partition(pen,-w/2,a,.12,0,.24,h,face);f.partition(pen,b,w/2,.12,0,.24,h,face);f.partition(pen,a,b,.12,top,.24,h-top,face);surround(f,pen,x.at,x.wide,top,ink)
 f.sign(pen,'team:interviews',x.at,-.065,top+.1,Math.min(.34,h-lidDepth-top-.1),w-.5)
 const rows=Math.floor((Math.min(2.5,h-.3)-.2)/.42),cols=Math.max(4,Math.floor((w-.6)/.6)),wide=(w-.6)/cols
 f.box(s,0,d-.27,.1,w-.5,.06,Math.min(2.55,h-.25),'#f6f5f0')
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if((r+c)%2)f.box(s,-w/2+.3+wide*(c+.5),d-.305,.22+r*.42,wide*.66,.01,.18,c%4<2?brand:'#2c3238')
 for(const u of f.along(Math.max(2,Math.round(w/2)))){f.lamp(pen,u,d-1.6,h-.4,5,.9,'#fff6e6');f.box(glow,u,d-1.5,h-.2,.3,.3,.03,'#fffaf0')}
 if(!q)return
 const floor=roomFloor(pen),v=d*.5
 for(const u of [-w/2+.9,-.75,.75,w/2-.9]){f.box(steel,u,v,floor,.05,.05,1-floor,'#b08d57');f.box(steel,u,v,floor,.3,.3,.03,'#b08d57')}
 for(const side of [-1,1])f.box(s,side*(w/4+.1),v,.9,w/2-1.6,.05,.06,brand)
}
/** Guests behind glass: tables to stand at along the window onto the tunnel, armchairs behind them, and a bar at the back. */
export function club(f:Frame,pen:Pens,x:Fitting,h:number,q:Detail,t:Tones){
 const {s,steel,glow}=pen,w=f.width,d=x.depth,k=t.look,o=furnishing(k,t),brand=k?.accent??t.brand,fits=spaceIn(f,x),see=x.glass??0,wall=o.tone
 f.run(s,-w/2,w/2,d/2,-.28,d,.29,o.floorTone);if(pen.skins)f.lay(pen,o.floor,-w/2,w/2,.02,d-.1,.014,o.floorTone)
 f.partition(pen,-w/2,w/2,d-.1,0,.2,h,wall);f.clad(pen,o.wall,-w/2+.2,w/2-.2,d-.235,0,h-.15,wall)
 f.run(s,-w/2,w/2,d/2+.02,h-.15,d-.04,.15,o.lid)
 for(const side of [-1,1]){
  const u=side*(w/2-.1),from=.45,to=d-.35,line=(v0:number,v1:number,y0:number,y1:number)=>{if(v1-v0<.01)return;const a=f.point(u,v0,(y0+y1)/2),b=f.point(u,v1,(y0+y1)/2);s.beam(a,b,.2,y1-y0,wall)}
  if(side!==see){line(.04,d,0,h);pen.lights?.partition(f.point(u,.04,0),f.point(u,d,0),h);continue}
  line(.04,from,0,h);line(to,d,0,h);line(from,to,0,tunnelView.sill);line(from,to,tunnelView.head,h)
 }
 entrance(f,pen,h,brand,x);lamps(f,pen,x,h,.5)
 if(!q)return
 const floor=roomFloor(pen),out=see||1
 // Along the glass: a shelf for a drink and stools, or the same against the wall where there is no tunnel beside it.
 for(let v=2.3;v<d-1;v+=1.15){const u=out*(w/2-.55);if(!fits(u,v,.5,.9))continue;f.box(steel,u,v,floor,.07,.07,1.03-floor,o.metal);f.box(s,u,v,1.03,.5,.95,.045,o.top);const c=u-out*.55;if(fits(c,v,.4,.4)){f.box(steel,c,v,floor,.05,.05,.7-floor,ink);f.box(s,c,v,.7,.36,.36,.08,o.seat)}}
 // The bar stands against the back wall on the far side from the glass.
 const long=Math.min(4.2,w*.5),bar=-out*(w/2-.35-long/2),shelf=d-.4,served=!x.posts.some(([a,b])=>Math.abs(a-bar)<long/2+x.post&&b>d-2.2)
 if(served){
  f.box(s,bar,shelf,0,long,.3,2.1,o.wood);for(const y of [1.15,1.6]){f.box(glow,bar,shelf-.17,y+.3,long-.3,.02,.03,'#ffd9a0');for(let u=bar-long/2+.25;u<bar+long/2-.2;u+=.24)f.box(s,u,shelf-.2,y,.08,.08,.24,(u*100|0)%2?'#4f7a54':'#a8682d')}
  f.box(s,bar,d-1.55,floor,long,.55,1.04-floor,o.wood);f.box(s,bar,d-1.58,1.04,long+.1,.7,.05,o.top);f.sign(pen,'club',bar,shelf-.17,2.14,Math.min(.3,h-2.4),long)
 }
 for(let v=2.6;v<d-.7;v+=2)for(let u=-out*(w/2-1.5);Math.abs(u)<w/2&&u*out<w/2-2.3;u+=out*2.6){
  if(!fits(u,v,1.9,.8)||served&&v>d-2.8&&Math.abs(u-bar)<long/2+1)continue
  f.box(s,u,v,.42,.5,.5,.04,o.top);f.box(steel,u,v,floor,.08,.08,.42-floor,o.metal)
  for(const a of [-.72,.72]){f.box(s,u+a,v,floor,.66,.68,.42-floor,o.seat);f.box(s,u+a+Math.sign(a)*.28,v,.42,.12,.68,.36,o.seat)}
 }
}
