/** Optional section study only. No floors or rooms are appended to the live layout. */
import {isSide,type Project,type Side} from '../model/project'
import {stair,type EgressCode} from '../interiors/standards'
import {flight,minimumStorey,stairPlan,type Bay,type Walkway} from './circulation'
import type {Deck,Layout,Zone} from './layout'
import {arc,gradeOf,shifted,wallTop,type Edge} from './plan'
import {suiteCapacity,suiteFront,suiteMargin,suiteSection,suiteSlab} from './suite-section'
import {clearWidth,walkSlab,walkStations} from './walk-section'

type Host={side:Side;level:number}
type Band=Host & {front:number;back:number;floor:number;height:number;balcony:number;count:number}
export type Option=Band & {limit:number;frontage:number;landing:number}
type Rejection=Host & {reason:'Insufficient headroom'|'Concourse overlap'|'Clipped envelope'|'Insufficient frontage'|'No continuous stair'|'No rear landing'}
export type Link=Host & {at:number;shaft:number;stops:number[];legs:ReturnType<typeof stairPlan>[]}
const tolerance=1e-6

/** Whether the same shaft continues down through every storey below.
 * The lowest flight lands on the street, which in a sunken bowl stands at `grade`, and a concourse at street level needs none. */
export function chained(walks:Walkway[],bay:Bay,grade=0){
 return walks.every((w,i)=>i===0&&w.floor-grade<minimumStorey||w.bays.some(b=>
  b.kind===bay.kind&&b.band===bay.band&&Math.abs(b.at-bay.at)<tolerance&&
  Math.abs(b.width-bay.width)<tolerance&&Math.abs(b.depth-bay.depth)<tolerance&&
  Math.abs(w.floor-b.rise-(walks[i-1]?.floor??grade))<tolerance))
}

/** Every outer stair and lift that could stop at the floors, in bay order.
 * A shaft elsewhere in the building cannot serve them. */
export function served(l:Layout,z:Zone,host:Host,back:Edge,stations:number[],floors:number[],code:EgressCode){
 const walks=z.decks.slice(0,host.level+2).flatMap(d=>l.walks[d.key]??[])
 const upper=walks.at(-1)!,lower=walks.at(-2)!
 const stops=[lower.floor,...floors,upper.floor]
 const depth=clearWidth(l.plan,z.part,stations,back,upper.outer)
 const stairs:{bay:Bay;link:Link;landing:number}[]=[],lifts:Bay[]=[]
 let narrow=false
 for(const bay of upper.bays){
  if(bay.kind!=='stair'&&bay.kind!=='lift'||bay.band!=='outer'||Math.abs(upper.floor-bay.rise-lower.floor)>tolerance)continue
  // A floor is reachable only if every preceding storey has the same shaft.
  if(!chained(walks.slice(0,-1),bay,gradeOf(l.plan)))continue
  const landing=depth-upper.bands.outer
  if(bay.depth>upper.bands.outer+tolerance||landing<flight.landing-tolerance){if(bay.kind==='stair')narrow=true;continue}
  if(bay.kind==='lift'){lifts.push(bay);continue}
  const width=(bay.depth-flight.wall)/2
  if(width<1.2-tolerance||bay.width<2*flight.landing+.6-tolerance)continue
  const legs=stops.slice(1).map((y,i)=>stairPlan(y-stops[i],code,bay.width))
  if(legs.some((leg,i)=>!stair(stops[i+1]-stops[i],code,width).ok||
   (leg.steps-1)*leg.going>leg.run+tolerance))continue
  stairs.push({bay,link:{...host,at:bay.at,shaft:upper.outer.d0-upper.bands.outer,stops,legs},landing})
 }
 return {stairs,lifts,narrow}
}

function connection(l:Layout,z:Zone,host:Host,back:Edge,stations:number[],floors:number[],code:EgressCode){
 const {stairs:[first],narrow}=served(l,z,host,back,stations,floors,code)
 if(first)return {link:first.link,landing:first.landing}
 return {reason:narrow?'No rear landing' as const:'No continuous stair' as const}
}

/** The glazing line of a possible floor in a tier gap, and its back wall.
 * An additional balcony cannot extend over an occupied rear row. */
export function studyEdges(p:Project,d:Deck){
 const a=p.suites,balcony=a.balcony>.05?a.balcony:0,datum=suiteFront(d)
 const face=shifted(datum,Math.max(0,d.back.d0+balcony-datum.d0))
 return {face,end:shifted(face,a.depth),balcony}
}

/** Only a free storey between two solved tiers is eligible. Keep the lowest
 * underside across the entire next tier as a conservative horizontal limit. */
