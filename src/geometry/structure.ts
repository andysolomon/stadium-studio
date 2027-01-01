import {balconyChair,balconyGuard,balconyRows} from '../engine/balcony'
import {walkClearance,walkHeight,walkSection,walkStation} from '../engine/walk-section'
import {arc,atDistance,distanceAt,edgeLerp,flat,level,rowLimit,sample,shifted,wallTop,type Edge,type Plan,type Sample} from '../engine/plan'
import type {Deck,Layout,Zone} from '../engine/layout'
import {builtRoof,hasRoof,intervals,topEdge} from '../engine/layout'
import {Frame,drawRoom,walkFrame} from './interiors'
import {isCorner,type Project} from '../model/project'
import {blend,radial,shade,Sweep,up,mix,type Tone,type V} from './surface'
import {Parts,tierLift,type Context} from './types'
import {lookOf} from './naming'
import {occupiedTop} from './facade'
import {furnishing} from './food'
import {suiteFinish} from './hospitality'
import {flareOf} from './tunnels'
import {endWalls,rearWalls} from './ends'
import {girth,suiteSection,suiteSlab,suiteSupport,upperSuites,type SuiteSection} from '../engine/suite-section'
import {cornerFlight,landingRuns} from '../engine/corner-flight'

export const columnBase=.08
export {girth} from '../engine/suite-section'
// The solid audit can check a single proposed floor against the same frame builder.
type StudySupport={section:SuiteSection;limit:Edge;includes:(tier:number,u:number)=>boolean}
export function frame(ctx:Context,z:Zone,study?:StudySupport){
 const {p,l,q}=ctx,k=p.structure,part=z.part
 const parts=new Parts({layer:'structure',target:'structure',part})
 const section=suiteSection(p,z)
 const light=k.style==='Lightweight',steel=k.style==='Exposed steel'||light,width=girth(p)
 const main=steel?k.steel:k.concrete,secondary=k.style==='Reinforced concrete'?k.concrete:k.steel
 const cols=new Sweep(l.plan,part)
 const last=z.decks.at(-1)!
 const walk=l.walks[last.key]
 const pavilion=walk?.hosts&&!walk.accessible&&!p.stands[z.side].facade
 const outer=shifted(z.back,Math.max(.3,p.facade.offset-.94)+(walk?.setback??0))
 const route=section&&l.walks[z.decks[section.level].key]
 const limit=route?.suited?route.inner:outer
 // Under a drawn roof the wall alone says how tall the columns are.
 const canopy=hasRoof(p,z.side)&&!builtRoof(p.roof.kind)
 const height=l.plan.venue?.drawn&&!canopy?200:hasRoof(p,z.side)?l.roofY-p.roof.trussDepth:Math.max(z.height+.1,.6)
 const plumb=p.facade.taper<0?occupiedTop(l,z):0,lean=(y:number)=>Math.min(0,p.facade.taper*Math.max(0,y-plumb)*.64)
 // Nothing ties back to the wall through a shaft, and no brace crosses one.
 const shafts=z.decks.flatMap(d=>{
 const w=l.walks[d.key]
 if(!w)return []
 const wells=w.bays.filter(b=>b.band==='outer'&&!b.spiral&&(b.kind==='stair'||b.kind==='ramp'||b.kind==='escalator'||b.kind==='lift'))
  .map(b=>({from:walkStation(w,b.from,-.5),to:walkStation(w,b.to,.5),low:w.floor-b.rise-.3,high:w.floor+b.head}))
 for(const r of w.links??[])wells.push({from:walkStation(w,r.from,-.5),to:walkStation(w,r.to,.5),low:Math.min(w.floor,r.y)-.3,high:Math.max(w.floor,r.y)+walkClearance})
 return wells
 })
 const shaftAt=(u:number,y:number)=>shafts.some(x=>u>x.from&&u<x.to&&y>x.low&&y<x.high)
 if(k.columns){
 for(const [i,t] of walk.columns.entries()){
 const at=cols.at(t,outer),base={...at,y:-.12},tall=pavilion?walk.floor+walk.soffit.outer:canopy?height:Math.min(height,wallTop(l.plan,part,t)-.3),top={...radial(base,0,lean(l.plan.venue?.drawn?tall:height)),y:tall}
 // The post stands plumb in the wall of the occupied floors and leans with the facade above them.
 const knee={...base,y:Math.max(base.y,Math.min(tall,plumb))}
 cols.beam(base,knee,width,width,main)
 if(tall>plumb+.05)cols.beam(knee,top,width,width,main)
 if(!q)continue
 cols.bay(base,width*1.76,.48,width*1.8,main,0,0,.24)
 if(!pavilion&&k.bracing&&i+1<walk.columns.length&&(i%3===1||steel)&&height>6&&!l.plan.survey&&!shafts.some(x=>x.from<walk.columns[i+1]&&x.to>t)){
 const end=cols.at(walk.columns[i+1],level(outer,.2))
 const bottom=height*.48
 const c=radial(end,0,lean(height),height)
 cols.beam({...base,y:mix(base,top,.48).y},c,width*.28,width*.28,secondary)
 if(!light)cols.beam(radial(end,0,0,bottom),top,width*.28,width*.28,secondary)
 }
 }
 }
 if(hasRoof(p,z.side)&&!l.plan.survey)cols.trim(level(shifted(outer,lean(height)),height),width*1.55,width,main)
 // A frame that stands in a room under the seats has no struts, which would cross the room at head height.
 const rooms=z.decks.flatMap(d=>l.walks[d.key]?.bays.filter(b=>b.band==='inner').map(b=>[b.from-.5/l.walks[d.key].length,b.to+.5/l.walks[d.key].length])??[])
 for(const d of z.decks){
 const beams=new Sweep(l.plan,part),t=d.config
 const {a,b,at}=frames(l,p,d)
 const rear=shifted(b,t.rear),clear=headroom(l,d),clears=z.decks.filter(e=>e.level<=d.level).map(e=>headroom(l,e))
 // Whether a straight member between two depths would pass below the ceiling of a concourse, its own or one under it.
 const hangs=(p:V,from:number,q:V,to:number,half:number)=>Array.from({length:9},(_,i)=>i/8).some(f=>clears.some(c=>p.y+(q.y-p.y)*f-half<c(from+(to-from)*f)))
 for(const u of at){
 if(d.cut&&rowLimit(l.plan,part,u)<d.front.d0+1.5)continue
 const front=beams.at(u,a),back=d.cut?up(topEdge(l.plan,d,u),-t.thickness-.24):beams.at(u,b),end=beams.at(u,rear)
 const abut=beams.at(u,level(outer,Math.max(.2,back.y-.28)))
 // A tier the outline cuts short ends its raker at the rim, short of the back row: its depth there is found from its height.
 const full=beams.at(u,b),last=d.cut?a.d0+(b.d0-a.d0)*Math.min(1,Math.max(0,(back.y-front.y)/Math.max(.1,full.y-front.y))):b.d0
 // A post and the beam along the tier meet the raker where it is, which is lower than a straight line on a tier that sags.
 const slab=slabOver(l.plan,d,u,front,back,a.d0,last),chord=mix(front,back,columnAt(d)),sag=Math.max(0,chord.y+width*.77-slab(a.d0+(last-a.d0)*columnAt(d))),mid=up(chord,sag>.2?-sag:0)
 raker(beams,front,back,a.d0,last,width,clear,main,1.54,slab)
 if(!d.cut)raker(beams,back,end,b.d0,rear.d0,width,clear,main,1.49)
 if(k.columns){
 const legs=d.level?cols:beams
 let start={...mid,y:columnBase}
 // A clipped upper raker can end directly above a lower public aisle.
 // Carry it back to the perimeter above head height. Keep the lower
 // post outside the occupied floor and away from entrance doors.
 let transfer:V|undefined
 const insideSuite=section&&(!z.suiteFit||u>=z.suiteFit.from&&u<=z.suiteFit.to)
 if(l.plan.venue?.drawn&&d.level&&!insideSuite){
  const lower=l.walks[z.decks[d.level-1].key]
  if(lower?.hosts){
   const {inner,width:span}=walkSection(l.plan,d.part,lower,u)
   const off=(mid.x-inner.x)*inner.nx+(mid.z-inner.z)*inner.nz
   if(off>-width&&off<span+width){
    const y=lower.floor+lower.soffit.outer+width
    if(y<mid.y-width&&!shaftAt(u,y)){
     const foot=sample(l.plan,d.part,u,shifted(z.back,p.facade.offset),false)
     start={...foot,y:columnBase}
     transfer={...mid,y}
    }
   }
  }
 }
 // Carry each raker post down through the paving to the plinth.
 // Keep the bearing below the public floor and off the seating rake.
 legs.beam({...start,y:-.12},start,width*1.34,width*1.34,main)
 const detour=study?.includes(d.level,u)?suiteSupport(l.plan,d,u,study.section,start,mid,width,study.limit):
  insideSuite&&section&&d.level>section.level?suiteSupport(l.plan,d,u,section,start,mid,width,limit):undefined
 let prior=start
 if(transfer){
  const knee={...start,y:transfer.y}
  legs.beam(start,knee,width,width,main)
  legs.beam(knee,transfer,width,width,main)
  prior=transfer
 }
 if(detour)for(const point of detour){
 legs.beam(prior,point,width,width,main)
 prior=point
 }
 legs.beam(prior,mid,width,width,main)
 // Both braces still meet the raker. Keep their lower node on the upper post.
 const node=mix(prior,mid,.68),foot=mix(front,back,.27),depth=(f:number)=>a.d0+(b.d0-a.d0)*f
 if(q&&k.bracing&&mid.y>4&&!rooms.some(([x,y])=>u>x&&u<y)&&!hangs(node,depth(columnAt(d)),foot,depth(.27),width*.4)&&!hangs(node,depth(columnAt(d)),back,b.d0,width*.4)){
 legs.beam(node,foot,width*.66,width*.76,secondary)
 legs.beam(node,back,width*.66,width*.76,secondary)
 }
 }
 // The beam back to the outer wall is left out where it would cross a concourse below its ceiling: the concourse's own roof ties the two there.
 if(q&&!pavilion&&!d.cut&&!l.plan.survey&&!hangs(end,rear.d0,abut,outer.d0,width/2)&&!shaftAt(u,abut.y))cols.beam(end,abut,width,width,main)
 }
 // The beam along under the tier stops at each side of the tunnels that come out in front of it.
 // Over a concourse it rises into the slab, or is left out if even that would leave it hanging below the ceiling.
 const straight=edgeLerp(a,b,.68),dip=[0,1].map(u=>{const sag=straight[u?'y1':'y0']+width*.77-slabOver(l.plan,d,u,beams.at(u,a),beams.at(u,b),a.d0,b.d0)(straight.d0);return sag>.2?sag:0}),along={...straight,y0:straight.y0-dip[0],y1:straight.y1-dip[1]}
 const over=d.rows.find(r=>along.d0>=r.front.d0-r.landing&&along.d0<r.back.d0),raise=Math.max(0,clear(along.d0)-(along.y0-width/2)),spine=shifted(along,0,raise)
 if(raise<=.4)for(const [u,v] of over?intervals(over):[[0,1]])beams.trim(spine,.5,width,secondary,u,v)
 if(t.rear>.05&&!d.cut){
 const bottom=shifted(d.back,0,-t.thickness)
 for(const {edge,from,to} of landingRuns(d,cornerFlight(l,d))){
 beams.slabTo(edge,shifted(edge,t.rear),shifted(bottom,t.rear),bottom,k.concrete,from,to)
 }
 }
 parts.emit(beams,`Tier ${d.level+1} rakers and landing`,'stone',{level:d.level,lift:tierLift(d.level)})
 }
 parts.emit(cols,'Columns and transfers')
 if(!study){
  parts.emit(endWalls(ctx,z),'Stand end walls')
  parts.emit(rearWalls(ctx,z),'Walls behind the seats')
 }
 return parts.list
}

