/** The occupied edge of a stand. Street level, the entrance floor and
 * the floor in the next stand can be three different elevations. */
import {gateLink,linkPoint,linkStation,linkTreads,stepLimit,type Link} from '../engine/access'
import {gateWidth,type Walkway} from '../engine/circulation'
import type {Deck,Zone} from '../engine/layout'
import {distanceAt,gradeOf,shifted} from '../engine/plan'
import {gaps,walkClearance,walkFace,walkSlab,walkStation} from '../engine/walk-section'
import type {Look} from '../interiors/look'
import {gatesBefore} from './naming'
import {gateSigns} from './signage'
import {facadeSample} from './facade'
import {walkFrame,type Frame,type Pens} from './interiors'
import {ceiling,vaultDip} from './ceiling'
import {furnishing} from './food'
import {floorSkin,wallSkin} from './skins'
import {blend,radial,shade,up,type Tone,type V} from './surface'
import type {Context,Detail} from './types'

const steel='#35414a',light='#fff2d9',nosing='#edd08b'
function barrier(pen:Pens,a:V,b:V,k:Look){
 pen.s.beam(up(a,.08),up(b,.08),.16,.16,k.inlay)
 pen.glass.quad(up(a,.16),up(b,.16),up(b,1.09),up(a,1.09),'#a9c6cd')
 pen.steel.beam(up(a,1.12),up(b,1.12),.085,.065,steel)
 for(const p of [a,b])pen.steel.beam(p,up(p,1.12),.072,.072,steel)
}

/** The last step onto the street spans the real separation of the fitted
 * shell and the room band. Their survey offsets need not be a metre apart. */
function threshold(ctx:Context,z:Zone,w:Walkway,pen:Pens,from:number,to:number,y:number,k:Look){
 const {s}=pen
 const foot=(t:number)=>({...walkFace(s.plan,s.part,w,'outer',t,w.bands.outer),y})
 const outside=(t:number)=>radial(facadeSample(ctx,z,t,0),0,.28,-.025)
 const a=foot(from),b=foot(to),c=outside(to),d=outside(from)
 s.quad(a,b,c,d,k.floor)
 s.quad(d,c,up(c,-.18),up(d,-.18),k.inlay)
 for(const [v,u] of [[a,d],[c,b]])s.quad(v,u,up(u,-.18),up(v,-.18),k.inlay)
}

/** Cast the stair around the same arc and in the same direction as its
 * well. A side cheek separates the high corridor from the descending run.
 * At the foot, the neighbouring landing is open right through the joint. */
