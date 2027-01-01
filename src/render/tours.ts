/**
 * The tours on offer: the visit from the gate to the farthest seat, and shorter ones that go through one part of the
 * building. Each is planned from the rooms the design really has, so two venues seldom have the same stops.
 */
import {Vector3} from 'three'
import {flight,rampPlan,stairPlan,type Bay} from '../engine/circulation'
import {spiralPoint,spiralFloor,spirals,type Spiral} from '../engine/spirals'
import {routesFor} from '../interiors/routes'
import {machine} from '../geometry/stairs'
import type {Deck,Layout} from '../engine/layout'
import {distanceAt} from '../engine/plan'
import {carveryIsland,cuisineOf,type Cuisine} from '../geometry/food'
import {Frame,bayFrame} from '../geometry/interiors'
import {lookOf} from '../geometry/naming'
import {Sweep} from '../geometry/surface'
import {planUndercroft,type CroftRoom} from '../engine/undercroft'
import {teamPoint,teamsOf,turnOf,type TeamLevel,type TeamRoom} from '../geometry/team-level'
import {walkoutOf} from '../geometry/walkout'
import type {Look} from '../interiors/look'
import {clamp,isCorner,type Project} from '../model/project'
import {tunnelView,vec} from './cameras'
import {deckName,planTour,type Fact,type Shot,type Stop} from './tour'

export const tourIds=['visit','food','ways','rooms','team'] as const
export type TourId=typeof tourIds[number]
export type TourPlan={id:TourId;title:string;about:string;stops:Stop[]}
type Found={d:Deck;bay:Bay;index:number;f:Frame;floor:number}

/** Every room on the concourses, with the frame it is drawn in. */
function rooms(l:Layout):Found[]{
 return l.decks.flatMap(d=>{
  const w=l.walks[d.key]
  if(!w?.hosts||!w.accessible)return[]
  const sweep=new Sweep(l.plan,d.part)
  return w.bays.map((bay,index)=>({d,bay,index,floor:w.floor,f:bayFrame(sweep,w,bay)}))
 })
}
const point=(r:Found,u:number,v:number,y:number)=>vec(r.f.point(u,v,y))
/** How far back from a front the walkway lets someone stand. */
const back=(l:Layout,r:Found,want:number)=>Math.min(want,l.walks[r.d.key].aisle-.7)
/** Walk along a front, looking at it. */
function past(l:Layout,r:Found,far=3.4,y=1.35):Shot[]{
 const v=-back(l,r,far),reach=Math.min(r.bay.width*.38,7)
 return[-1,0,1].map(k=>({position:point(r,k*reach,v,1.66),target:point(r,k*reach*.35+reach*.2,.6,y)}))
}
/** The same on a tall, narrow screen: walk up to a front from one end of it, so that its whole length is in view. */
function upTo(l:Layout,r:Found,far=3.4,y=1.5):Shot[]{
 // Leave a margin at the end of the host. Clamping the station later
 // would pin all three poses to the joint with the neighbouring stand.
 const start=distanceAt(l.walks[r.d.key].path,r.bay.at)
 const v=-back(l,r,far),from=Math.min(r.bay.width/2+2.2,start-.4)
 return[[-from,-.18],[-from*.8,-.12],[-from*.62,-.05]].map(([u,k])=>({position:point(r,u,v,1.66),target:point(r,k*r.bay.width,0,y)}))
}
/** In at the door, then along the room. The doors are in the middle of a front. */
function into(l:Layout,r:Found,side:1|-1=1,limit=Infinity):Shot[]{
 // A shallow room is seen from the middle of its depth, or one of its long walls fills the view.
 const w=r.bay.width,d=r.bay.depth,u=Math.min(w*.3,6)*side,v=Math.min(limit,d<5.5?d*.45:clamp(d*.2,.95,1.9))
 return[
  {position:point(r,0,-back(l,r,2.6),1.66),target:point(r,0,d*.7,1.35)},
  {position:point(r,0,Math.min(.9,limit),1.66),target:point(r,-u*.8,d*.62,1.2)},
  {position:point(r,u*.55,v,1.66),target:point(r,-w*.3*side,d*.62,1.05)},
 ]
}
const stop=(p:Project,r:Found,id:string,title:string,line:string,facts:Fact[],shots:Shot[],more:Partial<Stop>={}):Stop=>({
 id,title,line,facts,shots,place:deckName(p,r.d),target:'concourse',edit:'Edit concourses',fov:72,hold:.72,light:'Daylight',
 room:{deck:r.d.key,bay:r.index},...more})
