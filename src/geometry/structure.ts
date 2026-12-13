import {arc,edgeLerp,flat,level,rowLimit,sample,shifted,wallTop,type Sample} from '../engine/plan'
import type {Zone,Deck} from '../engine/layout'
import {builtRoof,hasRoof,topEdge} from '../engine/layout'
import {Frame,drawBay,drawRoom,well} from './interiors'
import {isCorner} from '../model/project'
import {radial,shade,Sweep,up,mix} from './surface'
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

export function concourse(ctx:Context,d:Deck){
 const {p,l,q}=ctx,part=d.part,w=l.walks[d.key],s=new Sweep(l.plan,part),glow=new Sweep(l.plan,part),glass=new Sweep(l.plan,part),metal=new Sweep(l.plan,part)
 const parts=new Parts({part,target:'concourse',layer:'concourse',level:d.level,lift:tierLift(d.level)+.22})
 const concrete=p.structure.concrete,steel=p.structure.steel,floor=shade(concrete,.86)
 // Stairs, ramps and escalators on the outer wall open the floor they leave.
 const wells=q?w.bays.filter(b=>b.band==='outer'&&well(b)):[]
 if(w.floor>.05||w.accessible){
 if(wells.length){
 const lip=edgeLerp(w.outer,w.inner,Math.min(.9,Math.max(...wells.map(b=>b.depth))/w.width))
 s.slab(w.inner,lip,.28,floor)
 let t=0
 for(const [from,to] of wells.map(b=>well(b)!).sort((a,b)=>a[0]-b[0])){
 if(from>t)s.slab(lip,w.outer,.28,floor,t,from)
 t=Math.max(t,to)
 }
 if(t<1)s.slab(lip,w.outer,.28,floor,t,1)
 }else s.slab(w.inner,w.outer,.28,floor)
 // Where the route runs under the seats, the floor goes in with it.
 if(w.apron<0)s.slab(shifted(w.inner,w.apron),shifted(w.inner,Math.min(0,w.apron+w.aisle)),.28,floor)
 s.trim(shifted(w.outer,0,-.27),.42,.46,concrete)
 if(w.floor>.1){
 s.trim(shifted(w.outer,0,.94),.08,.07,steel)
 s.band(w.outer,shifted(w.outer,0,.59),shade(concrete,.91))
 }
 }
 if(w.hosts&&q){
 const info=l.plan.parts.find(a=>a.key===part)!,curved=l.plan.ellipse||info.corner&&info.type==='Rounded'
 const pens={s,glass,glow,steel:metal},tones={concrete,steel,brand:p.equipment.brand},code=l.interiors?.brief.codes.egress??'Green Guide'
 for(const bay of w.bays){
 // A low measured wall leaves no height for a room against it.
 if(bay.band==='outer'&&wallTop(l.plan,part,bay.at)-w.floor<2.2)continue
 const frame=bay.band==='outer'?new Frame(s,w.outer,bay.from,bay.to,bay.width,1,-bay.depth,curved):new Frame(s,w.inner,bay.from,bay.to,bay.width,-1,w.apron,curved)
 drawBay(frame,pens,bay,q,tones,code)
 }
 }
 if(w.accessible&&q){
 const ceiling=Math.min(p.concourse.height-.45,Math.max(2.5,d.back.y0-w.floor-.66)),out=w.apron+w.aisle/2
 // Lights and signs hang over the middle of the walking route.
 for(const [i,t] of w.columns.entries()){
 const m=s.at(t,w.inner)
 glow.bay(m,1.9,.08,.23,'#ffe7bb',0,out,ceiling-.22)
 if(p.concourse.signs&&i%3===0){
 s.bay(m,1.95,.55,.08,'#394853',0,out,ceiling-.65)
 glow.bay(m,1.12,.08,.11,'#fff6db',-.07,out,ceiling-.65)
 }
 if(p.concourse.furniture&&q===2&&i%2&&w.aisle>3)metal.bay(m,.44,.85,.44,'#343c41',1.2,out+w.aisle/2-.4,.425)
 }
 }
 parts.emit(s,'Public concourse')
 parts.emit(glass,'Concourse glazing','glass',{cast:false})
 parts.emit(metal,'Stairs, rails and counters','metal')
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
 const metal=new Sweep(l.plan,part),rooms=isCorner(part)?undefined:l.interiors?.rooms[part]
 /** What a suite holds behind its glass, and its seats on the balcony. */
 const fitOut=(at:Sample,w:number)=>{
 if(isCorner(part)||!a.detail)return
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
 const wall=(u:number)=>{
 const r=s.at(u,floor)
 s.bay(r,.18,height,.21,trim,0,0,height/2)
 s.bay(r,.13,height,a.depth,shade(concrete,.83),0,a.depth*.5,height*.5)
 }
 if(q&&rooms){
 // Suites, lounges, press and broadcast rooms in the order the interior plan gives them.
 const pens={s,glass,glow:lit,steel:metal},tones={concrete,steel:p.structure.steel,brand:p.equipment.brand},inside=rooms.filter(r=>r.kind!=='camera')
 for(const [i,r] of rooms.entries()){
 const frame=new Frame(s,floor,r.from,r.to,r.width,1,0,!!l.plan.ellipse)
 if(r.kind==='camera'){drawRoom(frame,pens,r,a.depth,height,q,tones,a.balcony);continue}
 const at=s.at((r.from+r.to)/2,floor),w=r.width
 wall(r.from)
 if(r===inside.at(-1)||Math.abs((rooms[i+1]?.from??2)-r.to)>1e-6)wall(r.to)
 if(r.kind==='suite'){
 s.bay(at,.08,height,.15,dark,0,0,height/2)
 lit.bay(at,w*.68,.08,.22,'#ffe6b0',0,a.depth*.42,height-.31)
 fitOut(at,w)
 }else{
 if(r.kind==='lounge'||r.kind==='press')lit.bay(at,w*.8,.08,.22,'#ffe6b0',0,a.depth*.42,height-.31)
 drawRoom(frame,pens,r,a.depth,height,q,tones,a.balcony)
 }
 }
 }else if(q)for(let i=0;i<=n;i++){
 const u=margin+span*i/Math.max(n,1)
 const r=s.at(u,floor)
 s.bay(r,.18,height,.21,trim,0,0,height/2)
 if(!i)continue
 const at=s.at(u-span/n/2,floor),w=length*span/n
 s.bay(at,.08,height,.15,dark,0,0,height/2)
 s.bay(at,.13,height,a.depth,shade(concrete,.83),w*.5,a.depth*.5,height*.5)
 lit.bay(at,w*.68,.08,.22,'#ffe6b0',0,a.depth*.42,height-.31)
 fitOut(at,w)
 }
 parts.emit(s,'Hospitality suites')
 parts.emit(glass,'Suite glazing','glass',{cast:false})
 parts.emit(metal,'Camera platform and fittings','metal')
 parts.emit(lit,'Hospitality lighting','lamp',{cast:false})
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
 const width=g.rooms.reduce((n,r)=>n+r.width,0),all=new Frame(s,edge,g.rooms[0].from,g.rooms.at(-1)!.to,width,1,0,curved)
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
  const f=new Frame(s,edge,r.from,r.to,r.width,1,0,curved),w=r.width
  f.box(s,-w/2,depth/2,0,.13,depth,h,shade(concrete,.83))
  if(i===g.rooms.length-1)f.box(s,w/2,depth/2,0,.13,depth,h,shade(concrete,.83))
  if(r.kind==='camera'){
   // Open to the pitch, with a rail at the front edge.
   f.run(glass,-w/2,w/2,.04,0,.04,1.05,'#849799');f.run(metal,-w/2,w/2,.04,1.05,.08,.06,steel)
   drawRoom(new Frame(s,edge,r.from,r.to,w,1,2.4,curved),pens,r,depth,h,q,tones,2)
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

