import {bridgeEnd,spiralFloor,spiralPoint,spirals,type Spiral} from '../engine/spirals'
import {distinctStations} from '../engine/walk-section'
import {Parts,type Context} from './types'
import {Surface,blend,mix,shade,up,type V} from './surface'

/** A slab and two integral upstands follow the same stations, including
 * the flat arcs opposite the bridges. Nothing caps the light well. */
function tower(ctx:Context,r:Spiral){
 const {p,l,q}=ctx,{inner,outer,landings,half}=r
 const parts=new Parts({target:'structure',layer:'structure',part:r.part},true)
 const s=new Surface(),steel=new Surface()
 const concrete=p.structure.concrete,under=shade(concrete,.67)
 const parapet=l.plan.venue?.key==='hardrock'?p.facade.color:shade(concrete,1.05)
 const deck=blend(concrete,'#746f68',.19),edge=shade(parapet,.82),cap=shade(parapet,1.12)
 const rail='#666b6c',depth=.34
 function slab(a:V,b:V,c:V,d:V){
  s.quad(a,b,c,d,deck)
  s.quad(up(d,-depth),up(c,-depth),up(b,-depth),up(a,-depth),under)
 }
 function guard(a:V,b:V,aa:V,bb:V){
  s.quad(up(a,-depth),up(b,-depth),up(b,1.25),up(a,1.25),parapet)
  if(!q)return
  s.quad(aa,up(aa,1.25),up(bb,1.25),bb,edge)
  s.quad(up(a,1.25),up(b,1.25),up(bb,1.25),up(aa,1.25),cap)
  const x=up(mix(a,aa,1.55),.92),y=up(mix(b,bb,1.55),.92)
  steel.beam(x,y,.055,.055,rail)
  if(q===2)steel.beam(up(aa,.83),x,.042,.04,rail)
 }
 const rim=(t:number,radius:number)=>spiralPoint(r,t,radius,spiralFloor(r,t))
 const start=landings[0].turn-half,finish=landings.at(-1)!.turn+half
 const count=q===2?64:q?48:24
 const n=Math.ceil((finish-start)*count)
 const stations=distinctStations([
  ...Array.from({length:n+1},(_,i)=>start+(finish-start)*i/n),
  ...landings.flatMap(k=>[k.turn-half,k.turn,k.turn+half]),
 ])
 for(let i=1;i<stations.length;i++){
  const a=stations[i-1],b=stations[i],t=(a+b)/2
  const u=rim(a,inner),v=rim(b,inner),w=rim(b,outer),x=rim(a,outer)
  if(r.hand>0)slab(u,v,w,x)
  else slab(x,w,v,u)
  guard(u,v,rim(a,inner+.18),rim(b,inner+.18))
  if(!landings.some(k=>Math.abs(k.turn-t)<half))guard(x,w,rim(a,outer-.18),rim(b,outer-.18))
  else s.quad(up(x,-depth),up(w,-depth),w,x,under)
 }
 for(const t of [start,finish]){
  const a=rim(t,inner),b=rim(t,outer),into=t===start?.0025:-.0025
  guard(a,b,rim(t+into,inner),rim(t+into,outer))
 }
 // Bearings and columns stay behind the parapets. At the door, the
 // bridge abutments take the load instead of a pier in the opening.
 for(let j=0;j<12;j++){
  const t=(j+.5)/12
  if(landings.some(x=>Math.abs(t-x.turn-Math.round(t-x.turn))<half+.012))continue
  const last=t+Math.floor(finish-t)
  for(const radius of [inner-.22,outer+.22]){
   const head=up(rim(last,radius),-depth)
   s.beam({...head,y:-.13},head,.58,.58,edge)
  }
  for(let a=last;a>start;a--){
   s.beam(up(rim(a,inner-.5),-.47),up(rim(a,outer+.5),-.47),.45,.32,under)
   if(q===2)steel.beam(up(rim(a,inner+.22),.004),up(rim(a,outer-.22),.004),.022,.009,edge)
  }
 }
 for(const k of landings){
  const a=rim(k.turn-half,outer),b=rim(k.turn+half,outer)
  const street=k.key==='plaza'
  const left=bridgeEnd(l,r,k,-1),right=bridgeEnd(l,r,k,1)
  const dist=(p:V,q:V)=>Math.hypot(p.x-q.x,p.z-q.z)
  const flip=dist(left,a)+dist(right,b)>dist(left,b)+dist(right,a)
  // A bridge leaves a curved wall quite obliquely at some of the
  // Miami portals. Match the complete slab edge on both sides.
  const wall=(u:number)=>bridgeEnd(l,r,k,flip?1-2*u:2*u-1)
  const end=(u:number)=>street?spiralPoint(r,k.turn+(u*2-1)*half,outer+1.6,k.floor-.06):wall(u)
  const steps=distinctStations([
   ...stations.filter(t=>t>k.turn-half&&t<k.turn+half).map(t=>(t-k.turn+half)/(2*half)),
   ...k.walk.stations.filter(t=>t>k.bay.from&&t<k.bay.to).map(t=>{
    const f=(t-k.bay.from)/(k.bay.to-k.bay.from)
    return flip?1-f:f
   }),0,1,
  ])
  for(let j=1;j<steps.length;j++){
   const from=steps[j-1],to=steps[j]
   const v=(u:number)=>rim(k.turn+(u*2-1)*half,outer)
   slab(v(from),v(to),end(to),end(from))
   if(q&&!street)steel.beam(up(end(from),.005),up(end(to),.005),.085,.01,'#d9b23c')
  }
  for(const [p,u] of [[a,0],[b,1]] as const){
   const v=u===0?.03:.97
   if(!street||k.floor>landings[0].floor)guard(p,end(u),rim(k.turn+(v*2-1)*half,outer),end(v))
   s.beam(up(p,-.42),up(end(u),-.42),.3,.22,under)
  }
 }
 parts.emit(s,'Spiral ramp and bridges')
 parts.emit(steel,'Spiral handrails','metal',{cast:false})
 return parts.list
}
export const spiralRamps=(ctx:Context)=>spirals(ctx.l).flatMap(s=>tower(ctx,s))
