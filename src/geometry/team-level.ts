/**
 * The teams' level: what stands under the lowest concourse, on the level of the field. A passage runs in from the mouth
 * of the players' tunnel to a cross corridor, with the dressing rooms on the seats' side of it and the press, the doctor
 * and the stores on the street's side. Every room opens off the corridor, and nothing opens off the public's floors.
 *
 * It is set out square to the mouth of the tunnel: `u` runs across the mouth and `v` away from the field, in metres. The
 * rooms keep under the slope of the seats at one side and inside the wall of the entrance hall at the other, and they are
 * set out round the posts that carry the stand. Areas are targets; a short stand gives every room the same smaller share.
 */
import {teamRoom,type Walkway} from '../engine/circulation'
import {playersWay,type Deck,type Layout} from '../engine/layout'
import {atDistance,flat,level,sample,shifted} from '../engine/plan'
import {characterOf} from '../interiors/character'
import {girth} from '../engine/suite-section'
import {walkFace} from '../engine/walk-section'
import type {Project} from '../model/project'
import {lobbySpan} from './access'
import {frames,posts} from './frames'
import type {Fitting} from './players'
import {Frame,bayFrame} from './interiors'
import {Sweep,V,add,diff,length,mix,mul,radial} from './surface'
import {headroom} from './tunnels'

export type TeamRoomKind='home'|'away'|'treatment'|'officials'|'medical'|'press'|'media'|'kit'|'interviews'|'club'
export type TeamRoom={kind:TeamRoomKind;band:'field'|'street';u0:number;u1:number;v0:number;v1:number
 /** The middle of its doorway along the corridor, and how wide that is. The interview bay has no doors and is open there. */
 door:{u:number;wide:number}}
export type TeamLevel={part:Deck['part'];deck:string;
 /** The middle of the tunnel's mouth, the way across it and the way in from the field. */
 origin:V;across:V;out:V;
 /** Clear height of the rooms and the corridor. */
 height:number;
 /** Where each tunnel's mouth is. The first is the origin, and the second the away team's where it has its own. */
 mouths:{u:number;v:number}[];corridor:{u0:number;u1:number;v0:number;v1:number};rooms:TeamRoom[]
 /** Posts that stand in the rooms or the corridor, and half the width each takes up with its casing. */
 posts:[number,number][];post:number}

type Want={kind:TeamRoomKind;area:number;worth:number;least:number;deep:number;door:number}
/** Square metres each room asks for. A squad of 53 with its staff takes far more than one of 23. */
function programme(american:boolean,club:boolean):Want[]{
 const of=(kind:TeamRoomKind,large:number,usual:number,worth:number,least:number,deep:number,door=1.1):Want=>({kind,area:american?large:usual,worth,least,deep,door})
 const squad=american?15:9.5
 return[
  // A club that looks into the tunnel has to stand against it, so it chooses first.
  ...club?[of('club',150,70,7,6,american?11:8.5,1.5)]:[],
  of('home',390,110,12,5,squad,1.9),of('away',310,95,10,5,squad,1.9),of('press',130,90,6,5,11,1.9),of('officials',45,24,5,3,7),
  of('medical',36,26,4,3,7,1.5),of('treatment',190,62,4,3.6,12,1.5),of('media',80,52,2,3.2,9),of('kit',60,34,1.5,3,8,1.5),
 ]
}
/** What is surveyed is taken to the millimetre. Whether a room fits is often a close call, and the app and the game, whose sums differ in the last digit, have to answer alike. */
const mm=(x:number)=>Math.round(x*1000)/1000
const half=playersWay.width/2,wide={corridor:2.9,bay:6.4}
/** From the middle of the tunnel to the first wall beside it. */
const beside=half+.32
type Limits={near:(a:number,b:number)=>number;far:(a:number,b:number)=>number;from:number;to:number}

