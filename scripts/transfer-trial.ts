// bun build scripts/transfer-trial.ts --target=node --outfile=.source/transfer-trial.mjs && node .source/transfer-trial.mjs [preset] > .source/transfer-trial.json
// Compares a derived floor with walls on the post lines against transfers into wider corridors, without changing
// the project. Each transferred post is rebuilt with the generator's own `suiteSupport` and compared with the review.
import {Box3,Triangle,Vector3} from 'three'
import {makePreset} from '../src/model/presets'
import {solve} from '../src/engine/layout'
import {hospitalityStudy} from '../src/engine/hospitality-study'
import {suiteSupport} from '../src/engine/suite-section'
import {arc,distanceAt,lerp,level,sample,shifted,type Sample} from '../src/engine/plan'
import {bandReview,planFit,transferCorridor,type SetOut} from '../src/geometry/band-review'
import {columnAt,frame,frames,girth} from '../src/geometry/structure'
import {bowl} from '../src/geometry/bowl'
import type {Part} from '../src/geometry/types'

function intersects(parts:Part[],o:Sample,box:Box3){
 const tri=new Triangle()
 for(const {geometry:g} of parts){
  const v=g.getAttribute('position'),idx=g.index!.array
  const local=(a:Vector3,i:number)=>{const x=v.getX(i)-o.x,z=v.getZ(i)-o.z;a.set(z*o.nx-x*o.nz,v.getY(i)-o.y,x*o.nx+z*o.nz)}
  for(let i=0;i<idx.length;i+=3){local(tri.a,idx[i]);local(tri.b,idx[i+1]);local(tri.c,idx[i+2]);if(box.intersectsTriangle(tri))return true}
 }
 return false
}
const f=(x:number)=>Math.round(x*100)/100
const id=Number(process.argv[2]??21)
const setOuts:[string,SetOut][]=[['post lines',{transfers:false}],['transfers 1.8 m',{transfers:true,corridor:1.8}],['transfers 2.0 m',{transfers:true,corridor:2}],['transfers 2.2 m',{transfers:true,corridor:2.2}],['default '+transferCorridor+' m',{}]]
const p=makePreset(id),l=solve(p),ctx={p,l,q:2 as const,image:()=>undefined},width=girth(p)
const results=[]
for(const [name,setOut] of setOuts){
 const study=hospitalityStudy(p,l,planFit(p,l,setOut)),floors=[]
 for(const band of study.proposals){
  const r=bandReview(p,l,study,band,setOut)!,z=l.zones.find(z=>z.part===band.side)!,above=z.decks[band.level+1]
  // Every solid except the posts, which a transfer moves: rakers, beams, bracing and the next tier.
  const parts=[...frame(ctx,z),...bowl(ctx,above)],others=parts.filter(x=>x.name!=='Columns and transfers'),glazing=level(r.face,r.floor)
  let hit=0
  for(const room of r.rooms){
   const o=sample(l.plan,band.side,(room.from+room.to)/2,glazing,false),w=room.width
   if(intersects(r.transfers?others:parts,o,new Box3(new Vector3(-w*.4,.05,.1),new Vector3(w*.4,r.ceiling-r.floor-.05,p.suites.depth-.1))))hit++
  }
  for(const x of parts)x.geometry.dispose()
  // The generator's own transfer for each moved post, on a section built for this floor.
  const section={level:band.level,floor:glazing,height:r.ceiling-r.floor,back:level(r.end,r.floor),balcony:r.balcony,protectedRear:false}
  const limit=level(shifted(r.end,r.corridor),r.floor)
  let agree=0,refused=0,worst=0
  const moved=r.columns.filter(c=>c.moved!==undefined)
  for(const deck of z.decks.filter(d=>d.level>band.level)){
   const {a,b}=frames(l,p,deck),k=columnAt(deck)
   const col={d0:lerp(a.d0,b.d0,k),d1:lerp(a.d1,b.d1,k),y0:lerp(a.y0,b.y0,k),y1:lerp(a.y1,b.y1,k)}
   for(const c of moved.filter(c=>c.tier===deck.level)){
    const bearing=sample(l.plan,band.side,c.u,col,false),crank=suiteSupport(l.plan,deck,c.u,section,{...bearing,y:.08},bearing,width,limit)
    if(!crank){refused++;continue}
    const front=sample(l.plan,band.side,c.u,section.floor,false),back=sample(l.plan,band.side,c.u,section.back,false)
    const span=Math.hypot(back.x-front.x,back.z-front.z),nx=(back.x-front.x)/span,nz=(back.z-front.z)/span
    const depth=lerp(glazing.d0,glazing.d1,c.u)+(crank[1].x-front.x)*nx+(crank[1].z-front.z)*nz
    worst=Math.max(worst,Math.abs(depth-c.depth))
    if(Math.abs(depth-c.depth)<.01)agree++
   }
  }
  const L=arc(l.plan,band.side,r.aisle)
  floors.push({side:band.side,count:r.count,clear:r.clear,aligned:r.aligned,widths:[f(Math.min(...r.rooms.map(x=>x.width))),f(Math.max(...r.rooms.map(x=>x.width)))],
   posts:{room:r.columns.filter(c=>c.zone==='room').length,wall:r.columns.filter(c=>c.zone==='wall').length,corridor:r.columns.filter(c=>c.zone==='corridor').length,moved:moved.length},
   corridor:r.corridor,passage:+Math.min(99,...r.columns.map(c=>c.passage??99)).toFixed(3),pinches:r.pinches,arms:r.transfers?.arms&&f(r.transfers.arms),
   doors:{moved:r.rooms.filter(x=>Math.abs(distanceAt(L,x.door)-distanceAt(L,(x.from+x.to)/2))>.01).length,blocked:r.rooms.filter(x=>x.blocked).length,
    furthest:f(Math.max(0,...r.rooms.map(x=>Math.abs(distanceAt(L,x.door)-distanceAt(L,(x.from+x.to)/2)))))},
   links:{usable:r.exits.filter(x=>x.link).length,of:r.exits.length,shortest:f(Math.min(...r.exits.map(x=>x.distance)))},
   escape:{stairs:r.escape.stairs,oneWay:r.escape.oneWay,cut:r.escape.cut,longest:f(r.escape.longest)},lift:{reached:r.stepFree.reached,longest:r.stepFree.longest&&f(r.stepFree.longest)},
   solids:{hit,of:r.rooms.length},cranks:{agree,refused,of:moved.length,worst:f(worst)}})
 }
 const proposed=floors.reduce((n,x)=>n+x.count,0)
 results.push({setOut:name,proposed,remaining:study.remaining,floors})
 console.error(name.padEnd(16),'total',proposed,'remaining',study.remaining,floors.map(x=>`${x.side} ${x.clear}/${x.count} w${x.widths.join('-')} posts r${x.posts.room} w${x.posts.wall} c${x.posts.corridor} moved ${x.posts.moved} pass ${x.passage} pinch ${x.pinches} arms ${x.arms} doors ${x.doors.moved} moved ${x.doors.blocked} blocked (≤${x.doors.furthest}) links ${x.links.usable}/${x.links.of} ≥${x.links.shortest} esc ${x.escape.stairs}·${x.escape.oneWay}·${x.escape.longest} cut ${x.escape.cut} lift ${x.lift.reached} ${x.lift.longest} solids ${x.solids.hit}/${x.solids.of} cranks ${x.cranks.agree}/${x.cranks.of} refused ${x.cranks.refused} Δ${x.cranks.worst}`).join(' | '))
}
console.log(JSON.stringify(results,null,1))
