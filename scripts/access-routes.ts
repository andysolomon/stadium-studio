// Routes which leave one assembly and arrive at another. Check them with
// the same walker against both the rendered meshes and the Luau solids.
import {entryPoint,gateLink,linkPoint,linkStation,type Link} from '../src/engine/access'
import {gateWidth,type Walkway} from '../src/engine/circulation'
import type {Deck,Layout} from '../src/engine/layout'
import type {Project} from '../src/model/project'
import {gradeOf} from '../src/engine/plan'
import {walkFace,walkStation} from '../src/engine/walk-section'
import {bridgeEnd,spiralFloor,spiralPoint,spirals} from '../src/engine/spirals'
import {teamPoint,teamsOf} from '../src/geometry/team-level'
import {playersPoint,waysOut} from '../src/geometry/walkout'
import {mix,radial,type V} from '../src/geometry/surface'
import {facadeSample} from '../src/geometry/facade'

export function destinations(p:Project,l:Layout){
 return [{key:'Entrance hall',stop:entryPoint(l,true)},{key:'Concourse',stop:entryPoint(l,false)},{key:'Players’ tunnel',stop:playersPoint(p,l)}]
}
export type RouteCheck={key:string;way:string;points:V[];limit?:number}
export function accessRoutes(p:Project,l:Layout){
 const routes:RouteCheck[]=[],grade=gradeOf(l.plan)
 const flight=(d:Deck,w:Walkway,r:Link)=>{
  const usable=r.length-r.landing,n=Math.ceil(usable/.85)
  const axis=Array.from({length:n+1},(_,i)=>linkPoint(l.plan,d.part,w,r,r.landing/2+usable*i/n,r.depth/2,r.y+(w.floor-r.y)*i/n))
  const top=linkStation(w,r,r.length-r.landing/2)
  return [...axis,radial(walkFace(l.plan,d.part,w,'outer',top),0,-Math.min(1.2,w.aisle/2))]
 }
 const add=(key:string,way:string,points:V[])=>routes.push({key,way,points})
 for(const [i,z] of l.zones.entries()){
  const next=l.zones[(i+1)%l.zones.length]
  for(const d of z.decks){
   const w=l.walks[d.key]
   if(!w?.hosts)continue
   const fromWall=(t:number,out:number,y:number)=>({...radial(walkFace(l.plan,d.part,w,'outer',t),0,out),y})
   for(const [j,g] of w.gates.entries()){
    const gate=facadeSample({p,l,q:1,image:()=>undefined},z,g,0)
    const y=w.lobby??w.floor,r=gateLink(w,g)
    const points=[{...radial(gate,0,4.1),y:grade},{...gate,y:grade},...r?flight(d,w,r):[fromWall(g,0,y),fromWall(g,-Math.min(1.2,w.aisle/2),y)]]
    add(d.key+' gate '+(j+1),'street',points)
   }
   for(const end of [...w.exposed??[],...w.closedEnds??[]]){
    const past=fromWall(end,-w.aisle/2,w.floor)
    const from=fromWall(walkStation(w,end,end?-1.4:1.4),-w.aisle/2,w.floor)
    routes.push({key:d.key+' end '+end,way:'end guard',points:[from,mix(from,past,1.6)],limit:1.32})
   }
   const other=next.decks[d.level],b=other&&l.walks[other.key]
   if(w.lobby!==undefined){
    const y=w.lobby,depth=Math.min(1.5,w.aisle/2)
    const [start,end]=w.mitre??[0,0],reach=w.bands.outer+depth
    // A hall that stops at its stand has a wall across the end, and a body cannot stand closer than this to it.
    const before=l.zones[(i+l.zones.length-1)%l.zones.length].decks[d.level],near=(x?:Deck)=>x&&l.walks[x.key]?.lobby!==undefined?.3:.8
    const a=walkStation(w,0,Math.max(near(before),start*reach)),c=walkStation(w,1,-Math.max(near(other),end*reach))
    const n=Math.ceil(w.length/1.5),line=Array.from({length:n+1},(_,i)=>fromWall(a+(c-a)*i/n,-depth,y))
    add(d.key,'lobby',line)
    // Join the door to its nearest ground-level core as one walk.
    for(const [j,g] of w.gates.entries()){
     const nearest=w.bays.filter(b=>b.ground&&b.band==='outer').sort((a,b)=>Math.abs(a.at-g)-Math.abs(b.at-g))[0]
     if(!nearest)continue
     const n=Math.max(1,Math.ceil(Math.abs(nearest.at-g)*w.length/1.5))
     add(d.key+' gate '+(j+1)+' to '+nearest.kind,'approach',[
      fromWall(g,w.bands.outer*.64,y),
      ...Array.from({length:n+1},(_,i)=>fromWall(g+(nearest.at-g)*i/n,-depth,y)),
      fromWall(nearest.at,-.95,y)])
    }
    if(b?.lobby===y){
     add(d.key+' to '+other.key,'lobby joint',[fromWall(walkStation(w,1,-2),-depth,y),
      {...walkFace(l.plan,next.part,b,'outer',walkStation(b,0,2),-Math.min(1.5,b.aisle/2)),y}])
    }
    for(const [i,t] of w.gates.entries()){
     // A surveyed radial is not necessarily square to the rail. Push
     // across the actual chord, so sliding along it is not a breach.
     const edge=(offset:number)=>fromWall(walkStation(w,t,offset),.04,w.floor)
     const a=edge(-gateWidth/2),c=edge(gateWidth/2),m=mix(a,c,.5)
     const dx=c.x-a.x,dz=c.z-a.z,len=Math.hypot(dx,dz)
     const ref=fromWall(t,1.5,w.floor),sign=dz*(ref.x-m.x)-dx*(ref.z-m.z)>0?1:-1
     const at=(s:number)=>({x:m.x+sign*dz/len*s,y:m.y,z:m.z-sign*dx/len*s})
     routes.push({key:d.key+' gate '+(i+1),way:'overlook',points:[at(-1),at(1.5)],limit:.98})
    }
   }
   for(const [i,r] of (w.links??[]).entries()){
    const v=(r.length-r.landing)/2
    routes.push({key:d.key+' stair '+(i+1),way:'stair wall',points:[-1,1.5].map(x=>linkPoint(l.plan,d.part,w,r,v,x,w.floor)),limit:1.05})
   }
   if(b?.hosts){
    const back=Math.min(1.25,w.aisle/2,b.aisle/2)
    const a=fromWall(walkStation(w,1,-3),-back,w.floor)
    const c=radial(walkFace(l.plan,next.part,b,'outer',walkStation(b,0,3)),0,-back)
    const key=d.key+' to '+other.key
    const after=b.links?.find(r=>r.end===0),before=w.links?.find(r=>r.end===1)
    if(after||before){
     const r=after??before!,high=after?other:d,low=after?d:other,face=after?w:b
     const at=walkStation(face,after?1:0,(after?-1:1)*r.landing/2)
     const turn=walkFace(l.plan,low.part,face,'outer',at)
     add(key,'joint',[radial(turn,0,-back),radial(turn,0,r.depth/2),...flight(high,l.walks[high.key],r)])
    }else add(key,'joint',[a,c])
   }
   for(const [way,team] of waysOut(p,l,d).entries()){
    // Go through the gap between the ropes, then keep to one side
    // of the centre rail all the way down to the field opening.
    const x=team.passage
    const points=[x.at(team.teams?-1.4:team.closed?.6:-1.3,0,0),x.at(.3,0,0),x.at(1.55,.72,0),x.at(x.length-.3,.72,0),x.at(x.length+1,.72,0)]
    add(d.key,'players',points)
    // From the tunnel's mouth along the corridor and through every door, keeping to whichever side the posts leave open.
    const t=!way&&team.teams&&teamsOf(p,l)
    if(t)for(const r of t.rooms){
     const c=t.corridor,front=r.band==='field'?r.v1:r.v0,way=r.band==='field'?-1:1,from=Math.min(0,r.door.u)-.6,to=Math.max(0,r.door.u)+.6
     const posts=t.posts.filter(([u])=>u>from-t.post&&u<to+t.post),room=(v:number)=>Math.min(v-c.v0,c.v1-v,...posts.map(([,b])=>Math.abs(b-v)-t.post))
     const side=Array.from({length:21},(_,i)=>c.v0+.5+(c.v1-c.v0-1)*i/20).reduce((a,b)=>room(b)>room(a)+1e-9?b:a)
     add(t.deck+' '+r.kind,'teams',[teamPoint(t,0,side),teamPoint(t,r.door.u,side),teamPoint(t,r.door.u,front),teamPoint(t,r.door.u,front+way*1.25)])
    }
   }
  }
 }
 for(const [i,r] of spirals(l).entries()){
  const mid=(r.inner+r.outer)/2
  const rim=(t:number)=>spiralPoint(r,t,mid,spiralFloor(r,t))
  for(const [j,k] of r.landings.entries()){
   const key=r.part+' tower '+(i+1)+' '+k.key
   const end=k.key==='plaza'?spiralPoint(r,k.turn,r.outer+1.2,k.floor-.06):
    mix(bridgeEnd(l,r,k,-1),bridgeEnd(l,r,k,1),.5)
   const points=[rim(k.turn),spiralPoint(r,k.turn,r.outer-.6,k.floor),end]
   if(k.key!=='plaza')points.push(radial(walkFace(l.plan,r.part,k.walk,'outer',k.bay.at),0,-1))
   add(key,'bridge',points)
   if(j){
    const start=r.landings[j-1].turn,n=Math.ceil(40*(k.turn-start))
    add(key,'spiral',Array.from({length:n+1},(_,i)=>rim(start+(k.turn-start)*i/n)))
   }
  }
 }
 return routes
}
