import {enclosed,hasRoof,roofDepth,roofGap,type Layout,type Zone} from '../engine/layout'
import {arc,atDistance,distanceAt,flat,sample,shifted,type Edge,type Sample} from '../engine/plan'
import {boardPlaces,clamp,isCorner,isHung,segments,type Board,type Segment} from '../model/project'
import type {Context,Parts} from './types'
import {Surface,V,add,mix,mul,outward,radial,shade,tangent,up,type Tone} from './surface'
import {boardTexture,signTexture} from './textures'
import {doorPositions,exteriorHeight} from './facade'
import {roofSection} from './roof'

/** How far behind a stand's back row the pavement is clear of its wall and its concourses. */
export function behind({p,l}:Context,z:Zone){
 const st=p.stands[z.side],a=p.facade
 return Math.max(.61,...z.decks.map(d=>{const w=l.walks[d.key];return w?Math.max(w.outer.d0-z.back.d0,w.outer.d1-z.back.d1)+.9:0}),st.facade?a.offset+a.depth+((st.facadeStyle??a.style)==='Wave'?a.wave:0)+.9:0)
}
/** How far to each side of a way in, as a fraction of the stand, nothing stands on the pavement. */
export const doorway=(l:Layout,z:Zone,margin:number)=>(Math.min(9.7,z.length/doorPositions(z,l).length*.64)/2+margin)/z.length

/** The part of a stand, as fractions of its length, where a board comes down to the pavement behind it. */
export type Tower={part:Segment;at:number;half:number}
type Face={surface:Surface;aspect:number;classic:boolean}
/** What a board is drawn with. Its screens are kept by their proportions, so that no picture is stretched over one. */
type Kit={ctx:Context;metal:Surface;light:Surface;names:Surface;faces:Map<string,Face>;towers:Tower[]}
/** The width of a plain board at its usual size. The larger designs are set out for the size of the venue. */
const widths=(l:Layout,kind:Board)=>Math.min(['End board','Corner','Freestanding','Center hung','Cylinder','Wraparound'].includes(kind)?15:25,l.plan.b*.64)
const casing='#1b2227',frame='#23282d',deck='#7d8384',white='#ffffff'

function face(k:Kit,aspect:number,classic=false){
 // The usual picture is good for anything near its own shape.
 const shape=classic?2.4:aspect>1.3&&aspect<2.5?1.9:Math.max(.5,aspect<1.3?Math.round(aspect*4)/4:Math.round(aspect*2)/2)
 const key=(classic?'classic ':'')+shape
 let f=k.faces.get(key)
 if(!f){f={surface:new Surface(),aspect:shape,classic};k.faces.set(key,f)}
 return f.surface
}
/** A cabinet with a screen on it, seen from the side its normal points away from. `tip` turns the screen down to the seats below, in degrees. */
function screen(k:Kit,at:Sample,w:number,h:number,{tip=0,depth=.72,rim=.26,classic=false,tone=casing as Tone}={}){
 const a=tip*Math.PI/180,sn=Math.sin(a),cs=Math.cos(a),x=tangent(at),o=outward(at)
 const y=V(-o.x*sn,cs,-o.z*sn),z=V(-o.x*cs,-sn,-o.z*cs)
 k.metal.prism(at,mul(x,w+rim*2),mul(y,h+rim*2),mul(z,depth),tone)
 const corner=(i:number,j:number)=>add(add(add(V(at.x,at.y,at.z),mul(z,depth/2+.011)),mul(x,i*w/2)),mul(y,j*h/2))
 face(k,w/h,classic).quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),white)
 // The frame on the back of a board that people outside see.
 if(k.ctx.q&&w>3&&!isHung(k.ctx.p.equipment.board)){
  const back=mul(z,-depth/2-.09),rows=Math.max(2,Math.round(h/3.5)),posts=Math.max(2,Math.round(w/3.5)),on=(i:number,j:number)=>add(add(add(V(at.x,at.y,at.z),back),mul(x,i*w/2)),mul(y,j*h/2))
  for(let i=0;i<=posts;i++)k.metal.beam(on(i/posts*2-1,-1),on(i/posts*2-1,1),.16,.16,deck)
  for(let j=0;j<=rows;j++)k.metal.beam(on(-1,j/rows*2-1),on(1,j/rows*2-1),.14,.14,deck)
 }
 /** The sides of the cabinet, for what joins it to the next. */
 const side=(i:number,j:number)=>add(add(V(at.x,at.y,at.z),mul(x,i*(w/2+rim))),mul(y,j*(h/2+rim)))
 return{left:[side(-1,-1),side(-1,1)] as const,right:[side(1,-1),side(1,1)] as const}
}
/** The stadium's name on a long panel, as high as a ninth of its width. */
function nameplate(k:Kit,at:Sample,w:number,tone:Tone=casing){
 const h=w/9
 k.metal.bay(at,w+.4,h+.36,.4,tone)
 const a=radial(at,-w/2,-.212,-h/2),b=radial(at,w/2,-.212,-h/2)
 k.names.quad(a,b,up(b,h),up(a,h),white)
}
/** The same place seen from `angle` radians to one side. */
const turned=(at:Sample,angle:number):Sample=>{
 const c=Math.cos(angle),s=Math.sin(angle)
 return{...at,nx:at.nx*c-at.nz*s,nz:at.nx*s+at.nz*c}
}
/** A band of screens all the way round. `path` gives points round it in even steps, with normals that point out. */
function loop(k:Kit,path:(t:number)=>Sample,low:number,tall:number,pictures:number,within=true){
 const m=Math.max(2,Math.ceil(72/pictures)),n=pictures*m
 const at=Array.from({length:n},(_,i)=>({...path(i/n),y:low}))
 let round=0
 for(let i=0;i<n;i++){const a=at[i],b=at[(i+1)%n];round+=Math.hypot(a.x-b.x,a.z-b.z)}
 const print=face(k,round/pictures/tall)
 for(let i=0;i<n;i++){
  const a=at[i],b=at[(i+1)%n],u=(i%m)/m,v=(i%m+1)/m
  const outA=radial(a,0,.15),outB=radial(b,0,.15)
  print.quad(outB,outA,up(outA,tall),up(outB,tall),white,1-v,0,1-u,1)
  if(within){
   const inA=radial(a,0,-.15),inB=radial(b,0,-.15)
   print.quad(inA,inB,up(inB,tall),up(inA,tall),white,u,0,v,1)
  }
  for(const y of [0,tall])k.metal.beam(up(a,y),up(b,y),.5,.24,frame)
 }
}
const circle=(r:number)=>(t:number):Sample=>{
 const a=t*Math.PI*2
 return{x:Math.cos(a)*r,y:0,z:Math.sin(a)*r,nx:Math.cos(a),nz:Math.sin(a)}
}
/** An oval with flattened sides, like the field below it, divided into equal lengths. */
function oval(rx:number,rz:number){
 const n=180,pull=2/2.7
 const raw=Array.from({length:n+1},(_,i)=>{
  const a=i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a)
  return{x:Math.sign(c)*Math.abs(c)**pull*rx,z:Math.sign(s)*Math.abs(s)**pull*rz}
 })
 const far=[0]
 for(let i=1;i<=n;i++)far.push(far[i-1]+Math.hypot(raw[i].x-raw[i-1].x,raw[i].z-raw[i-1].z))
 return(t:number):Sample=>{
  const s=t*far[n]
  let i=1
  while(i<n&&far[i]<s)i++
  const a=raw[i-1],b=raw[i],f=(s-far[i-1])/(far[i]-far[i-1]),dx=b.x-a.x,dz=b.z-a.z,r=Math.hypot(dx,dz)
  return{x:a.x+dx*f,y:0,z:a.z+dz*f,nx:dz/r,nz:-dx/r}
 }
}

