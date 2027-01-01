import {Color} from 'three'
import type {EventPlan,RiserBlock} from '../engine/event'
import {enclosed} from '../engine/layout'
import {Surface,V,up,shade} from './surface'
import {Parts,type Context} from './types'
import {stageScreenTexture} from './textures'

const steel='#4f565e',darkSteel='#252a30',truss='#626a73',deckTone='#b8b7b0',canopy='#1f2328',speaker='#191c20',lampTone='#fff0c2'

export function eventFloorSeats(ev:EventPlan,primaryColor:string,secondaryColor:string){
 const count=ev.floorSeats
 const matrices=new Float32Array(count*16),colors=new Float32Array(count*3)
 if(!count)return {matrices,colors,count}
 const c1=new Color(primaryColor),c2=new Color(secondaryColor),flatCol=new Color('#2d353f'),flatAlt=new Color('#36404c'),c3=new Color()
 let idx=0
 for(const r of ev.risers){
  const yaw=Math.atan2(r.fx,r.fz),cs=Math.cos(yaw),sn=Math.sin(yaw)
  const rx=cs,rz=-sn,bx=-r.fx,bz=-r.fz
  const spacing=(r.width-.4)/r.seatsPerRow
  const wScale=Math.min(1.15,spacing/.5)
  for(let row=0;row<r.rows;row++){
   const d=(row+.52)*r.tread,y=r.baseY+row*r.rise
   const col=r.color?c3.set(r.color):r.raked?(row%8===0?c2:c1):(row%2?flatAlt:flatCol)
   for(let k=0;k<r.seatsPerRow;k++){
    const u=-r.width/2+.2+(k+.5)*spacing
    const x=r.x+bx*d+rx*u,z=r.z+bz*d+rz*u
    const j=idx*16
    matrices[j]=cs*wScale;matrices[j+2]=-sn*wScale;matrices[j+5]=1;matrices[j+8]=sn;matrices[j+10]=cs
    matrices[j+12]=x;matrices[j+13]=y;matrices[j+14]=z;matrices[j+15]=1
    col.toArray(colors,idx*3)
    idx++
   }
  }
 }
 return {matrices,colors,count:idx}
}

function riserPt(r:RiserBlock,along:number,back:number,y:number){
 const rx=r.fz,rz=-r.fx,bx=-r.fx,bz=-r.fz
 return V(r.x+bx*back+rx*along,y,r.z+bz*back+rz*along)
}

