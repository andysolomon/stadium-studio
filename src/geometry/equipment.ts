import {enclosed,hasRoof,type Zone} from '../engine/layout'
import {arc,flat,gradeOf,level,point,sample,shifted,type Plan,type Sample} from '../engine/plan'
import {isCorner,segments,type Segment} from '../model/project'
import {Parts,type Context} from './types'
import {Surface,Sweep,V,mix,up,radial,shade} from './surface'
import {paintCanvas,signTexture} from './textures'
import {doorPositions,exteriorHeight,facadeSample} from './facade'

/** Foot of the measured wall. */
function facadeBase(plan:Plan,part:Segment,t:number):Sample{
 const h=plan.parts[segments.indexOf(part)],{wall}=plan.survey!
 return {...point(plan,part,t,h.corner?wall[h.j]+(wall[(h.j+1)%4]-wall[h.j])*t:wall[h.j]),y:0}
}
export function platform(ctx:Context,table=false){
 const {l,p}=ctx
 const out=new Parts({target:'structure',layer:'structure'})
 const s=new Surface()
 const top='#bbb8ad'
 if(l.plan.survey&&!table){
 // The plinth is street level, with the bowl sunk into it as built.
 const g=gradeOf(l.plan)-.06,{apron,ground}=l.plan.venue!
 if(ground){
 const inner=l.zones.flatMap(z=>Array.from({length:16},(_,j)=>{const p=radial({...facadeBase(l.plan,z.part,j/16),y:g},0,.2);return[p.x,p.z]})).flat()
 s.polygon([ground.flat(),inner],g,top,-.67,shade(top,.74))
 }
 for(const z of l.zones){
 const at=(t:number,out:number)=>radial({...facadeBase(l.plan,z.part,t),y:g},0,out)
 // It reaches a little way in under the building, but not where rooms below street level stand against the outer wall.
 const dug=z.decks.some(d=>{const w=l.walks[d.key];return w?.hosts&&w.accessible&&w.floor<g}),inset=dug?-.05:-1.4
 for(let j=0;j<32;j++){
 const a=j/32,b=(j+1)/32,i0=at(a,inset),i1=at(b,inset),o0=at(a,apron),o1=at(b,apron)
 if(!ground){s.quad(i0,o0,o1,i1,top);s.quad(o0,{...o0,y:-.67},{...o1,y:-.67},o1,shade(top,.74))}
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
 const ext=(z:Zone)=>(z.decks.length?table?z.decks[0].back.d0+z.decks[0].config.rear+4.5:z.back.d0+p.facade.offset+4.9:z.extra?l.maxDepth+3:2.1)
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
function board(ctx:Context,metal:Surface,face:Surface,at:Sample,width:number,hung=false){
 const h=width*.52
 metal.bay(at,width+.53,h+.51,.72,'#1b2227')
 const origin={...at,...radial(at,0,-.371)}
 panel(face,origin,width,h)
 for(const x of [-width*.37,width*.37]){
 const root=radial(at,x,0,hung?h/2:-h/2)
 const y=hung?ctx.l.roofY:0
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
 const gates=doorPositions(z)
 const door=Math.min(h*.74,Math.max(3.1,Math.min(5.2,p.facade.height*1.07)))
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
 const d=end?3:z.decks.length?Math.max(.5,z.back.d0-(roof?p.roof.depth:3)-3):1.1
 const height=end?Math.max(5,w*.62):z.decks.length?l.roofY-(roof?w*.26+1.8:0):Math.min(l.roofY,w*.89)
 let point=sample(plan,key,.5,flat(d,Math.max(w*.35,height)))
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
 board(ctx,s,screen,point,w)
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
 const n=Math.max(2,Math.round(z.length/40))
 for(let i=0;i<n;i++){
 const point=sample(plan,z.part,(i+.5)/n,level(shifted(z.back,.61),0))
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
