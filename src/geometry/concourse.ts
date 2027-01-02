/**
 * A concourse as a building: a floor with its finishes, a wall along each side that the rooms open through, a ceiling
 * with its services and lights, the ways in from outside, the ways through to the seats, and signs to find them by.
 * How each of those is made is the venue's look: bare concrete or paint, murals or framed art, terrazzo or paving.
 *
 * Rooms are set out in metres from the walkway's two edges, so everything here is too. `near` is the line of room
 * fronts on the pitch side of the route and `deep` the depth of the band of rooms against the outer wall.
 */
import type {Deck} from '../engine/layout'
import {type Band,type Bay,type Walkway,gateWidth,roomHeight,teamWays,well} from '../engine/circulation'
import {gaps,galleryEntry,walkFace,walkStation,walkHeight,walkClearance} from '../engine/walk-section'
import {access} from './access'
import {gateLink,stepLimit} from '../engine/access'
import {footRoom,shaftFront} from './stairs'
import {walkFloor,walkStrip} from './walk-floor'
import {gallery} from './gallery'
import {arc,atDistance,distanceAt,gradeOf,shifted,wallTop} from '../engine/plan'
import type {Look} from '../interiors/look'
import {gatesBefore,lookOf,sectionNumber} from './naming'
import {ceiling} from './ceiling'
import {Frame,bayFrame,baySite,drawBay,walkFrame,type Pens,type Tones} from './interiors'
import {Cladding,floorSkin,wallSkin} from './skins'
import {posts,wallColumns} from './frames'
import {flareOf} from './tunnels'
import {wayMargin} from './walkout'
import {gateSigns} from './signage'
import {Lights,Sweep,blend,shade,type Tone} from './surface'
import {Parts,tierLift,type Context,type Detail,type Part} from './types'

const timber='#6d4c34',steelDark='#2a2f33',rail='#8b9296'
export {gaps} from '../engine/walk-section'
/** Where signs hang across a route of this length, as fractions along it: one about every 24 m. */
export function hungSigns(length:number){
 const n=Math.max(1,Math.round(length/24)),w=length-12
 return Array.from({length:n},(_,i)=>.5+(-w/2+w*(i+.5)/n)/length)
}
const vertical=(b:Bay)=>b.kind==='stair'||b.kind==='ramp'||b.kind==='escalator'||b.kind==='lift'