function studyGap(p:Project,l:Layout,z:Zone,host:Host,existing:Band|undefined,code:EgressCode){
 const {side,level}=host,a=p.suites,d=z.decks[level],above=z.decks[level+1]
 const lower:Walkway=l.walks[d.key],upper=l.walks[above.key]
 // Over a back of house there is no concourse for a stair to start from, and floors of suites one over another fill their storey.
 if(!lower||!upper||p.suites.above&&level===p.suites.location)return{options:[],links:[],rejection:{...host,reason:'No continuous stair' as const}}
 const {face,end,balcony}=studyEdges(p,d),path=arc(l.plan,side,face),stations=walkStations(l.plan,side,path)
 const capacity=suiteCapacity(path.length,a.width)
 const options:Option[]=[],links:Link[]=[]
 const reject=(reason:Rejection['reason'])=>({options,links,rejection:{...host,reason}})
 if(!capacity)return reject('Insufficient frontage')
 const soffit=Math.min(above.front.y0,above.front.y1)-above.config.thickness-suiteMargin
 let floor=existing?existing.floor+existing.height+suiteSlab:face.y0
 if(floor+a.height>soffit+tolerance)return reject('Insufficient headroom')
 if(d.cut||
    clearWidth(l.plan,side,stations,face,end)<a.depth-tolerance)return reject('Clipped envelope')
 const limit=Math.min(soffit,upper.floor-walkSlab,...stations.map(t=>wallTop(l.plan,side,t)))
 const floors=existing?[existing.floor]:[]
 while(floor+a.height<=soffit+tolerance){
  if(floor-suiteSlab<lower.floor+Math.max(lower.soffit.inner,lower.soffit.outer)-tolerance||
     floor+a.height>upper.floor-walkSlab+tolerance)return reject('Concourse overlap')
  if(floor+a.height>limit+tolerance)return reject('Clipped envelope')
  floors.push(floor)
  const access=connection(l,z,host,end,stations,floors,code)
  if(!access.link)return reject(access.reason)
  // Keep each prefix. A partially filled stack must go straight back to
  // the upper concourse without a stop at a floor that was never allocated.
  links.push(access.link)
  options.push({...host,front:face.d0,back:end.d0,floor,height:a.height,balcony,
   count:capacity,limit,frontage:path.length,landing:access.landing})
  floor+=a.height+suiteSlab
 }
 return reject('Insufficient headroom')
}

/** How many suites a possible floor holds once set out in plan. Without one, the section's frontage count stands. */
export type Fit=(option:Option)=>number

export function hospitalityStudy(p:Project,l:Layout,fit?:Fit){
 const requested=l.interiors?.programme.lines.find(x=>x.kind==='suite')?.count??0
 const existing=l.suites,current:Band[]=[],proposals:Option[]=[],rejected:Rejection[]=[],links:Link[]=[]
 let remaining=Math.max(0,requested-existing)
 const gaps:(ReturnType<typeof studyGap>&{tried?:number;top?:number})[]=[]
 for(const z of l.zones){
  if(!z.enabled||!isSide(z.part)||!p.suites.enabled||!p.stands[z.side].suites)continue
  const section=suiteSection(p,z)
  const band=section&&{side:z.part,level:section.level,front:section.floor.d0,back:section.back.d0,
   floor:section.floor.y0,height:section.height,balcony:section.balcony,count:z.suites}
  if(band)current.push(band)
  if(!remaining||!l.interiors)continue
  for(let level=0;level+1<z.decks.length;level++){
   gaps.push(studyGap(p,l,z,{side:z.part,level},band?.level===level?band:undefined,l.interiors.brief.codes.egress))
  }
 }
 // Try one floor per eligible gap before stacking more in any one gap.
 // Count rooms, never guest places. Keep the solved suites even above brief.
 for(let i=0;remaining&&gaps.some(g=>g.options[i]);i++){
  for(const gap of gaps){
   const option=gap.options[i]
   if(!option||!remaining)continue
   gap.tried=i+1
   // A plan set-out can hold fewer suites than the frontage, or none between its posts.
   const count=Math.min(remaining,fit?fit(option):option.count)
   if(!count)continue
   proposals.push({...option,count})
   gap.top=i+1
   remaining-=count
  }
 }
 for(const gap of gaps){
  // Stairs stop at every floor up to the highest one that holds suites.
  if(gap.top)links.push(gap.links[gap.top-1])
  if(remaining&&(gap.tried??0)===gap.options.length)rejected.push(gap.rejection)
 }
 return {requested,existing,current,proposals,links,rejected,remaining,unknownFloors:!!l.plan.venue}
}
export type HospitalityStudy=ReturnType<typeof hospitalityStudy>