function stair(pen:Pens,w:Walkway,r:Link,k:Look,q:Detail,signs:boolean,name?:string){
 const {s,glow}=pen,L=r.length,d=r.depth,back=w.bands.outer
 const at=(u:number,v:number,y:number)=>linkPoint(s.plan,s.part,w,r,u,v,y)
 const finish=blend(k.floor,'#ced1cf',.5),under=shade(finish,.68)
 const treads=linkTreads(w,r),low=Math.min(w.floor,r.y)
 const head=Math.max(w.floor+w.soffit.outer,r.y+walkClearance+.35)
 const frame=(u:number,v:number,reverse=false)=>{
  const a=linkStation(w,r,u),b=linkStation(w,r,v)
  return walkFrame(s,w,'outer',Math.min(a,b),Math.max(a,b),v-u,reverse)
 }
 const coarse=s.coarse
 // A tread is small but must survive both simplified drawings.
 s.coarse=false
 for(const [i,t] of treads.entries()){
  const prior=treads[i-1],next=treads[i+1],{a,b,y}=t
  const x0=r.dir===1?a:b,x1=r.dir===1?b:a
  const h0=y-(t.landing?walkSlab:.22)
  const cross=(u:number,y:number)=>[at(u,0,y),at(u,back,y)]
  const [p,q0]=cross(x0,y),[v,u]=cross(x1,y)
  // A stair going up from the concourse stands on its slab.
  if(r.y<w.floor||y>w.floor+.001){
   s.quad(p,v,u,q0,finish)
   if(r.y<w.floor)s.quad(up(q0,h0-y),up(u,h0-y),up(v,h0-y),up(p,h0-y),under)
   for(const side of [0,back]){
    const base=r.y<w.floor?h0:w.floor
    s.quad(at(a,side,base),at(b,side,base),at(b,side,y),at(a,side,y),under)
   }
  }
  if(prior){
   const [left,right]=cross(a,y)
   s.quad(left,right,at(a,back,prior.y),at(a,0,prior.y),under)
   if(r.y<w.floor){
    const below=prior.y-(prior.landing?walkSlab:.22)
    s.quad(at(a,0,h0),at(a,back,h0),at(a,back,below),at(a,0,below),under)
   }
  }
  if(!q)continue
  const nose=r.y<w.floor?a:b
  if((r.y<w.floor?prior:next))s.beam(at(nose,.12,y+.005),at(nose,d-.12,y+.005),.038,.01,nosing)
  if(t.landing){
   const mid=(a+b)/2
   s.beam(at(mid,.03,head-.045),at(mid,d+.04,head-.045),.26,.09,steel)
   glow.beam(at(mid,.22,head-.13),at(mid,d-.22,head-.13),.16,.07,light)
   pen.lights?.add(at(mid,d/2,Math.min(head-.25,y+2.9)),4.2,.85,light)
  }
 }
 s.coarse=coarse
 // The higher floor has a guard along the hole. Full-height side walls
 // close the space underneath it, so there is no view through the steps.
 const side=(a:number,b:number,v:number,base:number,top:number,tone:Tone)=>{
  if(top<=base)return
  const n=Math.max(1,Math.ceil((b-a)/1.8))
  for(let i=0;i<n;i++){
   const x=a+(b-a)*i/n,z=a+(b-a)*(i+1)/n
   s.quad(at(x,v,base),at(z,v,base),at(z,v,top),at(x,v,top),tone)
  }
 }
 side(0,L-r.landing,.04,low,head,k.wall)
 const outside=r.end===undefined?r.landing:0
 side(outside,L,d,low,head,shade(k.wall,.88))
 // A return at the side of a street opening closes the gap between
 // the clear stair width and the outside of the cladding.
 if(r.end===undefined){
  s.quad(at(outside,d,low),at(outside,back,low),at(outside,back,head),at(outside,d,head),k.wall)
  side(outside,L,back,low,head,k.inlay)
 }
 const bays=Math.ceil(L/1.9)
 for(let i=0;i<bays;i++){
  const u=i*L/bays,v=(i+1)*L/bays
  s.quad(at(u,back,head),at(v,back,head),at(v,0,head),at(u,0,head),k.soffit)
  s.quad(at(u,0,head+.18),at(v,0,head+.18),at(v,back,head+.18),at(u,back,head+.18),k.inlay)
  s.beam(at(u,back,head+.09),at(v,back,head+.09),.12,.18,k.accent)
 }
 if(q){
  // Return the concourse finishes along the outside of the stair.
  // A projecting row of tread edges on the public side reads as a
  // second staircase and is particularly visible on sunken bowls.
  const wall=frame(0,L-r.landing),half=wall.width/2
  wall.clad(pen,wallSkin[k.walls],-half,half,-.024,0,head-w.floor,k.wall)
  wall.run(s,-half,half,-.036,0,.082,.2,k.inlay)
  wall.run(s,-half,half,-.048,1.05,.048,.09,k.accent)
  const high=frame(L-r.landing,L),label=r.end===undefined?'exit':'stairs'
  const top=Math.min(2.65,w.soffit.outer-.08)
  high.box(s,0,-.015,top-.32,high.width,.14,.32,k.sign)
  if(signs)high.sign(pen,label,0,-.092,top-.29,.26,high.width-.16)
  if(r.end===undefined){
   const foot=frame(0,r.landing),street=frame(0,r.landing,true),y=r.y-w.floor
   foot.box(s,0,back-.08,y+2.34,foot.width,.22,.31,k.sign)
   if(signs){
    foot.sign(pen,'exit',0,back-.2,y+2.365,.26,foot.width-.12)
    street.sign(pen,name??'stairs',0,-back-.05,y+2.365,.26,foot.width-.12)
    // Looking in from the street, increasing station is to the left.
    // Put the turn opposite the door, in view before entering the well.
    street.box(s,0,-.093,y+1.38,street.width-.32,.092,.54,k.sign)
    street.box(s,0,-.103,y+1.38,street.width-.32,.096,.06,k.accent)
    street.sign(pen,r.dir>0?'left:stairs':'right:stairs',0,-.155,y+1.47,.39,street.width-.45)
   }
   foot.box(glow,0,back-.1,y+2.31,foot.width*.86,.07,.035,light)
  }
 }
 const cap=(u:number,base:number)=>s.quad(at(u,0,base),at(u,back,base),at(u,back,head),at(u,0,head),k.wall)
 // The lining stands just inside the cut slab and the sill of the
 // cladding. In the same plane, their raw edges show through it.
 const lining=.02
 if(r.end===undefined)cap(lining,r.y-walkSlab)
 cap(L-lining,w.floor-walkSlab)
 if(r.end!==undefined){
  // Close the vertical drop at the end of the high aisle. The low
  // approach turns into the stair beside this wall, never through it.
  const outer=at(0,.04,w.floor),inner=walkFace(s.plan,s.part,w,'inner',r.end)
  s.quad(up(outer,r.y-w.floor),up(inner,r.y-w.floor),inner,outer,k.wall)
  barrier(pen,inner,outer,k)
 }
 if(!q)return
 const ink=blend(k.sign,steel,.55)
 for(let j=0;j<r.flights;j++){
  const first=1+Math.round(j*r.count/r.flights),last=Math.round((j+1)*r.count/r.flights)
  const a=treads[first],b=treads[last]
  for(const v of [.16,d-.14]){
   const p=at(a.a-.16,v,a.y+.91),u=at(b.a+.16,v,b.y+.91)
   pen.steel.beam(p,u,.057,.065,ink)
   for(const x of [p,u])pen.steel.beam(up(x,-.82),x,.05,.05,ink)
  }
  // A continuous wall band traces the slope and lights the nosings.
  for(const v of [.073,d-.032]){
   const p=at(a.a,v,a.y),u=at(b.a,v,b.y)
   s.beam(up(p,.5),up(u,.5),.05,.24,k.accent)
   glow.beam(up(p,.36),up(u,.36),.046,.026,light)
  }
 }
 // Contrasting jambs at the aisle and a light over the landing.
 const lintel=w.floor+Math.min(2.65,w.soffit.outer-.08)-.16
 for(const u of [L-r.landing,L])s.beam(at(u,0,w.floor),at(u,0,lintel),.095,.095,k.accent)
 glow.beam(at(L-r.landing+.14,.02,lintel-.17),at(L-.14,.02,lintel-.17),.05,.03,light)
}

