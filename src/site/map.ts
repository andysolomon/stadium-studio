import {arrivals,automobile} from './streets'
import {clamp,randomAt} from '../model/project'
import {Surface,V,add,mix,shade,up,type Tone} from '../geometry/surface'
import {type Context,Parts} from '../geometry/types'
import type {MapData,SiteConfig} from './data'

export type SiteStats={buildings:number;omitted:number;estimated:number;roads:number}
export const blankStats=():SiteStats=>({buildings:0,omitted:0,estimated:0,roads:0})
export function reserve({l,p}:Context,extra=0){
 const {plan,zones}=l
 const out=(i:number)=>{
 const z=zones[i],depth=z.decks.length?z.back.d0+p.facade.offset:2
 return depth+14+extra
 }
 const x0=-plan.b-out(0),x1=plan.b+out(4),z0=-plan.a-out(2),z1=plan.a+out(6)
 return{x0,x1,z0,z1,w:x1-x0,h:z1-z0,x:(x0+x1)/2,z:(z0+z1)/2}
}
type Rect=ReturnType<typeof reserve>
export function outside(a:V,b:V,rect:Rect,pad:number){
 const d={x:b.x-a.x,z:b.z-a.z}
 let lo=0,hi=1
 for(const [r,s] of [[-d.x,a.x-rect.x0+pad],[d.x,rect.x1-a.x+pad],[-d.z,a.z-rect.z0+pad],[d.z,rect.z1-a.z+pad]]){
 if(Math.abs(r)<1e-8){if(s<0)return [[a,b]];continue}
 const v=s/r
 if(r<0)lo=Math.max(lo,v)
 else hi=Math.min(hi,v)
 if(lo>=hi)return[[a,b]]
 }
 const result:V[][]=[]
 if(lo>.0001)result.push([a,mix(a,b,lo)])
 if(hi<.9999)result.push([mix(a,b,hi),b])
 return result
}
function strip(s:Surface,a:V,b:V,w:number,tone:Tone){
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
 if(len<.12)return
 const f=w*.5/len,u=V(-dz*f,0,dx*f),v=V(-u.x,0,-u.z)
 s.quad(add(a,u),add(b,u),add(b,v),add(a,v),tone)
}
export function transform(site:SiteConfig){
 const sn=Math.sin(site.rotation*Math.PI/180),cs=Math.cos(site.rotation*Math.PI/180)
 return (coords:number[])=>{
 const a:number[]=[]
 for(let i=0;i<coords.length;i+=2){
 const east=coords[i]-site.east,south=coords[i+1]-site.south
 a.push(south*cs-east*sn,-east*cs-south*sn)
 }
 return a
 }
}
export function mappedSite(ctx:Context,site:SiteConfig,data:MapData,stats:SiteStats){
 const {l,q}=ctx
 const parts=new Parts({layer:'site',target:'site'}),rect=reserve(ctx)
 const land=new Surface(),water=new Surface(),asphalt=new Surface(),volumes=new Surface(),far=new Surface(),windowBands=new Surface(),windows=new Surface(),transit=new Surface()
 const extent=q===0?Math.max(425,l.radius*3.67):q===1?1000:1450
 const xf=transform(site)
 land.box(V(0,-.815,0),5000,.34,5000,'#c5bfb0')
 for(const rings of data.green)land.polygon(rings.map(xf),-.608,'#8d9c70')
 for(const rings of data.water)water.polygon(rings.map(xf),-.575,'#648a97')
 // The smooth pad covers the regraded land and any water underneath the concept lot.
 land.box(V(rect.x,-.472,rect.z),rect.w,.21,rect.h,'#c9c2b4')
 for(const [w,points] of data.roads){
 const coords=xf(points)
 let drawn=false
 for(let j=2;j<coords.length;j+=2){
 const a=V(coords[j-2],-.505,coords[j-1]),b=V(coords[j],-.505,coords[j+1])
 const d=Math.min(Math.hypot(a.x,a.z),Math.hypot(b.x,b.z))
 if(d>extent*1.4)continue
 for(const [u,v] of outside(a,b,rect,w/2+.3)){
 drawn=true
 strip(asphalt,u,v,w,w<6?'#98948b':'#83807b')
 if(d<500&&q){
 strip(asphalt,up(u,-.028),up(v,-.028),w+2.6,'#d2cdbf')
 if(w>7.1)strip(asphalt,up(u,.028),up(v,.028),.14,'#d1c89c')
 if(q&&site.details&&d<l.radius+295&&w>=5){
 const dx=v.x-u.x,dz=v.z-u.z,dist=Math.hypot(dx,dz)
 if(dist>17){
 const yaw=Math.atan2(dx,dz)
 for(let t=8;t<dist-6;t+=25){
 const chance=randomAt(site.seed+stats.roads+j,Math.floor(t))
 if(chance>.54)continue
 const point=mix(u,v,t/dist)
 const offset=w*(chance<.27?.244:-.244)
 automobile(transit,point.x+dz*offset/dist,point.z-dx*offset/dist,chance*1.67,-.483,yaw)
 }
 }
 }
 }
 }
 }
 if(drawn)stats.roads++
 }
 const stone=['#d8d5c9','#cfcdc4','#babec0','#c6b8a8','#d2c7bb','#c9bcae','#c7c9c6','#ddd7ca']
 for(const [i,[sourceHeight,poly]] of data.buildings.entries()){
 const pts=xf(poly)
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
 for(let j=0;j<pts.length;j+=2){
 x0=Math.min(x0,pts[j]);x1=Math.max(x1,pts[j]);z0=Math.min(z0,pts[j+1]);z1=Math.max(z1,pts[j+1])
 }
 if(x1>=rect.x0&&x0<=rect.x1&&z1>=rect.z0&&z0<=rect.z1){stats.omitted++;continue}
 const x=(x0+x1)/2,z=(z0+z1)/2,d=Math.hypot(x,z)
 const h=sourceHeight||clamp(Math.round(1.3+randomAt(site.seed,i)*3+(x1-x0)*(z1-z0)*.0022)*3.25,4,53)
 if(d>extent+(h>68?300:0)||randomAt(site.seed+12,i)>site.density)continue
 const near=d<l.radius+225
 const s=near?volumes:far
 const paint=stone[Math.floor(randomAt(22,i)*stone.length)]
 s.polygon([pts],h,shade(paint,1.1),-.68,shade(paint,.86))
 stats.buildings++;if(!sourceHeight)stats.estimated++
 if(!q||!near)continue
 const levels=Math.floor(h/3.65)
 let winding=0
 for(let j=0;j<pts.length;j+=2)winding+=pts[j]*pts[(j+3)%pts.length]-pts[j+1]*pts[(j+2)%pts.length]
 const stride=q===2?1:2
 for(let j=0;j<pts.length;j+=2){
 const a=V(pts[j],0,pts[j+1]),b=V(pts[(j+2)%pts.length],0,pts[(j+3)%pts.length])
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
 if(len<5.1)continue
 const sign=winding>=0?1:-1
 const normal=V(dz/len*.108*sign,0,-dx/len*.108*sign)
 const u=add(mix(a,b,.073),normal),v=add(mix(a,b,.927),normal)
 for(let k=0;k<levels&&k<70;k+=stride){
 const y=1.5+k*3.65
 const bays=Math.max(1,Math.min(q===2?16:7,Math.round(len/(q===2?3.8:8.7))))
 for(let n=0;n<bays;n++){
 const a0=mix(u,v,(n+.025)/bays),a1=mix(u,v,(n+.975)/bays)
 const bright=randomAt(site.seed+i*73+j,k*131+n)
 const panes=bright>.68?windows:windowBands
 const rise=h>36?1.78:1.36
 const color=h>42?'#778e96':'#848887'
 panes.quad(up(a0,y),up(a0,y+rise),up(a1,y+rise),up(a1,y),shade(color,bright*.31+.78))
 }
 }
 }
 }
 parts.emit(land,'Site ground and open space','context',{cast:false})
 parts.emit(asphalt,'Streets','asphalt',{cast:false})
 parts.emit(water,'Water','water',{cast:false})
 parts.emit(volumes,'Existing buildings','context')
 parts.emit(far,'District skyline','context',{cast:false,receive:false})
 parts.emit(windowBands,'Illustrative window bands','context',{cast:false})
 parts.emit(windows,'Illuminated rooms','window',{cast:false})
 parts.emit(transit,'Vehicles','metal',{cast:false})
 if(q&&site.details)arrivals(ctx,site,parts,true)
 return parts.list
}
