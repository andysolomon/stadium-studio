/** Draws the teams' level: its corridor, the walls that close it, and each room as it is furnished. */
import type {Look} from '../interiors/look'
import type {Pens,Tones} from './interiors'
import {club,dressing,interviews,kit,media,medical,officials,press,lidDepth,surround,treatment} from './players'
import {lookOf} from './naming'
import {blend,shade,type Tone,type V} from './surface'
import {teamFitting,teamFrame,teamPoint,teamsOf,turnOf,type TeamLevel,type TeamRoom,type TeamRoomKind} from './team-level'
import type {Detail} from './types'
import {playersWay,type Layout} from '../engine/layout'
import type {Project} from '../model/project'

const ink='#15181b'
/** What is written over each door. The home dressing room and the press room are places the venue names. */
export function teamSign(k:Look,kind:TeamRoomKind){
 const named=kind==='home'?'dressing':kind==='press'?'press':undefined,i=named?k.places.findIndex(x=>x.kind===named):-1
 return i<0?'team:'+kind:'place:'+i
}
const rooms={home:dressing,away:dressing,press,treatment,officials,medical,media,kit,interviews,club}
/** A room someone can be sent to: what it is called, the middle of its doorway, a step and a half in and the way to look from there, and the floor it takes up. */
export type TeamVisit={kind:TeamRoomKind;name:string;door:V;at:V;look:V;corners:V[];high:number}
export function teamVisits(p:Project,l:Layout):TeamVisit[]{
 const t=teamsOf(p,l),k=lookOf(p,l)
 return t?t.rooms.map(r=>{
  const front=r.band==='field'?r.v1:r.v0,back=r.band==='field'?r.v0:r.v1,way=Math.sign(back-front),sign=teamSign(k,r.kind)
  // The speakers sit across one end of the press room, so a visitor there is turned toward them.
  const end=turnOf(t,r.band)<0?r.u1:r.u0,to=r.kind==='press'?teamPoint(t,end,(front+back)/2):teamPoint(t,r.door.u,back)
  return{kind:r.kind,name:sign.startsWith('place:')?k.places[Number(sign.slice(6))].name:k.words.teams[r.kind],door:teamPoint(t,r.door.u,front),
   at:teamPoint(t,r.door.u,front+way*1.25),look:to,corners:[teamPoint(t,r.u0,r.v0),teamPoint(t,r.u1,r.v0),teamPoint(t,r.u1,r.v1),teamPoint(t,r.u0,r.v1)],high:t.height}
 }):[]
}
/** One room as it is furnished, behind its wall on the corridor. */
export function teamRoom(pen:Pens,t:TeamLevel,r:TeamRoom,k:Look,tones:Tones,q:Detail){
 const {f,turn}=teamFrame(pen.s,t,r.band,r.u0,r.u1),x={...teamFitting(t,r,turn,teamSign(k,r.kind)),...r.kind==='club'?{glass:r.u0>0===turn>0?-1 as const:1 as const}:{},face:blend(k.wall,'#e9e7e0',.55)}
 // The visitors' room is kept plain: the same stalls, in no one's colours.
 rooms[r.kind](f,pen,x,t.height,q,r.kind==='away'?{...tones,brand:'#5b646b',look:{...k,accent:'#5b646b',second:'#dfe2e2'}}:tones)
}
export function teamLevel(pen:Pens,t:TeamLevel,k:Look,tones:Tones,q:Detail){
 const {s,glow}=pen,{corridor:c,height:h}=t,half=playersWay.width/2,long=c.u1-c.u0,deep=c.v1-c.v0,wall=blend(k.wall,'#e9e7e0',.55)
 for(const r of t.rooms)teamRoom(pen,t,r,k,tones,q)
 // The corridor, as a room with both long walls left to the rooms behind them.
 const {f,turn}=teamFrame(s,t,'field',c.u0,c.u1),floor:Tone='#777b7d'
 f.run(s,-long/2,long/2,-deep/2,-.28,deep,.29,floor);if(pen.skins)f.lay(pen,'polished',-long/2,long/2,-deep,0,.014,floor)
 f.run(s,-long/2,long/2,-deep/2,h-.15,deep+.02,.15,shade(wall,.92))
 const ends=(side:number)=>{const g=f.rigid(side*(long/2+.1),-deep/2);g.box(s,side*(long/2+.1),-deep/2,0,.2,deep+.02,h,k.accent)}
 ends(-1);ends(1)
 for(const side of [-1,1]){const u=side*long/2;pen.lights?.partition(f.point(u,-deep,0),f.point(u,0,0),h)}
 // Where no room stands behind it the wall goes on. The tunnel's mouth is left open.
 for(const band of ['field','street'] as const){
  const taken=[...t.rooms.filter(r=>r.band===band).map(r=>[r.u0,r.u1]),...band==='field'?t.mouths.map(m=>[m.u-half,m.u+half]):[]].sort((a,b)=>a[0]-b[0])
  let from=c.u0
  for(const [a,b] of [...taken,[c.u1,c.u1]]){
   if(a-from>.02){const g=teamFrame(s,t,band,from,a),w=a-from;g.f.partition(pen,-w/2,w/2,.12,0,.24,h,wall);if(w>.5){g.f.run(s,-w/2,w/2,-.008,.16,.016,.94,k.accent);g.f.run(s,-w/2,w/2,-.012,1.1,.024,.05,ink);g.f.run(s,-w/2,w/2,-.01,0,.02,.16,ink)}}
   from=Math.max(from,b)
  }
 }
 for(const m of t.mouths){
  // The way to the field: a deep frame in the venue's colour, and the word over it.
  const {f:g}=teamFrame(s,t,'field',m.u-half,m.u+half),top=Math.min(2.55,h-.5),w=g.width
  g.partition(pen,-w/2,w/2,.12,top,.24,h-top,k.accent);surround(g,pen,0,w-.2,top,k.accent)
  const tall=Math.min(.4,h-lidDepth-top-.06)
  if(tall>.16)g.sign(pen,'team:field',0,-.07,top+.05,tall,w)
  for(const side of [-1,1])g.box(glow,side*(w/2-.02),.25,.1,.03,.06,top-.2,blend(k.accent,'#ffffff',.5))
 }
 // The stand's posts are boxed in, and padded where they stand clear in a room.
 for(const [u,v] of t.posts){
  const at=turn*(u-(c.u0+c.u1)/2),depth=c.v0-v,r=2*t.post,clear=t.rooms.some(x=>u-t.post>x.u0+.25&&u+t.post<x.u1-.25&&v-t.post>x.v0+.25&&v+t.post<x.v1-.25)
  f.box(s,at,depth,0,r,r,h-.14,wall)
  if(clear)f.box(s,at,depth,.12,r+.08,r+.08,1.5,k.accent)
 }
 for(const u of f.along(Math.max(2,Math.round(long/3.6)))){f.lamp(pen,u,-deep/2,h-.4,5,.62,'#f4f5ff');f.box(glow,u,-deep/2,h-.18,2,.16,.02,'#fbfbff')}
 // A line on the floor leads from every door to the tunnel, with the home side's in the venue's colour.
 const middle=(c.u0+c.u1)/2,stops=t.mouths.map(m=>m.u).sort((a,b)=>a-b)
 for(const [a,b] of stops.map((u,i)=>[i?stops[i-1]+half:c.u0+.4,u-half]).concat([[stops[stops.length-1]+half,c.u1-.4]]))if(b-a>.2)f.run(s,Math.min(turn*(a-middle),turn*(b-middle)),Math.max(turn*(a-middle),turn*(b-middle)),-deep/2,.016,.14,.006,k.accent)
 if(!q)return
 for(const side of [-1,1]){const u=side*(long/2-.03);if(pen.atlas)plaqueEnd(pen,t,side*turn,h)
  f.box(s,u,-deep/2,.12,.03,deep-.5,.06,ink)}
}
/** The venue's name across each end of the corridor. */
function plaqueEnd(pen:Pens,t:TeamLevel,side:number,h:number){
 const c=t.corridor,deep=c.v1-c.v0,a=pen.atlas?.aspect.title
 if(!a||!pen.print)return
 const w=Math.min(deep-.5,(h-1.4)*a),tall=w/a,cell=pen.atlas!.cells.title,y=1.5,u=side<0?c.u0+.02:c.u1-.02,mid=(c.v0+c.v1)/2
 const at=(k:number,v:number)=>{const p=t.origin,x=u,z=mid+k*w/2;return{x:p.x+t.across.x*x+t.out.x*z,y:v,z:p.z+t.across.z*x+t.out.z*z}}
 // Read by someone who stands in the corridor and looks at the end wall.
 const hand=(t.across.x*t.out.z-t.across.z*t.out.x)*side>0?1:-1
 const l=hand*-1
 pen.print.quad(at(l,y),at(-l,y),at(-l,y+tall),at(l,y+tall),'#ffffff',cell[0],cell[1],cell[2],cell[3])
}