/** A blank length of wall between two rooms, faced as the venue's walls are, and what a concourse keeps on its walls. */
function wall(f:Frame,pen:Pens,h:number,k:Look,q:Detail,n:number,bendy:boolean,furnish:boolean){
 const {s,steel}=pen,w=f.width,art=k.graphics==='Street art',skin=wallSkin[k.walls],pale=blend(k.wall,'#f3efe6',.55)
 f.run(s,-w/2,w/2,.12,0,.2,h,art?'#ecebe6':k.wall)
 if(art)f.clad(pen,'paint',-w/2,w/2,-.002,0,h,'#ecebe6')
 else if(k.walls==='Timber'||k.walls==='Metal'){
  // Slats and sheet stop a little over the rooms, under plain wall.
  const stop=Math.min(h,roomHeight+.1)
  f.clad(pen,skin,-w/2,w/2,-.004,.12,stop,k.wall);if(h>stop)f.clad(pen,'paint',-w/2,w/2,-.002,stop,h,k.walls==='Metal'?'#4a5055':'#ece6da')
  f.run(s,-w/2,w/2,-.014,stop-.05,.035,.06,k.walls==='Metal'?k.accent:'#5d4330')
 }else f.clad(pen,skin,-w/2,w/2,-.002,0,h,k.wall)
 if(k.walls==='Painted'&&!art){f.run(s,-w/2,w/2,-.012,.12,.03,.98,k.dado);f.run(s,-w/2,w/2,-.016,1.1,.035,.08,k.accent)}
 else if(k.walls==='Tile'&&!art){f.clad(pen,'tile',-w/2,w/2,-.008,.12,.9,shade(k.accent,.85));f.run(s,-w/2,w/2,-.014,.9,.03,.05,k.second);f.run(s,-w/2,w/2,-.014,2.2,.03,.12,k.accent)}
 else if(k.walls==='Brick'&&!art){f.run(s,-w/2,w/2,-.016,1.05,.04,.09,pale);if(h>3)f.run(s,-w/2,w/2,-.016,2.7,.04,.09,pale)}
 f.run(s,-w/2,w/2,-.02,0,.04,.12,'#3a3f43')
 if(!q)return
 const top=Math.min(1.75,h-1.5)
 if(art){
  // Murals the height of the wall, end to end along it.
  if(w>=4&&h>2.2){
   // A wall shorter than a mural shows part of one, at its true shape.
   const tall=Math.min(h-.32,3.3),whole=tall*4,count=Math.max(1,Math.round((w-.6)/whole)),each=(w-.6)/count,show=Math.min(1,each/whole)
   for(let i=0;i<count;i++)f.panel(pen,'mural:'+(n+i)%3,-w/2+.3+each*i,-w/2+.3+each*(i+1),-.014,.16,tall,(n*.37+i*.21)%1*(1-show),show)
  }
 }else if(k.graphics==='Art'){
  // Framed works from the venue's collection, a few paces apart.
  if(w>=2.4&&top>.7)for(const [i,u] of f.along(Math.min(8,Math.floor((w-.8)/2.6)),.8).entries())f.sign(pen,'art:'+(n+i)%4,u,-.014,1.22,Math.min(1.3,top+.12))
 }else if(w>=9&&top>.9)f.sign(pen,'mural:'+n%3,0,-.014,1.32,top,bendy?5:Math.min(w-2.4,top*4))
 else if(w>=3.2&&top>.8){
  // Framed posters, or a plan of the ground on every third wall.
  if(n%3===2)f.sign(pen,'map',0,-.014,1.3,Math.min(1.2,top))
  else for(const [i,u] of f.along(Math.min(3,Math.floor((w-1)/1.5)),.6).entries())f.sign(pen,'poster:'+(n+i)%4,u,-.014,1.3,Math.min(1.25,top))
 }
 // A tall wall carries a line at the height of the rooms beside it, and banners above that.
 if(h>4.2){
  f.run(s,-w/2,w/2,-.012,roomHeight,.03,.1,k.accent)
  const drop=h-.45-roomHeight-.35
  if(w>=5&&drop>=.9)for(const [i,u] of f.along(Math.min(6,Math.floor(w/4.5)),1.2).entries())if(f.sign(pen,'poster:'+(n+i)%4,u,-.03,roomHeight+.35,drop,1.6))f.box(steel,u,-.03,h-.42,1.7,.04,.04,steelDark)
 }
 if(q<2)return
 // A hose reel by the end, and somewhere to sit or to leave a cup.
 if(w>=2.4){f.box(s,-w/2+.7,-.09,.55,.62,.18,.82,'#b3372b');f.box(s,-w/2+.7,-.185,.9,.2,.01,.2,'#e9e5db')}
 if(!furnish||w<6)return
 const u=w>=11?w/2-4.2:w/2-1.8
 f.box(s,u,-.3,.4,1.8,.42,.07,timber);for(const x of [-.75,.75])f.box(steel,u+x,-.3,0,.06,.36,.4,steelDark)
 for(const [i,x] of [-.36,0,.36].entries())f.box(steel,-w/2+1.8+x,-.26,0,.32,.4,.92,['#2b5c8a','#3f7a4a',steelDark][i])
}
/** Where a concourse is open to the air there is no outer wall between the rooms, only a glass guard at the edge of the floor. */
function guard(f:Frame,pen:Pens,depth:number,k:Look){
 const {s,glass,steel}=pen,w=f.width,v=depth-.12
 f.run(s,-w/2,w/2,v,0,.2,.12,k.inlay);f.run(glass,-w/2,w/2,v,.12,.03,1,'#a9c6cd');f.run(steel,-w/2,w/2,v,1.12,.07,.05,rail)
 for(const u of f.along(Math.max(2,Math.round(w/2.4))))f.box(steel,u,v,0,.05,.06,1.12,rail)
}
/** A board with the word for a block of seats and its number side by side, lit where the venue's signs are not at hand. */
function numbered(f:Frame,pen:Pens,y:number,k:Look,number:number,prefix?:string){
 const {s,glow}=pen,a=pen.atlas?.aspect
 const tall=.36,word=tall*(a?.section??0),lead=prefix&&a?.[prefix]?tall*a[prefix]:0,digits=String(number).split(''),each=tall*(a?.['digit:0']??0),total=word+lead+digits.length*each
 f.box(s,0,-.06,y-.05,Math.max(1.5,total+.3),.08,tall+.1,k.sign)
 if(!total){f.box(glow,0,-.11,y+.08,.9,.02,.2,'#fff6db');return}
 let x=-total/2
 const put=(id:string,width:number)=>{f.sign(pen,id,f.reads*(x+width/2),-.12,y,tall);x+=width}
 put('section',word)
 if(lead)put(prefix!,lead)
 for(const c of digits)put('digit:'+c,each)
}
/** A way in from outside: the band of rooms parts to make a lobby, with the way out and the gate's own name over it. */
function gate(f:Frame,pen:Pens,h:number,depth:number,k:Look,name?:string){
 const {s,glow,glass,steel}=pen,w=f.width,a=pen.atlas?.aspect,top=Math.min(h,roomHeight+.1),y=Math.max(2.34,top-.44),tall=.34
 for(const u of f.along(2))f.lamp(pen,u,depth*.45,Math.min(h,3),5,.6,'#eef4ff')
 for(const side of [-1,1]){f.box(s,side*(w/2+.1),depth/2,0,.2,depth,h,k.wall);f.box(s,side*(w/2+.1),-.02,0,.3,.06,h,k.accent)}
 f.box(s,0,.1,Math.max(2.3,top-.5),w,.2,Math.min(.5,top-2.3),k.sign)
 // In a tall concourse there is glass over the doors, up to the ceiling.
 if(h-top>.3){
  f.box(glass,0,.1,top,w,.04,h-top,'#a9c6cd')
  for(const u of f.along(Math.max(2,Math.round(w/1.5))))f.box(steel,u,.1,top,.05,.07,h-top,steelDark)
 }
 if(name&&a?.[name]&&a.exit){
  const out=tall*a.exit,own=tall*a[name],total=out+.25+own
  f.sign(pen,'exit',f.reads*(-total/2+out/2),-.012,y,tall);f.sign(pen,name,f.reads*(total/2-own/2),-.012,y,tall)
 }else if(!f.sign(pen,'exit',0,-.012,y,tall))f.box(glow,0,-.02,Math.max(2.4,top-.4),.8,.03,.2,'#bff0cf')
 f.run(s,-w/2,w/2,-.2,.008,.4,.006,'#d9b23c')
}
/**
 * The wall over a room in a tall concourse. On the outer side it has a strip of window under the ceiling, which is
 * where daylight comes in from. Under the seats it has banners.
 */
