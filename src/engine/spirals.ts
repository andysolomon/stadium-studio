import type {Layout} from './layout'
import {gradeOf,sample} from './plan'
import {walkFace} from './walk-section'
import type {Segment} from '../model/project'
import type {Bay,Walkway} from './circulation'

export type Landing={key:string;walk:Walkway;bay:Bay;floor:number;turn:number}
export type Spiral={
 part:Segment;outer:number;inner:number;x:number;z:number;angle:number;hand:number
 landings:Landing[];half:number;grade:number
}
const tau=2*Math.PI
/** A turn is measured from the bridge, increasing uphill. Each landing
 * has a short horizontal arc centred on the bridge opening. */
export function spiralPoint(s:Spiral,turn:number,r:number,y:number){
 const a=s.angle+s.hand*turn*tau
 return{x:s.x+Math.cos(a)*r,y,z:s.z+Math.sin(a)*r}
}
export function spiralFloor(s:Spiral,turn:number){
 let a=s.landings[0]
 for(const b of s.landings.slice(1)){
  if(turn<=b.turn){
   const t=(turn-a.turn-s.half)/(b.turn-a.turn-2*s.half)
   return a.floor+(b.floor-a.floor)*Math.max(0,Math.min(1,t))
  }
  a=b
 }
 return a.floor
}
export function bridgeEnd(l:Layout,s:Spiral,landing:Landing,side:number){
 const {walk,bay}=landing
 return walkFace(l.plan,s.part,walk,'outer',bay.from+(bay.to-bay.from)*(side+1)/2,walk.bands.outer)
}
/** A way in needs open ground in front of it. A ramp tower beside the wall takes that ground and the canopy over it. */
export const besideTower=(towers:Spiral[],p:{x:number;z:number})=>towers.some(r=>Math.hypot(p.x-r.x,p.z-r.z)<r.outer+4.6)
/** The bridge openings in the actual floor plan locate the towers. Keep
 * their concrete clear of the occupied bays, even on an edited outline. */
export function spirals(l:Layout){
 const result:Spiral[]=[]
 if(!l.plan.survey)return result
 for(const z of l.zones){
  const parts=new Map<Bay['spiral'],Landing[]>()
  for(const d of z.decks){
   const walk=l.walks[d.key]
   for(const bay of walk?.bays??[])if(bay.spiral){
    const landings=parts.get(bay.spiral)??[]
    landings.push({key:d.key,walk,bay,floor:walk.floor,turn:0})
    parts.set(bay.spiral,landings)
   }
  }
  for(const [side,landings] of parts){
   if(landings.length<2)continue
   const {walk,bay}=landings[0],single=side==='single'
   const at=(t:number)=>sample(l.plan,z.part,t,walk.outer,false)
   const a=at(bay.from),b=at(bay.to),p=at(bay.at)
   const len=Math.hypot(b.x-a.x,b.z-a.z)
   if(len<.1)continue
   const end=side==='right'?(z.part==='ne'||z.part==='sw'):(z.part==='se'||z.part==='nw')
   const outer=single?17.6:end?17:16
   const inner=single?7.2:outer-7.62
   // Half a bay for the flat part at each end, plus a parapet return.
   const half=Math.asin((bay.width/2+.25)/outer)/tau
   const hand=side==='right'?-1:1
   const grade=gradeOf(l.plan)
   let turn=0
   for(let j=1;j<landings.length;j++){
    const rise=landings[j].floor-landings[j-1].floor
    turn+=Math.max(1,Math.round(rise/4.25))
    landings[j].turn=turn
   }
   // The Kansas City bowl is sunk into the site. Its street entrance
   // interrupts a turn above the club bridge. In Miami the first arc
   // rises from the plaza beside the gate.
   if(landings[0].floor-grade>=2.6){
    landings.unshift({...landings[0],key:'plaza',floor:grade,turn:-.75})
   }else{
    const j=landings.findIndex(x=>x.floor>grade)
    if(j>0){
     const a=landings[j-1],b=landings[j]
     const t=(grade-a.floor)/(b.floor-a.floor)
     const at=a.turn+2*half+(b.turn-a.turn-4*half)*t
     landings.splice(j,0,{...a,key:'plaza',floor:grade,turn:at})
    }
   }
   // Begin with the centres from the exterior survey. The simplified
   // wall bows out locally. Allow a bridge and a bearing at its closest
   // point, displacing a drum only as far as that actually requires.
   let x=Math.sign(p.x)*(single?107:end?79:109),z0=Math.sign(p.z)*(single?85:end?121:91)
   const near=l.zones.flatMap(zone=>{
    const w=l.walks[zone.decks[0]?.key]
    return w?w.stations.map(t=>sample(l.plan,zone.part,t,w.outer,false)):[]
   })
   for(let j=0;j<8;j++){
    const q=near.reduce((a,b)=>Math.hypot(x-a.x,z0-a.z)<Math.hypot(x-b.x,z0-b.z)?a:b)
    const d=Math.hypot(x-q.x,z0-q.z)
    if(d>=outer+2.7||d<.01)break
    x+=((outer+2.7)/d-1)*(x-q.x)
    z0+=((outer+2.7)/d-1)*(z0-q.z)
   }
   result.push({part:z.part,outer,inner,x,z:z0,angle:Math.atan2(p.z-z0,p.x-x),hand,landings,half,grade})
  }
 }
 return result
}
