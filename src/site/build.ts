import {randomAt,clamp} from '../model/project'
import type {Architecture,World} from '../model/world'
import {Surface,V,blend,mix,shade,up,type Tone} from '../geometry/surface'
import {Parts,type Context} from '../geometry/types'
import {type Pt,P,area,bounds,centroid,dist,fbm,flat,inset,length as polyLen,smooth,stations,trim} from './poly'
import {planWorld,type Building,type Plan,type Road} from './plan'
import {automobile,arrivals,garden} from './streets'
import {reserve,type SiteStats} from './map'
import type {SiteConfig} from './data'
import {worldOf} from './recipes'

type Palette={
 ground:string;grass:string;meadow:string;plaza:string;road:string;curb:string
 water:string;shore:string;walls:string[];roofs:string[];glass:string;snow:boolean
}

export function siteGroundColor(world:World){
 if(world.climate==='Winter')return '#d9e0e5'
 if(world.climate==='Arid')return '#d6c4a0'
 if(world.climate==='Autumn')return world.open||world.streets==='Rural'?'#9d9059':'#b4ae9c'
 if(world.climate==='Tropical')return world.open?'#7d965f':'#c0b9a6'
 return world.open||world.streets==='Rural'?'#8b9b6a':'#b6b0a2'
}

const archWalls:Record<Architecture,string[]>={
 Mixed:['#d8d2c5','#c9bfb1','#b8bdc2','#c7b29e','#dcd7cc','#b6b1a7'],
 Brick:['#a86c58','#b97a60','#966251','#c29275','#b08568','#8d6152'],
 Glass:['#c6cfd5','#b2bfc8','#d3cec4','#9fb0bc','#c9c6be','#aeb9c2'],
 Concrete:['#cbc7be','#bab7ae','#d5d1c7','#b0aea6','#c5c1b8','#dedad0'],
 Stucco:['#e8dcc8','#dec8ab','#d7b594','#ede4d3','#d9cbb4','#e2bfa1'],
 Timber:['#c8b59b','#b59676','#d5c6ae','#9e8266','#cbbca3','#c09d7b'],
 Industrial:['#a8aaab','#95989b','#b7b5ae','#8f9498','#bcb8ad','#9e9d96'],
}

function paletteFor(world:World):Palette{
 const c=world.climate
 let walls=archWalls[world.architecture]
 if(c==='Winter')walls=walls.map(w=>'#'+blend(w,'#d6dde2',.24).getHexString())
 else if(c==='Arid')walls=walls.map(w=>'#'+blend(w,'#dfc59d',.32).getHexString())
 else if(c==='Tropical')walls=walls.map(w=>'#'+blend(w,'#f0e2d0',.28).getHexString())
 else if(c==='Autumn')walls=walls.map(w=>'#'+blend(w,'#cbb696',.16).getHexString())

 const snow=c==='Winter'
 const roofs=snow
  ?['#e7eef2','#dfe8ed','#edf2f5']
  :c==='Arid'
  ?['#cbb89c','#bfa786','#d6c4a8']
  :c==='Tropical'
  ?['#d87c5d','#e6dfd2','#c76d50','#d4c7b4']
  :world.architecture==='Brick'||world.architecture==='Stucco'
  ?['#9a5540','#844c3b','#775647','#a4644b']
  :world.architecture==='Industrial'
  ?['#7c8388','#6d7479','#8d9192']
  :['#6e6258','#7d6c5d','#5d656c','#895b48']

 return {
  ground:siteGroundColor(world),
  grass:c==='Winter'?'#dde5e9':c==='Arid'?'#c9b68c':c==='Autumn'?'#9f8d4e':c==='Tropical'?'#759556':'#849961',
  meadow:c==='Winter'?'#e4ebef':c==='Arid'?'#d2be96':c==='Autumn'?'#b29954':c==='Tropical'?'#829f61':'#91a46b',
  plaza:c==='Winter'?'#cfd5da':c==='Arid'?'#d9cab0':c==='Tropical'?'#ddd5c3':'#cfc8b8',
  road:c==='Winter'?'#7d8388':'#727577',
  curb:c==='Winter'?'#d4dce0':'#cbc5b7',
  water:c==='Winter'?'#7c98a3':c==='Arid'?'#428d88':c==='Tropical'?'#2b989d':'#54818e',
  shore:c==='Tropical'||c==='Arid'?'#e0d0ad':c==='Winter'?'#d6dee2':'#c8bfa8',
  walls,roofs,
  glass:world.architecture==='Glass'?'#5c7c8c':'#62747d',
  snow,
 }
}

const yawOf=(ux:number,uz:number)=>Math.atan2(-uz,ux)
const pt3=(c:Pt,ux:number,uz:number,u:number,y:number,v:number)=>V(c.x+ux*u-uz*v,y,c.z+uz*u+ux*v)
const pick=<T,>(a:readonly T[],n:number)=>a[Math.abs(Math.floor(n))%a.length]

function ribbon(s:Surface,pts:Pt[],w:number,y:number,tone:Tone){
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  if(len<.1)continue
  const f=w*.5/len,nx=-dz*f,nz=dx*f
  s.quad(V(a.x+nx,y,a.z+nz),V(b.x+nx,y,b.z+nz),V(b.x-nx,y,b.z-nz),V(a.x-nx,y,a.z-nz),tone)
 }
}

function edgeRibbon(s:Surface,pts:Pt[],w:number,y:number,h:number,side:1|-1,tone:Tone){
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  if(len<.1)continue
  const ox=-dz/len*side*(w/2),oz=dx/len*side*(w/2)
  const ux=-dz/len*side*.22,uz=dx/len*side*.22
  s.quad(V(a.x+ox,y+h,a.z+oz),V(b.x+ox,y+h,b.z+oz),V(b.x+ox+ux,y+h,b.z+oz+uz),V(a.x+ox+ux,y+h,a.z+oz+uz),tone)
  s.quad(V(a.x+ox,y,a.z+oz),V(a.x+ox,y+h,a.z+oz),V(b.x+ox,y+h,b.z+oz),V(b.x+ox,y,b.z+oz),shade(tone,.86))
 }
}

