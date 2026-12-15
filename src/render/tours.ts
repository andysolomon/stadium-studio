/**
 * The tours on offer: the visit from the gate to the farthest seat, and shorter ones that go through one part of the
 * building. Each is planned from the rooms the design really has, so two venues seldom have the same stops.
 */
import type {Bay} from '../engine/circulation'
import type {Deck,Layout} from '../engine/layout'
import {sample,flat} from '../engine/plan'
import {cuisineOf,type Cuisine} from '../geometry/food'
import {Frame} from '../geometry/interiors'
import {lookOf} from '../geometry/naming'
import {Sweep,radial} from '../geometry/surface'
import {mannerOf,walkoutOf,type Manner} from '../geometry/walkout'
import {clamp,isCorner,type Project} from '../model/project'
import {vec} from './cameras'
import {deckName,planTour,type Fact,type Shot,type Stop} from './tour'

export const tourIds=['visit','food','ways','rooms','team'] as const
export type TourId=typeof tourIds[number]
export type TourPlan={id:TourId;title:string;about:string;stops:Stop[]}
type Found={d:Deck;bay:Bay;f:Frame;floor:number}

/** Every room on the concourses, with the frame it is drawn in. */
function rooms(l:Layout):Found[]{
 return l.decks.flatMap(d=>{
  const w=l.walks[d.key]
  if(!w?.hosts||!w.accessible)return[]
  const sweep=new Sweep(l.plan,d.part)
  return w.bays.map(bay=>({d,bay,floor:w.floor,f:bay.band==='outer'
   ?new Frame(sweep,w.outer,bay.from,bay.to,bay.width,1,-w.bands.outer,true)
   :new Frame(sweep,w.inner,bay.from,bay.to,bay.width,-1,w.apron,true)}))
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
 const v=-back(l,r,far),from=r.bay.width/2+2.2
 return[[-from,-.18],[-from*.8,-.12],[-from*.62,-.05]].map(([u,k])=>({position:point(r,u,v,1.66),target:point(r,k*r.bay.width,0,y)}))
}
/** In at the door, then along the room. The doors are in the middle of a front. */
function into(l:Layout,r:Found,side:1|-1=1):Shot[]{
 // A shallow room is seen from the middle of its depth, or one of its long walls fills the view.
 const w=r.bay.width,d=r.bay.depth,u=Math.min(w*.3,6)*side,v=d<5.5?d*.45:clamp(d*.2,.95,1.9)
 return[
  {position:point(r,0,-back(l,r,2.6),1.66),target:point(r,0,d*.7,1.35)},
  {position:point(r,0,.9,1.66),target:point(r,-u*.8,d*.62,1.2)},
  {position:point(r,u*.55,v,1.66),target:point(r,-w*.3*side,d*.62,1.05)},
 ]
}
const stop=(p:Project,r:Found,id:string,title:string,line:string,facts:Fact[],shots:Shot[],more:Partial<Stop>={}):Stop=>({
 id,title,line,facts,shots,place:deckName(p,r.d),target:'concourse',edit:'Edit concourses',fov:72,hold:.72,light:'Daylight',...more})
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
  if(n?.style==='Carvery')stops.push(stop(p,r,'food-'+r.bay.place,n.name,'A buffet to walk round, carving stations along the back, and tables to eat at.',[['Floor',metres(r.bay.width)+' × '+metres(r.bay.depth)+' m']],into(l,r,-1)))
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
const lined:Record<string,string>={Precast:'Precast concrete, with a stripe in the venue’s colour.',Arched:'A vaulted passage under the seats.',Canted:'Leaning walls that open toward the field.',Hoops:'Rings of light, one after another.',Timber:'Slatted timber under a pitched ceiling.',Tiled:'Glazed tile, like a station.',Steel:'Ribbed sheet between bolted frames.',Mural:'Painted from wall to wall.'}
/** The ways up and the ways out to the seats, one on each level. */
function ways(p:Project,l:Layout,all:Found[]):Stop[]{
 const k=lookOf(p,l),stops:Stop[]=[],most=(kind:Bay['kind'],up=false)=>all.filter(r=>r.bay.kind===kind&&(!up||r.bay.rise>0)).sort((a,b)=>a.d.level-b.d.level||Number(isCorner(a.d.part))-Number(isCorner(b.d.part))||b.bay.width-a.bay.width)[0]
 const tunnels=[0,1,2,3].flatMap(level=>{
  const found=l.decks.filter(d=>d.level===level).flatMap(d=>{const w=l.walks[d.key],row=d.rows.findLast(r=>r.holes.some(h=>h.kind==='portal'));return w?.accessible&&w.hosts&&!w.open&&row&&w.portals.length?[{d,w,row}]:[]})
  // Not the stand the visit walks through, if another has one: there is more than one to see.
  return found.length?[found.find(x=>x.d.part==='west')??found.find(x=>x.d.part==='north')??found[0]]:[]
 })
 const tunnel=({d,w,row}:typeof tunnels[number],i:number):Stop=>{
  const of=[...w.portals].sort((a,b)=>Math.abs(a[0]+a[1]-1)-Math.abs(b[0]+b[1]-1))[0],t=(of[0]+of[1])/2,mouth=sample(l.plan,d.part,t,flat(row.front.d0,w.floor+1.66)),door=vec(radial(sample(l.plan,d.part,t,w.inner),0,w.apron+Math.min(3,w.aisle*.6),1.66)),inward=vec(radial(mouth,0,-14,-.5)),go=(n:number)=>vec(radial(mouth,0,n))
  return{id:'tunnel-'+d.level,title:tunnels.length<2?'Tunnel':i?i<tunnels.length-1?'Middle tunnel':'Upper tunnel':'Lower tunnel',place:deckName(p,d),line:lined[k.tunnels],facts:[['Length',Math.hypot(door.x-mouth.x,door.z-mouth.z)-Math.min(3,w.aisle*.6)],['Tunnels in this tier',String(w.portals.length)]],
   target:d.key,edit:'Edit tier',shots:[{position:door,target:inward},{position:go(3),target:inward},{position:go(.7),target:inward}],fov:74,hold:.3,light:'Daylight'}
 }
 if(tunnels[0])stops.push(tunnel(tunnels[0],0))
 const stair=most('stair',true)??most('stair')
 if(stair)stops.push(stop(p,stair,'stair','Stairs',builds[k.stairs],[['Climb',stair.bay.rise||Math.max(0,...all.filter(r=>r.bay.kind==='stair').map(r=>r.bay.rise))],['Stairs',String(all.filter(r=>r.bay.kind==='stair').length)]],past(l,stair,3.8,1.6),{narrow:upTo(l,stair,3.8,1.6)}))
 const up=most('escalator',true)??most('escalator')
 if(up)stops.push(stop(p,up,'escalator','Escalators','Side by side from one concourse to the next.',[['Escalators',String(all.filter(r=>r.bay.kind==='escalator').length)]],past(l,up,3.8,1.6),{narrow:upTo(l,up,3.8,1.6)}))
 const lift=most('lift')
 if(lift)stops.push(stop(p,lift,'lift',k.words.lifts==='ELEVATORS'?'Elevators':'Lifts','Step-free to every level.',[['Cars here',String(Math.max(1,Math.round(lift.bay.units)))]],past(l,lift,3.4,1.5),{narrow:upTo(l,lift,3.4,1.5)}))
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
const finished:Record<Manner,string>={Lit:'Rings of light that close up toward the field.',Panelled:'Timber walls, and shirts from the venue’s past in frames.',Heritage:'Glazed walls and old pictures, as it might have been built.',Painted:'The team’s colours, and arrows all the way out.'}
/** Down the steps from the guarded door, along the passage, and out between the front rows. */
function walk(p:Project,l:Layout):Stop|undefined{
 const d=l.decks.find(d=>l.walks[d.key]?.players),x=d&&walkoutOf(l.plan,d,l.walks[d.key])
 if(!d||!x)return
 const t=x.passage,L=t.length,at=(f:number,x=0)=>vec(t.at(f,x,1.66)),k=lookOf(p,l),beyond=L+d.rows[x.stop].back.d0-d.front.d0
 // At the field the walk stops at the last hoop, with the stand opposite in view.
 const out=vec(t.at(Math.min(beyond+.6,beyond+d.front.d0),0,1.66)),ahead=vec(t.at(L+26,0,2.6)),line=[at(x.closed?1.2:.9,x.foot?.75:0),...x.foot?[at(x.foot*.55,.75),at(x.foot+1,.6)]:[],at(x.foot+(L-x.foot)*.5),at(L-1),out]
 return{id:'walkout',title:'Players’ tunnel',place:deckName(p,d),line:finished[mannerOf(k)],facts:[['Length',beyond],...(x.drop>.1?[['Down to the field',x.drop] as Fact]:[])],target:d.key,edit:'Edit tier',
  shots:line.map((position,i)=>({position,target:i===line.length-1?ahead:i>=line.length-3?vec(t.at(L+10,0,1.5)):vec(t.at(Math.max(x.foot,0)+(L-x.foot)*.55,0,1.3))})),fov:74,hold:.5,light:'Daylight'}
}
/** From the dressing room to the field, and the questions afterwards. */
function team(p:Project,l:Layout,all:Found[],visit:Stop[]):Stop[]{
 const k=lookOf(p,l),of=(kind:string)=>all.find(r=>r.bay.place!==undefined&&k.places[r.bay.place].kind===kind),stops:Stop[]=[],size=(r:Found):Fact=>['Floor',Math.round(r.bay.width*r.bay.depth)+' m²']
 const home=of('dressing'),press=of('press'),field=visit.find(s=>s.id==='field')
 if(home)stops.push(stop(p,home,'dressing','Dressing room','A stall for every player, and the team’s table under a ring of light.',[size(home)],into(l,home)))
 const way=walk(p,l)
 if(way)stops.push(way)
 if(field&&stops.length)stops.push({...field,line:'Out into the noise.'})
 if(press)stops.push(stop(p,press,'press','Press conference','Cameras at the back, and a table in front of the venue’s colours.',[size(press)],into(l,press,1)))
 return home||press||way?stops:[]
}
/** Every tour this design can offer. The visit always comes first, and one with too little to see is left out. */
export function planTours(p:Project,l:Layout):TourPlan[]{
 const visit=planTour(p,l),tours:TourPlan[]=[{id:'visit',title:'The visit',about:'From the gate to your seat',stops:visit}]
 if(!visit.length||p.hidden.includes('concourse'))return tours
 const all=rooms(l),add=(id:TourId,title:string,about:string,stops:Stop[])=>{if(stops.length>1)tours.push({id,title,about,stops})}
 add('food','Food and drink','Markets, buffets, stands and bars',food(p,l,all))
 add('ways','Tunnels and stairs','Every way up, and out to the seats',ways(p,l,all))
 add('rooms','Clubs and suites','Clubs, suites and the shop',hospitality(p,l,all,visit))
 add('team','With the team','Dressing room, tunnel, field and press',team(p,l,all,visit))
 return tours
}
