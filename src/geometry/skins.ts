/**
 * The surfaces of the interiors up close: brick, tile, timber, metal and the finishes of a floor. Each is one small
 * picture that repeats, drawn pale so the colour a wall is given comes through it. They are the same for every venue,
 * which is why they live here and not with the signs.
 */
import {RepeatWrapping,type Texture} from 'three'
import type {Look} from '../interiors/look'
import {paintCanvas} from './textures'
import type {Sweep} from './surface'

export const skinKinds=['brick','tile','timber','metal','concrete','paint','slab','polished','terrazzo','paving','checker','boards','acoustic','block'] as const
export type Skin=typeof skinKinds[number]
/** How many metres of wall or floor one picture covers. */
export const skinSize:Record<Skin,number>={brick:1.8,tile:1.2,timber:1.2,metal:1.2,concrete:2.4,paint:3,slab:4.5,polished:5,terrazzo:2.4,paving:2.4,checker:1.8,boards:1.8,acoustic:1.2,block:1.6}
export const wallSkin:Record<Look['walls'],Skin>={Painted:'block',Concrete:'concrete',Open:'paint',Brick:'brick',Tile:'tile',Timber:'timber',Metal:'metal'}
export const floorSkin:Record<Look['flooring'],Skin>={Concrete:'slab',Polished:'polished',Terrazzo:'terrazzo',Paving:'paving',Checker:'checker',Timber:'boards',Lanes:'polished',Route:'slab'}