/** How far a lobby reaches in from the foot of the shafts to its retaining wall. To the micrometre, as in a concourse: its ceiling depends on whether this is over 3 m. */
export const lobbySpan=(w:Walkway)=>Math.round(Math.max(3,Math.min(w.mitre?3:6,w.aisle))*1e6)/1e6
/** The joinery of a hall: the wood the venue's clubs are fitted with, lifted so that a dark one does not close in a narrow room. */
const joinery=(k:Look)=>blend(furnishing(k,{concrete:k.wall,steel,brand:k.accent}).wood,'#b98d5f',.35)
/** The least share of a mural that still holds the venue's name, which is lettered from its left edge. */
const named=.68
/**
 * What hangs on a wall of the hall, in a frame `wide` long about `u`. `v` is the face of the wall, and people stand at
 * smaller `v`. A long wall carries one graphic as tall as it can be with the name whole. A short one, or a venue that
 * hangs art, carries framed works.
 */
function display(f:Frame,pen:Pens,u:number,v:number,y:number,wide:number,most:number,k:Look,n:number){
 const {s}=pen,art=k.graphics==='Art',out=v-.15
 if(art||wide<3.6){
  const tall=Math.min(most,1.7),id=art?'art:':'poster:',each=tall*(art?.82:.67)
  if(tall<.8||wide<each+.2)return
  const count=Math.min(4,Math.max(1,Math.floor((wide+.5)/(each+.5)))),bottom=Math.max(y+.75,y+1.62-tall/2)
  for(let i=0;i<count;i++){
   const x=u+(i-(count-1)/2)*(each+.5)
   f.box(s,x,v-.06,bottom-.05,each+.1,.12,tall+.1,k.sign)
   f.sign(pen,id+(n+i)%4,x,out,bottom,tall)
  }
  return
 }
 const tall=Math.min(most,wide/4/named),long=Math.min(wide,tall*4),share=long/(tall*4),bottom=y+.72
 f.run(s,u-long/2-.07,u+long/2+.07,v-.05,bottom-.07,.1,tall+.14,k.sign)
 f.panel(pen,'mural:'+n%3,u-long/2,u+long/2,out,bottom,tall,k.graphics==='Street art'?(n*.37)%1*(1-share):0,share)
}
/** A bench under a graphic, with a planted box at each end of it where there is the length. */
function rest(f:Frame,pen:Pens,u:number,v:number,y:number,wide:number,wood:Tone,k:Look){
 const {s}=pen,green:Tone[]=['#4f6f3f','#6b8f55','#3d5a36','#587a48'],boxed=wide>=4.6,long=Math.min(3.4,wide-(boxed?1.9:.6))
 if(long<1.2)return
 f.run(s,u-long/2+.12,u+long/2-.12,v-.3,y,.3,.37,k.inlay)
 f.run(s,u-long/2,u+long/2,v-.3,y+.37,.44,.07,wood)
 if(boxed)for(const side of [-1,1]){
  const x=u+side*(long/2+.5)
  f.box(s,x,v-.3,y,.62,.44,.5,k.sign)
  for(let i=0;i<4;i++)f.box(s,x+(i-1.5)*.14,v-.3+(i%2?.07:-.07),y+.5,.17,.24,.2+.07*((i*3+1)%4),green[i])
 }
}
/** The undercroft is a public cross aisle with a retaining wall on the
 * bowl side and an unobstructed frontage to every ground-level core. */