export {concourse} from './concourse'
/**
 * How high the concourse under a tier is kept clear at a depth, or nothing where there is no concourse. Its rooms and
 * walkway take the heights the walkway gives them, and a raker over them grows shallower rather than hang into them.
 */
function headroom(l:Layout,d:Deck){
 const w=l.walks[d.key]
 if(!w?.hosts||w.open)return(_:number)=>-Infinity
 // Leave the existing structure intact where the landing itself is too low.
 if(!w.accessible)return(at:number)=>w.lowLanding===undefined&&at>=d.back.d0&&at<=d.back.d0+d.config.rear?w.floor+walkClearance+.01:-Infinity
 const k=(w.outer.d0-w.inner.d0)/Math.max(.1,w.width),start=w.inner.d0+w.apron*k,end=w.outer.d0-w.bands.outer*k
 const top=(band:'inner'|'outer',low:number)=>Math.max(low,...w.bays.filter(r=>r.band===band).map(r=>r.head))
 const inner=top('inner',w.gallery?w.soffit.inner:2.3),outer=top('outer',w.soffit.outer)
 // How far under the seats the rooms reach. On a measured outline a metre of floor there takes more than a metre of plan depth.
 const sweep=new Sweep(l.plan,d.part),reach=Math.min(w.gallery?.edge.d0??Infinity,start-w.bands.inner*k,...w.bays.filter(r=>r.band==='inner').flatMap(r=>{
  const room=walkFrame(sweep,w,r.band,r.from,r.to,r.width)
  return[-1,0,1].map(side=>locate(sweep,w.inner,room.point(side*r.width/2,r.depth,0),r.from+(r.to-r.from)*(side+1)/2).d)
 }))
 return(at:number)=>at<reach-1.2||at>w.outer.d0+.3?-Infinity:w.floor+(at<start?inner:at>end?outer:walkHeight(w,(at-start)/Math.max(.1,end-start)))+.05
}
/** A raker from the front of its tier to the back, its ends cut plumb. Where it would hang below a concourse's ceiling it is cut back to a shallower beam, never less than a fifth of its depth. */
function raker(s:Sweep,front:V,back:V,from:number,to:number,width:number,clear:(at:number)=>number,color:Tone,deep=1.54,cap?:(at:number)=>number){
 const run=Math.hypot(back.x-front.x,back.z-front.z),n=Math.max(4,Math.ceil(run/.4-1e-6)),k=Math.hypot(run,back.y-front.y)/Math.max(.1,run),full=width*deep*k,lift=full/2
 const line=Array.from({length:n+1},(_,i)=>front.y+(back.y-front.y)*i/n+lift),held=cap?line.map((y,i)=>Math.min(y,cap(from+(to-from)*i/n))):line
 // A long tier that steepens towards the back sags below a straight line from its first row to its last. Where a straight raker
 // would come up through the steps, its top follows them instead.
 const bent=held.some((y,i)=>line[i]-y>.2),top=bent?held:line
 const drop=top.map((y,i)=>Math.max(full*.2,Math.min(full,y-Math.max(...[-.6,0,.6].map(o=>clear(from+(to-from)*i/n+o))))))
 // Its ends are cut plumb, so the foot of the end at the back does not reach out past the rim into the concourse.
 if(!bent&&drop.every(h=>h>=full-1e-6))return s.haunch(up(front,lift),up(back,lift),width*1.04,full,full,color)
 // Keep changes of direction or section, not the sampling grid.
 // A continuous web has no transverse faces between adjacent pours.
 // Those internal faces used to turn into thousands of invisible walls.
 const point=(i:number)=>({...mix(front,back,i/n),y:top[i]})
 let start=0
 for(let i=1;i<=n;i++){
  if(i<n&&Math.abs(top[i+1]+top[i-1]-2*top[i])<1e-8&&Math.abs(drop[i+1]+drop[i-1]-2*drop[i])<1e-8)continue
  s.haunch(point(start),point(i),width*1.04,drop[start],drop[i],color,start===0,i===n)
  start=i
 }
}
/**
 * How high the top of a raker may stand under a tier, at a depth between those of its two ends: just into the slab of the steps
 * over it. The rows are taken where they are built, which a measured bowl does not space evenly from front to back.
 */
