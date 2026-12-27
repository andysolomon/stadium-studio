/**
 * The walls that close the ends of a stand. Where a stand stops with nothing beside it, or stands taller than what is
 * beside it, its cut end would show the frame, the back of the seats and the concourses in section, and let anyone walk
 * in under them. The wall fills that end from the ground, or from the top of the neighbour, to the underside of the seats.
 */
import {arc,lerp,sample,shifted,type Edge} from '../engine/plan'
import {gaps} from '../engine/walk-section'
import {suiteSection} from '../engine/suite-section'
import type {Deck,Layout,Zone} from '../engine/layout'
import {Sweep,shade,up} from './surface'
import type {Context} from './types'
import {occupiedTop} from './facade'
import {lookOf} from './naming'
import {passages} from './tunnels'

type Point={d:number;y:number}
const depth=(e:Edge,end:0|1)=>end?e.d1:e.d0,height=(e:Edge,end:0|1)=>end?e.y1:e.y0
/** The underside of one tier at one end of a stand, from its front to the back of its landing. */
function tierLine(d:Deck,end:0|1):Point[]{
 const t=d.config,line=[{d:depth(d.front,end),y:height(d.front,end)-t.thickness},...d.rows.map(r=>({d:depth(r.back,end),y:height(r.back,end)-t.thickness}))]
 const last=line.at(-1)!
 if(t.rear>.05)line.push({d:last.d+t.rear,y:last.y})
 return line
}
/** The underside of a stand at one of its ends, from the pitch to the back of its top tier. A tier over another starts
 * where the one below stops, because the seats between them are open to the pitch. */
export function underside(l:Layout,z:Zone,end:0|1):Point[]{
 const line:Point[]=[]
 for(const d of z.decks){
  const own=tierLine(d,end),from=line.at(-1)?.d??-Infinity
  if(own.at(-1)!.d<=from)continue
  const first=own.findIndex(p=>p.d>from)
  if(first>0){
   const a=own[first-1],b=own[first]
   line.push({d:from,y:lerp(a.y,b.y,(from-a.d)/Math.max(1e-6,b.d-a.d))})
  }else if(line.length)line.push({d:own[0].d,y:line.at(-1)!.y})
  line.push(...own.slice(first))
 }
 // Behind the last row the concourses reach on to the outer wall. A pavilion out on the paving is open at its sides.
 const back=line.at(-1),outer=Math.max(-Infinity,...z.decks.flatMap(d=>{const w=l.walks[d.key];return w?.hosts&&w.accessible?[depth(w.outer,end)]:[]}))
 if(back&&outer>back.d+.05){const y=Math.min(back.y,occupiedTop(l,z));line.push({d:back.d,y},{d:outer,y})}
 return line
}
/** The height of that line at a depth, or nothing in front of the stand or behind it. */
function over(line:Point[],d:number){
 if(!line.length||d<line[0].d-1e-6||d>line.at(-1)!.d+1e-6)return
 // Of two heights at one depth, the later is the tier above.
 const i=Math.max(1,line.findLastIndex(p=>p.d<=d)+1),a=line[i-1],b=line[Math.min(i,line.length-1)]
 return lerp(a.y,b.y,(d-a.d)/Math.max(1e-6,b.d-a.d))
}
/**
 * The wall behind the last row of a tier with another over it, or of a small stand that is open at the back. Suites close that gap where there are any, and so does
 * a concourse that opens onto the row. Elsewhere there was only a rail, with the frame and a long drop behind it.
 */