function lobby(pen:Pens,w:Walkway,k:Look,q:Detail,signs:boolean){
 const {s,steel:metal,glow}=pen,all=walkFrame(s,w,'outer')
 const y=w.lobby!-w.floor,h=-walkSlab-y,span=lobbySpan(w)
 const [left,right]=w.mitre??[0,0],reach=w.bands.outer+span
 const f=walkFrame(s,w,'outer',walkStation(w,0,left*reach),walkStation(w,1,-right*reach)),half=f.width/2
 const end=-span,wall=blend(k.wall,'#dbd8cd',.38),lid=blend(k.soffit,'#d9d7cc',.48)
 const beam=Math.min(.48,h-walkClearance-.03)
 // The lower floor lands flush against the shaft footings. It stops
 // at their front faces, leaving the treads themselves unobstructed.
 if(w.mitre){
  const edge=(v:number,side:number)=>all.point(side<0?-all.width/2+left*(w.bands.outer-v):all.width/2-right*(w.bands.outer-v),v,y)
  s.quad(edge(end,-1),edge(end,1),edge(0,1),edge(0,-1),k.floor)
 }else all.lay(pen,floorSkin[k.flooring],-half,half,end,0,y,k.floor)
 // A straight machine on a wall that bends stands back from it. The floor runs on under the machine, just below
 // its landings, or the foundation shows in the wedge between the two.
 if(q)for(const b of w.bays)if(b.ground&&b.band==='outer'&&!b.spiral){
  const foot=walkFrame(s,w,'outer',b.from,b.to)
  foot.lay(pen,floorSkin[k.flooring],-foot.width/2,foot.width/2,-.2,w.bands.outer-.1,y-.006,k.floor)
 }
 if(f.width<.15)return
 f.partition(pen,-half,half,end-.1,y,.2,h,wall)
 if(q){
  f.clad(pen,wallSkin[k.walls],-half,half,end+.015,y,-walkSlab,wall)
  f.run(s,-half,half,end+.055,y,.11,.22,k.inlay)
  f.lay(pen,'slab',-half,half,end,end+.31,y+.009,k.inlay)
  f.lay(pen,'slab',-half,half,-.34,-.25,y+.009,k.accent)
 }
 // Finish the space below the occupied rooms. Only entrances and the
 // feet of vertical circulation open through this wall.
 const taken:[number,number][]=[
  ...w.bays.filter(b=>b.ground&&b.band==='outer').map(b=>[b.from,b.to] as [number,number]),
  ...w.gates.map(t=>[walkStation(w,t,-gateWidth/2),walkStation(w,t,gateWidth/2)] as [number,number])
 ]
 if(w.mitre){
  taken.push([0,walkStation(w,0,left*w.bands.outer)],[walkStation(w,1,-right*w.bands.outer),1])
 }
 for(const [a,b] of gaps(taken,w.length,.02)){
  const bay=walkFrame(s,w,'outer',a,b),edge=bay.width/2
  bay.partition(pen,-edge,edge,.12,y,.24,h,wall)
  if(!q)continue
  bay.run(s,-edge,edge,-.025,y,.06,.24,k.inlay)
  if(edge>1.5){
   bay.clad(pen,wallSkin[k.walls],-edge,edge,-.012,y+.24,y+h,wall)
   display(bay,pen,0,-.012,y,Math.min(9,bay.width-.7),Math.min(2.4,h-1),k,Math.floor(a*11))
  }
 }
 // Line the piers up with the gate jambs. Divide the remaining spans
 // into structural bays, keeping the wall opposite each door free for
 // directions. Read it facing in from the street, not from behind.
 const face=walkFrame(s,w,'outer',walkStation(w,0,left*reach),walkStation(w,1,-right*reach),f.width,true)
 const gates=w.gates.map(t=>distanceAt(w.path,t)-left*reach-half)
 const breaks=[-half,...gates.flatMap(u=>[u-gateWidth/2,u+gateWidth/2]),half]
 const supports=[-half]
 for(let i=1;i<breaks.length;i++){
  const a=breaks[i-1],b=breaks[i],n=Math.max(1,Math.ceil((b-a)/8.4))
  for(let j=1;j<=n;j++)if(b>a+.4)supports.push(a+(b-a)*j/n)
 }
 // What stands on the wall stops where the ceiling meets it, which under a vault is lower than the middle.
 const wood=joinery(k),top=y+h,head=h-vaultDip(k,h-.02-walkClearance,span)
 for(const [i,u] of supports.entries()){
  if(i&&i<supports.length-1){
   f.box(s,u,end+.035,y,.46,.28,h,lid)
   if(!q&&beam>.04)s.beam(f.point(u,end,top-beam/2),f.point(u,0,top-beam/2),.36,beam,lid)
  }
  if(!q||!i)continue
  // Three kinds of bay in turn: a graphic with a bench under it, and timber with a staff door or framed works. The
  // bay a gate looks at is timber too, lettered with the venue's name over the way on.
  const a=(supports[i-1]+u)/2,width=u-supports[i-1],clear=width-.5,entrance=gates.some(g=>Math.abs(g-a)<.1)
  if(clear<.6)continue
  if(!entrance&&i%2){
   f.run(s,a-clear/2,a+clear/2,end+.055,y+.5,.11,.1,k.accent)
   display(face,pen,a,span-.11,y,Math.min(7.6,clear-.3),Math.min(2.6,head-1),k,i>>1)
   rest(face,pen,a,span-.11,y,clear,wood,k)
   continue
  }
  // The boards stop under a lit rail. In a tall hall the wall goes on above it.
  const stop=y+Math.min(head-.16,3.4)
  f.clad(pen,'timber',a-clear/2,a+clear/2,end+.07,y+.22,stop,wood)
  f.run(s,a-clear/2,a+clear/2,end+.1,stop,.2,.08,shade(wood,.72))
  f.run(glow,a-clear/2+.05,a+clear/2-.05,end+.16,stop-.03,.05,.03,light)
  f.lamp(pen,a,end+.7,stop-.25,5,.5,light)
  if(entrance){
   const tall=Math.min(.5,stop-y-2.5)
   if(tall>=.24){
    f.box(s,a,end+.1,y+2.36,tall*8+.1,.12,tall+.08,k.sign)
    if(signs)face.sign(pen,'title',a,span-.18,y+2.4,tall)
   }
   // A dark mat in a band of the venue's colour, across the way in.
   f.lay(pen,'slab',a-1.95,a+1.95,-2.45,-.42,y+.01,k.accent)
   f.lay(pen,'acoustic',a-1.83,a+1.83,-2.33,-.54,y+.014,k.dado)
  }else if(i%4===0&&width>5.6){
   f.box(s,a,end+.07,y,1.95,.14,2.22,steel)
   for(const side of [-1,1]){
    f.box(s,a+side*.46,end+.145,y+.04,.89,.045,2.1,blend(k.sign,wall,.33))
    f.box(metal,a+side*.46,end+.175,y+.97,.74,.055,.06,'#bac2c7')
   }
   face.sign(pen,'staff',a,span-.195,y+1.52,.21,1.6)
  }else display(face,pen,a,span-.07,y,Math.min(3.5,clear-.4),Math.min(1.7,head-1),k,i)
 }
 if(q){
  // The ceiling and lights of the concourse upstairs, hung from the underside of its floor. The piers mark the bays here.
  const low={...w,floor:w.lobby!},route=walkFrame(s,low,'outer',walkStation(w,0,left*reach),walkStation(w,1,-right*reach),f.width,true),height=()=>h-.02
  ceiling(pen,s,{route,length:f.width,span,height,columns:supports.slice(1,-1).map(u=>u/f.width+.5),post:()=>false,signs:false,tall:0,
   strip:(v0,y0,v1,y1,tone)=>{
    const n=route.divisions(f.width)
    for(let i=0;i<n;i++){const a=f.width*(i/n-.5),b=f.width*((i+1)/n-.5);s.quad(route.point(b,v0,y0),route.point(a,v0,y0),route.point(a,v1,y1),route.point(b,v1,y1),tone)}
   }},{...k,ribs:'None',ceiling:k.ceiling==='Open'?'Exposed':k.ceiling},q)
 }
 if(!q||!signs)return
 const cores=w.bays.filter(b=>b.ground&&b.band==='outer')
 for(const [i,a] of gates.entries()){
  const t=w.gates[i]
  const nearest=cores.slice().sort((x,z)=>Math.abs(x.at-t)-Math.abs(z.at-t))
  // Give the step-free option its own line even when it is farther away.
  const routes=[nearest.find(b=>b.kind!=='lift'),nearest.find(b=>b.kind==='lift')].filter(b=>!!b)
  if(!routes.length)continue
  const size=.39,high=size*routes.length+.24,bottom=y+1.67-high/2
  f.box(s,a,end+.1,bottom,3.04,.13,high,k.sign)
  f.box(s,a,end+.17,bottom,.075+3,.035,.064,k.accent)
  for(const [j,b] of routes.entries()){
   const mode=b.kind==='stair'?'stairs':b.kind==='lift'?'lifts':b.kind
   face.sign(pen,(b.at>t?'left:':'right:')+mode,a,span-.169,bottom+high-.11-(j+1)*size,size,2.72)
  }
 }
}