const cache=new WeakMap<Layout,{structure:Project['structure'];kind:string;seed:number;concourse:Project['concourse'];style:string;made?:TeamLevel}>()
/** The teams' level of a venue, or nothing where its teams still come down from the concourse. */
export function teamsOf(p:Project,l:Layout):TeamLevel|undefined{
 const known=cache.get(l)
 if(known&&known.structure===p.structure&&known.kind===p.sport.kind&&known.seed===p.seed&&known.concourse===p.concourse&&known.style===p.facade.style)return known.made
 const made=lay(p,l)
 cache.set(l,{structure:p.structure,kind:p.sport.kind,seed:p.seed,concourse:p.concourse,style:p.facade.style,made})
 return made
}
function lay(p:Project,l:Layout):TeamLevel|undefined{
 const d=l.decks.find(d=>l.walks[d.key]?.below),w=d&&l.walks[d.key],z=d&&l.zones.find(z=>z.part===d.part)
 if(!d?.players||!w||!z)return
 const row=d.rows[d.players.stop],holeOf=(section:number)=>row.holes.find(h=>h.kind==='players'&&h.section===section),hole=holeOf(d.players.section)!,edge=level(shifted(row.back,.04),0)
 const end=(s:number)=>radial(sample(l.plan,d.part,atDistance(row.path,s),edge,false),0),a=end(hole.start),b=end(hole.end)
 const origin=mix(a,b,.5),across=mul(diff(b,a),1/(length(diff(b,a))||1)),behind=sample(l.plan,d.part,d.players.at,shifted(edge,5),false)
 const side=-across.z*(behind.x-origin.x)+across.x*(behind.z-origin.z)<0?-1:1,out=V(-across.z*side,0,across.x*side)
 const local=(q:{x:number;z:number}):[number,number]=>{const x=q.x-origin.x,z=q.z-origin.z;return[mm(x*across.x+z*across.z),mm(x*out.x+z*out.z)]}
 const height=mm(Math.min(teamRoom.most,w.floor-teamRoom.over)),limits=bounds(p,l,d,w,height,local)
 const size=girth(p),feet=posts(l,p,z).map(local),american=p.sport.kind==='American football'
 // Where the away team has a tunnel of its own, its room is on that side and the home team's on the other.
 const other=d.players.away&&holeOf(d.players.away.section),second=other&&local(mix(end(other.start),end(other.end),.5)),mouths=[{u:0,v:0},...second?[{u:second[0],v:second[1]}]:[]]
 const flip=second?second[0]>0?-1:1:p.concourse.tunnel==='Corner'?limits.to>-limits.from?1:-1:p.seed%2?-1:1,corner=p.concourse.tunnel==='Corner'
 const asked=programme(american,characterOf(p).passage==='Club')
 let best:{score:number;c:number;rooms:TeamRoom[]}|undefined
 // The corridor stands where the rooms on both sides of it come out best, and every room gives up the same share until they fit.
 for(const share of [1,.85,.7,.56,.44,.34,.26]){
  // A smaller share cannot better a plan that already has every room.
  if(best&&best.rooms.length>asked.length)break
  for(const middle of [true,false])for(let c=4;c<limits.far(-half,half)-wide.corridor-2.8;c+=.5){
  if(mouths.some(m=>limits.near(m.u-beside,m.u+beside)>c))continue
  // The corridor runs past both tunnels, whatever stands along it.
  if(second&&(limits.near(Math.min(0,second[0])-beside,Math.max(0,second[0])+beside)>c||limits.far(Math.min(0,second[0])-beside,Math.max(0,second[0])+beside)<c+wide.corridor))continue
  const made=pack(asked,share,c,limits,feet,size/2+.06,flip,middle,second?.[0],corner)
  if(!made)continue
  // A tunnel long enough to gather in, and no longer than it has to be.
  const score=made.score-Math.max(0,8-c)*.25-Math.max(0,c-16)*.04
  if(!best||score>best.score+1e-6)best={rooms:made.rooms,score,c}
  }
 }
 if(!best)return
 const {c,rooms}=best,corridor={u0:Math.min(...mouths.map(m=>m.u-beside),...rooms.map(r=>r.u0)),u1:Math.max(...mouths.map(m=>m.u+beside),...rooms.map(r=>r.u1)),v0:c,v1:c+wide.corridor}
 const inside=feet.filter(([u,v])=>u>corridor.u0-.2&&u<corridor.u1+.2&&v>corridor.v0-.2&&v<corridor.v1+.2||rooms.some(r=>u>r.u0-.2&&u<r.u1+.2&&v>r.v0-.2&&v<r.v1+.2))
 return{part:d.part,deck:d.key,origin,across,out,height,mouths,corridor,rooms,posts:inside,post:size/2+.06}
}
/** How near the field and how near the street a room of this height can reach, between two places across the stand. */
function bounds(p:Project,l:Layout,d:Deck,w:Walkway,height:number,local:(q:{x:number;z:number})=>[number,number]):Limits{
 const {a,b}=frames(l,p,d),deep=girth(p)*.77*Math.hypot(b.d0-a.d0,b.y0-a.y0)/Math.max(.1,b.d0-a.d0),clear=headroom(d,0)
 const beam=(at:number)=>a.y0+(b.y0-a.y0)*(at-a.d0)/Math.max(.1,b.d0-a.d0)-deep
 // The seats climb toward the back, so the last place that is too low is as near the field as a full room comes.
 let low=d.back.d0
 while(low>d.front.d0&&Math.min(clear(low-.2),beam(low-.2))>=height+.12)low-=.2
 const sweep=new Sweep(l.plan,d.part),shafts=w.bays.filter(b=>b.band==='inner'&&b.first).map(b=>{const f=bayFrame(sweep,w,b);return[-1,1].flatMap(s=>[0,b.depth].map(v=>local(f.point(s*b.width/2,v,0))))})
 const n=48,margin=1.3/Math.max(1,w.length),near:[number,number][]=[],far:[number,number][]=[]
 // Inside the wall of the entrance hall, or clear of the foot of the lifts where there is none.
 const back=w.lobby!==undefined?lobbySpan(w)+.45:2.9
 for(let i=0;i<=n;i++){
  const t=margin+(1-2*margin)*i/n
  near.push(local(sample(l.plan,d.part,t,flat(low,0),false)));far.push(local(walkFace(l.plan,d.part,w,'outer',t,-back)))
 }
 const over=(line:[number,number][],from:number,to:number,worst:(a:number,b:number)=>number)=>{
  let value:number|undefined
  const take=(v:number)=>{value=value===undefined?v:worst(value,v)}
  for(let i=1;i<line.length;i++){
   const [u0,v0]=line[i-1],[u1,v1]=line[i]
   if(u1<from||u0>to||u1-u0<1e-9)continue
   for(const u of [Math.max(from,u0),Math.min(to,u1)])take(v0+(v1-v0)*(u-u0)/(u1-u0))
  }
  return value
 }
 return{from:Math.max(near[0][0],far[0][0]),to:Math.min(near[n][0],far[n][0]),
  near:(x,y)=>over(near,x,y,Math.max)??Infinity,
  far:(x,y)=>Math.min(over(far,x,y,Math.min)??-Infinity,...shafts.filter(s=>Math.min(...s.map(q=>q[0]))<y+.3&&Math.max(...s.map(q=>q[0]))>x-.3).map(s=>Math.min(...s.map(q=>q[1]))-.4))}
}
/** Lay the rooms out from the tunnel, each in the first stretch of wall that takes it. In a corner of the stand either side will do for any room. */
function pack(wants:Want[],share:number,c:number,limits:Limits,feet:[number,number][],post:number,flip:number,middle:boolean,second?:number,corner=false){
 const e=c+wide.corridor,rooms:TeamRoom[]=[]
 // The four walls, toward the field and toward the street to either side of the tunnel: how far along each is taken, and
 // where it ends. Beyond a second tunnel the wall on that side goes on.
 const walls:{band:'F'|'S';i:number;at:number;end:number}[]=[0,1].flatMap(i=>[{band:'F' as const,i,at:beside,end:second!==undefined&&second>0===i>0?Math.abs(second)-beside:Infinity},{band:'S' as const,i,at:0,end:Infinity}])
 if(second!==undefined)walls.push({band:'F',i:second>0?1:0,at:Math.abs(second)+beside,end:Infinity})
 const range=(side:number,a:number,b:number):[number,number]=>side<0?[-b,-a]:[a,b]
 const depth=(band:'F'|'S',u0:number,u1:number,deep:number)=>{
  const near=limits.near(u0,u1),far=limits.far(u0,u1)
  // The corridor in front of it has to fit there too.
  return u0<limits.from||u1>limits.to||near>c||far<e?0:Math.min(deep,band==='F'?c-near:far-e)
 }
 const bay=middle?depth('S',-wide.bay/2,wide.bay/2,5):0
 if(bay>=2.4){rooms.push({kind:'interviews',band:'street',u0:-wide.bay/2,u1:wide.bay/2,v0:e,v1:e+bay,door:{u:0,wide:wide.bay-1.2}});for(const w of walls)if(w.band==='S')w.at=wide.bay/2}
 let score=bay>=2.4?2:0
 const left=flip<0?0:1,right=1-left
 const choices:Record<TeamRoomKind,['F'|'S',number][]>={
  home:[['F',left],['S',left]],away:[['F',right],['S',right]],press:[['S',right],['S',left],['F',right]],media:[['S',right],['S',left],['F',right],['F',left]],
  officials:[['F',right],['S',left],['S',right],['F',left]],medical:[['S',left],['S',right],['F',left],['F',right]],
  treatment:[['F',left],['S',left],['S',right],['F',right]],kit:[['S',left],['F',left],['F',right],['S',right]],interviews:[],club:[['F',right]],
 }
 for(const want of wants){
  const target=want.area*share,liked=choices[want.kind],others=(['F','S'] as const).flatMap(b=>[left,right].map((i):['F'|'S',number]=>[b,i])).filter(([b,i])=>!liked.some(([c,j])=>c===b&&j===i))
  for(const wall of (corner?[...liked,...others]:liked).flatMap(([b,i])=>walls.filter(w=>w.band===b&&w.i===i))){
   const {band,i,at:from,end}=wall,side=i?1:-1,most=Math.max(want.least*2,Math.sqrt(target)*2.3)
   let size=0,deep=0
   for(let x=Math.max(want.least,want.door+1.2);x<=most+1e-6&&from+x<=end;x+=.25){
    const v=depth(band,...range(side,from,from+x),want.deep)
    if(v<Math.max(2.8,want.least*.8))break
    // A room is never cut to less than it is deep by half, so none is a passage.
    if(x*v>=target-1e-6&&x>=v*.45){size=x;deep=v;break}
   }
   if(!size)continue
   // A wall between two rooms moves out to a post that stands close to it, and takes the post in.
   const taken=feet.filter(([u,v])=>(band==='F'?v>c-deep&&v<c:v>e&&v<e+deep)&&side*u>from+size-.2&&side*u<from+size+1.3).map(([u])=>side*u).sort((a,b)=>a-b)[0]
   if(taken!==undefined&&taken<end){const v=depth(band,...range(side,from,taken),want.deep);if(v>=deep-.3){size=taken-from;deep=v}}
   const [u0,u1]=range(side,from,from+size),front=band==='F'?c:e
   const door=doorFor(u0,u1,front,want.door,feet,post)
   if(door===undefined)continue
   rooms.push({kind:want.kind,band:band==='F'?'field':'street',u0,u1,v0:band==='F'?c-deep:e,v1:band==='F'?c:e+deep,door:{u:door,wide:want.door}})
   wall.at=from+size;score+=want.worth*(.55+.45*share)
   break
  }
 }
 if(!rooms.some(r=>r.kind==='home')||!rooms.some(r=>r.kind==='away'))return
 for(const [u,v] of feet){
  if([0,...second===undefined?[]:[second]].some(m=>Math.abs(u-m)<beside)&&v<c+.1&&v>-1)score-=40
  const u0=Math.min(...rooms.map(r=>r.u0)),u1=Math.max(...rooms.map(r=>r.u1))
  if(u<u0||u>u1)continue
  // A post in the corridor has to leave a way past it. One against a wall does; one in the middle of a room is in the way there.
  if(v>c-post&&v<e+post){const past=Math.max(v-post-c,e-v-post);score-=past<1.5?30:Math.min(v-c,e-v)<post+.1?.1:1.2}
  else if(rooms.some(r=>u>r.u0+.5&&u<r.u1-.5&&v>r.v0+.5&&v<r.v1-.5))score-=.35
 }
 return{score,rooms}
}
/** As near the middle of a room's front as no post stands before or behind the door. */
function doorFor(u0:number,u1:number,front:number,door:number,feet:[number,number][],post:number){
 const mid=(u0+u1)/2,spare=(u1-u0)/2-door/2-.55
 for(let o=0;o<=Math.max(0,spare)+1e-6;o+=.3)for(const s of o?[1,-1]:[1]){
  const u=mid+s*o
  if(!feet.some(([x,v])=>Math.abs(x-u)<door/2+post+.25&&Math.abs(v-front)<1.9))return u
 }
}
/** A place on the teams' level. */
export const teamPoint=(t:TeamLevel,u:number,v:number,y=0)=>add(add(t.origin,mul(t.across,u)),add(mul(t.out,v),V(0,y,0)))
/** Which way `u` runs in the frame of a room on this side of the corridor, against the level's own. */
export const turnOf=(t:TeamLevel,band:'field'|'street'):1|-1=>{const way=band==='field'?-1:1;return way*(t.out.x*t.across.z-t.out.z*t.across.x)<0?-1:1}
/** The frame of a wall of the corridor or of a room behind it: its front is on the corridor, and `turn` is how its `u` runs to the level's. */
export function teamFrame(s:Sweep,t:TeamLevel,band:'field'|'street',u0:number,u1:number){
 const way=band==='field'?-1:1,n=mul(t.out,way),at={...teamPoint(t,(u0+u1)/2,band==='field'?t.corridor.v0:t.corridor.v1),nx:n.x,nz:n.z}
 const w=u1-u0
 return{turn:turnOf(t,band),f:new Frame(s,flat(0,0),-w/2,w/2,w,1,0,false,undefined,(x,v)=>({...at,...radial(at,x,v)}))}
}
/** A room as its furniture sees it. */
export function teamFitting(t:TeamLevel,r:TeamRoom,turn:number,sign:string):Fitting{
 const mid=(r.u0+r.u1)/2,front=r.band==='field'?r.v1:r.v0
 return{post:t.post,depth:r.v1-r.v0,sign,at:turn*(r.door.u-mid),wide:r.door.wide,posts:t.posts.filter(([u,v])=>u>r.u0-.2&&u<r.u1+.2&&v>r.v0-.2&&v<r.v1+.2).map(([u,v]):[number,number]=>[turn*(u-mid),Math.abs(v-front)])}
}
