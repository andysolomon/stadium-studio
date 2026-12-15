/**
 * A concourse as a building: a floor with its finishes, a wall along each side that the rooms open through, a ceiling
 * with its services and lights, the ways in from outside, the ways through to the seats, and signs to find them by.
 * How each of those is made is the venue's look: bare concrete or paint, murals or framed art, terrazzo or paving.
 *
 * Rooms are set out in metres from the walkway's two edges, so everything here is too. `near` is the line of room
 * fronts on the pitch side of the route and `deep` the depth of the band of rooms against the outer wall.
 */
import {type Deck,type Layout} from '../engine/layout'
import {type Band,type Bay,type Walkway,gateWidth,roomHeight} from '../engine/circulation'
import {edgeLerp,shifted,wallTop} from '../engine/plan'
import {characterOf} from '../interiors/character'
import {type Look,lookFor} from '../interiors/look'
import type {Project,Segment} from '../model/project'
import {Frame,drawBay,well,type Pens,type Tones} from './interiors'
import {gateSigns} from './signage'
import {Sweep,shade,type Tone} from './surface'
import {Parts,tierLift,type Context,type Detail} from './types'

const timber='#6d4c34',steelDark='#2a2f33',rail='#8b9296'
/** The look of a project's interiors: its brief's, filled in from its tradition and colour. */
export function lookOf(p:Project,l:Layout):Look{
 const b=l.interiors?.brief
 return lookFor(b?b.archetype!=='European football'&&b.archetype!=='World football':p.sport.kind==='American football',p.equipment.brand,characterOf(p))
}
/** The stretches of a walkway, as fractions, that nothing in `taken` covers and that are long enough to wall. */
export function gaps(taken:[number,number][],length:number,least=.6){
 const out:[number,number][]=[]
 let t=0
 for(const [a,b] of [...taken].sort((x,y)=>x[0]-y[0])){
  if((a-t)*length>=least)out.push([t,a])
  t=Math.max(t,b)
 }
 if((1-t)*length>=least)out.push([t,1])
 return out
}
/** The number on a vomitory: the hundred of its level and then its place round the bowl, or its place alone where the venue numbers them in one run. */
export function sectionNumber(l:Layout,d:Deck,section:number,plain=false){
 let before=0
 for(const z of l.zones){
  if(z.part===d.part)break
  before+=z.decks.find(x=>x.level===d.level)?.config.sections??0
 }
 return plain?before+section+1:(d.level+1)*100+(before+section)%99+1
}
/** How many ways in come before a stand's own, going round the bowl. */
export function gatesBefore(l:Layout,part:Segment){
 let n=0
 for(const z of l.zones){
  if(z.part===part)break
  n+=l.walks[z.decks[0]?.key]?.gates.length??0
 }
 return n
}
/** Where signs hang across a route of this length, as fractions along it: one about every 24 m. */
export function hungSigns(length:number){
 const n=Math.max(1,Math.round(length/24)),w=length-12
 return Array.from({length:n},(_,i)=>.5+(-w/2+w*(i+.5)/n)/length)
}
export const vertical=(b:Bay)=>b.kind==='stair'||b.kind==='ramp'||b.kind==='escalator'||b.kind==='lift'

