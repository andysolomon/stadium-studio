import {gradeOf} from '../engine/plan'
import {cast,rayPoint} from '../engine/form'
import {Parts,roofLift,type Context} from './types'
import {Surface,V,blend,mix,shade,up,type V as Vec} from './surface'

const turn=Math.PI*2
/** The roof drawn in the Shape view: one skin from the opening to the edge, with its steel and the columns that carry it. */
export function sculptedRoof(ctx:Context){
 const {p,l,q}=ctx,r=p.roof,roof=l.plan.venue?.drawn?.roof
 if(!roof||r.kind!=='Freeform')return[]
 const skin=new Surface(),steel=new Surface(),film=new Surface(),lamps=new Surface()
 const {center,cover,thickness:deep}=roof,n=q?144:96,rings=q?14:9
 const tone=blend(r.color,'#647687',.1),under=shade(r.color,.74),trim=shade(r.steel,.72)
 const spoke=(i:number)=>{
 const a=i*turn/n,c=Math.cos(a),s=Math.sin(a),{inner,outer}=roof.reach(a)
 return{inner,outer,at:(d:number,drop=0)=>{const x=center.x+c*d,z=center.z+s*d;return V(x,roof.height(x,z)-drop,z)}}
 }
 const spokes=Array.from({length:n},(_,i)=>spoke(i))
 const on=(i:number,t:number,drop=0)=>{const s=spokes[(i+n)%n];return s.at(s.inner+(s.outer-s.inner)*t,drop)}
 const within=(i:number,t:number,drop=0)=>{const s=spokes[(i+n)%n];return s.at(s.inner*t,drop)}
 // Work out every point once. The surface costs far more than the panels.
 const grid=spokes.map((_,i)=>Array.from({length:rings+1},(_,j)=>on(i,j/rings)))
 for(let i=0;i<n;i++){
 const a=grid[i],b=grid[(i+1)%n]
 for(let j=0;j<rings;j++){
 skin.quad(a[j],a[j+1],b[j+1],b[j],(Math.floor(i/3)+j)%2?tone:r.color)
 skin.quad(up(b[j],-deep),up(b[j+1],-deep),up(a[j+1],-deep),up(a[j],-deep),under)
 }
 // The edge is deeper than the roof behind it, and the opening has a ring beam.
 skin.quad(up(a[rings],.25),up(a[rings],-deep-1.1),up(b[rings],-deep-1.1),up(b[rings],.25),shade(r.color,.9))
 steel.beam(up(a[0],-.3),up(b[0],-.3),1.1,deep+1.1,r.steel)
 if(q)for(let j=2;j<rings;j+=3)steel.beam(up(a[j],-deep-.35),up(b[j],-deep-.35),.3,.55,trim)
 }
 const bays=q?48:24,step=n/bays
 for(let i=0;i<n;i+=step)for(let j=0;j<rings;j++)steel.beam(up(grid[i][j],-deep-.45),up(grid[i][j+1],-deep-.45),.38,.85,r.steel)
 if(cover!=='Open'){
 const k=q?7:4,to=cover==='Film'?film:skin,hub=within(0,0)
 const inside=spokes.map((_,i)=>Array.from({length:k+1},(_,j)=>j?j===k?grid[i][0]:within(i,j/k):hub))
 for(let i=0;i<n;i++){
 const a=inside[i],b=inside[(i+1)%n]
 for(let j=0;j<k;j++){
 const color=cover==='Film'?'#dbe9ee':(Math.floor(i/3)+j)%2?tone:r.color
 if(j)to.quad(a[j],a[j+1],b[j+1],b[j],color);else to.tri(hub,a[1],b[1],color)
 if(j&&i%step===0)steel.beam(up(a[j],-.25),up(a[j+1],-.25),.24,.4,r.steel)
 if(q&&j)steel.beam(up(a[j],-.2),up(b[j],-.2),.16,.22,r.steel)
 }
 }
 }
 // Columns stand on the wall, or on the ground where the roof reaches past it.
 const venue=l.plan.venue!,ground=gradeOf(l.plan),posts=q?36:24
 const path=Array.from({length:120},(_,i)=>{const v=rayPoint(venue.a,venue.b,i*turn/120,venue.outer[i*3]);return{e:-v.z,s:v.x,h:venue.wall[i*3]}})
 for(let i=0;i<posts;i++){
 const s=spoke((i+.5)*n/posts),head=s.at(s.outer-Math.min(6,(s.outer-s.inner)*.2),deep+.8)
 const dist=Math.hypot(head.x,head.z)||1,dx=head.x/dist,dz=head.z/dist,hit=cast(path,0,0,-dz,dx)
 const beyond=!hit||dist>hit.r+5
 const base:Vec=beyond?V(head.x,ground-.2,head.z):V(dx*(hit.r-.7),Math.max(ground,hit.h-1.2),dz*(hit.r-.7))
 if(head.y-base.y<1.2)continue
 if(beyond){
 const side=V(-dz,0,dx),w=Math.min(5,(head.y-base.y)*.16)
 for(const k of [-1,1])steel.rod(base,V(head.x+side.x*k*w,head.y,head.z+side.z*k*w),.62,shade(r.color,.97),q?8:5,.42)
 }else steel.beam(base,head,.6,.9,r.steel)
 }
 if(p.equipment.lights)for(let i=0;i<n;i+=q?3:6){
 const a=within(i,1.01,deep+.95),b=within(i+1,1.01,deep+.95)
 lamps.beam(mix(a,b,.15),mix(a,b,.85),.55,.28,'#fffada')
 }
 const out=new Parts({target:'roof',layer:'roof',lift:roofLift(l)})
 out.emit(skin,'Roof skin','roof');out.emit(steel,'Roof framing','metal')
 out.emit(film,'Clear roof film','glass',{cast:false});out.emit(lamps,'Roof floodlighting','lamp',{layer:'lighting',cast:false})
 return out.list
}
