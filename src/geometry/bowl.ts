import {arc,atDistance,edgeLerp,lerp,level,rowLimit,shifted,wallTop,type Edge} from '../engine/plan'
import {intervals,playersWay,portalReturn,portalSoffit,topEdge,tunnelHeight,zoneFor,type Deck,type Row} from '../engine/layout'
import {suiteSection} from '../engine/suite-section'
import {cornerFlight,intermediate,landingRuns,takes,type CornerFlight} from '../engine/corner-flight'
import {drawFlight} from './corner-flight'
import {isCorner} from '../model/project'
import {Parts,tierLift,type Context} from './types'
import {blend,mix,radial,shade,Sweep,up,type Tone} from './surface'

function guard(s:Sweep,edge:Edge,color:Tone,step:number,from=0,to=1,height=.94){
 const count=Math.max(1,Math.ceil(arc(s.plan,s.part,edge).length*(to-from)/step))
 // A measured outline can run askew to the line its depths are set out on, and a swept bar is then squeezed flat. Its rails
 // are straight bars from post to post.
 if(s.plan.survey)for(let i=0;i<count;i++){
 const a=s.at(from+(to-from)*i/count,edge),b=s.at(from+(to-from)*(i+1)/count,edge)
 s.beam(up(a,height),up(b,height),.066,.06,color);s.beam(up(a,height*.53),up(b,height*.53),.042,.04,color)
 }else{
 s.trim(shifted(edge,0,height),.066,.06,color,from,to)
 s.trim(shifted(edge,0,height*.53),.042,.04,color,from,to)
 }
 for(let i=0;i<=count;i++){
 const a=s.at(from+(to-from)*i/count,edge)
 s.beam(a,up(a,height),.064,.064,color)
 }
}
/**
 * The openings in the seats that a tier's tunnels come out of: a floor between two walls, with a rail along the top of
 * each. What runs on from there under the rake is drawn with the tunnels, except where `alone` says nothing does.
 */