function addBridge(road:Road,asphalt:Surface,stone:Surface,lines:Surface,q:number,pal:Palette){
 const pts=road.pts,total=polyLen(pts)
 if(total<2)return
 const segs=q===0?2:q===1?4:6
 const arch=Math.min(2.4,Math.max(1.1,total*.035))
 const y0=-.52,w=road.w
 const samples:Pt[]=[]
 for(let i=0;i<=segs;i++){
  const t=i/segs
  const p=trim(pts,0,total*t)
  samples.push(p[p.length-1]??pts[pts.length-1])
 }
 for(let i=0;i<segs;i++){
  const a=samples[i],b=samples[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  if(len<.1)continue
  const t0=i/segs,t1=(i+1)/segs
  const ya=y0+Math.sin(t0*Math.PI)*arch,yb=y0+Math.sin(t1*Math.PI)*arch
  const nx=-dz/len*(w/2),nz=dx/len*(w/2)
  // Deck
  asphalt.quad(V(a.x+nx,ya,a.z+nz),V(b.x+nx,yb,b.z+nz),V(b.x-nx,yb,b.z-nz),V(a.x-nx,ya,a.z-nz),pal.road)
  if(q>=1&&w>=9){
   const lx=-dz/len*.08,lz=dx/len*.08
   lines.quad(V(a.x+lx,ya+.03,a.z+lz),V(b.x+lx,yb+.03,b.z+lz),V(b.x-lx,yb+.03,b.z-lz),V(a.x-lx,ya+.03,a.z-lz),'#ddd3a1')
  }
  // Stone parapets and spandrel sides dipping to water level
  const par=.95,thick=.42,pw=w/2+thick
  for(const side of [-1,1]){
   const sx=nx*side,sz=nz*side,ox=-dz/len*pw*side,oz=dx/len*pw*side
   const a0=V(a.x+sx,ya+par,a.z+sz),b0=V(b.x+sx,yb+par,b.z+sz)
   const a1=V(a.x+ox,ya+par,a.z+oz),b1=V(b.x+ox,yb+par,b.z+oz)
   const ab=V(a.x+ox,-.68,a.z+oz),bb=V(b.x+ox,-.68,b.z+oz)
   const archBottomA=V(a.x+ox,Math.min(ya-.35,-.65+Math.sin(t0*Math.PI)*arch*.72),a.z+oz)
   const archBottomB=V(b.x+ox,Math.min(yb-.35,-.65+Math.sin(t1*Math.PI)*arch*.72),b.z+oz)
   stone.quad(a0,b0,b1,a1,pal.curb)
   stone.quad(a1,b1,archBottomB,archBottomA,shade(pal.curb,.88))
   // Piers at quarter points on wider river bridges
   if(q>=1&&total>35&&(i===0||i===segs-1)){
    stone.quad(archBottomA,archBottomB,bb,ab,shade(pal.curb,.78))
   }
  }
 }
}

function addGableRoof(s:Surface,c:Pt,ux:number,uz:number,len:number,wid:number,y:number,rise:number,ov:number,roofCol:Tone,wallCol:Tone){
 const hl=len/2+ov,hw=wid/2+ov
 const e0=pt3(c,ux,uz,-hl,y,-hw),e1=pt3(c,ux,uz,hl,y,-hw)
 const e2=pt3(c,ux,uz,hl,y,hw),e3=pt3(c,ux,uz,-hl,y,hw)
 const r0=pt3(c,ux,uz,-hl,y+rise,0),r1=pt3(c,ux,uz,hl,y+rise,0)
 s.quad(e0,e1,r1,r0,shade(roofCol,1.04))
 s.quad(e2,e3,r0,r1,shade(roofCol,.92))
 // Gable end triangles flush with walls
 const wl=len/2,ww=wid/2
 s.tri(pt3(c,ux,uz,-wl,y,ww),pt3(c,ux,uz,-wl,y,-ww),pt3(c,ux,uz,-wl,y+rise,0),shade(wallCol,.92))
 s.tri(pt3(c,ux,uz,wl,y,-ww),pt3(c,ux,uz,wl,y,ww),pt3(c,ux,uz,wl,y+rise,0),shade(wallCol,.96))
}

function addHipRoof(s:Surface,c:Pt,ux:number,uz:number,len:number,wid:number,y:number,rise:number,ov:number,roofCol:Tone){
 const hl=len/2+ov,hw=wid/2+ov
 const rh=Math.max(.35,(len-wid)/2)
 const e0=pt3(c,ux,uz,-hl,y,-hw),e1=pt3(c,ux,uz,hl,y,-hw)
 const e2=pt3(c,ux,uz,hl,y,hw),e3=pt3(c,ux,uz,-hl,y,hw)
 const r0=pt3(c,ux,uz,-rh,y+rise,0),r1=pt3(c,ux,uz,rh,y+rise,0)
 s.quad(e0,e1,r1,r0,shade(roofCol,1.04))
 s.quad(e2,e3,r0,r1,shade(roofCol,.92))
 s.tri(e3,e0,r0,shade(roofCol,.97))
 s.tri(e1,e2,r1,shade(roofCol,.97))
}

function addSawRoof(s:Surface,win:Surface,c:Pt,ux:number,uz:number,len:number,wid:number,y:number,roofCol:Tone,wallCol:Tone,q:number){
 const n=clamp(Math.round(len/8),2,6),step=len/n,rise=2.3,hw=wid/2
 for(let i=0;i<n;i++){
  const u0=-len/2+i*step,u1=u0+step,upk=u0+step*.84
  const a0=pt3(c,ux,uz,u0,y,-hw),a1=pt3(c,ux,uz,u0,y,hw)
  const p0=pt3(c,ux,uz,upk,y+rise,-hw),p1=pt3(c,ux,uz,upk,y+rise,hw)
  const b0=pt3(c,ux,uz,u1,y,-hw),b1=pt3(c,ux,uz,u1,y,hw)
  s.quad(a0,p0,p1,a1,shade(roofCol,1.04))
  if(q>=1)win.quad(p0,b0,b1,p1,'#9ab6be')
  else s.quad(p0,b0,b1,p1,shade(roofCol,.75))
  s.tri(a0,b0,p0,shade(wallCol,.9))
  s.tri(b1,a1,p1,shade(wallCol,.9))
 }
}

function addFacadeWindows(pts:Pt[],y0:number,y1:number,glass:Surface,win:Surface,seed:number,q:number,glassCol:Tone,litProb:number,curtain:boolean){
 const levels=Math.floor((y1-y0)/3.4)
 if(levels<=0)return
 let winding=0
 for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];winding+=a.x*b.z-a.z*b.x}
 const sign=winding>=0?1:-1
 const stride=q===2?1:2
 const maxLevels=q===2?Math.min(levels,36):Math.min(levels,22)
 const stepY=(y1-y0)/levels
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  if(len<4.2)continue
  const nx=dz/len*.16*sign,nz=-dx/len*.16*sign
  const va=V(a.x+nx,0,a.z+nz),vb=V(b.x+nx,0,b.z+nz)
  const u=mix(va,vb,.05),v=mix(va,vb,.95)
  if(curtain){
   // Continuous reflective curtain wall band, overlaid with lit office bays
   glass.quad(up(u,y0+.5),up(u,y1-.6),up(v,y1-.6),up(v,y0+.5),glassCol)
   const nx2=dz/len*.24*sign,nz2=-dx/len*.24*sign
   const u2=mix(V(a.x+nx2,0,a.z+nz2),V(b.x+nx2,0,b.z+nz2),.07)
   const v2=mix(V(a.x+nx2,0,a.z+nz2),V(b.x+nx2,0,b.z+nz2),.93)
   const bays=clamp(Math.round(len/(q===2?4.5:7.5)),1,q===2?10:6)
   for(let k=0;k<maxLevels;k+=stride){
    const yy=y0+.9+k*stepY,rh=Math.min(1.85,stepY*.54)
    for(let n=0;n<bays;n++){
     const r=randomAt(seed+i*71+n*17,k*131)
     if(r<1-litProb)continue
     const p0=mix(u2,v2,(n+.08)/bays),p1=mix(u2,v2,(n+.92)/bays)
     win.quad(up(p0,yy),up(p0,yy+rh),up(p1,yy+rh),up(p1,yy),shade('#e3d49b',.78+r*.3))
    }
   }
  }else{
   const bays=clamp(Math.round(len/(q===2?4.2:7.2)),1,q===2?10:6)
   for(let k=0;k<maxLevels;k+=stride){
    const yy=y0+1.1+k*stepY,rh=Math.min(1.5,stepY*.46)
    for(let n=0;n<bays;n++){
     const r=randomAt(seed+i*73+n*19,k*113)
     const p0=mix(u,v,(n+.1)/bays),p1=mix(u,v,(n+.9)/bays)
     if(r>1-litProb)win.quad(up(p0,yy),up(p0,yy+rh),up(p1,yy+rh),up(p1,yy),shade('#e3d49b',.75+r*.32))
     else glass.quad(up(p0,yy),up(p0,yy+rh),up(p1,yy+rh),up(p1,yy),shade(glassCol,.78+r*.25))
    }
   }
  }
 }
}

