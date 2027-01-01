import type {Walkway} from './circulation'
import type {Layout, Zone} from './layout'
import {atDistance,distanceAt,type Plan} from './plan'
import type {Segment} from '../model/project'
import {stair,type EgressCode} from '../interiors/standards'
import {walkFace,walkStation} from './walk-section'

/** A straight stair in the perimeter band. The first landing meets the
 * street or the neighbouring stand, the second meets this concourse.
 * Dimensions along the arc are metres. Heights are absolute. */
export type Link={
 from:number;to:number;start:number;dir:1|-1;length:number;depth:number
 y:number;landing:number;rest:number;going:number;count:number;flights:number
 /** A missing end means the first landing faces the street. */
 end?:0|1
}
export type Threshold={from:number;to:number;end:0|1}
export const stepLimit=.18
/** The tallest change of level one straight stair joins, in metres. Beyond a tall
 * storey it would take the wall that the stand's own stairs and lifts need. */
export const linkLimit=9
export function linkSize(rise:number,code:EgressCode,split:boolean){
 const s=stair(Math.abs(rise),code)
 const landing=split?1.8:2.3
 return {length:s.run+landing*2,landing,rest:s.landing,going:s.going,count:s.risers,flights:s.flights}
}
export function linkAt(w:Walkway,size:ReturnType<typeof linkSize>,start:number,dir:1|-1,y:number,end?:0|1):Link{
 const far=start+dir*size.length
 return {...size,from:atDistance(w.path,Math.min(start,far)),to:atDistance(w.path,Math.max(start,far)),
  start,dir,y,end,depth:Math.min(3.1,w.bands.outer-.35)}
}
export function linkStation(w:Walkway,r:Link,u:number){
 return atDistance(w.path,r.start+r.dir*u)
}
export function linkPoint(plan:Plan,part:Segment,w:Walkway,r:Link,u:number,v:number,y:number){
 return {...walkFace(plan,part,w,'outer',linkStation(w,r,u),v),y}
}
/** Landing-to-landing rises, divided evenly between flights. The top
 * riser lands on the next slab, so a flight has one fewer tread. */
export function linkTreads(w:Walkway,r:Link){
 const treads:{a:number;b:number;y:number;landing:boolean}[]=[]
 let x=0
 const push=(length:number,i:number,landing:boolean)=>{
  treads.push({a:x,b:x+length,y:r.y+(w.floor-r.y)*i/r.count,landing})
  x+=length
 }
 push(r.landing,0,true)
 for(let j=0;j<r.flights;j++){
  const end=Math.round(r.count*(j+1)/r.flights)
  for(let i=Math.round(r.count*j/r.flights)+1;i<end;i++)push(r.going,i,false)
  push(j===r.flights-1?r.landing:r.rest,end,true)
 }
 return treads
}
/** Which level actually receives the street. There is at most one per
 * stand, even when the pitch is several storeys below it. */
export function entryWalk(l:Layout,z:Zone){
 // A floor without a concourse is left out: the game's lists end at the first empty place.
 return z.decks.flatMap(d=>l.walks[d.key]??[]).find(w=>w.gates.length)
}
export function gateLink(w:Walkway,t:number){
 return w.links?.find(r=>r.end===undefined&&Math.abs(distanceAt(w.path,t)-r.start-r.dir*r.landing/2)<.01)
}
/** Cuts in the structural floor. An uphill flight on an existing floor
 * needs no hole. At a double-height gate the balcony stops on the aisle. */
export function apronOpenings(w:Walkway,gateWidth:number){
 const cuts=(w.links??[]).filter(r=>r.y<w.floor).map(({from,to})=>({from,to}))
 if(w.lobby!==undefined)for(const t of w.gates)cuts.push({from:walkStation(w,t,-gateWidth/2),to:walkStation(w,t,gateWidth/2)})
 return cuts
}

/** A place to stand just inside a real entrance, or on the concourse
 * it serves. The same coordinates drive the camera and Roblox travel.
 * Keep the visitor off the well, out of the room band and clear of the
 * central furniture. On a stepped entry face along the actual flight. */
export function entryPoint(l:Layout,hall:boolean){
 const south=l.zones.find(z=>z.part==='south'&&entryWalk(l,z))
 const zone=south??l.zones.find(z=>entryWalk(l,z))
 if(!zone)return
 const w=entryWalk(l,zone)!,gate=w.gates.reduce((a,b)=>Math.abs(a-.5)<=Math.abs(b-.5)+1e-6?a:b)
 const run=gateLink(w,gate),part=zone.part
 if(hall&&run){
  const at=linkPoint(l.plan,part,w,run,run.landing/2,run.depth/2,run.y)
  const look=linkPoint(l.plan,part,w,run,run.length-run.landing/2,run.depth/2,w.floor)
  return {at,look,part}
 }
 const t=run?linkStation(w,run,run.length-run.landing/2):gate
 const y=hall?w.lobby??w.floor:w.floor
 const point=(t:number)=>({...walkFace(l.plan,part,w,'outer',t,-Math.min(1.35,w.aisle/2)),y})
 const at=point(t)
 const cores=hall&&w.lobby!==undefined?w.bays.filter(b=>b.ground&&b.band==='outer'):[]
 const closest=cores.reduce((a,b)=>Math.abs(b.at-t)<Math.abs(a-t)?b.at:a,Infinity)
 const dir=closest<Infinity?(closest<t?-1:1):(t>.5?-1:1)
 const look=point(walkStation(w,t,dir*Math.min(10,w.length*.32)))
 return {at,look,part}
}
