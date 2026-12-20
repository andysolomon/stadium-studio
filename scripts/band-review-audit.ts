// bun scripts/band-review-audit.ts > .source/band-review.json
import {makePreset,templates} from '../src/model/presets'
import {briefFor} from '../src/interiors/brief'
import {solve} from '../src/engine/layout'
import {hospitalityStudy} from '../src/engine/hospitality-study'
import {Box3,Triangle,Vector3} from 'three'
import {flight} from '../src/engine/circulation'
import {walkClearance} from '../src/engine/walk-section'
import {minimumRoute} from '../src/interiors/standards'
import {arc,atDistance,distanceAt,lerp,level,sample,shifted,type Sample} from '../src/engine/plan'
import {bandReview,planFit} from '../src/geometry/band-review'
import {frame} from '../src/geometry/structure'
import {bowl} from '../src/geometry/bowl'
import type {Part} from '../src/geometry/types'

// The same local-box test as the suite audit, on the solids the generator emits.
function intersects(parts:Part[],o:Sample,box:Box3){
 const tri=new Triangle()
 for(const {geometry:g} of parts){
  const v=g.getAttribute('position'),idx=g.index!.array
  const local=(a:Vector3,i:number)=>{const x=v.getX(i)-o.x,z=v.getZ(i)-o.z;a.set(z*o.nx-x*o.nz,v.getY(i)-o.y,x*o.nx+z*o.nz)}
  for(let i=0;i<idx.length;i+=3){local(tri.a,idx[i]);local(tri.b,idx[i+1]);local(tri.c,idx[i+2]);if(box.intersectsTriangle(tri))return true}
 }
 return false
}

