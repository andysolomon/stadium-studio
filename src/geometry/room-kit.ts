/**
 * What the rooms of an arena's event level are furnished with. Every room is drawn from the same few things: places along
 * its walls or about its floor, each with a front, and boxes, tubes and pictures set out from them. All in metres.
 */
import type {Cladding,Skin} from './skins'
import type {Lights,Surface,Tone,V as Vec} from './surface'
import {V,blend,mul,shade,up} from './surface'
import type {CroftRoom} from '../engine/undercroft'

/** A place on the floor, with the way its front looks, and the way that is to the right of someone facing it. */
export type Spot={p:Vec;t:Vec;n:Vec}
export type Pens={plain:Surface;steel:Surface;lamps:Surface;glass:Surface;print:Surface;skins:Cladding;lights:Lights;cell:(id:string)=>readonly [number,number,number,number,number]|undefined}
/** A room as its furniture sees it. */
export type Hall={room:CroftRoom;
 /** A place `f` of the way across and `v` metres in from the corridor, looking back at the door or, turned, some other way. */
 spot:(f:number,v:number,turn?:number)=>Spot;
 /** Places along a wall, `pitch` apart and `inset` from it, looking into the room, clear of the doors and the corners. */
 along:(wall:'back'|'left'|'right'|'front',pitch:number,inset:number,clear?:number)=>Spot[];
 /** How wide the room is, `v` metres in, and how deep. */
 wide:(v:number)=>number;deep:number}

