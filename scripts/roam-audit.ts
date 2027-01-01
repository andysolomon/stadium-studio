// bun scripts/roam-audit.ts [--list] [--before] [preset indices] > roam.json
// A visitor on foot, as the Walk tool moves them, sent along every concourse, stair, ramp, escalator and seating
// entrance of each preset, and pushed at the rails and walls beside them. Reports where they could not get through,
// and where they got through something they should not have.
import {Vector3} from 'three'
import {accessRoutes,destinations} from './access-routes'
import type {Project} from '../src/model/project'
import {makePreset,templates} from '../src/model/presets'
import {solve} from '../src/engine/layout'
import {escalatorPlan,flight,gateWidth,rampPlan,stairPlan} from '../src/engine/circulation'
import {sample} from '../src/engine/plan'
import {walkFace} from '../src/engine/walk-section'
import {bayFrame} from '../src/geometry/interiors'
import {machine} from '../src/geometry/stairs'
import {passageAxes} from '../src/geometry/tunnels'
import {Sweep,radial,type V} from '../src/geometry/surface'
import {StadiumModel} from '../src/render/model'
import {meets,Surroundings,walk,Walker,type Solid} from '../src/render/walker'
import {lifts} from '../src/render/transit'
import {carSolids} from '../src/render/doors'
import {doorsOf} from '../src/geometry/doors'

// Signs and turf are painted on canvases, which nobody here looks at.
const pen:unknown=new Proxy(()=>{},{get:(_,k)=>k==='canvas'?{width:1024,height:1024}:k==='width'?10:k===Symbol.toPrimitive?()=>0:pen,apply:()=>pen,set:()=>true})
if(typeof document==='undefined')(globalThis as {document?:unknown}).document={createElement:()=>({width:0,height:0,getContext:()=>pen})}

/** The Walk tool as it was: one ray at the chest, and whatever lay level under the eye, facing up or down, as the floor. */
class Before{
 stoop=0
 move(solids:readonly Solid[],at:Vector3,v:{x:number;z:number},eye:number){
  const around=new Surroundings(solids),d=Math.hypot(v.x,v.z),none={x:0,y:0,z:0},chest=at.y-eye*.37
  if(around.sweep(at.x,at.z,at.x+v.x/d*(d+.32),at.z+v.z/d*(d+.32),chest,chest))return none
  const ground=(around.floor(at.x+v.x,at.z+v.z,at.y+.23-eye-1.6,at.y+.23)??-.67)+eye
  if(Math.abs(ground-at.y)>.81)return none
  const moved={x:v.x,y:ground-at.y,z:v.z}
  at.set(at.x+v.x,ground,at.z+v.z)
  return moved
 }
}
const main=!!process.argv[1]?.endsWith('roam-audit.ts'),before=main&&process.argv.includes('--before')
type Trip={key:string;way:string;ok:boolean;at?:number[];left?:number;note?:string}
const round=(v:{x:number;y:number;z:number})=>[v.x,v.y,v.z].map(n=>+n.toFixed(2))

