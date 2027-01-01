/**
 * The walls that close the ends of a stand. Where a stand stops with nothing beside it, or stands taller than what is
 * beside it, its cut end would show the frame, the back of the seats and the concourses in section, and let anyone walk
 * in under them. The wall fills that end from the ground, or from the top of the neighbour, to the underside of the seats.
 */
import {arc,lerp,sample,shifted,type Edge} from '../engine/plan'
import {gaps,walkStation} from '../engine/walk-section'
import {suiteSection} from '../engine/suite-section'
import type {Deck,Layout,Zone} from '../engine/layout'
import {Sweep,shade,up,type Tone} from './surface'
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
  const next=z.decks[i+1],v=l.walks[next.key],crossing=(at:number,before=.05)=>v?passages(l.plan,next,v,lookOf(p,l)).filter(x=>at>x.start.front.d0-before&&at<x.row.back.d0+.04+x.passage.length).map(x=>({from:Math.min(x.a,x.from),to:Math.max(x.b,x.to),y:Math.min(x.base,v.floor)-.1})):[],upper=crossing(back.d0)
  // Over the roof of the suites there is a slot as deep as they are, and the frame and the concourse stood open in it.
  const section=suited&&!v?.open&&suiteSection(p,z)
  if(suited&&section){
   const mouths=v?passages(l.plan,next,v,lookOf(p,l)).filter(x=>!x.closed).map(x=>x.row.back.d0+x.passage.length-.1):[]
   const roof=shifted(section.back,-.12,section.height+.2),lids=([0,1] as const).map(end=>{
    const y=over(tierLine(next,end),depth(roof,end))
    // Where the concourse of the tier above comes this far forward, or the ways to it from the tunnels, the wall
    // stops under their floor.
    return y!==undefined&&v&&v.floor>roof.y0&&depth(roof,end)>Math.min(depth(v.inner,end)-.35,...mouths)?Math.min(y,v.floor-.18):y
   })
   if(lids[0]!==undefined&&lids[1]!==undefined&&Math.max(lids[0]-roof.y0,lids[1]-roof.y1)>.25){
    // So it does under each room that reaches out past it.
    const rooms=v?v.bays.filter(b=>b.band==='inner'&&b.at>suited.from&&b.at<suited.to&&lerp(v.inner.d0,v.inner.d1,b.at)-b.depth<lerp(roof.d0,roof.d1,b.at)+.05).map(b=>({from:walkStation(v,b.from,-.2),to:walkStation(v,b.to,.2),y:v.floor-.18})):[]
    const under=[...crossing(roof.d0,1.2),...rooms].filter(x=>x.to>suited.from&&x.from<suited.to),head={...roof,y0:Math.max(roof.y0,lids[0]+.08),y1:Math.max(roof.y1,lids[1]+.08)}
    for(const [g,h] of gaps(under.map(x=>[x.from,x.to] as [number,number]),1,0)){const i=Math.max(suited.from,g),j=Math.min(suited.to,h);if(j-i>1e-4)s.band(roof,head,tone,i,j)}
    for(const x of under){const i=Math.max(suited.from,x.from),j=Math.min(suited.to,x.to),top={...head,y0:Math.min(head.y0,x.y),y1:Math.min(head.y1,x.y)};if(j-i>1e-4&&top.y0>roof.y0)s.band(roof,top,tone,i,j)}
   }
  }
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
/** How far the finished face stands out from the cut end, so that nothing that ends there shows through it. */
const leaf=.26
/** One pour of concrete: how wide the shutters are, and how high a lift. */
const shutter=3.6,pour=2.7
/** The part of a flat shape, given as depths and heights, between two heights. */
function slice(shape:Point[],low:number,high:number){
 let out=shape
 for(const [y,side] of [[low,1],[high,-1]] as const){
  const from=out;out=[]
  for(const [i,a] of from.entries()){
   const b=from[(i+1)%from.length],u=(a.y-y)*side,v=(b.y-y)*side
   if(u>=0)out.push(a)
   if(u*v<0){const f=u/(u-v);out.push({d:lerp(a.d,b.d,f),y})}
  }
 }
 return out
}
/**
 * The finished face of a stand that ends in the open: board-marked concrete in shutters and lifts, with the holes of
 * the ties, a base course, and an upstand along the seats with a coping on it.
 */
