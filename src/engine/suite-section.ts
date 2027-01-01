import {isCorner,segments,sides,type Project,type Segment} from '../model/project'
import type {Walkway} from './circulation'
import {outerDepth,walkSlab} from './walk-section'
import type {Deck,Zone} from './layout'
import {arc,atDistance,distanceAt,sample,shifted,wallTop,type Edge,type Plan} from './plan'

/** Width of the posts and of the horizontal members between them. */
export const girth=(p:Project)=>{const k=p.structure.style;return k==='Lightweight'?.21:k==='Heavy frame'?1.05:k==='Exposed steel'?.38:.72}

/** Common datum for room fit, glazing, the balcony and the rear landing. */
export const suiteOffset=(d:Deck)=>Math.max(.1,d.config.rear-.76)
export const suiteFront=(d:Deck)=>shifted(d.back,suiteOffset(d),.02)
export const suiteSlab=.36
export const suiteCapacity=(frontage:number,width:number)=>Math.max(0,Math.floor((frontage-1)/width))
export const suiteMargin=.15

/** Whether a part of the bowl has suites behind it. Where they run on round the corners, a corner needs them on one side of it. */
export function hostsSuites(p:Project,part:Segment){
 const j=segments.indexOf(part)>>1
 return p.stands[sides[j]].suites||!!p.suites.corners&&isCorner(part)&&p.stands[sides[(j+1)%4]].suites
}
/** From one floor of suites to the next. */
export const suiteStorey=(p:Project)=>p.suites.height+suiteSlab
export function suiteSection(p:Project,z:Zone){
 const a=p.suites,d=z.decks[a.location],above=z.decks[a.location+1]
 if(z.suiteFit?.depth===0||!a.enabled||!hostsSuites(p,z.part)||!d||!above)return
 const floor=suiteFront(d),height=Math.max(2.3,Math.min(a.height,z.suiteFit?.height??Infinity,above.front.y0-above.config.thickness-floor.y0-suiteMargin))
 const balcony=a.balcony>.05?a.balcony:0
 // Both the glazed wall and the balcony are continuous over the host tier,
 // including lounges and unpartitioned ends. A detached floor cannot guard it.
 return {level:d.level,floor,height,back:shifted(floor,z.suiteFit?.depth??a.depth),balcony,protectedRear:suiteOffset(d)-balcony<=d.config.rear}
}
export type SuiteSection=NonNullable<ReturnType<typeof suiteSection>>
/** One of the floors of suites over the first: how many it has in a part of the bowl, and the stretch of it they stand on. */
export type SuiteFloor={count:number;from:number;to:number}
/** The sections of the floors over the first, set out from the same line. */
export function upperSuites(p:Project,z:Zone){
 const d=z.decks[p.suites.location]
 return!d||!p.suites.enabled?[]:(z.storeys??[]).flatMap((f,i)=>{
  if(f.to<=f.from)return[]
  const floor=shifted(suiteFront(d),0,(i+1)*suiteStorey(p))
  return[{...f,index:i+1,level:d.level,floor,height:p.suites.height,back:shifted(floor,p.suites.depth),balcony:p.suites.balcony>.05?p.suites.balcony:0,protectedRear:false}]
 })
}
/**
 * How the suites of a building with several floors of them are shared out. Each part of the bowl takes its share of a
 * floor by the length it has there, and the stretch left open takes none.
 */
export function shareSuites(p:Project,plan:Plan,zones:Zone[]){
 const a=p.suites,floors=[{count:a.count,round:false},...a.above??[]]
 const hosts=zones.filter(z=>z.enabled&&z.decks[a.location+1]&&hostsSuites(p,z.part)).map(z=>({z,length:arc(plan,z.part,suiteFront(z.decks[a.location])).length}))
 const gap=a.open,middle=gap&&hosts.find(h=>h.z.part===gap.side),past=gap&&middle?(gap.width-middle.length)/2:0
 const span=({z,length}:typeof hosts[number],round:boolean):[number,number]=>{
  if(round||!gap||!middle)return[0,1]
  const i=segments.indexOf(z.part),j=segments.indexOf(gap.side)
  if(i===j)return[0,0]
  const cut=Math.max(0,Math.min(1,past/length)),path=arc(plan,z.part,suiteFront(z.decks[a.location]))
  return(i+1)%8===j?[0,atDistance(path,length*(1-cut))]:(j+1)%8===i?[atDistance(path,length*cut),1]:[0,1]
 }
 let total=0
 for(const [i,f] of floors.entries()){
  const parts=hosts.map(h=>{const [from,to]=span(h,f.round);return{h,from,to,length:h.length*(to-from)}}),sum=parts.reduce((n,x)=>n+x.length,0)
  const share=parts.map(x=>Math.min(suiteCapacity(x.length,a.width),Math.floor(f.count*x.length/Math.max(1,sum))))
  let left=f.count-share.reduce((n,x)=>n+x,0)
  for(const k of parts.map((_,k)=>k).sort((x,y)=>(f.count*parts[y].length/sum-share[y])-(f.count*parts[x].length/sum-share[x])||x-y))if(left>0&&share[k]<suiteCapacity(parts[k].length,a.width)){share[k]++;left--}
  for(const [k,x] of parts.entries()){
   total+=share[k]
   if(i){(x.h.z.storeys??=[]).push({count:share[k],from:x.from,to:x.to});continue}
   x.h.z.suites=share[k]
   if(x.to-x.from<1)x.h.z.suiteFit={from:x.from,to:x.to,depth:x.to>x.from?a.depth:0,height:a.height}
  }
 }
 return total
}
type Point={x:number;y:number;z:number}

