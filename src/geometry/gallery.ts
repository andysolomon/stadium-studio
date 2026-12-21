import type {Walkway} from '../engine/circulation'
import {arc,atDistance,distanceAt,subdivisions,type Plan} from '../engine/plan'
import {distinctStations,frontage,seatingFace,walkFace,walkSlab,walkStation} from '../engine/walk-section'
import type {Look} from '../interiors/look'
import type {Segment} from '../model/project'
import type {Pens} from './interiors'
import {floorSkin,skinSize,wallSkin} from './skins'
import {add,blend,cross,diff,length,mix,mul,shade,up,V} from './surface'
import {flareOf} from './tunnels'

/** The same floor and ceiling control the hall and any openings needed
 * in a surveyed tower. At a distance only the broad floor faces show. */
export function gallerySpans(plan:Plan,part:Segment,w:Walkway,distant=false){
 const g=w.gallery
 const spans:{a:V;b:V;c:V;d:V;h:number;H:number}[]=[]
 if(!g)return spans
 const n=subdivisions(plan,part),H=w.soffit.inner
 const seat=(t:number)=>seatingFace(plan,part,w,t),rear=(t:number)=>walkFace(plan,part,w,'inner',t,g.depth)
 const front=(t:number)=>walkFace(plan,part,w,'inner',t)
 const facets=Array.from({length:n+1},(_,i)=>i/n)
 const strip=(from:number,to:number,stations:number[],near:typeof seat,far:typeof seat,h:number)=>{
  const cuts=distinctStations([from,...stations.filter(t=>t>from&&t<to),to])
  for(let i=1;i<cuts.length;i++){
   const a=cuts[i-1],b=cuts[i]
   spans.push({a:near(a),b:near(b),c:far(b),d:far(a),h,H})
  }
 }
 // Both sides of a joint need the same chords, including the survey
 // breaks where the floor meets the main aisle through an entry.
 const joins=w.stations.filter(t=>g.entries.some(([a,b])=>t>a&&t<b))
 const stations=distant?facets:g.depth>0?[...facets,...g.entries.flat(),...joins]:w.stations
 for(const [a,b] of g.runs)strip(a,b,stations,seat,rear,g.head)
 if(g.depth>0)for(const [a,b] of g.entries)strip(a,b,distant?facets:w.stations,rear,front,H)
 return spans
}

/** A continuous floor behind the concessions, with a wide opening through
 * the room band at each block. The seating side follows the rake and the
 * other side follows the room backs, even on a non-concentric survey. */
export function gallery(pen:Pens,w:Walkway,k:Look){
 const g=w.gallery
 if(!g)return
 const {s,skins,glow,lights}=pen,{plan,part}=s
 const edge=arc(plan,part,g.edge),seat=(t:number)=>seatingFace(plan,part,w,t)
 const rear=(t:number)=>walkFace(plan,part,w,'inner',t,g.depth)
 const front=(t:number)=>walkFace(plan,part,w,'inner',t)
 const floor=skins?.floor(floorSkin[k.flooring])??s,skin=wallSkin[k.walls],wall=skins?.get(skin)??s
 const size=skinSize[skin],base=shade(k.floor,.6),concrete=blend(k.wall,'#eeeae2',.28)
 // Carry the broad faces on the plan facets and doorway cuts. Only
 // the lit surfaces need further subdivision across a deep floor.
 const grain=s.grain,lit=s.coarse?Infinity:Math.max(4.5,grain)
 s.grain=wall.grain=floor.grain=lit
 const panel=(a:V,b:V,h:number,H=h)=>{
  wall.quad(a,b,up(b,H),up(a,h),concrete,0,0,length(diff(b,a))/size,h/size)
  lights?.partition(a,b,Math.min(h,H))
 }
 for(const {a,b,c,d,h,H} of gallerySpans(plan,part,w,s.coarse)){
  const coarse=floor.coarse
  floor.coarse=false
  floor.quad(a,b,c,d,k.floor)
  floor.coarse=coarse
  s.grain=Infinity
  s.quad(up(d,-walkSlab),up(c,-walkSlab),up(b,-walkSlab),up(a,-walkSlab),base)
  s.grain=lit
  s.quad(up(d,H),up(c,H),up(b,h),up(a,h),k.soffit)
 }
 const pad=flareOf(k)
 const doors=g.doors.map(([a,b])=>[atDistance(edge,distanceAt(edge,a)-pad),atDistance(edge,distanceAt(edge,b)+pad)])
 const h=g.head,H=w.soffit.inner
 const n=subdivisions(plan,part),stations=Array.from({length:n+1},(_,i)=>i/n)
 for(const [from,to] of g.runs){
  const local=g.entries.filter(([a,b])=>a>=from&&b<=to)
  const close=(at:typeof seat,openings:number[][],height:number)=>{
   const cuts=distinctStations([from,to,...stations,...openings.flat()].filter(t=>t>=from&&t<=to))
   for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],t=(a+b)/2
    if(!openings.some(([x,y])=>x<t&&t<y))panel(at(a),at(b),height)
   }
  }
  close(seat,doors,h)
  if(g.depth>0)close(rear,local,H)
  for(const t of [from,to])panel(seat(t),rear(t),h,H)
  if(g.depth>0)for(const lobby of local)for(const t of lobby)panel(front(t),rear(t),H)
  if(!skins||s.coarse)continue
  s.ribbon(g.edge,0,.007,g.edge,.34,.007,k.inlay,from,to)
  s.ribbon(g.edge,.34,.007,g.edge,.41,.007,k.accent,from,to)
  // Short battens in parallel rows across the open floor. The return
  // through the rooms has its own light, directly over the route.
  const light=(a:V,b:V,y:number)=>{
   const at=up(mix(a,b,.5),y-.09),v=diff(b,a),arm=mul(v,.65/Math.max(1.5,length(v)))
   const r=cross(arm,V(0,.1,0)),p=diff(at,arm),q=add(at,arm)
   glow.quad(diff(p,r),diff(q,r),add(q,r),add(p,r),'#fff4df')
   lights?.add(up(at,-.3),Math.max(5.6,y+2.3),.78,'#fff6e9')
  }
  const span=frontage(w,from,to),rows=Math.max(1,Math.round(g.width/4.5)),n=Math.max(1,Math.round(span/4.5))
  for(let i=0;i<n;i++){
   const a=walkStation(w,from,span*i/n),b=walkStation(w,from,span*(i+1)/n)
   if(i%2&&k.ceiling==='Exposed'&&h>2.85&&g.width>5){
    s.beam(up(seat(a),h-.13),up(rear(a),H-.13),.32,.28,shade(k.soffit,.77))
   }
   for(let j=0;j<rows;j++){
    const f=(j+.5)/rows
    light(mix(seat(a),rear(a),f),mix(seat(b),rear(b),f),h+(H-h)*f)
   }
  }
  if(g.depth>1)for(const [a,b] of local)light(mix(front(a),rear(a),.5),mix(front(b),rear(b),.5),H)
 }
 s.grain=wall.grain=floor.grain=grain
}
