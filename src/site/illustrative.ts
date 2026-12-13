import {garden,automobile,arrivals} from './streets'
import {randomAt} from '../model/project'
import {add,shade,Surface,up,V,type Tone} from '../geometry/surface'
import {Parts,type Context} from '../geometry/types'
import type {SiteConfig} from './data'
import {reserve,type SiteStats} from './map'

function housing(s:Surface,windows:Surface,v:V,w:number,h:number,d:number,color:Tone,detail:number,accent=false){
 s.box(up(v,h/2),w,h,d,color)
 if(!detail)return
 s.box(up(v,h+.14),w+.26,.33,d+.26,shade(color,1.17))
 if(h>7)s.box(add(v,V(w*.1,h+.7,d*.2)),w*.42,1.4,d*.2,'#9d9b91')
 const floors=Math.max(1,Math.floor(h/3.56))
 for(let j=0;j<floors;j+=detail>1?1:2){
 const y=(j+.55)*h/floors,h0=Math.min(h/floors*.48,2.45)
 const colors=accent?'#4c686d':'#798689'
 for(const sign of [-1,1]){
 windows.box(add(v,V(0,y,sign*d/2)),w*.85,h0,.13,colors)
 windows.box(add(v,V(sign*w/2,y)),.13,h0,d*.79,colors)
 }
 }
 if(detail>1){
 for(let i=-w*.39;i<w*.41;i+=4.55)for(const sign of [-1,1])s.box(add(v,V(i,h*.5,sign*(d/2+.09))),.25,h,.32,shade(color,1.17))
 s.box(add(v,V(0,3.25,d*.5+1.45)),Math.min(w*.7,12),.4,3.25,shade(color,.84))
 }
}
function parking(s:Surface,cars:Surface,ground:Surface,v:V,w:number,d:number,density:number,seed:number){
 ground.box(v,w,.1,d,'#858683')
 const nx=Math.floor(w/2.9),ny=Math.max(1,Math.floor(d/8.8))
 for(let j=0;j<ny;j++)for(let i=0;i<=nx;i++){
 const a=add(v,V((i-nx/2)*2.9,.064,(j-(ny-1)/2)*8.8))
 s.box(a,.098,.014,5.1,'#dddace')
 const t=randomAt(seed+i*3,j+1)
 if(i>0&&t<density*.86)automobile(cars,a.x-1.45,a.z,randomAt(seed+j,i),v.y+.11)
 }
}
function courts(s:Surface,v:V){
 for(const i of [-1,1]){
 const c=add(v,V(0,0,10*i))
 s.box(c,32,.086,18,'#758876')
 s.box(up(c,.059),28,.04,14,'#547886')
 for(const side of [-1,1]){
 s.box(add(c,V(0,.086,6.78*side)),27.6,.02,.102,'#edeadc')
 s.box(add(c,V(13.8*side,.086)),.102,.02,13.62,'#edeadc')
 s.box(add(c,V(14.25*side,1.74)),.1,3.44,.092,'#c8c4b5')
 s.box(add(c,V(13.8*side,3.2)),.13,.89,1.73,'#eee4d4')
 }
 s.box(up(c,.086),.1,.021,13.62,'#edeadc')
 }
}
export function generatedSite(ctx:Context,c:SiteConfig,stats:SiteStats){
 const {q}=ctx,{kind,density,seed,scale}=c
 if(kind==='Studio')return[]
 const b=reserve(ctx),angle=c.rotation*Math.PI/180,sn=Math.abs(Math.sin(angle)),cs=Math.abs(Math.cos(angle))
 const width=Math.max(Math.abs(b.x0),b.x1),depth=Math.max(Math.abs(b.z0),b.z1)
 const x=Math.ceil(width*cs+depth*sn),z=Math.ceil(depth*cs+width*sn)
 const parts=new Parts({target:'site',layer:'site'})
 const school=kind==='School grounds',campus=school||kind==='Campus'
 const downtown=kind==='Downtown'||kind==='Intersection',park=kind==='Parkland'||kind==='Meadow'
 const suburban=kind==='Neighborhood'||kind==='Suburban'
 const industrial=kind==='Industrial',quay=kind==='Waterfront',open=kind==='Plaza'
 const ground=new Surface(),trees=new Surface(),details=new Surface(),lines=new Surface(),water=new Surface()
 const buildings=new Surface(),windows=new Surface(),cars=new Surface(),beyond=new Surface()
 const grass=campus?'#849455':park?'#8c9c6a':'#98a478',road='#787a79',path='#d4cbb9'
 const base=-.594
 ground.box(V(0,-.791,0),3700,.37,3700,park||campus||suburban?grass:'#bab5a7')
 ground.box(V(0,-.533,0),x*2,.13,z*2,park||school?'#beb8a6':path)
 const tree=(u:number,v:number,r:number,high=true)=>garden(trees,V(u,base,v),(.83+.63*r)*scale,r,!!q&&high)
 const addBuilding=(u:number,v:number,w:number,d:number,h:number,color:Tone,far=false)=>{
 housing(far?beyond:buildings,windows,V(u,base,v),w,h*scale,d,color,far?0:q+1,campus||downtown)
 stats.buildings++;stats.estimated++
 }
 const colors=['#ccc4b4','#e0dacd','#b5afa5','#b4bcc1','#c0ae98','#c9cbc3']
 if(!park)for(const sign of [-1,1]){
 const rw=downtown?15:8.4
 const dx=x+rw/2+3,dz=z+rw/2+3
 const ext=quay||open?Math.max(x,z)*2.22:1600
 if(!quay||sign<0){
 ground.box(V(sign*dx,-.531),rw,.1,ext,road);stats.roads++
 lines.box(V(sign*dx,-.466),.13,.022,ext,'#ddd3a1')
 if(q)for(let j=-12;j<13;j++)lines.box(V(sign*(dx+rw*.25),-.452,9*j),.14,.021,5,'#dddacd')
 }
 ground.box(V(0,-.544,sign*dz),ext,.1,rw,road);stats.roads++
 lines.box(V(0,-.46,sign*dz),ext,.021,.14,'#ddd3a1')
 if(q){
 for(let i=0;i<9;i++){
 const a=(i-4)*rw*.1
 for(const t of [-1,1]){
 lines.box(V(t*(x-1),-.43,sign*dz+a),3.5,.018,rw*.046,'#f5f1d8')
 if(!quay||t<0)lines.box(V(t*dx+a,-.431,sign*(z-1)),rw*.046,.02,3.5,'#f5f1d8')
 }
 }
 for(let i=0;i<8;i++){
 const random=randomAt(seed+5,i+sign*15)
 if(random<density){
 automobile(cars,sign*dx-1.93,(i-4)*16+2,random,-.48)
 automobile(cars,(i-3)*22-7,sign*dz+2,randomAt(seed+42,i),-.48,Math.PI/2)
 }
 }
 }
 }
 if(quay){
 water.box(V(x+664,-.553,0),1300,.08,3000,'#5d8790')
 ground.box(V(x+5,-.49,0),18,.34,z*3.3,path)
 for(let i=-3;i<=3;i++){
 ground.box(V(x+28,.38,i*24),37,.88,4.27,'#988671')
 details.box(V(x+38,.5,i*24+4),8.2,2,3.6,'#e5e4db')
 }
 }
 if(school||campus){
 const ox=-x-62
 addBuilding(ox,0,27,Math.min(104,z*1.08),school?8.5:14.1,'#ae7861')
 for(const sign of [-1,1])addBuilding(ox-35,sign*Math.min(z*.45,40),48,18,school?9.4:20,'#b08c6c')
 addBuilding(ox-44,0,31,34,11.65,'#ccbea5')
 courts(details,V(x+48,-.495,-23))
 parking(lines,cars,ground,V(x+48,-.487,32),46,45,density,seed)
 if(!school){
 addBuilding(0,-z-51,86,30,16,'#987357')
 addBuilding(18,z+56,81,38,18,'#b7937a')
 }
 for(let j=-4;j<=4;j++){
 tree(ox+20,j*11,randomAt(seed,41+j))
 tree(x+22,j*11,randomAt(seed,12+j))
 }
 }
 if(!park&&!quay&&!campus&&!downtown){
 parking(lines,cars,ground,V(10,-.526,z+44),Math.max(54,x*1.22),45,density,seed)
 }
 if(park||open){
 if(kind!=='Meadow'){
 ground.box(V(0,-.564,0),x*5,.092,6.25,path)
 ground.box(V(0,-.557,0),5.14,.099,z*5,path)
 }
 for(let i=0;i<Math.round(190*density);i++){
 const th=randomAt(seed,i)*Math.PI*2,r=1.39+randomAt(seed+1,i)*3
 const u=Math.cos(th)*r*x,v=Math.sin(th)*r*z
 if((Math.abs(u)>x+3||Math.abs(v)>z+3)&&Math.min(Math.abs(u),Math.abs(v))>5)tree(u,v,randomAt(seed+4,i))
 }
 }else{
 const block=downtown?68:campus?76:suburban?44:92
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
 const u=Math.sign(i)*(x+block*(Math.abs(i)-.5)+20),v=Math.sign(j)*(z+block*(Math.abs(j)-.5)+20)
 if(i===0&&j===0||quay&&i>0||campus&&Math.max(Math.abs(i),Math.abs(j))<=1||!downtown&&i===0&&j===1)continue
 const r=randomAt(seed+17,i*100+j)
 if(r>density+.21)continue
 const size=block*(.47+randomAt(seed,i*311+j)*.33)
 const h=downtown?10+Math.pow(r,2)*(kind==='Intersection'?68:127):campus?12+r*17:industrial?7+r*8:suburban?4.3+r*6:8+r*17
 const shade=colors[Math.floor(randomAt(seed+20,i*220+j)*colors.length)]
 const far=Math.max(Math.abs(i),Math.abs(j))>2
 addBuilding(u,v,size,size*.81,h,shade,far)
 if(!far&&q){
 for(let k=-1;k<=1;k++)tree(u+block*.435,v+k*12,randomAt(seed+i*5,j*4+k))
 }
 }
 }
 // Forecourt furniture leaves the center of each elevation clear.
 for(const sign of [-1,1])for(const axis of [0,1]){
 const half=axis?x:z,at=(v:number,y:number)=>axis?V(v,y,sign*(z-4)):V(sign*(x-4),y,v)
 for(let j=-Math.floor(half/11);j<=half/11;j++){
 if(!j||Math.abs(j*11)>half-5)continue
 const d=at(j*11,-.46)
 if(j%3!==0)tree(d.x,d.z,randomAt(seed+axis,j))
 else{
 details.beam(d,up(d,5.6),.107,.107,'#535c5e');details.box(up(d,5.6),.75,.19,.73,'#f6e9ce')
 }
 }
 }
 if(q&&!park){
 const x1=-x+2,z1=z*.31
 details.box(V(x1,2.42,z1),2,.18,7.1,'#777f83')
 for(const v of [-3,3])details.box(V(x1,1,z1+v),.12,2.8,.14,'#677172')
 details.box(V(x1,.195,z1),.64,.28,4.7,'#b49a73')
 if(downtown){
 const axis=-z*.26,dx=x+12
 details.box(V(dx,5.2,axis),39,.64,4.4,'#b5aca0')
 for(const t of [-1,1]){
 details.box(V(dx+t*17,2.28,axis),2.2,5.72,3.2,'#818486')
 details.box(V(dx,6.1,axis+t*2.11),39,1.18,.15,'#798b90')
 }
 }
 }
 parts.emit(ground,'Site and roads','asphalt',{cast:false})
 parts.emit(water,'Waterfront','water',{cast:false})
 parts.emit(lines,'Markings and parking','asphalt',{cast:false})
 parts.emit(buildings,'Neighboring buildings','context')
 parts.emit(beyond,'Distant blocks','context',{cast:false})
 parts.emit(windows,'Glazing','context',{cast:false})
 parts.emit(trees,'Landscaping','plants')
 parts.emit(details,'Public space','stone')
 parts.emit(cars,'Vehicles','metal')
 for(const m of parts.list)m.geometry.rotateY(angle)
 if(q&&c.details)arrivals(ctx,c,parts,false)
 return parts.list
}
