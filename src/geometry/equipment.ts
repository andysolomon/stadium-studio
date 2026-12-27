import {spiralPoint,spirals,type Spiral} from '../engine/spirals'
import {distinctStations,walkFace} from '../engine/walk-section'
import {enclosed,hasRoof,type Layout,type Zone} from '../engine/layout'
import {arc,flat,gradeOf,level,point,sample,shifted,type Plan,type Sample} from '../engine/plan'
import {isCorner,segments,type Segment} from '../model/project'
import {Parts,type Context} from './types'
import {Surface,Sweep,V,mix,up,radial,shade} from './surface'
import {paintCanvas} from './canvas'
import {signTexture} from './textures'
import {doorPositions,exteriorHeight,facadeSample} from './facade'

/** Foot of the measured wall. */
function facadeBase(plan:Plan,part:Segment,t:number):Sample{
 const h=plan.parts[segments.indexOf(part)],{wall}=plan.survey!
 return {...point(plan,part,t,h.corner?wall[h.j]+(wall[(h.j+1)%4]-wall[h.j])*t:wall[h.j]),y:0}
}
/** The street wraps around the ramp towers. A sunken ramp needs an
 * open well joined to the building all the way down to its first bridge. */
function rampApron(ctx:Context,s:Surface,towers:Spiral[],top:string){
 const {l}=ctx,g=gradeOf(l.plan)-.06
 const outside:V[]=[],inside:V[]=[]
 const retain=(a:V,b:V,guard=false)=>{
  s.quad(a,{...a,y:-.13},{...b,y:-.13},b,shade(top,.64))
  if(guard){
   s.beam(up(a,.49),up(b,.49),.22,1.02,top)
   s.beam(up(a,1.055),up(b,1.055),.14,.09,'#757976')
  }
 }
 for(const z of l.zones){
  const at=(t:number,offset:number)=>radial({...facadeBase(l.plan,z.part,t),y:g},0,offset)
  const wells=towers.filter(x=>x.part===z.part&&x.landings[0].floor<g)
  const inset=z.decks.some(d=>(l.walks[d.key]?.floor??g)<g)?-.05:-1.4
  const ts=distinctStations([...Array.from({length:33},(_,i)=>i/32),...wells.flatMap(x=>{
   const b=x.landings[0].bay
   return [Math.max(0,b.from-.012),Math.min(1,b.to+.012)]
  })])
  for(let j=1;j<ts.length;j++){
   const a=ts[j-1],b=ts[j],x=at(a,inset),y=at(b,inset)
   outside.push(at(a,l.plan.venue!.apron))
   const r=wells.find(r=>{const k=r.landings[0].bay;return a>=k.from-.012&&b<=k.to+.012})
   if(!r){inside.push(x);retain(x,y);continue}
   const k=r.landings[0].bay
   if(a>Math.max(0,k.from-.012)+1e-7)continue
   const end=at(Math.min(1,k.to+.012),inset)
   const gap=r.half+.007,arc=(t:number)=>spiralPoint(r,t,r.outer+1.25,g)
   const dist=(q:V)=>Math.hypot(q.x-x.x,q.z-x.z)
   const street=r.landings.find(k=>k.key==='plaza')
   const entry=street?street.turn-Math.floor(street.turn):-1
   const cuts=distinctStations([
    ...Array.from({length:61},(_,i)=>gap+(1-2*gap)*i/60),
    ...entry>gap&&entry<1-gap?[entry-r.half,entry+r.half]:[],
   ])
   if(dist(arc(gap))>dist(arc(1-gap)))cuts.reverse()
   const edge=[x,...cuts.map(arc),end]
   for(let i=1;i<edge.length;i++){
    const opening=i>1&&i<edge.length-1&&Math.abs((cuts[i-1]+cuts[i-2])/2-entry)<r.half
    retain(edge[i-1],edge[i],!opening)
    inside.push(edge[i-1])
   }
  }
 }
 for(const r of towers)for(let i=0;i<48;i++)outside.push(spiralPoint(r,i/48,r.outer+6,g))
 // Tangent edges join the projecting circular bays to the paved apron.
 const chain=(points:V[])=>{
  const hull:V[]=[]
  for(const c of points){
   while(hull.length>=2){
    const a=hull.at(-2)!,b=hull.at(-1)!
    if((b.x-a.x)*(c.z-a.z)>(b.z-a.z)*(c.x-a.x))break
    hull.pop()
   }
   hull.push(c)
  }
  return hull.slice(0,-1)
 }
 outside.sort((a,b)=>a.x-b.x||a.z-b.z)
 const rim=[...chain(outside),...chain(outside.reverse())]
 const ring=(points:V[])=>points.flatMap(p=>[p.x,p.z])
 s.polygon([ring(rim),ring(inside)],g,top)
 s.polygon([ring(inside)],-.119,shade(top,.84))
 for(const [i,a] of rim.entries()){
  const b=rim[(i+1)%rim.length]
  s.quad(a,{...a,y:-.67},{...b,y:-.67},b,shade(top,.74))
  s.beam(up(a,-.1),up(b,-.1),.3,.3,'#ceccc2')
 }
}
export function platform(ctx:Context,table=false){
 const {l,p}=ctx
 const out=new Parts({target:'structure',layer:'structure'})
 const s=new Surface()
 const top='#bbb8ad'
 if(l.plan.survey&&!table){
 const towers=spirals(l)
 if(towers.length){
  rampApron(ctx,s,towers,top)
  out.emit(s,'Foundation plinth')
  return out.list
 }
 // The plinth is street level, with the bowl sunk into it as built.
 const g=gradeOf(l.plan)-.06,{apron,ground}=l.plan.venue!
 if(ground){
 const inner=l.zones.flatMap(z=>Array.from({length:32},(_,j)=>{const p=radial({...facadeBase(l.plan,z.part,j/32),y:g},0,.2);return[p.x,p.z]})).flat()
 s.polygon([ground.flat(),inner],g,top,-.67,shade(top,.74))
 }
 for(const z of l.zones){
 const at=(t:number,out:number)=>radial({...facadeBase(l.plan,z.part,t),y:g},0,out)
 // It reaches a little way in under the building, but not where rooms below street level stand against the outer wall.
 const dug=z.decks.some(d=>{const w=l.walks[d.key];return w?.hosts&&w.accessible&&w.floor<g}),inset=dug?-.05:-1.4
 // Where stairs and lifts come down to the street inside the wall, the street runs in under the lowest concourse to meet them.
 const lobby=z.decks.map(d=>l.walks[d.key]).find(w=>w?.lobby!==undefined||w?.bays.some(b=>b.ground&&Math.abs(w.floor-b.rise-g-.06)<.05))
 const lip=dug&&!lobby?z.decks.map(d=>l.walks[d.key]).filter(w=>w?.hosts&&w.accessible&&w.floor<g):[]
 // Over those rooms it still covers the thickness of the outer wall, up to the back of the nearest of them.
 const cover=(t:number)=>{
 const wall=at(t,inset),n=radial({...facadeBase(l.plan,z.part,t),y:0},0,1),o=radial({...facadeBase(l.plan,z.part,t),y:0},0),nx=n.x-o.x,nz=n.z-o.z
 const gap=lip.map(w=>{const p=walkFace(l.plan,z.part,w,'outer',t,w.bands.outer);return(wall.x-p.x)*nx+(wall.z-p.z)*nz}).filter(v=>v>0)
 return gap.length?at(t,inset-Math.min(3,...gap)):wall
 }
 const inside=(t:number)=>lobby?{...walkFace(l.plan,z.part,lobby,'inner',t,Math.max(0,lobby.apron)),y:g}:cover(t)
 for(let j=0;j<32;j++){
 const a=j/32,b=(j+1)/32,i0=inside(a),i1=inside(b),o0=at(a,apron),o1=at(b,apron)
 // The street faces up, as every floor does: the game makes solid ground only of what does.
 if(ground)s.quad(i1,at(b,.2),at(a,.2),i0,top)
 if(!ground){s.quad(i1,o1,o0,i0,top);s.quad(o0,{...o0,y:-.67},{...o1,y:-.67},o1,shade(top,.74))}
 s.quad(i1,{...i1,y:-.2},{...i0,y:-.2},i0,shade(top,.6))
 s.tri(V(0,-.119,0),{...i1,y:-.119},{...i0,y:-.119},top)
 if(ground)continue
 s.beam(up(o0,-.1),up(o1,-.1),.3,.3,'#ceccc2')
 for(const k of [.34,.67])s.beam(mix(i0,o0,k),mix(i1,o1,k),.05,.02,'#918d80')
 if(j%2===0)s.beam(i0,o0,.05,.02,'#918d80')
 }
 }
 out.emit(s,'Foundation plinth')
 return out.list
 }
 for(const [i,z] of l.zones.entries()){
 const sweep=new Sweep(l.plan,z.part),key=z.part
 const next=l.zones[(i+1)%8],prev=l.zones[(i+7)%8]
 const ext=(z:Zone)=>(z.decks.length?table?z.decks[0].back.d0+z.decks[0].config.rear+4.5:z.back.d0+p.facade.offset+(l.walks[z.decks[0].key]?.setback??0)+4.9:z.extra?l.maxDepth+3:2.1)
 const edge=isCorner(key)?{d0:ext(prev),d1:ext(next),y0:-.119,y1:-.119}:flat(ext(z),-.119)
 const n=l.plan.ellipse||isCorner(key)?32:1
 for(let j=0;j<n;j++){
 const a=sweep.at(j/n,edge),b=sweep.at((j+1)/n,edge)
 s.tri(V(0,-.119,0),b,a,top)
 s.quad(a,b,up(b,-.55),up(a,-.55),shade(top,.78))
 s.tri(V(0,-.669,0),up(a,-.55),up(b,-.55),'#a4a29b')
 }
 sweep.trim(shifted(edge,0,-.1),.17,.21,'#ceccc2')
 if(ctx.q&&z.decks.length){
 const outer=shifted(edge,-1.6,.005)
 const count=Math.ceil(arc(l.plan,key,edge).length/3.5)
 for(let j=0;j<count;j++){
 const t=j/count
 sweep.beam(sweep.at(t,edge),sweep.at(t,shifted(outer,-2.8)),.021,.017,'#918d80')
 }
 }
 out.emit(sweep,'Plinth edge','stone',{part:key})
 }
 out.emit(s,'Foundation plinth')
 return out.list
}
function panel(s:Surface,origin:Sample,w:number,h:number,exterior=false){
 const [x,y]=exterior?[w/2,-w/2]:[-w/2,w/2]
 const a=radial(origin,x,0,-h/2),b=radial(origin,y,0,-h/2)
 s.quad(a,b,up(b,h),up(a,h),'#ffffff')
}
/** How far behind a stand's back row the pavement is clear of its wall and its concourses. */
function behind({p,l}:Context,z:Zone){
 const st=p.stands[z.side],a=p.facade
 return Math.max(.61,...z.decks.map(d=>{const w=l.walks[d.key];return w?Math.max(w.outer.d0-z.back.d0,w.outer.d1-z.back.d1)+.9:0}),st.facade?a.offset+a.depth+((st.facadeStyle??a.style)==='Wave'?a.wave:0)+.9:0)
}
/** How far to each side of a way in, as a fraction of the stand, nothing stands on the pavement. */
const doorway=(l:Layout,z:Zone,margin:number)=>(Math.min(9.7,z.length/doorPositions(z,l).length*.64)/2+margin)/z.length
/** A video board on two legs, or hung from the roof at `top`. */
function board(ctx:Context,metal:Surface,face:Surface,at:Sample,width:number,hung=false,top=ctx.l.roofY){
 const h=width*.52
 metal.bay(at,width+.53,h+.51,.72,'#1b2227')
 const origin={...at,...radial(at,0,-.371)}
 panel(face,origin,width,h)
 for(const x of [-width*.37,width*.37]){
 const root=radial(at,x,0,hung?h/2:-h/2)
 const y=hung?top:0
 metal.beam(root,{...root,y},hung?.092:.36,hung?.092:.36,ctx.p.structure.steel)
 }
 if(!hung)metal.bay(at,width+.9,.28,1.26,'#7d8384',0,0,-h*.56)
}
function gateGraphics(ctx:Context,out:Parts,posts:Surface){
 const {p,l}=ctx
 const boards=l.zones.flatMap(z=>{
 if(!z.decks.length||isCorner(z.part)||!p.stands[z.side].facade)return []
 const h=exteriorHeight(ctx,z)
 if(h<3.5)return []
 const gates=doorPositions(z,l)
 const door=Math.min(h*.74,Math.max(3.1,Math.min(5.2,p.facade.height*1.07)))
 if(!gates.length)return []
 const width=Math.min(9.7,z.length/gates.length*.64)
 if(width<2.9)return []
 return gates.map((t,i)=>({center:facadeSample(ctx,z,t,0),door,width,code:z.side[0].toUpperCase()+(i+1),name:p.stands[z.side].name}))
 })
 if(!boards.length)return
 const signs=new Surface()
 const row=Math.min(124,Math.floor(4096/boards.length))
 for(const [i,{center,door,width}] of boards.entries()){
 const h=Math.min(1.24,width*.135)
 const offset=3.48
 posts.bay(center,width+.23,h+.08,.19,'#353b40',0,offset,door+.16)
 const a=radial(center,width/2,offset+.11,door+.16-h/2),b=radial(center,-width/2,offset+.11,door+.16-h/2)
 signs.quad(a,b,up(b,h),up(a,h),0xffffff,0,1-(i+.994)/boards.length,1,1-(i+.006)/boards.length)
 for(const x of [-1,1]){
 const pole=radial(center,x*(width/2+1.2),4.35,-.1)
 posts.rod(pole,up(pole,1.21),.128,'#505458',10,.099)
 posts.rod(up(pole,.94),up(pole,1.025),.113,'#e7e1cb',10)
 posts.rod(pole,up(pole,.13),.18,'#535559',10)
 }
 }
 const texture=paintCanvas(960,row*boards.length,c=>{
 c.textBaseline='middle'
 for(const [i,b] of boards.entries()){
 const y=i*row
 c.fillStyle=p.equipment.brand;c.fillRect(0,y,960,row)
 c.fillStyle='#191e23';c.fillRect(0,y,310,row)
 c.fillStyle='#f1b858';c.fillRect(0,y,13,row)
 c.font='600 '+row*.36+'px Inter, sans-serif';c.fillText('GATE',44,y+row*.53,131)
 c.fillStyle='#faf5e9';c.font='700 '+row*.65+'px Inter, sans-serif';c.fillText(b.code,179,y+row*.54,115)
 c.font='600 '+row*.43+'px Inter, sans-serif';c.fillText(b.name.toUpperCase(),357,y+row*.52,460)
 c.strokeStyle='#fffaf1';c.lineWidth=7;c.lineJoin='round';c.lineCap='round'
 c.beginPath();c.moveTo(862,y+row*.42);c.lineTo(888,y+row*.64);c.lineTo(914,y+row*.42);c.stroke()
 }
 })
 out.emit(signs,'Gate identification','graphic',{map:texture,cast:false})
}
export function equipment(ctx:Context){
 const {p,l,q}=ctx,e=p.equipment
 const out=new Parts({layer:'equipment',target:'equipment'})
 const s=new Surface(),screen=new Surface(),banner=new Surface(),flags=new Surface(),light=new Surface()
 const {plan}=l
 const suspended=['Cylinder','Halo','Center hung'].includes(e.board)
 const color=p.structure.steel
 const width=Math.min(15,l.plan.b*.64)
 /** Where a board stands behind a stand, and how far it reaches each way along it, so no mast is set in it. */
 let tower:{part:Segment;at:number;half:number}|undefined
 if(e.board!=='None'&&suspended&&enclosed(p)){
 const y=Math.min(l.roofY-4,Math.max(l.roofY*.59,9.5))
 if(e.board==='Center hung'){
 for(let i=0;i<4;i++){
 const a=i*Math.PI/2,nx=Math.cos(a),nz=Math.sin(a)
 board(ctx,s,screen,{x:nx*width*.57,z:nz*width*.57,y,nx:-nx,nz:-nz},width,true)
 }
 }else{
 const halo=e.board==='Halo',radius=halo?plan.b*.89:width*.67,height=halo?2.25:width*.46
 const pos=(t:number)=>V(Math.cos(t*2*Math.PI)*radius,y-height/2,Math.sin(t*2*Math.PI)*radius)
 for(let i=0;i<64;i++){
 const a=pos(i/64),b=pos((i+1)/64)
 screen.quad(b,a,up(a,height),up(b,height),'#ffffff',(i%8+1)/8,0,(i%8)/8,1)
 s.beam(a,b,.16,.22,'#23282d');s.beam(up(a,height),up(b,height),.18,.24,'#23282d')
 if(i%8===0)s.beam(up(a,height),{...a,y:l.roofY},.065,.065,color)
 }
 }
 }else if(!suspended&&e.board!=='None'){
 const key=e.board==='Corner'?'ne':'east',z=l.zones[segments.indexOf(key)]
 const end=e.board==='Freestanding'&&!z.decks.length
 const roof=hasRoof(p,z.side)
 const w=Math.max(3,Math.min(width,(l.roofY+1)*.64))
 // Over a stand it hangs under the front of the roof. With no roof it stands behind the stand and shows over the wall, its legs
 // on the pavement to either side of a way in, or all of it beside one. Legs never come down through the seats and the floors.
 const hang=roof&&z.decks.length>0,towered=!roof&&z.decks.length>0,legs=w*.37/z.length
 const d=end?3:hang?Math.max(.5,z.back.d0-p.roof.depth+1.5):towered?z.back.d0+behind(ctx,z):1.1
 const height=end?Math.max(5,w*.62):hang?l.roofY-w*.26-1.8:towered?Math.max(l.roofY,exteriorHeight(ctx,z)+1+w*.26):Math.min(l.roofY,w*.89)
 const door=towered?doorPositions(z,l).find(t=>Math.abs(t-.5)<doorway(l,z,.6)+legs&&doorway(l,z,.6)>legs):undefined
 const at=door===undefined?.5:door+doorway(l,z,.6)+legs
 if(towered)tower={part:key,at,half:(w/2+1)/z.length}
 let point=sample(plan,key,at,flat(d,Math.max(w*.35,height)))
 const drawn=p.roof.kind==='Freeform'&&z.decks.length?plan.venue?.drawn?.roof:undefined
 if(drawn){
 // Hang it just behind the opening, wherever a drawn roof puts that.
 let out=z.back.d0
 for(;out>1;out--){
 point=sample(plan,key,.5,flat(out,0))
 const dx=point.x-drawn.center.x,dz=point.z-drawn.center.z
 if(Math.hypot(dx,dz)<=drawn.reach(Math.atan2(dz,dx)).inner+2)break
 }
 point={...point,y:drawn.height(point.x,point.z)-drawn.thickness-w*.3-2}
 }
 board(ctx,s,screen,point,w,hang,drawn?drawn.height(point.x,point.z)-drawn.thickness:l.roofY)
 }
 for(const z of l.zones){
 if(isCorner(z.part)||!z.decks.length)continue
 const h=exteriorHeight(ctx,z)
 if(e.signs&&p.stands[z.side].facade&&h>4.9){
 const w=Math.min(24,z.length*.48,h*1.24+6)
 const anchor=facadeSample(ctx,z,.5,Math.max(4,h*.58)),offset=p.facade.depth+1
 s.bay(anchor,w+.46,w/9+.43,.56,'#41454a',0,offset,0)
 panel(banner,{...anchor,...radial(anchor,0,offset+.294)},w,w/9,true)
 }
 if(e.flags)for(let j=0;j<5;j++){
 const a=sample(plan,z.part,.16+j*.17,level(shifted(z.back,1.1),h))
 s.beam(a,up(a,5),.073,.073,color)
 panel(flags,{...a,...radial(a,1.1,0,4.24)},2.24,1.4,true)
 }
 if(!e.lights||hasRoof(p,z.side))continue
 // A mast stands on the pavement behind the stand, outside its wall and concourses, and beside a way in rather than in it.
 const n=Math.max(2,Math.round(z.length/40)),doors=doorPositions(z,l),clear=behind(ctx,z),aside=clear>.61?doorway(l,z,1.2):0
 for(let i=0;i<n;i++){
 const mid=(i+.5)/n,door=doors.find(t=>Math.abs(t-mid)<aside)
 if(tower?.part===z.part&&Math.abs(mid-tower.at)<tower.half)continue
 const point=sample(plan,z.part,door===undefined?mid:door+(mid<.5?-aside:aside),level(shifted(z.back,clear),0))
 const topY=Math.max(h+8.5,17.5)
 s.rod(point,up(point,topY),.27,color,8,.156)
 s.bay(point,4,1.64,.31,'#54606b',0,0,topY)
 const lamps=q?6:1
 for(let j=0;j<lamps;j++)light.bay(point,3.18/lamps,1.32,.16,'#fff4c5',3.84*((j+.5)/lamps-.5),-.19,topY)
 }
 }
 if(q&&e.signs)gateGraphics(ctx,out,s)
 out.emit(s,'Venue equipment','metal')
 if(screen.size)out.emit(screen,'Video display','graphic',{map:signTexture(ctx,'screen'),cast:false})
 if(banner.size)out.emit(banner,'Stadium name','graphic',{map:signTexture(ctx,'building'),cast:false})
 if(flags.size)out.emit(flags,'Flags','fabric',{map:signTexture(ctx,'flag')})
 out.emit(light,'Light towers','lamp',{layer:'lighting',cast:false})
 return out.list
}