/** What a cable from a point over the field is made fast to: the roof above it or, where that is open, the nearest edge of the roof. */
function fixing({p,l}:Context){
 const r=p.roof,y=l.roofY,venue=l.plan.venue
 const drawn=r.kind==='Freeform'?venue?.drawn?.roof:undefined
 if(drawn)return(x:number,z:number)=>{
  if(!drawn.covers(x,z)){
   const a=Math.atan2(z-drawn.center.z,x-drawn.center.x),{inner}=drawn.reach(a)
   x=drawn.center.x+Math.cos(a)*(inner+1);z=drawn.center.z+Math.sin(a)*(inner+1)
  }
  return V(x,drawn.height(x,z)-drawn.thickness,z)
 }
 if(r.kind==='Surveyed'){
  const share=venue?.slides?r.opening:1,hole=share>.02?venue?.opening:undefined
  return(x:number,z:number)=>{
   if(!hole)return V(x,y,z)
   const k=((z/(hole[0]*share))**4+(x/(hole[1]*share))**4)**.25
   return k<1&&k>.01?V(x/k*1.02,y,z/k*1.02):V(x,y,z)
  }
 }
 // The roof rises from the front of the canopies to its middle.
 const ctx={p,l} as Context
 const rim=l.zones.flatMap(z=>!z.decks.length||!hasRoof(p,z.side)?[]:Array.from({length:8},(_,i)=>sample(l.plan,z.part,i/8,roofSection(ctx,z,1),false)))
 if(!rim.length)return(x:number,z:number)=>V(x,y,z)
 const dome=r.kind==='Dome',middle=y+(dome?r.dome:r.kind==='Retractable'?3.7:2.6)
 const gap=roofGap(p,Math.max(...l.zones.filter(z=>z.part==='north'||z.part==='south').map(z=>Math.abs(sample(l.plan,z.part,.5,roofSection(ctx,z,1)).x))))
 const height=(x:number,z:number)=>{
  const a=Math.atan2(z,x)
  let edge=rim[0],off=9
  for(const e of rim){const d=Math.abs(Math.atan2(Math.sin(Math.atan2(e.z,e.x)-a),Math.cos(Math.atan2(e.z,e.x)-a)));if(d<off){off=d;edge=e}}
  const t=Math.max(0,1-Math.hypot(x,z)/Math.hypot(edge.x,edge.z)),f=dome?Math.sin(t*Math.PI/2):t
  return edge.y+(middle-edge.y)*f
 }
 return(x:number,z:number)=>{
  const open=gap>Math.abs(x)
  return V(open?(x<0?-gap:gap)*1.01:x,open?middle+.4:height(x,z),z)
 }
}
/** One screen all the way round, with curved corners, five more underneath that face the floor, and a round truss over it for speakers and lights.
 * `level` is the height of a place on it above its lowest screen, which is `w` times 1.533 below its top. */