/** Where the next stand has no street level of its own, the lobby stops at the joint. Close it there,
 * or it runs on into the bare frame under the next stand's concourse. A lobby that goes on shallower gets the return
 * between the two retaining walls. */
function lobbyEnds(ctx:Context,d:Deck,w:Walkway,pen:Pens,k:Look){
 const {s}=pen,{l}=ctx,span=lobbySpan(w),i=l.zones.findIndex(z=>z.part===d.part)
 for(const end of [0,1] as const){
  const z=l.zones[(i+(end?1:-1)+l.zones.length)%l.zones.length],other=z.enabled?z.decks[d.level]:undefined
  const v=other&&l.walks[other.key]
  const goesOn=v?.lobby!==undefined&&Math.abs(v.lobby-w.lobby!)<=stepLimit
  if(goesOn&&lobbySpan(v)>span-.05)continue
  // The other floor may be the street level itself, met on the flat.
  if(!goesOn&&v?.hosts&&Math.abs(v.floor-w.lobby!)<=stepLimit)continue
  const at=(out:number)=>({...walkFace(l.plan,d.part,w,'outer',end,out),y:w.lobby!-.1}),a=at(-span),b=at(goesOn?-lobbySpan(v):w.bands.outer),h=w.floor-walkSlab-w.lobby!+.1
  s.quad(a,b,up(b,h),up(a,h),blend(k.wall,'#dbd8cd',.38))
 }
}