function addParapet(s:Surface,pts:Pt[],y:number,h:number,col:Tone){
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length]
  s.quad(V(a.x,y,a.z),V(a.x,y+h,a.z),V(b.x,y+h,b.z),V(b.x,y,b.z),col)
 }
}

function addBuilding(
 b:Building,near:boolean,mid:boolean,q:number,pal:Palette,world:World,
 buildings:Surface,far:Surface,glass:Surface,win:Surface,stone:Surface,lamps:Surface
){
 const base=-.54
 const wallCol=pick(pal.walls,b.tone)
 const roofCol=pick(pal.roofs,b.tone>>3)
 const topCol=pal.snow?roofCol:shade(wallCol,1.08)
 const target=mid?buildings:far
 const yaw=yawOf(b.box.ux,b.box.uz)

 if(b.kind==='silo'){
  const r=Math.max(2.4,Math.min(b.box.len,b.box.wid)/2)
  target.rod(V(b.box.c.x,base,b.box.c.z),V(b.box.c.x,base+b.h,b.box.c.z),r,'#c9c7be',q>=1?12:8,r)
  target.rod(V(b.box.c.x,base+b.h,b.box.c.z),V(b.box.c.x,base+b.h+1.6,b.box.c.z),r*1.04,pal.snow?'#e7eef2':'#899094',q>=1?12:8,.15)
  return
 }

 if(b.kind==='house'||b.kind==='barn'){
  const wCol=b.kind==='barn'?(pal.snow?'#a84b3f':'#9f4236'):wallCol
  const rCol=b.kind==='barn'?(pal.snow?'#e7eef2':'#645a52'):roofCol
  target.box(V(b.box.c.x,base+b.h/2,b.box.c.z),b.box.len,b.h,b.box.wid,wCol,yaw)
  const yTop=base+b.h,ov=q>=1?.38:0
  const rise=Math.min(3.8,b.box.wid*.36)
  if(b.roof==='gable')addGableRoof(target,b.box.c,b.box.ux,b.box.uz,b.box.len,b.box.wid,yTop,rise,ov,rCol,wCol)
  else if(b.roof==='hip')addHipRoof(target,b.box.c,b.box.ux,b.box.uz,b.box.len,b.box.wid,yTop,rise,ov,rCol)
  else target.box(V(b.box.c.x,yTop+.22,b.box.c.z),b.box.len+.24,.45,b.box.wid+.24,shade(wCol,1.08),yaw)
  if(near&&q>=1){
   // Chimney
   if(b.kind==='house'&&b.roof!=='flat'&&randomAt(b.seed,5)<.45){
    const ch=pt3(b.box.c,b.box.ux,b.box.uz,b.box.len*.22,yTop+rise*.65,b.box.wid*.14)
    target.box(ch,.65,1.8,.65,'#876050',yaw)
   }
   // Cozy lit/dark windows on long faces
   const nWin=Math.max(2,Math.min(4,Math.floor(b.box.len/3.5)))
   const floors=b.h>4.8?2:1
   for(let f=0;f<floors;f++){
    const wy=base+1.65+f*2.75
    for(const side of [-1,1]){
     for(let i=0;i<nWin;i++){
      const u=((i+.5)/nWin-.5)*b.box.len*.78
      const lit=randomAt(b.seed+f*13,i*7+side)>.52
      const p=pt3(b.box.c,b.box.ux,b.box.uz,u,wy,side*(b.box.wid/2+.06))
      ;(lit?win:glass).box(p,1.15,1.2,.08,lit?'#e8d79b':pal.glass,yaw)
     }
    }
   }
   if(q>=2&&b.kind==='house'){
    const porch=pt3(b.box.c,b.box.ux,b.box.uz,0,base+2.5,b.box.wid/2+.75)
    target.box(porch,Math.min(3.6,b.box.len*.4),.18,1.4,shade(wCol,.86),yaw)
   }
  }
  return
 }

 if(b.kind==='warehouse'){
  target.box(V(b.box.c.x,base+b.h/2,b.box.c.z),b.box.len,b.h,b.box.wid,wallCol,yaw)
  const yTop=base+b.h
  if(b.roof==='saw')addSawRoof(target,win,b.box.c,b.box.ux,b.box.uz,b.box.len,b.box.wid,yTop,roofCol,wallCol,q)
  else if(b.roof==='gable')addGableRoof(target,b.box.c,b.box.ux,b.box.uz,b.box.len,b.box.wid,yTop,2.4,.2,roofCol,wallCol)
  else target.box(V(b.box.c.x,yTop+.25,b.box.c.z),b.box.len+.2,.5,b.box.wid+.2,shade(wallCol,.88),yaw)
  if(near&&q>=1){
   const docks=clamp(Math.floor(b.box.len/9),2,6)
   for(let i=0;i<docks;i++){
    const u=((i+.5)/docks-.5)*b.box.len*.8
    target.box(pt3(b.box.c,b.box.ux,b.box.uz,u,base+1.9,b.box.wid/2+.08),3.1,3.5,.16,'#4d5257',yaw)
   }
  }
  return
 }

 if(b.kind==='court'&&b.inner){
  const yTop=base+b.h
  const outer=flat(b.pts),hole=flat([...b.inner].reverse())
  target.polygon([outer,hole],yTop,b.roof==='hip'?roofCol:topCol,base,shade(wallCol,.92))
  if(q>=1){
   addParapet(target,b.pts,yTop,.75,shade(wallCol,1.1))
   if(b.roof==='hip'){
    // Pitched perimeter crown band
    const cap=inset(b.pts,2.2)
    if(cap&&area(cap)>80)target.polygon([flat(cap),hole],yTop+1.35,roofCol,yTop,shade(roofCol,.9))
   }
   if(near){
    stone.polygon([flat(b.inner)],base+.06,pal.plaza)
    addFacadeWindows(b.pts,base+1.2,yTop-.8,glass,win,b.seed,q,pal.glass,.34,false)
   }
  }
  return
 }

 if(b.kind==='tower'){
  const podH=b.podium||10,yPod=base+podH,yTop=base+b.h
  target.polygon([flat(b.pts)],yPod,topCol,base,shade(wallCol,.92))
  const shaft=b.inner??b.pts
  const glassTower=world.architecture==='Glass'?randomAt(b.seed,41)<.65:randomAt(b.seed,41)<.38
  const shaftCol=glassTower?blend(pal.glass,wallCol,.38):wallCol
  if(b.round){
   const r=Math.max(5,Math.min(b.box.len,b.box.wid)*.3)
   const facets=q===2?18:q===1?14:10
   target.rod(V(b.box.c.x,yPod,b.box.c.z),V(b.box.c.x,yTop,b.box.c.z),r,shaftCol,facets,r)
   if(near&&q>=1){
    const bands=Math.min(q===2?22:12,Math.floor((b.h-podH)/4.2))
    for(let k=0;k<bands;k++){
     const yy=yPod+2+k*((b.h-podH-3)/Math.max(1,bands))
     ;(randomAt(b.seed,k)>.6?win:glass).rod(V(b.box.c.x,yy,b.box.c.z),V(b.box.c.x,yy+1.6,b.box.c.z),r+.1,randomAt(b.seed,k)>.6?'#dfd19f':pal.glass,facets,r+.1)
    }
   }
   if(mid&&q>=1)target.rod(V(b.box.c.x,yTop,b.box.c.z),V(b.box.c.x,yTop+3.8,b.box.c.z),r*.58,shade(wallCol,.84),facets,r*.58)
  }else{
   const stepBack=q>=1&&b.h>62?inset(shaft,Math.min(b.box.len,b.box.wid)*.08):undefined
   const yMid=stepBack?base+b.h*.74:yTop
   target.polygon([flat(shaft)],yMid,topCol,yPod,shade(shaftCol,.94))
   if(stepBack){
    target.polygon([flat(stepBack)],yTop,topCol,yMid,shade(shaftCol,1.02))
    if(near)addFacadeWindows(stepBack,yMid+.6,yTop-.8,glass,win,b.seed+9,q,pal.glass,.42,glassTower)
   }
   if(mid&&q>=1){
    addParapet(target,stepBack??shaft,yTop,1.1,shade(wallCol,1.08))
    const sb=bounds(stepBack??shaft)
    target.box(V(sb.c.x,yTop+2.1,sb.c.z),sb.len*.48,4.2,sb.wid*.48,shade(wallCol,.8),yawOf(sb.ux,sb.uz))
    if(b.h>92)lamps.box(V(sb.c.x,yTop+4.6,sb.c.z),.9,.9,.9,'#ff6c52')
   }
   if(near&&q>=1){
    addFacadeWindows(b.pts,base+1.2,yPod-.6,glass,win,b.seed+3,q,pal.glass,.45,true)
    addFacadeWindows(shaft,yPod+1,yMid-.8,glass,win,b.seed,q,pal.glass,.38,glassTower)
   }
  }
  return
 }

 // Slab or Hall
 const yTop=base+b.h
 target.polygon([flat(b.pts)],yTop,b.kind==='hall'&&b.roof==='hip'?roofCol:topCol,base,shade(wallCol,.92))
 if(b.kind==='hall'&&b.roof==='hip'){
  addHipRoof(target,b.box.c,b.box.ux,b.box.uz,b.box.len,b.box.wid,yTop,Math.min(4.2,b.box.wid*.24),q>=1?.3:0,roofCol)
 }else if(mid&&q>=1){
  addParapet(target,b.pts,yTop,.65,shade(wallCol,1.08))
  if(b.h>14&&b.box.len>12&&b.box.wid>10){
   target.box(V(b.box.c.x,yTop+1.3,b.box.c.z),b.box.len*.36,2.6,b.box.wid*.34,shade(wallCol,.82),yaw)
  }
 }
 if(near&&q>=1){
  const glassStyle=world.architecture==='Glass'
  addFacadeWindows(b.pts,base+1.4,yTop-.8,glass,win,b.seed,q,pal.glass,.34,glassStyle)
  if(b.kind==='hall'){
   // Entry canopy on campus hall
   target.box(pt3(b.box.c,b.box.ux,b.box.uz,0,base+3.2,b.box.wid/2+1.2),Math.min(10,b.box.len*.35),.35,2.4,shade(wallCol,.82),yaw)
  }
 }
}

