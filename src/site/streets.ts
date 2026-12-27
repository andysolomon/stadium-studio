import {randomAt,isCorner} from '../model/project'
import {Surface,shade,radial,V,up,add,mix} from '../geometry/surface'
import type {Context,Parts} from '../geometry/types'
import {doorPositions,facadeSample} from '../geometry/facade'
import type {SiteConfig} from './data'
export function garden(s:Surface,v:V,k:number,style:number,detail:boolean){
 const trunk=k*2.2,span=k*(1.36+style*.96)
 const h=span*2.03,base=up(v,trunk)
 const color=style<.26?'#718258':style<.55?'#73895c':style<.77?'#5a764f':'#91a06b'
 if(detail)s.rod(v,base,.18*k,'#795d48',5,.09*k)
 else s.beam(v,base,.24,.24,'#836d55')
 if(!detail){
 s.rod(up(base,-.63),up(base,h),span,color,5,.62*span)
 return
 }
 const mid=up(base,h*.38)
 s.rod(up(base,-.46),mid,span*.62,color,7,span)
 s.rod(mid,up(base,h),span,shade(color,1.12),7,span*.54)
}
export function automobile(s:Surface,x:number,z:number,r:number,h:number,yaw=0){
 const palette=['#e0e1df','#9c9e9f','#435569','#4c5055','#eeeeeb','#863d34']
 const color=palette[Math.floor(r*palette.length)]
 const v=V(x,h,z)
 s.box(up(v,.57),1.86,.76,4.52,color,yaw)
 s.box(up(v,1.04),1.66,.69,2.56,'#454e53',yaw)
 s.box(up(v,1.42),1.72,.12,2.48,color,yaw)
}
/** Small, deterministic scale figures occupy the approach to each gate. */
function pedestrian(batch:Surface,base:V,seed:number){
 const r=(i:number)=>randomAt(seed,i)
 const scale=.87+r(0)*.24,walk=r(1)>.35,angle=r(2)*Math.PI*2
 const sn=Math.sin(angle),cs=Math.cos(angle)
 const at=(x:number,y:number,z=0)=>add(base,V((x*cs+z*sn)*scale,y*scale,(z*cs-x*sn)*scale))
 const coats=['#263955','#f6ede0','#4d6465','#263956','#d48e4a','#873c35','#4a635e','#253148','#e2d4b9']
 const skin=['#644238','#b57654','#db9c78','#8e5641','#c68966']
 const face=skin[Math.floor(r(3)*skin.length)],jacket=coats[Math.floor(r(4)*coats.length)]
 const trouser=r(5)>.45?'#333e48':'#63554e',hair=r(6)>.48?'#312a26':'#70584c'
 const stride=walk?.16:.018
 for(const d of [-1,1]){
 const ankle=at(d*.105,.08,d*stride)
 const knee=at(d*.095,.48,d*stride*.53+.04)
 const wrist=at(d*.24,.88,-d*stride)
 batch.beam(ankle,at(d*.105,.045,d*stride+.15),.112,.11,'#2b2e31')
 batch.beam(ankle,knee,.12,.14,trouser)
 batch.beam(knee,at(d*.092,.87),.15,.162,trouser)
 batch.beam(at(d*.17,1.37),at(d*.224,1.1,-.044),.099,.112,jacket)
 batch.beam(at(d*.224,1.1,-.044),wrist,.082,.087,jacket)
 batch.beam(wrist,at(d*.24,.81,-d*stride),.072,.085,face)
 }
 batch.rod(at(0,.815),at(0,1.375),.196,jacket,6,.218)
 batch.rod(at(0,1.34),at(0,1.48),.077,face,5)
 batch.rod(at(0,1.461),at(0,1.651),.091,face,7,.12)
 batch.rod(at(0,1.624),at(0,1.705),.123,hair,7,.072)
}
function palm(batch:Surface,base:V,r:number){
 const root=add(base,V(.31,6.1+r*3,-.21))
 batch.rod(base,root,.24,'#956f4e',8,.129)
 for(let i=0;i<13;i++){
 const a=i*2.399+r,sz=1.9+(i%7)*.215,sw=sz*.112
 const end=add(root,V(Math.cos(a)*sz,i%2?.15:-.91,Math.sin(a)*sz))
 const mid=up(mix(root,end,.47),1.37+i%3*.19)
 const v1=add(mid,V(-Math.sin(a)*sw,-.25,Math.cos(a)*sw))
 const v2=add(mid,V(Math.sin(a)*sw,-.25,-Math.cos(a)*sw))
 const color=i%2?'#698354':'#587742'
 batch.tri(root,v1,mid,color);batch.tri(root,mid,v2,color)
 batch.tri(mid,v1,end,color);batch.tri(mid,end,v2,color)
 }
}
export function arrivals(ctx:Context,site:SiteConfig,parts:Parts,mapped:boolean,feet?:V[]){
 const {l,q}=ctx,fixtures=new Surface(),lamps=new Surface(),trees=new Surface()
 const people=new Surface()
 const low=site.kind==='School grounds'||site.kind==='Parkland'||site.kind==='Meadow'
 // Studio visits use the editor's plain ground, or the surveyed street plinth.
 const floor=site.kind==='Studio'?(l.plan.survey?-.06:-.67):mapped?-.36:-.464
 let k=0
 for(const z of l.zones){
 if(!z.decks.length||isCorner(z.part)||z.length<16)continue
 const gates=doorPositions(z,l)
 const space=z.length/gates.length
 for(const t of gates){
 const at=facadeSample(ctx,z,t,0),r=randomAt(site.seed,++k)
 const n=Math.round((low?3:5+r*10)*Math.sqrt(site.density))
 for(let j=0;j<n;j++){
 const along=(randomAt(k*97,j)-.5)*Math.min(space*.7,14)
 const d=5.9+randomAt(k*83,j)*5.9
 const base=radial(at,along,d,floor)
 feet?.push(base)
 pedestrian(people,base,site.seed+k*581+j)
 }
 if(!mapped||space<16)continue
 for(const sign of [-1,1]){
 const x=sign*Math.min(space*.345,11.58)
 const a=radial(at,x,9.4,floor)
 const bench=radial(at,x*.71,7.9,floor)
 if(t+.01>=1||space<20)continue
 fixtures.box(up(a,.135),3.85,.31,3.46,'#bdb4a6')
 fixtures.box(up(a,.29),3.28,.07,2.92,'#837658')
 const base=up(a,.33)
 if(site.kind==='Miami'||site.kind==='Los Angeles')palm(trees,base,(r+sign+1)*.32)
 else garden(trees,base,1.14+r*.53,randomAt(site.seed,k*5+sign),true)
 const b={...at,...bench}
 fixtures.bay(b,2.67,.137,.58,'#976c4d',0,0,.45)
 for(const edge of [-1,1])fixtures.bay(b,.13,.448,.48,'#655d52',edge*1.09,0,.2)
 if(sign===1){
 const light=radial(at,x+2.11,7.02,floor)
 fixtures.rod(light,up(light,4.68),.087,'#4c5558',7,.058)
 fixtures.box(up(light,4.66),.79,.13,.62,'#4c565b')
 lamps.box(up(light,4.579),.72,.05,.55,'#fff2ca')
 }
 }
 }
 }
 parts.emit(fixtures,'Benches and paths','stone')
 parts.emit(people,'Scale figures','fabric',{cast:q>0})
 parts.emit(trees,'Street trees','plants')
 parts.emit(lamps,'Path lights','lamp',{cast:false})
}
