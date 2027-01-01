/**
 * What fills Crypto.com Arena above its seats and at its two ends: the steel, the catwalks and the lights under the roof,
 * the screens and the banners that hang from it, and the club and the terrace that take the place of seats at the +Z end.
 * Sizes that were published are followed. The rest is set out from photographs. See docs/surveys.md.
 */
import {arena,honours} from '../survey/crypto'
import {topEdge,zoneFor} from '../engine/layout'
import {arc,atDistance,distanceAt,flat,level,sample,shifted} from '../engine/plan'
import {suiteFront,suiteStorey} from '../engine/suite-section'
import {paintCanvas} from './canvas'
import {sectionName} from './naming'
import {boardTexture} from './textures'
import {Parts,type Context,type Part} from './types'
import {Surface,Sweep,V,add,mix,radial,shade,up,type V as Vec} from './surface'
import type {Kit} from './landmarks'

const steel='#2b2e33',duct='#2a2d31',lamp='#f7f4ea'
/** A truss between two points, `deep` metres tall, drawn as two chords and a zigzag. */
function truss(s:Surface,a:Vec,b:Vec,deep:(f:number)=>number,bays:number,w:number,web:boolean){
 const under=(f:number)=>{const p=mix(a,b,f);return V(p.x,p.y-deep(f),p.z)}
 for(let i=0;i<bays;i++){
  const f=i/bays,g=(i+1)/bays,p=mix(a,b,f),q=mix(a,b,g)
  s.beam(p,q,w,w,steel);s.beam(under(f),under(g),w,w,steel)
  if(web){s.beam(i%2?under(f):p,i%2?q:under(g),w*.62,w*.62,steel);if(i)s.beam(p,under(f),w*.55,w*.55,steel)}
 }
}
/** `at` and `disc` set the round roof out: along its long truss, across it, and how high it is there. */
export function arenaCeiling(k:Kit,at:(u:number,v:number,y:number)=>Vec,disc:(u:number,v:number)=>number,R:number){
 const {ctx,stone,metal,lamps,panels}=k,{l,q}=ctx,n=48,turn=Math.PI*2
 const roof=(u:number,v:number,y=0)=>at(u,v,disc(u,v)+y),edge=(u:number)=>Math.sqrt(Math.max(0,(R-1)**2-u*u))
 // A dark deck hides the underside of the roof.
 for(let i=0;i<n;i++)for(let j=0;j<6;j++){
  const p=(i:number,f:number)=>{const a=i/n*turn;return roof(Math.cos(a)*(R-.6)*f,Math.sin(a)*(R-.6)*f,-1)}
  stone.quad(p(i+1,j/6),p(i+1,(j+1)/6),p(i,(j+1)/6),p(i,j/6),'#141517')
 }
 // The wall behind the last row, up to the roof, all round but for the terrace.
 const axis=Math.atan2(at(1,0,0).z,at(1,0,0).x),high=(p:Vec)=>{const c=Math.cos(axis),s=Math.sin(axis);return disc(p.x*c+p.z*s,-p.x*s+p.z*c)-1}
 for(const z of l.zones){
  const d=z.decks.at(-1),part=l.plan.parts.find(x=>x.key===z.part)!
  if(!d||z.decks.length<3)continue
  for(let i=0;i<32;i++){
   const deg=(part.from+(part.to-part.from)*(i+.5)/32)*180/Math.PI
   if(deg>arena.terrace[0]&&deg<arena.terrace[1])continue
   const [a,b]=[i/32,(i+1)/32].map(t=>radial(topEdge(l.plan,d,t),0,.62))
   stone.quad(b,a,{...a,y:high(a)},{...b,y:high(b)},'#4d5055')
  }
 }
 // One great truss runs the length of the drum, 20 m wide, and lesser ones cross from it to the wall.
 const half=9.75,end=R-3,deep=(f:number)=>4+7.5*(1-(2*f-1)**2)
 for(const v of [-half,half])truss(metal,roof(-end,v,-1.5),roof(end,v,-1.5),deep,22,.62,q>0)
 for(let i=0;i<=22;i++){
  const f=i/22,u=-end+2*end*f,y=disc(u,half)-1.5-deep(f)
  metal.beam(at(u,-half,y),at(u,half,y),.34,.34,steel);metal.beam(roof(u,-half,-1.5),roof(u,half,-1.5),.34,.34,steel)
  if(q&&i<22)metal.beam(at(u,i%2?-half:half,y),at(u+2*end/22,i%2?half:-half,disc(u,half)-1.5-deep((i+1)/22)),.24,.24,steel)
 }
 for(let u=-60;u<=60;u+=12)for(const side of [-1,1]){
  const far=edge(u)-1.2
  if(far>half+8)truss(metal,roof(u,side*half,-1.4),roof(u,side*far,-1.4),f=>3.4-1.2*f,Math.max(4,Math.round((far-half)/4)),.3,q>0)
 }
 if(!q)return
 // Catwalks hang in the trusses, and the lights of the court and the seats run along them in bright lines.
 const walk=(v:number,reach:number,y:number)=>{
  const m=Math.round(2*reach/6)
  for(let i=0;i<m;i++){
   const p=at(-reach+2*reach*i/m,v,y),r=at(-reach+2*reach*(i+1)/m,v,y)
   metal.beam(p,r,1.1,.09,'#30343a')
   for(const s of [-.5,.5]){const o=add(at(0,s,0),V());metal.beam(up(add(p,o),1),up(add(r,o),1),.05,.05,steel)}
   metal.beam(p,{...p,y:disc(-reach+2*reach*i/m,v)-1},.07,.07,steel)
   const lights=Math.round(2*reach/m/1.1)
   for(let j=0;j<lights;j++)lamps.box(up(mix(p,r,(j+.5)/lights),-.3),.62,.22,.62,lamp)
  }
 }
 for(const s of [-1,1]){walk(s*19,27,34);walk(s*33,33,35);walk(s*half*.55,18,31.2)}
 // Two lines of big round ducts.
 for(const s of [-1,1]){
  const reach=46
  for(let i=0;i<10;i++){const u=-reach+2*reach*i/10;metal.rod(at(u,s*26,36.4),at(u+2*reach/10,s*26,36.4),.72,duct,10)}
 }
 // 1,727 solar panels lie in rows on the round roof, either side of the blade.
 let left=1727
 for(let row=0;left>0&&row<60;row++)for(const s of [-1,1]){
  const v=s*(15.5+row*1.45),reach=edge(v)-5,count=Math.min(left,Math.floor(2*reach/1.72/9)*9)
  for(let i=0;i<count;i+=9){
   const u0=(i-count/2)*1.72,u1=u0+9*1.72-.3,a=v-.5,b=v+.5
   panels.quad(at(u0,b,disc(u0,b)+.28),at(u1,b,disc(u1,b)+.28),at(u1,a,disc(u1,a)+.28),at(u0,a,disc(u0,a)+.28),'#1d2a44')
  }
  left-=Math.max(0,count)
 }
}
/** A sheet that hangs facing the middle of the floor, with its picture on both sides. */
function sheet(s:Surface,at:Vec,w:number,h:number,u0:number,v0:number,u1:number,v1:number){
 const k=Math.hypot(at.x,at.z),nx=-at.x/k,nz=-at.z/k,side=V(-nz*w/2,0,nx*w/2)
 const a=add(at,side),b=add(at,V(-side.x,0,-side.z))
 s.quad(a,b,up(b,h),up(a,h),'#ffffff',u0,v0,u1,v1);s.quad(add(b,V(-nx*.03,0,-nz*.03)),add(a,V(-nx*.03,0,-nz*.03)),up(add(a,V(-nx*.03,0,-nz*.03)),h),up(add(b,V(-nx*.03,0,-nz*.03)),h),'#ffffff',u0,v0,u1,v1)
}
function banners(out:Parts,rig:Surface){
 const b=honours.basketball,h=honours.hockey,cols=12,rows=5,W=170,H=190
 type Cloth={ground:string;ink:string;lines:readonly string[]}
 const gold='#f0b32a',purple='#4f2683',cloths:Cloth[]=[
  ...b.titles.map(y=>({ground:gold,ink:purple,lines:['LAKERS','WORLD','CHAMPIONS',y]})),{ground:gold,ink:purple,lines:['LAKERS','NBA CUP','CHAMPIONS',b.cup]},
  ...b.numbers.map(n=>({ground:gold,ink:purple,lines:['',n]})),
  ...h.titles.map(([t,y])=>({ground:'#e9ebee',ink:'#17181b',lines:['KINGS',t,'CHAMPIONS',y]})),
  ...h.numbers.map(([name,n],i)=>({ground:i===1||i===2?'#f2b53a':'#e9ebee',ink:'#17181b',lines:[name,n]})),
 ]
 const cloth=new Surface(),hang=(i:number,at:Vec,w:number,tall:number)=>{const c=i%cols,r=Math.floor(i/cols);sheet(cloth,at,w,tall,(c+.02)/cols,1-(r+.98)/rows,(c+.98)/cols,1-(r+.02)/rows)}
 /** A place at one end, `x` across and `z` out from the middle. */
 const line=(end:number,x:number,z:number,y:number)=>V(x,y,end*(z-Math.abs(x)*.16))
 // Six strips of three titles hang over the end opposite the club, with the retired numbers in a frame beside them.
 for(let i=0;i<18;i++){const c=i%6,r=Math.floor(i/6);hang(i,line(-1,-13+c*3.3,57,35-r*2.45),2.7,2.35)}
 for(let i=0;i<15;i++){const c=i%5,r=Math.floor(i/5);hang(18+i,line(-1,9.2+c*1.65,56.6,34.7-r*2.2),1.4,1.9)}
 const f=[line(-1,8.1,56.9,29.9),line(-1,16.9,56.9,29.9)];rig.quad(f[0],f[1],up(f[1],7.1),up(f[0],7.1),'#1b1c20');rig.quad(f[1],f[0],up(f[0],7.1),up(f[1],7.1),'#1b1c20')
 for(let i=0;i<6;i++)hang(33+i,line(1,7+i*2.9,57,32.4),2.5,3.3)
 for(let i=0;i<8;i++)hang(39+i,line(1,-25+i*2.9,57,32.4),2.5,3.3)
 const map=paintCanvas(cols*W,rows*H,c=>{
  c.textAlign='center';c.textBaseline='middle'
  for(const [i,x] of cloths.entries()){
   const px=i%cols*W,py=Math.floor(i/cols)*H,short=x.lines.length===2
   c.fillStyle=x.ground;c.fillRect(px,py,W,H);c.strokeStyle=x.ink;c.lineWidth=4;c.strokeRect(px+7,py+7,W-14,H-14);c.fillStyle=x.ink
   for(const [j,t] of x.lines.entries()){
    const big=short?j===1:j===3
    c.font=(big?'900 ':'700 ')+(short&&big?84:big?40:22)+'px Inter, sans-serif'
    c.fillText(t,px+W/2,py+(short?(j?H*.6:H*.2):H*(.19+j*.19)+(big?8:0)),W-26)
   }
  }
 })
 out.emit(cloth,'Championship banners','graphic',{map,cast:false})
}
/** The number of each section, on the padding along the front of the two upper levels and at the head of the lowest one. */
function plaques(ctx:Context,out:Parts){
 const {l}=ctx,list=l.decks.flatMap(d=>d.bySection.flatMap((n,i)=>n?[{d,i,name:sectionName('crypto',d,i)}]:[])),cols=12,rows=Math.ceil(list.length/cols),W=128,H=48,s=new Surface()
 for(const [j,{d,i}] of list.entries()){
  const path=arc(l.plan,d.part,d.front),low=!d.level,row=low?d.back:d.front,q=sample(l.plan,d.part,atDistance(path,path.length*(i+.5)/d.config.sections),row)
  // The lowest level is closed by the padding of the next, so its numbers stand on the wall under that.
  const next=low?zoneFor(l,d.part).decks[1]:undefined,at=next?sample(l.plan,d.part,atDistance(path,path.length*(i+.5)/d.config.sections),next.front):q
  const y=next?at.y-.62:at.y-.2,face={...at,y},a=radial(face,.5,-.155),b=radial(face,-.5,-.155),u=j%cols/cols,v=Math.floor(j/cols),e=.004
  s.quad(up(b,-.19),up(a,-.19),up(a,.19),up(b,.19),'#ffffff',u+e,1-(v+1)/rows+e,u+1/cols-e,1-v/rows-e)
 }
 const map=paintCanvas(cols*W,rows*H,c=>{
  c.textAlign='center';c.textBaseline='middle'
  for(const [j,{d,name}] of list.entries()){const x=j%cols*W,y=Math.floor(j/cols)*H;c.fillStyle=d.level?'#f0b32a':'#1b1c20';c.fillRect(x,y,W,H);c.fillStyle=d.level?'#4f2683':'#f4f1e8';c.font='900 34px Inter, sans-serif';c.fillText(name,x+W/2,y+H/2+2,W-14)}
 })
 out.emit(s,'Section numbers','graphic',{map,cast:false})
}
export function arenaFittings(ctx:Context):Part[]{
 const {l,q}=ctx,out=new Parts({layer:'equipment',target:'equipment'}),rig=new Surface(),screen=new Surface()
 if(l.tiers<3)return[]
 // Two screens 20 by 6.4 m stand over the upper seats either side of the banners.
 for(const s of [-1,1]){
  const at=V(s*40,29.6,-46.5),k=Math.hypot(at.x,at.z),back=V(at.x/k*.35,0,at.z/k*.35)
  const nx=-at.x/k,nz=-at.z/k,a=add(at,V(-nz*10,0,nx*10)),b=add(at,V(nz*10,0,-nx*10))
  screen.quad(a,b,up(b,6.4),up(a,6.4),'#ffffff')
  const c=add(a,back),d=add(b,back);rig.beam(up(mix(c,d,0),3.2),up(mix(c,d,1),3.2),.6,6.9,'#15171a')
  for(const f of [.1,.5,.9])rig.beam(up(mix(c,d,f),6),up(mix(c,d,f),9.5),.12,.12,steel)
 }
 if(q){banners(out,rig);plaques(ctx,out)}
 out.emit(screen,'End screens','graphic',{map:boardTexture(ctx,20/6.4),cast:false})
 out.emit(rig,'Screens and banner frames','metal')
 club(ctx,out);terrace(ctx,out)
 return out.list
}
/** A round table with stools or chairs about it. */
function table(s:Surface,at:Vec,high:boolean,top:string,seat:string){
 const y=high?1.05:.74
 s.rod(at,up(at,y),.05,'#2a2c30',6);s.rod(up(at,y),up(at,y+.04),high?.34:.44,top,12)
 for(let i=0;i<(high?3:4);i++){const a=i*Math.PI*2/(high?3:4)+.5,r=high?.62:.8,c=add(at,V(Math.cos(a)*r,0,Math.sin(a)*r));s.rod(c,up(c,high?.72:.44),.04,'#2a2c30',5);s.rod(up(c,high?.72:.42),up(c,high?.78:.5),.2,seat,8)}
}
/** The club behind the seats at the +Z end, two storeys tall and open to the floor, where the lower floors of suites leave off. */
function club(ctx:Context,out:Parts){
 const {p,l,q}=ctx,a=p.suites
 if(!a.open||!a.enabled)return
 const wood='#6d4c34',tall=suiteStorey(p)*2-.36
 for(const key of ['sw','west','nw'] as const){
  const z=zoneFor(l,key),host=z.decks[a.location]
  if(!host)continue
  const lo=key==='sw'?z.suiteFit?.to??0:0,hi=key==='nw'?z.suiteFit?.from??1:1
  if(hi-lo<.02)continue
  const s=new Sweep(l.plan,key),glow=new Surface(),front=suiteFront(host),back=shifted(front,a.depth+2.4),nose=shifted(front,-a.balcony)
  s.slab(nose,shifted(front,3),.36,{edge:p.structure.concrete,top:'#4b3a30'},lo,hi)
  const upper=shifted(front,3,.5);s.slab(upper,level(back,upper.y0),.5,{edge:'#2a2320',top:'#4b3a30'},lo,hi)
  s.band(level(back,upper.y0),shifted(level(back,front.y0),0,tall),'#3a3034',lo,hi)
  s.trim(shifted(nose,0,1),.07,.06,'#c9b27a',lo,hi);s.band(nose,shifted(nose,0,.96),'#5d6a70',lo,hi)
  const path=arc(l.plan,key,front),from=distanceAt(path,lo),reach=distanceAt(path,hi)-from
  if(!q){out.emit(s,'Club','stone',{part:key,layer:'suites',target:'suites'});continue}
  const at=(x:number,out:number,y=0)=>{const t=atDistance(path,from+x),e=s.at(t,shifted(front,out));return radial({...e,y:front.y0+(out>=3?.5:0)+y},0)}
  for(let x=1.6;x<reach-1;x+=2.5){table(s,at(x,-.5),false,'#e8dfcf','#5b2f86');table(s,at(x+1.1,1.7),false,'#e8dfcf','#5b2f86');if(x%5<2.5)table(s,at(x,4),true,wood,'#c9a24a')}
  // A long bar stands before the back wall, and lit arches lean over it.
  for(let x=2;x+4<reach-2;x+=6){
   const c=at(x,a.depth+.4),d=at(x+4,a.depth+.4);s.beam(up(c,.55),up(d,.55),.6,1.1,wood);s.beam(up(c,1.12),up(d,1.12),.72,.06,'#e9e2d2')
  }
  for(let x=1;x+3.6<reach;x+=4.2){
   const tone=Math.floor(x/4.2)%2?'#ffe08a':'#ff8fd2',w=3.4,y=2.5,f=(u:number,v:number)=>up(at(x+u*w,a.depth+2.2),y+v*2.4)
   for(const [m,n] of [[f(0,0),f(.18,.85)],[f(.18,.85),f(.5,1)],[f(.5,1),f(.9,.8)],[f(.9,.8),f(1,0)],[f(.25,.1),f(.75,.1)],[f(.25,.1),f(.35,.55)],[f(.35,.55),f(.68,.55)],[f(.68,.55),f(.75,.1)]])glow.beam(m,n,.14,.14,tone)
  }
  for(let x=2;x<reach-1;x+=3)glow.box(up(at(x,1),tall-.35),.3,.08,.3,'#ffe6b0')
  out.emit(s,'Club','stone',{part:key,layer:'suites',target:'suites'})
  out.emit(glow,'Club lighting','lamp',{part:key,layer:'suites',target:'suites',cast:false})
 }
}
/** The terrace that stands where the upper deck leaves off, level with the concourse behind it. */
function terrace(ctx:Context,out:Parts){
 const {l,q}=ctx,z=zoneFor(l,'west'),d=z.decks[2],w=d&&l.walks[d.key]
 if(!d||!w)return
 const info=l.plan.parts.find(x=>x.key==='west')!,f=(deg:number)=>(deg*Math.PI/180-info.from)/(info.to-info.from),lo=Math.max(0,f(arena.terrace[0])),hi=Math.min(1,f(arena.terrace[1]))
 const s=new Sweep(l.plan,'west'),glow=new Surface(),front=level(d.front,w.floor),back=flat(Math.min(w.inner.d0+Math.max(0,w.apron),w.outer.d0),w.floor)
 s.slab(front,back,.36,{edge:ctx.p.structure.concrete,top:'#6b5a4b'},lo,hi)
 s.band(shifted(d.front,0,-d.config.thickness),front,shade(ctx.p.structure.concrete,.5),lo,hi)
 s.band(front,shifted(front,.02,1),'#6a7a82',lo,hi);s.trim(shifted(front,0,1.06),.34,.06,'#c9b27a',lo,hi)
 if(q){
  const path=arc(l.plan,'west',front),from=distanceAt(path,lo),reach=distanceAt(path,hi)-from,deep=back.d0-front.d0
  for(let x=2;x<reach-1;x+=2.8)for(const y of [1.9,4.4])if(y<deep-1.6){const e=s.at(atDistance(path,from+x+(y>3?1.3:0)),shifted(front,y));table(s,V(e.x,e.y,e.z),true,'#8a6a48','#26282c')}
  for(let x=2;x<reach-1;x+=5.6){const e=s.at(atDistance(path,from+x),shifted(front,3.2));s.rod(V(e.x,e.y,e.z),V(e.x,e.y+3.3,e.z),.05,'#2a2c30',6);glow.rod(V(e.x,e.y+3.2,e.z),V(e.x,e.y+3.45,e.z),.3,'#ffe3a8',10)}
 }
 out.emit(s,'Terrace','stone',{part:'west',layer:'concourse',target:'concourse'})
 out.emit(glow,'Terrace lamps','lamp',{part:'west',layer:'concourse',target:'concourse',cast:false})
}
