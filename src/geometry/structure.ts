import {arc,edgeLerp,flat,level,rowLimit,sample,shifted,wallTop,type Sample} from '../engine/plan'
import type {Zone,Deck} from '../engine/layout'
import {builtRoof,hasRoof,topEdge} from '../engine/layout'
import type {Bay,Walkway} from '../engine/circulation'
import {isCorner} from '../model/project'
import {radial,shade,Sweep,Surface,up,mix,type Tone} from './surface'
import {Parts,tierLift,type Context} from './types'

export function frame(ctx:Context,z:Zone){
 const {p,l,q}=ctx,k=p.structure,part=z.part
 const parts=new Parts({layer:'structure',target:'structure',part})
 const light=k.style==='Lightweight',steel=k.style==='Exposed steel'||light
 const width=light?.21:k.style==='Heavy frame'?1.05:steel?.38:.72
 const main=steel?k.steel:k.concrete,secondary=k.style==='Reinforced concrete'?k.concrete:k.steel
 const cols=new Sweep(l.plan,part)
 const outer=shifted(z.back,Math.max(.3,p.facade.offset-.94))
 // Under a drawn roof the wall alone says how tall the columns are.
 const canopy=hasRoof(p,z.side)&&!builtRoof(p.roof.kind)
 const height=l.plan.venue?.drawn&&!canopy?200:hasRoof(p,z.side)?l.roofY-p.roof.trussDepth:Math.max(z.height+.1,.6)
 const last=z.decks.at(-1)!
 const walk=l.walks[last.key]
 if(k.columns){
 for(const [i,t] of walk.columns.entries()){
 const at=cols.at(t,outer),base={...at,y:.06},tall=canopy?height:Math.min(height,wallTop(l.plan,part,t)-.3),top=radial(base,0,Math.min(0,p.facade.taper*(l.plan.venue?.drawn?tall:height)*.64),tall)
 cols.beam(base,top,width,width,main)
 if(!q)continue
 cols.bay(base,width*1.76,.48,width*1.8,main,0,0,.24)
 if(k.bracing&&i+1<walk.columns.length&&(i%3===1||steel)&&height>6&&!l.plan.survey){
 const end=cols.at(walk.columns[i+1],level(outer,.2))
 const bottom=height*.48
 const c=radial(end,0,Math.min(0,p.facade.taper*height*.64),height)
 cols.beam(mix(base,top,.48),c,width*.28,width*.28,secondary)
 if(!light)cols.beam(radial(end,0,0,bottom),top,width*.28,width*.28,secondary)
 }
 }
 }
 if(hasRoof(p,z.side)&&!l.plan.survey)cols.trim(level(shifted(outer,Math.min(0,p.facade.taper*height*.64)),height),width*1.55,width,main)
 for(const d of z.decks){
 const beams=new Sweep(l.plan,part),w=l.walks[d.key],t=d.config
 const a=shifted(d.front,0,-t.thickness-.46),b=shifted(d.back,0,-t.thickness-.24)
 const rear=shifted(b,t.rear)
 const n=Math.max(1,Math.round(arc(l.plan,part,b).length/k.bay))
 const gate=(u:number)=>w.portals.some(([from,to])=>u>from-.005&&u<to+.005)
 for(let i=0;i<=n;i++){
 const f=(.06+(n-.12)*i/n)
 const u=f/n
 if(gate(u))continue
 if(d.cut&&rowLimit(l.plan,part,u)<d.front.d0+1.5)continue
 const front=beams.at(u,a),back=d.cut?up(topEdge(l.plan,d,u),-t.thickness-.24):beams.at(u,b),end=beams.at(u,rear)
 const abut=beams.at(u,level(outer,Math.max(.2,back.y-.28)))
 const mid=mix(front,back,d.level?.52:.68)
 beams.beam(front,back,width*1.04,width*1.54,main)
 if(!d.cut)beams.beam(back,end,width*1.04,width*1.49,main)
 if(k.columns){
 const legs=d.level?cols:beams
 const start={...mid,y:.08}
 legs.beam(start,mid,width,width,main)
 if(q&&k.bracing&&mid.y>4){
 const node=mix(start,mid,.68)
 legs.beam(node,mix(front,back,.27),width*.66,width*.76,secondary)
 legs.beam(node,back,width*.66,width*.76,secondary)
 }
 }
 if(q&&!d.cut&&!l.plan.survey)cols.beam(end,abut,width,width,main)
 }
 beams.trim(edgeLerp(a,b,.68),.5,width,secondary)
 if(t.rear>.05&&!d.cut)beams.slab(d.back,shifted(d.back,t.rear),t.thickness,k.concrete)
 parts.emit(beams,`Tier ${d.level+1} rakers and landing`,'stone',{level:d.level,lift:tierLift(d.level)})
 }
 parts.emit(cols,'Columns and transfers')
 return parts.list
}