function upper(f:Frame,pen:Pens,from:number,tall:number,q:Detail,n:number,windows:boolean){
 const {glow,steel}=pen,w=f.width
 if(w<3.2)return
 if(windows){
  const h=Math.min(1.5,tall-.7),y=from+tall-.3-h
  f.run(glow,-w/2+.5,w/2-.5,-.004,y,.03,h,'#e4eef2');f.run(steel,-w/2+.5,w/2-.5,-.03,y-.05,.05,.05,steelDark)
  if(q>1)for(const u of f.along(Math.max(2,Math.round(w/1.6)),.5))f.box(steel,u,-.03,y,.05,.05,h,steelDark)
 }else if(q)for(const [i,u] of f.along(Math.min(5,Math.floor(w/4)),1.1).entries())if(f.sign(pen,'poster:'+(n+i)%4,u,-.03,from+.35,tall-.8,1.5))f.box(steel,u,-.03,from+tall-.42,1.6,.04,.04,steelDark)
}
/** The edge of a concourse that looks into the bowl: a glass guard with a ledge for a drink, and tables to stand at behind it. `f` runs along the edge with `v` going back from it. */
function overlook(f:Frame,pen:Pens,k:Look,q:Detail,furnish:boolean){
 const {s,glass,steel}=pen,w=f.width
 f.run(s,-w/2,w/2,.1,0,.2,.12,k.inlay);f.run(glass,-w/2,w/2,.1,.12,.03,.93,'#a9c6cd');f.run(s,-w/2,w/2,.2,1.05,.36,.05,timber)
 for(const u of f.along(Math.min(160,Math.max(2,Math.round(w/2.4)))))f.box(steel,u,.1,0,.05,.06,1.05,rail)
 if(!q||!furnish)return
 for(const [i,u] of f.along(Math.min(48,Math.floor(w/7)),3).entries()){
  // Tables in threes, a bin by every other group.
  for(const x of [-1.3,0,1.3]){f.box(steel,u+x,2.3,0,.08,.08,1.05,steelDark);f.box(steel,u+x,2.3,0,.45,.45,.03,steelDark);f.box(s,u+x,2.3,1.05,.7,.7,.05,timber)}
  if(i%2)for(const [j,x] of [-.2,.2].entries())f.box(steel,u+2.6+x,2.3,0,.34,.4,.92,['#2b5c8a','#3f7a4a'][j])
 }
}
/**
 * A cart out on the floor of an open concourse, a long way from the counters on the outer wall: a counter under a
 * canopy with its name on both sides. `f` faces the bowl and `back` the other way. Carts are furniture, and the
 * programme does not count them.
 */
function cart(f:Frame,back:Frame,pen:Pens,k:Look,i:number){
 const {s,glow,steel}=pen,name='bar:'+i%k.bars.length
 f.box(s,0,1,0,3,1.9,1.02,k.counter);f.box(s,0,1,1.02,3.1,2,.05,'#d9dcdc')
 for(const u of [-1.5,1.5])for(const v of [.08,1.92])f.box(steel,u,v,0,.07,.07,2.6,steelDark)
 f.box(s,0,1,2.55,3.5,2.5,.5,i%2?k.sign:k.accent)
 for(const side of [f,back])if(!side.sign(pen,name,0,-.262,2.62,.36,3.1))side.box(glow,0,-.26,2.7,1.6,.02,.2,'#fff6db')
 f.box(glow,0,1,2.52,2.6,1.6,.03,'#fff1d2')
 for(const u of [-.8,.8]){f.box(s,u,.3,1.07,.28,.22,.26,'#1b1e21');f.box(steel,u*1.2,1.6,1.07,.5,.4,.5,'#9aa1a5')}
}
/** Leave the entire approach to each block clear. Use the wall between
 * blocks for wayfinding and the wider stretches for the same freestanding
 * counters as an open concourse. Set them out on the shorter, inner arc. */
function fitGallery(w:Walkway,pen:Pens,k:Look,furnish:boolean){
 const g=w.gallery!,{s}=pen,path=arc(s.plan,s.part,g.edge)
 const along=(t:number)=>distanceAt(path,t),at=(x:number)=>atDistance(path,x)
 const approaches=g.doors.map(([a,b],i):[number,number]=>{
  const [lo,hi]=galleryEntry(w,...w.portals[i])
  return [at(along(Math.min(a,lo))-1.2),at(along(Math.max(b,hi))+1.2)]
 })
 let index=0
 for(const [from,to] of g.runs){
  for(const [a,b] of gaps([[0,from],[to,1],...approaches],path.length,0)){
   const span=along(b)-along(a)
   if(span<4)continue
   const face=new Frame(s,g.edge,a,b,span,-1,0,s.plan.ellipse,path)
   const pictures=Math.ceil(span/18)
   for(const u of face.along(pictures,1.2)){
    const name=span<8?'map':k.graphics==='Art'?'art:'+index%4:'mural:'+index%3
    face.sign(pen,name,u,-.09,.72,1.45,span/pictures-2)
    index++
   }
   if(!furnish||g.width<12||span<10||Math.min(g.head,w.soffit.inner)<3.15)continue
   const rows=Math.max(1,Math.floor(g.width/16)),n=Math.ceil(span/23)
   for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
    const x=along(a)+span*(i+.5)/n,v=g.width*(j+.5)/rows
    const stall=(side:1|-1)=>new Frame(s,g.edge,at(x-1.6),at(x+1.6),3.2,side,v-side,s.plan.ellipse,path).rigid(0,0)
    cart(stall(1),stall(-1),pen,k,i+j)
   }
  }
 }
}
/** What is laid over a floor beside its finish: a running track, or a painted way with arrows, both leading along the route. */
function markings(lane:Frame,pen:Pens,k:Look,len:number,aisle:number){
 const {s}=pen,y=.012,at=(u0:number,u1:number,v:number,w:number,tone:Tone)=>lane.run(s,u0,u1,v,y-.004,w,.006,tone)
 if(k.flooring==='Lanes'){
  const n=Math.max(2,Math.min(4,Math.floor((aisle-1.4)/1.05))),each=1.05,a=aisle/2-n*each/2
  at(-len/2+.4,len/2-.4,aisle/2,n*each,blend(k.accent,'#a8452f',.45))
  for(let i=0;i<=n;i++)lane.run(s,-len/2+.4,len/2-.4,a+i*each,y,.05,.004,'#f4f1e8')
  // A start line every so often, with the lanes stepped as they are on a bend.
  for(const u of lane.along(Math.max(1,Math.round(len/20)),4))for(let i=0;i<n;i++)lane.box(s,u+i*.7,a+(i+.5)*each,y,.07,each,.006,'#f4f1e8')
 }else if(k.flooring==='Route'){
  const v=aisle*.5,w=Math.min(1.3,aisle*.28)
  at(-len/2+.4,len/2-.4,v,w,k.accent);for(const side of [-1,1])at(-len/2+.4,len/2-.4,v+side*(w/2+.09),.06,k.second)
  for(const u of lane.along(Math.max(1,Math.round(len/3.2)),1.5))for(const side of [-1,1])s.beam(lane.point(u-.22,v+side*w*.3,y+.006),lane.point(u+.22,v,y+.006),.14,.006,k.second)
 }
}

