import {arc,edgeLerp,level,shifted,sample,type Edge,type Sample} from '../engine/plan'
import {builtRoof,enclosed,hasRoof,roofDepth,roofLeaves,type Zone} from '../engine/layout'
import {isCorner,segments} from '../model/project'
import {add,blend,mix,radial,shade,Sweep,Surface,up,V,type Tone} from './surface'
import {Parts,roofLift,type Context} from './types'
import {facadeLean} from './facade'

export function canopyRim({p,l}:Context,z:Zone){
 const roofY=l.roofY
 const taper=facadeLean(p,l,z,roofY)
 return level(shifted(z.back,p.facade.offset+taper+1.08),roofY)
}
export function roofSection(ctx:Context,z:Zone,t:number):Edge{
 const {p,l}=ctx,r=p.roof,edge=canopyRim(ctx,z)
 const depth=roofDepth(p,z)
 let lift=Math.tan(r.pitch*Math.PI/180)*depth
 if(r.kind==='Flat cantilever')lift=0
 const min=Math.min(0,l.maxSeatY+r.trussDepth+2-l.roofY)
 const arch=r.kind==='Curved'?depth*.17:r.kind==='Membrane'?depth*-.054:0
 let inner=shifted(edge,-depth,Math.max(min,lift))
 if(isCorner(z.part)){
 const next=l.zones[(segments.indexOf(z.part)+1)%8]
 const k=roofDepth(p,next)
 inner.d1=edge.d1-k;inner.y1=edge.y1+Math.max(min,r.kind==='Flat cantilever'?0:Math.tan(r.pitch*Math.PI/180)*k)
 }
 return shifted(edgeLerp(edge,inner,t),0,Math.sin(t*Math.PI)*arch)
}
function cap(ctx:Context,z:Zone,inner:Edge,top:Surface,steel:Surface,shadeA:Tone){
 const {p,l,q}=ctx,r=p.roof
 const dome=r.kind==='Dome'
 const n=Math.max(3,Math.round(arc(l.plan,z.part,inner).length/r.bay))
 const m=dome?16:3
 const focus=l.roofY+(dome?r.dome:2.6)
 const center=r.kind==='Oculus'?Math.max(3,l.plan.b*.73):0
 for(let i=0;i<n;i++){
 const a=sample(l.plan,z.part,i/n,inner,false),b=sample(l.plan,z.part,(i+1)/n,inner,false)
 const pointer=(s:Sample,t:number)=>{
 const scale=center/(Math.hypot(s.x,s.z)||1)
 const h=dome?Math.sin(t*Math.PI/2):t
 const xz=mix(s,V(s.x*scale,focus,s.z*scale),t)
 xz.y=(1-h)*s.y+focus*h
 return xz
 }
 for(let j=0;j<m;j++){
 const x=pointer(a,j/m),y=pointer(b,j/m),end=pointer(a,(j+1)/m),v=pointer(b,(j+1)/m)
 const color=(i+j)%2===0?shadeA:r.color
 if(j===m-1&&!center)top.tri(x,end,y,color)
 else top.quad(x,end,v,y,color)
 if(q&&i%2===0)steel.beam(up(x,-.3),up(end,-.3),.28,.45,r.steel)
 if(q&&j!==m-1)steel.beam(up(x,.04),up(y,.04),.06,.08,r.steel)
 if(j===m-1&&center)steel.beam(end,v,.38,.57,r.steel)
 }
 }
}
type Corner3=ReturnType<typeof V>
/** Keep the part of a panel where dir * x is at least (or at most) the limit. */
function clip(points:Corner3[],dir:number,limit:number,outside:boolean){
 const side=(p:Corner3)=>(outside?1:-1)*(dir*p.x-limit)
 return points.flatMap((p,i)=>{
 const q=points[(i+1)%points.length],a=side(p),b=side(q)
 const cut=(a<0)!==(b<0)?[mix(p,q,a/(a-b))]:[]
 return a>=0?[p,...cut]:cut
 })
}
/** Each half is a set of leaves that slide outward over the canopy and stack when open. */
function slidingRoof(ctx:Context,z:Zone,inner:Edge,top:Surface,steel:Surface,shadeA:Tone){
 const {p,l,q}=ctx,r=p.roof
 const half=Math.max(...l.zones.map(z=>Math.abs(sample(l.plan,z.part,.5,roofSection(ctx,z,1)).x)))
 const width=half/roofLeaves,n=Math.max(3,Math.round(arc(l.plan,z.part,inner).length/r.bay))
 const center=V(0,l.roofY+3.7,0)
 for(let i=0;i<n;i++){
 const a=sample(l.plan,z.part,i/n,inner,false),b=sample(l.plan,z.part,(i+1)/n,inner,false)
 const wedge=[V(a.x,a.y,a.z),center,V(b.x,b.y,b.z)]
 for(const dir of [-1,1])for(let leaf=0;leaf<roofLeaves;leaf++){
 const from=leaf*width,to=leaf===roofLeaves-1?half*2:from+width,slot=roofLeaves-1-leaf
 const panel=clip(clip(wedge,dir,from,true),dir,to,false)
 if(panel.length<3)continue
 const place=V(dir*r.opening*slot*width,.55+slot*.34,0)
 const at=panel.map(v=>add(v,place))
 for(let k=1;k<at.length-1;k++)top.tri(at[0],at[k],at[k+1],leaf%2?r.color:shadeA)
 for(const [k,v] of at.entries()){
 const next=at[(k+1)%at.length],x=dir*(v.x-place.x),y=dir*(next.x-place.x)
 const seam=[from,to].some(e=>Math.abs(x-e)<.01&&Math.abs(y-e)<.01)
 const rim=k===at.length-1||panel.length>3&&Math.abs(panel[k].y-inner.y0)<.01&&Math.abs(panel[(k+1)%panel.length].y-inner.y0)<.01
 if(seam)steel.beam(up(v,-.2),up(next,-.2),.34,.62,r.steel)
 else if(q&&rim)steel.beam(up(v,-.1),up(next,-.1),.2,.3,r.steel)
 }
 }
 }
}
export function roof(ctx:Context,z:Zone){
 const {p,l,q}=ctx,r=p.roof,part=z.part
 if(builtRoof(r.kind)||!hasRoof(p,z.side)||!z.decks.length||!roofDepth(p,z))return[]
 if(isCorner(part)&&r.kind==='Stand canopy')return[]
 const pieces=new Parts({target:'roof',layer:'roof',part,lift:roofLift(l)})
 const shell=new Sweep(l.plan,part,false),steel=new Sweep(l.plan,part,false),glow=new Sweep(l.plan,part,false)
 const outside=roofSection(ctx,z,0),inside=roofSection(ctx,z,1)
 const steelTone=r.steel,tone=r.color,gray=shade(tone,.85),trim=shade(steelTone,.68)
 const n=Math.max(1,Math.round(arc(l.plan,part,outside).length/r.bay))
 const truss=r.kind==='Trussed',cable=r.kind==='Cable',membrane=r.kind==='Membrane'
 const m=(r.kind==='Curved'||membrane)?8:1
 const gage=(truss?.23:.145)
 const lip=r.thickness
 const pane=p.roof.kind==='Stand canopy'?.02:0
 for(let j=0;j<m;j++){
 const a=roofSection(ctx,z,j/m),b=roofSection(ctx,z,(j+1)/m)
 shell.slab(b,a,lip,tone,pane,1-pane,.74)
 if(q&&m>1&&j%2===1)steel.trim(shifted(a,0,-lip-.045),.18,.13,steelTone)
 }
 if(q){
 const num=Math.max(2,Math.round(roofDepth(p,z)/4.8))
 for(let i=1;i<num;i++){
 const e=roofSection(ctx,z,i/num)
 steel.trim(shifted(e,0,-lip-.1),.16,.22,steelTone)
 if(q===2)shell.trim(shifted(e,0,.008),.049,.038,gray)
 }
 }
 steel.trim(shifted(outside,.07,-lip*.62),.21,lip+.15,gray)
 steel.trim(shifted(inside,-.08,-lip*.52),.24,lip+.1,tone)
 steel.trim(shifted(inside,.11,-lip-.14),.28,.28,trim)
 if(q)steel.trim(shifted(outside,-.32,.038),.29,.071,shade(steelTone,.65))
 const seams=q===2?Math.max(3,Math.round(r.bay/1.1)):q?3:1
 const bars=Math.max(2,Math.ceil(r.depth/(truss?2.6:4.8)))
 for(let i=0;i<=n*seams;i++){
 const f=pane+(1-2*pane)*i/(n*seams)
 const at=(s:number,off=0)=>up(shell.at(f,roofSection(ctx,z,s)),off)
 if(q){
 // Raised folded seams read at oblique viewing angles.
 for(let j=0;j<m;j++){
 const a=at(j/m,.065),b=at((j+1)/m,.065)
 shell.beam(a,b,i%seams===0?.18:.1,i%seams===0?.17:.12,i%seams===0?shade(tone,1.13):gray)
 }
 if(i%seams)continue
 }
 const depth=r.trussDepth
 const chord=(t:number)=>at(t,-lip-depth*(truss?.95:1-.55*t))
 const a=chord(0),b=chord(1)
 steel.beam(a,at(0,-lip),gage,gage,steelTone)
 steel.beam(a,b,gage+.055,gage+.07,steelTone)
 steel.beam(b,at(1,-lip),gage,gage,steelTone)
 const tip=shell.at(f,inside)
 if(q)for(let k=0;k<bars;k++){
 const t=k/bars,v=(k+1)/bars
 const c=mix(a,b,(t+v)*.5)
 steel.beam(at(t,-lip),c,gage,gage,steelTone)
 steel.beam(c,at(v,-lip),gage,gage,steelTone)
 if(truss)steel.beam(at(t,-lip),mix(a,b,t),gage*.75,gage*.75,trim)
 }
 if(i<n){
 const next=pane+(1-2*pane)*(i/seams+1)/n
 const other=shell.at(next,inside),neighbor=up(other,-lip-depth*(truss?.95:.45))
 steel.beam(b,neighbor,.18,.19,steelTone)
 if(q){
 steel.beam(b,up(other,-lip),.104,.105,steelTone)
 steel.beam(up(tip,-lip),neighbor,.104,.105,steelTone)
 }
 if(p.equipment.lights){
 const mid=mix(tip,other,.5)
 const origin={...tip,...mid}
 steel.bay(origin,r.bay*.58,.5,.44,'#555c5d',0,0,-lip-.39)
 if(q){
 for(let x=0;x<7;x++)glow.bay(origin,r.bay*.064,.35,.15,'#fffada',(x-3)*r.bay*.08,-.22,-lip-.43)
 }else glow.bay(origin,r.bay*.46,.26,.13,'#fffada',0,-.21,-lip-.43)
 }
 }
 if((cable||membrane)&&i/seams%3===0){
 const base=shell.at(f,outside),mast=radial(base,0,1,cable?9.5:3.2)
 steel.beam(radial(base,0,-.75,-depth),mast,.37,.37,steelTone)
 steel.beam(mast,tip,.096,.096,trim)
 steel.beam(mast,radial(base,0,1.55,-Math.max(4,base.y*.36)),.118,.118,trim)
 }
 }
 if(r.kind==='Retractable')slidingRoof(ctx,z,inside,shell,steel,blend(tone,'#647687',.144))
 else if(enclosed(p)||r.kind==='Oculus')cap(ctx,z,inside,shell,steel,blend(tone,'#647687',.144))
 pieces.emit(shell,'Canopy panels','roof')
 pieces.emit(steel,'Trusses and drainage','metal')
 pieces.emit(glow,'Bowl floodlighting','lamp',{layer:'lighting',cast:false})
 return pieces.list
}