const dark='#22252a',metal='#a7adb3',white='#eceae4',wood='#a9794a',cloth='#4a4f58'
export const where=(s:Spot,x:number,y:number,z:number):Vec=>V(s.p.x+s.t.x*x+s.n.x*z,s.p.y+y,s.p.z+s.t.z*x+s.n.z*z)
export const turned=(s:Spot,angle:number):Spot=>{const c=Math.cos(angle),k=Math.sin(angle);return{p:s.p,t:V(s.t.x*c+s.n.x*k,0,s.t.z*c+s.n.z*k),n:V(s.n.x*c-s.t.x*k,0,s.n.z*c-s.t.z*k)}}
export const moved=(s:Spot,x:number,z:number):Spot=>({...s,p:where(s,x,0,z)})
/** A box `w` wide, `h` tall and `d` deep that stands on `y`, its middle `x` to the right and `z` in front. */
export function box(on:Surface,s:Spot,x:number,y:number,z:number,w:number,h:number,d:number,tone:Tone,top?:Tone){
 on.standing=y<1.2&&h>.02
 on.prism(where(s,x,y+h/2,z),mul(s.t,w),V(0,h,0),mul(s.n,d),tone,top??tone)
 on.standing=false
}
/** A picture that stands at `z`, read by someone in front of it. */
export function picture(pen:Pens,s:Spot,id:string,x:number,y:number,z:number,w:number,h:number){
 const c=pen.cell(id)
 if(!c)return
 const a=where(s,x-w/2,y-h/2,z),b=where(s,x+w/2,y-h/2,z)
 pen.print.quad(a,b,up(b,h),up(a,h),'#ffffff',c[0],c[1],c[2],c[3])
}
/** The same by the height of the letters, as wide as they come out, but never past `most`. */
export function words(pen:Pens,s:Spot,id:string,x:number,y:number,z:number,h:number,most=Infinity){
 const c=pen.cell(id)
 if(!c)return
 const k=Math.min(1,most/(h*c[4]))
 picture(pen,s,id,x,y,z,h*k*c[4],h*k)
}
const tv=(pen:Pens,s:Spot,x:number,y:number,z:number,w:number)=>{box(pen.plain,s,x,y-w*.3,z-.05,w+.06,w*.6,.07,'#0d0e10');picture(pen,s,'screen',x,y,z,w,w*.5625)}
function chair(pen:Pens,s:Spot,tone:Tone=cloth){
 box(pen.plain,s,0,.42,0,.46,.07,.46,tone);box(pen.plain,s,0,.5,-.21,.44,.42,.05,tone)
 for(const x of [-.19,.19])for(const z of [-.19,.19])box(pen.steel,s,x,0,z,.03,.42,.03,metal)
}
function sofa(pen:Pens,s:Spot,w:number,tone:Tone){
 box(pen.plain,s,0,.06,0,w,.36,.85,tone);box(pen.plain,s,0,.42,-.33,w,.42,.2,shade(tone,.9))
 for(const x of [-1,1])box(pen.plain,s,x*(w/2-.1),.42,.02,.2,.2,.8,shade(tone,.86))
}
function desk(pen:Pens,s:Spot,w:number,top:Tone=wood){
 box(pen.plain,s,0,.71,0,w,.04,.7,top)
 for(const x of [-1,1])box(pen.steel,s,x*(w/2-.05),0,0,.05,.71,.6,dark)
}
const monitor=(pen:Pens,s:Spot,x:number,z:number,y=.75)=>{box(pen.steel,s,x,y,z,.22,.1,.16,dark);box(pen.plain,s,x,y+.1,z,.58,.36,.04,'#0d0e10');picture(pen,s,'screen',x,y+.28,z+.025,.54,.31)}
/** A counter with cupboards under it, and more on the wall behind where there is room. */
function counter(pen:Pens,s:Spot,w:number,tone:Tone,top:Tone,over=true){
 box(pen.plain,s,0,0,0,w,.88,.6,tone,top);box(pen.plain,s,0,.88,0,w,.04,.64,top)
 if(over)box(pen.plain,s,0,1.5,-.13,w-.04,.7,.34,tone)
}
function bed(pen:Pens,s:Spot,tone:Tone){
 box(pen.plain,s,0,.6,0,.72,.14,1.95,tone);box(pen.plain,s,0,.74,-.82,.5,.07,.3,white)
 for(const x of [-.28,.28])for(const z of [-.75,.75])box(pen.steel,s,x,0,z,.05,.6,.05,metal)
}
function table(pen:Pens,s:Spot,r:number,h:number,tone:Tone,seats:number,seat:Tone){
 pen.steel.rod(s.p,up(s.p,h),.045,dark,6);pen.plain.rod(up(s.p,h),up(s.p,h+.04),r,tone,14)
 for(let i=0;i<seats;i++){
  const a=turned(s,i*Math.PI*2/seats+.4)
  if(h>.9){const q=where(a,0,0,r+.28);pen.steel.rod(q,up(q,.72),.03,dark,5);pen.plain.rod(up(q,.72),up(q,.78),.19,seat,8)}
  else chair(pen,turned(moved(a,0,r+.3),Math.PI),seat)
 }
}
/** One player's place: a seat, a shelf, a strip of light and a shirt on its hanger between two boards. */
function locker(pen:Pens,s:Spot,w:number,body:Tone,main:Tone,accent:Tone,n:number){
 const d=.62,h=2.25
 for(const x of [-1,1])box(pen.plain,s,x*(w/2-.02),0,0,.04,h,d,body)
 box(pen.plain,s,0,0,-d/2+.02,w,h,.04,shade(body,.7));box(pen.plain,s,0,0,.04,w-.08,.45,d-.08,body,main)
 box(pen.plain,s,0,1.78,0,w-.08,.03,d,body);box(pen.plain,s,0,h,0,w,.16,d,body);box(pen.lamps,s,0,1.75,.1,w-.2,.02,.05,'#fff3d8')
 // The shirts hang front out, in turn in one colour and the other.
 const shirt=n%3?main:accent
 box(pen.plain,s,0,1.02,-.06,.44,.6,.07,shirt);for(const x of [-1,1])box(pen.plain,s,x*.27,1.4,-.06,.14,.22,.07,shirt)
 box(pen.plain,s,0,1.22,-.02,.16,.2,.012,n%3?accent:main);box(pen.plain,s,0,h+.03,d/2+.006,w*.6,.09,.012,accent)
}
/** Shelves four high, with what is kept on them. */
function rack(pen:Pens,s:Spot,w:number,n:number){
 for(const x of [-1,1])for(const z of [-.28,.28])box(pen.steel,s,x*(w/2-.03),0,z,.05,2.1,.05,'#3b5f93')
 for(let i=0;i<4;i++){
  const y=.12+i*.62
  box(pen.steel,s,0,y,0,w,.04,.6,'#c6762e')
  for(let j=0;j<3;j++){const k=(n*7+i*3+j*5)%7;if(k>1)box(pen.plain,s,(j-1)*w*.31,y+.04,0,w*.26,.22+k*.035,.44,['#b28a5c','#8f7350','#3a3f46','#5b6470','#a8a49a'][k%5])}
 }
}
const roadCase=(pen:Pens,s:Spot,w:number,h:number,tone:Tone='#1d1f23')=>{box(pen.plain,s,0,.14,0,w,h,.75,tone);for(const y of [.14,.14+h-.05])box(pen.steel,s,0,y,0,w+.02,.05,.77,metal);for(const x of [-1,1])for(const z of [-.28,.28])box(pen.steel,s,x*(w/2-.1),0,z,.06,.14,.1,dark)}
function disc(pen:Pens,s:Spot,r:number,a:Tone,b:Tone){
 const y=.018
 for(const [k,tone,lift] of [[r,a,0],[r*.9,b,.004],[r*.84,a,.008]] as const)pen.plain.rod(up(s.p,y-.006+lift),up(s.p,y+lift),k,tone,32)
}
/** A wall to wall counter for a washroom, with basins and a mirror. */
function basins(pen:Pens,s:Spot){box(pen.plain,s,0,.78,0,1,.08,.52,'#d9d6cd');pen.plain.rod(where(s,0,.862,.02),where(s,0,.872,.02),.19,'#f7f6f2',12);box(pen.steel,s,0,.86,-.18,.04,.16,.04,metal);box(pen.glass,s,0,1.15,-.24,.9,.85,.02,'#c9d6da')}

