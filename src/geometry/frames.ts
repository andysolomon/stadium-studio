/**
 * Where the frames of a stand stand: the lines their rakers run between, the place each raker post meets the ground, and
 * the shafts nothing may cross. The structure is drawn from these, and the rooms under the seats are set out round them.
 */
import {teamWays} from '../engine/circulation'
import type {Deck,Layout,Zone} from '../engine/layout'
import {topEdge} from '../engine/layout'
import {arc,sample,shifted,type Edge,type Plan} from '../engine/plan'
import {girth} from '../engine/suite-section'
import {walkClearance,walkSection,walkStation} from '../engine/walk-section'
import type {Project} from '../model/project'
import {walkFrame} from './interiors'
import {lookOf} from './naming'
import {mix,Sweep,up,type V} from './surface'
import {flareOf} from './tunnels'

export const columnBase=.08
/** The shafts of a stand that come down to its outer wall: whether one stands at a place and height, or between two places. */
export function shaftsOf(l:Layout,z:Zone){
 const shafts=z.decks.flatMap(d=>{
  const w=l.walks[d.key]
  if(!w)return []
  const wells=w.bays.filter(b=>b.band==='outer'&&!b.spiral&&(b.kind==='stair'||b.kind==='ramp'||b.kind==='escalator'||b.kind==='lift'))
   .map(b=>({from:walkStation(w,b.from,-.5),to:walkStation(w,b.to,.5),low:w.floor-b.rise-.3,high:w.floor+b.head}))
  for(const r of w.links??[])wells.push({from:walkStation(w,r.from,-.5),to:walkStation(w,r.to,.5),low:Math.min(w.floor,r.y)-.3,high:Math.max(w.floor,r.y)+walkClearance})
  return wells
 })
 return{at:(u:number,y:number)=>shafts.some(x=>u>x.from&&u<x.to&&y>x.low&&y<x.high),between:(a:number,b:number)=>shafts.some(x=>x.from<b&&x.to>a)}
}
/** The ends of one raker and the place on it that its post carries. */
export function headOf(l:Layout,d:Deck,a:Edge,b:Edge,u:number,width:number){
 const s=new Sweep(l.plan,d.part),front=s.at(u,a),back=d.cut?up(topEdge(l.plan,d,u),-d.config.thickness-.24):s.at(u,b)
 // A tier the outline cuts short ends its raker at the rim, short of the back row: its depth there is found from its height.
 const full=s.at(u,b),last=d.cut?a.d0+(b.d0-a.d0)*Math.min(1,Math.max(0,(back.y-front.y)/Math.max(.1,full.y-front.y))):b.d0
 // A post and the beam along the tier meet the raker where it is, which is lower than a straight line on a tier that sags.
 const slab=slabOver(l.plan,d,u,front,back,a.d0,last),chord=mix(front,back,columnAt(d)),sag=Math.max(0,chord.y+width*.77-slab(a.d0+(last-a.d0)*columnAt(d)))
 return{front,back,last,slab,mid:up(chord,sag>.2?-sag:0)}
}
/**
 * Where a raker post meets the ground. A clipped upper raker can end directly above a lower public aisle: it is carried
 * back to the perimeter above head height, which keeps the lower post outside the occupied floor and away from the doors.
 */
export function bearing(l:Layout,p:Project,z:Zone,d:Deck,u:number,mid:V,width:number,insideSuite:boolean,shafts=shaftsOf(l,z)):{start:V;transfer?:V}{
 const start={...mid,y:columnBase},lower=l.plan.venue?.drawn&&d.level&&!insideSuite?l.walks[z.decks[d.level-1].key]:undefined
 if(!lower?.hosts)return{start}
 const {inner,width:span}=walkSection(l.plan,d.part,lower,u)
 const off=(mid.x-inner.x)*inner.nx+(mid.z-inner.z)*inner.nz,y=lower.floor+lower.soffit.outer+width
 if(off<=-width||off>=span+width||y>=mid.y-width||shafts.at(u,y))return{start}
 return{start:{...sample(l.plan,d.part,u,shifted(z.back,p.facade.offset),false),y:columnBase},transfer:{...mid,y}}
}
/** Every raker post of a stand where it meets the ground. */
export function posts(l:Layout,p:Project,z:Zone):V[]{
 if(!p.structure.columns)return[]
 const width=girth(p),shafts=shaftsOf(l,z)
 return z.decks.flatMap(d=>{
  const {a,b,at}=frames(l,p,d)
  // A post inside the suites keeps its foot where it is, so it is counted there either way.
  return at.map(u=>bearing(l,p,z,d,u,headOf(l,d,a,b,u,width).mid,width,false,shafts).start)
 })
}
/**
 * How high the top of a raker may stand under a tier, at a depth between those of its two ends: just into the slab of the steps
 * over it. The rows are taken where they are built, which a measured bowl does not space evenly from front to back.
 */
export function slabOver(plan:Plan,d:Deck,u:number,front:V,back:V,from:number,to:number){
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
 const clear=flareOf(lookOf(p,l))+.75,taken=l.decks.filter(e=>e.part===d.part&&e.level<=d.level).flatMap(e=>{const w=l.walks[e.key];if(!w)return e.players?[[e.players.at-((e.players.width??0)/2+.9)/e.rows[0].path.length,e.players.at+((e.players.width??0)/2+.9)/e.rows[0].path.length] as const]:[];return[...w.portals.map(([from,to])=>[from-clear/w.length,to+clear/w.length] as const),...teamWays(w).map(([from,to])=>[from-.95/w.length,to+.95/w.length] as const)]})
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
export function locate(s:Sweep,edge:Edge,p:{x:number;z:number},t:number){
 const off=(t:number)=>{const a=s.at(t,edge),b=s.at(t,shifted(edge,1)),x=b.x-a.x,z=b.z-a.z;return{side:x*(p.z-a.z)-z*(p.x-a.x),d:edge.d0+((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)}}
 let a=Math.max(0,t-.06),b=Math.min(1,t+.06)
 if(off(a).side*off(b).side<0)for(let i=0;i<24;i++){const m=(a+b)/2;if(off(a).side*off(m).side>0)a=m;else b=m}else a=b=t
 return{t:(a+b)/2,d:off((a+b)/2).d}
}
/** How far along its raker a tier's column meets it. */
export const columnAt=(d:Deck)=>d.level?.52:.68
/** The line of the columns that stand in the outer wall, and where along it they are. */
export function wallColumns(l:Layout,p:Project,z:Zone):V[]{
 const walk=l.walks[z.decks.at(-1)!.key]
 return p.structure.columns&&walk?walk.columns.map(t=>({...sample(l.plan,z.part,t,wallLine(l,p,z),false),y:0})):[]
}
export const wallLine=(l:Layout,p:Project,z:Zone)=>shifted(z.back,Math.max(.3,p.facade.offset-.94)+(l.walks[z.decks.at(-1)!.key]?.setback??0))