/** The street front is wider than the stair behind it. Close the space beside the stair, under the floor of a
 * concourse less than a storey up. */
function plinth(ctx:Context,w:Walkway,pen:Pens,k:Look,street:number){
 const {s}=pen,low=street-.3,high=w.floor-.02
 const stairs=(w.links??[]).filter(r=>r.end===undefined).map(r=>[r.from,r.to] as [number,number])
 for(const [a,b] of gaps(stairs,w.length,.02)){
  const n=Math.max(1,Math.ceil((b-a)*w.length/1.8))
  const at=(i:number,y:number)=>({...walkFace(ctx.l.plan,s.part,w,'outer',a+(b-a)*i/n,w.bands.outer),y})
  for(let i=0;i<n;i++)s.quad(at(i+1,low),at(i,low),at(i,high),at(i+1,high),shade(k.wall,.88))
 }
}

/** A void in the upper slab gives street doors their full height. The
 * upper corridor overlooks the entrance instead of leading out into air. */
function atrium(pen:Pens,w:Walkway,t:number,k:Look,q:Detail,name:string|undefined){
 const {s,glow}=pen
 const f=walkFrame(s,w,'outer',walkStation(w,t,-gateWidth/2),walkStation(w,t,gateWidth/2))
 const a=f.width/2,b=w.bands.outer,h=w.soffit.outer,y=w.lobby!-w.floor
 f.lay(pen,floorSkin[k.flooring],-a,a,0,b,y,k.floor)
 barrier(pen,f.point(-a,.04,0),f.point(a,.04,0),k)
 for(const side of [-1,1]){
  const u=side*a
  s.beam(f.point(u,.03,y),f.point(u,.03,h),.24,.24,k.accent)
  s.beam(f.point(u,0,(h+y)/2),f.point(u,b,(h+y)/2),.14,h-y,k.wall)
  if(q){
   const ledge=w.floor-w.lobby!>4.5?-1.3:-.55
   s.beam(f.point(u,0,ledge),f.point(u,b,ledge),.24,.16,k.inlay)
  }
  if(q){
   glow.beam(f.point(u-side*.13,.03,y+.3),f.point(u-side*.13,.03,h-.3),.045,.035,light)
   f.lamp(pen,u-side*.42,b/2,y+2.2,5,.84,light)
  }
 }
 if(q){
  // The balcony fascia and the actual exit header are separate in
  // a tall hall. Set the sign low enough to read on entering the lobby.
  const h=Math.min(-.29,y+2.65)
  f.box(s,0,0,h,f.width,.21,.35,k.sign)
  f.sign(pen,'exit',name?-.78:0,-.12,h+.03,.29,1.36)
  if(name)f.sign(pen,name,.66,-.12,h+.03,.29,2.06)
  f.run(glow,-a,a,0,h-.035,.12,.035,light)
  if(h<-.5)for(const side of [-1,1])f.box(pen.steel,side*a*.76,0,h+.35,.045,.045,-h-.35,steel)
  const street=walkFrame(s,w,'outer',walkStation(w,t,-a),walkStation(w,t,a),f.width,true)
  street.sign(pen,name??'exit',0,-.12,h+.02,.31,3.3)
 }
}

