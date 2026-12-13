/**
 * What built venues provide, for the things no code sets: suites, lifts, escalators, bars, shop floor.
 * Figures are seats for each one of a thing, so a bigger number means less of it. Source and method: docs/interiors.md.
 */
import {infoboxes,regions,venues,type Metric,type Region,type Venue} from './survey'
import type {Archetype} from './modules'

export type Spread={n:number;low:number;median:number;high:number}
const at=(sorted:number[],q:number)=>{const i=(sorted.length-1)*q,a=Math.floor(i);return sorted[a]+(sorted[Math.min(a+1,sorted.length-1)]-sorted[a])*(i-a)}
/** Quartiles of a list. */
export function spread(values:number[]):Spread|null{
 const s=[...values].sort((a,b)=>a-b)
 return s.length?{n:s.length,low:at(s,.25),median:at(s,.5),high:at(s,.75)}:null
}
/** Venues built in the tradition an archetype stands for. */
export const peers=(a:Archetype):readonly Venue[]=>venues.filter(v=>
 a==='Arena'?v.building==='arena':a==='Ballpark'?v.game==='Baseball':a==='American football'?v.game==='American football':
 a==='European football'?v.region==='Europe'&&v.building==='stadium':v.building==='stadium'&&v.region!=='Europe'&&v.game!=='American football'&&v.game!=='Baseball')
/** Seats for each one of a metric across a set of venues. */
export const seatsPer=(metric:Metric,set:readonly Venue[]=venues)=>spread(set.flatMap(v=>v[metric]?[v.capacity/v[metric]]:[]))
/** Fewest venues a peer group needs before its own figure is used in place of the whole survey's. */
export const enough=5
export type Benchmark=Spread&{scope:Archetype|'All venues'}
/** The peer group's figure where enough of its venues state one, otherwise the whole survey's. */
export function benchmark(metric:Metric,archetype:Archetype):Benchmark|null{
 const own=seatsPer(metric,peers(archetype))
 if(own&&own.n>=enough)return{...own,scope:archetype}
 const all=seatsPer(metric)
 return all&&{...all,scope:'All venues'}
}
/** Seats for each suite by region, adding the Wikipedia infobox counts to the hand-checked survey. `since` keeps venues opened in or after a year. */
export function seatsPerSuite(region?:Region,since=0){
 const deep=venues.filter(v=>v.suites&&(!region||v.region===region)&&(v.opened??0)>=since).map(v=>v.capacity/v.suites!)
 const wide=infoboxes.filter(r=>(!region||regions[r[2]]===region)&&r[3]>=since).map(r=>r[0]/r[1])
 return spread([...deep,...wide])
}