function buildRisers(deck:Surface,metal:Surface,ev:EventPlan,brand:string,q:number){
 for(const r of ev.risers){
  const hw=r.width/2
  if(!r.raked){
   // Crisp floor seating zone mat border so blocks and egress aisles read cleanly from above
   const a=riserPt(r,-hw,0,.008),b=riserPt(r,hw,0,.008),c=riserPt(r,hw,r.depth,.008),d=riserPt(r,-hw,r.depth,.008)
   deck.quad(a,d,c,b,ev.courtside?'#2b2e32':'#3e444b')
   continue
  }
  const topY=r.baseY+(r.rows-1)*r.rise
  // Stepped riser treads and vertical riser faces
  const step=q?1:Math.max(1,Math.ceil(r.rows/12))
  for(let i=0;i<r.rows;i+=step){
   const next=Math.min(r.rows,i+step)
   const d0=i*r.tread,d1=next*r.tread,y=r.baseY+i*r.rise
   const prevY=i===0?0:r.baseY+(i-step)*r.rise
   const fl=riserPt(r,-hw,d0,y),fr=riserPt(r,hw,d0,y),bl=riserPt(r,-hw,d1,y),br=riserPt(r,hw,d1,y)
   deck.quad(fl,bl,br,fr,deckTone)
   const fl0=riserPt(r,-hw,d0,prevY),fr0=riserPt(r,hw,d0,prevY)
   metal.quad(fl0,fl,fr,fr0,i===0?brand:darkSteel)
  }
  // Rear wall & side cheek panels
  if(r.joined&&!q)continue
  const backL0=riserPt(r,-hw,r.depth,0),backR0=riserPt(r,hw,r.depth,0)
  const backL1=riserPt(r,-hw,r.depth,topY),backR1=riserPt(r,hw,r.depth,topY)
  if(!r.joined)metal.quad(backL0,backR0,backR1,backL1,darkSteel)
  for(const side of [-1,1]){
   const x=side*hw
   const f0=riserPt(r,x,0,0),f1=riserPt(r,x,0,r.baseY),b0=riserPt(r,x,r.depth,0),b1=riserPt(r,x,r.depth,topY)
   if(side>0)metal.quad(f0,b0,b1,f1,steel);else metal.quad(b0,f0,f1,b1,steel)
   // Side safety guardrail
   const rl=riserPt(r,x,0,r.baseY+1.05),rb=riserPt(r,x,r.depth,topY+1.05)
   metal.beam(rl,rb,.05,.05,truss)
   const posts=Math.max(2,Math.round(r.depth/3.5))
   for(let j=0;j<=posts;j++){
    const f=j/posts,py=r.baseY+f*(topY-r.baseY)
    const p=riserPt(r,x,f*r.depth,py)
    metal.beam(p,up(p,1.05),.045,.045,truss)
   }
  }
  if(r.joined)continue
  // Rear guardrail
  metal.beam(up(backL1,1.08),up(backR1,1.08),.06,.06,truss)
  metal.beam(up(backL1,.58),up(backR1,.58),.04,.04,truss)
  const rPosts=Math.max(3,Math.round(r.width/3.5))
  for(let j=0;j<=rPosts;j++){
   const p=riserPt(r,-hw+j/rPosts*r.width,r.depth,topY)
   metal.beam(p,up(p,1.08),.05,.05,truss)
  }
 }
}

function lineArray(metal:Surface,x:number,yTop:number,z:number,dirZ:number,boxes=6,w=1.15){
 // Curved J-array of suspended PA speakers
 for(let i=0;i<boxes;i++){
  const f=i/Math.max(1,boxes-1)
  const y=yTop-i*.46,zz=z-dirZ*f*f*.55
  metal.box(V(x,y,zz),w,.38,.62,i%2?speaker:'#23272c')
 }
}

function trussColumn(metal:Surface,x:number,z:number,y0:number,y1:number,size=.65,q=1){
 const hs=size/2,h=y1-y0
 if(h<=.1)return
 if(!q){metal.box(V(x,y0+h/2,z),size,h,size,truss);return}
 for(const sx of [-1,1])for(const sz of [-1,1]){
  metal.beam(V(x+sx*hs,y0,z+sz*hs),V(x+sx*hs,y1,z+sz*hs),.08,.08,truss)
 }
 const bays=Math.max(2,Math.round(h/1.8))
 for(let i=0;i<bays;i++){
  const a=y0+i/bays*h,b=y0+(i+1)/bays*h
  for(const s of [-1,1]){
   metal.beam(V(x-hs,a,z+s*hs),V(x+hs,b,z+s*hs),.045,.045,truss)
   metal.beam(V(x+s*hs,a,z-hs),V(x+s*hs,b,z+hs),.045,.045,truss)
  }
 }
}