function addSportsComplex(stone:Surface,ground:Surface,c:Pt,ux:number,uz:number,len:number,wid:number){
 const yaw=yawOf(ux,uz),y=-.51
 ground.box(V(c.x,y,c.z),len,0.08,wid,'#6f8e5d',yaw)
 if(len>=68&&wid>=42){
  // Secondary practice soccer/athletics pitch + twin courts
  const pLen=Math.min(54,len*.62),pWid=Math.min(34,wid*.74)
  const pc=pt3(c,ux,uz,-len*.14,y+.05,0)
  ground.box(pc,pLen,.05,pWid,'#619352',yaw)
  stone.box(up(pc,.04),pLen-.8,.02,.18,'#ecead9',yaw)
  for(const s of [-1,1]){
   stone.box(pt3(pc,ux,uz,0,.04,s*(pWid/2-.4)),pLen-.8,.02,.18,'#ecead9',yaw)
   stone.box(pt3(pc,ux,uz,s*(pLen/2-.4),.04,0),.18,.02,pWid-.8,'#ecead9',yaw)
  }
  const cc=pt3(c,ux,uz,len*.32,y+.05,0)
  ground.box(cc,Math.min(18,len*.26),.06,Math.min(30,wid*.76),'#507888',yaw)
 }else{
  // Twin tennis/basketball courts
  const cw=Math.min(26,len*.72),cd=Math.min(13,wid*.36)
  for(const s of [-1,1]){
   const cc=pt3(c,ux,uz,0,y+.05,s*(cd*.65))
   ground.box(cc,cw+2.5,.05,cd+2.5,'#728876',yaw)
   ground.box(up(cc,.04),cw,.04,cd,'#4f798a',yaw)
   stone.box(up(cc,.07),.14,.02,cd-.4,'#f0ede0',yaw)
  }
 }
}