function portals(s:Sweep,trim:Sweep,d:Deck,concrete:Tone,steel:Tone,q:number,alone:boolean){
 const {config:t}=d,last=Math.min(t.rows-1,t.portalRow-1)
 const openings=[...d.rows[last].holes.filter(h=>h.kind==='portal').map(h=>({h,stop:last})),...d.players?d.rows[d.players.stop].holes.filter(h=>h.kind==='players').map(h=>({h,stop:d.players!.stop})):[]]
 for(const {h,stop} of openings){
 const row=d.rows[stop],teams=h.kind==='players'
 const from=atDistance(row.path,h.start),to=atDistance(row.path,h.end)
 let start=stop
 while(start>0&&d.rows[start-1].holes.some(a=>a.kind===h.kind&&a.section===h.section))start--
 // The teams come out on the level of the field, under the front row.
 const begin=d.rows[start],sunk=!teams&&d.sill!==undefined,floor=teams?level(begin.front,0):sunk?level(begin.front,d.sill!):begin.front,lip=begin.front.y0-floor.y0+(teams?0:.35)
 const soffit=teams?row.front.y0-t.thickness+.06:portalSoffit(d,row)
 const ceiling=shifted(level(row.back,Math.max(floor.y0+(teams?playersWay.height:tunnelHeight),soffit)),.04)
 const shut=alone&&!teams,exit=shut?shifted(level(d.back,floor.y0),Math.max(1,t.rear)):shifted(level(ceiling,floor.y0),.02)
 const wall=shade(concrete,.67)
 s.slab(shifted(floor,-.045),exit,.21,wall,from,to)
 const cheek=teams?floor:portalReturn(begin,row)
 // Out of a tunnel that comes out below the front row, steps at each side lead up to it.
 if(sunk){
 const rise=begin.front.y0-floor.y0,n=Math.max(1,Math.ceil(rise/.3)),run=Math.min(.3,(to-from)*arc(s.plan,s.part,begin.front).length*.14)
 for(const side of [0,1])for(let i=1;i<n;i++){
 const edge=side?to:from,in0=(side?-1:1)*(n-i)*run/Math.max(1,arc(s.plan,s.part,begin.front).length),lo=Math.min(edge,edge+in0),hi=Math.max(edge,edge+in0)
 const y=floor.y0+rise*i/n,face=level(begin.front,y),back=level(begin.back,y)
 s.band(face,back,shade(concrete,.8),lo,hi);s.band(level(face,floor.y0),face,concrete,lo,hi);s.band(back,level(back,floor.y0),concrete,lo,hi)
 const m=edge+in0,p=s.at(m,face),q=s.at(m,back),drop=(v:typeof p)=>({...v,y:floor.y0})
 if(side)s.quad(drop(q),drop(p),p,q,concrete);else s.quad(drop(p),drop(q),q,p,concrete)
 }
 }
 for(const [j,k] of [from,to].entries()){
 const a=s.at(k,cheek),b=s.at(k,exit),c=s.at(k,ceiling),m=s.at(k,level(ceiling,a.y))
 // In lengths of a few rows, so that the wall the game makes of each keeps to the rake.
 const pieces=q?Math.max(1,Math.ceil((row.index-begin.index)/3)):1
 for(let i=0;i<pieces;i++){const u=i/pieces,v=(i+1)/pieces;s.quad(mix(a,m,u),mix(a,m,v),mix(up(a,lip),c,v),mix(up(a,lip),c,u),concrete)}
 if(shut)s.quad(m,b,up(b,c.y-b.y),c,wall)
 if(q){
 const x=j?.075:-.075
 if(!teams){
 // A slim guard on the rake. The posts stand on the row edge,
 // leaving the ends of the seats visible through the rails.
 const z=radial(a,x),end=radial(c,x,0,row.back.y0-c.y)
 const n=Math.max(1,Math.ceil((row.index-begin.index)/2))
 for(const h of [.46,.92])trim.beam(up(z,lip+h),up(end,h),.05,.04,steel)
 for(let i=0;i<=n;i++){
  const p=mix(up(z,lip),end,i/n)
  trim.beam(up(p,-.36),up(p,.92),.04,.04,steel)
 }
 continue
 }
 trim.beam(radial(a,x,0,lip+.55),radial(c,x,0,1.16),.075,.075,steel)
 trim.beam(radial(a,x,0,lip-.35),radial(a,x,0,lip+.55),.065,.065,steel)
 trim.beam(radial(c,x,0,-.25),radial(c,x,0,1.16),.065,.065,steel)
 trim.beam(radial(a,x,0,lip+.03),radial(c,x,0,.7),.05,.05,steel)
 }
 }
 // Somebody in the row above the opening has the same drop before them as those beside it.
 if(q){
  // It stands on the edge of that row, or across the walkway there.
  const over=d.rows[stop+1]?.front??row.back,head=shifted(level(row.back,over.y0),.08)
  for(const h of [.94,.5])trim.trim(shifted(head,0,h),.06,.05,steel,from,to)
  for(const k of [from,to]){const a=s.at(k,head);trim.beam(up(a,-.4),up(a,.94),.05,.05,steel)}
 }
 if(shut)s.band(shifted(level(exit,ceiling.y0),0,.03),ceiling,shade(concrete,.42),from,to)
 s.band(ceiling,shifted(row.back,.04,.18),wall,from,to)
 }
}
/** How far the floor beside a row may drop before the end of the row needs a rail. */
const ledge=.9
/**
 * Every floor of the tier that ends in the air at one side of it, front to back: each row, then the landing behind the
 * last. A stand alongside closes the end only where it is as deep and about as high, which a lower or shorter one is not.
 */
