import {arc,atDistance,level,rowLimit,shifted,wallTop,type Edge} from '../engine/plan'
import {topEdge,type Deck,type Row} from '../engine/layout'
import {isCorner} from '../model/project'
import {Parts,tierLift,type Context} from './types'
import {blend,radial,shade,Sweep,up,type Tone} from './surface'

function intervals(row:Row){
 const ranges:[number,number][]=[]
 let start=0
 for(const h of [...row.holes].sort((a,b)=>a.start-b.start)){
 if(h.kind!=='portal'&&h.kind!=='cut')continue
 const from=atDistance(row.path,h.start),to=atDistance(row.path,h.end)
 if(from>start)ranges.push([start,from])
 start=to
 }
 if(start<1)ranges.push([start,1])
 return ranges
}
function guard(s:Sweep,edge:Edge,color:Tone,step:number,from=0,to=1,height=.94){
 const count=Math.max(1,Math.ceil(arc(s.plan,s.part,edge).length*(to-from)/step))
 s.trim(shifted(edge,0,height),.066,.06,color,from,to)
 s.trim(shifted(edge,0,height*.53),.042,.04,color,from,to)
 for(let i=0;i<=count;i++){
 const a=s.at(from+(to-from)*i/count,edge)
 s.beam(a,up(a,height),.064,.064,color)
 }
}
/** The tunnels through a tier, each from its opening in the seats back to the walkway. `walkway` is how far out the walkway begins, where that is short of the back of the tier. */
function portals(s:Sweep,trim:Sweep,d:Deck,concrete:Tone,steel:Tone,q:number,walkway=Infinity){
 const {config:t}=d
 const stop=Math.min(t.rows-1,t.portalRow-1),row=d.rows[stop]
 for(const h of row.holes){
 if(h.kind!=='portal')continue
 const from=atDistance(row.path,h.start),to=atDistance(row.path,h.end)
 let start=stop
 while(start>0&&d.rows[start-1].holes.some(a=>a.kind==='portal'&&a.section===h.section))start--
 const begin=d.rows[start],floor=begin.front,far=shifted(level(d.back,floor.y0),Math.max(1,t.rear))
 // A walkway that runs under the back rows is where the tunnel comes out. Its walls must not go on across it.
 const exit=walkway<far.d0?shifted(far,Math.max(floor.d0+1,walkway)-far.d0):far
 const ceiling=shifted(level(row.back,Math.max(floor.y0+1.9,row.front.y0-t.thickness+.06)),.04)
 const wall=shade(concrete,.67),length=exit.d0-floor.d0
 s.slab(shifted(floor,-.045),exit,.21,wall,from,to)
 // Leave a clear path under the remaining rake all the way to the rear walk.
 for(const [j,k] of [from,to].entries()){
 const a=s.at(k,floor),b=s.at(k,exit),c=s.at(k,ceiling),m=s.at(k,level(ceiling,a.y))
 s.quad(a,m,c,up(a,.35),concrete)
 s.quad(m,b,up(b,c.y-b.y),c,wall)
 if(q){
 const x=j?.075:-.075
 trim.beam(radial(a,x,0,.9),radial(c,x,0,1.16),.075,.075,steel)
 trim.beam(radial(a,x),radial(a,x,0,.9),.065,.065,steel)
 trim.beam(radial(c,x,0,-.25),radial(c,x,0,1.16),.065,.065,steel)
 trim.beam(radial(a,x,0,.38),radial(c,x,0,.7),.05,.05,steel)
 }
 }
 s.band(shifted(level(exit,ceiling.y0),0,.03),ceiling,shade(concrete,.42),from,to)
 s.band(ceiling,shifted(row.back,.04,.18),wall,from,to)
 if(q){
 const c=s.at((from+to)/2,ceiling)
 trim.bay(c,t.portalWidth,.35,.1,'#344045',0,-.07,.38)
 trim.bay(c,.6,.19,.03,'#dfece4',0,-.14,.38)
 trim.bay(c,t.portalWidth*.74,.06,.28,'#fff1b9',0,Math.min(1,length/2),-.1)
 }
 }
}
function aisle(s:Sweep,trim:Sweep,d:Deck,r:Row,concrete:Tone,steel:Tone,q:number){
 const t=d.config,n=t.sections,cell=r.path.length/n,width=Math.min(t.aisle,cell*.64)
 const next=d.rows[r.index+1]
 const pale=shade(concrete,.8)
 for(let i=0;i<=n;i++){
 if(r.holes.some(h=>h.kind==='cut'&&h.start<i*cell+width/2&&h.end>i*cell-width/2))continue
 const a=atDistance(r.path,i*cell-width/2),b=atDistance(r.path,i*cell+width/2)
 s.band(shifted(r.front,0,.014),shifted(r.back,0,.014),pale,a,b)
 if(!next||next.landing||!q)continue
 const step=(next.front.y0-r.front.y0)*.5
 if(step<.1)continue
 const mid=shifted(r.mid,0,step)
 s.band(r.mid,mid,concrete,a,b)
 s.band(mid,shifted(r.back,0,step),pale,a,b)
 if(q===2)trim.band(shifted(mid,0,.005),shifted(mid,.055,.005),'#f1d493',a,b)
 if(!t.rail||i===0||i===n||r.index%5===4||width<1.15)continue
 const center=atDistance(r.path,i*cell)
 const p=s.at(center,r.front),end=s.at(center,next.front)
 if(r.index%5===0)trim.beam(p,up(p,.88),.045,.045,steel)
 const m=Math.min(t.rows-1,r.index+(4-r.index%5))
 if(r.index%5===0&&m>r.index){
 const e=s.at(center,d.rows[m].front)
 trim.beam(up(p,.88),up(e,.88),.05,.05,steel)
 trim.beam(e,up(e,.88),.045,.045,steel)
 }else if(r.index%5===3&&q===2)trim.beam(p,up(p,.88),.04,.04,steel)
 if(q===2&&r.index%5===0)trim.beam(up(p,.35),up(end,.35),.04,.04,steel)
 }
}
export function bowl(ctx:Context,d:Deck){
 const {l,p,q}=ctx,t=d.config,part=d.part
 const layer=isCorner(part)?'corners':'stands'
 const parts=new Parts({part,layer,target:d.key,level:d.level,lift:tierLift(d.level)})
 const shell=new Sweep(l.plan,part),trim=new Sweep(l.plan,part)
 const concrete=p.structure.concrete,steel=blend(p.structure.steel,'#dbdedc',.32)
 const soffit=shade(concrete,.39),riser=shade(concrete,.225),top=shade(concrete,.31)
 let prior=shifted(d.front,0,-Math.min(t.fascia,d.front.y0+.01))
 for(const row of d.rows){
 const a=shifted(row.front,-row.landing)
 // Use identical knots across the top, end reveals and underside so a cut is a real hole.
 const below=shifted(a,0,-t.thickness-(row.index?row.front.y0-prior.y0:0)),under=shifted(row.back,0,-t.thickness)
 if(row.landing)shell.band(a,row.front,concrete)
 for(const [u,v] of intervals(row)){
 shell.band(prior,a,riser,u,v)
 shell.band(row.front,row.back,shade(top,1-.56*Math.pow(row.index/t.rows,3)),u,v)
 shell.band(under,below,soffit,u,v)
 for(const f of [u,v]){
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
 aisle(shell,trim,d,row,concrete,steel,q)
 prior=row.back
 }
 if(d.cut){
 // A parapet follows the measured rim over the stepped row ends and closes the back of the stand.
 const n=64,start=d.front.d0+t.depth
 for(let i=0;i<n;i++){
 if(Math.min(rowLimit(l.plan,part,i/n),rowLimit(l.plan,part,(i+1)/n))<start)continue
 const [a,b]=[i/n,(i+1)/n].map(f=>topEdge(l.plan,d,f))
 const foot=(s:typeof a,f:number)=>l.plan.venue?.drawn?Math.min(s.y-2.2,wallTop(l.plan,part,f)-.4):Math.max(d.front.y0-t.fascia,Math.min(s.y-2.2,wallTop(l.plan,part,f)-.4))
 const a0=radial(a,0,.5),b0=radial(b,0,.5)
 shell.quad(a0,b0,{...b0,y:foot(b,(i+1)/n)},{...a0,y:foot(a,i/n)},shade(concrete,.9))
 shell.beam(up(radial(a,0,.25),.35),up(radial(b,0,.25),.35),.6,1.5,concrete)
 }
 }else shell.band(d.back,shifted(d.back,0,-t.thickness),concrete)
 shell.trim(shifted(d.front,-.045,-.05),.18,.16,concrete)
 if(d.level>0){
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
 guard(trim,shifted(d.front,-.12),steel,q===2?1.5:2.4)
 if(!d.cut)guard(trim,shifted(d.back,t.rear),steel,2.7)
 }
 const walk=l.walks[d.key]
 portals(shell,trim,d,concrete,steel,q,walk?.hosts&&!walk.open?walk.inner.d0+Math.min(0,walk.apron):Infinity)
 parts.emit(shell,'Stepped deck')
 parts.emit(trim,'Rails and portals','metal',{cast:false})
 return parts.list
}