function addParkingLot(asphalt:Surface,lines:Surface,cars:Surface,c:Pt,ux:number,uz:number,len:number,wid:number,density:number,seed:number,q:number){
 const yaw=yawOf(ux,uz),y=-.515
 asphalt.box(V(c.x,y,c.z),len,.08,wid,'#7d7f7c',yaw)
 const nx=Math.min(16,Math.floor((len-4)/3)),ny=Math.min(5,Math.max(1,Math.floor((wid-4)/9.5)))
 let count=0,cap=q===2?16:8
 for(let j=0;j<ny;j++){
  const v=(j-(ny-1)/2)*9.2
  for(let i=0;i<=nx;i++){
   const u=(i-nx/2)*3
   const p=pt3(c,ux,uz,u,y+.055,v)
   lines.box(p,.1,.015,5,'#dedcd0',yaw)
   if(q>=1&&i>0&&count<cap){
    const r=randomAt(seed+i*7,j*19+3)
    if(r<density*.78){
     const cp=pt3(c,ux,uz,u-1.5,y+.06,v)
     automobile(cars,cp.x,cp.z,randomAt(seed+j*11,i),y+.06,yaw)
     count++
    }
   }
  }
 }
}

function addFountain(stone:Surface,water:Surface,c:Pt,y:number){
 stone.rod(V(c.x,y,c.z),V(c.x,y+.55,c.z),4.6,'#c8c1b2',10,4.8)
 water.rod(V(c.x,y+.45,c.z),V(c.x,y+.52,c.z),4.0,'#5ea4b0',10,4.0)
 stone.rod(V(c.x,y+.4,c.z),V(c.x,y+1.9,c.z),.75,'#d4cec0',8,.38)
 water.rod(V(c.x,y+1.85,c.z),V(c.x,y+2.85,c.z),.22,'#b8dce3',6,.06)
}

function addBoat(buildings:Surface,metal:Surface,at:Pt,nx:number,nz:number,r:number){
 const yaw=yawOf(nx,nz),y=-.56
 const len=7.5+r*5,wid=2.5+r*.8
 buildings.box(V(at.x,y+.45,at.z),len,.8,wid,'#f0eee6',yaw)
 buildings.box(pt3(at,nx,nz,-len*.08,y+1.1,0),len*.45,.75,wid*.74,'#e4e1d7',yaw)
 metal.rod(pt3(at,nx,nz,len*.05,y+1.2,0),pt3(at,nx,nz,len*.05,y+5.2+r*2.4,0),.07,'#cfd3d6',5,.04)
}

