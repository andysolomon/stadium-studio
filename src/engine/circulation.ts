import {type Project,labels} from '../model/project'
import {arc,atDistance,flat,level,shifted,type Plan,type Edge} from './plan'
import type {Deck,Zone} from './layout'

export type ModuleKind='Stairs'|'Escalators'|'Ramps'|'Lifts'|'Food'|'Shop'|'WC'
export type Bay={kind:ModuleKind;at:number;width:number}
export type Walkway={inner:Edge;outer:Edge;floor:number;previous:number;length:number;columns:number[];portals:[number,number][];bays:Bay[];omitted:number;accessible:boolean}
const width={Stairs:9,Escalators:10,Ramps:13,Lifts:4,Food:4.3,Shop:5.5,WC:3.6}
function gates(deck:Deck):[number,number][]{
 const row=deck.rows.find(r=>r.holes.some(h=>h.kind==='portal'))
 if(!row)return[]
 return row.holes.filter(h=>h.kind==='portal').map(h=>[atDistance(row.path,h.start),atDistance(row.path,h.end)])
}
/** Reserve openings, columns and circulation before placing concessions. */
function walkway(p:Project,plan:Plan,z:Zone,d:Deck,previous=0){
 const gatesAt=gates(d)
 const portal=d.rows.find(r=>r.holes.some(h=>h.kind==='portal'))
 const floor=portal?.front.y0??Math.max(0,d.front.y0-1.5)
 const minClear=p.concourse.height*.6
 const clear=d.rows.find(r=>r.front.y0-floor>minClear+d.config.thickness)
 const outer=level(shifted(z.back,p.facade.offset-.54),floor)
 const innerD=Math.max(clear?.front.d0??d.back.d0,outer.d0-Math.min(d.config.concourse,p.concourse.width))
 const inner=flat(Math.min(outer.d0-1.1,innerD),floor)
 inner.d1=outer.d1-(outer.d0-inner.d0)
 const path=arc(plan,z.part,outer),len=path.length
 const columns:number[]=[],occupied:[number,number][]=gatesAt.map(([a,b])=>[a*len-.6,b*len+.6])
 const allowed=(a:number,b:number)=>!occupied.some(([c,d])=>b>c&&a<d)
 const n=p.structure.columns?Math.max(1,Math.round(len/p.structure.bay)):-1
 for(let i=0;i<=n;i++){
 const s=(len-.75)*i/n+.375
 if(!allowed(s-.38,s+.38))continue
 columns.push(atDistance(path,s));occupied.push([s-.4,s+.4])
 }
 const bays:Bay[]=[],config=p.concourse
 const place=(kind:ModuleKind)=>{
 const w=width[kind]
 for(let shift=0;shift<len/2;shift+=.45)for(const x of [len*.5+shift,len*.5-shift]){
 const left=x-w*.5,right=x+w*.5
 if(left<.4||right>len-.4)continue
 // Vertical circulation is at the rear boundary. Its outer lane may span structural bays.
 const vertical=['Stairs','Escalators','Ramps','Lifts'].includes(kind)
 if(vertical?!gatesAt.every(([a,b])=>right<a*len-.6||left>b*len+.6):!allowed(left,right))continue
 occupied.push([left-.35,right+.35]);bays.push({kind,at:atDistance(path,x),width:w});return true
 }
 return false
 }
 const accessible=!!clear&&outer.d0-inner.d0>=4.2&&len>6.5
 let omitted=0
 if(!plan.parts.find(a=>a.key===d.part)!.corner&&accessible){
 if(floor>previous+.1&&!place(config.circulation)&&!place('Lifts'))omitted++
 }
 const info:Walkway={inner,outer,floor,previous,length:len,columns,portals:gatesAt,bays,omitted,accessible}
 return{info,place}
}
export function planWalks(p:Project,plan:Plan,zones:Zone[],issues:Set<string>){
 const walks:Record<string,Walkway>={}
 const lanes:ReturnType<typeof walkway>[][]=[[],[],[],[]]
 for(const zone of zones){
 let last=0
 for(const d of zone.decks){
 const lane=walkway(p,plan,zone,d,last)
 last=lane.info.floor;walks[d.key]=lane.info
 if(d.part===d.side&&lane.info.accessible)lanes[d.level].push(lane)
 if(lane.info.omitted)issues.add(labels[d.part]+' needs more room for vertical circulation.')
 }
 }
 // Allocate the next module to the least occupied frontage that can fit it.
 // A short end can share the amenity program with the opposite touchline.
 for(const [i,level] of lanes.entries()){
 if(!level.length)continue
 const {food,shops,restrooms}=p.concourse
 let omitted=0
 for(const [kind,quantity] of [['Shop',shops],['Food',food],['WC',restrooms]] as const){
 const open=[...level]
 const load=(lane:typeof open[number])=>lane.info.bays.reduce((n,b)=>n+b.width,0)/lane.info.length
 for(let j=0;j<quantity;j++){
 open.sort((a,b)=>load(a)-load(b))
 while(open.length&&!open[0].place(kind))open.shift()
 if(!open.length){omitted+=quantity-j;break}
 }
 }
 if(omitted)issues.add('Level '+(i+1)+': '+omitted+' concourse modules omitted for clearance.')
 }
 return walks
}