function wraparound(k:Kit,w:number,level:(v:number)=>number,cable:(from:V,thick?:number)=>void){
 const {ctx,metal,light}=k,half=w*.81,bend=half*.55,high=half*1.12,drop=w*.166,low=level(drop),top=low+high,n=12,black='#15181b'
 const ring=(r:number,y:number)=>Array.from({length:4},(_,k)=>Array.from({length:n+1},(_,i)=>{const a=(k+i/n)*Math.PI/2,c=Math.cos(a),d=Math.sin(a),sx=k===0||k===3?1:-1,sz=k<2?1:-1;return V(sx*(half-bend)+c*(bend+r),y,sz*(half-bend)+d*(bend+r))})).flat()
 const edge=ring(0,low),crown=ring(.25,top),skirt=ring(.18,low)
 const run=edge.map((p,i)=>{const q=edge[(i+1)%edge.length];return Math.hypot(q.x-p.x,q.z-p.z)}),all=run.reduce((a,b)=>a+b,0)
 const print=face(k,all/4/high),cap=w*.127
 // The picture is shown four times round, once to each side of the floor.
 let at=-run.slice(0,Math.floor(n/2)).reduce((a,b)=>a+b,0)
 for(const [i,a] of edge.entries()){
  const j=(i+1)%edge.length,b=edge[j],len=run[i]
  if(len<1e-6)continue
  const u0=((at/all*4)%1+1)%1
  // A panel that crosses from one picture to the next is drawn in two.
  for(let f=0;f<1-1e-6;){
   const u=(u0+f*len/all*4)%1,step=Math.min(1-f,(1-u+1e-9)/(len/all*4)),p=mix(a,b,f),q=mix(a,b,Math.min(1,f+step)),v=Math.min(1,u+step*len/all*4)
   if(step>1e-6)print.quad(q,p,up(p,high),up(q,high),white,1-v,0,1-u,1)
   f+=step
  }
  at+=len
  metal.quad(crown[j],crown[i],up(crown[i],cap),up(crown[j],cap),ctx.p.equipment.brand);metal.quad(up(crown[i],cap),up(crown[i],0),up(crown[j],0),up(crown[j],cap),black)
  metal.beam(up(crown[i],cap+.05),up(crown[j],cap+.05),.34,.16,black);metal.beam(skirt[i],skirt[j],.5,.34,black)
  metal.tri(V(0,top+.6,0),up(crown[j],.6),up(crown[i],.6),'#1b1e22')
 }
 // Underneath: one picture flat to the floor, and one on each side leaning down to the seats beside the court.
 const u=w*.305,wide=w*.277,floor=level(0),out=half-.35,flat=face(k,1),corner=(x:number,z:number)=>V(x*u,floor,z*u)
 flat.quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),white)
 const lean=face(k,(u+wide)/Math.hypot(out-u,drop))
 for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1]]){
  const p=(k:number,r:number,y:number)=>V(x*r-z*k,y,z*r+x*k)
  lean.quad(p(u,u+.1,floor),p(-u,u+.1,floor),p(-wide,out,low-.05),p(wide,out,low-.05),white)
  metal.quad(p(-u,u+.1,floor+.3),p(u,u+.1,floor+.3),p(wide,out,low+.25),p(-wide,out,low+.25),black)
  const turn=half-bend*.34;metal.tri(p(wide,out,low-.02),V((x-z)*turn,low,(z+x)*turn),p(u,u+.1,floor),black);metal.tri(V((x+z)*turn,low,(z-x)*turn),p(-wide,out,low-.02),p(-u,u+.1,floor),black)
 }
 const rig=half*1.28,lift=top+w*.377,deep=w*.078,point=(i:number,y=0)=>V(Math.cos(i*Math.PI/20)*rig,lift+y,Math.sin(i*Math.PI/20)*rig)
 for(let i=0;i<40;i++){
  for(const y of [0,deep])metal.beam(point(i,y),point(i+1,y),.12,.12,'#24272b')
  if(ctx.q)metal.beam(point(i,i%2*deep),point(i+1,(i+1)%2*deep),.07,.07,'#24272b')
  if(i%5===0){cable(point(i,deep),.07);metal.box(point(i,-w*.122),w*.078,w*.188,w*.078,'#17191c')}
  else if(i%5===2||i%5===3)light.box(point(i,-.25),.34,.24,.34,'#fff4d8')
 }
 for(const x of [-1,1])for(const z of [-1,1])cable(V(x*half*.5,top+1,z*half*.5),.11)
}
/** Boards over the middle of the field. They keep below the roof, and above the line from the last row to the far side of the field. */
function hung(k:Kit){
 const {ctx,metal}=k,{p,l}=ctx,e=p.equipment,{a,b}=l.plan,steel=p.structure.steel,kind=e.board,hold=fixing(ctx)
 const W=widths(l,kind),halo=kind==='Halo',ring=kind==='Oval ring',twin=kind==='Twin screens'
 const around=halo?circle(b*.89):oval(b*.86,a*.76)
 /** How tall the whole board is, and how far it reaches from the middle, at its usual size. */
 const tall=halo?2.25:ring?clamp(b*.095,1.5,4.2):{'Tapered':W*.72,'Octagon':W*.62,'Cylinder':W*.46,'Stacked':W*.9,'Wraparound':W*1.533,'Twin screens':W*.95}[kind as string]??W*.52+.51
 const reach=halo?b*.89:ring?b*.86:twin?W*1.1:kind==='Wraparound'?W*.81:W*.9
 const floor=(r:number)=>Math.max(5.5,(l.maxSeatY+1.2)*(b+Math.min(r,b*.8))/(2*b+l.maxDepth)),top=l.roofY-.6
 const wide=halo||ring
 let scale=e.boardSize??1
 while(scale>.3&&(top-floor(wide?reach:reach*scale)<tall*scale||!wide&&reach*scale>b*(twin?1.7:1.1)))scale*=.95
 const h=tall*scale,w=W*scale,low=floor(wide?reach:reach*scale)
 const y=Math.max(low+h/2,Math.min(top-h/2,Math.max(l.roofY*.59,9.5)))
 const cable=(from:V,thick=.092)=>{
  const to=hold(from.x,from.z)
  if(to.y>from.y)metal.beam(from,up(to,.15),thick,thick,steel)
 }
 const level=(v:number)=>v-h/2+y
 /** The place of a screen on the side of a box round the middle. */
 const side=(angle:number,out:number,y:number):Sample=>({x:Math.cos(angle)*out,z:Math.sin(angle)*out,y,nx:-Math.cos(angle),nz:-Math.sin(angle)})
 if(wide){
  const round=ring?2*Math.PI*Math.sqrt((b*.86)**2/2+(a*.76)**2/2):2*Math.PI*reach
  loop(k,around,y-h/2,h,halo?8:clamp(Math.round(round/h/9),4,12))
  const n=ring?16:8
  for(let i=0;i<n;i++)cable({...around((i+.5)/n),y:y+h/2},.065)
  return
 }
 if(kind==='Cylinder'){
  loop(k,circle(w*.67),y-h/2,h,5,false)
  for(const v of [0,h])metal.polygon([Array.from({length:40},(_,i)=>circle(w*.67)(i/40)).flatMap(p=>[p.x,p.z])],y-h/2+v,frame)
  for(let i=0;i<8;i++)cable({...circle(w*.67)(i/8),y:y+h/2},.065)
  return
 }
 if(kind==='Tapered'){
  const H=w*.5,bottom=h-H-.4,mid=level(bottom+.2+H/2),lean=14,out=w/2+.5+Math.sin(lean*Math.PI/180)*H/2
  const faces=[0,1,2,3].map(i=>screen(k,side(i*Math.PI/2,out,mid),w,H,{tip:lean}))
  // The next one round to the right of each is the one before it.
  for(const [i,f] of faces.entries()){const next=faces[(i+3)%4];metal.quad(f.right[0],next.left[0],next.left[1],f.right[1],frame)}
  const top=level(h),half=out+Math.sin(lean*Math.PI/180)*H/2
  for(const j of [0,1])metal.polygon([faces.flatMap(f=>[f.right[j],f.left[j]]).flatMap(q=>[q.x,q.z])],faces[0].left[j].y,frame)
  // A narrow band below, upright, for those on the lowest rows.
  const band=w*.1
  for(let i=0;i<4;i++)screen(k,side(i*Math.PI/2,w*.44,level(band/2+.1)),w*.88-.4,band,{rim:.1,depth:.4})
  metal.box(V(0,level(0)+.05,0),w*.88,.16,w*.88,frame)
  for(const x of [-1,1])for(const z of [-1,1]){cable(V(x*half*.9,top,z*half*.9),.12);metal.beam(V(x*half*.9,top,z*half*.9),V(x*w*.4,level(bottom),z*w*.4),.2,.2,steel)}
  return
 }
 if(kind==='Octagon'){
  const H=w*.5,narrow=w*.5,out=w/2+narrow/Math.SQRT2+.3,mid=level(h-H/2-.3)
  const ring=Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,f=i%2?narrow:w;return{a,f,out:i%2?(w/2+out)/Math.SQRT2:out}})
  const faces=ring.map(s=>screen(k,side(s.a,s.out,mid),s.f-.5,H))
  for(const [i,f] of faces.entries()){const next=faces[(i+7)%8];metal.quad(f.right[0],next.left[0],next.left[1],f.right[1],casing)}
  const plan=(grow:number)=>ring.flatMap(s=>{const c=side(s.a,s.out+grow,0),q=radial(c,s.f/2);return[q.x,q.z]})
  metal.polygon([plan(.5)],level(h),frame,level(h)-.35,e.brand)
  metal.polygon([plan(.1)],level(h-H-.5),frame)
  // The skirt draws in below the screens.
  const skirt=ring.map(s=>{const c=side(s.a,s.out+.1,level(h-H-.5)),d=side(s.a,s.out*.72,level(0));return[radial(c,s.f/2),radial(d,s.f*.36)] as const})
  for(const [i,a] of skirt.entries()){const b=skirt[(i+1)%8];metal.quad(a[1],b[1],b[0],a[0],e.brand)}
  metal.polygon([skirt.flatMap(s=>[s[1].x,s[1].z])],level(0),frame)
  for(const s of ring)cable({...side(s.a,s.out*.8,level(h))})
  return
 }
 if(kind==='Stacked'){
  const crown=w*.14,belt=w*.17,H=w*.47,mid=level(belt+.3+H/2+w*.02)
  for(let i=0;i<4;i++)screen(k,side(i*Math.PI/2,w*.52,mid),w*.96,H)
  for(const v of [-1,1])metal.box(V(0,mid+v*(H/2+.2),0),w*1.02,.24,w*1.02,frame)
  loop(k,circle(w*.48),level(0),belt,3,false)
  metal.polygon([Array.from({length:32},(_,i)=>circle(w*.48)(i/32)).flatMap(p=>[p.x,p.z])],level(0),frame)
  loop(k,circle(w*.94),level(h-crown),crown,6)
  for(let i=0;i<4;i++){
   const q=circle(w*.94)((i+.5)/4),y=level(h-crown/2)
   metal.beam({...q,y},V(-q.x,y,-q.z),.26,.4,steel)
  }
  for(let i=0;i<8;i++)cable({...circle(w*.94)((i+.5)/8),y:level(h)})
  return
 }
 if(kind==='Wraparound'){wraparound(k,w,level,cable);return}
 if(twin){
  // Two long screens for the stands along the field, closed at their ends by a smaller one for each end.
  const L=h*2.3,off=L*.18,end=off*2-1
  for(const i of [0,1]){
   const at=side(i*Math.PI,off,y)
   screen(k,at,L,h,{depth:.9})
   for(const u of [-.45,-.15,.15,.45])cable(radial(at,L*u,0,h/2),.12)
  }
  for(const i of [1,3])screen(k,side(i*Math.PI/2,L/2-.6,y),end,h-.6)
  for(const u of [-.45,-.15,.15,.45])for(const v of [-.46,.46])metal.beam(V(-off,y+h*v,L*u),V(off,y+h*v,L*u),.3,.3,steel)
  return
 }
 for(let i=0;i<4;i++){
  const at=side(i*Math.PI/2,w*.57,y),H=w*.52
  screen(k,at,w,H)
  for(const x of [-.37,.37])cable(radial(at,w*x,0,H/2))
 }
}

