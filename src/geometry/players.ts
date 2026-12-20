/**
 * The rooms of the players' side: the home dressing room and the room where the coach meets the press. They open off the
 * ground-floor concourse through a guarded door. Their sizes are working figures, not taken from a rule.
 */
import type {Bay} from '../engine/circulation'
import {furnishing,room} from './food'
import {FurniturePlan,roomFloor} from './furniture'
import type {Frame,Pens,Tones} from './interiors'
import {blend,shade,type Tone} from './surface'
import type {Detail} from './types'

const ink='#15181b',steelTone='#c9ced1'
/** The wall to the concourse: the venue's colour, a wide doorway with its doors folded back inside, and the room's name over it. */
function entrance(f:Frame,pen:Pens,h:number,brand:Tone,sign:string){
 const {s,glow,steel}=pen,w=f.width,open=2.2,top=Math.min(2.4,h-.4)
 for(const side of [-1,1]){
  const a=side<0?-w/2:open/2,b=side<0?-open/2:w/2
  f.partition(pen,a,b,.12,0,.24,h,shade(brand,.62));f.run(s,a,b,-.01,0,.02,.16,ink)
  // Broad stripes lean toward the door from each side.
  for(let i=0;i<3;i++){const u=side*(open/2+.5+i*.5);if(Math.abs(u)<w/2-.2)f.box(s,u,-.012,.16,.2,.02,h-.5,i%2?'#f3f0e8':brand)}
  f.box(s,side*(open/2+.5),.29,0,1,.06,top,'#4a5157');f.box(steel,side*(open/2+.86),.34,.95,.04,.05,.4,steelTone)
  f.box(s,side*(open/2+.05),-.02,0,.12,.1,top+.08,ink)
 }
 f.partition(pen,-open/2,open/2,.12,top,.24,h-top,shade(brand,.62));f.box(s,0,-.02,top,open+.24,.1,.08,ink)
 if(!f.sign(pen,sign,0,-.03,top+.14,Math.min(.5,h-top-.2),Math.min(w-.4,6)))f.box(glow,0,-.03,top+.2,1.6,.03,.16,'#fff6db')
 f.lamp(pen,0,-.9,2.4,3.4,.4,'#fff1d6')
}
/** Stalls round three walls, each with a seat, a locker over it and a shirt hung ready; a table in the middle, a treatment couch, and a board for tactics. */
export function dressing(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,k=t.look,o=furnishing(k,t),brand=k?.accent??t.brand,second=k?.second??'#f3efe6',timber=k?.lounge==='Classic'||k?.lounge==='Coastal'
 room(f,pen,d,h,'paint','#e4e3de','#4a4e52','polished','#f1efe9');entrance(f,pen,h,brand,'place:'+bay.place)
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
 for(let i=0;i<n;i++)stall(-w/2+.8+gap*(i+.5),d-.22,true,i)
 for(const side of [-1,1])for(let i=0,m=Math.floor((d-2.2)/.9);i<m;i++)stall(side*(w/2-.22),1.2+.9*(i+.5),false,i)
 for(const u of f.along(Math.max(1,Math.round(w/4)))){f.lamp(pen,u,d*.5,h-.35,Math.max(4.6,d),.62,'#fff6e6');f.lamp(pen,u,d-1.1,1.8,2.4,.3,'#fff0d0')}
 // An oval of light over the team's table.
 const a=Math.min(w*.3,3.2),b=d*.2,m=20
 for(let i=0;i<m;i++){const p=i/m*Math.PI*2,r=(i+1)/m*Math.PI*2;glow.beam(f.point(Math.cos(p)*a,d*.5+Math.sin(p)*b,h-.3),f.point(Math.cos(r)*a,d*.5+Math.sin(r)*b,h-.3),.1,.06,'#fff8e8')}
 if(!q)return
 const table=f.rigid(0,d*.5)
 table.box(s,0,d*.5,mat,1.6,.5,.82-mat,body);table.box(s,0,d*.5,.82,2,.8,.05,o.top)
 for(const x of [-.7,-.5,-.3])table.box(s,x,d*.5,.87,.09,.09,.24,'#8fc6e0');table.box(s,.4,d*.5,.87,.5,.36,.12,'#e0b13c')
 if(w>9){const u=w*.3,couch=f.rigid(u,d*.46);couch.box(s,u,d*.46,.62,1.9,.7,.14,'#23272a');for(const x of [-.75,.75])couch.box(steel,u+x,d*.46,mat,.06,.6,.62-mat,steelTone)}
 if(w>8){
  // The board for tactics, on wheels, with the pitch marked on it.
  const u=-w*.3,v=d*.44,board=f.rigid(u,v);board.box(s,u,v,.85,1.7,.05,1.05,'#f7f7f3');board.box(s,u,v-.03,.95,1.5,.012,.85,'#3f8a52');board.box(s,u,v-.04,.95,.02,.012,.85,'#ffffff');for(const x of [-.5,-.3,.25,.5,.1])board.box(s,u+x,v-.045,1.1+Math.abs(x),.07,.012,.07,x<0?brand:'#e0b13c');for(const x of [-.8,.8])board.box(steel,u+x,v,mat,.05,.5,.85-mat,steelTone)
 }
}
/** Rows of chairs facing a table on a low stage, with the venue's name repeated behind it, and cameras on tripods at the back. */
export function press(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,k=t.look,brand=k?.accent??t.brand
 room(f,pen,d,h,'paint','#9aa0a4','#6f757a','polished','#dcdcd7');entrance(f,pen,h,brand,'place:'+bay.place)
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
 plan.reserve(0,1.3,2.2,2.6)
 plan.reserve(w/2-1.1,d*.5,1.4,d)
 // Fill the original row first. If a curved wall or aisle clips a chair,
 // the side nearest the entrance may still have a clear place.
 for(let u=x+2.5;u<w/2-2.2;u+=.95){
 const places=[]
 for(let v=1.5;v<d-.7;v+=.62)if(Math.abs(u)>=1.2||v>=2.6)places.push(v)
 let left=places.length
 for(const station of [...places,.88]){
  if(!left)break
  const v=Math.abs(u)<1.35&&station>=2.6?Math.max(2.84,station):station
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