function buildStage(metal:Surface,deck:Surface,screen:Surface,lamps:Surface,ev:EventPlan,brand:string,q:number){
 const st=ev.stage
 if(!st)return
 if(st.kind==='end'){
  const {x,z,w,l,h,roofH,wingsW}=st
  const frontZ=z+l/2,backZ=z-l/2
  // Main elevated stage deck + brand accent fascia strip
  deck.box(V(x,h/2,z),w,h,l,darkSteel)
  deck.box(V(x,h+.04,z),w+.12,.08,l+.12,'#191c20')
  metal.box(V(x,h-.16,frontZ+.06),w,.18,.08,brand)
  // Backstage production riser / load-in deck
  deck.box(V(x,h*.42,backZ-1.4),w*.72,h*.84,2.4,'#2d3238')
  // Side loading stairs
  for(const s of [-1,1]){
   const sx=x+s*(w/2+.9)
   for(let i=0;i<5;i++)deck.box(V(sx,(i+.5)*h/5,z-l*.2+i*.42),1.4,h/5,.42,steel)
  }
  // 4 corner structural stage truss towers + overhead roof frame & weather canopy
  for(const sx of [-1,1])for(const sz of [-1,1]){
   trussColumn(metal,x+sx*(w/2-.4),z+sz*(l/2-.4),0,roofH,.68,q)
  }
  // Overhead perimeter truss headers
  const ty=roofH-.45
  metal.beam(V(x-w/2,ty,frontZ-.4),V(x+w/2,ty,frontZ-.4),.55,.65,truss)
  metal.beam(V(x-w/2,ty,backZ+.4),V(x+w/2,ty,backZ+.4),.55,.65,truss)
  for(const sx of [-1,1])metal.beam(V(x+sx*(w/2-.4),ty,backZ+.4),V(x+sx*(w/2-.4),ty,frontZ-.4),.5,.6,truss)
  // Stage canopy roof slab
  deck.box(V(x,roofH+.16,z),w+1.2,.32,l+1.0,canopy)
  // Overhead stage lighting truss & spotlights
  const lightCount=Math.max(4,Math.round(w/3.2))
  for(let i=0;i<lightCount;i++){
   const lx=x-w*.42+(i/(lightCount-1))*w*.84
   lamps.box(V(lx,ty-.46,frontZ-.55),.52,.22,.28,lampTone)
   if(q)lamps.box(V(lx,ty-.46,z),.46,.2,.26,lampTone)
  }
  // Main LED backdrop video wall facing +Z
  const sw=w*.82,sh=Math.max(3.6,(roofH-h)*.74),sy=h+sh/2+.55,sz=backZ+1.1
  metal.box(V(x,sy,sz-.25),sw+.5,sh+.4,.38,'#15181c')
  screen.quad(V(x-sw/2,sy-sh/2,sz),V(x+sw/2,sy-sh/2,sz),V(x+sw/2,sy+sh/2,sz),V(x-sw/2,sy+sh/2,sz),'#ffffff')
  // Twin PA wings & IMAG video screens flanking the stage
  if(wingsW>=1.8){
   for(const s of [-1,1]){
    const wx=x+s*(w/2+wingsW/2+.35),wh=roofH*.86
    metal.box(V(wx,wh/2,z-l*.1),wingsW,wh,l*.48,'#262b31')
    trussColumn(metal,x+s*(w/2+wingsW+.35),z-l*.1,0,wh,.48,q)
    // IMAG LED screen on outer face of each wing facing +Z
    const iw=wingsW*.78,ih=Math.min(iw*1.15,wh*.56),iy=h+ih/2+1.6,iz=z+l*.15
    metal.box(V(wx,iy,iz-.18),iw+.32,ih+.32,.26,'#15181c')
    screen.quad(V(wx-iw/2,iy-ih/2,iz),V(wx+iw/2,iy-ih/2,iz),V(wx+iw/2,iy+ih/2,iz),V(wx-iw/2,iy+ih/2,iz),'#ffffff')
    // Suspended curved line-array PA hang next to each wing
    const pax=x+s*(w/2+.75),pay=roofH-1.2,paz=frontZ-.2
    metal.beam(V(pax,pay+.3,paz),V(pax,roofH,paz),.14,.14,steel)
    lineArray(metal,pax,pay,paz,1,Math.min(8,Math.max(4,Math.round(roofH/2.1))),1.2)
   }
  }
  // Catwalk / Thrust + B-Stage extending into the floor crowd
  if(st.catwalk){
   const {length:cLen,width:cW,bStageW,bStageL}=st.catwalk
   const ch=Math.max(1.2,h-.18)
   const catZ=frontZ+cLen/2
   deck.box(V(x,ch/2,catZ),cW,ch,cLen,darkSteel)
   deck.box(V(x,ch+.03,catZ),cW+.08,.06,cLen,'#1a1d22')
   for(const s of [-1,1])lamps.box(V(x+s*(cW/2+.04),ch-.06,catZ),.06,.08,cLen,lampTone)
   // B-Stage platform at the tip of the thrust
   const bZ=frontZ+cLen+bStageL/2-.2
   deck.box(V(x,ch/2,bZ),bStageW,ch,bStageL,darkSteel)
   deck.box(V(x,ch+.04,bZ),bStageW+.1,.08,bStageL+.1,'#191c20')
   metal.box(V(x,ch-.14,bZ+bStageL/2+.05),bStageW,.14,.06,brand)
  }
 }else{
  // Center 360° In-The-Round Stage
  const {x,z,w,h,roofH}=st,rad=w/2,sides=16
  // Circular/16-gon stepped stage deck
  for(let i=0;i<sides;i++){
   const a0=i*Math.PI*2/sides,a1=(i+1)*Math.PI*2/sides
   const p0=V(x+Math.cos(a0)*rad,0,z+Math.sin(a0)*rad),p1=V(x+Math.cos(a1)*rad,0,z+Math.sin(a1)*rad)
   deck.tri(V(x,h,z),up(p1,h),up(p0,h),'#1c2025')
   metal.quad(p0,p1,up(p1,h),up(p0,h),i%2?darkSteel:'#2d333b')
   metal.quad(up(p0,h-.16),up(p1,h-.16),up(p1,h),up(p0,h),brand)
  }
  // 4 diagonal structural rigging masts supporting central 360° overhead halo
  const mastR=rad*.88,haloR=rad*.72,haloH=Math.min(3.4,Math.max(1.8,rad*.34))
  for(let i=0;i<4;i++){
   const ang=(i+.5)*Math.PI/2,mx=x+Math.cos(ang)*mastR,mz=z+Math.sin(ang)*mastR
   const topX=x+Math.cos(ang)*haloR,topZ=z+Math.sin(ang)*haloR
   metal.beam(V(mx,0,mz),V(topX,roofH,topZ),.48,.48,truss)
   if(q)metal.beam(V(mx,h,mz),V(topX,roofH-haloH-.5,topZ),.24,.24,steel)
   // Radial suspended PA cluster at each quadrant
   lineArray(metal,x+Math.cos(ang)*(haloR+1.1),roofH-haloH*.3,z+Math.sin(ang)*(haloR+1.1),Math.sin(ang),5,1.0)
  }
  // 360° Circular Overhead LED Video Halo & Lighting Ring
  for(let i=0;i<sides;i++){
   const a0=i*Math.PI*2/sides,a1=(i+1)*Math.PI*2/sides
   const b0=V(x+Math.cos(a0)*haloR,roofH-haloH,z+Math.sin(a0)*haloR)
   const b1=V(x+Math.cos(a1)*haloR,roofH-haloH,z+Math.sin(a1)*haloR)
   screen.quad(b0,b1,up(b1,haloH),up(b0,haloH),'#ffffff',(i%4)/4,0,(i%4+1)/4,1)
   metal.beam(b0,b1,.24,.26,truss);metal.beam(up(b0,haloH),up(b1,haloH),.28,.32,truss)
   if(i%2===0)lamps.box(V(x+Math.cos(a0)*(haloR+.35),roofH-haloH-.22,z+Math.sin(a0)*(haloR+.35)),.45,.2,.45,lampTone)
  }
  // Radial catwalks & satellite B-stage pods
  if(st.catwalk){
   const {length:cLen,width:cW,bStageW}=st.catwalk,ch=Math.max(1.2,h-.2)
   for(const s of [-1,1]){
    const cz=z+s*(rad+cLen/2-.3)
    deck.box(V(x,ch/2,cz),cW,ch,cLen,darkSteel)
    lamps.box(V(x+cW/2+.04,ch-.06,cz),.06,.08,cLen,lampTone)
    lamps.box(V(x-cW/2-.04,ch-.06,cz),.06,.08,cLen,lampTone)
    const pz=z+s*(rad+cLen+bStageW/2-.4)
    deck.box(V(x,ch/2,pz),bStageW,ch,bStageW,darkSteel)
    metal.box(V(x,ch-.12,pz),bStageW+.08,.12,bStageW+.08,brand)
   }
  }
 }
}