/** Where a board at a stand goes: under the front of its roof, fixed to the edge of the roof and rising over it, on the pavement behind its wall, or on the ground where no stand is. */
type Spot={z:Zone;way:'roof'|'edge'|'wall'|'ground';at:Sample;edge:Edge;t:number;h:number;top:number;length:number}
/** `half` is how far its posts stand to each side of its middle, in metres, and `span` how much of the bend it needs to itself. */
function spot({ctx}:Kit,part:Segment,w:number,h:number,half:number,t=.5,ground=3,span=w*1.3):Spot{
 const {p,l}=ctx,{plan}=l,z=l.zones[segments.indexOf(part)],stand=z.decks.length>0
 const drawn=p.roof.kind==='Freeform'&&stand?plan.venue?.drawn?.roof:undefined
 const roofed=stand&&hasRoof(p,z.side)&&!(isCorner(part)&&p.roof.kind==='Stand canopy')
 const at=(t:number,edge:Edge,y:number)=>({...sample(plan,part,t,edge,false),y})
 if(!stand){
  const edge=flat(ground,0)
  return{z,way:'ground',at:at(t,edge,Math.max(h/2+(ground<3?0:3),Math.min(l.roofY,w*.89))),edge,t,h,top:l.roofY,length:arc(plan,part,edge).length}
 }
 if(roofed){
  // From the last row everyone still sees the far side of the field under it.
  const eye=z.height+1.2,back=Math.max(z.back.d0,z.back.d1),far=2*(isCorner(part)?Math.min(plan.a,plan.b):part==='north'||part==='south'?plan.b:plan.a)
  const room=(d:number,top:number)=>top-1.8-eye*(d+far)/(back+far)-.3
  let d=Math.max(.5,z.back.d0-(roofDepth(p,z)||p.roof.depth)+1.5),top=l.roofY,point=at(t,shifted(z.back,d-z.back.d0),0)
  if(drawn){
   // Hang it just behind the opening, wherever a drawn roof puts that.
   for(d=z.back.d0;d>1;d--){
    point=at(t,shifted(z.back,d-z.back.d0),0)
    const dx=point.x-drawn.center.x,dz=point.z-drawn.center.z
    if(Math.hypot(dx,dz)<=drawn.reach(Math.atan2(dz,dx)).inner+2)break
   }
   top=drawn.height(point.x,point.z)-drawn.thickness
  }else{
   const front=p.roof.kind==='Surveyed'?undefined:roofSection(ctx,z,1)
   if(front)top=Math.min(top,front.y0,front.y1)
   // Under a whole roof a taller board can hang farther out. An open canopy carries it on its front edge.
   if(enclosed(p)||p.roof.kind==='Oculus')while(d>2&&room(d,top)<h&&arc(plan,part,shifted(z.back,d-1-z.back.d0)).length>span)d--
   else if(front&&room(d,top)<h){
    const mid=sample(plan,part,t,front,false),round=follow(l,part,t,z=>roofSection(ctx,z,1)),half=Math.min(w/2,round.reach)
    // A flat board clears the roof on a bend, where the edge comes round to meet its ends.
    const bend=Math.max(0,...[-1,1].map(i=>{const q=round.go(i*half).at;return(mid.x-q.x)*mid.nx+(mid.z-q.z)*mid.nz}))
    const edge=shifted(front,-1.1-bend),q=sample(plan,part,t,edge,false),depth=front.d0+(front.d1-front.d0)*t-1.1-bend
    const low=top-1.8-Math.max(1.5,room(Math.max(0,depth),top)),tall=Math.min(h,top-low+Math.max(8,l.roofY*.32))
    return{z,way:'edge',at:{...q,y:low+tall/2},edge,t,h:tall,top:mid.y-p.roof.thickness,length:arc(plan,part,edge).length}
   }
  }
  const tall=Math.min(h,Math.max(2.4,room(d,top))),edge=shifted(z.back,d-z.back.d0)
  return{z,way:'roof',at:{...at(t,edge,0),y:top-1.8-tall/2},edge,t,h:tall,top:Math.max(top,l.roofY),length:arc(plan,part,edge).length}
 }
 const edge=shifted(z.back,behind(ctx,z)),doors=doorPositions(z,l),clear=doorway(l,z,.6),legs=half/z.length
 // Too narrow to straddle a way in, it stands beside one.
 const door=doors.find(d=>Math.abs(t-d)<clear+legs&&clear>legs)
 const beside=door===undefined?t:door+(t<door?-1:1)*(clear+legs)
 return{z,way:'wall',at:at(beside,edge,Math.max(l.roofY,exteriorHeight(ctx,z)+1+h/2)),edge,t:beside,h,top:l.roofY,length:arc(plan,part,edge).length}
}
/** Follows the stands from a point of one, on round the corners beside it. */
function follow(l:Layout,part:Segment,t:number,edge:(z:Zone)=>Edge){
 const from=segments.indexOf(part),path=(z:Zone)=>arc(l.plan,z.part,edge(z))
 const start=path(l.zones[from]),at=distanceAt(start,t)
 const beside=(i:number)=>{const z=l.zones[(from+i+8)%8];return z.decks.length?path(z).length*.9:0}
 return{
  /** How far it is possible to go both ways. */
  reach:Math.min(at+beside(-1),start.length-at+beside(1)),
  /** The point `s` metres along, and the stand or corner it is on. */
  go(s:number){
   let i=from,way=start,d=at+s
   if(d<0){i=(from+7)%8;way=path(l.zones[i]);d+=way.length}
   else if(d>way.length){d-=way.length;i=(from+1)%8;way=path(l.zones[i])}
   const z=l.zones[i],u=atDistance(way,d)
   return{z,t:u,at:sample(l.plan,z.part,u,edge(z),false)}
  },
 }
}
/** Holds a board up: cables from the roof, or posts that reach the pavement beside the ways in. `offsets` are metres along it. */
function carry(k:Kit,s:Spot,offsets:readonly number[],w:number,thick=.36){
 const {ctx,metal}=k,{p,l}=ctx,steel=p.structure.steel,{at,h,z}=s
 if(s.way==='roof'){
  for(const x of offsets){const from=radial(at,x,0,h/2);metal.beam(from,{...from,y:s.top},.092,.092,steel)}
  return[]
 }
 if(s.way==='edge'){
  // Arms under the roof, and stays from behind the top of the board down to the roof.
  const depth=roofDepth(p,z),stay=Math.min(.85,6.5/Math.max(1,depth))
  for(const x of offsets){
   const on=(f:number)=>sample(l.plan,z.part,clamp(s.t+x/s.length,0,1),roofSection(ctx,z,1-f),false)
   const rise=Math.min(h/2-.4,s.top-at.y-.3)
   metal.beam(radial(at,x,.3,rise),up(on(stay*.5),-p.roof.thickness-.3),.24,.24,steel)
   if(at.y+h/2>s.top+2)metal.beam(radial(at,x,.3,h/2-.5),on(stay),.26,.26,steel)
  }
  return[]
 }
 const doors=s.way==='wall'?doorPositions(z,l):[],aside=doors.length?doorway(l,z,.6)*z.length:0
 const clear=(x:number)=>doors.every(d=>Math.abs((s.t-d)*z.length+x)>=aside-.01)
 const feet:V[]=[]
 for(const x of offsets){
  let best:number|undefined
  for(let i=0;i<=40&&best===undefined;i++)for(const sign of [-1,1]){
   const q=x+sign*i*.4
   if(Math.abs(q)<=Math.max(Math.abs(x),w/2-thick)&&clear(q)){best=q;break}
  }
  if(best===undefined)continue
  const head=radial(at,best,0,-h/2)
  metal.beam(head,{...head,y:0},thick,thick,steel)
  feet.push(head)
 }
 if(s.way==='wall')k.towers.push({part:z.part,at:s.t,half:(w/2+1)/z.length})
 // Braced well above anyone's head.
 if(ctx.q)for(let i=1;i<feet.length;i++){
  const a=feet[i-1],b=feet[i],gap=Math.hypot(a.x-b.x,a.z-b.z),n=Math.floor((a.y-5)/Math.max(4,gap))
  if(gap<1||gap>16)continue
  for(let j=0;j<n;j++){
   const y0=5+(a.y-5)*j/n,y1=5+(a.y-5)*(j+1)/n
   metal.beam({...a,y:y0},{...b,y:y1},thick*.4,thick*.4,steel);metal.beam({...b,y:y0},{...a,y:y1},thick*.4,thick*.4,steel)
  }
 }
 return feet
}
/** The gallery below a screen where its cabinets are reached from. */
const gallery=(k:Kit,s:Spot,w:number,y:number)=>{if(s.way==='wall'||s.way==='ground')k.metal.bay(s.at,w+.9,.28,1.26,deck,0,0,y)}
function standing(k:Kit,part:Segment){
 const {ctx,metal}=k,{p,l}=ctx,e=p.equipment,kind=e.board,steel=p.structure.steel,zone=l.zones[segments.indexOf(part)]
 const size=e.boardSize??1,base=Math.max(3,Math.min(widths(l,kind),(l.roofY+1)*.64))
 // A board may reach past the end of its stand, but not into one at the next place.
 const all=boardPlaces(e),index=segments.indexOf(part),shared=[1,7].some(i=>all.includes(segments[(index+i)%8]))
 const beside=[1,7].reduce((n,i)=>{const z=l.zones[(index+i)%8];return n+(z.decks.length?z.length:0)},0)
 const front=arc(l.plan,part,zone.decks.length?shifted(zone.back,-Math.min(zone.back.d0,zone.back.d1,hasRoof(p,zone.side)?p.roof.depth+2:0)):flat(3,0)).length
 const room=Math.max(4,shared?front*(isCorner(part)?.7:.84):zone.decks.length?zone.length+beside*.2:front*.9),fit=(w:number)=>Math.max(3,Math.min(w,room))
 if(kind==='Panorama'){
  // It goes round with the stands, in flat cabinets side by side that share one picture.
  const s=spot(k,part,0,clamp(base*.34*size,1.6,shared?Math.max(1.6,zone.length*.3):Infinity),0),{h}=s,near=[7,0,1].map(i=>l.zones[(index+i)%8]).filter(z=>z.decks.length)
  const off=s.way==='wall'?Math.max(...near.map(z=>behind(ctx,z))):0,d=s.edge.d0-zone.back.d0
  const line=follow(l,part,s.t,z=>s.way==='wall'?shifted(z.back,off):s.way==='edge'?shifted(roofSection(ctx,z,1),-1.1):s.way==='roof'?shifted(z.back,d):flat(3,0))
  const w=Math.max(4,Math.min(base*2.9*size,line.reach*1.96,shared?s.length*.88:Infinity)),n=Math.max(3,Math.ceil(w/4)),print=face(k,w/h)
  const points=Array.from({length:n+1},(_,i)=>line.go((i/n-.5)*w))
  for(let i=0;i<n;i++){
   const a=points[i].at,b=points[i+1].at,len=Math.hypot(a.x-b.x,a.z-b.z),x=(b.x-a.x)/len,z=(b.z-a.z)/len
   const at:Sample={...mix(a,b,.5),y:s.at.y,nx:z,nz:-x}
   metal.bay(at,len+.06,h+.5,.72,casing)
   const u=radial(at,-len/2,-.371,-h/2),v=radial(at,len/2,-.371,-h/2)
   print.quad(u,v,up(v,h),up(u,h),white,i/n,0,(i+1)/n,1)
   for(const y of [-1,1])metal.bay(at,len+.1,.16,.86,e.brand,0,0,y*(h/2+.33))
  }
  if(s.way==='roof'||s.way==='edge'){
   for(let i=0;i<=n;i+=2){const q=points[i];carry(k,{...s,z:q.z,t:q.t,at:{...q.at,y:s.at.y}},[0],1)}
   return
  }
  const posts=Math.max(2,Math.round(w/10))
  for(let i=0;i<posts;i++){
   // Posts stand clear of the ways in of whichever stand they are behind.
   const mid=(i+.5-posts/2)*w/posts
   for(let j=0;j<16;j++){
    const shift=(j%2?-1:1)*Math.ceil(j/2)*.6,q=line.go(mid+shift),doors=s.way==='wall'?doorPositions(q.z,l):[]
    if(Math.abs(mid+shift)>w/2||doors.some(d=>Math.abs(d-q.t)<doorway(l,q.z,.6)))continue
    metal.beam({...q.at,y:s.at.y-h/2},{...q.at,y:0},.42,.42,steel)
    break
   }
  }
  if(s.way==='wall')for(const z of near){
   const on=points.filter(q=>q.z===z).map(q=>q.t)
   if(on.length)k.towers.push({part:z.part,at:(Math.min(...on)+Math.max(...on))/2,half:(Math.max(...on)-Math.min(...on))/2+2/z.length})
  }
  return
 }
 if(kind==='Portrait pair'){
  const length=zone.decks.length?zone.length:front
  const want=Math.min(base*size,room*.7),apart=clamp(Math.min(room,length)*.2,want*.34,base*2.6)
  for(const i of [-1,1]){
   const w=want*.54,s=spot(k,part,w,want,w*.3,.5+i*apart/length,3,length*.8),wide=Math.max(1.6,Math.min(w,s.h*.62))
   screen(k,s.at,wide,s.h)
   metal.bay(s.at,wide+.8,.3,.95,e.brand,0,0,s.h/2+.4)
   carry(k,s,[-wide*.3,wide*.3],wide);gallery(k,s,wide,-s.h/2-.5)
  }
  return
 }
 if(kind==='Triptych'){
  const total=fit(base*2.3*size),w=total*.5,wing=total*.27,turn=.42
  const s=spot(k,part,total,w*.54,w*.37),{at,h}=s,side=Math.min(h*.84,wing*.62)
  screen(k,at,w,h)
  for(const i of [-1,1]){
   const c=radial(at,i*(w/2+.45+Math.cos(turn)*wing/2),-Math.sin(turn)*wing/2)
   const q=turned({...at,...c},i*turn)
   screen(k,q,wing,side)
   if(s.way==='roof')for(const x of [-.35,.35]){const from=radial(q,wing*x,0,side/2);metal.beam(from,{...from,y:s.top},.092,.092,steel)}
   else for(const y of [-side*.36,side*.36]){
    // Arms carry the wings along their backs from behind the middle screen.
    metal.beam(radial(at,i*w*.3,.55,y),radial(at,i*(w/2+.1),.62,y),.26,.26,steel)
    metal.beam(radial(at,i*(w/2+.1),.62,y),radial(q,i*wing*.3,.55,y),.26,.26,steel)
   }
  }
  carry(k,s,[-w*.37,w*.37],w,.46);gallery(k,s,w,-h/2-.5)
  return
 }
 if(kind==='Marquee'){
  const w=fit(base*1.25*size),s=spot(k,part,w,w*.72,w*.55),{at}=s
  // Under a low roof the arch gives way first, and then the screen.
  const sign=Math.min(w*.72,s.h*2.2),crown=Math.min(w*.2,s.h*.28),h=s.h-crown,mid=radial(at,0,0,-crown/2),face={...at,...mid}
  const wide=Math.min(w,h*3.4)
  screen(k,face,wide,h-.5)
  const arch=(u:number,y:number)=>radial(at,u*wide*.56,.1,s.h/2-crown+(1-(u*u))*crown+y)
  const n=ctx.q?12:6
  for(let i=0;i<n;i++){
   const u=i/n*2-1,v=(i+1)/n*2-1
   metal.beam(arch(u,0),arch(v,0),.34,.34,e.brand)
   metal.beam(arch(u,0),{...arch(u,0),...radial(face,u*wide*.5,.1,h/2)},.13,.13,steel)
  }
  nameplate(k,{...at,...radial(at,0,-.25,s.h/2-crown*.62)},sign*.8)
  // A lattice pier on each side, from the pavement or the foot of the screen up to the arch.
  const doors=s.way==='wall'?doorPositions(zone,l):[],aside=doors.length?doorway(l,zone,.6)*zone.length:0,pier=clamp(w*.07,.5,1.5)
  for(const i of [-1,1]){
   const x=i*wide*.56,inWay=doors.some(d=>Math.abs((s.t-d)*zone.length+x)<aside+pier/2)
   const head=radial(at,x,.1,s.h/2-crown),foot=s.way==='roof'||s.way==='edge'||inWay?radial(at,x,.1,-s.h/2):{...head,y:0}
   for(const j of [-1,1])metal.beam({...at,...radial({...at,...head},j*pier/2)},{...at,...radial({...at,...foot},j*pier/2)},.2,.2,steel)
   const m=ctx.q?Math.max(2,Math.round((head.y-foot.y)/Math.max(1.6,pier*1.5))):2
   for(let j=0;j<m;j++){
    const a=mix(foot,head,j/m),b=mix(foot,head,(j+1)/m),f=j%2?1:-1
    metal.beam(radial({...at,...a},f*pier/2),radial({...at,...b},-f*pier/2),.1,.1,steel)
   }
   if(s.way==='roof'){const from=radial(at,i*wide*.4,.1,s.h/2-crown*.45);metal.beam(from,{...from,y:s.top},.12,.12,steel)}
  }
  if(s.way!=='roof')carry(k,{...s,at:face,h},[-wide*.3,wide*.3],wide,.4)
  gallery(k,{...s,at:face},wide,-h/2-.4)
  return
 }
 if(kind==='Traditional'){
  const w=fit(base*1.1*size),s=spot(k,part,w,w*.54,w*.37),{at,h:tall}=s
  const plate=Math.min(w*.78,tall*1.6),top=plate/9+.55,h=tall-top,wide=Math.min(w,h*3),tone=shade(e.brand,.55)
  const body={...at,...radial(at,0,0,-top/2)}
  screen(k,body,wide,h,{classic:true,tone,rim:.42,depth:.9})
  // A pale border, and the name over it.
  for(const y of [-1,1])metal.bay(body,wide+.9,.13,1,'#e9e3d2',0,0,y*(h/2+.44))
  for(const x of [-1,1])metal.bay(body,.13,h+1,1,'#e9e3d2',x*(wide/2+.44))
  nameplate(k,{...at,...radial(at,0,0,tall/2-plate/18)},plate,tone)
  if(s.way!=='roof'){
   // A clock on the top, and lamps on arms along it.
   const r=clamp(w*.055,.5,1.5),c=radial(at,0,-.3,tall/2+r+.3),front=(d:number)=>radial({...at,...c},0,-d)
   metal.rod(c,front(.25),r,tone,20);metal.rod(c,front(.28),r*.86,'#f3eedf',20)
   const hand=(a:number,len:number,wide:number)=>{const q=front(.33);metal.beam(q,radial({...at,...q},Math.sin(a)*len,0,Math.cos(a)*len),wide,.04,'#20262b')}
   hand(.9,r*.5,r*.12);hand(5.2,r*.74,r*.08)
   for(const x of [-.4,.4].concat(ctx.q?[-.2,.2]:[])){
    const from=radial(body,x*wide,-.45,h/2+.5),out=radial(body,x*wide,-1.7,h/2+1)
    if(Math.abs(x)*wide<plate/2)continue
    metal.beam(from,out,.07,.07,steel);k.light.bay({...at,...out},.6,.18,.34,'#fff4c5',0,0,-.1)
   }
  }
  carry(k,{...s,at:body,h:h+.8},[-wide*.37,wide*.37,...wide>12?[0]:[]].sort((a,b)=>a-b),wide,.34);gallery(k,{...s,at:body},wide,-h/2-.75)
  return
 }
 const w=fit(base*size),free=kind==='Freestanding'
 const s=spot(k,part,w,free&&!zone.decks.length?Math.min(w*.52,Math.max(5,w*.62)*2-3):w*.52,w*.37,.5,free?3:1.1)
 if(s.way==='ground'&&free)s.at.y=Math.max(5,w*.62)
 // Under a low roof it grows wider than usual, and no more.
 const wide=Math.min(w,s.h*4)
 screen(k,s.at,wide,s.h);carry(k,s,[-wide*.37,wide*.37],wide);gallery(k,s,wide,-s.h*.5-wide*.03)
}
/** Draws the scoreboards of a design. Answers where they stand behind the stands, so that nothing else is set there. */
export function scoreboards(ctx:Context,out:Parts,metal:Surface,light:Surface):Tower[]{
 const {p}=ctx,e=p.equipment
 if(e.board==='None')return[]
 const k:Kit={ctx,metal,light,names:new Surface(),faces:new Map(),towers:[]}
 if(!isHung(e.board))for(const [i,part] of boardPlaces(e).entries()){if(boardPlaces(e).indexOf(part)===i)standing(k,part)}
 else if(enclosed(p))hung(k)
 for(const f of k.faces.values())out.emit(f.surface,f.classic?'Lamp scoreboard':'Video display','graphic',{map:boardTexture(ctx,f.aspect,f.classic),cast:false})
 if(k.names.size)out.emit(k.names,'Stadium name','graphic',{map:signTexture(ctx,'building'),cast:false})
 return k.towers
}
