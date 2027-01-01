import {Vector3} from 'three'
import {entryPoint} from '../engine/access'
import {playersPoint} from '../geometry/walkout'
import {passageAxes} from '../geometry/tunnels'
import {getSeat,middleSeat,hasRoof,type Deck,type SeatAddress,type Layout,type Zone} from '../engine/layout'
import {suiteFront} from '../engine/suite-section'
import {flat,level,sample,shifted,arc,atDistance} from '../engine/plan'
import type {Walkway} from '../engine/circulation'
import {clamp,type Project,type CameraName,isCorner,isSide,type SavedCamera,newId} from '../model/project'
import {hungSigns} from '../geometry/concourse'
import {columnAt,frames} from '../geometry/structure'
import {walkFace} from '../engine/walk-section'
import {doorPositions,exteriorHeight,facadeSample} from '../geometry/facade'
import {radial} from '../geometry/surface'
import {roofLift,tierLift} from '../geometry/types'

export const interiorNear=.048
export type Pose={position:Vector3;target:Vector3;fov:number;orthographic:boolean;zoom:number}
type VectorLike={x:number;y:number;z:number}
export const vec=(v:VectorLike)=>new Vector3(v.x,v.y,v.z)
export const savePose=(p:Pose,name:string):SavedCamera=>({id:newId(),name,position:p.position.toArray(),target:p.target.toArray(),orthographic:p.orthographic,zoom:p.zoom,fov:p.fov})
export const fromSaved=(m:SavedCamera):Pose=>({...m,position:new Vector3(...m.position),target:new Vector3(...m.target)})
export function seatPose(p:Project,l:Layout,k:SeatAddress,eye?:number):Pose|undefined{
 const s=getSeat(p,l,k)
 if(!s)return
 const d=l.decks.find(d=>d.level===k.level&&d.part===k.part)!
 const position=vec(s.pos);position.y+=eye??d.config.eye
 const distance=Math.hypot(position.x,position.z)
 const local=new Vector3(Math.sin(s.yaw),0,Math.cos(s.yaw)).multiplyScalar(distance).add(position)
 const target=local.lerp(new Vector3(0,0,0),.81)
 target.y=clamp(position.y*.28,1,6)
 return{position,target,fov:68,zoom:1,orthographic:false}
}
/** Project roof and plinth samples onto camera right/up and solve the frustum fit. */
export function framed(l:Layout,p:Project,aspect:number,options:{lift?:number;site?:boolean;fov?:number;axis?:Vector3;orthographic?:boolean;fill?:number;labels?:boolean;table?:boolean}={}):Pose{
 const {lift=0,site=false,axis,fov=27,orthographic=false,fill=1}=options
 const roof=l.zones.some(z=>z.decks.length&&hasRoof(p,z.side))&&!p.hidden.includes('roof')
 const upLift=lift*(roof?roofLift(l):tierLift(l.tiers-1)+(options.table?0:.45))
 const top=l.height+upLift
 const target=new Vector3(0,top*.48,0)
 const dir=(axis?axis.clone():lift?new Vector3(1,.445,.052):site?new Vector3(1,1.17,.82):new Vector3(1,.973,.765)).normalize()
 const right=new Vector3().crossVectors(new Vector3(0,1,0),dir).normalize()
 const up=new Vector3().crossVectors(dir,right)
 const points:Vector3[]=[],apron=l.plan.venue?.apron??5.65
 for(const [index,z] of l.zones.entries()){
 const extent=(i:number)=>{const a=l.zones[(i+8)%8];return a.decks.length?a.back.d0+p.facade.offset+apron:3.1}
 const edge=isCorner(z.part)?{d0:extent(index-1),d1:extent(index+1),y0:0,y1:0}:flat(extent(index),0)
 for(let j=0;j<=12;j++){
 const a=sample(l.plan,z.part,j/12,edge)
 for(const y of [0,top])points.push(new Vector3(a.x,y,a.z))
 }
 }
 for(const x of [-l.plan.b,l.plan.b])for(const z of [-l.plan.a,l.plan.a])points.push(new Vector3(x,0,z))
 for(const [x,z] of l.plan.venue?.ground||[])points.push(new Vector3(x,0,z),new Vector3(x,top*.6,z))
 const tangent=Math.tan(fov*Math.PI/360)
 const margin=fill*(site?.56:1)
 const labels=lift&&options.labels
 const fx=tangent*aspect*(labels?.786:.965)*margin,fy=tangent*(lift?.806:.824)*margin
 let distance=0
 for(let i=0;i<5;i++){
 let y0=Infinity,y1=-Infinity,x0=Infinity,x1=-Infinity
 distance=0
 for(const a of points){
 const b=a.clone().sub(target)
 const z=orthographic?0:b.dot(dir)
 distance=Math.max(distance,z+Math.abs(b.dot(right))/fx,z+Math.abs(b.dot(up))/fy)
 }
 if(i===4)break
 for(const a of points){
 const b=a.clone().sub(target),z=orthographic?0:b.dot(dir)
 const x=b.dot(right)*distance/Math.max(1,distance-z),y=b.dot(up)*distance/Math.max(1,distance-z)
 y0=Math.min(y0,y);y1=Math.max(y1,y);x0=Math.min(x0,x);x1=Math.max(x1,x)
 }
 target.addScaledVector(right,(x0+x1)*.46).addScaledVector(up,(y0+y1)*.46)
 }
 if(labels)target.addScaledVector(right,distance*tangent*aspect*.113)
 return{position:target.clone().addScaledVector(dir,distance),target,fov,zoom:1,orthographic}
}
/**
 * A point on the middle of a concourse's walking route, between the rooms either side, `t` of the way along it and `y`
 * above its floor. Rooms are set out in metres from the inner edge, so the route is too. It runs under the seats where
 * a measured wall leaves no room behind them.
 */
