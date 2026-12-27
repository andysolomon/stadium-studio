import {describe,expect,it} from 'vitest'
import {Box3,Triangle,Vector3} from 'three'
import {solve,type Layout} from '../engine/layout'
import {hospitalityStudy} from '../engine/hospitality-study'
import {arc,atDistance,distanceAt,flat,level,sample,shifted,type Sample} from '../engine/plan'
import {bandReview,corridor,planFit,roomClear,suiteSlots,type SetOut} from '../geometry/band-review'
import {columnAt,frame,frames,girth} from '../geometry/structure'
import {walkClearance} from '../engine/walk-section'
import {flight} from '../engine/circulation'
import {suiteSupport} from '../engine/suite-section'
import type {Part} from '../geometry/types'
import {minimumRoute} from '../interiors/standards'
import {briefFor} from '../interiors/brief'
import {makePreset} from '../model/presets'
import {readProject,type Project} from '../model/project'

function warehouse(){
 const p=makePreset(0)
 for(const [key,s] of Object.entries(p.stands))s.suites=key==='north'
 p.stands.north.tiers[1].elevation=15
 p.suites.count=10
 p.interiors=briefFor(p)
 p.interiors.counts.suite=50
 return p
}
const postLines={transfers:false}
function review(p:Project,l:Layout=solve(p),index=0,setOut:SetOut={}){
 const study=hospitalityStudy(p,l,planFit(p,l,setOut))
 return {l,study,r:bandReview(p,l,study,study.proposals[index],setOut)!}
}
/** The suite audit's local-box test against the triangles the generator emits. */
function hits(parts:Part[],o:Sample,box:Box3){
 const tri=new Triangle()
 for(const {geometry:g} of parts){
  const v=g.getAttribute('position'),idx=g.index!.array
  const local=(a:Vector3,i:number)=>{const x=v.getX(i)-o.x,z=v.getZ(i)-o.z;a.set(z*o.nx-x*o.nz,v.getY(i)-o.y,x*o.nx+z*o.nz)}
  for(let i=0;i<idx.length;i+=3){local(tri.a,idx[i]);local(tri.b,idx[i+1]);local(tri.c,idx[i+2]);if(box.intersectsTriangle(tri))return true}
 }
 return false
}

/** The frame a floor of suites would stand among. The wall behind the seats is only there where no suites are, and they take its place. */
const members=(parts:Part[])=>parts.filter(x=>x.name!=='Walls behind the seats')