function facing(ctx:Context,z:Zone,end:0|1,line:Point[],s:Sweep){
 const {p,l,q}=ctx,concrete=p.structure.concrete,tone=shade(concrete,.9)
 // Over the rows the wall runs on past their stepped ends. Behind the landing it stops under what is there.
 const rows=z.decks.filter(d=>!d.cut).map(d=>({from:depth(d.front,end),to:depth(d.back,end)+d.config.rear,line:tierLine(d,end),lift:d.config.thickness+Math.max(0,...d.rows.slice(1).map((r,i)=>height(r.front,end)-height(d.rows[i].front,end)))+.08}))
 const lift=(d:number,y:number)=>rows.find(r=>d>r.from&&d<r.to&&Math.abs((over(r.line,d)??Infinity)-y)<.05)?.lift??.05
 const place=(d:number,y:number,out:number)=>{
  const e={d0:d,d1:d,y0:y,y1:y},a=sample(l.plan,z.part,end,e,false),b=sample(l.plan,z.part,end?.995:.005,e,false),x=a.x-b.x,w=a.z-b.z,n=Math.hypot(x,w)||1
  return{x:a.x+x/n*out,y,z:a.z+w/n*out}
 }
 const first=line[0].d,last=line.at(-1)!.d,foot=-.4,columns=Math.max(1,Math.round((last-first)/shutter)),column=(d:number)=>Math.min(columns-1,Math.floor((d-first)/(last-first)*columns+1e-6))
 const cuts=[...new Set([...line.map(a=>+a.d.toFixed(4)),...q?Array.from({length:columns-1},(_,i)=>+(first+(last-first)*(i+1)/columns).toFixed(4)):[]])].filter(d=>d>=first-1e-3&&d<=last+1e-3).sort((a,b)=>a-b)
 const face=(shape:Point[],out:number,color:Tone)=>{
  const at=shape.map(a=>place(a.d,a.y,out));if(!end)at.reverse()
  if(at.length===4)s.quad(at[0],at[1],at[2],at[3],color)
  else for(let i=2;i<at.length;i++)s.tri(at[0],at[i-1],at[i],color)
 }
 let before:number|undefined
 const tops:{a:number;b:number;ya:number;yb:number}[]=[]
 for(let i=1;i<cuts.length;i++){
  const a=cuts[i-1],b=cuts[i]
  if(b-a<.02)continue
  const e=Math.min(.004,(b-a)/4),m=over(line,(a+b)/2),ua=over(line,a+e),ub=over(line,b-e)
  if(m===undefined||ua===undefined||ub===undefined||Math.max(ua,ub)<.1)continue
  const more=lift((a+b)/2,m),ya=ua+more,yb=ub+more,shape=[{d:a,y:foot},{d:b,y:foot},{d:b,y:yb},{d:a,y:ya}]
  tops.push({a,b,ya,yb})
  const c=column((a+b)/2),lifts=q?Math.ceil((Math.max(ya,yb)-foot)/pour):1
  for(let k=0;k<lifts;k++){
   const part=q?slice(shape,k?foot+k*pour:-Infinity,k===lifts-1?Infinity:foot+(k+1)*pour):shape
   // No two pours dry to quite the same grey.
   if(part.length>2)face(part,leaf,q?shade(tone,.965+.07*((c*7+k*5+(end?3:0))%8)/7):tone)
  }
  // The edge of the wall, closed back to the seats.
  const A=place(a,ya,0),B=place(b,yb,0),C=place(b,yb,leaf),D=place(a,ya,leaf)
  if(end)s.quad(B,A,D,C,shade(concrete,1.04));else s.quad(A,B,C,D,shade(concrete,1.04))
  if(before===undefined||Math.abs(before-ya)>.03){
   const low=Math.min(before??foot,ya),high=Math.max(before??foot,ya)
   s.beam(up(place(a,low,leaf/2),0),place(a,high,leaf/2),leaf,.05,tone)
  }
  before=yb
 }
 if(before===undefined)return
 s.beam(place(last,foot,leaf/2),place(last,before,leaf/2),leaf,.05,tone)
 if(!q)return
 const top=(d:number)=>{const t=tops.find(t=>d>=t.a-1e-4&&d<=t.b+1e-4);return t?Math.min(lerp(t.ya,t.yb,(d-t.a)/(t.b-t.a)),...tops.filter(o=>Math.abs(o.a-d)<1e-3||Math.abs(o.b-d)<1e-3).map(o=>Math.abs(o.a-d)<1e-3?o.ya:o.yb)):foot}
 const groove=shade(concrete,.7),proud=leaf+.004
 // The joints between the shutters, and between one lift and the next.
 for(let i=1;i<columns;i++){const d=first+(last-first)*i/columns,y=top(d);if(y>.6)s.beam(place(d,foot,proud),place(d,y,proud),.03,.012,groove)}
 const highest=Math.max(...tops.map(t=>Math.max(t.ya,t.yb)))
 for(let y=foot+pour;y<highest-.3;y+=pour){
  const from=tops.find(t=>Math.max(t.ya,t.yb)>y)
  let a:number|undefined
  for(const t of tops){
   const high=Math.min(t.ya,t.yb)>=y
   if(high&&a===undefined)a=t===from||t.ya>=y?t.a:t.b
   if(!high&&a!==undefined){if(t.a-a>.3)s.beam(place(a,y,proud),place(t.a,y,proud),.012,.03,groove);a=undefined}
  }
  if(a!==undefined&&last-a>.3)s.beam(place(a,y,proud),place(last,y,proud),.012,.03,groove)
 }
 // The holes left by the ties, two by two in each pour.
 if(q===2)for(let i=0;i<columns;i++)for(const u of [.22,.78])for(let y=foot;y<highest;y+=pour)for(const v of [.25,.75]){
  const d=first+(last-first)*(i+u)/columns,h=y+pour*v
  if(h>.9&&h<top(d)-.3)s.beam(place(d,h,leaf-.02),place(d,h,leaf+.003),.07,.07,shade(concrete,.55))
 }
 // A darker course where the wall meets the paving.
 const base=tops.filter(t=>Math.min(t.ya,t.yb)>.75)
 if(base.length)s.beam(place(base[0].a,.16,leaf+.03),place(last,.16,leaf+.03),.06,.62,shade(concrete,.72))
}
export function endWalls(ctx:Context,z:Zone){
 const {p,l}=ctx,s=new Sweep(l.plan,z.part),tone=shade(p.structure.concrete,.9)
 for(const end of [0,1] as const){
  const mine=underside(l,z,end),next=beside(l,z,end),theirs=next?underside(l,next,end?0:1):[]
  if(mine.length<2)continue
  if(!next)facing(ctx,z,end,mine,s)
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