type Furnish=(pen:Pens,h:Hall)=>void
const grid=(h:Hall,pitch:number,deep:number,edge:number,from=edge):[number,number][]=>{
 const out:[number,number][]=[],rows=Math.max(1,Math.floor((h.deep-edge-from)/deep)+1)
 for(let j=0;j<rows;j++){
  const v=rows===1?h.deep/2:from+(h.deep-from-edge)*j/(rows-1),w=h.wide(v),n=Math.max(1,Math.floor((w-2*edge)/pitch)+1)
  for(let i=0;i<n;i++)out.push([n===1?.5:(edge+(w-2*edge)*i/(n-1))/w,v])
 }
 return out
}
export const furnish:Record<CroftRoom['kind'],Furnish>={
 lockers(pen,h){
  const [main,accent]=h.room.colors??['#3b4048','#8c939b'],w=h.wide(h.deep/2),body=h.room.name==='LAKERS'?'#8a5a33':'#3c3f45'
  let n=0
  if(h.room.name==='LAKERS'){
   // The home room is an oval, with a place for each player on the line of it and the door at one side.
   const a=w/2-.55,b=h.deep/2-.5,total=720,p=Array.from({length:total+1},(_,i)=>{const t=i/total*Math.PI*2;return[a*Math.sin(t),-b*Math.cos(t)] as const})
   let run=0
   const at=[0];for(let i=1;i<=total;i++){run+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);at.push(run)}
   const gap=1.5,count=Math.floor((run-2*gap)/1.02),pitch=(run-2*gap)/count
   for(let i=0;i<count;i++){
    const s=gap+(i+.5)*pitch,j=at.findIndex(x=>x>=s),[x,z]=p[j],t=j/total*Math.PI*2
    const base=h.spot(.5,h.deep/2),nx=Math.sin(t)/a,nz=-Math.cos(t)/b,k=Math.hypot(nx,nz)
    // Out from the middle is away from the front of the place.
    const c=where(base,-x,0,-z),n=V((base.t.x*nx+base.n.x*nz)/k,0,(base.t.z*nx+base.n.z*nz)/k),own:Spot={p:c,n,t:V(n.z,0,-n.x)}
    locker(pen,own,pitch,body,main,accent,i);box(pen.plain,own,0,2.4,-.28,pitch+.1,h.room.height-2.4,.06,main)
   }
  }else for(const wall of ['left','back','right'] as const)for(const s of h.along(wall,1.02,.34,.75))locker(pen,s,1.02,body,main,accent,n++)
  disc(pen,h.spot(.5,h.deep*.5),1.9,main,accent)
  words(pen,turned(h.spot(.5,h.deep*.5),0),'NAME '+h.room.name,0,h.room.height-.34,0,.4,w*.4)
  if(h.room.name!=='LAKERS')for(const s of h.along('front',2.6,.12,1.2).slice(0,2))tv(pen,s,0,1.75,.02,1.5)
  for(const f of [.3,.7]){const s=h.spot(f,h.deep*.5);box(pen.plain,s,0,0,0,.9,.46,.9,shade(main,.8),main)}
 },
 training(pen,h){
  const [main]=h.room.colors??['#2f5d8c'],rows=grid(h,2.1,2.9,1.9,2.6)
  for(const s of h.along('back',1.2,.33,.8))counter(pen,s,1.2,white,'#50565e')
  for(const [f,v] of rows.slice(0,8))if(v<h.deep-2)bed(pen,h.spot(f,v),main)
  for(const s of h.along('left',2.4,1,2.6).slice(0,2)){pen.steel.rod(s.p,up(s.p,.85),.85,'#c9cdd1',20);pen.plain.rod(up(s.p,.85),up(s.p,.86),.78,'#7fb8c9',20)}
  for(const s of h.along('right',2.2,.12,1.4).slice(0,1))tv(pen,s,0,1.7,.02,1.3)
 },
 weights(pen,h){
  for(const [i,s] of h.along('back',1.7,.7,1).entries()){
   for(const x of [-.6,.6])for(const z of [-.5,.5])box(pen.steel,s,x,0,z,.08,2.3,.08,i%2?'#2a2d33':'#5a3b86')
   box(pen.steel,s,0,2.25,0,1.28,.07,1.08,dark);pen.steel.rod(where(s,-1,1.25,.3),where(s,1,1.25,.3),.025,metal,6)
   for(const x of [-.78,.78])pen.plain.rod(where(s,x-.05,1.25,.3),where(s,x+.05,1.25,.3),.22,'#17181b',12)
   box(pen.plain,s,0,.38,.35,.32,.08,1.1,'#17181b');box(pen.steel,s,0,0,.35,.1,.38,.9,dark)
  }
  for(const s of h.along('left',2.2,.35,1.2)){for(const y of [.35,.75,1.1]){box(pen.steel,s,0,y,-.05,2,.05,.45,dark);for(let i=0;i<7;i++)pen.plain.rod(where(s,-.84+i*.28,y+.13,-.2),where(s,-.84+i*.28,y+.13,.12),.08,'#1d1f23',6)}for(const x of [-.95,.95])box(pen.steel,s,x,0,-.05,.06,1.1,.45,dark)}
  for(const s of h.along('right',1.15,1,1.5)){box(pen.plain,s,0,.08,0,.78,.14,1.7,'#202226');box(pen.steel,s,0,1.15,-.72,.7,.3,.06,dark);for(const x of [-.36,.36])box(pen.steel,s,x,.2,-.7,.05,1,.06,metal)}
  for(const s of h.along('front',2.4,.06,1.3)){box(pen.glass,s,0,.3,0,2.2,1.9,.02,'#c9d6da')}
 },
 lounge(pen,h){
  for(const [i,[f,v]] of grid(h,4.4,4.2,2.4,3.6).entries()){
   const s=h.spot(f,v)
   if(i%2)table(pen,s,.55,.74,wood,4,'#6b4d8d');else{sofa(pen,moved(s,0,-.95),2.1,'#5b6470');sofa(pen,turned(moved(s,0,.95),Math.PI),2.1,'#5b6470');box(pen.plain,s,0,0,0,1.1,.38,.55,wood)}
  }
  for(const s of h.along('back',1.3,.33,.9).slice(0,4))counter(pen,s,1.3,wood,white)
  for(const s of h.along('left',2.6,.12,1.6).slice(0,1))tv(pen,s,0,1.7,.02,1.7)
 },
 club(pen,h){
  const bar=h.along('back',1.2,1.6,5)
  for(const s of bar){box(pen.plain,s,0,0,0,1.21,1.06,.5,'#3a2a1f');box(pen.plain,s,0,1.06,.06,1.21,.05,.72,'#d8d2c4');box(pen.lamps,s,0,.98,.27,1.21,.03,.02,'#ffcf87');const q=where(s,0,0,.75);pen.steel.rod(q,up(q,.72),.03,dark,5);pen.plain.rod(up(q,.72),up(q,.78),.19,'#6d4427',8)}
  for(const [i,s] of bar.entries()){box(pen.plain,s,0,0,-1.32,1.2,.95,.45,'#3a2a1f');for(const y of [1.35,1.75,2.15]){box(pen.plain,s,0,y,-1.4,1.16,.03,.26,'#7a5a3d');for(let j=0;j<6;j++)pen.plain.rod(where(s,-.45+j*.18,y+.03,-1.4),where(s,-.45+j*.18,y+.26,-1.4),.035,['#7b3f1d','#2f5b3a','#c8b27a','#8c2f2f','#3b4f74'][(i+j)%5],6)}if(i%4===2)tv(pen,s,0,2.62,-1.25,.95)}
  for(const [i,[f,v]] of grid(h,3.3,3,2.4,3.4).entries()){
   if(v>h.deep-4.2)continue
   const s=h.spot(f,v,i*.7)
   if(i%3===1){sofa(pen,moved(s,0,-.9),1.9,'#4f2683');sofa(pen,turned(moved(s,0,.9),Math.PI),1.9,'#4f2683');box(pen.plain,s,0,0,0,.9,.36,.5,'#d8d2c4')}else table(pen,s,i%3?.34:.5,i%3?1.05:.74,'#d8d2c4',i%3?3:4,'#7a4c2b')
   const c=up(s.p,h.room.height-.75);pen.steel.rod(c,up(s.p,h.room.height),.012,dark,4);pen.lamps.rod(up(c,-.2),c,.2,'#ffdca0',10,.07)
  }
 },
 suite(pen,h){
  const w=h.wide(h.deep/2)
  for(const s of h.along('back',1.2,.33,.5))counter(pen,s,1.2,'#3a2a1f','#d8d2c4')
  for(const s of h.along('right',2.3,.5,1.5).slice(0,2))sofa(pen,s,2.1,'#3f4450')
  for(const s of h.along('left',2.4,.08,2.6).slice(0,1))tv(pen,s,0,1.65,.02,1.7)
  table(pen,h.spot(.5,h.deep*.5),.5,.74,'#d8d2c4',4,'#7a4c2b')
  // A rail to stand at looks through the window on to the corridor.
  const s=h.spot(.5,.5);box(pen.plain,s,-w*.12,1.02,-.1,w*.5,.05,.4,'#d8d2c4');for(let i=0;i<4;i++){const q=where(s,-w*.12+(i-1.5)*.75,0,.55);pen.steel.rod(q,up(q,.72),.03,dark,5);pen.plain.rod(up(q,.72),up(q,.78),.19,'#6d4427',8)}
 },
 press(pen,h){
  const look=h.along('right',1,.1,1)
  for(const [i,s] of look.entries())if(i%3===1)tv(pen,s,0,1.85,.02,1.7)
  for(const [i,[f,v]] of grid(h,1.9,1.75,1.3,3).entries()){const s=h.spot(f,v,Math.PI/2);desk(pen,s,1.55,'#c9c3b6');chair(pen,turned(moved(s,-.4,.65),Math.PI));chair(pen,turned(moved(s,.4,.65),Math.PI));if(i%2)box(pen.plain,s,-.3,.76,0,.34,.02,.24,metal)}
  for(const s of h.along('left',1.3,.33,.9).slice(0,5))counter(pen,s,1.3,white,'#50565e')
 },
 interview(pen,h){
  const s=h.spot(.5,h.deep-1.6)
  box(pen.plain,s,0,0,0,h.wide(h.deep-1.6)*.72,.3,2.4,'#24272d');box(pen.plain,s,0,.3,-1.1,5,2.35,.08,'#4f2683')
  for(let i=0;i<5;i++)for(let j=0;j<3;j++)words(pen,s,(i+j)%2?'NAME LAKERS':'NAME KINGS',(i-2)*.98,.75+j*.72,-1.05,.2,.85)
  box(pen.plain,s,0,.3,.15,3,.76,.7,'#17181b');for(const x of [-1,0,1]){chair(pen,{...moved(s,x,-.5),p:where(s,x,.3,-.5)});pen.steel.rod(where(s,x,1.06,.2),where(s,x,1.32,.05),.012,dark,4)}
  for(const [f,v] of grid(h,.85,1.15,1.3,2.6))if(v<h.deep-4.4)chair(pen,h.spot(f,v,Math.PI))
  for(const f of [.25,.5,.75]){const c=h.spot(f,2,Math.PI),q=up(c.p,1.45);for(let i=0;i<3;i++){const a=turned(c,i*2.1);pen.steel.rod(where(a,0,0,.45),q,.02,dark,5)}box(pen.plain,c,0,1.45,0,.22,.26,.5,'#17181b')}
 },
 control(pen,h){
  const wall=h.along('back',1.25,.12,.7)
  for(const s of wall)for(const y of [1.25,1.98])tv(pen,s,0,y,.02,1.15)
  for(const v of [h.deep*.72,h.deep*.5,h.deep*.28]){const w=h.wide(v),n=Math.floor((w-2)/1.6);for(let i=0;i<n;i++){const s=h.spot((1+(w-2)*(i+.5)/n)/w,v);desk(pen,s,1.55,'#3a3f46');const o=turned(s,0);for(const x of [-.38,.38])monitor(pen,o,x,-.12);chair(pen,turned(moved(s,0,.7),Math.PI),'#1d1f23')}}
 },
 office(pen,h){
  for(const [f,v] of grid(h,2.5,2.7,1.5,2.9)){const s=h.spot(f,v);desk(pen,s,1.6);monitor(pen,s,0,-.1);chair(pen,turned(moved(s,0,.7),Math.PI))}
  for(const s of h.along('back',.9,.25,.6)){box(pen.plain,s,0,0,0,.88,1.3,.45,'#6d737b');for(const y of [.4,.82])box(pen.steel,s,0,y,.23,.3,.03,.02,metal)}
 },
 dressing(pen,h){
  const [main]=h.room.colors??['#6b4d8d']
  for(const s of h.along('left',1.15,.28,1)){box(pen.plain,s,0,.74,0,1.15,.04,.5,white);box(pen.glass,s,0,.95,-.24,.95,.95,.02,'#c9d6da');for(let i=0;i<4;i++)for(const x of [-.53,.53])pen.lamps.box(where(s,x,1.02+i*.27,-.2),.06,.06,.06,'#fff0cf');chair(pen,turned(moved(s,0,.55),Math.PI),main)}
  for(const s of h.along('right',.6,.3,1)){box(pen.plain,s,0,0,0,.58,1.9,.5,shade(main,.85));box(pen.steel,s,.2,.95,.26,.03,.14,.02,metal)}
  for(const s of h.along('back',2.4,.5,.8))sofa(pen,s,2.1,'#5b6470')
  box(pen.plain,h.spot(.5,h.deep*.6),0,0,0,1.4,.02,2,blend(main,'#d9d4ca',.5));box(pen.plain,h.spot(.5,h.deep*.6),0,0,0,.9,.4,.5,wood)
 },
 medical(pen,h){
  for(const s of h.along('left',2.2,1.1,1.6)){bed(pen,turned(s,0),'#8fb3c4');box(pen.plain,s,1.05,.2,-.1,.03,1.9,1.9,'#dfe6e4')}
  for(const s of h.along('back',1.2,.33,.7))counter(pen,s,1.2,white,'#8b9299')
  for(const s of h.along('right',2,.45,1.4).slice(0,3)){desk(pen,s,1.4,white);chair(pen,moved(s,0,.75))}
 },
 kitchen(pen,h){
  const steel='#b9bec3'
  for(const [i,s] of h.along('back',1.1,.4,.6).entries()){box(pen.steel,s,0,0,0,1.06,i%3?.9:1.8,.72,steel);if(i%3){box(pen.plain,s,0,.9,0,.9,.03,.55,dark);box(pen.steel,s,0,2.1,.05,1.1,.45,.95,metal)}else box(pen.plain,s,0,.95,.37,.7,.6,.02,'#17181b')}
  for(const wall of ['left','right'] as const)for(const s of h.along(wall,1.1,.42,1.4)){box(pen.steel,s,0,0,0,1.06,2,.74,'#cfd3d6');box(pen.plain,s,.38,.9,.39,.04,.4,.03,dark)}
  for(const [f,v] of grid(h,3.3,2.5,2.9,2.6))if(v<h.deep-2){const s=h.spot(f,v);box(pen.steel,s,0,.86,0,2,.05,.8,steel);box(pen.steel,s,0,.25,0,1.9,.03,.7,metal);for(const x of [-.93,.93])for(const z of [-.34,.34])box(pen.steel,s,x,0,z,.05,.86,.05,metal);for(let i=0;i<3;i++)box(pen.plain,s,-.6+i*.6,.91,0,.4,.1,.5,['#d8d2c4','#8c939b','#c56a33'][i])}
 },
 laundry(pen,h){
  for(const s of h.along('back',.95,.45,.6)){box(pen.plain,s,0,0,0,.9,1.25,.8,'#dfe2e4');pen.plain.rod(where(s,0,.62,.4),where(s,0,.62,.43),.27,'#3a3f46',14);box(pen.plain,s,.2,1.08,.41,.35,.1,.02,dark)}
  for(const f of [.3,.7]){const s=h.spot(f,h.deep*.45);desk(pen,s,2,white);box(pen.plain,s,-.4,.75,0,.5,.25,.4,'#f0b32a');box(pen.plain,s,.4,.75,0,.5,.18,.4,white)}
  for(const s of h.along('left',1.1,.5,1.5)){box(pen.plain,s,0,.15,0,.9,.65,.65,'#3f6f9c');box(pen.steel,s,0,0,0,.8,.15,.5,dark)}
 },
 restroom(pen,h){
  const stalls=h.along('back',1,.8,.3)
  for(const s of stalls){for(const x of [-.49,.49])box(pen.plain,s,x,.15,0,.03,1.85,1.5,'#59616b');box(pen.plain,s,0,.15,.75,.66,1.85,.03,'#59616b');box(pen.plain,s,0,0,-.35,.38,.42,.62,white);box(pen.plain,s,0,.42,-.6,.42,.38,.18,white)}
  for(const wall of ['left','right'] as const)for(const s of h.along(wall,1,.28,1.4).filter((_,i,a)=>i<a.length-1))basins(pen,s)
 },
 store(pen,h){
  const name=h.room.name
  for(const [i,s] of h.along('back',2.1,.4,.5).entries()){
   if(name==='COURT STORE'){for(let j=0;j<9;j++)box(pen.plain,s,0,.14+j*.13,.3,1.9,.09,1.15,j%2?'#c8935a':'#b9824a');box(pen.steel,s,0,0,.3,1.9,.14,1.1,dark)}
   else if(name==='CHAIR STORE'){for(let j=0;j<11;j++)box(pen.plain,s,-.85+j*.17,.16,.1,.05,1.05,.85,'#26282d');box(pen.steel,s,0,0,.1,2,.16,.9,'#3b5f93')}
   else rack(pen,s,2,i+name.length)
  }
  for(const wall of ['left','right'] as const)for(const [i,s] of h.along(wall,1.5,.5,1.6).entries())if(name==='MUSIC STORE'||name==='CAMERA STORE'||name==='RIGGING STORE')roadCase(pen,s,1.2,i%2?.7:1.15,i%3?'#1d1f23':'#3b4a63');else box(pen.plain,s,0,0,0,1.1,.9+.3*(i%2),.8,'#9a7b52')
 },
 plant(pen,h){
  for(const [i,s] of h.along('back',3.1,1.2,.8).entries()){
   const a=where(s,-1.2,.95,0),b=where(s,1.2,.95,0);pen.plain.rod(a,b,.55,i%2?'#4d7f93':'#5f8a6a',18);for(const x of [-.8,.8])box(pen.steel,s,x,0,0,.16,.6,.9,dark)
   box(pen.steel,s,0,1.45,0,.9,.55,.6,'#7b8188');for(const x of [-1,1])pen.steel.rod(where(s,x,1.4,0),where(s,x,h.room.height-.3,0),.09,i%2?'#c9ccce':'#3d7a58',8)
  }
  for(const s of h.along('left',1.1,.35,1.5))box(pen.steel,s,0,.1,0,1,2,.5,'#8b9299')
  // The machine that resurfaces the ice.
  const s=h.spot(.62,h.deep*.4,Math.PI/2)
  box(pen.plain,s,0,.45,.35,2,1.15,2.2,'#e9ebee');box(pen.plain,s,0,.45,-1.1,2,.85,.9,'#e9ebee');box(pen.plain,s,0,.2,-1.75,2.1,.55,.5,'#2b62a8');box(pen.plain,s,0,1.3,-1.05,.5,.5,.5,dark)
  for(const x of [-.95,.95])for(const z of [-.9,1])pen.plain.rod(where(s,x-.14,.42,z),where(s,x+.14,.42,z),.42,'#17181b',14)
 },
 marshalling(pen,h){
  // Roller doors for the trucks along the far wall. Two stand open on a trailer backed up to them.
  const bays=h.along('back',4.1,.05,1.2)
  for(const [i,s] of bays.entries()){
   const open=i%4===1
   box(pen.steel,s,0,3.1,.14,3.6,.45,.4,'#7b8188');for(const x of [-1,1])box(pen.plain,s,x*1.75,0,.1,.18,3.1,.2,'#f0c02a')
   words(pen,s,'DOCK '+(i+1),0,3.33,.36,.3)
   if(open){box(pen.plain,s,0,0,.02,3.3,3.05,.03,'#0e0f11');box(pen.plain,s,0,.02,.05,2.6,2.7,.03,'#d9dbdd');box(pen.plain,s,0,.1,.07,2.4,2.5,.03,'#3a3d42');for(let j=0;j<3;j++)box(pen.plain,s,-.75+j*.75,.12,.12,.66,1+.4*(j%2),.12,'#1d1f23')}
   else for(let j=0;j<10;j++)box(pen.steel,s,0,j*.31,.04,3.3,.3,.06+.02*(j%2),'#aeb4b9')
   for(const x of [-1.2,1.2])box(pen.plain,s,x,.3,.2,.25,.4,.18,'#17181b')
  }
  for(const [i,[f,v]] of grid(h,8,8.5,4.5,5).entries()){
   const s=h.spot(f,v),c=V(s.p.x,s.p.y,s.p.z)
   box(pen.plain,s,0,0,0,.7,h.room.height,.7,'#8e9297');box(pen.plain,s,0,0,0,.74,1.1,.74,'#f0c02a')
   pen.lights.add(up(c,2),.1,0)
   if(i%3===0)for(let j=0;j<4;j++)roadCase(pen,moved(s,1.6+(j%2)*1.35,(j>1?1:0)*.95-.4),1.2,j%3?1.1:.7,j%2?'#1d1f23':'#3b4a63')
   else if(i%3===1)for(let j=0;j<2;j++){const k=moved(s,1.8+j*1.5,.2);box(pen.plain,k,0,0,0,1.2,.14,1,'#a98556');for(let y=0;y<3;y++)box(pen.plain,k,0,.14+y*.36,0,1.1,.34,.9,y%2?'#b28a5c':'#c19a6b')}
  }
  // A fork-lift stands by the doors.
  const s=h.spot(.5,h.deep*.62,.5)
  box(pen.plain,s,0,.3,-.3,1.1,.75,1.7,'#e0a11b');box(pen.plain,s,0,1.05,-.85,1.05,.35,.6,'#17181b');for(const x of [-.5,.5]){box(pen.steel,s,x*.75,0,.72,.1,2.1,.12,dark);box(pen.steel,s,x*.6,.08,1.3,.12,.05,1.1,metal);for(const z of [-.85,.35])pen.plain.rod(where(s,x-.1,.3,z),where(s,x+.1,.3,z),.3,'#17181b',12);box(pen.steel,s,x,1.05,-.9,.06,1.1,.06,dark);box(pen.steel,s,x,1.05,.35,.06,1.1,.06,dark)}
  box(pen.steel,s,0,2.13,-.28,1.15,.06,1.4,dark)
 },
}
/** What a room is finished in: its floor, its walls up to a dado and over it, its ceiling, and the tone of its light. */
export type Trim={floor:Skin;ground:Tone;wall:Tone;dado:Tone;skin:Skin;ceiling:Tone;light:Tone}
export function trimOf(r:CroftRoom):Trim{
 const [main,accent]=r.colors??['#5b6470','#8c939b'],warm='#ffe9c8',cool='#f2f5ff'
 switch(r.kind){
  case 'lockers':return{floor:'paint',ground:blend(main,'#55585f',.3),wall:blend(main,white,.12),dado:main,skin:'paint',ceiling:'#dcd9d2',light:warm}
  case 'club':case 'suite':return{floor:'boards',ground:'#8a6a48',wall:'#4a3d33',dado:'#33291f',skin:'timber',ceiling:'#2c2a28',light:'#ffdcae'}
  case 'lounge':case 'dressing':return{floor:'paint',ground:'#6c6f78',wall:'#d9d3c8',dado:'#b9b0a2',skin:'paint',ceiling:'#e6e3dc',light:warm}
  case 'weights':return{floor:'paint',ground:'#2c2e33',wall:white,dado:'#3b4048',skin:'paint',ceiling:'#cfd1d2',light:cool}
  case 'training':case 'medical':return{floor:'paint',ground:'#b9bfc2',wall:'#e9eae7',dado:'#a9bcc4',skin:'paint',ceiling:'#eceae6',light:cool}
  case 'kitchen':case 'restroom':case 'laundry':return{floor:'tile',ground:'#a7a49c',wall:'#e7e5de',dado:'#d3d1c8',skin:'tile',ceiling:'#eceae6',light:cool}
  case 'press':case 'interview':case 'office':case 'control':return{floor:'paint',ground:'#4f545c',wall:'#d6d5d0',dado:shade(accent,.9),skin:'paint',ceiling:'#dcdad4',light:r.kind==='control'?'#cfdcf5':cool}
  default:return{floor:'slab',ground:'#a19e97',wall:'#c9c7c0',dado:'#8a8e92',skin:'block',ceiling:'#8b8d8f',light:cool}
 }
}