const proper=(s:string)=>s.toLowerCase().replace(/(^|[\s&-])([a-z])/g,(_,a,b)=>a+b.toUpperCase()).replace(/\bBbq\b/i,'BBQ')
const metres=(n:number)=>Math.round(n*10)/10
const served:Record<Cuisine,string>={
 pizza:'A brick oven with the fire in view.',smokehouse:'The smoker runs behind the counter, with split logs stacked beside it.',grill:'Burgers and hot dogs off a flat-top grill.',chicken:'Fryers along the back, baskets up.',
 coffee:'An espresso machine, grinders, and cakes under glass.',bakery:'Baked goods set out under glass.',tacos:'A tiled counter and a hot plate.',noodles:'Steamer baskets stacked under red lanterns.',seafood:'The catch laid out on ice.',
 sweets:'Tubs of ice cream and sweets under curved glass.',market:'Take it off the shelf and pay on the way out.',carvery:'Carved to order under heat lamps.',salad:'Cold dishes to choose from under glass.',pub:'Pies and rolls from a warm cabinet.'}

/** Food halls and buffets first, then stands that each cook something different, then bars. */
function food(p:Project,l:Layout,all:Found[]):Stop[]{
 const k=lookOf(p,l),stops:Stop[]=[],named=(r:Found)=>r.bay.place===undefined?undefined:k.places[r.bay.place]
 const index=new Map<Found,number>()
 for(const r of all)index.set(r,l.walks[r.d.key].bays.indexOf(r.bay)+r.d.level*3)
 for(const r of all){
  const n=named(r)
  if(n?.style==='Market')stops.push(stop(p,r,'food-'+r.bay.place,n.name,'Walk in, fill a tray from the crates, the fridges and the hot table, and scan it on the way out.',[['Checkouts',String(Math.round(r.bay.units))],['Floor',metres(r.bay.width)+' × '+metres(r.bay.depth)+' m']],into(l,r)))
  if(n?.style==='Carvery')stops.push(stop(p,r,'food-'+r.bay.place,n.name,'A buffet to walk round, carving stations along the back, and tables to eat at.',[['Floor',metres(r.bay.width)+' × '+metres(r.bay.depth)+' m']],into(l,r,-1,carveryIsland(r.bay.depth).front-.4)))
 }
 const seen=new Set<Cuisine>()
 for(const r of [...all].filter(r=>r.bay.kind==='stand'&&!['Market','Carvery'].includes(named(r)?.style??'')&&r.bay.width>4).sort((a,b)=>a.d.level-b.d.level||b.bay.width-a.bay.width)){
  const name=named(r)?.name??k.stands[index.get(r)!%k.stands.length],c=cuisineOf(name)
  if(seen.has(c)||seen.size>3)continue
  seen.add(c);stops.push(stop(p,r,'stand-'+c,proper(name),served[c],[['Points of sale',String(Math.round(r.bay.units))],['Counter',r.bay.width]],past(l,r),{narrow:upTo(l,r)}))
 }
 let bars=0
 const poured=new Set<string>(),pours:Record<string,string>={Pub:'Dark panelling and brass, like a pub on the corner.',Taproom:'Brewing tanks behind the counter and a long row of taps.',Kegs:'Kegs stacked to the ceiling over the taps.'}
 for(const r of [...all].filter(r=>r.bay.kind==='bar').sort((a,b)=>Number(b.bay.place!==undefined)-Number(a.bay.place!==undefined)||b.bay.width-a.bay.width)){
  const n=named(r),name=n?.name??k.bars[index.get(r)!%k.bars.length],key=n?.style??(poured.has('plain')?name:'plain')
  if(poured.has(key)||stops.some(s=>s.title===proper(name))||bars>1)continue
  bars++;poured.add(key);stops.push(stop(p,r,'bar-'+bars,proper(name),pours[key]??'Stools along the counter and bottles on lit shelves.',[['Counter',r.bay.width]],past(l,r,3,1.5),{narrow:upTo(l,r,3,1.6),light:'Sunset'}))
 }
 return stops
}
const builds:Record<string,string>={Concrete:'Cast concrete flights with steel rails.',Core:'A painted core with the stair folded inside it.',Steel:'Open steel treads between trussed strings.',Glass:'Glass sides and timber treads.',Curved:'White, rounded sides that turn at the landings.',Brick:'Brick walls with a window onto the stair.'}
const lined:Record<string,string>={Precast:'Steel handrails follow the concrete walls out to the seats.',Arched:'A vaulted passage under the seats.',Canted:'Slim lights follow the angled walls under the seats.',Hoops:'Rings of light, one after another.',Timber:'Slatted timber under a pitched ceiling.',Tiled:'Glazed tile, like a station.',Steel:'Ribbed sheet between bolted frames.',Mural:'Painted from wall to wall.'}
/** Look from the boarding landing into a flight. From the long side
 * of a shaft the guard and the underside hide most of the machinery. */