/** A blank length of wall between two rooms: bare concrete or paint with a dado, and what a concourse keeps on its walls. */
function wall(f:Frame,pen:Pens,h:number,k:Look,q:Detail,n:number,bendy:boolean,furnish:boolean){
 const {s,steel}=pen,w=f.width,bare=k.walls!=='Painted',art=k.graphics==='Street art'
 f.run(s,-w/2,w/2,.1,0,.2,h,art?'#ecebe6':k.wall)
 if(bare&&!art){
  // Bare concrete shows how it was poured: a joint at each lift, and one down the wall every few metres.
  const joint=shade(k.wall,.8)
  for(let y=1.25;y<h-.3;y+=1.25)f.run(s,-w/2,w/2,-.004,y,.012,.022,joint)
  if(q>1)for(const u of f.along(Math.floor(w/3.6)))f.box(s,u,-.004,0,.022,.012,h,joint)
 }else if(!art){f.run(s,-w/2,w/2,-.012,.12,.03,.98,k.dado);f.run(s,-w/2,w/2,-.016,1.1,.035,.08,k.accent)}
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
 // A hose reel by the end, a service door on a long wall, and somewhere to sit or to leave a cup.
 if(w>=2.4){f.box(s,-w/2+.7,-.09,.55,.62,.18,.82,'#b3372b');f.box(s,-w/2+.7,-.185,.9,.2,.01,.2,'#e9e5db')}
 if(w>=11){f.box(steel,w/2-1.4,-.03,0,1,.06,2.1,'#6f777c');f.sign(pen,'staff',w/2-1.4,-.062,1.45,.16,.8)}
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
/** The way through to the seats: jambs in the venue's colour, a head over the opening, and its number lit above it. */
function vomitory(f:Frame,pen:Pens,h:number,k:Look,number:number,prefix?:string){
 const {s}=pen,w=f.width,head=Math.min(2.45,h-.3)
 for(const side of [-1,1])f.box(s,side*(w/2+.02),.1,0,.26,.24,h,k.accent)
 if(h-head>.05)f.run(s,-w/2,w/2,.1,head,.2,h-head,k.wall)
 numbered(f,pen,Math.max(2.1,Math.min(head+.05,h-.5)),k,number,prefix)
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
/** How a floor is jointed: the tone of its joints, how far apart they are across the route, and along it where it has any. */
function jointing(k:Look,floor:ReturnType<typeof shade>|string):[ReturnType<typeof shade>|string,number,number]{
 switch(k.flooring){
  case'Terrazzo':return['#c2b48e',1.8,1.8]
  case'Polished':return[shade(floor,.9),6,0]
  case'Paving':return[shade(floor,.84),1.2,1.2]
  default:return[shade(floor,.8),4.5,0]
 }
}

/** The slab of a concourse, its edge beam and the parapet where no room stands. Stairs, ramps and escalators on the outer wall open the floor they leave. */
export function deckFloor(s:Sweep,w:Walkway,floor:Tone,p:Project,wells:Bay[]=[]){
 const {concrete,steel}=p.structure
 if(w.floor<=.05&&!w.accessible)return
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
 if(w.floor>.1&&!w.bands.outer){
  s.trim(shifted(w.outer,0,.94),.08,.07,steel)
  s.band(w.outer,shifted(w.outer,0,.59),shade(concrete,.91))
 }
}
/** A measured wall too low for a room leaves the outer band empty. */
export const tooLow=(l:Layout,d:Deck,t:number)=>wallTop(l.plan,d.part,t)-l.walks[d.key].floor<2.2
/** The deck over this one in the same stand, and its walkway. */
export function levelAbove(l:Layout,d:Deck){
 const {decks}=l.zones.find(z=>z.part===d.part)!,over=decks[decks.indexOf(d)+1]
 return{over,above:over&&l.walks[over.key] as Walkway|undefined}
}
/** Where the walls of a covered concourse stop and start, as fractions along it: the blank lengths on each side, the ways in and the ways through to the seats. */
export function wallsOf(l:Layout,d:Deck,above?:Walkway){
 const w=l.walks[d.key],len=w.length
 const pad=(a:number,b:number,m=0):[number,number]=>[a-m/len,b+m/len]
 const taken=(band:Band)=>w.bays.filter(b=>b.band===band).map(b=>pad(b.from,b.to))
 // What comes down from the level above lands in the band below it, and is left open to the route.
 const landing=(band:Band)=>(above?.bays??[]).filter(b=>b.band===band&&vertical(b)).map(b=>pad(b.from,b.to,.2))
 const ways=w.gates.map(g=>pad(g,g,gateWidth/2)),mouths=w.portals.map(([a,b])=>pad(a,b,.13))
 return{ways,outer:gaps([...taken('outer'),...landing('outer'),...ways],len),inner:w.open?[]:gaps([...taken('inner'),...landing('inner'),...mouths],len)}
}
/** Where carts stand out on the floor of an open concourse that is wide enough: the fraction along it and the distance in from its open edge. */
export function carts(p:Project,w:Walkway,above?:Walkway):[number,number][]{
 const clear=w.aisle-Math.max(3,(above?.width??0)-w.bands.outer)
 return w.open&&!w.suited&&p.concourse.furniture&&clear>12?hungSigns(w.length).map(t=>[t,clear*.5]):[]
}
/** How wide a ceiling an open concourse has: only where the level above is over it, along the rooms. */
export const ceilingSpan=(w:Walkway,above?:Walkway)=>w.open?Math.min(w.aisle,Math.max(3,(above?.width??0)-w.bands.outer)):w.aisle

export function concourse(ctx:Context,d:Deck){
 const {p,l,q}=ctx,part=d.part,w=l.walks[d.key]
 const s=new Sweep(l.plan,part),lit=new Sweep(l.plan,part),glow=new Sweep(l.plan,part),glass=new Sweep(l.plan,part),metal=new Sweep(l.plan,part),print=new Sweep(l.plan,part)
 const parts=new Parts({part,target:'concourse',layer:'concourse',level:d.level,lift:tierLift(d.level)+.22})
 const concrete=p.structure.concrete,steel=p.structure.steel,k=lookOf(p,l),floor=q?k.floor:shade(concrete,.86)
 deckFloor(s,w,floor,p,q?w.bays.filter(b=>b.band==='outer'&&well(b)):[])
 if(w.hosts&&q){
  const info=l.plan.parts.find(a=>a.key===part)!,bendy=!!(l.plan.ellipse||l.plan.venue||info.corner&&info.type==='Rounded')
  const pens:Pens={s,glass,glow,steel:metal,print,atlas:ctx.signs},tones:Tones={concrete,steel,brand:p.equipment.brand,look:k},code=l.interiors?.brief.codes.egress??'Green Guide'
  const near=w.apron,deep=w.bands.outer,hIn=w.soffit.inner,hOut=w.soffit.outer,len=w.length,furnish=p.concourse.furniture
  const low=(t:number)=>tooLow(l,d,t)
  const front=(band:Band,from:number,to:number)=>band==='outer'?new Frame(s,w.outer,from,to,(to-from)*len,1,-deep,bendy):new Frame(s,w.inner,from,to,(to-from)*len,-1,near,bendy)
  for(const [i,bay] of w.bays.entries()){
   if(bay.band==='outer'&&low(bay.at))continue
   // A room follows its wall, in short straight lengths where a measured or curved wall bends.
   const frame=front(bay.band,bay.from,bay.to)
   drawBay(frame,pens,bay,q,tones,code,i+d.level*3)
   // A room is lower than the route in front of it, under the seats and wherever the concourse is tall. Wall closes the difference.
   const over=(bay.band==='inner'?hIn:hOut)-bay.head
   if(!vertical(bay)&&over>.05){
    frame.run(s,-bay.width/2,bay.width/2,.12,bay.head,.24,over,over>.6?k.wall:k.soffit)
    if(over>.6)frame.run(s,-bay.width/2,bay.width/2,-.006,bay.head,.012,.1,k.accent)
    if(over>=1.7)upper(frame,pens,bay.head,over,q,i,bay.band==='outer'&&k.walls!=='Open')
   }
   if(well(bay))frame.run(s,-bay.width/2,bay.width/2,-.3,.008,.3,.006,'#d9b23c')
  }
  // A covered concourse is a room: walls between the rooms, a ceiling over the route. An open one is rooms standing on a deck.
  const zone=l.zones.find(z=>z.part===part)!,{over,above}=levelAbove(l,d)
  // Seen from an open concourse below, the rooms this level has under its seats need a floor of their own.
  const lower=zone.decks[zone.decks.indexOf(d)-1]
  if(lower&&l.walks[lower.key]?.open&&w.bands.inner>0){
   const edge=near-w.bands.inner-.2
   s.ribbon(w.inner,edge,-.01,w.inner,near,-.01,floor);s.ribbon(w.inner,near,-.34,w.inner,edge,-.34,shade(concrete,.72));s.ribbon(w.inner,edge,-.34,w.inner,edge,.5,shade(concrete,.9))
  }
  const covered=w.accessible,roofed=covered&&!(k.ceiling==='Open'&&!over),finished=k.ceiling==='Finished',soffit=finished?'#e6e3db':k.soffit
  if(covered){
   const walls=wallsOf(l,d,above)
   let n=d.level
   if(deep&&!low(.5)){
    const first=gatesBefore(l,part)
    for(const [a,b] of walls.outer){
     if(k.walls!=='Open'){wall(front('outer',a,b),pens,hOut,k,q,n++,bendy,furnish);continue}
     guard(front('outer',a,b),pens,deep,k)
     if(roofed)lit.ribbon(w.outer,-deep,hOut,w.outer,0,hOut,shade(soffit,.9),a,b)
    }
    for(const [i,[a,b]] of walls.ways.entries()){
     gate(front('outer',a,b),pens,hOut,deep,k,k.gates==='Plain'?undefined:k.gates==='Compass'?'gate:'+part:'gate:'+(first+i)%gateSigns)
     if(roofed)lit.ribbon(w.outer,-deep,hOut,w.outer,0,hOut,shade(soffit,.9),a,b)
    }
   }
   const row=d.rows.find(r=>r.holes.some(h=>h.kind==='portal')),holes=row?.holes.filter(h=>h.kind==='portal')??[]
   const prefix=k.prefixes[d.level]?'prefix:'+d.level:undefined
   if(w.open){
    // Open to the bowl: a rail to lean on behind the back row, and each block of seats named over the head of its aisle.
    const sections=d.config.sections
    if(w.suited)wall(front('inner',0,1),pens,Math.min(hIn,p.suites.height),k,q,n++,bendy,false)
    else{
     overlook(new Frame(s,w.inner,0,1,len,1,0,bendy),pens,k,q,furnish)
     for(const [i,[t,v]] of carts(p,w,above).entries()){
      const half=1.6/len
      cart(new Frame(s,w.inner,t-half,t+half,3.2,1,v,bendy),new Frame(s,w.inner,t-half,t+half,3.2,-1,v+2,bendy),pens,k,i+d.level)
     }
     if(p.concourse.signs&&len/sections>3)for(let i=0;i<sections;i++){
      const t=(i+.5)/sections,f=front('inner',t-1.1/len,t+1.1/len)
      for(const side of [-1,1])f.box(metal,side*.8,.02,0,.06,.06,2.3,steelDark)
      numbered(f,pens,2.3,k,sectionNumber(l,d,i,k.numbering==='Plain'),prefix)
     }
    }
   }else{
    for(const [a,b] of walls.inner)wall(front('inner',a,b),pens,hIn,k,q,n++,bendy,furnish)
    for(const [i,[a,b]] of w.portals.entries())vomitory(front('inner',a,b),pens,hIn,k,sectionNumber(l,d,holes[i]?.section??i,k.numbering==='Plain'),prefix)
   }
  }
  const aisle=w.aisle,lane=new Frame(s,w.inner,0,1,len,1,near,bendy)
  // What hangs from a ceiling is set out across its span.
  const span=ceilingSpan(w,above)
  const route=w.open?new Frame(s,w.outer,0,1,len,-1,-deep,bendy):lane,height=(v:number)=>w.open?hOut:hIn+(hOut-hIn)*v/Math.max(.1,aisle)
  if(aisle>2.4){
   // The floor: a dark border and a line of the venue's colour along each wall, and joints as its finish is laid.
   const inlay=k.inlay,y=.008,[joint,across,along]=jointing(k,floor)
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
   }else if(w.open){
    // The floor is wider at some places than at others, so its joints run from one edge to the other.
    const count=Math.min(180,Math.round(len/across))
    for(let i=0;i<count;i++){const t=(i+.5)/count;s.ribbon(w.inner,.3,y,w.outer,-deep-.6,y,joint,t-.018/len,t+.018/len)}
   }else{
    const thin=along?.016:.035
    for(const u of lane.along(Math.min(180,Math.round(len/across))))lane.box(s,u,aisle/2,.002,thin,aisle-1.2,.006,joint)
    if(along)for(let v=.6+along;v<aisle-.7;v+=along)s.ribbon(w.inner,near+v-thin/2,y,w.inner,near+v+thin/2,y,joint)
   }
  }
  if(roofed){
   // The ceiling is lit from below by the concourse's own lights, which the sun and sky never reach, so it is drawn at its lit colour.
   const under=shade(soffit,.9)
   if(w.open){
    lit.ribbon(w.outer,-deep-span,hOut,w.outer,-deep,hOut,under)
    // The edge of the floor above shows as a beam along the open side.
    route.run(lit,-len/2,len/2,span+.2,hOut-.55,.4,.9,shade(soffit,.7))
   }else lit.ribbon(w.inner,near,hIn,w.outer,-deep,hOut,under)
   if(finished&&q>1){
    // A finished ceiling is laid in tiles on a grid.
    const grid=shade(soffit,.78)
    for(const u of route.along(Math.min(160,Math.round(len/1.2))))lit.beam(route.point(u,.05,hIn-.006),route.point(u,span-.05,hOut-.006),.03,.012,grid)
   }
   // What hangs from the ceiling stays clear of people's heads, so a low concourse carries less.
   const mid=span*.5,top=height(mid),room=top-2.25
   // A hung sign needs the ceiling clear of it from end to end. Under a ceiling that slopes it is shorter and hangs to the high side.
   const fit=(c:number,b:number)=>Math.min(.56,Math.min(height(c-b/2),height(c+b/2))-2.39)
   let board=Math.min(4.4,span-.8),centre=mid,tall=fit(centre,board)
   if(tall<.3){board=Math.min(board,Math.max(2,span*.45));centre=hOut>hIn?span-.4-board/2:.4+board/2;tall=fit(centre,board)}
   tall=Math.min(tall,board/6.7);board=tall*6.7
   const signs=p.concourse.signs&&span>3.2&&tall>=.26
   if(!finished&&span>3){
    // A beam across the route at every column, no deeper than leaves the hung signs in view, and under them an air duct, a cable tray and the sprinkler main.
    const drop=Math.min(top>4.4?.8:.48,room-(signs?tall+.06:0))
    if(drop>=.15)for(const t of w.columns){const u=(t-.5)*len;lit.beam(route.point(u,.2,hIn-drop/2),route.point(u,span-.2,hOut-drop/2),.4,drop,shade(soffit,.7))}
    if(room>=1)route.run(metal,-len/2+.8,len/2-.8,span*.27,height(span*.27)-.95,.62,.36,'#b9bec1')
    if(room>=.4){
     route.run(metal,-len/2+.8,len/2-.8,span*.74,height(span*.74)-Math.min(.62,room-.1),.32,.06,'#7d858a')
     route.run(metal,-len/2+.8,len/2-.8,span*.6,height(span*.6)-Math.min(.58,room-.12),.07,.07,'#a8382c')
    }
   }
   // A line of lights down the middle of the route: hung where the services show, set in where the ceiling is finished.
   // In a tall concourse they come down to a storey and a bit above the floor.
   const hang=finished||room<.35?0:Math.min(Math.max(.3,top-roomHeight-.4),room-.1)
   for(const u of route.along(Math.max(1,Math.round(len/4.6)),.8)){
    if(!hang){route.box(glow,u,mid,top-.03,2.3,.22,.025,'#fff4dc');continue}
    route.box(glow,u,mid,top-hang,2.3,.11,.05,'#ffeccb');route.box(metal,u,mid,top-hang+.05,2.34,.15,.05,steelDark)
    if(q>1)for(const x of [-1,1])route.box(metal,u+x,mid,top-hang+.1,.015,.015,hang-.1,steelDark)
   }
   if(signs){
    // Signs hung across the route say what lies each way. They read from both sides.
    // They hang at head clearance, under the line of lights, so the lights never stand in front of them.
    const y=2.25,R=route.reads
    for(const [i,u] of hungSigns(len).map(t=>(t-.5)*len).entries()){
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
   for(const u of lane.along(Math.max(1,Math.round(len/12)),3)){lane.box(metal,u,.3,0,.12,.12,4.3,steelDark);lane.box(metal,u,.9,4.3,.1,1.3,.08,steelDark);lane.box(glow,u,1.4,4.22,.5,.3,.07,'#fff1d2')}
  }
 }
 parts.emit(s,'Public concourse')
 parts.emit(lit,'Concourse ceiling','lamp')
 parts.emit(glass,'Concourse glazing','glass',{cast:false})
 parts.emit(metal,'Stairs, rails and counters','metal')
 parts.emit(glow,'Concourse lighting and wayfinding','lamp',{cast:false})
 parts.emit(print,'Concourse signs and graphics','graphic',{cast:false,map:ctx.signs?.map,lent:true})
 return parts.list
}