export function route(l:Layout,part:Zone['part'],walk:Walkway,t:number,y=0,out?:number){
 // Where the concourse looks into the bowl, people walk a few paces behind the rail. `out` is a distance from the inner edge to use in place of that.
 return vec(radial(walkFace(l.plan,part,walk,'inner',t),0,out!==undefined?out-walk.apron:(walk.open?Math.min(5.2,walk.aisle/2):walk.aisle/2),y))
}
/** Aim along the built passage, from its continuation into the aisle to
 * the seating row, crossing the end of the cover on its true centre. */
export function tunnelView(l:Layout,d:Deck,aim:number,setback:number){
 const w=l.walks[d.key]
 if(w.open||!w.portals.length)return
 const centre=({lobby:[a,b]}:{lobby:[number,number]})=>(a+b)/2
 const x=passageAxes(l.plan,d,w).sort((a,b)=>Math.abs(centre(a)-aim)-Math.abs(centre(b)-aim))[0]
 if(!x)return
 const {L:length}=x,eye=vec(x.A),axis=vec(x.M).sub(eye).normalize()
 eye.y+=1.66
 const back=w.gallery?Math.min(setback,w.gallery.width/2,3):setback
 const approach=eye.clone().addScaledVector(axis,-back),mouth=eye.clone().addScaledVector(axis,length)
 const end=vec(x.landing).setY(eye.y),run=mouth.distanceTo(end)
 // Stop short of the seats in front. Keep the roof edge as a waypoint
 // and divide both legs at a similar spacing for an even walking pace.
 end.lerp(mouth,Math.min(.9/Math.max(run,.01),.5))
 const target=end.clone().addScaledVector(axis,14)
 target.y-=1.15
 const leg=(a:Vector3,b:Vector3)=>{
  const n=Math.max(1,Math.round(a.distanceTo(b)/3))
  return Array.from({length:n},(_,i)=>({position:a.clone().lerp(b,i/n),target}))
 }
 return {at:centre(x),length,shots:[...leg(approach,mouth),...leg(mouth,end),{position:end,target}]}
}

