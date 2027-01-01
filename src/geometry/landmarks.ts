import {spiralRamps} from './spirals'
import {around,survey,type Survey,type SurveyId} from '../survey/rings'
import {arenaCeiling} from './arena'
import {basePoint} from '../survey/base'
import {canopy,canopyHeight} from '../survey/sofi'
import {passages} from './tunnels'
import {gallerySpans} from './gallery'
import {lookOf} from './naming'
import {crossings,passageFootprints,passageWall} from './passage-wall'
import {randomAt} from '../model/project'
import {gateLink,entryWalk,linkPoint} from '../engine/access'
import {gateWidth} from '../engine/circulation'
import {facadeSample} from './facade'
import {sample,subdivisions} from '../engine/plan'
import {walkFace} from '../engine/walk-section'
import {Parts,roofLift,type Context} from './types'
import {Surface,V,type V as Vec,add,blend,diff,mix,mul,radial,shade,up,type Tone} from './surface'

/*
 * The parts of a surveyed venue that belong to no stand: roofs, ramp towers, press towers, podiums.
 * Coordinates are metres from the pitch centre, measured on laser scans. Tottenham has no scan and
 * follows published dimensions. Sources: docs/surveys.md.
 */
export type Kit={doors?:ReturnType<typeof approaches>;cuts?:ReturnType<typeof passageFootprints>;ctx:Context;s:Survey;stone:Surface;metal:Surface;glass:Surface;skin:Surface;panels:Surface;lamps:Surface;plants:Surface}
type Flat=readonly (readonly [x:number,z:number])[]
const turn=Math.PI*2
/** Point along a survey ray, so features can follow the curve of the bowl. */
function ray(s:Survey,degrees:number,out:number,y=0){
 const t=degrees*Math.PI/180
 if(s.corner!==undefined){const q=basePoint(s,t);return V(q.x+q.nx*out,y,q.z+q.nz*out)}
 const c=Math.cos(t),n=Math.sin(t),nx=-c/s.b,nz=-n/s.a,k=1/Math.hypot(nx,nz)
 return V(-c*s.b+nx*k*out,y,-n*s.a+nz*k*out)
}
const center=(points:readonly Vec[])=>mul(points.reduce(add,V()),1/points.length)
/** Reserve a continuous passage across the street, the surveyed podium
 * and the computed facade. These three outlines are independent. */