function boarding(l:Layout,r:Found){
 const {bay:b,f}=r,y=-b.rise
 if(b.kind==='escalator'){
  const m=machine(f,b)
  const focus=Math.min(5.6,m.upper-m.lower),v=b.units*flight.escalator/2
  const target=vec(m.point(m.lower+focus,v,y+.87+b.rise*focus/(m.upper-m.lower)))
  return [0,.5,1].map(t=>({position:point(r,m.start-1.98+t*1.36,v-(1-t)*.38,y+1.66),target}))
 }
 const code=l.interiors!.brief.codes.egress,ramp=b.kind==='ramp'
 const steps=stairPlan(b.rise,code,b.width),slope=rampPlan(b.rise,code)
 const legs=ramp?slope.flights:steps.flights,entry=(b.exit??1)*(legs%2?-1:1)
 const v=(b.depth-flight.wall)/4+(entry>0?(b.depth+flight.wall)/2:0)
 const at=(fromEnd:number)=>entry*(b.width/2-fromEnd)
 const rise=ramp?slope.drop:steps.counts.at(-1)!*steps.riser
 const target=point(r,at(b.width-flight.landing),v,y+rise+1.03)
 return [0,.5,1].map(t=>({position:point(r,at(.45+t*.96),v-(1-t)*.32,y+1.66),target}))
}
/** Establish the scale from outside, then follow the walking line
 * at eye level, looking across the central light well. */