function buildStandingPits(metal:Surface,deck:Surface,ev:EventPlan){
 for(const z of ev.standing){
  const hw=z.w/2,hl=z.l/2
  deck.quad(V(z.x-hw,.006,z.z-hl),V(z.x-hw,.006,z.z+hl),V(z.x+hw,.006,z.z+hl),V(z.x+hw,.006,z.z-hl),'#464c54')
  if(!z.barricade)continue
  // Continuous Mojo steel crowd-control barricade around perimeter
  const bh=1.12,bt=.14
  metal.box(V(z.x,bh/2,z.z-hl),z.w,bh,bt,darkSteel)
  metal.box(V(z.x,bh/2,z.z+hl),z.w,bh,bt,darkSteel)
  metal.box(V(z.x-hw,bh/2,z.z),bt,bh,z.l,darkSteel)
  metal.box(V(z.x+hw,bh/2,z.z),bt,bh,z.l,darkSteel)
 }
}

function buildFOH(metal:Surface,deck:Surface,ev:EventPlan,brand:string){
 const f=ev.foh
 if(!f)return
 const baseH=.55
 // Raised FOH control deck + console + weather canopy tent
 deck.box(V(f.x,baseH/2,f.z),f.w,baseH,f.l,'#2c3138')
 metal.box(V(f.x,baseH+.52,f.z-f.l*.18),f.w*.68,.38,.95,'#191d22')
 metal.box(V(f.x,baseH+.55,f.z-f.l*.18),f.w*.62,.08,.75,brand)
 // 4 corner canopy uprights & pitched roof
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const px=f.x+sx*(f.w/2-.15),pz=f.z+sz*(f.l/2-.15)
  metal.beam(V(px,baseH,pz),V(px,f.h,pz),.1,.1,truss)
 }
 deck.box(V(f.x,f.h+.1,f.z),f.w+.3,.18,f.l+.3,canopy)
 // Perimeter safety rail around FOH deck
 const rh=baseH+.95
 metal.beam(V(f.x-f.w/2,rh,f.z-f.l/2),V(f.x+f.w/2,rh,f.z-f.l/2),.05,.05,steel)
 metal.beam(V(f.x-f.w/2,rh,f.z+f.l/2),V(f.x+f.w/2,rh,f.z+f.l/2),.05,.05,steel)
 metal.beam(V(f.x-f.w/2,rh,f.z-f.l/2),V(f.x-f.w/2,rh,f.z+f.l/2),.05,.05,steel)
 metal.beam(V(f.x+f.w/2,rh,f.z-f.l/2),V(f.x+f.w/2,rh,f.z+f.l/2),.05,.05,steel)
 // Protective cable ramp back toward stage
 if(ev.stage){
  const z0=ev.stage.z+ev.stage.l/2,z1=f.z-f.l/2
  if(z1>z0+1)metal.box(V(f.x,.04,(z0+z1)/2),.48,.08,z1-z0,'#c99c28')
 }
}