function approaches(ctx:Context){
 const {l}=ctx
 return l.zones.flatMap(z=>{
  const w=entryWalk(l,z)
  if(!w)return []
  return w.gates.map(t=>{
   const r=gateLink(w,t),half=(r?.landing??gateWidth)/2
   const at=facadeSample(ctx,z,t,0)
   const outside=(side:number)=>({...radial(at,side*half,20,-.16),head:at.y+3.4})
   const inside=(side:number)=>({...radial(walkFace(l.plan,z.part,w,'outer',t),side*half,r?0:-.4),y:at.y-.16,head:at.y+3.4})
   return [inside(-1),outside(-1),outside(1),inside(1)]
  })
 })
}
function doors(k:Kit){return k.doors??=approaches(k.ctx)}
/** Is a new support inside an entrance, including its own half width? */
function atDoor(k:Kit,p:Vec,pad:number){
 return doors(k).some(([a,b,,d])=>{
  const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz),x=p.x-a.x,z=p.z-a.z,u=(x*dx+z*dz)/L
  const v=(x*dz-z*dx)/L,width=((d.x-a.x)*dz-(d.z-a.z)*dx)/L
  return u>=-pad&&u<=L+pad&&v>=Math.min(0,width)-pad&&v<=Math.max(0,width)+pad
 })
}
/** Glazed block on any plan, with floor lines and mullions. */
function block(k:Kit,plan:Flat,y0:number,y1:number,tone:Tone,options:{floor?:number;bay?:number;glazed?:boolean;/** What its roof is left open around, such as the bowl it stands about. */well?:Flat}={}){
 const {floor=4.2,bay=6,glazed=true,well}=options,{stone,glass,metal,ctx}=k
 if(!glazed){
  // A press tower or pavilion can span the same space as the upper passages.
  const {p,l}=ctx,look=lookOf(p,l)
  const corner=(v:Vec,h:number)=>({...v,y:v.y-.04,head:v.y+h+.04})
  const cuts=k.cuts??=[...doors(k),...l.decks.flatMap(d=>{
   const w=l.walks[d.key]
   if(!w)return []
   const tunnels=passageFootprints(passages(l.plan,d,w,look).map(x=>x.passage))
   const gallery=gallerySpans(l.plan,d.part,w).map(({a,b,c,d,h,H})=>[corner(a,h),corner(b,h),corner(c,H),corner(d,H)])
   // A concourse runs on through the walls of the tower as a passage does.
   const n=Math.max(8,subdivisions(l.plan,d.part)),head=w.floor+Math.max(w.soffit.inner,w.soffit.outer)+.04
   const near=(t:number)=>({...walkFace(l.plan,d.part,w,'inner',t,.3),y:w.floor-.04,head}),far=(t:number)=>({...sample(l.plan,d.part,t,w.outer,false),y:w.floor-.04,head})
   const hall=w.accessible||w.hosts?Array.from({length:n},(_,i)=>[near(i/n),near((i+1)/n),far((i+1)/n),far(i/n)]):[]
   const steps=(w.links??[]).flatMap(r=>{
    const n=Math.ceil(r.length/2)
    const at=(i:number,v:number)=>({...linkPoint(l.plan,d.part,w,r,i*r.length/n,v,Math.min(w.floor,r.y)-.1),head:Math.max(w.floor,r.y)+3})
    return Array.from({length:n},(_,i)=>[at(i,0),at(i,r.depth),at(i+1,r.depth),at(i+1,0)])
   })
   return [...tunnels,...gallery,...hall,...steps]
  })]
  stone.polygon([plan.flat()],y1,tone,y0,tone,(a,b)=>passageWall(stone,a,b,y1,tone,cuts))
  return
 }
 stone.polygon([plan.flat(),...well?[well.flat()]:[]],y1,tone,y1-.9)
 const ring=plan.map(([x,z])=>V(x,y1-.9,z))
 const entries=y0<=k.s.grade+.1?doors(k):[]
 const floors=Math.max(1,Math.round((y1-y0)/floor))
 for(const [i,a] of ring.entries()){
 const b=ring[(i+1)%ring.length],n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)/bay))
 const start={...a,y:y0},end={...b,y:y0},gaps=crossings(start,end,y0+1,entries).sort((x,y)=>x.from-y.from)
 passageWall(glass,start,end,y1-.9,blend('#3b4854',tone,.12),entries)
 let from=0
 const sill=(to:number)=>{
  if(to>from)stone.beam({...mix(a,b,from),y:y0+.3},{...mix(a,b,to),y:y0+.3},.5,.75,tone)
 }
 for(const gap of gaps){
  sill(gap.from)
  from=Math.max(from,gap.to)
  stone.beam({...mix(a,b,gap.from),y:y0+3.55},{...mix(a,b,gap.to),y:y0+3.55},.55,.35,tone)
 }
 sill(1)
 for(let j=1;j<floors;j++){const y=y0+(y1-y0)*j/floors+.3;stone.beam({...a,y},{...b,y},.5,.75,tone)}
 if(ctx.q)for(let j=0;j<n;j++){
  const p=mix(a,b,j/n),base=entries.length&&atDoor(k,p,.18)?y0+3.4:y0
  metal.beam({...p,y:base},p,.22,.3,shade(tone,.8))
 }
 }
}
/** Bank of floodlights on a raking frame. */
function lightBank(k:Kit,from:Vec,to:Vec,rows=2,inward=1){
 const {metal,lamps}=k,axis=diff(to,from),len=Math.hypot(axis.x,axis.z),n=Math.max(3,Math.round(len/1.7))
 const nx=axis.z/len*inward,nz=-axis.x/len*inward
 for(let r=0;r<rows;r++){
 const y=r*1.5
 metal.beam(up(from,y),up(to,y),.35,.35,'#6d7479')
 for(let i=0;i<n;i++)lamps.box(add(up(mix(from,to,(i+.5)/n),y),V(nx*.4,.1,nz*.4)),1.15,1,.5,'#fff6d8',Math.atan2(nx,nz))
 }
}
/** The floor of the highest concourse at a bearing round the bowl. */
function highestFloor({l}:Context,t:number){
 const z=l.zones[l.plan.parts.findIndex(h=>[t,t-turn].some(a=>a>=h.from&&a<=h.to))]
 return Math.max(-Infinity,...z?.decks.map(d=>{const w=l.walks[d.key];return w&&(w.hosts||w.accessible)?w.floor:-Infinity})??[])
}
function arrowhead(k:Kit){
 const {s,stone,metal,glass,ctx}=k,tone=ctx.p.structure.concrete,dark=shade(tone,.72)
 const foot=s.grade
 // Concourse roof between the rim and the outer wall.
 const rim=s.rim!
 for(let deg=0;deg<360;deg+=3){
 const edge=(d:number,outside:boolean)=>{const t=d*Math.PI/180,y=around(s.wall,t)-.25;return ray(s,d,outside?around(s.outer,t)-.2:Math.min(around(s.rim!,t)+.4,around(s.outer,t)-.3),y)}
 const t=deg*Math.PI/180
 // It stops where the wall is too low for it to clear the heads of people on the top concourse, which has a ceiling of its own.
 if(around(s.outer,t)-around(rim,t)<2.2||around(s.wall,t)>31||Math.min(around(s.wall,t),around(s.wall,t+Math.PI/60))-1.05<highestFloor(ctx,t+Math.PI/120)+2.3)continue
 const [a,b,c,d]=[edge(deg,false),edge(deg,true),edge(deg+3,true),edge(deg+3,false)]
 stone.quad(a,b,c,d,shade(tone,1.02));stone.quad(up(d,-.8),up(c,-.8),up(b,-.8),up(a,-.8),dark)
 if(ctx.q)stone.beam(up(a,.02),up(b,.02),.12,.06,dark)
 }
 // Press and suite tower along the far touchline, 42 m above the street.
 const front:[number,number][]=[[-91.5,-66],[-95.5,-44],[-97.6,-22],[-98.2,0],[-97.6,22],[-95.5,44],[-91.5,66]]
 const tower=[...front,[-113,67],[-120,34],[-122,0],[-120,-34],[-113,-67]] as [number,number][]
 block(k,tower,foot,40,tone,{glazed:false})
 block(k,tower,40,54.6,'#c9c6be',{floor:4.7,bay:5})
 stone.polygon([tower.map(([x,z])=>[x*1.004,z*1.01]).flat()],55.5,'#dcd9d1',54.4)
 for(const [i,[x,z]] of front.entries())if(i)metal.beam(V(x+.4,53.2,z),V(front[i-1][0]+.4,53.2,front[i-1][1]),.4,1.5,ctx.p.equipment.brand)
 // Scoreboards above each end zone.
 const board=(x0:number,x1:number,z:number,y0:number,y1:number,dir:number)=>{
 metal.box(V((x0+x1)/2,(y0+y1)/2,z),x1-x0,y1-y0,1.6,'#23282d')
 glass.box(V((x0+x1)/2,(y0+y1)/2,z-dir*.95),x1-x0-1.4,y1-y0-1.4,.2,'#34506e')
 for(const x of [x0+2,(x0+x1)/2,x1-2])metal.beam(V(x,foot,z+dir*1.4),V(x,y1,z+dir*1.4),.9,.9,'#9aa0a3')
 }
 board(-16,16,101.5,29.5,44,1);board(-21,21,-96.5,27,40.5,-1)
 // Light racks over the near stand, on the measured rim.
 for(const side of [-1,1])for(const [a,b] of [[146,162]])lightRack(side>0?a:360-b+0,side>0?b:360-a+0)
 function lightRack(a:number,b:number){
 const m=4
 for(let i=0;i<m;i++){
 const p=ray(s,a+(b-a)*i/m,63,48),n=ray(s,a+(b-a)*(i+1)/m,63,48);lightBank(k,p,n,2,1)
 metal.beam(ray(s,a+(b-a)*i/m,69,39),up(p,1),.5,.5,'#a3a8aa')
 }
 }
 lightBank(k,V(-95,57,-40),V(-97.6,57,-12),2,-1);lightBank(k,V(-97.6,57,12),V(-95,57,40),2,-1)
}
/** Street-level decks of the 1987 bowl. */
function hardrockBase(k:Kit){
 const {s,metal,glass,ctx}=k,white=ctx.p.facade.color
 const flank=[[-74,117.4],[-70,120.5],[-60,123.2],[-40,126.8],[-20,129.1],[0,129.9],[20,129.1],[40,126.8],[60,123.2],[70,120.5],[74,117.4]]
 for(const d of [-1,1]){
 const arc=flank.map(([z,x])=>[x*d,z] as const)
 block(k,arc,s.grade,21.5,white,{floor:5.4,bay:6})
 const end:Flat=[[-45,127*d],[45,127*d],[45,133*d],[-45,133*d]]
 block(k,end,s.grade,22.6,white,{floor:5.6,bay:6})
 // A video board fills each gap between the four upper decks.
 for(const z of [-1,1]){
 const at=V(75*d,40.3,86*z),len=Math.hypot(at.x,at.z),yaw=Math.atan2(-at.x/len,-at.z/len),rx=at.z/len,rz=-at.x/len
 metal.box(at,34.2,15.2,1.8,'#20262b',yaw)
 glass.box(add(at,V(-at.x/len*1.05,0,-at.z/len*1.05)),33,14,.2,'#1d5f68',yaw)
 // A head frame over the occupied corner, borne by the canopy.
 for(const o of [-13,0,13]){
  const back=V(at.x*1.014+rx*o,33,at.z*1.014+rz*o)
  metal.beam(back,{...back,y:48.5},.48,.48,white)
 }
 }
 }
}
/** Flat 248 by 274 m shade roof around an 82 by 136 m opening, hung from four lattice masts. */
function hardrockRoof(k:Kit){
 const {s,panels,metal,stone,ctx}=k,r=ctx.p.roof,q=ctx.q
 const profile=[[0,50.6],[6,50.4],[12,50],[18,49.6],[30,49.2],[48,48.8],[62,48.5],[84,48.65]]
 const height=(x:number,z:number)=>{
 const m=Math.max(0,Math.abs(x)-41,Math.abs(z)-68),i=Math.max(1,profile.findIndex(([d])=>d>=m)),[a,b]=[profile[i-1],profile[i]??profile[i-1]]
 return a===b?a[1]:a[1]+(b[1]-a[1])*Math.min(1,(m-a[0])/(b[0]-a[0]))
 }
 const at=(x:number,z:number,y=0)=>V(x,height(x,z)+y,z)
 const xs=[-124,-112,-103,-92,-81,-71,-59,-53,-47,-41,-20,0,20,41,47,53,59,71,81,92,103,112,124],zs=[-137,-128,-115,-104,-94,-86,-80,-74,-68,-45,-22,0,22,45,68,74,80,86,94,104,115,128,137]
 const open=(x:number,z:number)=>Math.abs(x)<41&&Math.abs(z)<68
 for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
 const [x0,x1,z0,z1]=[xs[i-1],xs[i],zs[j-1],zs[j]]
 if(open((x0+x1)/2,(z0+z1)/2))continue
 panels.quad(at(x0,z0),at(x0,z1),at(x1,z1),at(x1,z0),r.color)
 panels.quad(at(x1,z0,-.5),at(x1,z1,-.5),at(x0,z1,-.5),at(x0,z0,-.5),shade(r.color,.86))
 if(q){metal.beam(at(x0,z0,.06),at(x0,z1,.06),.14,.1,shade(r.color,.86));metal.beam(at(x0,z0,.06),at(x1,z0,.06),.14,.1,shade(r.color,.86))}
 }
 /** Plane truss that follows the canopy. */
 const truss=(a:readonly [number,number],b:readonly [number,number],top:(t:number)=>number,bottom:(t:number)=>number,n:number,w:number)=>{
 const p=(t:number,f:(t:number)=>number)=>{const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;return V(x,height(x,z)+f(t),z)}
 for(let i=0;i<n;i++){
 const t=i/n,u=(i+1)/n
 metal.beam(p(t,top),p(u,top),w,w,r.steel);metal.beam(p(t,bottom),p(u,bottom),w,w,r.steel)
 metal.beam(p(t,bottom),p(u,top),w*.5,w*.5,r.steel);if(i)metal.beam(p(t,top),p(t,bottom),w*.5,w*.5,r.steel)
 }
 }
 const down=(y:number)=>()=>y
 for(const d of [-1,1]){
 // Edge trusses, and the pairs that run from mast to mast.
 truss([124*d,-137],[124*d,137],down(-.1),down(-3.4),q?40:22,.45);truss([-124,137*d],[124,137*d],down(-.1),down(-3.4),q?36:20,.45)
 truss([81.3*d,-137],[81.3*d,137],down(-.6),down(-5),q?38:20,.6);truss([-124,94*d],[124,94*d],down(-.6),down(-5),q?34:18,.6)
 truss([41*d,-68],[41*d,68],down(-.1),down(-2.6),q?24:14,.4);truss([-41,68*d],[41,68*d],down(-.1),down(-2.6),q?16:9,.4)
 // Arched trusses that carry the roof past the opening.
 truss([57.1*d,-53],[57.1*d,53],t=>11.6*(1-(2*t-1)**2)+.4,down(-.4),20,.5)
 truss([-40,70*d],[40,70*d],t=>8.1*(1-(2*t-1)**2)+.4,down(-.4),16,.5)
 for(const e of [-1,1]){
 const c=V(81.3*d,0,93.9*e),corner=(i:number,y:number)=>{
 const w=y<50?4.3:4.3*Math.max(.1,1-(y-50)/62),a=i*Math.PI/2;return V(c.x+Math.cos(a)*w,y,c.z+Math.sin(a)*w)
 }
 // The mast straddles the concourse, transferring to the pair of
 // concrete columns in the space between the two ramp towers.
 for(const i of [-1,1]){
  const foot=V((94+2.9*i)*d,s.grade,(106+2.9*i)*e)
  const head={...foot,y:35.5}
  stone.beam(foot,head,1.8,1.8,ctx.p.structure.concrete)
  for(const j of [0,1,2,3])metal.beam(head,corner(j,44),.85,.85,r.steel)
 }
 const levels=[44,52,57,62,67,72,77,82,87,92,97,102]
 for(let j=1;j<levels.length;j++)for(let i=0;i<4;i++){
 const a=levels[j-1],b=levels[j]
 metal.beam(corner(i,a),corner(i,b),1.05-j*.035,1.05-j*.035,r.steel)
 metal.beam(corner(i,b),corner(i+1,b),.35,.35,r.steel);metal.beam(corner(i,a),corner(i+1,b),.3,.3,r.steel);if(q)metal.beam(corner(i+1,a),corner(i,b),.3,.3,r.steel)
 }
 metal.rod({...c,y:100},{...c,y:s.top},.5,r.steel,6,.1)
 // Raised collar where the mast passes through the roof.
 panels.rod({...c,y:height(c.x,c.z)-.1},{...c,y:height(c.x,c.z)+2.6},12,r.color,24,3.4)
 for(const [x,z,y] of [[41,68,97],[57,40,97],[30,70,97],[41,94,99],[81,50,99],[124,137,101],[124,94,97],[81,137,97],[124,58,99],[46,137,99]])metal.beam({...c,y},at(x*d,z*e,.2),.24,.24,r.steel)
 }
 }
}
function rosebowl(k:Kit){
 const {s,stone,metal,lamps}=k,tone='#e7e2d6',foot=s.grade
 // Terry Donahue Pavilion wraps the west rim.
 const arc=(from:number,to:number,out:number,y=0,n=20)=>Array.from({length:n+1},(_,i)=>ray(s,from+(to-from)*i/n,out,y))
 const wing=(a:number,b:number,inner:number,outer:number,y0:number,y1:number,glazed=true)=>
 block(k,[...arc(a,b,inner),...arc(b,a,outer)].map(p=>[p.x,p.z] as const),y0,y1,tone,{floor:4,bay:5,glazed})
 wing(-47,47,52,66.5,21.5,34);wing(-47,47,61.5,67,foot,21.5,false);wing(-17,17,51.4,67.5,33,37.6)
 block(k,[[-120,-10.5],[-133,-10.5],[-133,10.5],[-120,10.5]],foot,38.4,tone,{glazed:false})
 stone.polygon([[...arc(-48,48,50.6),...arc(48,-48,68)].flatMap(p=>[p.x,p.z])],34.6,'#f1ede3',34)
 // Video boards over both ends, and six lattice light masts outside the rim.
 for(const [z,w,h0,h1] of [[-135.4,24,21.4,33.6],[135,34,21.4,28.6]]){
 const dir=Math.sign(z)
 metal.box(V(0,(h0+h1)/2,z),w,h1-h0,1.5,'#24292d');k.glass.box(V(0,(h0+h1)/2,z-dir*.9),w-1.2,h1-h0-1.2,.2,'#3c5a52')
 for(const x of [-w/2+1.5,0,w/2-1.5])metal.beam(V(x,foot,z+dir*1.3),V(x,h1,z+dir*1.3),.7,.7,'#b9bbb5')
 }
 for(const [deg,out] of [[53,68],[133,70],[163,74],[197,75],[227,68],[305,68]]){
 const base=ray(s,deg,out,foot),head={...base,y:56},len=Math.hypot(base.x,base.z),ix=-base.x/len,iz=-base.z/len
 metal.rod(base,head,.75,'#c3c5c0',8,.4)
 for(let r=0;r<4;r++){
 const y=50+r*1.7
 metal.beam(V(base.x-iz*4.2,y,base.z+ix*4.2),V(base.x+iz*4.2,y,base.z-ix*4.2),.2,.25,'#8b9091')
 for(let i=-3;i<=3;i++)lamps.box(V(base.x-iz*i*1.15+ix*.5,y+.5,base.z+ix*i*1.15+iz*.5),.95,1.05,.35,'#fff6d8',Math.atan2(ix,iz))
 }
 }
 // The eucalyptus and oaks that stand against the east wall in the scan.
 for(let i=0;i<46;i++){
 const r=(n:number)=>randomAt(1922+n,i),deg=i<30?122+i*3.9+r(1)*3:52+(i-30)*4+r(1)*3
 if(i>=30&&deg>110)continue
 tree(k,ray(s,deg,69+r(2)*8,foot),(i<30?11:7)+r(3)*8)
 }
}
function tree({plants,stone}:Kit,at:Vec,h:number){
 stone.rod(at,up(at,h*.5),.35,'#7d6a55',5,.2)
 for(let j=0;j<5;j++){
 const a=j*2.4+at.x,r=h*.16,c=V(at.x+Math.cos(a)*r*(j?1:0),at.y+h*(.5+j*.09),at.z+Math.sin(a)*r*(j?1:0)),w=h*(.2-.018*j)
 const tone=blend('#46603a','#7d8d55',((Math.abs(at.z)*7+j*3)%10)/10)
 plants.rod(up(c,-w*.7),c,w*.55,tone,7,w);plants.rod(c,up(c,w*.9),w,shade(tone,1.15),7,w*.3)
 }
}
/** Eight faceted roof petals and eight sliding translucent ones, repeated by half a turn. */
function mercedes(k:Kit){
 const {s,panels,skin,glass,metal,stone,ctx}=k,r=ctx.p.roof,f=ctx.p.facade
 const up0=s.top-14.6,half=(points:number[][])=>[...points,...points.map(p=>p.map(v=>-v))]
 // Fold line, tip, and tail of each petal, then the corners and bulges of the wall below.
 const petals=half([[-40.5,122.5,17,103.5,-28,142.5],[42,121.5,64.5,65.5,66,132.5],[107,55,85,-11.5,126.5,42],[101.5,-46,50,-69,107,-76]])
 const bulge=half([[25.5,150.5],[110,94.5],[128.5,-20.5],[72.5,-123]])
 const n=8,fold=(i:number,j:number)=>V(petals[(i+n)%n][j*2],up0,petals[(i+n)%n][j*2+1])
 /** Every sloping plane falls .52 m per metre from its fold. */
 const fall=(i:number,p:Vec)=>{const a=fold(i,0),b=fold(i,1),d=diff(b,a);return{...p,y:up0-.52*Math.abs((p.x-a.x)*d.z-(p.z-a.z)*d.x)/Math.hypot(d.x,d.z)}}
 const ring:Vec[]=[]
 for(let i=0;i<n;i++){
 const a=fold(i,0),b=fold(i,1),nose=fall(i,fold(i,2)),nextFold=fold(i+1,0),next=fold(i+1,2)
 ring.push(a,b)
 const under=fall(i,nextFold),tail=fall(i,next),lip=fall(i+1,next)
 const tone=blend(r.color,r.steel,.04+.05*(i%2))
 skin.quad(a,nose,tail,under,tone);skin.tri(a,under,b,tone)
 // Edge of the next petal, riding over this one.
 skin.quad(b,nextFold,under,b,shade(f.color,.72));skin.quad(under,nextFold,lip,tail,shade(f.color,.72))
 for(const [p,q] of [[a,nose],[nose,tail],[a,b],[b,nextFold],[nextFold,lip]] as const)metal.beam(up(p,.12),up(q,.12),.55,.35,shade(r.color,.8))
 if(ctx.q)for(let j=1;j<9;j++)metal.beam(up(mix(a,under,j/9),.06),up(mix(nose,tail,j/9),.06),.12,.08,shade(r.color,.86))
 // The wall leans out from the eave to the street in folded triangles.
 const base=(p:Vec)=>({...p,y:s.grade}),c0=base(nose),c1=base(lip),mid=V(bulge[i][0],s.grade,bulge[i][1])
 const g=blend('#59656f',f.color,.35)
 // The bay over the downtown end is the glazed window to the city. The rest are metal.
 if(i===0)glass.tri(nose,mid,tail,g);else skin.tri(nose,mid,tail,blend(f.color,f.accent,.02))
 skin.tri(nose,c0,mid,shade(f.color,.8));skin.tri(tail,mid,c1,shade(f.color,.88));skin.tri(tail,c1,lip,shade(f.color,.7))
 for(const [p,q] of [[nose,mid],[mid,tail],[nose,c0],[lip,c1],[c0,mid],[mid,c1]] as const)metal.beam(p,q,.7,.7,f.color)
 const rows=ctx.q?9:5
 for(let j=1;j<rows;j++){
 const t=j/rows
 metal.beam(mix(mid,nose,t),mix(mid,tail,t),.16,.22,shade(f.color,.92))
 metal.beam(mix(c0,nose,t),mix(mid,nose,t),.14,.2,shade(f.color,.85));metal.beam(mix(mid,tail,t),mix(c1,lip,t),.14,.2,shade(f.color,.85))
 if(ctx.q)metal.beam(mix(nose,tail,t),mid,.1,.14,shade(f.color,.85))
 }
 }
 // The fixed roof stops at the oculus.
 const crown=half([[-7,65],[34,58],[55,15],[48,-33]]).map(([x,z])=>V(x,up0,z))
 const hole=crown.map(p=>mul(p,.92)).map(p=>({...p,y:up0}))
 skin.polygon([ring.flatMap(p=>[p.x,p.z]),hole.flatMap(p=>[p.x,p.z])],up0,r.color)
 for(const [i,p] of hole.entries()){
 const q=hole[(i+1)%8];stone.quad(p,q,up(q,-6),up(p,-6),shade(r.color,.62))
 metal.beam(up(p,-5.6),up(q,-5.6),1,1,r.steel)
 }
 // Retractable petals travel outward along their rails.
 const slide=r.opening*50
 for(let i=0;i<8;i++){
 const a=crown[i],b=crown[(i+1)%8],m=mix(a,b,.5),len=Math.hypot(m.x,m.z),move=V(m.x/len*slide,0,m.z/len*slide)
 const high=s.top-.4-i%2*.5,put=(p:Vec,y:number)=>add({...p,y},move)
 const tip=put(V(0,0,0),high),p0=put(a,high),p1=put(b,high)
 const e0=put(mul(a,1.13),up0+1.4),e1=put(mul(b,1.13),up0+1.4),em=put(mul(m,1.24),up0+1.4)
 for(const [x,y,z] of [[tip,p0,p1],[p0,e0,em],[p0,em,p1],[p1,em,e1]] as const)panels.tri(x,y,z,blend('#eef3f6',r.color,.3))
 // Deep edge trusses carry each petal on the fixed roof.
 const sit=(p:Vec,depth:number)=>({...p,y:Math.max(up0+.8,p.y-depth)}),keel=sit(tip,2.4),k0=sit(p0,20),k1=sit(p1,20)
 panels.quad(tip,p0,k0,keel,shade(r.color,.82));panels.quad(p1,tip,keel,k1,shade(r.color,.9))
 metal.beam(keel,k0,.5,.6,r.color);metal.beam(keel,k1,.5,.6,r.color)
 for(let j=1;j<7;j++)for(const [p,q] of [[p0,k0],[p1,k1]] as const){metal.beam(mix(tip,p,j/7),mix(keel,q,j/7),.2,.2,r.color);metal.beam(mix(tip,p,j/7),mix(keel,q,(j-1)/7),.2,.2,r.color)}
 for(const [x,y] of [[tip,p0],[tip,p1],[p0,p1],[p0,e0],[p1,e1],[e0,em],[em,e1]] as const)metal.beam(x,y,.6,.8,r.color)
 for(let j=1;j<7;j++)metal.beam(mix(tip,p0,j/7),mix(tip,p1,j/7),.22,.4,r.color)
 for(const t of [.33,.67])metal.beam(tip,mix(p0,p1,t),.2,.4,r.color)
 const rail=V(-m.z/len*9,0,m.x/len*9)
 for(const sgn of [-1,1])metal.beam(add({...m,y:up0+.5},mul(rail,sgn)),add(add({...m,y:up0+.5},V(m.x/len*36,0,m.z/len*36)),mul(rail,sgn)),.9,.8,shade(r.color,.7))
 }
}
/** Round roof 71 m in radius, with the raised blade that runs out over the entrance. */
function crypto(k:Kit){
 const {s,stone,metal,skin,panels,ctx}=k,r=ctx.p.roof,foot=s.grade,lift=foot+2,f=ctx.p.facade
 const podium:Flat=[[-52,88],[-60,87],[-79,69],[-79,4],[-78,-34],[-74,-47],[-68,-58],[-51,-71],[-38,-78],[-22,-81],[6,-82],[28,-74],[48,-64],[66,-46],[76,-26],[82,-4],[81,20],[74,40],[64,51],[54,60],[42,69],[25,78],[2,86],[-25,88]]
 const axis=-71.4*Math.PI/180,ux=Math.cos(axis),uz=Math.sin(axis)
 const at=(u:number,v:number,y:number)=>V(ux*u-uz*v,y,uz*u+ux*v)
 const disc=(u:number,v:number)=>lift+34+6*(u/70)+2.75*Math.abs(v/70)-2.2*(v/70)**2-.28*(u/70)**2
 const blade=(u:number)=>lift+40+5.8*(u/70)-2.9*(u/70)**2
 const width=(u:number)=>Math.max(.1,10.8*Math.sqrt(Math.max(0,1-((u-5)/88)**2)))
 const R=71.2,n=72
 // The podium's roof is a ring about the drum. Inside the drum the round roof is the only one over the seats.
 block(k,podium,foot,lift+22,f.color,{floor:7,bay:5,well:Array.from({length:n},(_,i)=>[Math.cos(i/n*turn)*(R-.2),Math.sin(i/n*turn)*(R-.2)] as const)})
 for(let i=0;i<n;i++){
 const point=(j:number,f:number)=>{const a=j/n*turn,u=Math.cos(a)*R*f,v=Math.sin(a)*R*f;return at(u,v,disc(u,v))}
 for(let j=0;j<8;j++)panels.quad(point(i,j/8),point(i,(j+1)/8),point(i+1,(j+1)/8),point(i+1,j/8),r.color)
 const a=point(i,1),b=point(i+1,1),low=lift+21
 // Glazed drum below a deep white fascia.
 skin.quad({...a,y:low},{...b,y:low},up(b,-3.2),up(a,-3.2),blend('#46525e',f.color,.15))
 skin.quad(up(a,-3.4),up(b,-3.4),up(b,.5),up(a,.5),f.color)
 metal.beam(up(a,.3),up(b,.3),.9,.7,f.color);metal.beam({...a,y:low},up(a,-3.2),.35,.45,shade(f.color,.85))
 if(ctx.q&&i%2===0)for(let j=1;j<8;j++)metal.beam(up(point(i,j/8),.05),up(point(i,(j+1)/8),.05),.12,.09,shade(r.color,.85))
 }
 arenaCeiling(k,at,disc,R)
 const steps=40
 for(let i=0;i<steps;i++){
 const u0=-82+i*147/steps,u1=-82+(i+1)*147/steps
 const edge=(u:number,d:number,y=0)=>at(u,d*width(u),blade(u)+y)
 panels.quad(edge(u0,-1),edge(u0,1),edge(u1,1),edge(u1,-1),shade(r.color,1.12))
 stone.quad(edge(u1,-1,-1),edge(u1,1,-1),edge(u0,1,-1),edge(u0,-1,-1),shade(r.color,.7))
 for(const d of [-1,1]){
 const foot=(u:number)=>{const v=d*width(u);return Math.hypot(u,v)<R?disc(u,v):blade(u)-2}
 skin.quad(edge(u0,d),{...edge(u0,d),y:foot(u0)},{...edge(u1,d),y:foot(u1)},edge(u1,d),blend(f.accent,f.color,.1))
 metal.beam(edge(u0,d,.1),edge(u1,d,.1),.6,.6,f.color)
 }
 }
 metal.beam(at(-79,0,foot),at(-79,0,blade(-79)-1),1.6,1.6,f.color)
}
/** One canopy over the bowl, the plaza and the theatre, carried on blade columns. */
function sofi(k:Kit){
 const {s,panels,metal,skin,stone,glass,ctx}=k,r=ctx.p.roof,outline=canopy.outline
 const height=canopyHeight
 const perimeter:Vec[]=[]
 for(const [i,[x,z]] of outline.entries()){
 const [x1,z1]=outline[(i+1)%outline.length],n=Math.max(1,Math.round(Math.hypot(x1-x,z1-z)/7))
 for(let j=0;j<n;j++)perimeter.push(V(x+(x1-x)*j/n,0,z+(z1-z)*j/n))
 }
 const hub=V(4,0,30),m=22
 const point=(p:Vec,t:number)=>{const q=mix(hub,p,t),e=Math.min(1,.985);const c=mix(hub,p,Math.min(t,e));return V(q.x,height(c.x,c.z)-(t>e?1.5:0),q.z)}
 /** Inside the compression ring the skin is clear film. Outside it is perforated aluminium. */
 const clear=(p:Vec)=>((p.x-2)/103)**2+((p.z-4)/137)**2<1
 for(const [i,p] of perimeter.entries()){
 const q=perimeter[(i+1)%perimeter.length]
 for(let j=0;j<m;j++){
 const a=point(p,j/m),b=point(p,(j+1)/m),c=point(q,(j+1)/m),d=point(q,j/m)
 const film=clear(center([a,b,c,d]));(film?panels:skin).quad(a,b,c,d,film?r.color:shade(ctx.p.facade.color,.95+.05*((i+j)%2)))
 }
 const a=point(p,1),b=point(q,1);metal.beam(a,b,1.2,1.5,ctx.p.facade.color)
 }
 // Cable net, 18 m on centre along the pitch and 12 m across it.
 const net=(x:number,z:number)=>V(x,height(x,z)-.35,z)
 const line=(from:[number,number],to:[number,number],w:number)=>{
 const n=26
 for(let i=0;i<n;i++){
 const g=(t:number)=>[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t] as const,a=g(i/n),b=g((i+1)/n)
 if(clear(V(a[0],0,a[1]))&&clear(V(b[0],0,b[1])))metal.beam(net(...a),net(...b),w,w*1.4,r.steel)
 }
 }
 for(let x=-96;x<=102;x+=12)line([x,-134],[x,142],.3)
 for(let z=-124;z<=136;z+=18)line([-102,z],[106,z],.42)
 const ring=Array.from({length:72},(_,i)=>{const a=i/72*turn;return net(2+Math.cos(a)*103,4+Math.sin(a)*137)})
 for(const [i,p] of ring.entries())metal.beam(p,ring[(i+1)%72],2.6,2.2,blend(r.steel,'#ffffff',.3))
 // Blade columns lean out from the sunken bowl to the canopy.
 const count=38
 for(let i=0;i<count;i++){
 const a=(i+.5)/count*turn
 const site=(off:number)=>V(3+Math.cos(a+off/130)*121,s.grade-.2,4+Math.sin(a+off/130)*152)
 // Slide a blade along its own support ring when the original bearing
 // would stand in a public entrance. Keep the blade and its roof joint.
 const bearing=[0,2,-2,4,-4,6,-6].map(site).find(p=>!atDoor(k,p,2.1))??site(0)
 const {x,z}=bearing
 const inside=hit(x*.97,z*.97,outline);if(!inside)continue
 const topPoint=net(x*.955,z*.955),base=V(x,s.grade-.2,z)
 stone.beam(base,up(topPoint,-.6),1.5,3.2,'#dfe1e2')
 }
 // The eave over the top concourse. The terraces under it are the concourse floors themselves.
 for(const y of [s.grade+16])for(let i=0;i<72;i++){
 const p=(j:number,k:number)=>V(3+Math.cos(j/72*turn)*k,y,4+Math.sin(j/72*turn)*(k+31)),a=p(i,104),b=p(i,114),c=p(i+1,114),d=p(i+1,104)
 stone.quad(a,b,c,d,'#d8d9d8');stone.quad(up(d,-.6),up(c,-.6),up(b,-.6),up(a,-.6),'#8f9498');stone.quad(up(b,-.6),up(c,-.6),c,b,'#c7cacb')
 glass.quad(b,c,up(c,1.1),up(b,1.1),'#9fb1bb')
 }
}
function hit(x:number,z:number,ring:Flat){
 let inside=false
 for(const [i,[ax,az]] of ring.entries()){
 const [bx,bz]=ring[(i+1)%ring.length]
 if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
 }
 return inside
}
/** Folded glass over the south entrance, and a skin of perforated panels everywhere else. */
function tottenhamBase(k:Kit){
 const {s,skin,glass,metal,stone,ctx}=k,f=ctx.p.facade,white=ctx.p.structure.concrete,q=ctx.q
 const out=(deg:number)=>around(s.outer,deg*Math.PI/180),at=(deg:number,off:number,y:number)=>ray(s,deg,out(deg)+off,y)
 // The measured outline is also the back of the circulation cores.
 // The outer skin, floor bands and mullions sit outside that line.
 const step=q?1:2,rows=q?14:8
 /** The glazed south front spans 60 degrees, centred on the pitch. */
 const south=(deg:number)=>Math.abs(deg-90)<33
 /** Lower edge of the skin. It lifts over the podium entrances and dips to the street between them. */
 const hem=(deg:number)=>{
 const lift=(c:number,w:number,h:number)=>{const d=Math.abs((deg-c+540)%360-180)/w;return d<1?h*(1+Math.cos(d*Math.PI))/2:0}
 return 9+lift(180,26,11)+lift(0,24,8)+lift(250,22,9)+lift(300,20,7)+lift(128,16,14)+lift(52,16,14)
 }
 for(let deg=0;deg<360;deg+=step){
 const b=deg+step,mid=deg+step/2
 const door=crossings(at(deg,.1,0),at(b,.1,0),4,doors(k)).length>0
 const bottom=door?3.4:0,foot=atDoor(k,at(deg,.1,0),.32)?3.4:0
 if(door)stone.beam(at(deg,.14,bottom),at(b,.14,bottom),.44,.32,white)
 if(south(mid)){
 const crank=15
 glass.quad(at(b,.1,bottom),at(b,.9,crank),at(deg,.9,crank),at(deg,.1,bottom),'#7d929e')
 glass.quad(at(b,.9,crank),at(b,.1,40),at(deg,.1,40),at(deg,.9,crank),'#8ba0ab')
 if(deg%2===0){metal.beam(at(deg,.1,foot),at(deg,.9,crank),.18,.35,white);metal.beam(at(deg,.9,crank),at(deg,.1,40),.18,.35,white)}
 for(const y of [8,15,21.5,28,34.5]){const z=.1+.8*(y<=crank?y/crank:1-(y-crank)/25);stone.beam(at(deg,z,y),at(b,z,y),.48,.7,white)}
 continue
 }
 // Concourse glazing and floor edges behind the skin.
 glass.quad(at(b,.02,bottom),at(b,.02,40),at(deg,.02,40),at(deg,.02,bottom),'#5d6f7c')
 for(const y of [4.6,9.4,14.2,19])if(y<hem(mid))stone.beam(at(deg,.21,y),at(b,.21,y),.52,.6,white)
 if(deg%6===0)stone.beam(at(deg,.24,foot),at(deg,.24,hem(deg)+1),.52,.52,white)
 for(let j=0;j<rows;j++){
 const y0=40-33*(j+1)/rows,y1=40-33*j/rows,low=hem(mid)
 if(y1<=low+.2)continue
 const cut=Math.max(y0,low),r=randomAt(1882+j*31,deg),open=r>.82?.45:.06
 const tone=r>.96?blend(f.accent,f.color,.35):shade(f.color,.86+.3*randomAt(62+j*17,deg))
 skin.quad(at(b,open,cut),at(b,open,y1-.08),at(deg,open-.06,y1-.08),at(deg,open-.06,cut),tone)
 }
 metal.beam(at(deg,.2,hem(deg)),at(b,.2,hem(b)),.6,.5,white)
 }
}
/** Spoked cable roof: a ring round the back, two tension rings at the front, and glass along the inner edge. */
function tottenhamRoof(k:Kit){
 const {s,panels,glass,metal,skin,lamps,stone,ctx}=k,r=ctx.p.roof,n=108,bays=ctx.q?54:36
 const outer=(a:number)=>ray(s,a/Math.PI*180,around(s.outer,a)+.3)
 // The opening is an ellipse, with the point over the South Stand where the cockerel stands.
 const inner=(a:number,grow=0)=>{
 const p=V(-Math.cos(a)*(51+grow),0,5-Math.sin(a)*(59+grow)),d=(a-Math.PI/2)/.2,point=9*Math.exp(-d*d)
 return V(p.x*(1-point/200),0,p.z+point)
 }
 const shape=(t:number)=>t<.02?40:t<.06?40+4*Math.sqrt((t-.02)/.04):t<.66?44+4*Math.sin((t-.06)/.6*Math.PI/2):48-1.6*((t-.66)/.34)**2
 const at=(a:number,t:number,y=0)=>{const p=mix(outer(a),inner(a),t);return{...p,y:shape(t)+y}}
 const steps=[0,.02,.028,.04,.06,.15,.26,.38,.5,.6,.66,.74,.83,.92,1]
 for(let i=0;i<n;i++){
 const a=i/n*turn,b=(i+1)/n*turn
 for(let j=1;j<steps.length;j++){
 const t0=steps[j-1],t1=steps[j],clear=t0>=.66
 ;(clear?glass:t1<=.06?skin:panels).quad(at(a,t0),at(a,t1),at(b,t1),at(b,t0),clear?'#b9cdd8':shade(r.color,t1<=.06?.98:1))
 if(!clear&&t0>=.06)panels.quad(at(b,t0,-.7),at(b,t1,-.7),at(a,t1,-.7),at(a,t0,-.7),'#8d9499')
 if(clear)metal.beam(at(a,t1,.1),at(b,t1,.1),.16,.24,r.steel)
 }
 metal.beam(at(a,.065,.1),at(b,.065,.1),.5,.4,shade(r.color,.78));metal.beam(at(a,.66,.15),at(b,.66,.15),.5,.4,shade(r.color,.9))
 metal.beam(at(a,1,0),at(b,1,0),.5,.7,r.steel);metal.beam(at(a,.06,-2),at(b,.06,-2),1.7,1.7,r.steel)
 }
 // Lower tension ring, hung on flying columns 13 m below the upper one.
 const low=(a:number)=>({...mix(outer(a),inner(a),.83),y:34.2}),back=(a:number)=>at(a,.07,-3)
 for(let i=0;i<bays;i++){
 const a=(i+.5)/bays*turn,b=(i+1.5)/bays*turn,foot=low(a)
 metal.beam(foot,low(b),.7,.5,r.steel);metal.beam(up(foot,.7),up(low(b),.7),.35,.35,r.steel)
 metal.beam(foot,at(a,.97,-.3),.55,.8,'#e4e7e9');metal.beam(foot,at(a,.68,-.3),.4,.55,'#e4e7e9')
 metal.beam(back(a),foot,.3,.3,r.steel)
 for(const t of [.2,.36,.5])metal.rod(mix(back(a),foot,(t-.07)/.76),at(a,t,-.5),.17,'#e4e7e9',5)
 metal.beam(at(a,.66,.12),at(a,1,.12),.24,.32,r.steel);metal.beam(at(a,.06,.06),at(a,.66,.06),.16,.12,shade(r.color,.86))
 const len=Math.hypot(foot.x,foot.z);for(let j=-1;j<=1;j++)lamps.box(V(foot.x*.985-foot.z/len*j*1.1,foot.y+.1,foot.z*.985+foot.x/len*j*1.1),.9,.9,.4,'#fff6d8',Math.atan2(-foot.x,-foot.z))
 }
 // Four screens under the roof. The southern pair is larger.
 for(const [deg,w,h] of [[51,27,11],[129,27,11],[222,21,9],[318,21,9]]){
 const p=ray(s,deg,around(s.outer,deg*Math.PI/180)-25,38.3),len=Math.hypot(p.x,p.z),yaw=Math.atan2(-p.x/len,-p.z/len)
 metal.box(p,w,h,1.2,'#1d2227',yaw);glass.box(add(p,V(-p.x/len*.75,0,-p.z/len*.75)),w-1,h-.9,.15,'#27406c',yaw)
 }
 // The golden cockerel on its ball, 4.5 m tall.
 const perch=at(Math.PI/2,.93,0),gold='#d9a93a'
 metal.rod(perch,up(perch,1.4),.3,gold,8);stone.rod(up(perch,1),up(perch,1.7),.5,gold,10,.95);stone.rod(up(perch,1.7),up(perch,2.4),.95,gold,10,.4)
 stone.rod(up(perch,2.3),add(perch,V(0,3.9,.5)),.3,gold,8,.75);stone.rod(add(perch,V(0,3.7,.4)),add(perch,V(0,5,1)),.5,gold,8,.25)
 for(const x of [-.35,0,.35])metal.beam(add(perch,V(x*.4,3.6,-.2)),add(perch,V(x,5.2,-1.5)),.25,.7,gold)
 metal.beam(add(perch,V(0,4.9,1)),add(perch,V(0,5,1.5)),.2,.2,gold)
}
/** `base` stays whatever the roof setting is. `roof` is drawn only while the surveyed roof is chosen. */
const builders:Partial<Record<SurveyId,{opaqueWalls?:boolean;base?:(k:Kit)=>void;roof?:(k:Kit)=>void}>>={
 arrowhead:{base:arrowhead,opaqueWalls:true},rosebowl:{base:rosebowl,opaqueWalls:true},mercedes:{roof:mercedes},crypto:{roof:crypto},sofi:{roof:sofi},hardrock:{base:hardrockBase,roof:hardrockRoof},tottenham:{base:tottenhamBase,roof:tottenhamRoof},
}
/** Only opaque podiums and towers need rebuilding when a passage moves. */
export const hasPassageWalls=(id:SurveyId)=>builders[id]?.opaqueWalls
export function landmark(ctx:Context){
 const id=ctx.p.layout.shape==='Surveyed'?ctx.p.layout.survey:undefined,entry=id&&builders[id]
 if(!entry)return []
 const draw=(build:(k:Kit)=>void,roof:boolean)=>{
 const k:Kit={ctx,s:survey(id),stone:new Surface(),metal:new Surface(),glass:new Surface(),skin:new Surface(),panels:new Surface(),lamps:new Surface(),plants:new Surface()}
 build(k)
 const out=new Parts(roof?{layer:'roof',target:'roof',lift:roofLift(ctx.l)}:{layer:'structure',target:'structure'}),of=roof?'roof':'structure'
 out.emit(k.stone,`Surveyed ${of}`);out.emit(k.metal,`Surveyed ${of} framing`,'metal');out.emit(k.skin,`Surveyed ${of} envelope`,'facade')
 out.emit(k.panels,`Surveyed ${of} panels`,'roof');out.emit(k.glass,`Surveyed ${of} glazing`,'glass',{cast:false})
 out.emit(k.lamps,`Surveyed ${of} lighting`,'lamp',{layer:'lighting',cast:false});out.emit(k.plants,`Surveyed ${of} trees`,'plants')
 return out.list
 }
 return [...spiralRamps(ctx),...entry.base?draw(entry.base,false):[],...entry.roof&&ctx.p.roof.kind==='Surveyed'?draw(entry.roof,true):[]]
}
