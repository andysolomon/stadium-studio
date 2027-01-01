import {teamWays} from '../engine/circulation'
import {playersWay,type Layout} from '../engine/layout'
import {flat,sample,type Sample} from '../engine/plan'
import {maxXAtZ,maxZAtX} from '../engine/event'
import {segments} from '../model/project'
import {Surface,Sweep,V,add,diff,length as far,mix,up,shade} from './surface'
import {Parts,type Context} from './types'
import {fieldTexture,signTexture} from './textures'

const white='#fffef6',both=[-1,1]
/** Where the teams come out onto the field, and the way back in from each. */
const waysIn=(l:Layout):Sample[]=>l.decks.filter(d=>d.players&&l.walks[d.key]).flatMap(d=>teamWays(l.walks[d.key]).map(([a,b])=>sample(l.plan,d.part,(a+b)/2,d.front)))
/** How far to one side of a way out a point is. */
const asideOf=(v:V,out:Sample)=>(v.x-out.x)*-out.nz+(v.z-out.z)*out.nx
/** What is left of a board from `a` to `b`, as fractions of it, once the teams have a gap to go through at each of their ways, `half` to each side. */
function leaving(a:V,b:V,outs:Sample[],half:number):[number,number][]{
 let left:[number,number][]=[[0,1]]
 for(const out of outs){
  const from=asideOf(a,out),to=asideOf(b,out)
  if(a.x*out.nx+a.z*out.nz<=0||Math.abs((a.x-b.x)*out.nx+(a.z-b.z)*out.nz)>=far(diff(a,b))*.7||Math.abs(to-from)<.01)continue
  const [lo,hi]=[-half,half].map(v=>Math.max(0,Math.min(1,(v-from)/(to-from)))).sort((x,y)=>x-y)
  if(hi-lo<.001)continue
  left=left.flatMap(([f,t]):[number,number][]=>lo>=t||hi<=f?[[f,t]]:[[f,Math.max(f,lo)],[Math.min(t,hi),t]])
 }
 return left
}
function soccer(s:Surface,ctx:Context,z:number,t:number){
 const track=ctx.p.sport.kind==='Athletics',scale=track?.89:1
 const cord='#e0e6de'
 for(const sign of both){
 const l=z*scale*sign,a=V(-3.66,0,l),b=V(3.66,0,l),h=2.44
 s.beam(a,up(a,h),.12,.12,white);s.beam(b,up(b,h),.12,.12,white);s.beam(up(a,h),up(b,h),.12,.12,white)
 for(const p of [a,b]){
 const back=add(p,V(0,0,1.8*sign))
 s.beam(p,back,.06,.06,white);s.beam(back,up(back,h),.05,.05,white)
 if(ctx.q)for(let j=0;j<=12;j++){
 const f=mix(p,back,j/12)
 s.beam(f,up(f,h),.016,.018,cord);s.beam(up(p,h*j/12),up(back,h*j/12),.016,.016,cord)
 }
 }
 if(ctx.q){
 for(let j=0;j<=40;j++){
 const x=mix(a,b,j/40),y=add(x,V(0,0,sign*1.8))
 s.beam(y,up(y,h),.014,.014,cord);s.beam(up(y,h),up(x,h),.014,.014,cord)
 }
 for(let j=0;j<=13;j++){
 const m=V(0,h*j/13,sign*1.8)
 s.beam(add(a,m),add(b,m),.014,.014,cord)
 }
 }
 for(const side of both){
 const pos=V((track?.87:1)*t*side,0,l)
 s.beam(pos,up(pos,1.5),.046,.046,'#ffef92')
 s.tri(up(pos,1.5),add(pos,V(.38*side,1.37,.07)),up(pos,1.23),'#f49b29')
 }
 }
}
function posts(s:Surface,z:number){
 for(const side of both){
 const base=V(0,0,side*(z+1)),bar=V(0,3.05,side*z),gold='#f7d331'
 s.rod(base,up(base,2.48),.105,gold,8);s.rod(up(base,2.48),bar,.105,gold,8)
 s.rod(base,up(base,1.75),.24,'#284462',8)
 const a=add(bar,V(-2.82)),b=add(bar,V(2.82))
 s.rod(a,b,.075,gold,8)
 for(const k of [a,b])s.rod(k,up(k,9.1),.058,gold,6)
 }
}
function arena(s:Surface,ctx:Context,z:number,t:number,y0=0,cz=0){
 const {kind}=ctx.p.sport,accent=ctx.p.equipment.brand
 const at=(x:number,y:number,zz:number)=>V(x,y0+y,cz+zz)
 if(kind==='Ice hockey'){
 const rad=Math.min(8.53,z*.7,t*.82),path:V[]=[]
 for(let j=0;j<4;j++)for(let i=0;i<=14;i++){
 const a=(j+i/14)*Math.PI/2
 path.push(at((j===0||j===3?t-rad:rad-t)+Math.cos(a)*rad,0,(j<2?z-rad:rad-z)+Math.sin(a)*rad))
 }
 // The boards open where the teams come out.
 const outs=waysIn(ctx.l)
 path.forEach((a,i)=>{
 const b=path[(i+1)%path.length]
 const run=(a:V,b:V)=>{s.beam(up(a,.54),up(b,.54),.09,1.08,white);s.beam(up(a,1.1),up(b,1.1),.093,.055,'#ae2e2b')}
 for(const [f,t] of leaving(a,b,outs,1.15))if(t-f>1e-4)run(mix(a,b,f),mix(a,b,t))
 for(const out of outs){
 if(a.x*out.nx+a.z*out.nz<=0)continue
 // Two leaves stand open toward the seats, and a step of dark matting leads up to the ice.
 const from=asideOf(a,out),to=asideOf(b,out),o=V(out.nx*1.1,0,out.nz*1.1)
 for(const v of [-1.15,1.15])if((from-v)*(to-v)<0){const l=mix(a,b,(v-from)/(to-from));run(l,add(l,o));s.beam(l,up(l,2.4),.06,.06,'#648096')}
 const lo=Math.max(-1.15,Math.min(from,to)),hi=Math.min(1.15,Math.max(from,to))
 if(hi-lo>.01){const l=mix(a,b,(lo-from)/(to-from)),r=mix(a,b,(hi-from)/(to-from));s.quad(up(l,.012),up(r,.012),up(add(r,o),.012),up(add(l,o),.012),'#2b2f33')}
 }
 s.beam(a,up(a,2.4),.047,.045,'#648096')
 })
 for(const side of both){
 const a=at(-.91,0,side*(z-Math.min(3.35,z*.25))),b=at(.91,0,side*(z-Math.min(3.35,z*.25)))
 for(const pt of [a,b])s.beam(pt,up(pt,1.22),.065,.065,'#c14a37')
 s.beam(up(a,1.22),up(b,1.22),.075,.075,'#c14a37')
 }
 }else if(kind.startsWith('Basketball')){
 for(const side of both){
 const o=at(0,0,side*(z+1.08)),rim=at(0,3.05,side*(z-1.575))
 s.box(up(o,.64),1.38,1.28,1.99,accent)
 const back=at(0,3.36,side*(z-1.21))
 s.beam(up(o,1.1),back,.24,.32,'#777f82');s.box(back,1.8,1.02,.07,white)
 for(let i=0;i<16;i++){
 const arc=(j:number)=>add(rim,V(Math.cos(j*Math.PI/8)*.229,0,Math.sin(j*Math.PI/8)*.229))
 s.beam(arc(i),arc(i+1),.031,.035,'#e34720');s.beam(arc(i),up(mix(rim,arc(i+1),.64),-.32),.012,.012,white)
 }
 }
 }else if(kind==='Tennis'){
 s.beam(at(-t-.9,1,0),at(t+.9,1,0),.045,.068,white)
 for(const side of both)s.beam(at(side*(t+.9),0,0),at(side*(t+.9),1.07,0),.091,.091,'#303234')
 for(let i=0;i<122;i++)s.beam(at(-t-.8+i*(2*t+1.6)/122,0,0),at(-t-.8+i*(2*t+1.6)/122,1,0),.012,.012,'#252a2e')
 for(let j=0;j<10;j++)s.beam(at(-t-.9,j/10,0),at(t+.9,j/10,0),.012,.012,'#252a2e')
 }else if(kind==='Boxing'){
 const ring=[at(t,0,z),at(-t,0,z),at(-t,0,-z),at(t,0,-z)]
 ring.forEach((a,i)=>{s.box(up(a,.68),.185,1.36,.185,i%2?'#9f3333':accent)
 for(let j=0;j<4;j++)s.beam(up(a,.33+j*.26),up(ring[(i+1)%4],.33+j*.26),.047,.047,j%2?white:'#c53329')})
 }
}
export function field(ctx:Context){
 const {p,l}=ctx,f=p.sport,ev=l.event,parts=new Parts({target:'pitch',layer:'pitch'})
 const ground=new Surface(),lines=new Surface(),kit=new Surface()
 const track=f.kind==='Athletics',ice=f.kind==='Ice hockey',concert=f.kind==='Concert'
 const turf=['Soccer','American football','Athletics'].includes(f.kind)
 const inner=ev.turfCover?'#555b61':turf?shade(f.color,.43):'#464d51'
 const edge=flat(1.2,-.062)
 for(const seg of segments){
 const s=new Sweep(l.plan,seg),n=l.plan.ellipse||seg.length===2?32:1
 for(let i=0;i<n;i++)ground.tri(V(0,-.062,0),s.at((i+1)/n,edge),s.at(i/n,edge),inner)
 }
 if(ev.turfCover&&ctx.q){
  // Subtle interlocking turf-protection panel seams across the converted stadium floor
  const step=6,seam='#474d53'
  for(let gx=-Math.floor((l.plan.b-2)/step)*step;gx<=l.plan.b-2;gx+=step){
   const mz=Math.max(0,maxZAtX(l.plan,gx)-1.5)
   if(mz>2)ground.beam(V(gx,-.052,-mz),V(gx,-.052,mz),.05,.02,seam)
  }
  for(let gz=-Math.floor((l.plan.a-2)/step)*step;gz<=l.plan.a-2;gz+=step){
   const mx=Math.max(0,maxXAtZ(l.plan,gz)-1.5)
   if(mx>2)ground.beam(V(-mx,-.052,gz),V(mx,-.052,gz),.05,.02,seam)
  }
 }
 if(!concert){
  const pad=ice?0:Math.min(ev.platformH>0?3.6:10,f.runoff*1.4)
  const w=track?84*ev.trackScale:Math.min(l.plan.b*2-1.2,ev.surfaceWidth+(ev.courtside?3.4:pad))
  const length=track?184*ev.trackScale:Math.min(l.plan.a*2-1.2,ev.surfaceLength+(ev.courtside?4.8:pad))
  const z=length*.5,x=w*.5,a=ev.surfaceLength*.5,b=ev.surfaceWidth*.5,y0=ev.platformH,cz=ev.centerZ
  lines.quad(V(x,y0+.004,cz+z),V(x,y0+.004,cz-z),V(-x,y0+.004,cz-z),V(-x,y0+.004,cz+z),white)
  if(f.kind==='Soccer'||track)soccer(kit,ctx,a,b)
  else if(f.kind==='American football')posts(kit,a)
  else arena(kit,ctx,a,b,y0,cz)
  if(p.equipment.benches&&!ev.courtside&&!track&&!ice&&f.kind!=='Boxing'){
   const benchOffset=ev.platformH>0?Math.min(ev.apronW/2-b-.45,1.65):Math.min(f.runoff*.62,Math.max(.8,l.plan.b-b-1.2))
   if(b+benchOffset<l.plan.b-.6){
    for(const side of both){
     const m=V(-(b+benchOffset),y0,cz+a*.25*side),n=Math.min(8,a*.38)
     kit.box(up(m,.44),.46,.12,n,p.equipment.brand)
     kit.box(add(m,V(-.21,.69)),.12,.59,n,p.equipment.brand)
     for(const k of both)kit.box(add(m,V(0,.22,n*k*.41)),.51,.44,.09,'#abb3b4')
     if(turf){
      kit.box(up(m,2.14),1.6,.13,n+.53,'#88979c')
      kit.box(add(m,V(-.78,1.06)),.085,2.1,n+.53,'#647479')
      for(let k=-1;k<=1;k++)kit.box(add(m,V(.4,1.06,n*k*.5)),.058,2.1,.056,white)
     }
    }
   }
  }
  parts.emit(ground,ev.turfCover?'Turf protection deck':'Perimeter runoff','fabric',{cast:false})
  parts.emit(lines,f.kind,'field',{map:fieldTexture(ctx,length,w),cast:false})
  if(kit.size)parts.emit(kit,'Playing equipment','metal')
  if(p.equipment.signs&&turf){
   const signs=new Surface()
   // Spectators behind a board see a plain panel, sampled from one flat corner of the artwork.
   const plain=(a:ReturnType<typeof V>,b:ReturnType<typeof V>,h:number)=>signs.quad(a,b,up(b,h),up(a,h),'#8d9296',.004,.03,.005,.04)
   const baseX=track?42*ev.trackScale:b,baseZ=track?91*ev.trackScale:a
   const offX=Math.min(track?4.4:Math.min(f.runoff-.5,5.35),Math.max(.4,l.plan.b-baseX-.8))
   const offZ=Math.min(track?4.4:Math.min(f.runoff-.5,5.35),Math.max(.4,l.plan.a-baseZ-.8))
   // The boards leave the teams a way through from where they come out.
   const outs=waysIn(l)
   const board=(a:V,b:V,show:(a:V,b:V,f:number,t:number)=>void)=>{for(const [f,t] of leaving(a,b,outs,playersWay.width/2+.7))if((t-f)*far(diff(a,b))>.4)show(mix(a,b,f),mix(a,b,t),f,t)}
   // What is left of a board that was cut shows its whole picture if it is nearly whole, and otherwise only its colour.
   const face=(a:V,b:V,h:number,part:number)=>part>.6?signs.quad(a,b,up(b,h),up(a,h),white):signs.quad(a,b,up(b,h),up(a,h),white,.004,.03,.005,.04)
   for(const side of both){
    const xx=baseX+offX,zz=baseZ+offZ
    const n=Math.max(2,Math.round(a/5))
    for(let i=0;i<n;i++){
     const u=side*a*(i*2/n-1),v=side*a*((i+1)*2/n-1)
     if(side<0&&Math.abs((u+v)/2)<a*.48)continue
     const X=xx*side
     board(V(X,-.04,u),V(X,-.04,v),(a,b,f,t)=>{face(a,b,.94,t-f);plain(add(a,V(side*.12)),add(b,V(side*.12)),.94)})
    }
    for(let j=0;j<4;j++){
     const y=-side*b*(j/2-1),v=-side*b*((j+1)/2-1),Z=zz*side
     board(V(y,-.04,Z),V(v,-.04,Z),(a,b,f,t)=>{face(a,b,.91,t-f);plain(add(a,V(0,0,side*.12)),add(b,V(0,0,side*.12)),.91)})
    }
   }
   parts.emit(signs,'Touchline advertising','graphic',{layer:'equipment',cast:false,map:signTexture(ctx,'advert')})
  }
 }else{
  parts.emit(ground,'Turf protection deck','fabric',{cast:false})
 }
 return parts.list
}