function buildDelayTowers(metal:Surface,lamps:Surface,ev:EventPlan,q:number){
 for(const t of ev.delayTowers){
  // Ballast base plinth
  metal.box(V(t.x,.28,t.z),2.3,.56,2.3,'#373c42')
  // Lattice steel truss mast
  trussColumn(metal,t.x,t.z,.56,t.h,.86,q)
  // Top cantilevered PA rigging header + curved delay line array + spotlights
  metal.box(V(t.x,t.h+.18,t.z+.55),1.3,.32,2.1,truss)
  lineArray(metal,t.x,t.h-.45,t.z+1.15,1,5,.95)
  lamps.box(V(t.x-.55,t.h+.48,t.z+.4),.34,.24,.34,lampTone)
  lamps.box(V(t.x+.55,t.h+.48,t.z+.4),.34,.24,.34,lampTone)
 }
}

function buildDrape(fabric:Surface,metal:Surface,ev:EventPlan,roofY:number,isEnclosed:boolean,q:number){
 const dr=ev.drape
 if(!dr)return
 const hw=dr.width/2,h=dr.height
 // Overhead header truss bar across the stadium
 metal.beam(V(-hw,h,dr.z),V(hw,h,dr.z),.42,.48,truss)
 if(isEnclosed&&roofY>h+.5){
  // Rigging cable drops from overhead roof structure
  const drops=Math.max(4,Math.round(dr.width/10))
  for(let i=0;i<=drops;i++){
   const x=-hw+i/drops*dr.width
   metal.beam(V(x,h,dr.z),V(x,roofY,dr.z),.07,.07,steel)
  }
 }else{
  // Freestanding support towers along the drape header for open-air stadiums
  const masts=Math.max(3,Math.round(dr.width/22)+1)
  for(let i=0;i<masts;i++){
   const x=-hw+.8+i/(masts-1)*(dr.width-1.6)
   trussColumn(metal,x,dr.z-.45,0,h,.55,q)
  }
 }
 // Pleated acoustic blackout velour curtain panels hanging to the floor
 const panels=Math.max(16,Math.round(dr.width/1.6)),pw=dr.width/panels
 for(let i=0;i<panels;i++){
  const x0=-hw+i*pw,x1=x0+pw,xm=(x0+x1)/2
  const zOff=i%2?.14:-.14
  const cA=i%2?'#1b1f25':'#15181d',cB=i%2?'#15181d':'#20252c'
  fabric.quad(V(x0,.05,dr.z),V(xm,.05,dr.z+zOff),V(xm,h-.25,dr.z+zOff),V(x0,h-.25,dr.z),cA)
  fabric.quad(V(xm,.05,dr.z+zOff),V(x1,.05,dr.z),V(x1,h-.25,dr.z),V(xm,h-.25,dr.z+zOff),cB)
 }
}