/** Lightweight pavilion eaves span the kiosks, with a cantilever over
 * the counter and a framed gateway that can be read from the forecourt. */
function pavilion(pen:Pens,w:Walkway,k:Look,q:Detail){
 const {s,steel:metal,glow}=pen,h=w.soffit.outer,depth=w.bands.outer
 const outside=shifted(w.outer,.24,h+.18),front=shifted(w.outer,-depth-.52,h+.18)
 s.slab(front,outside,.18,k.soffit)
 s.trim(shifted(outside,0,-.09),.17,.29,k.sign)
 s.trim(shifted(front,0,-.09),.12,.27,k.accent)
 if(!q)return
 for(const t of w.columns)s.beam(s.at(t,shifted(front,0,-.22)),s.at(t,shifted(outside,0,-.22)),.17,.18,steel)
 const frame=walkFrame(s,w,'outer')
 for(const t of frame.along(Math.max(1,Math.round(w.length/4)),1.5)){
  frame.box(metal,t,-.3,h-.085,1.52,.23,.085,steel)
  frame.box(glow,t,-.3,h-.117,1.42,.16,.04,light)
 }
 for(const t of w.gates){
  const gate=walkFrame(s,w,'outer',walkStation(w,t,-gateWidth/2),walkStation(w,t,gateWidth/2))
  gate.box(s,0,depth+.19,h-.49,gate.width,.21,.46,k.sign)
  gate.sign(pen,'exit',0,depth+.07,h-.45,.34,2.5)
  for(const side of [-1,1])gate.box(s,side*(gate.width/2-.1),depth+.15,0,.18,.24,h,k.accent)
 }
}

