/**
 * A concourse seen from far off: its floor, walls and ceiling, and a flat front for each room in the room's own tones,
 * with nothing standing inside. It is what the model holds of every concourse the camera is not near, at a small part of
 * the memory, and it keeps to the same outline so the full drawing can take its place as the camera comes closer.
 */
import type {Deck} from '../engine/layout'
import {type Band,type Bay,escalatorPlan,flight,roomHeight,stairPlan} from '../engine/circulation'
import {shifted} from '../engine/plan'
import type {Look} from '../interiors/look'
import {rampLoop} from '../interiors/modules'
import type {EgressCode} from '../interiors/standards'
import {carts,ceilingSpan,concourse,deckFloor,levelAbove,lookOf,tooLow,vertical,wallsOf} from './concourse'
import {Frame,well} from './interiors'
import {Sweep,shade,type Tone} from './surface'
import {Parts,tierLift,type Context} from './types'

/** What a room's front looks like at a distance: the band over its opening, what shows below that, and its outside wall. */
function tones(bay:Bay,k:Look,i:number):{band:Tone;open:Tone;wall:Tone}{
 switch(bay.kind){
  case'stand':return{band:[k.accent,k.sign,k.second][i%k.stands.length%3],open:'#a39f95',wall:'#e3e2dc'}
  case'bar':{
   const pub=bay.place!==undefined&&k.places[bay.place]?.style==='Pub'
   return{band:pub?'#1d3329':bay.place!==undefined||i%2===0?'#17130f':k.accent,open:'#4d3d31',wall:pub?'#8a4f37':'#3a3431'}
  }
  case'shop':case'merch':return{band:bay.kind==='merch'?k.accent:shade(k.accent,.75),open:'#b9b5ab',wall:'#e7e3da'}
  case'lounge':return{band:'#17130f',open:'#5b4a3e',wall:'#4a3f38'}
  case'kitchen':case'cellar':case'pantry':return{band:'#a9aca8',open:'#969a97',wall:'#a9aca8'}
  case'firstAid':return{band:'#e9ece8',open:'#c5d3c9',wall:'#e9ece8'}
  default:return{band:'#d6d8d4',open:'#b4b9b8',wall:'#d6d8d4'}
 }
}
/** The flights of a stair, ramp or escalator: how many, how far each drops and runs, the landing at each end, and how many escalators run side by side. */
function climb(bay:Bay,code:EgressCode){
 if(bay.kind==='escalator'){const e=escalatorPlan(bay.rise);return{flights:e.legs,drop:e.drop,run:e.run,land:(bay.width-e.run)/2,lanes:Math.max(1,Math.round(bay.units))}}
 const flights=bay.kind==='ramp'?Math.max(1,Math.ceil(bay.rise/(rampLoop/2)-1e-9)):stairPlan(bay.rise,code,bay.width).flights
 return{flights,drop:bay.rise/flights,run:bay.width-2*flight.landing,land:flight.landing,lanes:0}
}