function ringStops(p:Project,room:Found,r:Spiral,count:number){
 const top=r.landings.at(-1)!,mid=(top.floor+r.grade)/2
 const exterior=(distance:number)=>[-.085,-.045,0].map(t=>({
  position:vec(spiralPoint(r,.5+t,distance,top.floor+8-35*t)),
  target:vec({x:r.x,y:mid+1.7,z:r.z}),
 }))
 const path=Array.from({length:8},(_,i)=>{
  const t=top.turn-.36+.04*i
  return{
   position:vec(spiralPoint(r,t,r.inner+2.1,spiralFloor(r,t)+1.66)),
   target:vec(spiralPoint(r,t+.157,r.inner+.2,spiralFloor(r,t+.157)+1.24)),
  }
 })
 const levels=r.landings.filter(k=>k.key!=='plaza')
 return[
  stop(p,room,'ramp','Spiral ramps',routesFor(p)!.ramp!,[['Ramps',String(count)],['Concourse levels',String(levels.length)]],exterior(42),
   {narrow:exterior(56),target:'structure',edit:'Edit structure',place:'Corner of the bowl',fov:54,hold:.5}),
  stop(p,room,'ramp-walk','On the ramp','Level bridges connect the rising walkway to the concourses.',[['Clear span across the center',r.inner*2]],path,
   {target:'structure',edit:'Edit structure',place:'Upper approach',fov:78,hold:.42}),
 ]
}
/** The ways up and the ways out to the seats, one on each level. */
function ways(p:Project,l:Layout,all:Found[]):Stop[]{
 const k=lookOf(p,l),stops:Stop[]=[],most=(kind:Bay['kind'])=>all.filter(r=>r.bay.kind===kind).sort((a,b)=>a.d.level-b.d.level||Number(isCorner(a.d.part))-Number(isCorner(b.d.part))||b.bay.width-a.bay.width)[0]
 const tunnels=[0,1,2,3].flatMap(level=>{
  // Prefer a different stand from the main visit. Stop at the first drawn passage.
  const rank=(d:Deck)=>d.part==='west'?0:d.part==='north'?1:2
  for(const d of l.decks.filter(d=>d.level===level).sort((a,b)=>rank(a)-rank(b))){
   const w=l.walks[d.key]
   if(!w?.accessible||!w.hosts||w.open||!w.portals.length)continue
   // Show the doorway in context when there is space on the seating side.
   const view=tunnelView(l,d,.5,w.gallery?3:Math.min(3,w.aisle*.6))
   if(view)return [{d,w,view}]
  }
  return []
 })
 const tunnel=({d,w,view}:typeof tunnels[number],i:number):Stop=>{
  return{id:'tunnel-'+d.level,title:tunnels.length<2?'Tunnel':i?i<tunnels.length-1?'Middle tunnel':'Upper tunnel':'Lower tunnel',place:deckName(p,d),line:lined[k.tunnels],facts:[['Covered length',view.length],['Tunnels in this tier',String(w.portals.length)]],
   target:d.key,edit:'Edit tier',shots:view.shots,fov:65,hold:.52,light:'Daylight'}
 }
 if(tunnels[0])stops.push(tunnel(tunnels[0],0))
 const routes=routesFor(p),towers=spirals(l)
 const r=towers.find(r=>r.part==='se')??towers[0]
 const gate=r&&all.find(x=>x.d.part===r.part&&x.bay.spiral)
 if(gate&&!p.hidden.includes('structure'))stops.push(...ringStops(p,gate,r,towers.length))
 // A boarding landing on the floor below belongs to the deck below,
 // even though its geometry is built with the arrival above it.
 const trip=(kind:Bay['kind'])=>{
  const group=all.filter(r=>r.bay.kind===kind&&r.bay.rise>0&&!r.bay.spiral)
  const room=group.sort((a,b)=>Number(!a.d.level)-Number(!b.d.level)||a.d.level-b.d.level||Number(isCorner(a.d.part))-Number(isCorner(b.d.part))||b.bay.units-a.bay.units)[0]
  if(!room)return
  const {d,bay}=room
  const start=l.decks.find(x=>x.part===d.part&&Math.abs((l.walks[x.key]?.floor??Infinity)-room.floor+bay.rise)<.01)
  const place=bay.name??(start?deckName(p,start):'Ground entrance')
  const count=group.filter(x=>x.bay.first).length
  const machines=group.reduce((sum,x)=>sum+x.bay.units,0)
  const moving=kind==='escalator',ramp=kind==='ramp'
  const title=moving?'Escalators':ramp?'Ramp':'Stairs'
  const line=moving?routes?.escalator??'Flat boarding plates lead onto the moving steps.':
   ramp?routes?.ramp??'Sloping runs turn at level landings.':routes?.stair??builds[k.stairs]
  stops.push(stop(p,room,kind,title,line,[['Climb',bay.rise],[moving?'Escalators':ramp?'Ramps':'Stairways',String(moving?machines:count)]],boarding(l,room),{place,fov:78,hold:.4}))
 }
 trip('ramp');trip('stair');trip('escalator')
 const lift=most('lift')
 if(lift)stops.push(stop(p,lift,'lift',k.words.lifts==='ELEVATORS'?'Elevators':'Lifts',routes?.lift??'Step-free access between concourses.',[['Cars here',String(lift.bay.units)]],past(l,lift,3.4,1.5),{place:lift.bay.name??deckName(p,lift.d),narrow:upTo(l,lift,3.4,1.5)}))
 for(const [i,t] of tunnels.entries())if(i)stops.push(tunnel(t,i))
 return stops
}
/** A club's bar is on one side of its door and its buffet on the other, by turns, so stand at the bar's end and look back. */
const towardBuffet=(l:Layout,r:Found)=>(l.walks[r.d.key].bays.indexOf(r.bay)+r.d.level*3)%2?-1:1
/** Clubs, the suites, the museum and the shop. */
function hospitality(p:Project,l:Layout,all:Found[],visit:Stop[]):Stop[]{
 const k=lookOf(p,l),stops:Stop[]=[],styles:Record<string,string>={Classic:'Timber panelling, brass, and dark leather.',Modern:'Terrazzo, pale stone and soft seats.',Loft:'Bare brick, black steel and tan leather.',Coastal:'Pale boards and sea colours.'}
 const clubs=all.filter(r=>r.bay.kind==='lounge').sort((a,b)=>b.bay.width*b.bay.depth-a.bay.width*a.bay.depth),taken=new Set<string>()
 for(const r of clubs){
  const name=r.bay.place===undefined?proper(k.club):k.places[r.bay.place].name
  if(taken.has(name)||taken.size>3)continue
  taken.add(name);stops.push(stop(p,r,'club-'+taken.size,name,styles[k.lounge]+' A buffet, a bar, and tables between them.',[['Guests',String(Math.round(r.bay.units))],['Floor',Math.round(r.bay.width*r.bay.depth)+' m²']],into(l,r,towardBuffet(l,r)),{light:taken.size%2?'Golden hour':'Daylight'}))
 }
 const suite=visit.find(s=>s.id==='suite')
 if(suite)stops.push({...suite})
 const hall=all.find(r=>r.bay.place!==undefined&&k.places[r.bay.place].kind==='museum')
 if(hall)stops.push(stop(p,hall,'museum',k.places[hall.bay.place!].name,'Lit cases down the room, and the venue’s history on the walls.',[['Floor',Math.round(hall.bay.width*hall.bay.depth)+' m²']],into(l,hall)))
 const shop=all.filter(r=>r.bay.kind==='shop'&&(r.bay.place===undefined||k.places[r.bay.place].kind==='shop')).sort((a,b)=>b.bay.width*b.bay.depth-a.bay.width*a.bay.depth)[0]
 if(shop)stops.push(stop(p,shop,'shop',proper(k.shop),'Shirts on the walls, and stock folded on tables.',[['Floor',Math.round(shop.bay.width*shop.bay.depth)+' m²']],into(l,shop,-1)))
 return stops
}
const finished:Record<Look['passage'],string>={Concrete:'Bare concrete, the marks of its boards, and one line of light.',Mosaic:'A ribbon of small tiles in the venue’s colours, all the way out.',Screens:'Moving pictures on both sides, and no daylight until the end.',Club:'Guests behind glass on one side, and the field ahead.',Lit:'Rings of light that close up toward the field.',Panelled:'Timber walls, and shirts from the venue’s past in frames.',Heritage:'Glazed walls and old pictures, as it might have been built.',Painted:'The team’s colours, and arrows all the way out.'}
/** From the corridor of the teams' rooms, or down the steps from a guarded door, along the passage and out between the front rows. */
function walk(p:Project,l:Layout):Stop|undefined{
 const d=l.decks.find(d=>l.walks[d.key]?.players),x=d&&walkoutOf(p,l,d)
 if(!d||!x)return
 const t=x.passage,L=t.length,at=(f:number,x=0)=>vec(t.at(f,x,1.66)),k=lookOf(p,l),beyond=L+d.rows[x.stop].back.d0-d.front.d0
 // At the field the walk stops at the last hoop, with the stand opposite in view.
 const out=vec(t.at(Math.min(beyond+.6,beyond+d.front.d0),0,1.66)),ahead=vec(t.at(L+26,0,2.6)),line=[at(x.teams?-1.5:x.closed?1.2:.9,x.foot?.75:0),...x.foot?[at(x.foot*.55,.75),at(x.foot+1,.6)]:[],at(x.foot+(L-x.foot)*.5),at(L-1),out]
 return{id:'walkout',descent:x.flights.length?{origin:at(0),axis:vec(t.forward),flights:x.flights,going:x.going,rise:x.rise}:undefined,title:'Players’ tunnel',place:deckName(p,d),line:finished[k.passage],facts:[['Length',beyond],...(x.drop>.1?[['Down to the field',x.drop] as Fact]:[])],target:d.key,edit:'Edit tier',
  shots:line.map((position,i)=>({position,target:i===line.length-1?ahead:i>=line.length-3?vec(t.at(L+10,0,1.5)):vec(t.at(Math.max(x.foot,0)+(L-x.foot)*.55,0,1.3))})),fov:74,hold:.5,light:'Daylight'}
}
/** The back of house on the level of the floor, where an arena has one: a team's room, the way out, the press and the docks. */
function backstage(p:Project,l:Layout,field:Stop|undefined):Stop[]{
 const u=planUndercroft(p,l)
 if(!u)return[]
 const at=(s:number,d:number,y=1.66)=>{const q=u.place(s,d);return new Vector3(q.x,y,q.z)},mid=(u.corridor[0]+u.corridor[1])/2
 const common={place:'Event level',target:'concourse' as const,edit:'Edit concourses',fov:78,hold:.6,light:'Daylight' as const}
 const size=(r:CroftRoom):Fact=>{const a=at(r.from,(r.d0+r.d1)/2),b=at(r.to,(r.d0+r.d1)/2);return['Floor',Math.round(a.distanceTo(b)*(r.d1-r.d0))+' m²']}
 /** In at the door, and a slow look across the room. */
 const inside=(kind:CroftRoom['kind'],title:string,line:string):Stop[]=>{
  const r=u.rooms.findLast(r=>r.kind===kind)
  if(!r)return[]
  const way=r.side==='out'?1:-1,near=r.side==='out'?r.d0:r.d1,door=r.doors[0].at,c=(r.from+r.to)/2,far=near+way*(r.d1-r.d0)*.8
  return[{...common,id:'croft-'+kind,title,line,facts:[size(r)],shots:[{position:at(door,near-way*1.4),target:at(door,far,1.4)},{position:at(door,near+way*1.3),target:at(c,far,1.35)},{position:at(door,near+way*1.9),target:at(c+(r.to-r.from)*.3,far,1.35)}]}]
 }
 const home=u.rooms.findLast(r=>r.kind==='lockers')!,m=u.mouths.reduce((a,b)=>Math.abs(a.at-home.from)<=Math.abs(b.at-home.from)?a:b),from=home.doors[0].at
 const out:Stop={...common,id:'walkout',title:'Players’ tunnel',line:'Along the corridor under the seats, and in at the corner of the floor.',facts:[['Corridor',u.length]],
  shots:[{position:at(from+4,mid),target:at(m.at-4,mid,1.5)},{position:at(m.at+.6,mid),target:at(m.at,8,1.5)},{position:at(m.at,12),target:at(m.at,-6,1.6)},{position:at(m.at,1.4),target:new Vector3(0,3,0)}]}
 return[...inside('lockers','Locker room','A place for every player, and the team’s colours underfoot.'),out,...field?[{...field,line:'Out into the noise.'}]:[],
  ...inside('press','Press room','Desks for the writers, and every game on the wall.'),...inside('marshalling','Loading dock','Where the trucks back in, and a show becomes a game overnight.')]
}
/** In at the doors of a room on the teams' level, and along it. */
function teamStop(p:Project,l:Layout,t:TeamLevel,r:TeamRoom,id:string,title:string,line:string):Stop{
 const d=l.decks.find(d=>d.key===t.deck)!,way=r.band==='field'?-1:1,front=way<0?r.v1:r.v0,far=way<0?r.v0:r.v1,deep=r.v1-r.v0
 const at=(u:number,v:number,y:number)=>vec(teamPoint(t,u,v,y)),side=r.kind==='press'?turnOf(t,r.band):r.door.u>(r.u0+r.u1)/2?1:-1,end=side>0?r.u0:r.u1,clear=t.post+.4
 // The view goes to the longer side of the doorway, and not through a post.
 const inside=[.5,.8,1.1,1.4,0].map(k=>r.door.u+side*Math.min(k,Math.abs((side>0?r.u1:r.u0)-r.door.u)-.7)).find(u=>!t.posts.some(([x,v])=>Math.hypot(x-u,v-front-way*1.5)<clear))??r.door.u
 return{id,title,line,facts:[['Floor',Math.round((r.u1-r.u0)*deep)+' m²']],place:deckName(p,d),target:d.key,edit:'Edit tier',fov:74,hold:.72,light:'Daylight',shots:[
  {position:at(r.door.u,front-way*1.9,1.66),target:at(r.door.u,far,1.3)},
  {position:at(r.door.u,front+way*.7,1.66),target:at(r.door.u+(end-r.door.u)*.25,far,1.15)},
  {position:at(inside,front+way*1.5,1.66),target:at(r.door.u+(end-r.door.u)*.7,front+way*deep*.72,1.05)},
 ]}
}
/** From the dressing room to the field, and the questions afterwards. */
function team(p:Project,l:Layout,all:Found[],visit:Stop[]):Stop[]{
 const k=lookOf(p,l),of=(kind:string)=>all.find(r=>r.bay.place!==undefined&&k.places[r.bay.place].kind===kind),stops:Stop[]=[],size=(r:Found):Fact=>['Floor',Math.round(r.bay.width*r.bay.depth)+' m²']
 const home=of('dressing'),press=of('press'),field=visit.find(s=>s.id==='field'),t=teamsOf(p,l)
 if(p.concourse.undercroft){const list=backstage(p,l,field);if(list.length)return list}
 const level=(kind:TeamRoom['kind'],id:string,title:string,line:string)=>{const r=t?.rooms.find(r=>r.kind===kind);if(t&&r)stops.push(teamStop(p,l,t,r,id,title,line))}
 const stalls='A stall for every player, and the team’s table under a ring of light.',podium='Cameras at the back, and a table in front of the venue’s colours.'
 if(home)stops.push(stop(p,home,'dressing','Dressing room',stalls,[size(home)],into(l,home)))
 level('home','dressing','Dressing room',stalls)
 level('treatment','treatment',proper(k.words.teams.treatment),'Couches in rows, and the medical staff’s cupboards along the back.')
 const way=walk(p,l)
 if(way)stops.push(way)
 if(field&&stops.length)stops.push({...field,line:'Out into the noise.'})
 level('interviews','interviews',proper(k.words.teams.interviews),'The first questions, a few steps from the field.')
 if(press)stops.push(stop(p,press,'press','Press conference',podium,[size(press)],into(l,press,1)))
 level('press','press','Press conference',podium)
 return home||press||way?stops:[]
}
/** Every tour this design can offer. The visit always comes first, and one with too little to see is left out. */
export function planTours(p:Project,l:Layout):TourPlan[]{
 const visit=planTour(p,l),tours:TourPlan[]=[{id:'visit',title:'The visit',about:'From the gate to your seat',stops:visit}]
 if(!visit.length||p.hidden.includes('concourse'))return tours
 const all=rooms(l),add=(id:TourId,title:string,about:string,stops:Stop[])=>{if(stops.length>1)tours.push({id,title,about,stops})}
 add('food','Food and drink','Markets, buffets, stands and bars',food(p,l,all))
 const connections=ways(p,l,all)
 const title=connections.some(x=>x.id==='ramp')?'Tunnels and ramps':connections.some(x=>x.id==='stair')?'Tunnels and stairs':'Tunnels and access'
 add('ways',title,'Between levels and out to the seats',connections)
 add('rooms','Clubs and suites','Clubs, suites and the shop',hospitality(p,l,all,visit))
 add('team','With the team','Dressing room, tunnel, field and press',team(p,l,all,visit))
 return tours
}
