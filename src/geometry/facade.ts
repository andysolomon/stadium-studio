import {arc,gradeOf,level,point,shifted,sample,wallTop,type Sample} from '../engine/plan'
import {hasRoof,type Layout,type Zone} from '../engine/layout'
import {entryWalk} from '../engine/access'
import {besideTower,spirals} from '../engine/spirals'
import {randomAt,segments,type Project} from '../model/project'
import {Parts,type Context} from './types'
import {blend,Sweep,shade,radial,mix,up,type Tone} from './surface'

const tops=new WeakMap<Zone,number>()
/** The top of the highest concourse behind a stand's wall. */
export function occupiedTop(l:Layout,z:Zone){
 let top=tops.get(z)
 if(top===undefined){
 top=Math.max(0,...z.decks.map(d=>{const w=l.walks[d.key];return w&&(w.hosts||w.accessible)?w.floor+w.soffit.outer+.3:0}))
 tops.set(z,top)
 }
 return top
}
/** How far the facade stands in from its line at a height, or out from it. It is plumb beside the
 * occupied floors, clear of their rooms and shafts, and leans in only above them. A `wave` that
 * would press into those floors grows from nothing at their top. */
export function facadeLean(p:Project,l:Layout,z:Zone,y:number,wave=0){
 const a=p.facade,top=occupiedTop(l,z),over=Math.max(0,y-top)
 const ripple=wave>=0||!top?wave:wave*Math.min(1,over/4)
 return Math.max(-a.offset*.77,(a.taper<0?a.taper*over:a.taper*y)+ripple)
}
export const exteriorHeight=({p,l}:Context,z:Zone)=>l.plan.venue?.drawn?Math.max(1.5,...Array.from({length:9},(_,i)=>wallTop(l.plan,z.part,i/8)))-l.plan.venue.grade:hasRoof(p,z.side)?l.roofY-p.roof.thickness:Math.max(1.5,z.height+.96)
export function facadeSample(ctx:Context,z:Zone,t:number,y:number){
 const {p,l}=ctx,a=p.facade
 const style=p.stands[z.side].facadeStyle??a.style
 const height=exteriorHeight(ctx,z)
 const angle=(segments.indexOf(z.part)+t)*Math.PI/4
 const wave=style==='Wave'?Math.sin(angle*a.frequency+(y/height)*1.6)*a.wave:0
 const d=a.offset+facadeLean(p,l,z,y,wave)
 const edge=shifted(z.back,d+(l.walks[z.decks[0]?.key]?.setback??0))
 if(l.plan.survey){
 // Stand the measured wall on the street rather than on the sunken field.
 const base=gradeOf(l.plan)
 return {...point(l.plan,z.part,t,edge.d0+(edge.d1-edge.d0)*t),y:base+y/height*(l.plan.venue!.drawn?wallTop(l.plan,z.part,t)-base:Math.min(height,wallTop(l.plan,z.part,t))-base)}
 }
 return sample(l.plan,z.part,t,level(edge,y))
}
export function doorPositions(z:Zone,l:Layout){
 return entryWalk(l,z)?.gates??[]
}
function arch(s:Sweep,a:Sample,b:Sample,h:number,color:Tone){
 const half=Math.hypot(a.x-b.x,a.z-b.z)*.5
 const path=(f:number)=>up(mix(a,b,(1-Math.cos(f*Math.PI))*.5),Math.sin(Math.PI*f)*Math.min(half,h*.65)+h*.36)
 for(let i=0;i<10;i++){
 const v=path(i/10),w=path((i+1)/10)
 s.beam(v,w,.36,.28,color)
 s.quad(v,w,{...w,y:h},{...v,y:h},shade(color,.61))
 }
}
export function facade(ctx:Context,z:Zone){
 const {l,p,q}=ctx,part=z.part
 const a=p.facade,st=p.stands[z.side],style=st.facadeStyle??a.style
 if(!st.facade)return[]
 const out=new Parts({layer:'facade',target:'facade',part})
 const solid=new Sweep(l.plan,part),glass=new Sweep(l.plan,part),lamps=new Sweep(l.plan,part),entry=new Sweep(l.plan,part)
 const glow=new Sweep(l.plan,part)
 const light=style==='Luminous shell',wave=style==='Wave',fins=style==='Vertical fins'||wave,brick=style==='Masonry',frame=style==='Steel frame',wall=style==='Open concrete',perforated=style==='Perforated'
 const height=exteriorHeight(ctx,z),distance=arc(l.plan,part,shifted(z.back,a.offset)).length
 const base=brick&&a.color==='#e0ddd3'?'#9e6046':a.color
 const accent=brick?'#d6c1a1':a.accent
 const n=Math.max(1,Math.min(700,Math.round(distance/(brick||wall||frame?Math.max(a.spacing*2.5,3.5):a.spacing)*(q?1:.63))))
 const w=distance/n
 const layers=Math.max(1,Math.round(height/a.height))
 const at=(u:number,y:number)=>facadeSample(ctx,z,u,y)
 // No door or canopy stands under a ramp tower, and no barrier inside the wall where a shaft or its landing is.
 const towers=spirals(l),shafts=z.decks.flatMap(d=>l.walks[d.key]?.bays.filter(b=>b.band==='outer'&&!b.spiral&&(b.kind==='stair'||b.kind==='ramp'||b.kind==='escalator'||b.kind==='lift'))??[])
 // Nor over a concourse that lies a little under the street, where it would hang at head height.
 const street=gradeOf(l.plan),sunk=z.decks.some(d=>{const f=l.walks[d.key]?.floor;return f!==undefined&&f<street-.1&&f>street-3.3})
 const openings=doorPositions(z,l),door=Math.min(height*.74,Math.max(3.1,Math.min(5.2,a.height*1.07)))
 const glassTint=blend('#33404d',accent,.15),thickness=a.depth
 const threshold=Math.min(4.85,distance/Math.max(1,openings.length)*.32)
 const entrance=(t:number)=>openings.some(o=>Math.abs(o-t)*distance<threshold)
 const opacity=1-a.opening
 const bridges=z.decks.flatMap(d=>l.walks[d.key]?.bays.filter(b=>b.spiral)??[])
 for(let i=0;i<n;i++){
 const t=i/n,j=(i+1)/n,m=(i+.5)/n
 if(bridges.some(b=>t<b.to+.006&&j>b.from-.006))continue
 const portal=entrance(m)
 // Survey heights scale to the rim. Preserve the actual clear door
 // height above the street even when that street is well above the field.
 const span=l.plan.survey?Math.min(at(t,height).y,at(j,height).y)-street:height
 const y0=portal?Math.min(height,door*height/Math.max(.1,span)):.08
 if(y0>=height)continue
 const r=randomAt(p.seed+2,i)
 const pane=shade(glassTint,.6+r*.5)
 const trim=brick?accent:shade(base,.74+r*.32)
 const pillar=at(t,y0),upper=at(t,height)
 if(!wall&&!frame){
 const a1=at(j,y0),b1=at(j,height)
 const g0=radial(pillar,0,-.16),g1=radial(a1,0,-.16),g2=radial(b1,0,-.16),g3=radial(upper,0,-.16)
 if(!wave)glass.quad(g0,g3,g2,g1,pane)
 if(q&&height>3.6&&i%2===0){
 const h=door+.17+(height-door)*.37
 const a0=at(m,h)
 lamps.bay(a0,Math.min(w*.89,3.8),.11,.14,'#ffe1aa',0,-.24,0)
 }
 }
 if((!portal||!entrance(t-.25/n))&&!fins)solid.beam(pillar,upper,brick?.7:wall?.82:frame?.34:.15,brick?.9:frame?.36:wall?.8:.25,brick?base:trim)
 if(fins){
 const angle=(a.angle+(wave?18*Math.sin(m*Math.PI*2*a.frequency):0))*Math.PI/180
 const finWidth=Math.min(a.width,w*.94),extent=Math.max(.14,finWidth*(.14+opacity*.53))
 const dx=Math.sin(angle)*thickness*.5,dy=Math.cos(angle)*thickness*.5
 const count=wave?Math.min(layers,12):1
 for(let v=0;v<count;v++){
 const a0=at(m,y0+(height-y0)*v/count),a1=at(m,y0+(height-y0)*(v+1)/count)
 const x=radial(a0,-dx,.22-dy),y=radial(a0,dx,.22+dy),u=radial(a1,-dx,.22-dy),v1=radial(a1,dx,.22+dy)
 const ww=extent*.52
 const left0=radial(a0,-dx-ww,.22-dy),right0=radial(a0,dx+ww,.22+dy)
 const left1=radial(a1,-dx-ww,.22-dy),right1=radial(a1,dx+ww,.22+dy)
 const l0=radial(a0,dx-ww,.22+dy),l1=radial(a1,dx-ww,.22+dy)
 solid.quad(l0,l1,right1,right0,trim)
 solid.quad(left0,left1,l1,l0,shade(trim,.81))
 solid.quad(right0,right1,u,x,base)
 if(q){solid.quad(x,u,left1,left0,base);solid.quad(x,left0,l0,y,base);solid.quad(u,v1,l1,left1,base)}
 if(wave)glass.quad(radial(a0,-w*.49,-.12),radial(a1,-w*.49,-.12),radial(a1,w*.49,-.12),radial(a0,w*.49,-.12),pane)
 }
 }
 if(brick&&!portal)arch(solid,at(t,0),at(j,0),door,accent)
 if(q||perforated||brick||light||frame)for(let k=0;k<layers;k++){
 const bottom=height*k/layers,top=height*(k+1)/layers
 if(top<=y0+.06)continue
 const start=Math.max(y0,bottom)
 const a0=at(t,start),a1=at(j,start),b0=at(t,top),b1=at(j,top)
 if(brick&&bottom<door)continue
 if(frame){
 if(i%3===0)solid.beam(a0,b1,.17,.17,a.accent)
 if(i%3===0)solid.beam(b0,a1,.17,.17,a.accent)
 }else if(perforated){
 const cells=q===2?4:q?3:1
 for(let j=0;j<cells;j++){
 const mid=at(m,start+(j+.5)*(top-start)/cells)
 solid.bay(mid,w*.96,(top-start)/cells*(1-a.opening*.73),a.depth*.48,trim,0,.21,0,a.angle*.004)
 }
 }else if(brick){
 const p0=at(m,(start+top)*.5)
 solid.bay(p0,w*.99,(top-start)*.37,.58,shade(base,.96),0,0,(top-start)*.31)
 solid.bay(p0,w*.25,(top-start)*.7,.45,base,-w*.35,0,0)
 }else if(light){
 const color=blend(base,accent,(Math.sin((m*a.frequency+k/layers)*Math.PI*2)+1)*.43)
 solid.tri(a0,b0,b1,color);solid.tri(a0,b1,a1,shade(color,.81))
 lamps.beam(radial(b0,0,.055),radial(b1,0,.055),.08,.093,accent)
 }
 if(q&&!wall&&!frame&&!light&&!brick&&top-start>1.2&&p.equipment.lights){
 const panel=(top-start)*.55
 const bright=randomAt(p.seed+37*i,k)
 if(bright>.54||k===0||k===3){
 const lip=fins?-.115:-.105
 const offset=at(m,start+(top-start)*.53)
 const thickness=bright>.76?panel:Math.min(.84,panel*.68)
 const r0=radial(offset,w*.43,lip,-thickness/2),r1=radial(offset,-w*.43,lip,-thickness/2)
 glow.quad(r0,r1,up(r1,thickness),up(r0,thickness),shade(pane,1.7))
 }
 }
 if(k<layers-1||!fins){
 const size=wall?.45:frame?.32:fins?.105:.17
 solid.beam(b0,b1,size,size,wall?base:accent)
 }
 }
 }
 for(const t of openings){
 let m=at(t,0)
 // A drawn frontage can run obliquely to a radial line. Set the
 // canopy and posts square to its local face, clear of the stair behind.
 if(l.plan.venue?.drawn){
  const half=threshold/distance,lo=at(t-half,0),hi=at(t+half,0)
  const x=hi.x-lo.x,z=hi.z-lo.z,length=Math.hypot(x,z)
  if(length>.01){
   const hand=z*m.nx-x*m.nz<0?-1:1
   m={...m,nx:hand*z/length,nz:-hand*x/length}
  }
 }
 const width=threshold*2,reach=(width/2+.5)/distance,clear=!sunk&&!shafts.some(b=>t>b.from-reach&&t<b.to+reach)
 if(height<2.1||besideTower(towers,m))continue
 entry.bay(m,width+.8,.38,4,base,0,1.42,door)
 entry.bay(m,width+.62,.22,.22,accent,0,3.36,door-.16)
 for(const x of [-1,1])entry.bay(m,.38,door,.5,base,(width*.5-.1)*x,2.72,door/2)
 // Keep a clear central portal from paving to landing. The turnstiles
 // and their mullions are paired either side of this line.
 for(const j of [-2,-1,1,2]){
 if(Math.abs(j)*width*.158<1.27||Math.abs(j)*width*.185>width*.5-.25)continue
 entry.bay(m,.1,door-.41,.13,accent,width*j*.185,.1,(door-.41)/2)
 if(q){
 const x=width*j*.158
 if(clear)entry.bay(m,.86,.91,.23,accent,x,-1.3,.455)
 entry.bay(m,.34,.89,1.22,'#899299',x,1.12,.45)
 entry.bay(m,.37,.12,1.26,'#42474e',x,1.12,.92)
 lamps.bay(m,.16,.072,.04,'#8addae',x,1.76,.925)
 }
 }
 for(let j=0;j<3;j++)entry.bay(m,width+1.2+j*.24,.12,1.5+j*.5,shade(base,.83),0,3.36,-.04-j*.105)
 lamps.bay(m,width*.72,.09,.19,'#ffe4b2',0,2.68,door-.25)
 }
 out.emit(solid,'Facade · '+style,'facade')
 out.emit(glass,'Exterior glazing','glass',{cast:false})
 out.emit(glow,'Lit bays','window',{cast:false})
 out.emit(lamps,'Facade lighting','lamp',{cast:false})
 out.emit(entry,'Entry canopies')
 return out.list
}