function buildCourtExtras(metal:Surface,deck:Surface,lamps:Surface,ev:EventPlan,kind:string,brand:string,q:number){
 // Raised Final Four court deck or Boxing ring platform
 if(ev.platformH>0){
  const h=ev.platformH,w=ev.apronW,l=ev.apronL,cz=ev.centerZ
  deck.box(V(0,h/2,cz),w,h,l,'#252a30')
  // Event-branded perimeter trim band
  const trimH=Math.min(.24,h*.32)
  metal.box(V(0,h-trimH/2,cz+l/2+.04),w+.06,trimH,.07,brand)
  metal.box(V(0,h-trimH/2,cz-l/2-.04),w+.06,trimH,.07,brand)
  metal.box(V(w/2+.04,h-trimH/2,cz),.07,trimH,l+.06,brand)
  metal.box(V(-w/2-.04,h-trimH/2,cz),.07,trimH,l+.06,brand)
  // Access steps at end zones
  for(const s of [-1,1]){
   const steps=Math.max(2,Math.round(h/.25))
   for(let i=0;i<steps;i++){
    const sh=(i+1)*h/steps
    deck.box(V(0,sh/2,cz+s*(l/2+.35*(steps-i))),2.4,sh,.34,steel)
   }
  }
  // Scorer's / press table along South sideline for Basketball
  if(kind.startsWith('Basketball')){
   const tw=Math.min(10,ev.surfaceLength*.45)
   metal.box(V(ev.surfaceWidth/2+1.65,h+.42,cz),.68,.84,tw,brand)
   deck.box(V(ev.surfaceWidth/2+1.65,h+.86,cz),.78,.06,tw+.1,'#f1efe8')
  }
 }
 if(ev.courtside){
  // The scorers' table carries a lit board along the court, with chairs for the officials behind it.
  const {table:t,benches}=ev.courtside,dark='#22252a'
  metal.box(V(t.x,.4,t.z),t.w,.8,t.l,dark);metal.box(V(t.x+t.w/2+.03,.43,t.z),.05,.7,t.l,'#3d4650')
  lamps.box(V(t.x+t.w/2+.065,.43,t.z),.02,.56,t.l-.16,brand);deck.box(V(t.x,.83,t.z),t.w+.14,.05,t.l+.1,'#d9d7d0')
  const seat=(x:number,z:number,tone:string,high=.46)=>{metal.box(V(x,high,z),.48,.08,.5,tone);metal.box(V(x-.22,high+.3,z),.07,.56,.48,tone);if(q)for(const s of [-1,1])metal.box(V(x,high/2,z+s*.2),.42,high,.04,steel)}
  const n=Math.floor(t.l/.9);for(let i=0;i<n;i++)seat(t.x-.78,t.z+(i-(n-1)/2)*.9,dark)
  if(q)for(let i=0;i<n;i+=2){metal.box(V(t.x-.05,.99,t.z+(i-(n-1)/2)*.9),.05,.26,.42,'#111417')}
  for(const b of benches){const m=Math.floor(b.l/.52);for(let i=0;i<m;i++)seat(b.x,b.z+(i-(m-1)/2)*.52,b.z>0?brand:'#3a3d42')}
 }
 // Boxing fighter entrance ramp
 if(ev.entranceRamp){
  const r=ev.entranceRamp,len=r.z1-r.z0,mid=(r.z0+r.z1)/2
  deck.box(V(r.x,r.h/2,mid),r.w,r.h,len,darkSteel)
  deck.box(V(r.x,r.h+.025,mid),r.w-.25,.05,len,shade(brand,1.15))
  for(const s of [-1,1])lamps.box(V(r.x+s*(r.w/2-.06),r.h+.05,mid),.06,.05,len,lampTone)
 }
 // Overhead 4-post truss lighting rig for stadium boxing
 if(ev.overheadRig){
  const rig=ev.overheadRig,hw=rig.w/2,hl=rig.l/2
  for(const sx of [-1,1])for(const sz of [-1,1]){
   trussColumn(metal,rig.x+sx*hw,rig.z+sz*hl,0,rig.h,.5,q)
  }
  const y=rig.h-.35
  metal.beam(V(rig.x-hw,y,rig.z-hl),V(rig.x+hw,y,rig.z-hl),.42,.48,truss)
  metal.beam(V(rig.x-hw,y,rig.z+hl),V(rig.x+hw,y,rig.z+hl),.42,.48,truss)
  metal.beam(V(rig.x-hw,y,rig.z-hl),V(rig.x-hw,y,rig.z+hl),.42,.48,truss)
  metal.beam(V(rig.x+hw,y,rig.z-hl),V(rig.x+hw,y,rig.z+hl),.42,.48,truss)
  for(const sx of [-1,1])for(const sz of [-1,1]){
   lamps.box(V(rig.x+sx*hw*.55,y-.34,rig.z+sz*hl*.55),1.1,.22,1.1,lampTone)
  }
 }
}

export function eventGeometry(ctx:Context){
 const {p,l,q}=ctx,ev=l.event,brand=p.equipment.brand
 const out=new Parts({target:'pitch',layer:'pitch'})
 const deck=new Surface(),metal=new Surface(),fabric=new Surface(),screen=new Surface(),lamps=new Surface()
 buildCourtExtras(metal,deck,lamps,ev,p.sport.kind,brand,q)
 buildRisers(deck,metal,ev,brand,q)
 buildStage(metal,deck,screen,lamps,ev,brand,q)
 buildStandingPits(metal,deck,ev)
 buildFOH(metal,deck,ev,brand)
 buildDelayTowers(metal,lamps,ev,q)
 buildDrape(fabric,metal,ev,l.roofY,enclosed(p),q)
 if(deck.size)out.emit(deck,'Event staging','stone')
 if(metal.size)out.emit(metal,'Event rigging','metal')
 if(fabric.size)out.emit(fabric,'Blackout drapes','fabric')
 if(screen.size)out.emit(screen,'Stage screens','graphic',{map:stageScreenTexture(ctx),cast:false})
 if(lamps.size)out.emit(lamps,'Stage lighting','lamp',{layer:'lighting',cast:false})
 return out.list
}