export function massing(ctx:Context,d:Deck){
 const {p,l,q}=ctx,part=d.part,w=l.walks[d.key]
 // A draft concourse is its slab, and so is one with no rooms. There is nothing lighter to draw.
 if(!q||!w.hosts)return concourse(ctx,d)
 const s=new Sweep(l.plan,part),lit=new Sweep(l.plan,part),glass=new Sweep(l.plan,part),metal=new Sweep(l.plan,part)
 const parts=new Parts({part,target:'concourse',layer:'concourse',level:d.level,lift:tierLift(d.level)+.22})
 const {concrete,steel}=p.structure,code=l.interiors?.brief.codes.egress??'Green Guide',k=lookOf(p,l),len=w.length,near=w.apron,deep=w.bands.outer,{inner:hIn,outer:hOut}=w.soffit
 const info=l.plan.parts.find(a=>a.key===part)!,bendy=!!(l.plan.ellipse||l.plan.venue||info.corner&&info.type==='Rounded')
 const {over,above}=levelAbove(l,d),finished=k.ceiling==='Finished',soffit=finished?'#e6e3db':k.soffit
 deckFloor(s,w,k.floor,p,w.bays.filter(b=>b.band==='outer'&&well(b)))
 // Set out square to the wall, as the rooms themselves are: a measured outline leans, and a room would shift as it changed.
 const line:Record<Band,Frame>={outer:new Frame(s,w.outer,0,1,len,1,-deep,bendy),inner:new Frame(s,w.inner,0,1,len,-1,near,bendy)}
 const at=(band:Band,t:number,v:number,y:number)=>line[band].point((t-.5)*len,v,y)
 /** A sheet between two lines along a band, each a distance `v` into it and a height `y`. */
 const sheet=(on:Sweep,band:Band,v0:number,y0:number,v1:number,y1:number,tone:Tone,from=0,to=1)=>{
  const n=bendy?Math.max(1,Math.ceil((to-from)*len/5)):1
  for(let i=0;i<n;i++){const a=from+(to-from)*i/n,b=from+(to-from)*(i+1)/n;on.quad(at(band,a,v0,y0),at(band,b,v0,y0),at(band,b,v1,y1),at(band,a,v1,y1),tone)}
 }
 /** A sheet standing upright `v` into a band. */
 const face=(on:Sweep,band:Band,v:number,y0:number,y1:number,tone:Tone,from=0,to=1)=>{if(y1-y0>.02)sheet(on,band,v,y0,v,y1,tone,from,to)}
 for(const [i,bay] of w.bays.entries()){
  const {band,from,to,depth,head}=bay
  if(band==='outer'&&tooLow(l,d,bay.at))continue
  if(bay.kind==='lift'){
   for(const v of [.1,depth])face(s,band,v,-bay.rise,head,'#4b5964',from,to)
   for(const t of [from,to])s.quad(at(band,t,.1,-bay.rise),at(band,t,depth,-bay.rise),at(band,t,depth,head),at(band,t,.1,head),'#4b5964')
   continue
  }
  if(vertical(bay)){
   // Stairs stand in view behind an open facade, so each flight and landing is here, without its steps.
   const t=(u:number)=>from+(to-from)*(u/bay.width+.5),moving=bay.kind==='escalator',{flights,drop,run,land,lanes}=climb(bay,code)
   const tone=moving?'#39424a':shade(concrete,1.04),each=(depth-flight.wall)/2,thick=moving?.9:.24
   for(let j=0;j<flights;j++){
    const side=j%2?-1:1,top=-j*drop-thick/2,places=moving?Array.from({length:lanes},(_,i)=>flight.escalator*(i+.5)):[j%2?depth-each/2:each/2]
    for(const v of places)s.beam(at(band,t(side*run/2),v,top),at(band,t(-side*run/2),v,top-drop),moving?1.15:each,thick,tone)
    if(j===flights-1)continue
    const u=-side*(run+land)/2,a=at(band,t(u),0,top-drop),b=at(band,t(u),depth,top-drop)
    s.beam(a,b,land,.2,shade(concrete,1.04))
   }
   for(const u of [.15-bay.width/2,bay.width/2-.15])for(const v of [.15,depth-.15])s.quad(at(band,t(u-.11),v,-bay.rise),at(band,t(u+.11),v,-bay.rise),at(band,t(u+.11),v,0),at(band,t(u-.11),v,0),steel)
   face(glass,band,.04,.1,1.1,'#a9c6cd',from,to)
   continue
  }
  const tone=tones(bay,k,i+d.level*3),split=Math.min(2.25,head-.35),high=band==='inner'?hIn:hOut
  face(s,band,0,0,split,tone.open,from,to);face(s,band,0,split,head,tone.band,from,to);face(s,band,depth,0,head,tone.wall,from,to)
  for(const t of [from,to])s.quad(at(band,t,0,0),at(band,t,depth,0),at(band,t,depth,head),at(band,t,0,head),tone.wall)
  sheet(s,band,0,head,depth,head,shade(tone.wall,.9),from,to)
  face(s,band,.1,head,high,high-head>.6?k.wall:k.soffit,from,to)
  if(band==='outer'&&k.walls!=='Open'&&high-head>=1.7){const h=Math.min(1.5,high-head-.7);face(lit,band,.06,high-.3-h,high-.3,'#e4eef2',from,to)}
 }
 const lower=l.zones.find(z=>z.part===part)!.decks.find(x=>x.level===d.level-1)
 if(lower&&l.walks[lower.key]?.open&&w.bands.inner>0){
  const edge=near-w.bands.inner-.2
  s.ribbon(w.inner,edge,-.01,w.inner,near,-.01,k.floor);s.ribbon(w.inner,near,-.34,w.inner,edge,-.34,shade(concrete,.72));s.ribbon(w.inner,edge,-.34,w.inner,edge,.5,shade(concrete,.9))
 }
 const roofed=w.accessible&&!(k.ceiling==='Open'&&!over),under=shade(soffit,.9),span=ceilingSpan(w,above)
 if(w.accessible){
  const walls=wallsOf(l,d,above),painted=k.walls==='Painted'&&k.graphics!=='Street art',plain=k.graphics==='Street art'?'#b9b3ab':k.wall
  const wall=(band:Band,h:number,from:number,to:number)=>{
   if(painted)face(s,band,0,0,1.14,k.dado,from,to)
   face(s,band,0,painted?1.14:0,h,plain,from,to)
   // From outside it is the bare back of the wall that shows.
   if(band==='outer')face(s,band,.2,0,h,k.wall,from,to)
  }
  if(deep&&!tooLow(l,d,.5)){
   for(const [a,b] of walls.outer){
    if(k.walls!=='Open'){wall('outer',hOut,a,b);continue}
    face(glass,'outer',deep-.12,.12,1.12,'#a9c6cd',a,b);face(metal,'outer',deep-.12,1.12,1.2,'#8b9296',a,b)
    if(roofed)lit.ribbon(w.outer,-deep,hOut,w.outer,0,hOut,under,a,b)
   }
   for(const [a,b] of walls.ways){
    const top=Math.min(hOut,roomHeight+.1)
    face(s,'outer',.1,Math.max(2.3,top-.5),top,k.sign,a,b);face(glass,'outer',.1,top,hOut,'#a9c6cd',a,b)
    if(roofed)lit.ribbon(w.outer,-deep,hOut,w.outer,0,hOut,under,a,b)
   }
  }
  if(!w.open)for(const [a,b] of walls.inner)wall('inner',hIn,a,b)
  else if(w.suited)wall('inner',Math.min(hIn,p.suites.height),0,1)
  else{
   // The guard and ledge along the open side, and the board over each block of seats.
   const {sections}=d.config
   glass.ribbon(w.inner,.1,.12,w.inner,.1,1.05,'#a9c6cd');s.ribbon(w.inner,.02,1.1,w.inner,.38,1.1,'#6d4c34')
   const stall=new Frame(s,w.inner,0,1,len,1,0,bendy)
   for(const [i,[t,v]] of carts(p,w,above).entries()){const u=(t-.5)*len;stall.box(s,u,v+1,0,3.05,1.95,1.07,k.counter);stall.box(s,u,v+1,2.55,3.5,2.5,.5,(i+d.level)%2?k.sign:k.accent)}
   if(p.concourse.signs&&len/sections>3)for(let i=0;i<sections;i++){const t=(i+.5)/sections;face(s,'inner',.02,2.25,2.71,k.sign,Math.max(0,t-.9/len),Math.min(1,t+.9/len))}
  }
 }
 if(w.aisle>2.4&&k.places.some(x=>x.style==='Yard lines'&&x.stand===part&&x.level===d.level)){
  const half=50*Math.min(.9144,(len-2)/120)/len
  s.ribbon(w.inner,near+.62,.01,w.inner,near+w.aisle-.62,.01,'#3f7d49',Math.max(0,.5-half),Math.min(1,.5+half))
 }
 if(roofed){
  if(w.open){
   lit.ribbon(w.outer,-deep-span,hOut,w.outer,-deep,hOut,under)
   const edge=shifted(w.outer,-deep-span-.2);lit.ribbon(edge,0,hOut-.55,edge,0,hOut+.35,shade(soffit,.7))
  }else lit.ribbon(w.inner,near,hIn,w.outer,-deep,hOut,under)
  // The line of lights down the route, each a strip that faces the floor.
  const n=Math.max(1,Math.round(len/4.6)),mid=span*.5,top=w.open?hOut:hIn+(hOut-hIn)*.5,room=top-2.25
  const y=top-(finished||room<.35?.03:Math.min(Math.max(.3,top-roomHeight-.4),room-.1)),[edge,out]=w.open?[w.outer,-deep-mid]:[w.inner,near+mid]
  for(let i=0;i<n;i++){const t=(i+.5)/n;lit.ribbon(edge,out-.09,y,edge,out+.09,y,finished?'#fff4dc':'#ffeccb',Math.max(0,t-1.15/len),Math.min(1,t+1.15/len))}
 }else if(w.accessible&&w.aisle>2.4){
  const n=Math.max(1,Math.round(len/12))
  for(let i=0;i<n;i++){const t=(i+.5)/n;metal.ribbon(w.inner,near+.3,0,w.inner,near+.3,4.3,'#2a2f33',t-.06/len,t+.06/len);lit.ribbon(w.inner,near+1.25,4.22,w.inner,near+1.55,4.22,'#fff1d2',t-.25/len,t+.25/len)}
 }
 parts.emit(s,'Public concourse')
 parts.emit(lit,'Concourse ceiling','lamp')
 parts.emit(glass,'Concourse glazing','glass',{cast:false})
 parts.emit(metal,'Stairs, rails and counters','metal')
 return parts.list
}