/** The warmth of a club or shop with its accent lights on. */
export const accentLight=[1.21,1.09,.96] as const
/**
 * A concourse and the rooms along it. `far` is how it looks from outside: the same drawing at its lowest detail, without
 * what is too small to see from there. The model holds that of every concourse the camera is not near, at a small part
 * of the memory. A draft has nothing to leave out.
 */
/** A wall as tall as a guard along the outer edge of a concourse. It is set out on the floor, because the outer wall
 * can stop below it, and a sweep would hold the parapet down to the top of that wall. */
function parapet(s:Sweep,w:Walkway,tone:Tone,from=0,to=1){
 const n=Math.max(1,Math.ceil((to-from)*w.length/2)),at=(i:number,h:number)=>{const p=walkFace(s.plan,s.part,w,'outer',from+(to-from)*i/n,w.bands.outer);return{...p,y:p.y+h}}
 for(let i=0;i<n;i++)s.quad(at(i,0),at(i+1,0),at(i+1,1.25),at(i,1.25),tone)
}
/** Where the rooms of the next stand are deeper or shallower, the walls between the route and the rooms do not meet at
 * the joint. Close the step between them, or the route is open there to the frame under the seats. */
function returnWall(ctx:Context,d:Deck,w:Walkway,pen:Pens,k:Look){
 const {l}=ctx,i=l.zones.findIndex(z=>z.part===d.part),z=l.zones[(i+1)%l.zones.length],next=z.enabled?z.decks[d.level]:undefined,v=next&&l.walks[next.key]
 if(!next||!v?.accessible||v.open)return
 const a=walkFace(l.plan,d.part,w,'inner',1),b=walkFace(l.plan,next.part,v,'inner',0)
 if(Math.hypot(b.x-a.x,b.z-a.z)<.05)return
 // Each from its floor to its ceiling, or one wall where the two are within a storey.
 const mine=[w.floor-.1,w.floor+w.soffit.inner],theirs=[v.floor-.1,v.floor+v.soffit.inner],one=mine[0]<theirs[1]&&theirs[0]<mine[1]
 for(const [y0,y1] of one?[[Math.min(mine[0],theirs[0]),Math.max(mine[1],theirs[1])]]:[mine,theirs])pen.s.quad({...b,y:y0},{...a,y:y0},{...a,y:y1},{...b,y:y1},k.wall)
}
export function concourse(ctx:Context,d:Deck,far=false,focus?:number){
 const steps=drawing(ctx,d,far,focus)
 for(;;){const step=steps.next();if(step.done)return step.value}
}
/** The same a few milliseconds at a time, so a concourse can be drawn over several frames without holding any of them up. */
export function* drawing(ctx:Context,d:Deck,far=false,focus?:number):Generator<void,Part[]>{
 const {p,l,q}=ctx,coarse=far&&q>0,fine:Detail=coarse?0:q,part=d.part,w=l.walks[d.key]
 if(!w)return[]
 const s=new Sweep(l.plan,part),lit=new Sweep(l.plan,part),glow=new Sweep(l.plan,part),glass=new Sweep(l.plan,part),metal=new Sweep(l.plan,part),print=new Sweep(l.plan,part)
 const labels:Part['labels']=ctx.words?[]:undefined
 const parts=new Parts({part,target:'concourse',layer:'concourse',level:d.level,lift:tierLift(d.level)+.22},true)
 let local:Pens|undefined,furnished:Pens|undefined
 const concrete=p.structure.concrete,steel=p.structure.steel,k=lookOf(p,l),floor=q?k.floor:shade(concrete,.86)
 if(coarse)for(const x of [s,lit,glow,glass,metal,print])x.coarse=true
 let baked=false,grain=Infinity
 const make=()=>{const x=new Sweep(l.plan,part);x.grain=grain;x.coarse=coarse;return x},skins=new Cladding(make),lights=new Lights('#78787a')
 const zone=l.zones.find(z=>z.part===part)!
 if(w.floor>.05||w.accessible||w.hosts){
  walkFloor(s,w,floor,!!q)
  if(!q)gallery({s,glow,steel:metal,glass},w,k)
  if(!q&&w.hosts)access(ctx,d,zone,w,{s,steel:metal,glass,glow},k,0)
  const cuts=(w.links??[]).filter(r=>r.y<w.floor&&r.end===undefined).map(r=>[r.from,r.to] as [number,number])
  for(const [a,b] of gaps(cuts,w.length,0))s.trim(shifted(w.outer,0,-.27),.42,.46,concrete,a,b)
  if(w.floor>.1&&!w.bands.outer){
   // As tall as a guard has to be, and closed to the top: there is nothing but the drop behind it. It is open to the
   // stairs, lifts and bridges that stand outside the edge.
   for(const [a,b] of gaps(w.bays.filter(b=>b.band==='outer'&&vertical(b)).map(b=>[b.from,b.to]),w.length,0)){
    s.trim(shifted(w.outer,0,1.25),.08,.07,steel,a,b)
    parapet(s,w,shade(concrete,.91),a,b)
   }
  }
 }
 if(w.hosts&&q){
  const info=l.plan.parts.find(a=>a.key===part)!,bendy=!!(l.plan.ellipse||l.plan.venue||info.corner&&info.type==='Rounded')
  const pens:Pens={s,glass,glow,steel:metal,print,atlas:ctx.signs,skins,lights,labels,words:ctx.words,posts:fine>1?[...posts(l,p,zone),...wallColumns(l,p,zone)]:undefined},tones:Tones={concrete,steel,brand:p.equipment.brand,look:k},code=l.interiors?.brief.codes.egress??'Green Guide'
  // A covered concourse is a room: walls between the rooms, a ceiling over the route. An open one is rooms standing on a deck.
  const over=zone.decks[zone.decks.indexOf(d)+1],above=over&&l.walks[over.key]
  const covered=w.accessible,roofed=covered&&!(k.ceiling==='Open'&&!over),finished=k.ceiling==='Finished',soffit=finished?'#e6e3db':k.soffit
  // A roofed concourse is drawn as its own lights show it, in panels small enough to carry their fall-off.
  baked=roofed&&q>0
  if(!baked)pens.lights=undefined
  if(baked){grain=coarse?6:2.2;for(const x of [s,lit,print])x.grain=grain}
  access(ctx,d,zone,w,pens,k,fine)
  const near=w.apron,deep=w.bands.outer,hIn=w.soffit.inner,hOut=w.soffit.outer,len=w.length,furnish=p.concourse.furniture
  // A measured wall too low for a room leaves the outer band empty.
  const low=(t:number)=>wallTop(l.plan,part,t)-w.floor<2.2
  const front=(band:Band,from:number,to:number)=>walkFrame(s,w,band,from,to)
  const under=zone.decks[zone.decks.indexOf(d)-1],beneath=under&&l.walks[under.key]
  for(const [i,bay] of w.bays.entries()){
   if(bay.band==='outer'&&low(bay.at)&&!vertical(bay))continue
   // A room follows its wall, in short straight lengths where a measured or curved wall bends.
   const frame=bayFrame(s,w,bay)
   // Keep exactly one bay out of the main batches. It still shares their
   // measured frame, signs, light sources, occluders and collision geometry.
   const detailed=():Pens=>{
    const detail=()=>{const x=make();x.grain=.42;x.coarse=false;return x}
    return{...pens,visit:true,s:detail(),glass:detail(),glow:detail(),steel:detail(),print:detail(),skins:new Cladding(detail)}
   }
   // The other clubs and shops share one batch, which gives way to its larger pieces from across the bowl.
   const close=ctx.close&&!coarse&&(bay.kind==='lounge'||bay.kind==='shop')
   if(i===focus)local=detailed()
   else if(close)furnished??=detailed()
   const pen=i===focus?local!:close?furnished!:pens
   drawBay(frame,pen,bay,pen===pens?fine:2,tones,code,i+d.level*3,!above?.bays.some(b=>vertical(b)&&b.band===bay.band&&b.from<bay.to&&b.to>bay.from),baySite(s,w,bay))
   if(well(w,bay)&&beneath?.hosts&&!beneath.open&&Math.abs(w.floor-bay.rise-beneath.floor)<.05)shaftFront(frame,pens,bay,beneath.soffit.outer,k.wall,baySite(s,w,bay))
   if(bay.ground&&w.lobby===undefined&&w.floor-bay.rise<gradeOf(l.plan)-stepLimit)footRoom(frame,pens,bay,k.wall)
   // A room is lower than the route in front of it, under the seats and wherever the concourse is tall. Wall closes the difference.
   const over=(bay.band==='inner'?hIn:hOut)-bay.head
   if(!vertical(bay)&&over>.05){
    frame.partition(pens,-bay.width/2,bay.width/2,.12,bay.head,.24,over,over>.6?k.wall:k.soffit)
    if(over>.6)frame.run(s,-bay.width/2,bay.width/2,-.006,bay.head,.012,.1,k.accent)
    if(over>=1.7)upper(frame,pens,bay.head,over,fine,i,bay.band==='outer'&&k.walls!=='Open')
   }
   if(well(w,bay))frame.run(s,-frame.width/2,frame.width/2,-.3,.008,.3,.006,'#d9b23c')
   yield
  }
  // Seen from an open concourse below, the rooms this level has under its seats need a floor of their own.
  const lower=zone.decks[zone.decks.indexOf(d)-1]
  if(lower&&l.walks[lower.key]?.open&&w.bands.inner>0){
   const edge=near-(w.gallery?.depth??w.bands.inner+.2)
   // A gallery carries the floor through the room band at its entrances.
   const openings=w.gallery?.entries??[]
   for(const [a,b] of gaps(openings,len,0)){
    s.ribbon(w.inner,edge,-.01,w.inner,near,-.01,floor,a,b)
    s.ribbon(w.inner,near,-.34,w.inner,edge,-.34,shade(concrete,.72),a,b)
   }
   if(!w.gallery)for(const [a,b] of gaps(w.portals.map(([a,b]):[number,number]=>[a-1/len,b+1/len]),len))s.ribbon(w.inner,edge,-.34,w.inner,edge,.5,shade(concrete,.9),a,b)
  }
  if(covered){
   const pad=(a:number,b:number,m=0):[number,number]=>[walkStation(w,a,-m),walkStation(w,b,m)]
   const taken=(band:Band)=>w.bays.filter(b=>b.band===band).map(b=>pad(b.from,b.to))
   // What comes down from the level above lands in the band below it, and is left open to the route.
   const links=[...w.links??[],...w.thresholds??[]].map(r=>pad(r.from,r.to))
   // The bridges to a ramp tower leave across the outer edge.
   const bridges=w.bays.filter(b=>b.spiral).map(b=>pad(b.from,b.to))
   const landing=(band:Band)=>(above?.bays??[]).filter(b=>b.band===band&&vertical(b)).map(b=>pad(b.from,b.to,.2))
   let n=d.level
   if(deep&&!low(.5)){
    const ways=w.gates.filter(g=>!gateLink(w,g)).map(g=>pad(g,g,gateWidth/2)),first=gatesBefore(l,part)
    for(const [a,b] of gaps([...taken('outer'),...landing('outer'),...ways,...links],len)){
     if(k.walls!=='Open'){wall(front('outer',a,b),pens,hOut,k,fine,n++,bendy,furnish);continue}
     guard(front('outer',a,b),pens,deep,k)
     if(roofed)lit.ribbon(w.outer,-deep,hOut,w.outer,0,hOut,shade(soffit,.9),a,b)
    }
    for(const [i,[a,b]] of ways.entries()){
     if(w.lobby===undefined)gate(front('outer',a,b),pens,hOut,deep,k,k.gates==='Plain'?undefined:k.gates==='Compass'?'gate:'+part:'gate:'+(first+i)%gateSigns)
     if(roofed)lit.ribbon(w.outer,-deep,hOut,w.outer,0,hOut,shade(soffit,.9),a,b)
    }
   }
   else if(deep)for(const [a,b] of gaps([...links,...bridges],len,0))parapet(s,w,shade(concrete,.91),a,b)
   // Where a wall is too low for some of the rooms, what is left between the others is the edge of the floor. People can
   // get to it behind the walls beside them too, so its guard runs on past every room. So does one where a stair lands.
   if(deep&&!low(.5)&&w.bays.some(b=>b.band==='outer'&&!vertical(b)&&low(b.at)))for(const [a,b] of gaps([...w.bays.filter(b=>b.band==='outer'&&vertical(b)).map(b=>[b.from,b.to] as [number,number]),...w.links??[],...bridges,...w.gates.map(g=>pad(g,g,gateWidth/2))].map(r=>Array.isArray(r)?r:[r.from,r.to] as [number,number]),len,0))parapet(s,w,shade(concrete,.91),a,b)
   else if(deep)for(const r of w.thresholds??[])parapet(s,w,shade(concrete,.91),r.from,r.to)
   // With no wall outside it, the glass round an escalator stops short of the corners of its landings.
   if(deep&&p.facade.style==='Open concrete'&&w.floor>1)for(const b of w.bays)if(b.band==='outer'&&b.kind==='escalator')parapet(s,w,shade(concrete,.91),b.from,b.to)
   const entries=w.gallery?.entries??w.portals.map(([a,b])=>pad(a,b,flareOf(k)))
   // The teams' way is a hole in this wall only where it leaves from here, and not where it runs on the floor below.
   const mouths=[...entries,...(w.below?[]:teamWays(w)).map(([a,b])=>pad(a,b,wayMargin))],prefix=k.prefixes[d.level]?'prefix:'+d.level:undefined
   if(w.open){
    // Open to the bowl: a rail to lean on behind the back row, and each block of seats named over the head of its aisle.
    const sections=d.config.sections
    if(w.suited)wall(front('inner',0,1),pens,Math.min(hIn,p.suites.height),k,fine,n++,bendy,false)
    else{
     overlook(new Frame(s,w.inner,0,1,len,1,0,bendy),pens,k,fine,furnish)
     const clear=w.aisle-Math.max(3,(above?.width??0)-deep)
     if(furnish&&clear>12)for(const [i,t] of hungSigns(len).entries()){
      const half=1.6/len,v=clear*.5
      cart(new Frame(s,w.inner,t-half,t+half,3.2,1,v,bendy),new Frame(s,w.inner,t-half,t+half,3.2,-1,v+2,bendy),pens,k,i+d.level)
     }
     if(p.concourse.signs&&len/sections>3)for(let i=0;i<sections;i++){
      const t=(i+.5)/sections,f=front('inner',t-1.1/len,t+1.1/len)
      for(const side of [-1,1])f.box(metal,side*.8,.02,0,.06,.06,2.3,steelDark)
      numbered(f,pens,2.3,k,sectionNumber(l,d,i,k.numbering==='Plain'),prefix)
     }
    }
   }else{
    // Where the wall bends, a gap that is short along the walkway can be wide enough on the ground to fall through.
    const across=(a:number,b:number)=>{const q=walkFace(l.plan,part,w,'inner',a),r=walkFace(l.plan,part,w,'inner',b);return Math.hypot(r.x-q.x,r.z-q.z)}
    // Where the seats of a tier are left out for a terrace, the concourse is open to it.
    if(d.count||l.plan.venue?.corner===undefined)for(const [a,b] of gaps([...taken('inner'),...landing('inner'),...mouths],len,.05))if((b-a)*len>=.6||across(a,b)>=.6)wall(front('inner',a,b),pens,hIn,k,fine,n++,bendy,furnish)
    returnWall(ctx,d,w,pens,k)
    if(w.gallery){
     gallery(pens,w,k)
     if(fine)fitGallery(w,pens,k,furnish)
     if(p.concourse.signs&&hIn>2.9){
      const sections=d.rows.find(r=>r.holes.some(h=>h.kind==='portal'))!.holes.filter(h=>h.kind==='portal')
      for(const [i,[a,b]] of w.portals.entries())numbered(front('inner',a,b),pens,hIn-.5,k,sectionNumber(l,d,sections[i].section,k.numbering==='Plain'),prefix)
     }
    }
   }
  }
  yield
  const aisle=w.aisle,lane=walkFrame(s,w,'inner',0,1,len,true)
  // An open concourse has a ceiling only where the level above is over it, along the rooms. What hangs from a ceiling is set out across that.
  // To the micrometre: a route set out at 3 m must not come out wider in one browser than in another, as the ceiling depends on it.
  const span=Math.round((w.open?Math.min(aisle,Math.max(3,(above?.width??0)-deep)):aisle)*1e6)/1e6
  const route=w.open?walkFrame(s,w,'outer',0,1,len,true):lane,height=(v:number)=>walkHeight(w,v/Math.max(.1,aisle))
  if(aisle>2.4){
   // The floor: a dark border and a line of the venue's colour along each wall, and joints as its finish is laid.
   const inlay=k.inlay,y=.008,sheet=q?skins.floor(floorSkin[k.flooring]):s
   if(q)walkStrip(sheet,w,w.open?.2:0,.004,aisle,.004,floor)
   if(w.open)s.ribbon(w.inner,1.5,y,w.inner,1.62,y,k.accent)
   else{s.ribbon(w.inner,near,y,w.inner,near+.45,y,inlay);s.ribbon(w.inner,near+.45,y,w.inner,near+.57,y,k.accent)}
   if(deep){s.ribbon(w.outer,-deep-.45,y,w.outer,-deep,y,inlay);s.ribbon(w.outer,-deep-.57,y,w.outer,-deep-.45,y,k.accent)}
   const yards=k.places.some(pl=>pl.style==='Yard lines'&&pl.stand===part&&pl.level===d.level)
   if(yards){
    // The floor marked out as a pitch: a hundred yards of turf with a line every five, and an end zone in the venue's colour at each end.
    const yard=Math.min(.9144,(len-2)/120),half=50*yard,t=(u:number)=>Math.min(1,Math.max(0,.5+u/len)),a=near+.62,b=near+aisle-.62
    s.ribbon(w.inner,a,y+.002,w.inner,b,y+.002,'#3f7d49',t(-half),t(half))
    for(const side of [-1,1])s.ribbon(w.inner,a,y+.002,w.inner,b,y+.002,k.accent,t(side<0?-half-10*yard:half),t(side<0?-half:half+10*yard))
    for(let i=-10;i<=10;i++)lane.box(s,i*5*yard,aisle/2,.006,i%2?.08:.13,aisle-1.3,.008,'#f4f1e8')
   }else if(q)markings(w.open?route:lane,pens,k,len,w.open?span:aisle)
  }
  if(roofed){
   if(w.open){
    const low=Math.max(walkClearance+.01,hOut-.55)
    route.run(lit,-len/2,len/2,span+.2,low,.4,hOut+.35-low,shade(soffit,.8))
   }
   // What hangs from the ceiling stays clear of people's heads, so a low concourse carries less.
   const mid=span*.5
   // A hung sign needs the ceiling clear of it from end to end. Under a ceiling that slopes it is shorter and hangs to the high side.
   const fit=(c:number,b:number)=>Math.min(.56,Math.min(height(c-b/2),height(c+b/2))-2.39)
   let board=Math.min(4.4,span-.8),centre=mid,tall=fit(centre,board)
   if(tall<.3){board=Math.min(board,Math.max(2,span*.45));centre=hOut>hIn?span-.4-board/2:.4+board/2;tall=fit(centre,board)}
   tall=Math.min(tall,board/6.7);board=tall*6.7
   const signs=p.concourse.signs&&span>3.2&&tall>=.26
   // Posts keep off the doorways, the ways in, the fronts of the rooms and the foot of what comes down from the level above.
   const spots=(band:Band)=>[...w.bays.filter(b=>b.band===band).map(b=>[b.from,b.to]),...(above?.bays??[]).filter(b=>b.band===band&&vertical(b)).map(b=>[b.from,b.to]),...(band==='inner'?[...w.portals,...teamWays(w)].map(([a,b])=>[walkStation(w,a,-1),walkStation(w,b,1)]):w.gates.map(g=>[walkStation(w,g,-gateWidth/2),walkStation(w,g,gateWidth/2)]))]
   const inner=spots('inner'),outer=[...spots('outer'),...[...w.links??[],...w.thresholds??[]].map(r=>[r.from,r.to])],post=(u:number,side:-1|1)=>{const t=atDistance(w.path,len/2+u),pads=.3/len,far=w.open?side<0:side>0;if(w.open&&!far)return false;return!(far?outer:inner).some(([a,b])=>t>a-pads&&t<b+pads)}
   ceiling(pens,lit,{route,length:len,span,height,columns:w.columns.map(t=>distanceAt(w.path,t)/len),post,signs,tall,
    strip:(v0,y0,v1,y1,tone)=>walkStrip(lit,w,v0,y0,v1,y1,tone,w.open)},k,fine)
   yield
   if(signs){
    // Signs hung across the route say what lies each way. They read from both sides.
    // They hang at head clearance, under the line of lights, so the lights never stand in front of them.
    const y=2.25,R=route.reads
    // A sign that would hang before a named room, or the stairs and lifts, moves to its nearer end.
    const aside=(t:number)=>{const b=[...w.bays,...above?.bays.filter(vertical)??[]].find(b=>(b.place!==undefined||vertical(b))&&t>b.from&&t<b.to),ends=b&&[walkStation(w,b.from,-.6),walkStation(w,b.to,.6)].filter(x=>x>.03&&x<.97);return ends?.length?ends.reduce((x,y)=>Math.abs(y-t)<Math.abs(x-t)?y:x):t}
    for(const [i,u] of hungSigns(len).map(t=>distanceAt(w.path,aside(atDistance(w.path,t*len)))-len/2).entries()){
     route.box(s,u,centre,y-.04,.09,board+.16,tall+.08,k.sign)
     for(const x of [-1,1])route.box(metal,u,centre+x*board*.4,y+tall,.02,.02,Math.max(.02,height(centre+x*board*.4)-y-tall),steelDark)
     const cell=ctx.signs?.cells['ahead:'+i%2]
     if(!cell){route.box(glow,u,centre,y+.12,.1,board*.6,.16,'#fff6db');continue}
     for(const side of [-1,1]){
      // Facing along the route, the lettering runs across it.
      const a=route.beside(u,-side*.06,centre+side*R*board/2,y),b=route.beside(u,-side*.06,centre-side*R*board/2,y)
      print.quad(a,b,{...b,y:b.y+tall},{...a,y:a.y+tall},'#ffffff',cell[0],cell[1],cell[2],cell[3])
     }
    }
   }
  }else if(covered&&aisle>2.4){
   // Open to the sky: lights on posts along the inner wall, reaching over the route.
   // One that would stand before a room or a way through moves to the nearer end of it.
   const taken=[...w.bays.filter(b=>b.band==='inner').map(b=>[b.from,b.to]),...[...w.portals,...teamWays(w)].map(([a,b])=>[walkStation(w,a,-.3),walkStation(w,b,.3)])]
   for(const at of lane.along(Math.max(1,Math.round(len/12)),3)){const t=atDistance(w.path,len/2+at),b=taken.find(([a,b])=>t>a&&t<b),u=b?distanceAt(w.path,t-b[0]<b[1]-t?b[0]:b[1])-len/2:at;lane.box(metal,u,.3,0,.12,.12,4.3,steelDark);lane.box(metal,u,.9,4.3,.1,1.3,.08,steelDark);lane.box(glow,u,1.4,4.22,.5,.3,.07,'#fff1d2')}
  }
 }
 if(baked)for(const x of [s,lit,print,...skins.all.map(x=>x[1])])for(let i=0;i<x.size;i+=4096){x.bake(lights,i,i+4096);yield}
 const finish=baked?'interior' as const:'stone' as const
 for(const [pens,batch] of [[local,{visitRoom:true}],[furnished,{closeRoom:true}]] as const){
  if(!pens)continue
  const room=new Parts({part,target:'concourse',layer:'concourse',level:d.level,lift:tierLift(d.level)+.22,...batch},pens===furnished)
  const surfaces=[pens.s,pens.print!,...pens.skins!.all.map(x=>x[1])]
  if(baked)for(const pen of surfaces)for(let i=0;i<pen.size;i+=4096){pen.bake(lights,i,i+4096);yield}
  // One room at a time is lit by its own switch. The rest keep their accent lights on.
  if(pens===furnished)for(const pen of [...surfaces,pens.glow])pen.tint(accentLight)
  room.emit(pens.s,'Room and fittings',finish)
  for(const [kind,sheet] of pens.skins!.all){room.emit(sheet,'Room '+kind,finish,{map:ctx.skins?.(kind),lent:true});yield}
  room.emit(pens.glass,'Room glazing','glass',{cast:false})
  room.emit(pens.steel,'Room fittings','metal')
  room.emit(pens.glow,'Room lights','lamp',{cast:false})
  room.emit(pens.print!,'Room signs','graphic',{cast:false,map:ctx.signs?.map,lent:true})
  parts.list.push(...room.list);yield
 }
 parts.emit(s,'Public concourse',finish);yield
 for(const [kind,sheet] of skins.all){parts.emit(sheet,'Concourse '+kind,finish,{map:ctx.skins?.(kind),lent:true});yield}
 parts.emit(lit,'Concourse ceiling','interior')
 parts.emit(glass,'Concourse glazing','glass',{cast:false})
 yield
 parts.emit(metal,'Stairs, rails and counters','metal');yield
 parts.emit(glow,'Concourse lighting and wayfinding','lamp',{cast:false})
 parts.emit(print,'Concourse signs and graphics','graphic',{labels,cast:false,map:ctx.signs?.map,lent:true})
 return parts.list
}
