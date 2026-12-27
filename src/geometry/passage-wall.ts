import type {Passage} from './tunnels'
import {mix,type Surface,type Tone,type V} from './surface'

type Corner=V&{head:number}
type Crossing={u:number;foot:number;head:number}

/** One horizontal footprint per pair of consecutive lining sections. Cut a
 * little into the concrete surround so the lining itself closes the joint. */
export function passageFootprints(list:Passage[]){
 return list.flatMap(p=>{
  const sections=p.cuts.map(d=>{
   const edge=(side:number)=>({...p.at(d,side*(p.half(d)+.04),-.04),head:p.at(d,0,p.height(d)+.04).y})
   return [edge(-1),edge(1)]
  })
  return sections.slice(1).map(([c,d],i)=>[...sections[i],d,c])
 })
}

/** Intersect a vertical panel with the actual splayed passage strips. The
 * panel can end inside a passage or cross several passages at different levels. */
export function crossings(a:V,b:V,top:number,strips:Corner[][]){
 const dx=b.x-a.x,dz=b.z-a.z,squared=dx*dx+dz*dz
 if(squared<1e-12)return []
 const side=(v:V)=>dx*(v.z-a.z)-dz*(v.x-a.x)
 const gaps=[]
 for(const strip of strips){
  if(strip.every(p=>p.head<=a.y)||strip.every(p=>p.y>=top))continue
  const hits:Crossing[]=[]
  for(let i=0;i<strip.length;i++){
   const p=strip[i],q=strip[(i+1)%strip.length],h=side(p),k=side(q)
   if((h>0)===(k>0))continue
   const f=h/(h-k),v=mix(p,q,f)
   hits.push({u:((v.x-a.x)*dx+(v.z-a.z)*dz)/squared,foot:v.y,head:p.head+(q.head-p.head)*f})
  }
  if(hits.length<2)continue
  hits.sort((p,q)=>p.u-q.u)
  const left=hits[0],right=hits.at(-1)!,from=Math.max(0,left.u),to=Math.min(1,right.u)
  if(to-from<1e-9)continue
  const height=(u:number,key:'foot'|'head')=>left[key]+(right[key]-left[key])*(u-left.u)/(right.u-left.u)
  gaps.push({from,to,height})
 }
 return gaps
}

export function passageWall(s:Surface,a:V,b:V,top:number,tone:Tone,strips:Corner[][]){
 const gaps=crossings(a,b,top,strips)
 const points=[0,1,...gaps.flatMap(g=>[g.from,g.to])].sort((x,y)=>x-y)
 for(let i=1;i<points.length;i++){
  const lo=points[i-1],hi=points[i],m=(lo+hi)/2
  if(hi-lo<1e-9)continue
  const left=lo===0?a:mix(a,b,lo),right=hi===1?b:mix(a,b,hi)
  let y=a.y,z=b.y
  const fill=(u:number,v:number)=>{
   const h=Math.max(y,Math.min(u,top)),k=Math.max(z,Math.min(v,top))
   if(h>y||k>z)s.quad({...left,y},{...left,y:h},{...right,y:k},{...right,y:z},tone)
   y=h;z=k
  }
  for(const g of gaps.filter(g=>m>g.from&&m<g.to).sort((x,y)=>x.height(m,'foot')-y.height(m,'foot'))){
   fill(g.height(lo,'foot'),g.height(hi,'foot'))
   y=Math.max(y,g.height(lo,'head'));z=Math.max(z,g.height(hi,'head'))
  }
  fill(top,top)
 }
}