function circulation(s:Surface,lights:Surface,at:Sample,bay:Bay,w:Walkway,steel:Tone,white:Tone,q:number){
 const rise=w.floor-w.previous,run=bay.width-1.6
 const lift=bay.kind==='Lifts',escalator=bay.kind==='Escalators',ramp=bay.kind==='Ramps'
 if(rise<=.1)return
 // Switch back at every landing. Top and bottom landings meet the floor plate.
 if(lift){
 s.bay(at,2.86,rise+2.8,2.64,'#475762',0,-.65,(2.8-rise)/2)
 for(const side of [-1,1])s.bay(at,.15,rise+2.9,.19,white,side*1.46,.7,(2.9-rise)/2)
 for(const y of [-rise,0]){
 for(const sign of [-1,1])s.bay(at,.72,2.22,.08,steel,.38*sign,-2,y+1.11)
 lights.bay(at,.5,.14,.09,'#fff5cc',0,-2,y+2.41)
 }
 return
 }
 const flights=Math.max(1,Math.ceil(rise/(run*(ramp?.19:escalator?.56:.52))))
 const dh=rise/flights
 for(let j=0;j<flights;j++){
 const sign=j%2?1:-1,y=-rise+dh*j,out=(j%2?-.92:-2.57)
 const start=radial(at,sign*run/2,out,y),end=radial(at,-sign*run/2,out,y+dh)
 s.beam(up(start,-.15),up(end,-.15),1.51,.27,escalator?steel:white)
 if(!ramp&&q){
 const n=Math.max(2,Math.ceil(dh/.188))
 for(let i=0;i<n;i++)s.bay(at,run/n+.015,dh/n+.03,1.5,escalator?'#656867':white,sign*run*(.5-(i+.5)/n),out,y+(i+.48)*dh/n)
 }
 for(const side of [-.78,.78]){
 const a=radial(at,sign*run/2,out+side,y),b=radial(at,-sign*run/2,out+side,y+dh)
 s.beam(up(a,.92),up(b,.92),.066,.085,steel)
 if(escalator)s.beam(up(a,.44),up(b,.44),.07,.76,'#97b8c4')
 if(q)for(let i=0;i<=4;i++){const f=mix(a,b,i/4);s.beam(f,up(f,.92),.054,.054,steel)}
 }
 s.bay(at,.78,.18,3.23,white,-sign*(run/2+.39),-1.75,y+dh-.09)
 }
}
function vendor(s:Surface,lights:Surface,at:Sample,b:Bay,p:Context['p'],q:number,h:number){
 const store=b.kind==='Shop',bath=b.kind==='WC'
 const dark=bath?'#486271':store?p.equipment.brand:'#995536',w=b.width-.2
 s.bay(at,w,h,2.05,'#76736c',0,1,h/2)
 s.bay(at,w-.22,h*.72,.1,bath?'#293036':'#4e443d',0,2.05,h*.39)
 if(!bath)s.bay(at,w-.22,.95,.68,'#c2bbb2',0,2.3,.47)
 s.bay(at,w,.62,.22,dark,0,2.15,h-.31)
 if(p.concourse.signs){
 lights.bay(at,w*.54,.08,.08,'#ffedbe',0,2.28,h-.3)
 if(bath)s.bay(at,.18,2,.13,'#c9cbcb',0,2.12,1)
 }
 if(q){
 lights.bay(at,w*.8,.1,.16,'#fff2ce',0,2.31,h-.68)
 if(!bath)for(let i=-1;i<2;i++){
 s.bay(at,.61,.42,.08,'#d7c1a2',i*(w-.45)/3,2.18,h-.985)
 s.bay(at,.46,.21,.28,steelTone,i*(w-.45)/3,2.42,1.06)
 }
 if(p.concourse.furniture&&q===2){
 s.bay(at,.44,.85,.44,steelTone,w*.51,2.84,.425)
 s.bay(at,.4,.36,.4,'#ddd2be',-w*.25,3.62,.18)
 }
 }
}
const steelTone='#343c41'
export function concourse(ctx:Context,d:Deck){
 const {p,l,q}=ctx,part=d.part,w=l.walks[d.key],s=new Sweep(l.plan,part),glow=new Sweep(l.plan,part)
 const parts=new Parts({part,target:'concourse',layer:'concourse',level:d.level,lift:tierLift(d.level)+.22})
 const concrete=p.structure.concrete,steel=p.structure.steel
 if(w.floor>.05||w.accessible){
 s.slab(w.inner,w.outer,.28,shade(concrete,.86))
 s.trim(shifted(w.outer,0,-.27),.42,.46,concrete)
 if(w.floor>.1){
 s.trim(shifted(w.outer,0,.94),.08,.07,steel)
 s.band(w.outer,shifted(w.outer,0,.59),shade(concrete,.91))
 }
 }
 if(w.accessible&&q){
 const ceiling=Math.min(p.concourse.height-.45,Math.max(2.5,d.back.y0-w.floor-.66))
 for(const bay of w.bays){
 if(['Shop','Food','WC'].includes(bay.kind))vendor(s,glow,s.at(bay.at,w.inner),bay,p,q,Math.min(3.3,ceiling-.1))
 else circulation(s,glow,s.at(bay.at,w.outer),bay,w,steel,concrete,q)
 }
 for(const [i,t] of w.columns.entries()){
 const m=s.at(t,edgeLerp(w.inner,w.outer,.65))
 glow.bay(m,1.9,.08,.23,'#ffe7bb',0,0,ceiling-.22)
 if(p.concourse.signs&&i%3===0){
 s.bay(m,1.95,.55,.08,'#394853',0,0,ceiling-.65)
 glow.bay(m,1.12,.08,.11,'#fff6db',-.07,0,ceiling-.65)
 }
 }
 }
 parts.emit(s,'Public concourse')
 parts.emit(glow,'Concourse lighting and wayfinding','lamp',{cast:false})
 return parts.list
}
export function suites(ctx:Context,z:Zone){
 const {l,p,q}=ctx,part=z.part,a=p.suites
 const deck=z.decks[a.location],next=z.decks[a.location+1]
 if(!a.enabled||!p.stands[z.side].suites||!deck||!next)return[]
 const parts=new Parts({part,target:'suites',layer:'suites',level:a.location,lift:tierLift(a.location)+.67})
 const s=new Sweep(l.plan,part),glass=new Sweep(l.plan,part),lit=new Sweep(l.plan,part)
 const floor=shifted(deck.back,Math.max(.1,deck.config.rear-.76),.02)
 const height=Math.max(2.3,Math.min(a.height,next.front.y0-next.config.thickness-floor.y0-.15))
 const ceiling=shifted(floor,0,height),end=shifted(floor,a.depth)
 const concrete=p.structure.concrete,dark='#3b4143',trim='#9ea2a0'
 s.slab(floor,end,.36,concrete)
 s.slab(ceiling,shifted(end,0,height),.22,concrete)
 s.band(end,shifted(end,0,height),dark)
 // A low drawn wall can leave the back of the suites in the open.
 if(l.plan.venue?.drawn)s.band(shifted(end,.07),shifted(end,.07,height),concrete)
 if(a.balcony>.05){
 const nose=shifted(floor,-a.balcony)
 s.slab(nose,floor,.21,concrete)
 glass.band(nose,shifted(nose,0,.89),'#849799')
 s.trim(shifted(nose,0,.96),.08,.08,trim)
 }
 const length=arc(l.plan,part,floor).length
 const n=isCorner(part)?Math.max(1,Math.round(length/6)):z.suites
 const span=Math.min(1,n*a.width/length),margin=(1-span)*.5
 const h=height*a.glass
 glass.band(shifted(floor,0,(height-h)*.38),shifted(floor,0,height-(height-h)*.62),'#6e8490')
 s.band(floor,shifted(floor,0,(height-h)*.38),trim)
 s.band(shifted(floor,0,height-(height-h)*.62),ceiling,dark)
 if(q)for(let i=0;i<=n;i++){
 const u=margin+span*i/Math.max(n,1)
 const r=s.at(u,floor)
 s.bay(r,.18,height,.21,trim,0,0,height/2)
 if(!i)continue
 const at=s.at(u-span/n/2,floor),w=length*span/n
 s.bay(at,.08,height,.15,dark,0,0,height/2)
 s.bay(at,.13,height,a.depth,shade(concrete,.83),w*.5,a.depth*.5,height*.5)
 lit.bay(at,w*.68,.08,.22,'#ffe6b0',0,a.depth*.42,height-.31)
 if(isCorner(part)||!a.detail)continue
 s.bay(at,1.04,2.25,.13,'#6c5544',-w*.27,a.depth-.13,1.125)
 s.bay(at,w*.61,1,.57,'#c7ae8c',0,1,.5)
 if(q===2){
 for(const side of [-1,1]){
 s.bay(at,1.5,.46,.78,'#d7bd99',w*.23*side,a.depth*.65,.23)
 s.bay(at,1.5,.53,.18,'#b69473',w*.23*side,a.depth*.65+.35,.67)
 }
 }
 const count=Math.min(a.seats,Math.floor(w/.57))
 if(a.balcony>.89)for(let j=0;j<count;j++){
 const x=(j-(count-1)/2)*.55
 s.bay(at,.49,.5,.4,p.equipment.brand,x,-.64,.26)
 s.bay(at,.49,.51,.12,p.equipment.brand,x,-.48,.72)
 }
 }
 parts.emit(s,'Hospitality suites')
 parts.emit(glass,'Suite glazing','glass',{cast:false})
 parts.emit(lit,'Hospitality lighting','lamp',{cast:false})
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