/** A part a visitor can meet, and what to call it when it is in the way. */
export type Met={name:string;solid:Solid}
/** Walks a preset. `world` is what to walk in, when it is not the app's own drawing: the game's solid ground, say. */
export function roam(id:number,eye=1.68,pace=8/60,world?:Met[],trod?:(x:number,feet:number,z:number,way:string)=>void,options:{project?:Project;accessOnly?:boolean}={}){
 const p=options.project??makePreset(id),l=solve(p),m=world?undefined:new StadiumModel(()=>undefined)
 m?.update(p,l,1);m?.style('Realistic',[],0)
 const met:Met[]=world??m!.items.filter(meets).map(i=>({name:[i.tag.part,i.tag.level,i.tag.name].filter(k=>k!==undefined).join('/'),solid:i.mesh}))
 // Ground made of blocks has hairline cracks between them, which a foot spans.
 const foot=world?.06:0
 // The cars of the lifts come to whoever is at their doors, so they are met at every stop.
 const cars=carSolids(doorsOf(p,l)),solids:Solid[]=[...met.map(i=>i.solid),...cars?[{geometry:cars,position:{x:0,y:0,z:0}}]:[]],around=new Surroundings(solids,foot)
 const trips:Trip[]=[]
 let pokes=0
 const clearance:Record<string,number>={},stepHeight:Record<string,number>={}
 /** What stands in the way of someone at a place who wants to go on: each part that stops a body, hangs too low or leaves no floor. */
 function blame(x:number,feet:number,z:number,ux:number,uz:number){
  const out=new Set<string>(),far=pace+walk.reach,nx=x+ux*pace,nz=z+uz*pace
  for(const {name,solid} of met){
   const one=new Surroundings([solid])
   const low0=feet+walk.rise+.03,high0=feet+Math.min(walk.duck,eye+walk.crown)
   if(one.sweep(x,z,x+ux*far,z+uz*far,low0,high0))out.add(name)
   for(const side of [-1,1])if(one.sweep(nx,nz,nx-uz*side*walk.side,nz+ux*side*walk.side,low0,high0))out.add(name+' beside')
   const low=one.ceiling(nx,nz,feet+walk.rise+.03,feet+walk.duck)
   if(low!==undefined)out.add(name+' '+(low-feet).toFixed(2)+' m over the floor')
  }
  if(around.floor(nx,nz,feet-walk.drop,feet+walk.rise)===undefined){
   const under=around.floor(nx,nz,feet-60,feet+walk.rise),over=around.floor(nx,nz,feet,feet+3)
   out.add(over!==undefined?'a step up of '+(over-feet).toFixed(2)+' m':under===undefined?'no floor':'a drop of '+(feet-under).toFixed(2)+' m')
  }
  return[...out].join('; ')
 }
 /** Walk from one place on a floor through the rest, at the Walk tool's own pace. */
 function go(points:V[],slack=.45,way=''){
  const walker=before?new Before():new Walker(foot),at=new Vector3(points[0].x,points[0].y+eye,points[0].z)
  let prior=points[0].y
  for(const [i,goal] of points.entries()){
   if(!i)continue
   for(let n=0;n<4000;n++){
    const dx=goal.x-at.x,dz=goal.z-at.z,d=Math.hypot(dx,dz)
    if(d<slack)break
    if(n===3999)return{ok:false,at:round(at),leg:i,left:+d.toFixed(2),note:'never reached the waypoint'}
    const step=Math.min(pace,d),moved=walker.move(solids,at,{x:dx/d*step,z:dz/d*step},eye)
    const feet=at.y-eye+walker.stoop
    stepHeight[way]=Math.max(stepHeight[way]??0,+Math.abs(feet-prior).toFixed(3))
    prior=feet
    trod?.(at.x,feet,at.z,way)
    const ceiling=around.ceiling(at.x,at.z,feet+walk.rise+.03,feet+2.31)
    if(ceiling!==undefined)clearance[way]=Math.min(clearance[way]??Infinity,+(ceiling-feet).toFixed(3))
    // Nothing may be left between the knee and the eye of someone who has just been let through.
    if(around.ceiling(at.x,at.z,feet+walk.rise+.03,at.y+.02)!==undefined)pokes++
    if(Math.hypot(moved.x,moved.z)<step*.2)return{ok:false,at:round({x:at.x,y:feet,z:at.z}),left:+d.toFixed(2),leg:i,note:blame(at.x,feet,at.z,dx/d,dz/d)}
   }
  }
  const feet=at.y-eye+walker.stoop,end=points.at(-1)!
  return Math.abs(feet-end.y)<.6?{ok:true}:{ok:false,at:round({x:at.x,y:feet,z:at.z}),left:0,leg:points.length,note:'ended '+(feet-end.y).toFixed(2)+' m off its floor'}
 }
 const trip=(key:string,way:string,points:V[],slack?:number)=>{const r=go(points,slack,way);trips.push({key,way,...r});return r.ok}
 /** Push from a place on a floor, square at something that should stop a body. Passes if it holds. */
 function held(key:string,way:string,from:V,to:V,most:number,inside?:(at:V)=>boolean){
  const walker=before?new Before():new Walker(foot),at=new Vector3(from.x,from.y+eye,from.z),dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz)
  // On a balcony, the Walker's own drop limit can mask a missing guard.
  if(!before&&['end guard','overlook','stair wall'].includes(way)&&!around.sweep(from.x,from.z,to.x,to.z,from.y+.8,from.y+1.15)){
   trips.push({key,way,ok:false,at:round(from),note:'no physical guard or wall at the edge'})
   return
  }
  for(let n=0;n<Math.ceil(d/pace);n++)walker.move(solids,at,{x:dx/d*pace,z:dz/d*pace},eye)
  const gone=(at.x-from.x)*dx/d+(at.z-from.z)*dz/d
  // Sliding along a wall at an angle to the way out also counts as going forward, so a body still inside the edge is held.
  const kept=gone<=most||!!inside?.(at)
  trips.push({key,way,ok:kept,...kept?{}:{at:round(at),note:'went '+gone.toFixed(2)+' m, allowed '+most.toFixed(2)}})
 }
 // An arrival must have support at its actual height, headroom and a
 // body-width space to take a first step in the advertised direction.
 for(const {key,stop} of destinations(p,l)){
  if(!stop)continue
  const {at,look}=stop,dx=look.x-at.x,dz=look.z-at.z,dist=Math.hypot(dx,dz)
  const floor=around.floor(at.x,at.z,at.y-.18,at.y+.18)
  const way='arrival'
  if(floor===undefined||dist<.3||around.ceiling(at.x,at.z,floor+.2,floor+eye+walk.crown)!==undefined){
   trips.push({key,way,ok:false,at:round(at),note:'missing floor, direction or headroom at arrival'})
   continue
  }
  trip(key,way,[at,{x:at.x+dx/dist*.85,y:at.y,z:at.z+dz/dist*.85}],.12)
 }
 for(const {key,way,points,limit} of accessRoutes(p,l)){
  if(limit!==undefined){held(key,way,points[0],points[1],limit);continue}
  trip(key,way,points,.24)
  trip(key,way,[...points].reverse(),.24)
 }
 if(!options.accessOnly){
 const code=l.interiors!.brief.codes.egress
 for(const d of l.decks){
  const w=l.walks[d.key],s=new Sweep(l.plan,d.part)
  if(!w)continue
  if(w.hosts&&w.aisle>1.2){
   // Along the route, a third of the way in from the rooms' side where carts and tables stand in the middle.
   const out=w.open?Math.min(1.1,w.aisle*.3):w.aisle/2,n=Math.max(2,Math.round(w.length/2.5))
   const line=Array.from({length:n+1},(_,i)=>{const t=.02+.96*i/n;return w.open?radial(walkFace(l.plan,d.part,w,'outer',t),0,-out):radial(walkFace(l.plan,d.part,w,'inner',t),0,out)})
   trip(d.key,'concourse',line,.8)
   // Out at the wall behind the rooms, between the ways in: nobody gets through it to the open air.
   if(!w.open&&w.accessible)for(let i=0,m=Math.max(3,Math.round(w.length/9));i<m;i++){
    const t=(i+.5)/m
    if(w.gates.some(g=>Math.abs(g-t)*w.length<gateWidth/2+1.5)||w.bays.some(b=>b.spiral&&t>b.from&&t<b.to))continue
    const face=walkFace(l.plan,d.part,w,'inner',t),from=radial(face,0,out),edge=sample(l.plan,d.part,t,w.outer,false),reach=Math.hypot(edge.x-from.x,edge.z-from.z)
    // A wall that is not square to the way out stands a little further off than its nearest point.
    held(d.key+' '+t.toFixed(3),'outer wall',from,radial(face,0,out+reach+3),reach+.6,at=>{
     const near=Array.from({length:401},(_,j)=>sample(l.plan,d.part,j/400,w.outer,false)).reduce((a,b)=>Math.hypot(b.x-at.x,b.z-at.z)<Math.hypot(a.x-at.x,a.z-at.z)?b:a)
     return(at.x-near.x)*near.nx+(at.z-near.z)*near.nz<0
    })
   }
  }
  for(const b of w.bays){
   if(b.first===undefined||b.spiral)continue
   const f=bayFrame(s,w,b),key=d.key+' '+b.kind+' '+b.at.toFixed(3)
   if(b.kind==='stair'||b.kind==='ramp'){
    const steps=stairPlan(b.rise,code,b.width),slope=rampPlan(b.rise,code),ramp=b.kind==='ramp',flights=ramp?slope.flights:steps.flights
    const each=(b.depth-flight.wall)/2,L=flight.landing,run=b.width-2*L,exit=b.exit??1
    const line:V[]=[f.point(exit*(b.width-L)/2,-1.1,0)]
    let y=0
    for(let i=0;i<flights;i++){
     const dir=i%2?-exit:exit,v=dir>0?each/2:each*1.5+flight.wall,at=(x:number,h:number)=>f.point(dir*(run/2-x),v,h)
     const drop=ramp?slope.drop:steps.counts[i]*steps.riser
     line.push(at(-.9,y),at(.1,y),at(run*.5,y-drop*.5),at(run+.9,y-drop))
     if(!i&&!ramp){
      // The guards of a flight hold someone who walks square at them.
      const mid=at(run*.45,y-drop*.45),a=at(0,y),c=at(run,y)
      const dx=c.x-a.x,dz=c.z-a.z,len=Math.hypot(dx,dz)
      for(const side of [-1,1]){
       const to={x:mid.x+side*each*dz/len,z:mid.z-side*each*dx/len,y:mid.y}
       held(key,'guard',mid,to,each/2-.26)
      }
     }
     y-=drop
    }
    const entry=flights%2?-exit:exit
    line.push(f.point(entry*(b.width-L)/2,-1.1,-b.rise))
    // Finish the turn on the landing before starting along a
    // narrow switchback. Stopping half a metre short cuts the rail.
    const slack=l.plan.venue?.drawn?.15:.45
    trip(key,'down',line,slack);trip(key,'up',[...line].reverse(),slack)
   }else if(b.kind==='escalator'){
    const e=machine(f,b),plan=escalatorPlan(b.rise)
    for(let j=0;j<Math.max(1,Math.round(b.units));j++){
     const v=(j+.5)*flight.escalator
     const line=[f.point(e.start-plan.landing*.6,v,-b.rise),e.point(e.start+.2,v,-b.rise),e.point((e.lower+e.upper)/2,v,-b.rise/2),e.point(e.end-.2,v,0),f.point(e.end+plan.landing*.6,v,0)]
     trip(key+' #'+(j+1),'up',line);trip(key+' #'+(j+1),'down',[...line].reverse())
     const mid=line[2]
     for(const side of [-1,1])held(key+' #'+(j+1),'balustrade',mid,{...e.point((e.lower+e.upper)/2,v+side*1.4,0),y:mid.y},.45)
    }
   }
  }
  // From the concourse out to the seats through each entrance, and back.
  if(!w.open&&w.hosts)for(const [i,x] of passageAxes(l.plan,d,w).entries()){
   const dir={x:(x.M.x-x.A.x)/x.L,z:(x.M.z-x.A.z)/x.L},back=(v:V,k:number,y:number)=>({x:v.x+dir.x*k,y,z:v.z+dir.z*k})
   const line=[back(x.A,-1.2,w.floor),back(x.A,.6,x.base),back(x.M,-.4,x.base),back(x.landing,-.2,x.base)]
   trip(d.key+' entrance '+(i+1),'out',line,.6);trip(d.key+' entrance '+(i+1),'in',[...line].reverse(),.6)
  }
 }
 // A lift is ridden, not walked: each car's stops must be floors a visitor can stand on and step away from, and its doors wide enough to go in and out by.
 for(const bank of lifts(l))for(const [i,stop] of bank.stops.entries()){
  const key=bank.key+' stop '+(i+1)
  const floor=around.floor(stop.x,stop.z,stop.y-.3,stop.y+.3)
  if(floor===undefined){trips.push({key,way:'lift',ok:false,at:round(stop),note:'no floor at the door'});continue}
  trip(key,'lift',[{...stop,y:floor},{x:stop.x-stop.nx*1.2,y:floor,z:stop.z-stop.nz*1.2}],.5)
  const car={x:stop.x+stop.nx*2.2,y:floor,z:stop.z+stop.nz*2.2}
  trip(key,'into a lift',[{...stop,y:floor},car],.3);trip(key,'out of a lift',[car,{...stop,y:floor}],.3)
 }
 }
 m?.dispose()
 const failed=trips.filter(t=>!t.ok),count=(way:string)=>trips.filter(t=>t.way===way).length+'/'+trips.filter(t=>t.way===way&&t.ok).length
 return{id,name:p.name,trips:trips.length,passed:trips.length-failed.length,pokes,clearance,stepHeight,
  byWay:Object.fromEntries([...new Set(trips.map(t=>t.way))].map(way=>[way,count(way)])),failed}
}
if(main){
 const args=process.argv.slice(2),ids=args.filter(a=>!a.startsWith('--')).map(Number)
 const results=(ids.length?ids:templates.map((_,i)=>i)).map(id=>roam(id))
 if(args.includes('--list'))for(const r of results)console.error(r.id,r.name,r.passed+'/'+r.trips,'pokes',r.pokes,JSON.stringify(r.byWay))
 console.log(JSON.stringify(results))
}