/** The middle gate of a stand, and how far back and to the side to stand to see it. */
export function gateView(p:Project,l:Layout,zone:Zone){
 const gates=doorPositions(zone,l),context={p,l,q:1 as const,image:()=>undefined}
 const height=exteriorHeight(context,zone),venue=l.plan.venue
 // In a sunken bowl the approach must stay on the raised plaza. Even the
 // start of the guided shot (1.2 setbacks) needs room to take a step.
 const raised=venue&&venue.grade>0
 const setback=Math.min(clamp(height*.64+7,14,32),raised?venue.apron*.8:Infinity)
 const side=Math.min(zone.length*.21,setback*(raised?.3:.67))
 const at=facadeSample(context,zone,gates[Math.floor(gates.length/2)]??.5,0)
 const look=vec(radial(at,1.5,0,clamp(height*.24,2.45,raised?setback*.4:13)))
 return{at,height,setback,side,look}
}
export function presetPose(name:CameraName,p:Project,l:Layout,aspect:number,site=false,lift=0):Pose{
 const {plan}=l,z=l.zones.find(z=>isSide(z.part)&&z.decks.length)!,d=z.decks[0]
 const target=new Vector3(0,1.3,0)
 const withPose=(position:Vector3,focus=target,fov=62)=>({position,target:focus,fov,zoom:1,orthographic:false})
 if(name==='Aerial')return framed(l,p,aspect,{site,lift,fov:site?39:27})
 if(name==='Top')return framed(l,p,aspect,{axis:new Vector3(.0001,1,0),orthographic:true,site})
 if(name==='Elevation')return framed(l,p,aspect,{axis:new Vector3(1,.002,0),orthographic:true})
 if(name==='Section')return framed(l,p,aspect,{axis:new Vector3(.08,.12,1),orthographic:true})
 if(name==='Touchline')return withPose(new Vector3(plan.b+5,l.maxSeatY*.52+4,0),target,62)
 if(name==='End line')return withPose(new Vector3(0,l.maxSeatY*.45+4,plan.a+4),target,62)
 if(name==='Field')return withPose(new Vector3(plan.b*.5,1.7,plan.a*.76),new Vector3(-plan.b*.12,3,-plan.a*.24),75)
 if(name==='Entrance'){
 const entry=l.zones.find(v=>isSide(v.part)&&p.stands[v.side].facade&&doorPositions(v,l).length)??l.zones.find(v=>doorPositions(v,l).length)??z
 const {at,side,setback,look}=gateView(p,l,entry)
 return withPose(vec(radial(at,-side,setback,1.71)),look,68)
 }
 if(name==='Roof'){
 // High enough to read the canopy edge and the bowl below it in one view.
 const raise=lift*roofLift(l)
 const a=sample(plan,z.part,.06,level(shifted(z.back,3),l.roofY+Math.max(8,l.roofY*.36)+raise))
 return withPose(vec(a),new Vector3(a.x*.12,l.roofY*.42+raise,a.z*-.12))
 }
 if(name==='Entrance hall'||name==='Players’ tunnel'){
 const stop=name==='Entrance hall'?entryPoint(l,true):playersPoint(p,l)
 if(stop)return withPose(vec(stop.at).setY(stop.at.y+1.66),vec(stop.look).setY(stop.look.y+1.52),72)
 name='Concourse'
 }
 if(name==='Concourse'){
 // From the stand with the widest route, a few paces past one hung sign and looking along to the next.
 // Over an arena's back of house, the lowest concourse is behind the second tier.
 const lowest=(z:typeof l.zones[number])=>z.decks.map(d=>l.walks[d.key]).find(Boolean)!
 const wide=l.zones.filter(z=>isSide(z.part)&&z.decks.length&&lowest(z)?.hosts).sort((a,b)=>Number(lowest(a).suited)-Number(lowest(b).suited)||Math.round(lowest(b).aisle*10)-Math.round(lowest(a).aisle*10)||lowest(b).width-lowest(a).width)[0]??z
 const walk=lowest(wide),len=walk.length,from=(hungSigns(len).find(t=>t*len>12)??.2)+3/len
  if(walk.open&&!walk.suited){
   // Over an open concourse the view takes in the bowl: the eye goes ahead and down over the back rows, from a place where no column of the tiers above stands in the way.
   const view=(t:number)=>[route(l,wide.part,walk,t,1.66),route(l,wide.part,walk,Math.min(.96,t+Math.min(.3,26/len)),-5,-14)] as const
   const posts=p.structure.columns?wide.decks.slice(1).flatMap(d=>{const f=frames(l,p,d);return f.at.map(u=>vec(sample(plan,wide.part,u,f.a)).lerp(vec(sample(plan,wide.part,u,f.b)),columnAt(d)))}):[]
   const clear=(t:number)=>{
    const [eye,to]=view(t),dx=to.x-eye.x,dz=to.z-eye.z,far=Math.hypot(dx,dz)
    // How near the closest column in the first 16 m comes to the line of sight.
    return Math.min(99,...posts.map(c=>{const s=clamp(((c.x-eye.x)*dx+(c.z-eye.z)*dz)/far,0,16);return Math.hypot(c.x-eye.x-dx/far*s,c.z-eye.z-dz/far*s)}))
   }
   const best=Array.from({length:12},(_,i)=>from+i*1.5/len).filter(t=>t<.9).sort((a,b)=>clear(b)-clear(a))[0]??from
   return withPose(...view(best),68)
  }
  return withPose(route(l,wide.part,walk,from,1.66),route(l,wide.part,walk,Math.min(.96,from+Math.min(.3,22/len)),1.5),68)
 }
 if(name==='Suite'){
 const club=l.zones.find(z=>z.suites>0)
 if(club){
 const floor=club.decks[p.suites.location]
 const edge=suiteFront(floor),path=arc(plan,club.part,edge)
 const bay=Math.min(path.length/club.suites,p.suites.width)
 const fitted=club.suiteFit&&l.interiors?.rooms[club.part]?.find(r=>r.kind==='suite')
 const t=fitted?(fitted.from+fitted.to)/2:atDistance(path,path.length/2+(Math.floor(club.suites/2)-club.suites/2+.26)*bay)
 const pos=sample(plan,club.part,t,shifted(edge,Math.min((club.suiteFit?.depth??p.suites.depth)*.62,2.4),1.71))
 const focus=new Vector3(-pos.x*.38,Math.max(2,l.maxSeatY*.34),-pos.z*.38)
 return withPose(vec(pos),focus,75)
 }
 }
 if(name==='Broadcast'){
 // What the main camera sees: from its platform on the halfway line, down to the centre spot.
 const plot=l.interiors,lens=plot?.camera
 if(plot?.main&&lens){
 const out=plot.gantry?.8:-Math.max(2,p.suites.balcony)*.55-.9
 return withPose(vec(sample(plan,plot.main,lens.at,shifted(lens.edge,out,1.75))),new Vector3(0,0,0),48)
 }
 }
 const deck=name==='Lower deck'?d:z.decks.at(-1)!
 const k=middleSeat(deck,Math.floor(deck.rows.length*.67))
 return k&&seatPose(p,l,k)||withPose(vec(sample(plan,z.part,.56,flat(2,1.62))))
}