const projects=templates.map((_,i)=>makePreset(i))
const stack=makePreset(0)
for(const [side,stand] of Object.entries(stack.stands))stand.suites=side==='north'
stack.name='Single raised stand study'
stack.stands.north.tiers[1].elevation=15
stack.suites.count=10
stack.interiors=briefFor(stack)
stack.interiors.counts.suite=50
projects.push(stack)
const results=[]
for(const [i,p] of projects.entries()){
 const l=solve(p),study=hospitalityStudy(p,l,planFit(p,l))
 for(const band of study.proposals){
  const r=bandReview(p,l,study,band)
  if(!r)throw Error('No review '+p.name)
  const z=l.zones.find(z=>z.part===band.side)!,ctx={p,l,q:2 as const,image:()=>undefined}
  const glazing=level(r.face,r.floor),a=p.suites
  // Rebuild only transferred members on this floor. Keep every other column, brace, beam and raker.
  const support=r.transfers&&{
   section:{level:band.level,floor:glazing,height:band.height,back:level(r.end,r.floor),balcony:r.balcony,protectedRear:false},
   limit:level(shifted(r.end,r.corridor),r.floor),
   includes:(tier:number,u:number)=>r.columns.some(c=>c.moved!==undefined&&c.tier===tier&&c.u===u)
  }
  const solids=[...frame(ctx,z,support),...bowl(ctx,z.decks[band.level+1])]
  const checks=r.rooms.map(room=>{
   const o=sample(l.plan,band.side,(room.from+room.to)/2,glazing,false)
   const w=room.width
   // Centre 80% of the room up to its ceiling, and the corridor behind it to 2.3 m.
   const inside=intersects(solids,o,new Box3(new Vector3(-w*.4,.05,.1),new Vector3(w*.4,r.ceiling-r.floor-.05,a.depth-.1)))
   const behind=intersects(solids,o,new Box3(new Vector3(-w*.5,.05,a.depth+.05),new Vector3(w*.5,2.25,a.depth+r.corridor-.05)))
   return {room:room.index,inside,behind,flagged:room.column||room.downstand||room.well,posts:r.columns.filter(c=>c.zone==='corridor'&&c.u>=room.from&&c.u<=room.to).length}
  })
  // A column inside the gross corridor is expected. Check the actual walking strip behind fixed or
  // transferred posts, each door approach and the clear lane to each landing independently against Fine solids.
  if(r.lane){
   const path=arc(l.plan,r.side,r.aisle),back=level(r.end,r.floor)
   const check=(u:number,width:number,near:number,far:number)=>{
    const o=sample(l.plan,r.side,u,back,false)
    // Leave 1 mm at the boundary so touching a column face is not a penetration.
    const volume=new Box3(new Vector3(-width/2,.001,near+.001),new Vector3(width/2,walkClearance,far-.001))
    if(intersects(solids,o,volume))throw Error('Obstructed lane '+p.name+' '+r.side+' '+r.floor+' at '+u)
   }
   const from=distanceAt(path,Math.min(r.walls[0],...r.exits.map(x=>x.from)))
   const to=distanceAt(path,Math.max(r.walls.at(-1)!,...r.exits.map(x=>x.to)))
   // Short straight boxes: 2 m chords cut into transferred posts at the curved ends of a stand.
   const spans=Math.ceil((to-from)/.5),step=(to-from)/spans
   for(let j=0;j<spans;j++)check(atDistance(path,from+(j+.5)*step),step,r.lane.offset,r.corridor)
   for(const room of r.rooms)check(room.door,minimumRoute,0,r.lane.offset)
   for(const x of r.exits){
    if(!x.link)throw Error('Missing lane link')
    const u=atDistance(path,(distanceAt(path,x.link[0])+distanceAt(path,x.link[1]))/2)
    check(u,flight.landing,r.corridor,x.front-lerp(back.d0,back.d1,u))
   }
   Object.assign(r,{routeChecks:{spans,approaches:r.rooms.length,links:r.exits.length}})
  }
  const mismatch=checks.filter(c=>c.inside!==c.flagged)
  for(const x of solids)x.geometry.dispose()
  if(mismatch.length)throw Error('Solid mismatch '+p.name+' '+band.side+' '+band.floor+' '+JSON.stringify(mismatch))
  Object.assign(r,{solids:{rooms:checks.filter(c=>c.inside).length,corridor:checks.filter(c=>c.behind).length,agree:checks.length-mismatch.length}})
  results.push({preset:i<templates.length?i:null,name:p.name,code:l.interiors!.brief.codes.egress,style:p.structure.style,...r})
 }
}
const f=(x:number)=>Math.round(x*100)/100
if(process.argv.includes('--table'))for(const r of results)console.error([r.name.slice(0,18).padEnd(18),r.side.padEnd(5),'T'+(r.level+1),f(r.floor),'rooms',r.count,'clear',r.clear,'aligned',r.aligned,'widths',f(Math.min(...r.rooms.map(x=>x.width)))+'-'+f(Math.max(...r.rooms.map(x=>x.width))),
 'cols',r.columns.map(c=>c.zone[0]).join(''),'down',r.downstands.filter(d=>d.zone==='room').length+'/'+r.downstands.filter(d=>d.zone==='corridor').length,'min',f(Math.min(99,...r.downstands.map(d=>d.clear))),
 'wells',r.wells.map(w=>w.kind+':'+w.zone).join(','),'blocked',r.rooms.filter(x=>x.blocked).length,'pinch',r.pinches,'pass',f(Math.min(99,...r.columns.map(c=>c.passage??99))),'head',r.headroom&&f(r.headroom),
 'solid',(r as any).solids.rooms+'/'+(r as any).solids.corridor+'/'+(r as any).solids.agree,'stairs',r.escape.stairs,'cut',r.escape.cut,'oneWay',r.escape.oneWay,'longest',f(r.escape.longest),'lifts',r.stepFree.lifts,r.stepFree.longest&&f(r.stepFree.longest),
 'exits',r.exits.map(x=>x.kind+'@'+f(x.at)+(x.link?'':'!')+' '+f(x.distance)).join(',')].join(' '))
console.log(JSON.stringify(results,null,1))