/** Resolve the edges even in a distant drawing. Gate and well cuts
 * cannot depend on the viewer's distance from a streamed concourse. */
export function access(ctx:Context,d:Deck,z:Zone,w:Walkway,pen:Pens,k:Look,q:Detail){
 const street=gradeOf(ctx.l.plan)
 if(w.lobby!==undefined){lobby(pen,w,k,q,ctx.p.concourse.signs);lobbyEnds(ctx,d,w,pen,k)}
 else if(w.gates.some(t=>gateLink(w,t))&&w.floor>street+stepLimit)plinth(ctx,w,pen,k,street)
 for(const r of w.links??[])if(r.end!==undefined)stair(pen,w,r,k,q,ctx.p.concourse.signs)
 if(!w.accessible&&!ctx.p.stands[z.side].facade&&w.bands.outer>0)pavilion(pen,w,k,q)
 const first=gatesBefore(ctx.l,d.part)
 for(const [i,t] of w.gates.entries()){
  const name=k.gates==='Compass'?'gate:'+d.part:k.gates==='Plain'?undefined:'gate:'+(first+i)%gateSigns
  if(w.lobby!==undefined)atrium(pen,w,t,k,q,name)
  const r=gateLink(w,t),half=r?r.landing/2:gateWidth/2
  if(r)stair(pen,w,r,k,q,ctx.p.concourse.signs,name)
  threshold(ctx,z,w,pen,walkStation(w,t,-half),walkStation(w,t,half),r?.y??w.lobby??w.floor,k)
 }
 for(const t of [...w.closedEnds??[],...w.exposed??[]]){
  const a=walkFace(ctx.l.plan,d.part,w,'inner',t),b=walkFace(ctx.l.plan,d.part,w,'outer',t,w.bands.outer)
  barrier(pen,a,b,k)
 }
 if(w.setback){
  // Finish the blind end beneath the low rear slab. The public path
  // and the shop fronts stand clear of it on the paved side.
  const edge=shifted(d.back,d.config.rear+.02)
  const {s}=pen
  s.band({...edge,y0:0,y1:0},shifted(edge,0,-d.config.thickness),k.wall)
  if(q){
   const base={...edge,y0:0,y1:0}
   s.trim(shifted(base,.035,.13),.09,.26,k.inlay)
   s.trim(shifted(base,.035,1.02),.08,.11,k.accent)
  }
 }
}