function addTrain(metal:Surface,win:Surface,road:Road){
 const total=polyLen(road.pts)
 if(total<50)return
 const sub=trim(road.pts,total*.28,total*.28+44)
 if(sub.length<2)return
 const a=sub[0],b=sub[sub.length-1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
 if(len<30)return
 const ux=dx/len,uz=dz/len,yaw=yawOf(ux,uz),y=-.34
 for(let i=0;i<3;i++){
  const u=(i-1)*14.2
  const c=P((a.x+b.x)/2+ux*u,(a.z+b.z)/2+uz*u)
  metal.box(V(c.x,y+1.65,c.z),13.2,3.1,2.95,i===0?'#b74e3d':'#d5d6d2',yaw)
  metal.box(V(c.x,y+3.28,c.z),12.8,.25,2.7,'#6e7378',yaw)
  for(const s of [-1,1])win.box(pt3(c,ux,uz,0,y+2.05,s*1.51),11.4,.95,.05,'#ece0aa',yaw)
 }
}

function addTerrain(s:Surface,world:World,seed:number,r0:number,r1:number,sea:Plan['sea'],q:number,pal:Palette){
 if(world.terrain==='Flat')return
 const spokes=q===0?48:q===1?80:112
 const rings=q===0?14:q===1?22:28
 const yBase=-.655
 const elev=(x:number,z:number)=>{
  const r=Math.hypot(x,z)
  const fade=smooth(r0,r0+160,r)*(1-smooth(r1-260,r1,r)*.25)
  if(fade<=0)return 0
  let seaMask=1
  if(sea){
   const d=x*sea.nx+z*sea.nz-sea.at
   seaMask=1-smooth(-140,110,d)
   if(seaMask<=0)return 0
  }
  const n=fbm(seed+901,x/420,z/420,4)
  let h=0
  if(world.terrain==='Hills'){
   h=Math.pow(n,1.15)*64
  }else if(world.terrain==='Mountains'){
   const ridge=1-Math.abs(2*fbm(seed+913,x/480,z/480,4)-1)
   const detail=1-Math.abs(2*fbm(seed+929,x/190,z/190,3)-1)
   h=(Math.pow(ridge,1.35)*215+detail*52)*(.65+.55*smooth(r0+60,r1*.68,r))
  }else if(world.terrain==='Mesa'){
   const raw=fbm(seed+941,x/380,z/380,3)
   const steps=4,scaled=raw*steps,idx=Math.floor(scaled),frac=scaled-idx
   const terraced=(idx+smooth(.72,.96,frac))/steps
   h=Math.max(0,terraced-.15)*140
  }
  return h*fade*seaMask
 }
 const colorAt=(h:number)=>{
  if(world.terrain==='Mesa'){
   if(h<12)return pal.ground
   if(h<42)return '#c48f64'
   if(h<78)return '#b87650'
   return '#d19b6e'
  }
  if(world.climate==='Winter'){
   if(h<18)return '#dde5ea'
   if(h<75)return '#c2ccd4'
   return '#eef3f6'
  }
  if(world.climate==='Arid'){
   if(h<20)return '#d4be96'
   if(h<85)return '#ba966c'
   return '#c8aa84'
  }
  if(h<18)return pal.meadow
  if(h<62)return world.climate==='Autumn'?'#8a7846':'#6d8156'
  if(h<125)return '#7b7c79'
  return '#e6edf1'
 }
 // Build ring vertex grid
 const grid:V[][]=[]
 for(let j=0;j<=rings;j++){
  const t=j/rings
  // Pack finer rings near the town edge for clean transitions
  const r=r0+(r1-r0)*Math.pow(t,1.22)
  const row:V[]=[]
  for(let i=0;i<spokes;i++){
   const a=i/spokes*Math.PI*2,x=Math.cos(a)*r,z=Math.sin(a)*r
   row.push(V(x,yBase+elev(x,z),z))
  }
  grid.push(row)
 }
 for(let j=0;j<rings;j++){
  for(let i=0;i<spokes;i++){
   const i2=(i+1)%spokes
   const a=grid[j][i],b=grid[j][i2],c=grid[j+1][i2],d=grid[j+1][i]
   const h=(a.y+b.y+c.y+d.y)/4-yBase
   s.quad(a,d,c,b,colorAt(h))
  }
 }
}

/** Build high-fidelity 3D geometry for any preset or procedurally generated environment. */
export function buildGeneratedSite(ctx:Context,site:SiteConfig,stats:SiteStats){
 const {l,q}=ctx
 if(site.kind==='Studio')return []
 const world=worldOf(site)
 const pal=paletteFor(world)
 const b=reserve(ctx)
 const angle=site.rotation*Math.PI/180,sn=Math.abs(Math.sin(angle)),cs=Math.abs(Math.cos(angle))
 const width=Math.max(Math.abs(b.x0),b.x1),depth=Math.max(Math.abs(b.z0),b.z1)
 const hx=Math.ceil(width*cs+depth*sn),hz=Math.ceil(depth*cs+width*sn)
 const keep={x0:-hx,x1:hx,z0:-hz,z1:hz}

 // Keep town extent compact enough that Mountains/Mesa surround the stadium visibly
 const rugged=world.terrain==='Mountains'||world.terrain==='Mesa'
 const planExtent=q===0
  ?Math.max(410,l.radius*3.3)
  :q===1
  ?(rugged?Math.min(540,Math.max(440,l.radius*3.8)):Math.min(960,Math.max(700,l.radius*5.2)))
  :(rugged?680:1280)

 const plan=planWorld({world,seed:site.seed,density:site.density,scale:site.scale,extent:planExtent,keep})
 stats.buildings=plan.buildings.length
 stats.estimated=plan.buildings.length
 stats.roads=plan.roads.length

 const parts=new Parts({target:'site',layer:'site'})
 const ground=new Surface(),asphalt=new Surface(),lines=new Surface(),water=new Surface()
 const stone=new Surface(),buildings=new Surface(),far=new Surface(),glass=new Surface()
 const win=new Surface(),trees=new Surface(),lamps=new Surface(),vehicles=new Surface()

 const groundSpan=world.terrain==='Flat'?4600:planExtent*2.05
 ground.box(V(0,-.835,0),groundSpan,.36,groundSpan,pal.ground)

 // Terrain annulus outside town core
 const flatR=world.terrain==='Flat'?Infinity:world.open?Math.hypot(hx,hz)+120:rugged?planExtent*.88:planExtent*.84
 if(world.terrain!=='Flat'){
  addTerrain(ground,world,site.seed,flatR,2450,plan.sea,q,pal)
 }

 // Open sea sheet on coastal worlds
 if(plan.sea){
  const {nx,nz,at}=plan.sea
  const tx=-nz,tz=nx,half=3200,reach=3000
  const p0=P(nx*at-tx*half,nz*at-tz*half),p1=P(nx*at+tx*half,nz*at+tz*half)
  const p2=P(nx*(at+reach)+tx*half,nz*(at+reach)+tz*half),p3=P(nx*(at+reach)-tx*half,nz*(at+reach)-tz*half)
  water.quad(V(p0.x,-.58,p0.z),V(p3.x,-.58,p3.z),V(p2.x,-.58,p2.z),V(p1.x,-.58,p1.z),pal.water)
 }

 const nearR=l.radius+250,midR=l.radius+640
 let treeCount=0,lampCount=0,carCount=0,pierCount=0,boatCount=0,fountainCount=0
 const maxTrees=q===0?140:q===1?380:640
 const maxLamps=q===0?0:q===1?56:88
 const maxCars=q===0?0:q===1?70:120
 const addTree=(x:number,z:number,r:number,high=true)=>{
  if(treeCount>=maxTrees)return
  treeCount++
  garden(trees,V(x,-.54,z),(.8+r*.52)*clamp(site.scale,.7,1.4),r,q>0&&high,world.climate)
 }

 // Cells: land cover, water, parks, squares, sports, parking, farms, piers
 const farmTones=world.climate==='Winter'
  ?['#e1e7ec','#d7e0e6','#e8edf1']
  :world.climate==='Arid'
  ?['#ceb98e','#c4aa7e','#bfa577']
  :world.climate==='Autumn'
  ?['#a7914c','#8e8344','#b89452','#7c7e47']
  :['#899c5e','#9ba864','#768f54','#a69c65']

 for(const c of plan.cells){
  const pad=c.pad??c.pts
  if(pad.length<3)continue
  if(c.use==='water'){
   if(c.water&&c.water.length>=3&&area(pad)-area(c.water)>40){
    // Stepped quay or beach collar with the water basin cut cleanly out
    stone.polygon([flat(pad),flat([...c.water].reverse())],-.54,pal.shore,-.62,shade(pal.shore,.82))
    water.polygon([flat(c.water)],-.575,pal.water)
   }else{
    water.polygon([flat(pad)],-.575,pal.water)
   }
   // Piers & boats on coastal waterfronts near stadium
   if(world.water==='Coast'&&q>=1&&c.d<l.radius+540&&pierCount<10){
    for(let i=0;i<c.pts.length&&pierCount<10;i++){
     if(!c.shore[i])continue
     const a=c.pts[i],bb=c.pts[(i+1)%c.pts.length],len=dist(a,bb)
     if(len<18)continue
     const mx=(a.x+bb.x)/2,mz=(a.z+bb.z)/2
     const dx=(bb.x-a.x)/len,dz=(bb.z-a.z)/len
     // Inward normal into the wet cell
     const inx=-dz,inz=dx
     const pc=centroid(c.pts)
     const dot=(pc.x-mx)*inx+(pc.z-mz)*inz
     const nx=dot>=0?inx:-inx,nz=dot>=0?inz:-inz
     const pLen=24+randomAt(c.seed,i)*12
     const center=P(mx+nx*(pLen/2+2),mz+nz*(pLen/2+2))
     stone.box(V(center.x,-.38,center.z),pLen,.45,3.8,'#98846d',yawOf(nx,nz))
     pierCount++
     if(q>=1&&boatCount<14){
      const side=randomAt(c.seed+2,i)<.5?-1:1
      const bp=P(mx+nx*(pLen*.65)-nz*side*5.2,mz+nz*(pLen*.65)+nx*side*5.2)
      addBoat(buildings,vehicles,bp,nx,nz,randomAt(c.seed+9,i))
      boatCount++
     }
     break
    }
   }
   continue
  }

  if(c.use==='plaza'){
   stone.polygon([flat(pad)],-.508,pal.plaza)
   continue
  }

  if(c.use==='square'){
   stone.polygon([flat(pad)],-.51,pal.plaza)
   const innerSq=inset(pad,3.5)
   if(innerSq&&area(innerSq)>40)stone.polygon([flat(innerSq)],-.498,shade(pal.plaza,1.06))
   const ctr=centroid(pad)
   if(q>=1&&c.ring<=2&&c.d<midR&&fountainCount<4){
    addFountain(stone,water,ctr,-.49)
    fountainCount++
   }
   if(c.d<midR){
    for(let i=0;i<pad.length;i+=Math.max(1,Math.floor(pad.length/4))){
     const p=pad[i]
     addTree(p.x*.74+ctr.x*.26,p.z*.74+ctr.z*.26,randomAt(c.seed,i),q>0)
    }
   }
   continue
  }

  if(c.use==='park'||c.use==='meadow'||c.use==='woods'){
   ground.polygon([flat(pad)],-.555,c.use==='meadow'?pal.meadow:pal.grass)
   const bnd=bounds(pad)
   if(c.use==='park'&&c.d<midR){
    // Diagonal park walking paths
    const pA=pt3(bnd.c,bnd.ux,bnd.uz,-bnd.len*.44,0,0),pB=pt3(bnd.c,bnd.ux,bnd.uz,bnd.len*.44,0,0)
    ribbon(stone,[P(pA.x,pA.z),P(pB.x,pB.z)],2.4,-.535,pal.plaza)
    if(q>=1&&bnd.len>55&&bnd.wid>40&&randomAt(c.seed,77)<.45){
     water.rod(V(bnd.c.x,-.55,bnd.c.z),V(bnd.c.x,-.52,bnd.c.z),Math.min(12,bnd.wid*.22),pal.water,10,Math.min(12,bnd.wid*.22))
    }
   }
   const treeBudget=c.d>midR+250?0:c.use==='woods'?(q===0?4:10):c.use==='park'?(q===0?3:8):(q===0?2:4)
   for(let k=0;k<treeBudget;k++){
    const u=(randomAt(c.seed,k*3)-.5)*bnd.len*.76,v=(randomAt(c.seed,k*3+1)-.5)*bnd.wid*.76
    const tp=pt3(bnd.c,bnd.ux,bnd.uz,u,0,v)
    addTree(tp.x,tp.z,randomAt(c.seed,k*3+2),c.d<nearR)
   }
   continue
  }

  if(c.use==='farm'){
   const col=pick(farmTones,Math.floor(randomAt(c.seed,1)*farmTones.length))
   ground.polygon([flat(pad)],-.56,col)
   if(c.d<midR+150&&q>=1){
    for(const st of stations(pad,26,12,12).slice(0,4)){
     addTree(st.p.x,st.p.z,randomAt(c.seed,st.p.x),false)
    }
   }
   continue
  }

  if(c.use==='sports'){
   ground.polygon([flat(pad)],-.555,pal.grass)
   const inn=inset(pad,3.5)
   if(inn){
    const bnd=bounds(inn)
    if(bnd.len>24&&bnd.wid>20)addSportsComplex(stone,ground,bnd.c,bnd.ux,bnd.uz,bnd.len,bnd.wid)
   }
   continue
  }

  if(c.use==='parking'){
   const inn=inset(pad,2.5)
   if(inn){
    const bnd=bounds(inn)
    if(bnd.len>16&&bnd.wid>12)addParkingLot(asphalt,lines,vehicles,bnd.c,bnd.ux,bnd.uz,bnd.len,bnd.wid,site.density,c.seed,q)
   }
   continue
  }

  if(c.use==='campus'){
   ground.polygon([flat(pad)],-.555,pal.grass)
   if(c.parking){
    const pb=bounds(c.parking)
    addParkingLot(asphalt,lines,vehicles,pb.c,pb.ux,pb.uz,pb.len,pb.wid,site.density,c.seed+4,q)
   }
   if(c.d<midR){
    const bnd=bounds(pad)
    for(let k=0;k<(q===0?2:6);k++){
     const p=pt3(bnd.c,bnd.ux,bnd.uz,(randomAt(c.seed+3,k)-.5)*bnd.len*.6,0,(randomAt(c.seed+4,k)-.5)*bnd.wid*.35)
     addTree(p.x,p.z,randomAt(c.seed+5,k),c.d<nearR)
    }
   }
   continue
  }

  // Lots & court yard ground
  if(world.climate==='Winter'||world.green>.25){
   ground.polygon([flat(pad)],-.56,world.height<10?pal.grass:pal.plaza)
  }
 }

 // Roads, bridges, canals, rail, markings, streetlights, vehicles
 let trainPlaced=false
 for(const road of plan.roads){
  if(road.kind==='hedge'){
   if(q>=1&&road.d<midR){
    for(const st of stations(road.pts,18,9,9).slice(0,5)){
     addTree(st.p.x,st.p.z,randomAt(road.seed,st.p.x),false)
    }
   }
   continue
  }
  if(road.kind==='canal'){
   ribbon(water,road.pts,road.w-2.6,-.575,pal.water)
   edgeRibbon(stone,road.pts,road.w-2.6,-.58,.12,1,pal.curb)
   edgeRibbon(stone,road.pts,road.w-2.6,-.58,.12,-1,pal.curb)
   if(q>=1&&road.d<nearR){
    for(const st of stations(road.pts,28,14,14).slice(0,4)){
     const nx=-st.dz*(road.w/2-.5),nz=st.dx*(road.w/2-.5)
     addTree(st.p.x+nx,st.p.z+nz,randomAt(road.seed,1),true)
    }
   }
   continue
  }
  if(road.bridge){
   addBridge(road,asphalt,stone,lines,q,pal)
   continue
  }
  if(road.kind==='rail'){
   ribbon(asphalt,road.pts,5.4,-.53,'#88837c')
   for(const off of [-.75,.75]){
    const shifted=road.pts.map((p,idx)=>{
     const other=road.pts[idx<road.pts.length-1?idx+1:idx-1]??p
     const dx=other.x-p.x,dz=other.z-p.z,len=Math.hypot(dx,dz)||1
     const sign=idx<road.pts.length-1?1:-1
     return P(p.x-dz/len*off*sign,p.z+dx/len*off*sign)
    })
    ribbon(vehicles,shifted,.14,-.495,'#5e6469')
   }
   if(q>=1&&!trainPlaced&&road.d<l.radius+340&&polyLen(road.pts)>52){
    addTrain(vehicles,win,road)
    trainPlaced=true
   }
   continue
  }

  // Standard street / arterial / lane
  const fullLen=polyLen(road.pts)
  const trimA=road.ends[0]>0?Math.min(road.ends[0]/2,fullLen*.3):0
  const trimB=road.ends[1]>0?Math.min(road.ends[1]/2,fullLen*.3):0
  const seg=fullLen>trimA+trimB+1?trim(road.pts,trimA,fullLen-trimB):road.pts
  ribbon(asphalt,seg,road.w,-.52,road.kind==='lane'?'#8a877f':pal.road)
  // Fill intersection pad cleanly at both ends so junctions never show cracks
  for(const [endIdx,ep] of [[0,road.pts[0]],[1,road.pts[road.pts.length-1]]] as const){
   if(road.ends[endIdx]>0&&road.d<midR+200){
    const sz=Math.max(road.w,road.ends[endIdx])
    asphalt.box(V(ep.x,-.525,ep.z),sz,.01,sz,pal.road)
   }
  }
  if(road.kind==='arterial'){
   ribbon(lines,seg,.15,-.495,'#ddd3a1')
  }
  if(q>=1&&road.d<nearR+180&&road.kind!=='lane'){
   edgeRibbon(stone,seg,road.w,-.52,.06,1,pal.curb)
   edgeRibbon(stone,seg,road.w,-.52,.06,-1,pal.curb)
   // Crosswalks at arterial junctions
   if(road.kind==='arterial'&&seg.length>=2){
    for(const end of [0,1]){
     if(road.ends[end]<8)continue
     const a=end===0?seg[0]:seg[seg.length-1],b=end===0?seg[1]:seg[seg.length-2]
     const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
     if(len<4)continue
     const ux=dx/len,uz=dz/len,yaw=yawOf(ux,uz)
     for(let k=-3;k<=3;k++){
      const p=pt3(P(a.x+ux*2.4,a.z+uz*2.4),ux,uz,0,-.492,k*(road.w*.11))
      lines.box(p,2.8,.015,.42,'#f2eee0',yaw)
     }
    }
   }
   // Streetlights & cars on near arterials/streets
   if(road.d<nearR+100&&site.details){
    if(road.kind==='arterial'&&lampCount<maxLamps){
     for(const st of stations(seg,36,16,16)){
      if(lampCount>=maxLamps)break
      const ox=-st.dz*(road.w/2+.75),oz=st.dx*(road.w/2+.75)
      const lp=V(st.p.x+ox,-.5,st.p.z+oz)
      stone.rod(lp,up(lp,5.4),.085,'#4c5558',5,.055)
      lamps.box(up(lp,5.35),.65,.14,.5,'#fff0c2')
      lampCount++
     }
    }
    if(carCount<maxCars){
     for(const st of stations(seg,30,14,14)){
      if(carCount>=maxCars)break
      const r=randomAt(site.seed+road.seed*17,Math.floor(st.p.x+st.p.z))
      if(r>site.density*.65)continue
      const side=r<.32?1:-1
      const ox=-st.dz*(road.w*.24*side),oz=st.dx*(road.w*.24*side)
      automobile(vehicles,st.p.x+ox,st.p.z+oz,r*1.5,-.485,Math.atan2(st.dx*side,st.dz*side))
      carCount++
     }
    }
   }
  }
 }

 // Buildings
 for(const bld of plan.buildings){
  if(bld.d>flatR-14)continue
  const near=bld.d<nearR,mid=bld.d<midR
  addBuilding(bld,near,mid,q,pal,world,buildings,far,glass,win,stone,lamps)
 }

 parts.emit(ground,'Site ground and open space','context',{cast:false})
 parts.emit(asphalt,'Streets','asphalt',{cast:false})
 parts.emit(lines,'Markings and parking','asphalt',{cast:false})
 parts.emit(water,'Waterfront','water',{cast:false})
 parts.emit(stone,'Public space','stone')
 parts.emit(buildings,'Neighboring buildings','context')
 parts.emit(far,'Distant blocks','context',{cast:false,receive:false})
 parts.emit(glass,'Glazing','glass',{cast:false})
 parts.emit(win,'Illuminated rooms','window',{cast:false})
 parts.emit(trees,'Landscaping','plants')
 parts.emit(lamps,'Path lights','lamp',{cast:false})
 parts.emit(vehicles,'Vehicles','metal',{cast:false})

 for(const m of parts.list)m.geometry.rotateY(angle)
 if(q&&site.details)arrivals(ctx,site,parts,false)
 return parts.list
}