/** Route only the storey crossing the occupied band. The lower post, tunnel
 * station and raker bearing keep their original coordinates. The transfers
 * meet the bypass column below the slab and above the room ceiling. */
export function suiteSupport(plan:Plan,d:Deck,u:number,section:SuiteSection,base:Point,bearing:Point,width:number,limit:Edge){
 const front=sample(plan,d.part,u,section.floor),back=sample(plan,d.part,u,section.back)
 const depth=Math.hypot(back.x-front.x,back.z-front.z)
 if(depth<1e-6)return
 const nx=(back.x-front.x)/depth,nz=(back.z-front.z)/depth
 const along=(v:Point)=>(v.x-front.x)*nx+(v.z-front.z)*nz
 const offset=along(bearing)
 // Vertical posts have square sections in world axes. Project the actual
 // half section onto the local outward normal, including diagonal stands.
 const radius=width*(Math.abs(nx)+Math.abs(nz))/2
 if(offset+radius<=-section.balcony||offset-radius>=depth)return
 const low=front.y-suiteSlab-width/2,high=front.y+section.height+width/2
 // Do not push a support through the outer frame or an open route. A
 // shallow custom section without a transfer zone retains its original post.
 const clearance=.1
 if(low<=base.y||high>=bearing.y||depth+2*radius+clearance>along(sample(plan,d.part,u,limit)))return
 const shift=depth-offset+radius+clearance
 const x=bearing.x+nx*shift,z=bearing.z+nz*shift
 return [{...base,y:low},{x,z,y:low},{x,z,y:high},{...bearing,y:high}]
}

/** A buildable stretch of a drawn stand. Keep the requested suite
 * frontage, give the through shafts priority, and stop the suite slab
 * where the wall turns in. A partial band needs end walls and guards. */
export type SuiteFit={from:number;to:number;depth:number;height:number}
export function fitDrawnSuites(p:Project,plan:Plan,zones:Zone[],walks:Record<string,Walkway>){
 const a=p.suites
 if(!plan.venue?.drawn||!a.enabled)return
 const stands:{z:Zone;capacity:number;options:(SuiteFit&{capacity:number})[]}[]=[]
 for(const z of zones){
  const host=z.decks[a.location],above=z.decks[a.location+1]
  if(!host||!above||!p.stands[z.side].suites)continue
  const w=walks[host.key],next=walks[above.key],floor=suiteFront(host),path=arc(plan,z.part,floor)
  // Leave a full transfer between the suite ceiling and the underside
  // of an occupied floor. Neither its top nor its bottom is a tread.
  const height=Math.min(a.height,next.floor-floor.y0-walkSlab-(p.structure.columns?girth(p):0)-.04)
  const stations=w.stations.map(t=>{
   const front=sample(plan,z.part,t,floor,false),outer=sample(plan,z.part,t,w.outer,false)
   const project=(v:Point)=>(v.x-front.x)*front.nx+(v.z-front.z)*front.nz
   const reach=project(outer)-Math.max(outerDepth(w,t),outerDepth(next,t))-.4
   return {t,reach,project,at:distanceAt(path,t)}
  })
  const options:(SuiteFit&{capacity:number})[]=[]
  // Test the actual back edge as well as the furniture depth. A
  // nominal metre can stretch or contract against a drawn facade.
  if(height>=2.3)for(let i=0;i<=Math.ceil((a.depth-3)*2);i++){
   const depth=Math.max(3,a.depth-i*.5),back=shifted(floor,depth)
   let start=-1,longest=0,from=0,to=0
   for(const [j,{t,at,project,reach}] of stations.entries()){
    const built=project(sample(plan,z.part,t,back,false))
    if(reach<depth||built>reach+.001||built<depth-.1||wallTop(plan,z.part,t)<floor.y0+height){
     start=-1
     continue
    }
    if(start<0)start=j
    const length=at-stations[start].at
    if(length>longest+.001){longest=length;from=stations[start].t;to=t}
   }
   if(longest>=a.width+1)options.push({from,to,depth,height,capacity:suiteCapacity(longest,a.width)})
   if(from===0&&to===1)break
  }
  z.suiteFit={from:0,to:0,depth:0,height:0}
  if(isCorner(z.part)){
   // A corner only continues the balcony between two stands.
   z.suiteFit=options.find(o=>o.from===0&&o.to===1)??z.suiteFit
   continue
  }
  const capacity=Math.max(0,...options.map(o=>o.capacity))
  z.suites=Math.min(z.suites,capacity)
  stands.push({z,capacity,options})
 }
 // Use the spare frontage of other enabled stands before reporting
 // a shortfall. Keep every surviving room within one connected run.
 let left=a.count-stands.reduce((n,s)=>n+s.z.suites,0)
 while(left>0){
  const free=stands.filter(s=>s.z.suites<s.capacity)
  if(!free.length)break
  const next=free.reduce((a,b)=>b.capacity-b.z.suites>a.capacity-a.z.suites?b:a)
  next.z.suites++;left--
 }
 for(const {z,options} of stands){
  const fit=options.find(o=>o.capacity>=z.suites)
  if(fit)z.suiteFit={from:fit.from,to:fit.to,depth:fit.depth,height:fit.height}
 }
}