describe('plan review of one derived suite floor',()=>{
 it('sets SoFi suites out between the posts, clear of the generated structure',()=>{
  const p=makePreset(21),{l,r}=review(p,undefined,0,postLines)
  expect([r.side,r.level,r.count,r.aligned]).toEqual(['north',2,13,true])
  const z=l.zones.find(z=>z.part===r.side)!,parts=members(frame({p,l,q:2,image:()=>undefined},z))
  const glazing=level(r.face,r.floor)
  for(const room of r.rooms){
   const o=sample(l.plan,r.side,(room.from+room.to)/2,glazing,false),w=room.width
   const inside=hits(parts,o,new Box3(new Vector3(-w*.4,.05,.1),new Vector3(w*.4,r.ceiling-r.floor-.05,p.suites.depth-.1)))
   expect(inside,'suite '+(room.index+1)).toBe(room.column)
  }
  // Every post in the suite depth is now a party wall. Suites run between post faces and widen to fill each bay.
  expect(r.rooms.some(x=>x.column)).toBe(false)
  expect(r.columns.map(c=>c.zone)).toEqual(Array(8).fill('wall'))
  expect(r.clear).toBe(13)
  expect(Math.min(...r.rooms.map(x=>x.width))).toBeGreaterThanOrEqual(p.suites.width)
  const along=arc(l.plan,r.side,r.face)
  for(const c of r.columns){
   const s=distanceAt(along,c.u)
   expect(r.rooms.some(x=>s>distanceAt(along,x.from)-.35&&s<distanceAt(along,x.to)+.35),'post clear of every suite').toBe(false)
  }
  expect(r.columns.every(c=>c.tier===3)).toBe(true)
  expect(r.headroom).toBeGreaterThan(r.ceiling-r.floor)
  expect(r.downstands).toHaveLength(0)
  expect(r.wells).toHaveLength(0)
 })
 it('keeps narrow suites clear of the posts in their party walls',()=>{
  // At 3.5 m a post's 0.36-0.51 m half section reaches the middle 80% of a suite set out between post centres.
  const p=makePreset(19)
  p.suites.width=3.5
  const {l,r}=review(p,undefined,0,postLines)
  expect([r.count,r.clear,r.aligned]).toEqual([14,14,true])
  expect(Math.min(...r.rooms.map(x=>x.width))).toBeGreaterThanOrEqual(3.5)
  const z=l.zones.find(z=>z.part===r.side)!,parts=members(frame({p,l,q:2,image:()=>undefined},z)),glazing=level(r.face,r.floor)
  for(const room of r.rooms){
   const o=sample(l.plan,r.side,(room.from+room.to)/2,glazing,false),w=room.width
   expect(hits(parts,o,new Box3(new Vector3(-w*.4,.05,.1),new Vector3(w*.4,r.ceiling-r.floor-.05,p.suites.depth-.1))),'suite '+(room.index+1)).toBe(false)
  }
 })
 it('transfers SoFi posts out of centred suites into a corridor wide enough to pass them',()=>{
  const p=makePreset(21),l=solve(p),width=girth(p)
  const run=(corridor:number)=>{
   const setOut={transfers:true,corridor},study=hospitalityStudy(p,l,planFit(p,l,setOut))
   return {study,r:bandReview(p,l,study,study.proposals[1],setOut)!}
  }
  // The south stand. At 1.8 and 2.0 m the posts pinch the corridor and cut suites off. At 2.2 m every suite is clear.
  for(const corridor of [1.8,2]){const {r}=run(corridor);expect(r.pinches,corridor+' m').toBe(12);expect(r.escape.cut).toBeGreaterThan(0)}
  expect(run(2.2).r.clear).toBe(23)
  const {study,r}=review(p,l,1)
  expect(study.proposals.map(x=>x.count)).toEqual([23,23])
  expect([r.count,r.clear,r.aligned,r.corridor,r.pinches]).toEqual([23,23,false,2.25,0])
  const moved=r.columns.filter(c=>c.moved!==undefined)
  expect(moved).toHaveLength(12)
  expect(r.columns.every(c=>c.zone==='corridor'&&c.passage!>=minimumRoute)).toBe(true)
  expect(r.rooms.some(x=>x.blocked)).toBe(false)
  expect(r.rooms.filter(x=>x.door!==(x.from+x.to)/2).length).toBe(4)
  // SoFi has two stair cores to a side stand, as surveyed.
  expect([r.escape.stairs,r.escape.cut,r.stepFree.lifts,r.stepFree.reached]).toEqual([2,0,2,23])
  // Each post stands where the generator's own transfer would put it.
  const z=l.zones.find(z=>z.part===r.side)!,deck=z.decks[r.level+1],{a,b}=frames(l,p,deck),k=columnAt(deck),glazing=level(r.face,r.floor)
  const col={d0:a.d0+(b.d0-a.d0)*k,d1:a.d1+(b.d1-a.d1)*k,y0:a.y0+(b.y0-a.y0)*k,y1:a.y1+(b.y1-a.y1)*k}
  const section={level:r.level,floor:glazing,height:r.ceiling-r.floor,back:level(r.end,r.floor),balcony:r.balcony,protectedRear:false}
  for(const c of moved){
   const bearing=sample(l.plan,r.side,c.u,col,false)
   const crank=suiteSupport(l.plan,deck,c.u,section,{...bearing,y:.08},bearing,width,level(shifted(r.end,r.corridor),r.floor))!
   const front=sample(l.plan,r.side,c.u,section.floor,false),back=sample(l.plan,r.side,c.u,section.back,false)
   const span=Math.hypot(back.x-front.x,back.z-front.z)
   const depth=glazing.d0+(glazing.d1-glazing.d0)*c.u+((crank[1].x-front.x)*(back.x-front.x)+(crank[1].z-front.z)*(back.z-front.z))/span
   expect(depth).toBeCloseTo(c.depth,3)
  }
  expect(review(p,l,1,postLines).r.count).toBe(15)
 })
 it('reaches every SoFi suite door by stair in a measured walk and by lift step free',()=>{
  const {r}=review(makePreset(21),undefined,1)
  expect(r.escape.stairs).toBe(2)
  expect(r.exits.filter(x=>x.kind==='stair').every(x=>x.link)).toBe(true)
  expect(r.rooms.every(x=>isFinite(x.stairs)&&x.directions>0)).toBe(true)
  expect(r.escape.oneWay).toBe(6)
  expect(r.escape.longest).toBeCloseTo(42.94,2)
  expect(r.stepFree.lifts).toBe(2)
  expect(r.stepFree.reached).toBe(23)
  expect(r.rooms.every(x=>!x.blocked)).toBe(true)
 })
 it('widens only the transferred corridor, preserving each stair and lift lane on both stands',()=>{
  // The revised core locations leave a clear link to both lifts and
  // no longer squeeze the north suite door between two posts.
  const even={north:[12,0,1.281],south:[12,0,1.281]},sofi={north:[12,0,1.265],south:[12,0,1.263]}
  for(const [id,count,stands,lifts] of [[19,18,even,1],[21,23,sofi,2]] as const){
   const p=makePreset(id),l=solve(p),study=hospitalityStudy(p,l,planFit(p,l))
   expect(study.proposals.map(b=>b.side)).toEqual(['north','south'])
   for(const band of study.proposals){
    const r=bandReview(p,l,study,band)!,path=arc(l.plan,r.side,r.aisle),[posts,shut,passage]=stands[r.side as 'north'|'south']
    expect([r.count,r.clear,r.pinches,r.escape.cut,r.stepFree.reached,r.stepFree.lifts]).toEqual([count,count-shut,0,0,count,lifts])
    expect(r.rooms.filter(x=>x.blocked)).toHaveLength(shut)
    expect(r.transfers?.posts).toBe(posts)
    expect(r.corridor).toBe(2.25)
    expect(Math.min(...r.columns.map(c=>c.passage??Infinity))).toBeCloseTo(passage,3)
    for(const x of r.exits){
     expect(x.link).toBeDefined()
     expect(distanceAt(path,x.link![1])-distanceAt(path,x.link![0])).toBeGreaterThanOrEqual(corridor-1e-6)
    }
    const glazing=arc(l.plan,r.side,r.face),step=p.suites.width/glazing.length,margin=(1-count*step)/2
    for(const room of r.rooms){
     expect(room.from).toBeCloseTo(margin+room.index*step,8)
     expect(room.to).toBeCloseTo(room.from+step,8)
     expect(room.width).toBeCloseTo(distanceAt(glazing,room.to)-distanceAt(glazing,room.from),8)
    }
   }
  }
 })
 it('retains post lines if the rear strip is too shallow or the upper arm cannot fit',()=>{
  const p=makePreset(21),l=solve(p),b=review(p,l).study.proposals[0]
  for(const band of [{...b,landing:2.24},{...b,height:100}]){
   const set=suiteSlots(p,l,band)
   expect([set.aligned,set.corridor,set.moves.size]).toEqual([true,1.8,0])
   expect(planFit(p,l)(band)).toBe(planFit(p,l,postLines)(band))
  }
  expect(suiteSlots(p,l,{...b,landing:2.25}).corridor).toBe(2.25)
 })
 it('keeps the original corridor when there are no posts to transfer',()=>{
  const p=makePreset(21)
  p.structure.columns=false
  const {r}=review(p)
  expect([r.clear,r.corridor,r.transfers]).toEqual([23,1.8,undefined])
 })
 it('tests the projected post footprint before adopting a transfer on a custom frame',()=>{
  const p=makePreset(21)
  p.structure.style='Heavy frame'
  const l=solve(p),forced=review(p,l,0,{transfers:true}).r
  expect(forced.corridor).toBe(2.25)
  expect(forced.pinches).toBeGreaterThan(0)
  expect(forced.escape.cut).toBeGreaterThan(0)
  const {r}=review(p,l)
  expect(r).toEqual(review(p,l,0,postLines).r)
  expect(r.pinches).toBe(0)
  expect(r.clear).toBe(r.count)
 })
 it('widens only if the occupied part of a shortened floor needs a transfer',()=>{
  const p=makePreset(21),l=solve(p),{study}=review(p,l)
  const first=study.proposals[0]
  const partial=(count:number)=>bandReview(p,l,{...study,proposals:[{...first,count}]},first)!
  expect(partial(1)).toMatchObject({count:1,corridor:1.8,transfers:undefined})
  expect(partial(2)).toMatchObject({count:2,corridor:2.25,transfers:{posts:1}})
 })
 it('walks transferred floors along the strip behind the posts, from each door to each link',()=>{
  const even={north:[12,.969,1.281],south:[12,.969,1.281]},sofi={north:[12,.985,1.265],south:[12,.987,1.263]}
  for(const [id,stands] of [[19,even],[21,sofi]] as const){
   const p=makePreset(id),l=solve(p),study=hospitalityStudy(p,l,planFit(p,l))
   for(const band of study.proposals){
    const r=bandReview(p,l,study,band)!,path=arc(l.plan,r.side,r.aisle),along=(u:number)=>distanceAt(path,u)
    const [posts,offset,width]=stands[r.side as 'north'|'south']
    expect(r.transfers?.posts).toBe(posts)
    expect(r.bypass).toBeUndefined()
    // The strip starts at the deepest post face and runs to the corridor wall, as wide as the narrowest passage.
    expect(r.lane!.offset).toBeCloseTo(offset,3)
    expect(r.lane!.offset+r.lane!.width).toBeCloseTo(r.corridor,9)
    expect(r.lane!.width).toBeCloseTo(Math.min(...r.columns.map(c=>c.passage??Infinity)),9)
    expect(r.lane!.width).toBeCloseTo(width,3)
    expect(r.aisle.d0-r.end.d0).toBeCloseTo(r.lane!.offset+r.lane!.width/2,9)
    // Each walk: out of the door past the posts, along the strip to the clear link and across the rest of the corridor.
    const centre=(x:typeof r.exits[number])=>(along(x.link![0])+along(x.link![1]))/2
    for(const room of r.rooms){
     const walk=(kind:string)=>Math.min(...r.exits.filter(x=>x.kind===kind).map(x=>Math.abs(centre(x)-along(room.door))+r.corridor+x.distance))
     expect(room.stairs).toBeCloseTo(walk('stair'),6)
     expect(room.lift).toBeCloseTo(walk('lift'),6)
    }
   }
  }
  // Check SoFi north's strip, door approaches and links against the generated frame with its transferred posts.
  const p=makePreset(21),l=solve(p),{r}=review(p,l),z=l.zones.find(z=>z.part===r.side)!
  const support={
   section:{level:r.level,floor:level(r.face,r.floor),height:r.ceiling-r.floor,back:level(r.end,r.floor),balcony:r.balcony,protectedRear:false},
   limit:level(shifted(r.end,r.corridor),r.floor),
   includes:(tier:number,u:number)=>r.columns.some(c=>c.moved!==undefined&&c.tier===tier&&c.u===u)
  }
  const parts=frame({p,l,q:2,image:()=>undefined},z,support),back=level(r.end,r.floor),path=arc(l.plan,r.side,r.aisle)
  const blocked=(u:number,width:number,near:number,far:number)=>
   hits(parts,sample(l.plan,r.side,u,back,false),new Box3(new Vector3(-width/2,.001,near+.001),new Vector3(width/2,walkClearance,far-.001)))
  const from=distanceAt(path,Math.min(r.walls[0],...r.exits.map(x=>x.from))),to=distanceAt(path,Math.max(r.walls.at(-1)!,...r.exits.map(x=>x.to)))
  const spans=Math.ceil((to-from)/.5),step=(to-from)/spans
  let centreline=0
  for(let j=0;j<spans;j++){
   const u=atDistance(path,from+(j+.5)*step)
   expect(blocked(u,step,r.lane!.offset,r.corridor)).toBe(false)
   // A route's width down the middle of the corridor would run into the transferred posts.
   if(blocked(u,step,r.corridor/2-minimumRoute/2,r.corridor/2+minimumRoute/2))centreline++
  }
  expect(centreline).toBeGreaterThan(0)
  for(const room of r.rooms)expect(blocked(room.door,minimumRoute,0,r.lane!.offset)).toBe(false)
  for(const x of r.exits)expect(blocked(atDistance(path,(distanceAt(path,x.link![0])+distanceAt(path,x.link![1]))/2),flight.landing,r.corridor,x.front-back.d0-(back.d1-back.d0)*x.at)).toBe(false)
  for(const part of parts)part.geometry.dispose()
 })
 it('carries a continuous lane behind the unchanged posts on all three raised floors',()=>{
  const p=warehouse(),l=solve(p),study=hospitalityStudy(p,l,planFit(p,l))
  const z=l.zones.find(z=>z.part==='north')!,parts=frame({p,l,q:2,image:()=>undefined},z)
  expect(study.proposals).toHaveLength(3)
  for(const b of study.proposals){
   const r=bandReview(p,l,study,b)!
   // The stair to the next stand's upper concourse takes one bay of the wall. Every suite still reaches a stair and the lift.
   expect([r.clear,r.pinches,r.escape.stairs,r.escape.cut,r.stepFree.lifts,r.stepFree.reached]).toEqual([12,0,4,0,1,12])
   expect(r.transfers).toBeUndefined()
   expect(r.columns).toHaveLength(11)
   expect(r.bypass?.width).toBe(corridor)
   expect(r.corridor).toBeCloseTo(3.0632,6)
   expect(r.aisle.d0-r.end.d0).toBeCloseTo(2.1632,6)
   for(const c of r.columns){
    expect(c.moved).toBeUndefined()
    expect(c.depth).toBeCloseTo(43.2432,6)
    expect(c.passage).toBeCloseTo(corridor,6)
    expect(c.depth+r.post/2).toBeLessThanOrEqual(r.aisle.d0-corridor/2+1e-6)
   }
   const lane=sample(l.plan,b.side,.5,level(r.aisle,b.floor),false)
   // The old centreline cuts posts. Check the full frontage at walking height against Fine triangles.
   const h=b.frontage/2,volume=new Box3(new Vector3(-h,.01,-corridor/2+.001),new Vector3(h,walkClearance,corridor/2-.001))
   expect(hits(parts,lane,volume)).toBe(false)
   expect(hits(parts,sample(l.plan,b.side,.5,flat(r.end.d0+corridor/2,b.floor),false),volume)).toBe(true)
   for(const x of r.exits){
    expect(x.link).toBeDefined()
    expect(x.front-flight.landing-r.end.d0-r.corridor).toBeCloseTo(x.distance,6)
    expect(x.distance).toBeGreaterThan(0)
   }
   for(const room of r.rooms){
    expect(room.blocked).toBe(false)
    const walk=(kind:string)=>Math.min(...r.exits.filter(x=>x.kind===kind).map(x=>Math.abs(x.at-room.door)*b.frontage+x.front-flight.landing-r.end.d0))
    expect(room.stairs).toBeCloseTo(walk('stair'),6)
    expect(room.lift).toBeCloseTo(walk('lift'),6)
   }
  }
  for(const part of parts)part.geometry.dispose()
 })
 it('fits the available strip up to the landing and keeps a pinch below the route minimum',()=>{
  const p=warehouse(),l=solve(p),{study}=review(p,l),b=study.proposals[0]
  const far=43.2432+girth(p)/2-b.back
  const limited=(width:number)=>bandReview(p,l,{...study,proposals:[{...b,landing:far+width+flight.landing}]},b)!
  expect(limited(minimumRoute).bypass?.width).toBeCloseTo(minimumRoute,6)
  const r=limited(minimumRoute-.01)
  expect(r.corridor).toBe(1.8)
  expect(r.transfers).toBeUndefined()
  const corridorPosts=r.columns.filter(c=>c.zone==='corridor')
  expect(corridorPosts.length).toBe(11)
  expect(r.pinches).toBe(11)
  for(const c of corridorPosts)expect(c.passage!).toBeLessThan(minimumRoute)
  expect(r.columns.some(c=>c.zone==='room')).toBe(false)
  // Suites boxed in between two pinches reach no stair or lift.
  expect(r.escape.cut).toBe(8)
  expect(r.clear).toBe(4)
  expect(r.rooms.filter(x=>!isFinite(x.stairs))).toHaveLength(8)
  expect(r.stepFree.reached).toBeLessThan(r.count)
 })
 it('tracks the outer post face when the frame section or the room depth changes',()=>{
  for(const style of ['Heavy frame','Exposed steel'] as const){
   const p=warehouse()
   p.structure.style=style
   p.suites.depth-=.45
   const {r}=review(p)
   expect(r.clear).toBe(12)
   expect(r.corridor).toBeCloseTo(r.columns[0].depth+girth(p)/2-r.end.d0+corridor,6)
   expect(r.bypass?.width).toBe(corridor)
   expect(review(readProject(JSON.parse(JSON.stringify(p)))).r).toEqual(r)
  }
  const empty=warehouse()
  empty.structure.columns=false
  expect(review(empty).r).toMatchObject({clear:12,corridor:1.8,bypass:undefined})
 })
 it('preserves the obstruction report if an unserved shaft crosses the extra strip',()=>{
  const p=warehouse(),l=solve(p),{r}=review(p,l)
  const z=l.zones.find(z=>z.part===r.side)!,upper=l.walks[z.decks[1].key]
  upper.bays.push({kind:'escalator',band:'outer',at:.5,from:.49,to:.51,width:1.86,depth:upper.outer.d0-r.end.d0-2,head:3,units:2,rise:0})
  const blocked=review(p,l).r
  expect(blocked.bypass).toBeUndefined()
  expect(blocked.pinches).toBe(11)
  expect(blocked.escape.cut).toBe(8)
 })
 it('reports a shaft that passes through the rooms as a well',()=>{
  const p=makePreset(23),l=solve(p),first=review(p,l).r
  expect(first.wells).toHaveLength(0)
  const z=l.zones.find(z=>z.part===first.side)!,upper=l.walks[z.decks[first.level+1].key]
  const at=first.rooms[10].door,outer=upper.outer.d0+(upper.outer.d1-upper.outer.d0)*at
  const face=first.face.d0+(first.face.d1-first.face.d0)*at
  upper.bays.push({kind:'escalator',band:'outer',at,from:at-.01,to:at+.01,width:3.2,depth:outer-face-1,head:3,units:2,rise:0})
  const {r}=review(p,l)
  expect(r.wells.map(w=>[w.kind,w.zone])).toEqual([['escalator','room']])
  expect(r.rooms[10].well).toBe(true)
  expect(r.clear).toBe(first.clear-1)
 })
 it('loses step-free access when no lift continues down the stand',()=>{
  const p=makePreset(21),l=solve(p)
  for(const w of Object.values(l.walks))w.bays=w.bays.filter(b=>b.kind!=='lift')
  const {r}=review(p,l)
  expect(r.stepFree.lifts).toBe(0)
  expect(r.stepFree.reached).toBe(0)
  expect(r.rooms.every(x=>x.lift===undefined)).toBe(true)
  expect(r.escape.stairs).toBe(2)
 })
 it('keeps every Mercedes-Benz and Crypto.com suite clear with the rakers above the ceiling',()=>{
  // Mercedes-Benz has its four public lift lobbies at the corners, so no lift stands in a side stand to stop at an added floor.
  for(const [id,lifts] of [[23,0],[24,1]]){
   const p=makePreset(id),l=solve(p),study=hospitalityStudy(p,l)
   expect(study.proposals.length).toBeGreaterThan(1)
   for(const band of study.proposals){
    const r=bandReview(p,l,study,band)!
    expect([r.stepFree.lifts,r.stepFree.reached]).toEqual([lifts,lifts?r.count:0])
    expect(r).toEqual(bandReview(p,l,study,band,postLines))
    expect(r.corridor).toBe(1.8)
    expect(r.clear,p.name+' '+band.side).toBe(r.count)
    expect(r.headroom!).toBeGreaterThan(roomClear)
    expect(r.exits.filter(x=>x.link).length).toBeGreaterThan(1)
    // A plain corridor's walk runs out of the door to the centreline, along it and across the rest of the corridor.
    expect(r.lane).toBeUndefined()
    expect(r.aisle.d0-r.end.d0).toBeCloseTo(.9,9)
    const path=arc(l.plan,r.side,r.aisle),along=(u:number)=>distanceAt(path,u)
    for(const room of r.rooms){
     const walk=(kind:string)=>Math.min(...r.exits.filter(x=>x.kind===kind&&x.link).map(x=>Math.abs((along(x.link![0])+along(x.link![1]))/2-along(room.door))+1.8+x.distance))
     expect(room.stairs).toBeCloseTo(walk('stair'),6)
     if(lifts)expect(room.lift).toBeCloseTo(walk('lift'),6)
     else expect(room.lift).toBeUndefined()
    }
   }
  }
 })
 it('reads the layout only and repeats after reopening',()=>{
  const p=makePreset(19),l=solve(p),saved=JSON.stringify(p),walks=JSON.stringify(l.walks)
  const {r}=review(p,l)
  expect(JSON.stringify(p)).toBe(saved)
  expect(JSON.stringify(l.walks)).toBe(walks)
  const reopened=readProject(JSON.parse(saved))
  expect(review(reopened).r).toEqual(r)
  expect(r.columns.every(c=>c.zone!=='corridor'||c.passage!>=minimumRoute)).toBe(true)
  expect(corridor).toBe(1.8)
 })
 it('counts suites in the section from the plan set-out and keeps centred floors as they were',()=>{
  const fitted=(id:number)=>{const p=makePreset(id),l=solve(p);return {p,l,plain:hospitalityStudy(p,l),fit:hospitalityStudy(p,l,planFit(p,l))}}
  const sofi=fitted(21)
  expect(sofi.plain.proposals.map(x=>x.count)).toEqual([23,23])
  expect(sofi.fit).toEqual(sofi.plain)
  expect(sofi.fit.remaining).toBe(180)
  expect(sofi.fit.links).toEqual(sofi.plain.links)
  for(const b of sofi.fit.proposals){
   const set=suiteSlots(sofi.p,sofi.l,b)
   expect(set.aligned).toBe(false)
   for(let i=1;i<set.slots.length;i++)expect(set.slots[i].from).toBeGreaterThanOrEqual(set.slots[i-1].to-1e-9)
  }
  for(const id of [23,24]){
   const {plain,fit}=fitted(id)
   expect(fit,makePreset(id).name).toEqual(plain)
  }
 })
})