const side=512
function chance(seed:number){
 let a=seed>>>0
 return()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
}
const grey=(x:number)=>{const v=Math.round(Math.max(0,Math.min(1,x))*255);return`rgb(${v},${v},${v})`}
/** Soft clouds of light and dark, carried round the edges so the picture repeats without a seam. */
function clouds(c:CanvasRenderingContext2D,r:()=>number,n:number,size:number,strength:number){
 for(let i=0;i<n;i++){
  const x=r()*side,y=r()*side,s=size*(.4+r()),tone=r()<.5?'0,0,0':'255,255,255'
  for(const dx of [-side,0,side])for(const dy of [-side,0,side]){
   if(x+dx+s<0||x+dx-s>side||y+dy+s<0||y+dy-s>side)continue
   const g=c.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,s);g.addColorStop(0,`rgba(${tone},${strength})`);g.addColorStop(1,`rgba(${tone},0)`)
   c.fillStyle=g;c.fillRect(x+dx-s,y+dy-s,2*s,2*s)
  }
 }
}
function specks(c:CanvasRenderingContext2D,r:()=>number,n:number,size:number,tones:string[]){
 for(let i=0;i<n;i++){const s=size*(.3+r());c.fillStyle=tones[Math.floor(r()*tones.length)];c.beginPath();c.ellipse(r()*side,r()*side,s,s*(.5+r()*.5),r()*3,0,Math.PI*2);c.fill()}
}
/** Units laid in courses, each a little lighter or darker than the next, over a joint. `shift` is how far each course steps on. */
function courses(c:CanvasRenderingContext2D,cols:number,rows:number,joint:number,ground:number,shift:(row:number)=>number,tone:()=>number,edge=0){
 c.fillStyle=grey(ground);c.fillRect(0,0,side,side)
 const w=side/cols,h=side/rows
 for(let j=0;j<rows;j++)for(let i=-1;i<=cols;i++){
  const x=(i+shift(j))*w,y=j*h
  if(i===cols&&shift(j)<.001||i===-1&&shift(j)<.001)continue
  // The unit cut by the edge of the picture is the same one on both sides.
  const t=i===-1?undefined:tone()
  c.fillStyle=grey(t??.9);c.fillRect(x+joint/2,y+joint/2,w-joint,h-joint)
  if(edge){c.fillStyle=`rgba(255,255,255,${edge})`;c.fillRect(x+joint/2,y+joint/2,w-joint,2);c.fillStyle=`rgba(0,0,0,${edge})`;c.fillRect(x+joint/2,y+h-joint/2-2,w-joint,2)}
 }
}
const draw:Record<Skin,(c:CanvasRenderingContext2D,r:()=>number)=>void>={
 brick(c,r){courses(c,8,24,3.2,.74,j=>j%2?.5:0,()=>.72+r()*.28,.12);clouds(c,r,16,90,.05)},
 block(c,r){courses(c,4,8,2,.86,j=>j%2?.5:0,()=>.955+r()*.03,.05);clouds(c,r,20,120,.03)},
 tile(c,r){courses(c,8,16,2.6,.7,j=>j%2?.5:0,()=>.93+r()*.07,.2)},
 timber(c,r){
  c.fillStyle=grey(.26);c.fillRect(0,0,side,side)
  const n=12,w=side/n
  for(let i=0;i<n;i++){
   const t=.84+r()*.16,x=i*w+3
   c.fillStyle=grey(t);c.fillRect(x,0,w-6,side);c.fillStyle='rgba(255,255,255,.25)';c.fillRect(x,0,2,side);c.fillStyle='rgba(0,0,0,.22)';c.fillRect(x+w-9,0,3,side)
   for(let k=0;k<7;k++){c.strokeStyle=`rgba(60,30,10,${.04+r()*.08})`;c.lineWidth=1+r()*2;c.beginPath();const a=x+3+r()*(w-12);c.moveTo(a,0);c.lineTo(a,side);c.stroke()}
  }
 },
 boards(c,r){
  const n=12,h=side/n
  for(let j=0;j<n;j++){
   const cut=r()*side
   for(const [x0,x1] of [[0,cut],[cut,side]]){
    c.fillStyle=grey(.8+r()*.2);c.fillRect(x0,j*h,x1-x0,h)
    for(let k=0;k<6;k++){c.fillStyle=`rgba(60,30,10,${.03+r()*.07})`;c.fillRect(x0,j*h+r()*h,x1-x0,1+r()*2)}
   }
   c.fillStyle='rgba(0,0,0,.42)';c.fillRect(0,j*h,side,1.6);c.fillRect(cut,j*h,1.6,h)
  }
 },
 metal(c){
  // Ribbed sheet: each rib catches the light on one side.
  const n=12,w=side/n
  for(let i=0;i<n;i++){const g=c.createLinearGradient(i*w,0,(i+1)*w,0);for(const [at,t] of [[0,.62],[.14,.98],[.42,1],[.56,.8],[.64,.58],[1,.62]])g.addColorStop(at,grey(t));c.fillStyle=g;c.fillRect(i*w,0,w+1,side)}
  c.fillStyle='rgba(0,0,0,.3)';c.fillRect(0,0,side,2)
 },
 concrete(c,r){
  // Cast against ply: a joint round each sheet and the holes its ties left.
  c.fillStyle=grey(.92);c.fillRect(0,0,side,side);clouds(c,r,60,110,.06);specks(c,r,220,1.6,['rgba(0,0,0,.22)','rgba(0,0,0,.12)','rgba(255,255,255,.2)'])
  c.fillStyle='rgba(0,0,0,.34)';c.fillRect(0,0,side,2.5);c.fillRect(0,side/2,side,2.5);c.fillRect(0,0,2.5,side)
  for(const x of [.12,.38,.62,.88])for(const y of [.1,.4,.6,.9]){c.fillStyle='rgba(0,0,0,.38)';c.beginPath();c.arc(x*side,y*side,4.4,0,Math.PI*2);c.fill();c.fillStyle='rgba(255,255,255,.16)';c.beginPath();c.arc(x*side,y*side+2,3.4,0,Math.PI);c.fill()}
 },
 paint(c,r){c.fillStyle=grey(.97);c.fillRect(0,0,side,side);clouds(c,r,30,130,.035)},
 slab(c,r){c.fillStyle=grey(.93);c.fillRect(0,0,side,side);clouds(c,r,80,100,.055);specks(c,r,500,1,['rgba(0,0,0,.13)','rgba(255,255,255,.16)']);c.fillStyle='rgba(0,0,0,.34)';c.fillRect(0,0,side,1.8);c.fillRect(0,0,1.8,side)},
 polished(c,r){c.fillStyle=grey(.93);c.fillRect(0,0,side,side);clouds(c,r,50,150,.05);specks(c,r,2200,1.7,['rgba(0,0,0,.1)','rgba(255,255,255,.26)','rgba(90,60,30,.12)','rgba(0,0,0,.05)'])},
 terrazzo(c,r){c.fillStyle=grey(.94);c.fillRect(0,0,side,side);specks(c,r,2600,4.2,['rgba(60,50,44,.34)','rgba(255,255,255,.6)','rgba(150,110,80,.38)','rgba(120,130,130,.34)','rgba(0,0,0,.1)']);c.fillStyle='rgba(120,90,40,.8)';c.fillRect(0,0,side,2.4);c.fillRect(0,0,2.4,side);c.fillRect(side/2,0,2.4,side);c.fillRect(0,side/2,side,2.4)},
 paving(c,r){courses(c,4,6,3.2,.62,j=>j%2?.5:0,()=>.82+r()*.18,.08);specks(c,r,700,1.2,['rgba(0,0,0,.12)','rgba(255,255,255,.18)'])},
 checker(c,r){const n=4,w=side/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){c.fillStyle=grey((i+j)%2?.97+r()*.03:.5+r()*.04);c.fillRect(i*w,j*w,w,w)}clouds(c,r,20,120,.04);c.fillStyle='rgba(0,0,0,.28)';for(let i=0;i<n;i++){c.fillRect(i*w,0,1.5,side);c.fillRect(0,i*w,side,1.5)}},
 acoustic(c){c.fillStyle=grey(.95);c.fillRect(0,0,side,side);c.fillStyle='rgba(0,0,0,.3)';const n=24,w=side/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){c.beginPath();c.arc((i+.5)*w,(j+.5)*w,3.1,0,Math.PI*2);c.fill()}c.fillStyle='rgba(0,0,0,.45)';c.fillRect(0,0,side,3);c.fillRect(0,0,3,side)},
}
const painted=new Map<Skin,Texture>()
/** The picture of a surface, painted the first time it is asked for and kept. */
export function skinMap(kind:Skin){
 let t=painted.get(kind)
 if(!t){t=paintCanvas(side,side,c=>draw[kind](c,chance(11+skinKinds.indexOf(kind)*7)));t.wrapS=t.wrapT=RepeatWrapping;painted.set(kind,t)}
 return t
}
/** The sheets of each surface a part of the building uses, made as they are asked for. */
export class Cladding{
 readonly sheets=new Map<Skin,Sweep>()
 /** Floors are kept apart from walls: their pictures lie over the ground as laid, and do not turn with the building. */
 readonly floors=new Map<Skin,Sweep>()
 constructor(private make:()=>Sweep){}
 get(kind:Skin){let s=this.sheets.get(kind);if(!s){s=this.make();this.sheets.set(kind,s)}return s}
 floor(kind:Skin){let s=this.floors.get(kind);if(!s){s=this.make();s.world=skinSize[kind];this.floors.set(kind,s)}return s}
 get all():[Skin,Sweep][]{return[...this.sheets,...this.floors]}
}