export function openEnd(l:Context['l'],d:Deck,end:0|1){
 const at=l.zones.findIndex(z=>z.part===d.part),z=l.zones[(at+(end?1:-1)+l.zones.length)%l.zones.length]
 const near=z.enabled?z.decks:[],o=1-end
 const beside=(depth:number,y:number)=>near.some(n=>{
  const on=(from:number,to:number,h:number)=>from<=depth&&to>=depth&&h>y-ledge&&h<y+2.2
  if(n.cut&&depth>rowLimit(l.plan,n.part,o))return false
  const last=lerp(n.back.d0,n.back.d1,o)
  return n.rows.some(r=>on(lerp(r.front.d0,r.front.d1,o)-r.landing,lerp(r.back.d0,r.back.d1,o),lerp(r.front.y0,r.front.y1,o)))||on(last,last+n.config.rear,lerp(n.back.y0,n.back.y1,o))
 })
 const shut=(r:Row)=>r.holes.some(h=>(h.kind==='cut'||h.kind==='portal'||h.kind==='players')&&(end?atDistance(r.path,h.end)>=1-1e-6:atDistance(r.path,h.start)<=1e-6))
 const open=(from:number,to:number,y:number)=>[.1,.5,.9].some(f=>!beside(lerp(from,to,f),y))
 const floors:{from:Edge;to:Edge;length:number}[]=[]
 for(const r of d.rows){
  const from=shifted(r.front,-r.landing),a=lerp(from.d0,from.d1,end),b=lerp(r.back.d0,r.back.d1,end),y=lerp(r.front.y0,r.front.y1,end)
  if(!shut(r)&&y>ledge*.6&&open(a,b,y))floors.push({from,to:r.back,length:r.path.length})
 }
 const rear=d.config.rear,b=lerp(d.back.d0,d.back.d1,end),y=lerp(d.back.y0,d.back.y1,end)
 // Beside a stand cut down to a lower rim, a parapet closes the landing instead.
 if(!d.cut&&rear>.05&&!near[d.level]?.cut&&open(b,b+rear,y))floors.push({from:d.back,to:shifted(d.back,rear),length:d.rows.at(-1)!.path.length})
 return floors
}
/** A rail up the open end of a tier. It follows the rake, tall enough to hold somebody a row further up. */
function endRail(s:Sweep,l:Context['l'],d:Deck,end:0|1,color:Tone,q:number){
 const floors=openEnd(l,d,end),high=1.25,group=q===2?2:q?3:6
 const spot=(e:Edge,length:number)=>s.at(end?1-.07/length:.07/length,e)
 const rails=q?[high,high*.68,high*.36]:[high]
 const post=(p:ReturnType<typeof spot>)=>s.beam(p,up(p,high),.064,.064,color)
 const run=(a:ReturnType<typeof spot>,b:ReturnType<typeof spot>)=>{
  for(const [i,h] of rails.entries())s.beam(up(a,h),up(b,h),i?.042:.066,i?.04:.06,color)
 }
 for(let i=0;i<floors.length;){
  // Floors that follow on from each other share a length of rail, except the level one behind the last row.
  let j=i+1
  const flat=(k:number)=>floors[k].from===d.back
  while(j<floors.length&&j-i<group&&!flat(i)&&!flat(j)&&joined(floors[j-1].to,floors[j].from,end))j++
  const a=spot(floors[i].from,floors[i].length),next=floors[j],follows=!!next&&joined(floors[j-1].to,next.from,end)
  const b=follows?spot(next.from,next.length):spot(floors[j-1].to,floors[j-1].length)
  post(a)
  run(a,b)
  if(!follows)post(b)
  i=j
 }
}
const joined=(a:Edge,b:Edge,end:0|1)=>Math.abs(lerp(a.d0,a.d1,end)-lerp(b.d0,b.d1,end))<.02
function aisle(s:Sweep,trim:Sweep,d:Deck,r:Row,concrete:Tone,steel:Tone,q:number,flight?:CornerFlight){
 const t=d.config,n=t.sections,cell=r.path.length/n,width=Math.min(t.aisle,cell*.64)
 const next=d.rows[r.index+1]
 // Keep the existing step count. Split the local rise at each end of the row independently.
 const mid=next&&intermediate(r,next,q)?edgeLerp(r.front,next.front,.5):undefined
 const back=mid&&{...r.back,y0:mid.y0,y1:mid.y1}
 const pale=shade(concrete,.8)
 for(let i=0;i<=n;i++){
 if(takes(flight,r)&&i===flight!.end*n)continue
 const opens=(row:Row)=>{const at=row.path.length/n*i;return row.holes.some(h=>(h.kind==='cut'||h.kind==='portal'||h.kind==='players')&&h.start<at+width/2&&h.end>at-width/2)}
 // No step across an opening: a rim cut, a portal or the way the teams come out.
 if(opens(r))continue
 const a=atDistance(r.path,i*cell-width/2),b=atDistance(r.path,i*cell+width/2)
 s.band(shifted(r.front,0,.014),shifted(r.back,0,.014),pale,a,b)
 if(!next||!mid||!back)continue
 s.band(r.mid,mid,concrete,a,b)
 s.band(mid,back,pale,a,b)
 if(q===2)trim.band(shifted(mid,0,.005),shifted(mid,.055,.005),'#f1d493',a,b)
 if(!t.rail||i===0||i===n||r.index%5===4||width<1.15)continue
 const center=atDistance(r.path,i*cell)
 const p=s.at(center,r.front),end=s.at(center,next.front)
 // The handrail stops before a tunnel or a cut that opens further up the same aisle.
 let m=r.index
 while(m<Math.min(t.rows-1,r.index+(4-r.index%5))&&!opens(d.rows[m+1]))m++
 if(r.index%5===0&&m===r.index)continue
 if(r.index%5===0)trim.beam(p,up(p,.88),.045,.045,steel)
 if(r.index%5===0&&m>r.index){
 const e=s.at(center,d.rows[m].front)
 trim.beam(up(p,.88),up(e,.88),.05,.05,steel)
 trim.beam(e,up(e,.88),.045,.045,steel)
 }else if(r.index%5===3&&q===2)trim.beam(p,up(p,.88),.04,.04,steel)
 if(q===2&&r.index%5===0)trim.beam(up(p,.35),up(end,.35),.04,.04,steel)
 }
}
export function bowl(ctx:Context,d:Deck,flight=cornerFlight(ctx.l,d)){
 const {l,p,q}=ctx,t=d.config,part=d.part
 const layer=isCorner(part)?'corners':'stands'
 const parts=new Parts({part,layer,target:d.key,level:d.level,lift:tierLift(d.level)})
 const shell=new Sweep(l.plan,part),trim=new Sweep(l.plan,part)
 const concrete=p.structure.concrete,steel=blend(p.structure.steel,'#dbdedc',.32)
 const soffit=shade(concrete,.39),riser=shade(concrete,.225),top=shade(concrete,.31)
 let prior=shifted(d.front,0,-Math.min(t.fascia,d.front.y0+.01))
 let below=shifted(d.front,0,-t.thickness)
 for(const row of d.rows){
 // The rows the flight takes leave it the end of their width.
 const own=takes(flight,row),lo=own&&flight!.end===0?flight!.inner:0,hi=own&&flight!.end===1?flight!.inner:1
 const a=shifted(row.front,-row.landing)
 // Reuse the previous underside at both ends. The rises can differ and a landing may already be in the back edge.
 const under=shifted(row.back,0,-t.thickness)
 // Keep the back edge of the first spanning tread continuous with
 // the next slab. The step down to the previous slab only exists
 // where that row is solid, leaving the full opening between jambs.
 const prev=d.rows[row.index-1]
 if(row.index===t.portalRow&&prev?.holes.some(h=>h.kind==='portal')){
 const bridge=level(below,portalSoffit(d,prev))
 for(const [u,v] of intervals(prev))shell.band(bridge,below,soffit,u,v)
 below=bridge
 }
 // A walkway across the stand stops at each side of an opening that runs on through it.
 if(row.landing)for(const [u,v] of intervals(row,h=>h.kind==='portal'&&!!d.rows[row.index-1]?.holes.some(x=>x.kind==='portal'&&x.section===h.section)))shell.band(a,row.front,concrete,Math.max(lo,u),Math.min(hi,v))
 for(const [u,v] of intervals(row)){
 shell.band(prior,a,riser,Math.max(lo,u),Math.min(hi,v))
 shell.band(row.front,row.back,shade(top,1-.56*Math.pow(row.index/t.rows,3)),Math.max(lo,u),Math.min(hi,v))
 shell.band(under,below,soffit,u,v)
 for(const f of [u,v]){
 if(own&&f===flight!.end)continue
 const pts=[prior,a,row.back,under,below].map(e=>shell.at(f,e))
 if(f===u)pts.reverse()
 for(let j=1;j<4;j++)shell.tri(pts[0],pts[j],pts[j+1],concrete)
 }
 }
 for(const h of row.holes){
 if(h.kind==='accessible'){
 const u=atDistance(row.path,h.start),v=atDistance(row.path,h.end)
 shell.band(shifted(row.front,0,.015),shifted(row.back,0,.015),'#6494af',u,v)
 if(q){const m=shell.at((u+v)/2,row.mid);trim.bay(m,.41,.024,.08,'#ffffff',0,0,.02);trim.bay(m,.08,.024,.41,'#ffffff',0,0,.02)}
 }
 }
 aisle(shell,trim,d,row,concrete,steel,q,flight)
 prior=row.back
 below=under
 }
 if(flight)drawFlight(shell,trim,d,flight,q,concrete,shade(concrete,.8))
 if(d.cut){
 // A parapet follows the measured rim over the stepped row ends and closes the back of the stand.
 // Where a concourse runs on behind it, it stops at the ceiling there.
 const n=64,start=d.front.d0+t.depth,w=l.walks[d.key],over=w?.hosts&&w.accessible&&!w.open?w.floor+Math.max(w.soffit.inner,w.soffit.outer)-.05:-Infinity
 // At a joint the next stand can be taller. The parapet rises to meet it, or its top would be one more step for people up there.
 const at=l.zones.findIndex(z=>z.part===part),ends=[-1,1].map(o=>{const z=l.zones[(at+o+l.zones.length)%l.zones.length],e=z.enabled?z.decks[d.level]:undefined;return e?topEdge(l.plan,e,o<0?1:0).y:-Infinity})
 const reach=3/n,rim=(f:number)=>{const e=topEdge(l.plan,d,f);return{...e,y:Math.max(e.y,f<=reach?ends[0]:-Infinity,f>=1-reach?ends[1]:-Infinity)}}
 for(let i=0;i<n;i++){
 // It starts with the first seats, so the row ends that run out part way along a step are closed too.
 if(Math.max(rowLimit(l.plan,part,i/n),rowLimit(l.plan,part,(i+1)/n))<start)continue
 const [a,b]=[i/n,(i+1)/n].map(rim)
 // Rows stop a whole row short of the rim. A ledge at the height of the last one fills what is left, up to the parapet.
 const fits=(f:number)=>d.rows.findLastIndex(r=>lerp(r.back.d0,r.back.d1,f)<=rowLimit(l.plan,part,f)),last=d.rows[Math.min(fits(i/n),fits((i+1)/n))],lip=last?.back??d.front
 const [c0,c1]=[i/n,(i+1)/n].map(f=>shell.at(f,lip)),out=(e:typeof a,y:number)=>({...radial(e,0,.05),y})
 shell.quad(c0,c1,out(b,c1.y),out(a,c0.y),shade(top,.8))
 const foot=(s:typeof a,f:number)=>l.plan.venue?.drawn?Math.min(s.y-2.2,wallTop(l.plan,part,f)-.4):Math.max(d.front.y0-t.fascia,Math.min(s.y-2.2,wallTop(l.plan,part,f)-.4))
 const a0=radial(a,0,.5),b0=radial(b,0,.5)
 shell.quad(a0,b0,{...b0,y:Math.min(b.y,Math.max(over,foot(b,(i+1)/n)))},{...a0,y:Math.min(a.y,Math.max(over,foot(a,i/n)))},shade(concrete,.9))
 shell.beam(up(radial(a,0,.25),.5),up(radial(b,0,.25),.5),.6,1.8,concrete)
 }
 }else shell.band(d.back,shifted(d.back,0,-t.thickness),concrete)
 // The edge and rail of the front row stop at each side of the way the teams come out.
 const open=d.players||d.sill!==undefined?intervals(d.rows[0]):[[0,1] as [number,number]]
 // Steps from the floor come up in the aisles at the two ends of a corner.
 if(d.level===0&&p.concourse.undercroft&&p.sport.kind!=='Ice hockey'){const way=d.aisleWidth/2/d.rows[0].path.length;if(open.length){open[0]=[Math.max(way,open[0][0]),open[0][1]];const end=open[open.length-1];open[open.length-1]=[end[0],Math.min(1-way,end[1])]}}
 for(const [u,v] of open)shell.trim(shifted(d.front,-.045,-.05),.18,.16,concrete,u,v)
 if(d.sill!==undefined)for(const [u,v] of open){
 // Padding along the front of the tier, in the colour of the court's edge where it has one.
 const pad=p.sport.court?.apron,high=t.fascia+(pad?.3:0)
 shell.trim(shifted(d.front,-.07,-t.fascia+high/2),.14,high,pad??shade(concrete,.87),u,v)
 }
 else if(d.level>0){
 const nose=shifted(d.front,-.07)
 shell.trim(shifted(nose,0,-t.fascia*.53),.24,t.fascia,shade(concrete,.87))
 shell.trim(shifted(nose,-.14,-t.fascia),.11,.14,steel)
 if(p.equipment.ribbon){
 const ribbon=new Sweep(l.plan,part)
 ribbon.band(shifted(nose,-.14,-t.fascia*.86),shifted(nose,-.14,-t.fascia*.16),p.equipment.brand)
 if(q){
 const n=Math.max(3,Math.round(arc(l.plan,part,d.front).length/12))
 for(let i=0;i<n;i++){
 const f=(i+.5)/n
 const k=shifted(nose,-.156,-t.fascia*.49)
 ribbon.band(shifted(k,0,-.056),shifted(k,0,.056),'#e3e1d7',f-.17/n,f+.17/n)
 }
 }
 parts.emit(ribbon,'Ribbon display','graphic',{layer:'equipment',cast:false})
 }
 }
 if(t.rail&&q){
 for(const [u,v] of open)guard(trim,shifted(d.front,-.12),steel,q===2?1.5:2.4,u,v,d.level?1.15:.94)
 // At the foot of each aisle of an upper tier it is taller still: people come down the steps straight at it.
 if(d.level>0){const r=d.rows[0],n=t.sections,cell=r.path.length/n,half=Math.min(t.aisle,cell*.64)/2+.25
  for(let i=0;i<=n;i++){const a=Math.max(0,atDistance(r.path,i*cell-half)),b=Math.min(1,atDistance(r.path,i*cell+half));if(b-a>1e-6&&open.some(([u,v])=>a>=u-1e-6&&b<=v+1e-6))guard(trim,shifted(d.front,-.12),steel,2.4,a,b,1.45)}
 }
 }
 // Behind the last row there can be a long drop. That rail is there from any distance, and tall enough not to be hopped over.
 const protectedRear=p.suites.location===d.level&&suiteSection(p,zoneFor(l,part))?.protectedRear
 // Nor is there a drop where the next tier stands straight behind the landing.
 const closed=zoneFor(l,part).decks[d.level+1]?.sill!==undefined
 if(t.rail&&!d.cut&&!protectedRear&&!closed)for(const {edge,from,to} of landingRuns(d,flight))guard(trim,shifted(edge,t.rear),steel,2.7,from,to,1.12)
 if(t.rail)for(const end of [0,1] as const)endRail(trim,l,d,end,steel,q)
 // Beside a stand cut down to a lower rim, the landing behind the last row ends in the air.
 if(!d.cut&&t.rear>.05)for(const end of [0,1]){
  const at=l.zones.findIndex(z=>z.part===part),z=l.zones[(at+(end?1:-1)+l.zones.length)%l.zones.length]
  if(!z.enabled||!z.decks[d.level]?.cut)continue
  const a=shell.at(end,d.back),b=shell.at(end,shifted(d.back,t.rear+.1))
  shell.beam(up(a,.5),up(b,.5),.12,1.24,concrete)
 }
 const walk=l.walks[d.key]
 portals(shell,trim,d,concrete,steel,q,!walk||!!d.cut&&!walk.hosts)
 parts.emit(shell,'Stepped deck')
 parts.emit(trim,'Rails and portals','metal',{cast:false})
 return parts.list
}

