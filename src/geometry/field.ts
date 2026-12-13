import {flat} from '../engine/plan'
import {segments} from '../model/project'
import {Surface,Sweep,V,add,mix,up,shade} from './surface'
import {Parts,type Context} from './types'
import {fieldTexture,signTexture} from './textures'

const white='#fffef6',both=[-1,1]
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
function arena(s:Surface,ctx:Context,z:number,t:number){
 const {kind}=ctx.p.sport,accent=ctx.p.equipment.brand
 if(kind==='Ice hockey'){
 const rad=Math.min(8.53,z*.7,t*.82),path:V[]=[]
 for(let j=0;j<4;j++)for(let i=0;i<=14;i++){
 const a=(j+i/14)*Math.PI/2
 path.push(V((j===0||j===3?t-rad:rad-t)+Math.cos(a)*rad,0,(j<2?z-rad:rad-z)+Math.sin(a)*rad))
 }
 path.forEach((a,i)=>{
 const b=path[(i+1)%path.length]
 s.beam(up(a,.54),up(b,.54),.09,1.08,white);s.beam(up(a,1.1),up(b,1.1),.093,.055,'#ae2e2b');s.beam(a,up(a,2.4),.047,.045,'#648096')
 })
 for(const side of both){
 const a=V(-.91,0,side*(z-3.35)),b=V(.91,0,a.z)
 for(const pt of [a,b])s.beam(pt,up(pt,1.22),.065,.065,'#c14a37')
 s.beam(up(a,1.22),up(b,1.22),.075,.075,'#c14a37')
 }
 }else if(kind.startsWith('Basketball')){
 for(const side of both){
 const o=V(0,0,side*(z+1.08)),rim=V(0,3.05,side*(z-1.575))
 s.box(up(o,.64),1.38,1.28,1.99,accent)
 const back=V(0,3.36,side*(z-1.21))
 s.beam(up(o,1.1),back,.24,.32,'#777f82');s.box(back,1.8,1.02,.07,white)
 for(let i=0;i<16;i++){
 const arc=(j:number)=>add(rim,V(Math.cos(j*Math.PI/8)*.229,0,Math.sin(j*Math.PI/8)*.229))
 s.beam(arc(i),arc(i+1),.031,.035,'#e34720');s.beam(arc(i),up(mix(rim,arc(i+1),.64),-.32),.012,.012,white)
 }
 }
 }else if(kind==='Tennis'){
 s.beam(V(-t-.9,1),V(t+.9,1),.045,.068,white)
 for(const side of both)s.beam(V(side*(t+.9),0),V(side*(t+.9),1.07),.091,.091,'#303234')
 for(let i=0;i<122;i++)s.beam(V(-t-.8+i*(2*t+1.6)/122,0),V(-t-.8+i*(2*t+1.6)/122,1),.012,.012,'#252a2e')
 for(let j=0;j<10;j++)s.beam(V(-t-.9,j/10),V(t+.9,j/10),.012,.012,'#252a2e')
 }else if(kind==='Boxing'){
 const ring=[V(t,0,z),V(-t,0,z),V(-t,0,-z),V(t,0,-z)]
 ring.forEach((a,i)=>{s.box(up(a,.68),.185,1.36,.185,i%2?'#9f3333':accent)
 for(let j=0;j<4;j++)s.beam(up(a,.33+j*.26),up(ring[(i+1)%4],.33+j*.26),.047,.047,j%2?white:'#c53329')})
 }else if(kind==='Concert'){
 const h=Math.min(t*.73,12),width=t*1.62
 s.box(V(0,.81,-z*.65),width,1.62,z*.65,'#272a2c');s.box(V(0,h*.57,-z*.91),width*.72,h*.78,.29,accent)
 for(const k of both){
 s.box(V(width*.48*k,h*.5,-z*.88),.55,h,.6,'#505459');s.box(V(width*.44*k,h*.63,-z*.82),1.42,h*.59,.9,'#202123')
 }
 s.box(V(0,h,-z*.69),width,.52,z*.64,'#363a3f')
 }
}
export function field(ctx:Context){
 const {p,l}=ctx,f=p.sport,parts=new Parts({target:'pitch',layer:'pitch'})
 const ground=new Surface(),lines=new Surface(),kit=new Surface()
 const track=f.kind==='Athletics',ice=f.kind==='Ice hockey'
 const w=track?84:f.width+(ice?0:Math.min(10,f.runoff*1.4)),length=track?184:f.length+(ice?0:Math.min(10,f.runoff*1.4))
 const turf=['Soccer','American football','Athletics'].includes(f.kind)
 const inner=turf?shade(f.color,.43):'#464d51'
 const edge=flat(1.2,-.062)
 for(const seg of segments){
 const s=new Sweep(l.plan,seg),n=l.plan.ellipse||seg.length===2?32:1
 for(let i=0;i<n;i++)ground.tri(V(0,-.062,0),s.at((i+1)/n,edge),s.at(i/n,edge),inner)
 }
 const z=length*.5,x=w*.5,a=f.length*.5,b=f.width*.5
 lines.quad(V(x,0,z),V(x,0,-z),V(-x,0,-z),V(-x,0,z),white)
 if(f.kind==='Soccer'||track)soccer(kit,ctx,a,b)
 else if(f.kind==='American football')posts(kit,a)
 else arena(kit,ctx,a,b)
 if(p.equipment.benches&&!track&&!ice&&f.kind!=='Boxing'){
 for(const side of both){
 const m=V(-(b+f.runoff*.62),0,a*.25*side),n=Math.min(8,a*.38)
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
 parts.emit(ground,'Perimeter runoff','fabric',{cast:false})
 parts.emit(lines,f.kind,'field',{map:fieldTexture(ctx,length,w),cast:false})
 parts.emit(kit,'Playing equipment','metal')
 if(p.equipment.signs&&turf){
 const signs=new Surface()
 // Spectators behind a board see a plain panel, sampled from one flat corner of the artwork.
 const plain=(a:ReturnType<typeof V>,b:ReturnType<typeof V>,h:number)=>signs.quad(a,b,up(b,h),up(a,h),'#8d9296',.004,.03,.005,.04)
 const offset=track?4.4:Math.min(f.runoff-.5,5.35)
 for(const side of both){
 const xx=(track?42:b)+offset,zz=(track?91:a)+offset
 const n=Math.max(2,Math.round(a/5))
 for(let i=0;i<n;i++){
 const u=side*a*(i*2/n-1),v=side*a*((i+1)*2/n-1)
 if(side<0&&Math.abs((u+v)/2)<a*.48)continue
 const X=xx*side
 signs.quad(V(X,-.04,u),V(X,-.04,v),V(X,.9,v),V(X,.9,u),white)
 plain(V(X+side*.12,-.04,u),V(X+side*.12,-.04,v),.94)
 }
 for(let j=0;j<4;j++){
 const y=-side*b*(j/2-1),v=-side*b*((j+1)/2-1),Z=zz*side
 signs.quad(V(y,-.04,Z),V(v,-.04,Z),V(v,.87,Z),V(y,.87,Z),white)
 plain(V(y,-.04,Z+side*.12),V(v,-.04,Z+side*.12),.91)
 }
 }
 parts.emit(signs,'Touchline advertising','graphic',{layer:'equipment',cast:false,map:signTexture(ctx,'advert')})
 }
 return parts.list
}