function slabOver(plan:Plan,d:Deck,u:number,front:V,back:V,from:number,to:number){
 const dx=back.x-front.x,dz=back.z-front.z,run=Math.max(.01,dx*dx+dz*dz),into=d.config.thickness-.07
 const rows=d.rows.map(r=>{const p=sample(plan,d.part,u,r.mid,false);return[((p.x-front.x)*dx+(p.z-front.z)*dz)/run,p.y] as const})
 return(at:number)=>{
  const f=(at-from)/Math.max(.01,to-from),i=rows.findIndex(r=>r[0]>=f),a=rows[Math.max(0,i<0?rows.length-1:i-1)],b=rows[i<0?rows.length-1:i]
  return a[1]+(b[1]-a[1])*Math.min(1,Math.max(0,(f-a[0])/Math.max(1e-4,b[0]-a[0])))-into
 }
}
/**
 * The frames that carry a tier: the two lines each raker runs between, and where along the tier the frames stand, as
 * fractions. A frame that would come down in a tunnel or the teams' way out, of this tier or of one under it, stands beside it instead.
 * So does one whose raker would cross a room at head height: it stands in line with the room's walls, or a third of the way along a long room.
 */
export function frames(l:Layout,p:Project,d:Deck){
 const t=d.config,a=shifted(d.front,0,-t.thickness-.46),b=shifted(d.back,0,-t.thickness-.24),long=arc(l.plan,d.part,b).length,n=Math.max(1,Math.round(long/p.structure.bay))
 const clear=flareOf(lookOf(p,l))+.75,taken=l.decks.filter(e=>e.part===d.part&&e.level<=d.level).flatMap(e=>{const w=l.walks[e.key];if(!w)return e.players?[[e.players.at-((e.players.width??0)/2+.9)/e.rows[0].path.length,e.players.at+((e.players.width??0)/2+.9)/e.rows[0].path.length] as const]:[];return[...w.portals.map(([from,to])=>[from-clear/w.length,to+clear/w.length] as const),...w.players?[[w.players[0]-.95/w.length,w.players[1]+.95/w.length] as const]:[]]})
 // A lift needs an uninterrupted approach through every storey of
 // the stand. Leave its narrow doorway free when lining rakers up
 // with the room walls above a possible suite corridor.
 for(const bay of l.walks[d.key]?.bays??[])if(bay.kind==='lift'&&bay.band==='outer'&&d.level){
  const half=(girth(p)*Math.SQRT1_2+.12)/long
  taken.push([bay.from-half,bay.to+half])
 }
 taken.sort((x,y)=>x[0]-y[0])
 const runs:[number,number][]=[]
 for(const [from,to] of taken){const last=runs.at(-1);if(last&&from<last[1]+.6/long)last[1]=Math.max(last[1],to);else runs.push([from,to])}
 // The underside of a raker at a depth, and the rooms of this tier's concourse that reach up past it.
 const w=l.walks[d.key],deep=girth(p)*.77*Math.hypot(b.d0-a.d0,b.y0-a.y0)/Math.max(.1,b.d0-a.d0),rear=d.cut?b.d0:b.d0+t.rear
 const under=(at:number)=>at<a.d0||at>rear?Infinity:a.y0+(b.y0-a.y0)*Math.min(1,(at-a.d0)/Math.max(.1,b.d0-a.d0))-deep
 // Rooms stand square to their wall, and rakers run out from the middle of the ground. A raker is low at the far end of a room, so it is that end it lines up with.
 const sweep=new Sweep(l.plan,d.part)
 const crossed=!w?.hosts||!w.accessible?[]:w.bays.flatMap(r=>{
  const inner=r.band==='inner',edge=inner?w.inner:w.outer,room=walkFrame(sweep,w,r.band,r.from,r.to,r.width)
  const [from,to]=[-1,1].map(side=>locate(sweep,edge,room.point(side*r.width/2,inner?r.depth:0,0),side<0?r.from:r.to))
  return Math.min(under(from.d),under(to.d))<w.floor+r.head-.05?[{...r,from:from.t,to:to.t}]:[]
 }).map(r=>({from:r.from,to:r.to,parts:r.width>p.structure.bay*1.6?Math.max(3,2*Math.round((r.width/p.structure.bay-1)/2)+1):1}))
 // Two places within a micrometre of the target are equally near: the first stays. Otherwise the last bit of a
 // mirrored `sin` or `cos`, which differs between JavaScript engines, would choose between them.
 const at:number[]=[],free=(v:number)=>!at.some(a=>Math.abs(a-v)*long<1.2),open=(v:number)=>v>.002&&v<.998&&!runs.some(([from,to])=>v>from+1e-6&&v<to-1e-6)
 const within=(v:number)=>crossed.find(r=>v>r.from+.1/long&&v<r.to-.1/long),spots=(r:(typeof crossed)[number])=>Array.from({length:r.parts+1},(_,j)=>r.from+(r.to-r.from)*j/r.parts).filter(open),nearest=(list:number[],x:number)=>list.reduce<number|undefined>((s,v)=>s===undefined||(Math.abs(v-x)-Math.abs(s-x))*long<-1e-6?v:s,undefined)
 for(let i=0;i<=n;i++){
 const u=(.06+(n-.12)*i/n)/n,run=runs.find(([from,to])=>u>from&&u<to),end=run&&(((u-run[0])-(run[1]-u))*long<-1e-6?run[0]:run[1]),x=end===undefined?u:end<.002||end>.998?(end<.5?run![1]:run![0]):end
 if(x<=0||x>=1)continue
 const room=within(x),y=room?nearest(spots(room).filter(free),x):x
 if(y!==undefined&&free(y))at.push(y)
 }
 at.sort((x,y)=>x-y)
 // Where that leaves two frames far apart, another stands between them, clear of the rooms if it can.
 if(crossed.length)for(let i=1;i<at.length;i++){
 const from=at[i-1],to=at[i],edge=2.5/long
 if((to-from)*long<p.structure.bay*1.7)continue
 const all=Array.from({length:40},(_,j)=>from+(to-from)*(j+.5)/40).filter(open),fits=(v:number)=>v>from+edge&&v<to-edge,middle=(from+to)/2
 // A span of more than two bays and a bit is worse than a beam in a room.
 const y=nearest([...all.filter(v=>!within(v)),...crossed.flatMap(spots)].filter(fits),middle)??((to-from)*long>p.structure.bay*2.2?nearest(all.filter(fits),middle):undefined)
 if(y!==undefined){at.splice(i,0,y);i--}
 }
 return{a,b,at}
}
/** Where a point on plan lies: how far along a stand, looking near `t`, and at what depth. */
function locate(s:Sweep,edge:Edge,p:{x:number;z:number},t:number){
 const off=(t:number)=>{const a=s.at(t,edge),b=s.at(t,shifted(edge,1)),x=b.x-a.x,z=b.z-a.z;return{side:x*(p.z-a.z)-z*(p.x-a.x),d:edge.d0+((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)}}
 let a=Math.max(0,t-.06),b=Math.min(1,t+.06)
 if(off(a).side*off(b).side<0)for(let i=0;i<24;i++){const m=(a+b)/2;if(off(a).side*off(m).side>0)a=m;else b=m}else a=b=t
 return{t:(a+b)/2,d:off((a+b)/2).d}
}
/** How far along its raker a tier's column meets it. */
export const columnAt=(d:Deck)=>d.level?.52:.68
export function suites(ctx:Context,z:Zone,upholstered=false){
 const section=suiteSection(ctx.p,z),fit=z.suiteFit
 return[...section?suiteFloor(ctx,z,section,{lo:fit?.from??0,hi:fit?.to??1,count:z.suites,index:0},upholstered):[],
  ...upperSuites(ctx.p,z).flatMap(f=>suiteFloor(ctx,z,f,{lo:f.from,hi:f.to,count:f.count,index:f.index}))]
}
/** Floors of suites one over another, rather than a single one: they run round the corners, and each has a corridor behind it. */
const stackedSuites=(p:Project)=>!!(p.suites.corners||p.suites.above||p.suites.open)
/** How wide the corridor behind stacked suites is. */
export const suiteCorridor=2.4
function suiteFloor(ctx:Context,z:Zone,section:SuiteSection,{lo,hi,count,index}:{lo:number;hi:number;count:number;index:number},upholstered=false){
 const {l,p,q}=ctx,part=z.part,a={...p.suites,depth:z.suiteFit?.depth||p.suites.depth},stacked=stackedSuites(p)
 const parts=new Parts({part,target:'suites',layer:'suites',level:a.location,lift:tierLift(a.location)+.67+index*.3})
 const s=new Sweep(l.plan,part),glass=new Sweep(l.plan,part),lit=new Sweep(l.plan,part)
 const {floor,height,back:end}=section,ceiling=shifted(floor,0,height)
 const concrete=p.structure.concrete,dark='#3b4143',trim='#9ea2a0'
 const tones={concrete,steel:p.structure.steel,brand:p.equipment.brand}
 // The lounge is prelit. Suites receive scene light, so retain the light
 // substrate on broad surfaces and use the full colour for the worktop.
 const finish=furnishing(lookOf(p,l),tones),finished=q>0&&z.suites>0
 const palette={
  floorTone:blend(concrete,finish.floorTone,.5),tone:blend(shade(concrete,.83),finish.tone,.5),
  lid:finish.lid,wood:blend('#c7ae8c',finish.wood,.5),top:finish.top,
  seat:blend('#d7bd99',finish.seat,.7)
 }
 s.slab(floor,end,suiteSlab,finished?{edge:concrete,top:palette.floorTone}:concrete,lo,hi)
 s.slab(ceiling,shifted(end,0,height),.22,finished?{edge:concrete,bottom:palette.lid}:concrete,lo,hi)
 s.band(end,shifted(end,0,height),dark,lo,hi)
 // A low drawn wall can leave the back of the suites in the open.
 if(l.plan.venue?.drawn)s.band(shifted(end,.07),shifted(end,.07,height),concrete,lo,hi)
 if(a.balcony>.05){
 const nose=shifted(floor,-a.balcony)
 s.slab(nose,floor,.21,concrete,lo,hi)
 const {top,cap}=balconyGuard
 glass.band(nose,shifted(nose,0,top-cap),'#849799',lo,hi)
 s.trim(shifted(nose,0,top-cap/2),cap,cap,trim,lo,hi)
 }
 // Close the pinch point at both the suite and the balcony edge.
 for(const u of [lo,hi])if(u>0&&u<1){
  const front=s.at(u,floor),rear=s.at(u,end),nose=s.at(u,shifted(floor,-a.balcony))
  s.beam(up(front,height/2),up(rear,height/2),.15,height,concrete)
  if(a.balcony>.05){
   glass.quad(nose,front,up(front,balconyGuard.top),up(nose,balconyGuard.top),'#849799')
   s.beam(up(front,balconyGuard.top),up(nose,balconyGuard.top),.09,.08,trim)
  }
 }
 const path=arc(l.plan,part,floor),length=path.length
 const n=stacked?count:isCorner(part)?Math.max(1,Math.round(length/6)):z.suites
 const span=Math.min(1,n*a.width/length),margin=(1-span)*.5
 const h=height*a.glass
 glass.band(shifted(floor,0,(height-h)*.38),shifted(floor,0,height-(height-h)*.62),'#6e8490',lo,hi)
 s.band(floor,shifted(floor,0,(height-h)*.38),trim,lo,hi)
 s.band(shifted(floor,0,height-(height-h)*.62),ceiling,dark,lo,hi)
 const metal=new Sweep(l.plan,part),rooms=isCorner(part)||index?undefined:l.interiors?.rooms[part]
 const print=upholstered?new Sweep(l.plan,part):undefined
 /** What a suite holds behind its glass, and its seats on the balcony. */
 const fitOut=(at:Sample,w:number,from:number,to:number)=>{
 if(isCorner(part)&&!stacked||!a.detail)return
 s.bay(at,1.04,2.25,.13,palette.wood,-w*.27,a.depth-.13,1.125)
 s.bay(at,w*.61,1,.57,palette.wood,0,1,.5,0,palette.top)
 if(q===2){
 const sofa=Math.min(1.5,w*.46-.08)
 for(const side of [-1,1]){
 s.bay(at,sofa,.46,.78,palette.seat,w*.23*side,a.depth*.65,.23)
 s.bay(at,sofa,.53,.18,shade(palette.seat,.85),w*.23*side,a.depth*.65+.35,.67)
 }
 }
 // A visited stand uses pickable upholstery at these same fitted positions.
 if(upholstered)return
 const c=balconyChair
 for(const row of balconyRows(l.plan,part,floor,{from,to},a.balcony,a.seats))for(const seat of row){
 s.bay(seat,c.width,c.height,c.depth,p.equipment.brand,0,0,c.height/2)
 s.bay(seat,c.width,.51,c.back,p.equipment.brand,0,c.backOffset,.72)
 }
 }
 const partition=finished?palette.tone:shade(concrete,.83)
 const wall=(u:number,r:Sample)=>{
 s.bay(r,.18,height,.21,trim,0,0,height/2)
 // Survey fits can stretch the distance to the back wall independently of
 // the glazing. Terminate the partition on that same station at the rear.
 const rear=s.at(u,end),dx=rear.x-r.x,dz=rear.z-r.z,depth=Math.hypot(dx,dz)
 if(depth>1e-6)s.bay({...r,nx:dx/depth,nz:dz/depth},.13,height,depth,partition,0,depth*.5,height*.5)
 }
 if(q&&rooms){
 // Suites, lounges, press and broadcast rooms in the order the interior plan gives them.
 const pens={s,glass,glow:lit,steel:metal},inside=rooms.filter(r=>r.kind!=='camera')
 for(const [i,r] of rooms.entries()){
 const frame=new Frame(s,floor,r.from,r.to,r.width,1,0,!!l.plan.ellipse,path)
 if(r.kind==='camera'){drawRoom(frame,pens,r,a.depth,height,q,tones,a.balcony);continue}
 const at=frame.at(0),w=r.width
 wall(r.from,frame.at(-w/2))
 if(r===inside.at(-1)||Math.abs((rooms[i+1]?.from??2)-r.to)>1e-6)wall(r.to,frame.at(w/2))
 if(r.kind==='suite'){
 s.bay(at,.08,height,.15,dark,0,0,height/2)
 lit.bay(at,w*.68,.08,.22,'#ffe6b0',0,a.depth*.42,height-.31)
 fitOut(at,w,r.from,r.to)
 if(print)suiteFinish(frame,{...pens,print,atlas:ctx.signs},a.depth,height,palette.wood,palette.seat,p.equipment.brand)
 }else{
 if(r.kind==='lounge'||r.kind==='press')lit.bay(at,w*.8,.08,.22,'#ffe6b0',0,a.depth*.42,height-.31)
 drawRoom(frame,pens,r,a.depth,height,q,tones,a.balcony)
 }
 }
 }else if(q&&stacked){
 const from=distanceAt(path,lo),reach=distanceAt(path,hi)-from,wide=reach/Math.max(1,n),station=(i:number)=>atDistance(path,from+wide*i)
 for(let i=0;i<=n&&n>0;i++){
 wall(station(i),s.at(station(i),floor))
 if(!i)continue
 const at=s.at(station(i-.5),floor)
 s.bay(at,.08,height,.15,dark,0,0,height/2)
 lit.bay(at,wide*.68,.08,.22,'#ffe6b0',0,a.depth*.42,height-.31)
 fitOut(at,wide,station(i-1),station(i))
 }
 }else if(q)for(let i=0;i<=n;i++){
 const u=margin+span*i/Math.max(n,1)
 const r=s.at(u,floor)
 s.bay(r,.18,height,.21,trim,0,0,height/2)
 if(!i)continue
 const at=s.at(u-span/n/2,floor),w=length*span/n
 s.bay(at,.08,height,.15,dark,0,0,height/2)
 s.bay(at,.13,height,a.depth,partition,w*.5,a.depth*.5,height*.5)
 lit.bay(at,w*.68,.08,.22,'#ffe6b0',0,a.depth*.42,height-.31)
 fitOut(at,w,u-span/n,u)
 }
 if(stacked){
 // The corridor, with a door into each suite.
 const far=shifted(end,suiteCorridor),tone=finished?palette.tone:shade(concrete,.83)
 s.slab(end,far,suiteSlab,finished?{edge:concrete,top:palette.floorTone}:concrete,lo,hi)
 s.slab(shifted(end,0,height),shifted(far,0,height),.22,concrete,lo,hi)
 s.band(far,shifted(far,0,height),tone,lo,hi);s.band(shifted(far,0,height),far,tone,lo,hi)
 s.band(shifted(end,.03,height),shifted(end,.03),tone,lo,hi)
 if(q){
 const line=arc(l.plan,part,end),from=distanceAt(line,lo),reach=distanceAt(line,hi)-from
 for(let i=0;i<count;i++){
 const at=s.at(atDistance(line,from+reach*(i+.5)/count),end)
 s.bay(at,1.16,2.2,.07,dark,0,.06,1.1);s.bay(at,1,2.1,.08,palette.wood,0,.07,1.05)
 lit.bay(at,1.2,.05,.14,'#ffe6b0',0,suiteCorridor/2,height-.26)
 }
 }
 // Every floor over the first carries a ribbon board along its edge.
 if(index&&p.equipment.ribbon){
 const ribbon=new Sweep(l.plan,part),nose=shifted(floor,-a.balcony-.06)
 s.trim(shifted(nose,.05,-.36),.1,.84,'#17191c',lo,hi)
 ribbon.band(shifted(nose,-.02,-.74),shifted(nose,-.02,.02),p.equipment.brand,lo,hi)
 if(q){
 const m=Math.max(1,Math.round(length*(hi-lo)/12))
 for(let i=0;i<m;i++){const f=lo+(hi-lo)*(i+.5)/m,k=shifted(nose,-.035,-.36);ribbon.band(shifted(k,0,-.06),shifted(k,0,.06),'#e3e1d7',f-.17/m*(hi-lo),f+.17/m*(hi-lo))}
 }
 parts.emit(ribbon,'Ribbon display','graphic',{layer:'equipment',cast:false})
 }
 }
 parts.emit(s,'Hospitality suites')
 parts.emit(glass,'Suite glazing','glass',{cast:false})
 parts.emit(metal,'Camera platform and fittings','metal')
 parts.emit(lit,'Hospitality lighting','lamp',{cast:false})
 if(print)parts.emit(print,'Suite prints','graphic',{cast:false,map:ctx.signs?.map,lent:true})
 return parts.list
}
/** The press and broadcast cabin behind the last row of a stand with no suite level: glazed rooms in a row, with the camera deck open between them. */
export function gantry(ctx:Context,z:Zone){
 const {l,p,q}=ctx,g=l.interiors?.gantry,deck=z.decks.at(-1)
 if(!g||g.part!==z.part||!deck||!g.rooms.length||!q)return[]
 const parts=new Parts({part:z.part,target:'suites',layer:'suites',level:deck.level,lift:tierLift(deck.level)+.67})
 const s=new Sweep(l.plan,z.part),glass=new Sweep(l.plan,z.part),lit=new Sweep(l.plan,z.part),metal=new Sweep(l.plan,z.part)
 const concrete=p.structure.concrete,steel=p.structure.steel,dark='#3b4143',trim='#9ea2a0',{depth,height:h,edge}=g,curved=!!l.plan.ellipse
 const pens={s,glass,glow:lit,steel:metal},tones={concrete,steel,brand:p.equipment.brand}
 const path=arc(l.plan,z.part,edge)
 const width=g.rooms.reduce((n,r)=>n+r.width,0),all=new Frame(s,edge,g.rooms[0].from,g.rooms.at(-1)!.to,width,1,0,curved,path)
 all.run(s,-width/2,width/2,depth/2,-.3,depth,.3,concrete)
 all.run(s,-width/2,width/2,depth-.1,0,.2,h,dark)
 all.run(s,-width/2-.3,width/2+.3,depth/2-.3,h,depth+.9,.16,trim)
 // Posts carry its back edge down to the concourse floor.
 const ground=l.walks[deck.key]?.floor??0
 for(const u of all.along(Math.max(2,Math.round(width/5)),.3)){
  const drop=all.at(u).y-.3-ground,size=Math.min(.5,Math.max(.22,drop/30))
  all.box(metal,u,depth-size/2,-.3-drop,size,size,drop,steel)
 }
 for(const [i,r] of g.rooms.entries()){
  const f=new Frame(s,edge,r.from,r.to,r.width,1,0,curved,path),w=r.width
  f.box(s,-w/2,depth/2,0,.13,depth,h,shade(concrete,.83))
  if(i===g.rooms.length-1)f.box(s,w/2,depth/2,0,.13,depth,h,shade(concrete,.83))
  if(r.kind==='camera'){
   // Open to the pitch, with a rail at the front edge.
   f.run(glass,-w/2,w/2,.04,0,.04,1.05,'#849799');f.run(metal,-w/2,w/2,.04,1.05,.08,.06,steel)
   drawRoom(new Frame(s,edge,r.from,r.to,w,1,2.4,curved,path),pens,r,depth,h,q,tones,2)
   continue
  }
  f.run(s,-w/2,w/2,.07,0,.14,.75,trim);f.run(glass,-w/2,w/2,.07,.75,.05,h-1.05,'#6e8490');f.run(s,-w/2,w/2,.07,h-.3,.14,.3,dark)
  if(r.kind==='press')f.run(lit,-w*.4,w*.4,depth*.5,h-.12,.22,.08,'#ffe6b0')
  drawRoom(f,pens,r,depth,h,q,tones,0)
 }
 parts.emit(s,'Press and broadcast cabin')
 parts.emit(glass,'Cabin glazing','glass',{cast:false})
 parts.emit(metal,'Camera platform and fittings','metal')
 parts.emit(lit,'Cabin lighting','lamp',{cast:false})
 return parts.list
}

export function cornerFeature(ctx:Context,z:Zone){
 const {p,l}=ctx,part=z.part
 const pieces=new Parts({part,target:part,layer:'corners'})
 const s=new Sweep(l.plan,part),g=new Sweep(l.plan,part)
 const base=flat(l.maxDepth*.55,0),at=sample(l.plan,part,.5,base)
 const h=l.maxSeatY+1,w=Math.min(15,arc(l.plan,part,base).length*.78)
 const tone=p.structure.concrete
 if(z.extra==='Suite tower'){
 const n=Math.max(1,Math.floor(h/4.3))
 for(let i=0;i<n;i++){s.bay(at,w,.42,10,tone,0,0,i*h/n+.21);g.bay(at,w-.22,h/n-.4,9.75,'#7895a2',0,0,(i+.5)*h/n)}
 s.bay(at,w+.32,.44,10.4,tone,0,0,h)
 }else if(z.extra==='Scoreboard'){
 for(const t of [-.4,.4])s.bay(at,.66,h*.8,.66,p.structure.steel,w*t,0,h*.4)
 s.bay(at,w,w*.55,.7,'#20262b',0,0,h*.76)
 g.bay(at,w-.54,w*.55-.54,.09,p.equipment.brand,0,-.38,h*.76)
 }else{
 const support=z.extra==='Support',height=support?l.roofY:Math.min(8,h)
 for(const t of [-.44,.44])s.bay(at,1.3,height,2.2,tone,w*t,0,height*.5)
 s.bay(at,w+1,1.2,3,tone,0,0,height)
 if(!support)g.bay(at,w-.5,1,.28,p.equipment.brand,0,-1.58,height)
 }
 pieces.emit(s,z.extra||'Corner feature')
 pieces.emit(g,'Corner glazing','glass')
 return pieces.list
}

