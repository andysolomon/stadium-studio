import {CanvasTexture,SRGBColorSpace} from 'three'
import type {Context} from './types'
import {rgb} from './surface'

export function paintCanvas(width:number,height:number,draw:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas')
 canvas.width=Math.ceil(width);canvas.height=Math.ceil(height)
 const c=canvas.getContext('2d')!
 draw(c)
 const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;t.anisotropy=8
 return t
}
const tone=(color:string,s:number)=>'#'+rgb(color).clone().multiplyScalar(s).getHexString()
function pitchLines(c:CanvasRenderingContext2D,L:number,W:number){
 const z=L/2,x=W/2
 c.strokeRect(-z,-x,L,W)
 c.beginPath();c.moveTo(0,-x);c.lineTo(0,x);c.stroke()
 c.beginPath();c.arc(0,0,9.15,0,Math.PI*2);c.stroke()
 c.beginPath();c.arc(0,0,.19,0,Math.PI*2);c.fill()
 for(const side of [-1,1]){
 c.save();c.scale(side,1)
 c.strokeRect(z-16.5,-20.16,16.5,40.32)
 c.strokeRect(z-5.5,-9.16,5.5,18.32)
 c.beginPath();c.arc(z-11,0,.19,0,Math.PI*2);c.fill()
 c.beginPath();c.arc(z-11,0,9.15,Math.PI*.705,Math.PI*1.295);c.stroke()
 for(const sign of [-1,1]){
 c.beginPath();c.arc(z,sign*x,1,sign===1?Math.PI:Math.PI/2,sign===1?Math.PI*1.5:Math.PI);c.stroke()
 }
 c.restore()
 }
}
function football(c:CanvasRenderingContext2D,brand:string,title:string){
 const z=60*.9144,x=80*.3048,yard=.9144
 c.fillStyle=brand
 for(const sign of [-1,1]){
 c.save();c.scale(sign,sign)
 c.fillRect(50*yard,-x,10*yard,2*x)
 c.fillStyle='#fff7e9'
 c.translate(55*yard,0);c.rotate(-Math.PI/2)
 c.font='900 5.4px Inter, sans-serif';c.textAlign='center';c.textBaseline='middle'
 c.fillText(title.toUpperCase(),0,0,x*1.82)
 c.restore()
 }
 c.lineWidth=.24;c.strokeRect(-z,-x,2*z,2*x)
 c.fillStyle='#fffdfa'
 for(let i=-50;i<=50;i++){
 c.lineWidth=i%5===0?.13:.09
 if(i%5===0){c.beginPath();c.moveTo(i*yard,-x);c.lineTo(i*yard,x);c.stroke()}
 else for(const sign of [-1,1])for(const v of [2.83,x-.85]){
 c.beginPath();c.moveTo(i*yard,sign*v);c.lineTo(i*yard,sign*(v+.63));c.stroke()
 }
 if(i%10===0&&Math.abs(i)<50){
 c.font='700 1.95px Inter, sans-serif'
 for(const sign of [-1,1]){
 c.save();c.scale(sign,sign)
 const label=String(50-Math.abs(i))
 c.fillText(label[0],i*yard-1.16,x-6)
 c.fillText(label[1],i*yard+1.16,x-6)
 c.restore()
 }
 }
 }
 for(const sign of [-1,1]){
 c.lineWidth=.09
 c.strokeRect(-25*yard,sign*(x+1.3),50*yard,sign*1.85)
 }
}
function sportsCourt(c:CanvasRenderingContext2D,kind:string,L:number,W:number,brand:string){
 const z=L/2,x=W/2
 const circle=(u:number,v:number,r:number)=>{c.beginPath();c.arc(u,v,r,0,Math.PI*2);c.stroke()}
 const line=(a:number,b:number,d:number,e:number)=>{c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke()}
 c.lineWidth=.07
 if(kind.startsWith('Basketball')){
 c.strokeStyle='#272c30';c.strokeRect(-z,-x,L,W);circle(0,0,1.81);line(0,-x,0,x)
 for(const s of [-1,1]){
 c.save();c.scale(s,1)
 c.fillStyle=brand;c.fillRect(z-5.8,-2.43,5.8,4.86);c.strokeRect(z-5.8,-2.43,5.8,4.86)
 circle(z-5.8,0,1.8)
 const r=kind.endsWith('NBA')?7.24:6.75
 const corner=Math.min(r-.15,x-.91)
 const d=Math.asin(corner/r)
 c.beginPath();c.moveTo(z,corner);c.lineTo(z-1.575-Math.sqrt(r*r-corner*corner),corner)
 c.arc(z-1.575,0,r,Math.PI-d,Math.PI+d);c.lineTo(z,-corner);c.stroke()
 c.strokeStyle='#fffdfa'
 c.beginPath();c.arc(z-1.575,0,1.22,Math.PI/2,Math.PI*1.5);c.stroke()
 c.restore()
 }
 }else if(kind==='Ice hockey'){
 c.lineWidth=.21;c.strokeStyle='#b1484a';line(0,-x,0,x);circle(0,0,4.57)
 for(const s of [-1,1]){
 c.strokeStyle='#4466aa';line(7.6*s,-x,7.6*s,x);c.strokeStyle='#bd4e55'
 c.lineWidth=.08;line((z-3.35)*s,-x,(z-3.35)*s,x)
 for(const g of [-1,1]){circle(20*s,6.7*g,4.57);circle(20*s,6.7*g,.46);circle(5.7*s,6.7*g,.31)}
 }
 }else if(kind==='Tennis'){
 c.strokeRect(-z,-x,L,W);c.strokeRect(-z,-4.115,L,8.23);c.strokeRect(-6.4,-4.115,12.8,8.23);line(-6.4,0,6.4,0)
 }else if(kind==='Boxing')c.strokeRect(-z,-x,L,W)
 else if(kind==='Custom')c.strokeRect(-z,-x,L,W)
}
export function fieldTexture(ctx:Context,fieldL:number,fieldW:number){
 const {p,l,q}=ctx,f=p.sport,ev=l.event,{kind}=f
 const L=ev.surfaceLength,W=ev.surfaceWidth,ts=ev.trackScale
 const scale=Math.min((q===2?4096:q?3072:1536)/fieldL,(q===2?4096:2048)/fieldW)
 return paintCanvas(fieldL*scale,fieldW*scale,c=>{
 c.translate(c.canvas.width*.5,c.canvas.height*.5)
 c.scale(c.canvas.width/fieldL,c.canvas.height/fieldW)
 const track=kind==='Athletics',green=track||kind==='American football'||kind==='Soccer'
 const ice=kind==='Ice hockey'
 const basketball=kind.startsWith('Basketball')
 c.textAlign='center';c.textBaseline='middle'
 if(track||ice){
 c.beginPath();c.roundRect(-fieldL/2,-fieldW/2,fieldL,fieldW,track?fieldW/2:Math.min(8.53,fieldW*.42))
 c.clip()
 }
 c.fillStyle=green?tone(f.color,.76):ice?f.color:basketball?p.equipment.brand:tone(f.color,.62)
 c.fillRect(-fieldL/2,-fieldW/2,fieldL,fieldW)
 if(track){
 c.fillStyle='#af5944'
 c.beginPath();c.roundRect(-92*ts,-42*ts,184*ts,84*ts,42*ts);c.fill()
 c.lineWidth=.066*ts;c.strokeStyle='#f8efd9'
 for(let i=0;i<=8;i++){const d=i*1.22*ts;c.beginPath();c.roundRect(-92*ts+d,-42*ts+d,(184-2*i*1.22)*ts,(84-2*i*1.22)*ts,(42-i*1.22)*ts);c.stroke()}
 c.fillStyle=f.color;c.beginPath();c.roundRect(-82.2*ts,-32.2*ts,164.4*ts,64.4*ts,32.2*ts);c.fill()
 c.save();c.scale(.89,.87)
 }
 c.fillStyle=f.color
 c.fillRect(-L/2,-W/2,L,W)
 if(f.stripes&&green){
 const count=kind==='American football'?24:18
 for(let i=0;i<count;i++){
 c.fillStyle=tone(f.color,i%2?.868:1.06)
 c.fillRect(-L/2+i*L/count,-W/2,L/count+.02,W)
 }
 }
 if(q&&(green||basketball)){
 let k=p.seed
 const next=()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)
 if(green)for(let i=0;i<55000;i++){
 c.fillStyle=next()>.52?'#ffffff0c':'#08210f12';c.fillRect((next()-.5)*L,(next()-.5)*W,.14+.22*next(),.042+next()*.12)
 }
 else for(let i=0;i<120;i++)for(let j=0;j<18;j++){
 c.fillStyle=next()<.5?'#ffebcc24':'#94472017'
 c.fillRect(-L/2+(j+next()*.5)*L/18,-W/2+i*W/120,L/18,W/120)
 }
 }
 c.lineWidth=.145;c.strokeStyle=c.fillStyle='#fffef5'
 if(f.lines){
 if(kind==='Soccer'||track){
 c.save();c.scale(L/105,W/68);pitchLines(c,105,68);c.restore()
 }else if(kind==='American football'){
 c.save();c.scale(L/109.728,W/48.768);football(c,p.equipment.brand,p.equipment.name);c.restore()
 }else sportsCourt(c,kind,L,W,p.equipment.brand)
 }
 const logo=ctx.image(f.logo)
 if(logo){const size=Math.min(W,L)*.26;c.drawImage(logo,-size/2,-size/2,size,size)}
 if(track)c.restore()
 })
}
export function signTexture(ctx:Context,kind:'screen'|'advert'|'building'|'flag',label?:string){
 const {p}=ctx,e=p.equipment
 const screen=kind==='screen',flag=kind==='flag'
 const aspect=screen?1.9:flag?1.6:kind==='building'?9:11.5
 const width=ctx.q?1024:512
 return paintCanvas(width,Math.round(width/aspect),c=>{
 const w=c.canvas.width,h=c.canvas.height
 const image=ctx.image(screen?e.screen:kind==='advert'?e.sponsor:e.logo)
 const logo=ctx.image(e.logo)
 const name=(label??e.name).toUpperCase()
 c.fillStyle=e.brand;c.fillRect(0,0,w,h)
 if(image&&(screen||kind==='advert'||flag)){c.drawImage(image,0,0,w,h);return}
 c.fillStyle='#fffdf3';c.textAlign='center';c.textBaseline='middle'
 if(screen){
 c.fillStyle='#0000003d';c.fillRect(0,0,w,h*.22)
 c.fillStyle='#fffdf6';c.font='600 '+h*.097+'px Inter, sans-serif';c.fillText(name,w*.5,h*.12,w*.85)
 c.font='650 '+h*.42+'px Inter, sans-serif';c.fillText('0   –   0',w*.5,h*.52,w*.86)
 c.font='600 '+h*.076+'px Inter, sans-serif'
 c.fillText('HOME',w*.215,h*.83);c.fillText('00:00',w*.5,h*.83);c.fillText('AWAY',w*.78,h*.83)
 }else if(flag){
 c.font='900 '+h*.66+'px Inter, sans-serif';c.fillText(name[0]||'',w*.5,h*.56)
 }else{
 if(logo)c.drawImage(logo,h*.46,h*.12,h*.76,h*.76)
 c.font='700 '+h*.6+'px Inter, sans-serif'
 if('letterSpacing'in c)c.letterSpacing=h*.063+'px'
 c.fillText(name,w*.5+(logo?h*.38:0),h*.535,w-(logo?2.4:1.15)*h)
 }
 })
}
export function stageScreenTexture(ctx:Context){
 const {p,q}=ctx,e=p.equipment
 const width=q?1024:512,height=Math.round(width/2.2)
 return paintCanvas(width,height,c=>{
 const img=ctx.image(e.screen)
 if(img){c.drawImage(img,0,0,width,height);return}
 const grad=c.createLinearGradient(0,0,width,height)
 grad.addColorStop(0,'#121822');grad.addColorStop(.5,e.brand);grad.addColorStop(1,'#181c28')
 c.fillStyle=grad;c.fillRect(0,0,width,height)
 for(let i=0;i<5;i++){
  const x=width*(.12+i*.19),g=c.createRadialGradient(x,height*.15,4,x,height*.65,width*.22)
  g.addColorStop(0,'rgba(255,244,218,0.28)');g.addColorStop(1,'rgba(255,244,218,0)')
  c.fillStyle=g;c.fillRect(0,0,width,height)
 }
 c.fillStyle='rgba(255,255,255,0.08)'
 for(let i=0;i<28;i++){
  const hBar=height*(.12+.22*Math.abs(Math.sin(i*.62+1.2)))
  c.fillRect(width*(.04+i*.033),height-hBar-height*.06,width*.02,hBar)
 }
 c.fillStyle='#fffdf6';c.textAlign='center';c.textBaseline='middle'
 c.font='700 '+Math.round(height*.22)+'px Inter, sans-serif'
 c.fillText((e.name||p.name).toUpperCase(),width*.5,height*.44,width*.82)
 c.fillStyle='rgba(255,248,232,0.72)';c.font='600 '+Math.round(height*.085)+'px Inter, sans-serif'
 c.fillText('LIVE IN CONCERT',width*.5,height*.66,width*.7)
 })
}