export function rearWalls(ctx:Context,z:Zone){
 const {p,l}=ctx,s=new Sweep(l.plan,z.part),tone=shade(p.structure.concrete,.82)
 for(const [i,d] of z.decks.entries()){
  // A small stand with paving behind it stands open at the back, down to the ground.
  if(z.decks.length===1&&!d.cut&&!l.walks[d.key]?.accessible&&(l.walks[d.key]?.floor??0)<.05){
   const foot=shifted(d.back,0,-d.config.thickness+.04)
   s.band({...foot,y0:-.2,y1:-.2},foot,tone)
   continue
  }
  if(i===z.decks.length-1||d.cut||l.walks[d.key]?.open)continue
  const suited=p.suites.location===d.level&&suiteSection(p,z)?z.suiteFit??{from:0,to:1}:undefined
  const back=shifted(d.back,d.config.rear),top=([0,1] as const).map(end=>over(tierLine(z.decks[i+1],end),depth(back,end)))
  if(top[0]===undefined||top[1]===undefined)continue
  const lid={...back,y0:top[0]+.08,y1:top[1]+.08},foot=shifted(back,0,-d.config.thickness)
  if(Math.max(lid.y0-back.y0,lid.y1-back.y1)<.3)continue
  // A tunnel that runs out through this line to seats further forward keeps its way through. The wall goes on over its roof.
  const w=l.walks[d.key],ways=w?passages(l.plan,d,w,lookOf(p,l)).filter(x=>!x.closed).map(x=>{
   const far=Math.max(0,x.row.back.d0+.04+x.passage.length-back.d0),half=(x.passage.half(far)+.17)/Math.max(1,arc(l.plan,z.part,back).length),mid=(x.a+x.b+x.from+x.to)/4,top=w.floor+x.passage.height(far)+.1
   return{from:Math.max(0,Math.min(x.a,x.from,mid-half)),to:Math.min(1,Math.max(x.b,x.to,mid+half)),top}
  }).filter(x=>x.top>Math.min(foot.y0,foot.y1)):[]
  const next=z.decks[i+1],v=l.walks[next.key],upper=v?passages(l.plan,next,v,lookOf(p,l)).filter(x=>back.d0>x.start.front.d0-.05&&back.d0<x.row.back.d0+.04+x.passage.length).map(x=>({from:Math.min(x.a,x.from),to:Math.max(x.b,x.to),y:Math.min(x.base,v.floor)-.1})):[]
  for(const [a,b] of suited?[[0,suited.from],[suited.to,1]]:[[0,1]]){
   if(b-a<1e-4)continue
   for(const [u,v] of gaps(ways.map(x=>[x.from,x.to] as [number,number]),1,0)){
    // Under a tunnel of the tier above, its floor is lower than the seats beside it, and the wall stops there.
    const m=Math.max(a,u),n=Math.min(b,v),under=upper.filter(x=>x.to>m&&x.from<n)
    if(n-m<1e-4)continue
    for(const [g,h] of gaps(under.map(x=>[x.from,x.to] as [number,number]),1,0)){const i=Math.max(m,g),j=Math.min(n,h);if(j-i>1e-4)s.band(foot,lid,tone,i,j)}
    for(const x of under){const i=Math.max(m,x.from),j=Math.min(n,x.to),top={...lid,y0:Math.min(lid.y0,x.y),y1:Math.min(lid.y1,x.y)};if(j-i>1e-4&&top.y0>foot.y0)s.band(foot,top,tone,i,j)}
   }
   for(const x of ways){const m=Math.max(a,x.from),n=Math.min(b,x.to);if(n-m>1e-4&&Math.max(lid.y0,lid.y1)-x.top>.05)s.band({...foot,y0:Math.min(lid.y0,x.top),y1:Math.min(lid.y1,x.top)},lid,tone,m,n)}
  }
 }
 return s
}
/** What stands beside a stand at one end, if it has seats there. */
function beside(l:Layout,z:Zone,end:0|1){
 const i=l.zones.indexOf(z),n=l.zones[(i+(end?1:-1)+l.zones.length)%l.zones.length]
 return n?.enabled&&!n.extra&&n.decks.length?n:undefined
}
export function endWalls(ctx:Context,z:Zone){
 const {p,l}=ctx,s=new Sweep(l.plan,z.part),tone=shade(p.structure.concrete,.9)
 for(const end of [0,1] as const){
  const mine=underside(l,z,end),next=beside(l,z,end),theirs=next?underside(l,next,end?0:1):[]
  if(mine.length<2)continue
  const cuts=[...new Set([...mine,...theirs].map(q=>+q.d.toFixed(4)))].filter(d=>d>=mine[0].d-1e-3&&d<=mine.at(-1)!.d+1e-3).sort((a,b)=>a-b)
  for(let i=1;i<cuts.length;i++){
   const a=cuts[i-1],b=cuts[i]
   if(b-a<.02)continue
   // Read just inside the panel, where a line that steps up has one height.
   const e=Math.min(.004,(b-a)/4),foot=(d:number)=>next?over(theirs,d)??-.4:-.4
   const ya=over(mine,a+e),yb=over(mine,b-e)
   if(ya===undefined||yb===undefined)continue
   const la=foot(a+e),lb=foot(b-e)
   if(Math.max(ya-la,yb-lb)<.3)continue
   const at=(d:number,y:number)=>({...sample(l.plan,z.part,end,{d0:d,d1:d,y0:y,y1:y},false),y})
   // Let into the seats a little, so that no line of light shows between them.
   const A=at(a,Math.min(la,ya)),B=at(b,Math.min(lb,yb)),C=up(at(b,yb),.05),D=up(at(a,ya),.05)
   if(end)s.quad(A,B,C,D,tone);else s.quad(B,A,D,C,tone)
  }
 }
 return s
}
