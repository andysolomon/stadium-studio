import {shareSuites,suiteCapacity,suiteFront,type SuiteFit,type SuiteFloor} from './suite-section'
import {planWalks,type InteriorPlan,type Walkway} from './circulation'
import {besideTower,spirals} from './spirals'
import {walkFace} from './walk-section'
import {gateLink} from './access'
import {planEvent,type EventPlan} from './event'
import {type Project,type Segment,type Side,type Target,type Tier,type Corner,type TunnelPlace,clamp,segments,sides,isCorner,isFieldSport,isHung,isSide,labels,tierKey} from '../model/project'
import {characterOf} from '../interiors/character'
import {around} from '../survey/rings'
import {headroom,rayPoint} from './form'
import {arc,atDistance,bowlFloor,distanceAt,edgeLerp,flat,lerp,makePlan,rowLimit,sample,shifted,type Arc,type Plan,type Edge,type Sample} from './plan'
export type Span={start:number;end:number;section:number;count:number;first:number;seatOffset:number}
export type Gap={start:number;end:number;section:number;kind:'portal'|'accessible'|'closed'|'cut'|'players'}
export type Row={index:number;front:Edge;back:Edge;mid:Edge;path:Arc;spans:Span[];holes:Gap[];count:number;first:number;clearance:number;landing:number}
export type Deck={key:Target;part:Segment;side:Side;level:number;config:Tier;rows:Row[];front:Edge;back:Edge;count:number;bySection:number[];reserved:number;aisleWidth:number;minC:number;maxRake:number;cut:boolean
 /** The floor its tunnels come out on, where that is the landing of the tier in front rather than one of its own rows. */
 sill?:number
 /** Where the teams come out: how far along the front row, and the last row cut away over them. */
 players?:{at:number;section:number;stop:number;width?:number
 /** The away team's own way out, where the two have one each. */
 away?:{at:number;section:number}}}
export type Zone={part:Segment;side:Side;decks:Deck[];front:Edge;back:Edge;height:number;capacity:number;enabled:boolean;suites:number;length:number;extra?:string;suiteFit?:SuiteFit;
 /** The floors of suites over the first. */
 storeys?:SuiteFloor[]}
export type Layout={plan:Plan;zones:Zone[];decks:Deck[];walks:Record<string,Walkway>;interiors?:InteriorPlan;event:EventPlan;warnings:string[];total:number;bySide:Record<Side,number>;height:number;radius:number;maxDepth:number;sections:number;tiers:number;footprint:number;roofCoverage:number;roofY:number;maxSeatY:number;reserved:number;suites:number;clash?:Clash}
/** Where a drawn roof comes too close to the seats, and how high it would have to be there. */
export type Clash={x:number;z:number;gap:number;need:number}
export type Seat={id:string;index:number;part:Segment;level:number;section:number;row:number;number:number;pos:Sample;yaw:number;u:number;v:number}
export type SeatAddress={part:Segment;level:number;row:number;index:number}

type Profile={config:Tier;sill?:number;rows:{d:number;end:number;y:number;gap:number;c:number}[]}
function profiles(p:Project,plan:Plan,side:Side,issues:Set<string>):Profile[]{
 const s=p.stands[side];let d=s.offset,y=0,prev:Tier|undefined,sill:number|undefined
 const floor=bowlFloor(p)
 const ahead=plan.venue?.drawn?around(plan.venue.front,sides.indexOf(side)*Math.PI/2):0
 const distance=(side==='north'||side==='south')?Math.max(1,plan.b+ahead-(floor.width/2-floor.runoff)):Math.max(1,plan.a+ahead-(floor.length/2-floor.runoff))
 return s.tiers.map((config,level)=>{
 const t=config
 if(prev){
 const overlap=Math.min(t.overhang,Math.max(0,prev.rows*prev.depth-1))
 d+=t.front-overlap
 sill=t.storey===0?y:undefined
 const useClub=s.suites&&p.suites.enabled&&level-1===p.suites.location
 y+=(t.storey??Math.max(p.concourse.height,useClub?p.suites.height+.3:0))+t.thickness+t.elevation
 }else{d+=t.front;y=t.elevation}
 const rows:Profile['rows']=[]
 for(let j=0;j<t.rows;j++){
 const gap=t.landing===j&&j>0?t.crossAisle:0
 d+=gap
 const D=distance+d+t.depth*.5
 const next=(y+t.eye+t.cValue/1000)*D/Math.max(.05,D-t.depth-gap)-t.eye-y
 let rise=t.rise
 if(j&&t.rake==='Sightline'){
 const max=Math.min(1,t.depth*Math.tan(t.maxRake*Math.PI/180))
 rise=clamp(next,.15,max)
 if(next>max+.0001&&s.enabled)issues.add(s.name+' reaches the rake limit before its sightline target.')
 }
 const c=j?((y+rise+t.eye)*(D-t.depth-gap)/D-y-t.eye)*1000:Infinity
 if(j)y+=rise
 rows.push({d,end:d+t.depth,y,gap,c})
 d+=t.depth
 }
 prev=t;return{config:t,rows,sill}
 })
}
/** Keep shared row breaks exact. Dividing first can put a boundary just inside the preceding tread. */
function profileAt(prof:Profile,boundary:number,count:number){
 const rows=prof.rows
 if(boundary===count){
 const last=rows[rows.length-1]
 return {d:last.end,y:last.y}
 }
 if(count===rows.length)return rows[boundary]
 const numerator=boundary*rows.length,r=rows[Math.floor(numerator/count)]
 return {d:lerp(r.d,r.end,(numerator%count)/count),y:r.y}
}
/** The least height of a tunnel, in metres, where it comes out between the rows. The passages are drawn no lower than this anywhere. */
export const tunnelHeight=1.9
/** Leave the first tread open to either side so the walk can turn into
 * the seat row. A cross aisle there already provides that landing. */
export const portalReturn=(first:Row,last:Row)=>first===last||first.landing?first.front:first.back
/**
 * The first intact tread bridges the opening. Keep the underside flat
 * under that tread, with room for the fascia at its front edge. The row
 * below only exists at the sides, so its sloping soffit stops there.
 */
export function portalSoffit(d:Deck,last:Row){
 const above=d.rows[last.index+1],y=last.back.y0
 return Math.max(y-d.config.thickness,Math.min(y-.12,(above?.front.y0??y)-d.config.thickness))
}
/** The way the teams come out, in metres: how wide it is, and how high it is under the first row that crosses it. */
export const playersWay={width:3.4,height:2.35}
/** In metres: how far from the end of a stand a corner way out is looked for, the shortest stand that takes one behind a goal, and how far apart two are: as wanted, at least and at most. */
const wayOut={corner:6,end:12,apart:18,least:9,most:34}
/** The stand the teams come out of: the one their dressing room is on. */
function teamStand(p:Project):Side|undefined{
 const room=p.concourse.players===false?undefined:characterOf(p).places?.find(x=>x.kind==='dressing')
 return room&&sides.find(s=>s===room.stand)
}
/**
 * Where the teams come out of a tier, as near the place asked for as they can: in a block with no tunnel of its own, or to
 * one side of that tunnel where every block has one. A tier too shallow to walk under has no such place, and one with no
 * room for a second way out keeps to one.
 */
function teamsOut(rows:Profile['rows'],config:Tier,length:number,aisle:number,portal:(k:number)=>boolean,lowest:number,place:TunnelPlace='Centre'):Deck['players']{
 const stop=rows.findIndex(r=>r.y-config.thickness-.03>=playersWay.height),n=config.sections,cell=length/n,half=playersWay.width/2
 if(stop<0||stop>rows.length-5||place==='End'&&length<wayOut.end)return
 const room=cell/4-half,beside=room-aisle/2>=.3&&cell/4-half-config.portalWidth/2>=1.2&&stop<lowest
 const places=Array.from({length:n},(_,k)=>k).filter(k=>!config.disabledSections.includes(k)).flatMap(k=>portal(k)?beside?[-.25,.25].map(o=>({section:k,at:(k+.5+o)/n,cost:1})):[]:cell-aisle>=playersWay.width+.6?[{section:k,at:(k+.5)/n,cost:0}]:[])
 const nearest=(to:number,of:typeof places)=>[...of].sort((a,b)=>a.cost-b.cost||Math.abs(a.at-to)-Math.abs(b.at-to)||b.at-a.at)[0]
 const best=nearest(place==='Corner'?Math.min(.5,wayOut.corner/length):place==='Two tunnels'?.5-Math.min(.25,wayOut.apart/2/length):.5,places)
 if(!best)return
 const gap=(a:typeof best)=>Math.abs(a.at-best.at)*length,away=place==='Two tunnels'?nearest(1-best.at,places.filter(a=>a.section!==best.section&&gap(a)>=wayOut.least&&gap(a)<=wayOut.most)):undefined
 return{at:best.at,section:best.section,stop,...away&&{away:{at:away.at,section:away.section}}}
}
function makeDeck(plan:Plan,zone:Plan['parts'][number],a:Profile,b:Profile|undefined,level:number,p:Project,issues:Set<string>):Deck{
 const part=zone.key,spec=a.config,corner=isCorner(part)
 const between=!!spec.between,cells=p.corners[part as Corner]?.split?.[level]??p.corners[part as Corner]?.sections
 const rows:Row[]=[],config=corner?{...spec,sections:cells,portals:between&&b!.config.between?Math.max(0,cells-1):0,disabledSections:[],accessible:0,rows:Math.min(spec.rows,b!.config.rows)}:spec
 let count=0,minC=Infinity,maxRake=0,reserved=0
 const bySection=Array<number>(config.sections).fill(0)
 let aisleWidth=config.aisle,cut=false
 const steps=96,limits=plan.survey?Array.from({length:steps+1},(_,i)=>rowLimit(plan,part,i/steps)):[]
 /** Stretches of the row past the measured top of the stand, in metres along it. */
 const beyond=(depth:(t:number)=>number,path:Arc)=>{
 const out:[number,number][]=[]
 let from=-1
 for(let i=0;i<=steps&&limits.length;i++){
 const over=depth(i/steps)>limits[i]+.05
 if(over&&from<0)from=i
 if(from>=0&&(!over||i===steps)){out.push([distanceAt(path,from/steps),distanceAt(path,(over?i:i-1)/steps)]);from=-1}
 }
 return out.filter(([a,b])=>b>a)
 }
 // Between sections, the tunnel numbered `k` is in the aisle after section `k`.
 const places=between?config.sections-1:config.sections
 const sectionHasPortal=(k:number)=>k>=0&&k<places&&Math.floor((k+1)*config.portals/places)>Math.floor(k*config.portals/places)
 // A tunnel's opening runs far enough down the rows to stand up in, however shallow the rake came out.
 const stop=Math.min(config.rows-1,Math.max(0,config.portalRow-1)),steep=Math.max(0,stop-Math.max(1,Math.ceil(config.portalHeight/Math.max(config.rise,.25)))+1)
 const clear=a.rows.findLastIndex((r,j)=>j<=stop&&a.rows[stop].y-r.y-config.thickness-.03>=tunnelHeight),standing=clear<0?steep:clear
 const lowest=a.sill===undefined?Math.min(steep,standing):0
 const line=(j:number)=>{
 const r=a.rows[j]
 let front=flat(r.d,r.y),back=flat(r.end,r.y)
 if(b){
 const n=config.rows,l=profileAt(a,j,n),ll=profileAt(a,j+1,n),q=profileAt(b,j,n),qq=profileAt(b,j+1,n)
 front={d0:l.d,d1:q.d,y0:l.y,y1:q.y};back={...front,d0:ll.d,d1:qq.d}
 }
 const mid=edgeLerp(front,back,.5),path=arc(plan,part,mid)
 return{front,back,mid,path,gone:beyond(t=>lerp(back.d0,back.d1,t),path)}
 }
 // A tier cut down by the rim takes a tunnel only where it still reaches the row the tunnel comes in under.
 const under=line(stop),short=(k:number)=>under.gone.some(([from,to])=>between?from<(k+1)*under.path.length/config.sections+config.portalWidth&&to>(k+1)*under.path.length/config.sections-config.portalWidth:from<(k+1)*under.path.length/config.sections&&to>k*under.path.length/config.sections)
 // The row of the wheelchair spaces.
 const level0=Math.min(config.rows-1,(config.spaces??1)-1)
 let players:Deck['players']
 for(let j=0;j<config.rows;j++){
 const r=a.rows[j],{front,back,mid,path,gone}=line(j),cell=path.length/config.sections
 const aisle=Math.min(config.aisle,cell*.64)
 const spans:Span[]=[],holes:Gap[]=[];let seats=0
 let len=path.length
 if(gone.length)cut=true
 if(j===0&&aisle<config.aisle-.001)issues.add(labels[part]+' has narrow sections. Reduce section count or widen the stand.')
 if(j===0)aisleWidth=aisle
 if(j===0&&!corner&&level===0&&teamStand(p)===part&&!gone.length)players=teamsOut(a.rows,config,path.length,aisle,k=>!between&&config.rows>=6&&sectionHasPortal(k),lowest,p.concourse.tunnel)
 const mouth=corner&&level===0&&p.concourse.undercroft?p.corners[part as Corner].mouth:undefined
 if(j===0&&mouth){
 const stop=a.rows.findIndex(r=>r.y-config.thickness-.03>=playersWay.height)
 // A narrow first section gives its whole front to the opening.
 const width=Math.min(mouth,cell-aisle)
 if(stop>0&&width>=3)players={at:.5/config.sections,section:0,stop,width}
 }
 const start=lowest
 const opens=(k:number)=>between&&j>=start&&j<=stop&&sectionHasPortal(k)&&cell-aisle>=config.portalWidth+.4&&config.rows>=6&&!short(k)
 for(let k=0;k<config.sections;k++){
 const half=config.portalWidth/2
 const lo=k*cell+(opens(k-1)?half:aisle/2),hi=Math.min(len,(k+1)*cell-(opens(k)?half:aisle/2))
 const span=(l:number,h:number):void=>{
 const gap=gone.find(([a,b])=>a<h&&b>l)
 if(gap){span(l,Math.min(h,gap[0]));if(gap[1]<h)span(gap[1],h);return}
 const n=Math.max(0,Math.floor((h-l+.00001)/config.spacing))
 if(h<=l)return
 spans.push({start:l,end:h,section:k,count:n,first:seats,seatOffset:l+(h-l-n*config.spacing)/2+config.spacing/2})
 seats+=n;bySection[k]+=n
 }
 if(config.disabledSections.includes(k)){
 holes.push({start:lo,end:hi,section:k,kind:'closed'})
 }else if(players&&(players.section===k||players.away?.section===k)&&j<=players.stop){
 const m=(players.section===k?players.at:players.away!.at)*path.length,w=(players.width??playersWay.width)/2
 // The spaces kept in the front row stand on both sides of the opening, as many as there were.
 let spaces=j?0:config.accessible
 for(const [from,to] of [[lo,m-w],[m+w,hi]]){
 const n=Math.min(spaces,Math.max(0,Math.floor((to-from)/1.1))),last=from+n*1.1
 if(n){holes.push({start:from,end:last,section:k,kind:'accessible'});reserved+=n;spaces-=n}
 span(last,to)
 if(to===m-w)holes.push({start:m-w,end:m+w,section:k,kind:'players'})
 }
 }else if(!between&&j>=start&&j<=stop&&sectionHasPortal(k)&&cell-aisle>=config.portalWidth+.4&&config.rows>=6&&!short(k)){
 const m=(k+.5)*cell,w=config.portalWidth/2
 span(lo,m-w);holes.push({start:m-w,end:m+w,section:k,kind:'portal'});span(m+w,hi)
 }else if(j===level0&&config.accessible>0){
 const n=Math.min(config.accessible,Math.floor((hi-lo)/1.1)),last=lo+n*1.1
 if(n){holes.push({start:lo,end:last,section:k,kind:'accessible'});reserved+=n}
 span(last,hi)
 }else span(lo,hi)
 if(opens(k))holes.push({start:hi,end:(k+1)*cell+half,section:k,kind:'portal'})
 }
 for(const [from,to] of gone)holes.push({start:from,end:to,section:Math.min(config.sections-1,Math.floor(from/cell)),kind:'cut'})
 if(j===stop&&config.portals>0&&!gone.length&&holes.filter(h=>h.kind==='portal').length<config.portals)issues.add(labels[part]+' could not fit every portal in the available sections.')
 rows.push({index:j,front,back,mid,path,spans,holes,count:seats,first:count,clearance:r.c,landing:r.gap})
 count+=seats
 minC=Math.min(minC,r.c)
 if(j)maxRake=Math.max(maxRake,Math.atan2(front.y0-rows[j-1].front.y0,Math.max(.01,front.d0-rows[j-1].front.d0))*180/Math.PI)
 }
 if(config.rake==='Manual'&&minC<0&&!corner)issues.add(labels[part]+' has a negative conceptual sightline. Check its section.')
 if(maxRake>config.maxRake+.01&&!corner)issues.add(labels[part]+' exceeds the configured rake limit.')
 if(config.portals>config.sections)issues.add(labels[part]+' is limited to one portal per section.')
 if(count===0&&!(corner&&plan.venue?.drawn)&&!(cut&&plan.venue?.corner!==undefined))issues.add(labels[part]+' has an empty tier.')
 return {part,level,side:zone.left,key:tierKey(part,level),config,rows,front:rows[0].front,back:rows[rows.length-1].back,count,bySection,aisleWidth,minC,maxRake,reserved,cut,...a.sill===undefined?{}:{sill:a.sill},players}
}
/** Roofs that follow the building's own outline rather than the canopy settings. */
export const builtRoof=(kind:Project['roof']['kind'])=>kind==='Surveyed'||kind==='Freeform'
export function hasRoof(p:Project,side:Side){return p.roof.kind!=='None'&&p.stands[side].roof}
export function roofDepth(p:Project,zone:Zone){
 if(!hasRoof(p,zone.side))return 0
 const depth=p.stands[zone.side].roofDepth??p.roof.depth
 return Math.min(Math.max(0,Math.min(zone.back.d0,zone.back.d1)+p.facade.offset+1),depth)
}
/** Sliding leaves in each half of a retractable roof. Fully open, they stack over the outermost one. */
export const roofLeaves=4
export const roofGap=(p:Project,halfSpan:number)=>p.roof.kind==='Retractable'?p.roof.opening*halfSpan*(roofLeaves-1)/roofLeaves:0
/** Share of a row under the fixed canopy or a closed part of the roof. */
function coveredSeats(p:Project,plan:Plan,zone:Zone,row:Row,spacing:number,gap:number){
 if(!hasRoof(p,zone.side))return 0
 if(!builtRoof(p.roof.kind)&&zone.back.d0+p.facade.offset-row.mid.d0<roofDepth(p,zone))return row.count
 if(p.roof.kind==='Freeform'){
 const roof=plan.venue?.drawn?.roof
 return roof?row.spans.reduce((n,s)=>{const at=sample(plan,zone.part,atDistance(row.path,s.seatOffset+(s.count-1)*spacing/2),row.mid);return n+(roof.covers(at.x,at.z)?s.count:0)},0):0
 }
 const roof=p.roof.kind==='Surveyed'?plan.venue:undefined
 const share=roof?.slides?p.roof.opening:1,opening=share>0?roof?.opening?.map(v=>v*share):undefined
 if(!enclosed(p))return 0
 if(!gap&&!opening)return row.count
 let n=0
 for(const s of row.spans){
 const at=sample(plan,zone.part,atDistance(row.path,s.seatOffset+(s.count-1)*spacing/2),row.mid)
 if(opening){if((at.z/opening[0])**4+(at.x/opening[1])**4>1)n+=s.count;continue}
 if(Math.abs(at.x)>=gap)n+=s.count
 }
 return n
}
export const enclosed=(p:Project)=>p.roof.kind==='Freeform'?p.layout.form?.roof.opening.cover!=='Open':['Dome','Enclosed','Retractable','Surveyed'].includes(p.roof.kind)
/** The place where a drawn roof comes closest to the seats, if it is too close. */
function roofClash(plan:Plan,decks:Deck[]):Clash|undefined{
 const roof=plan.venue?.drawn?.roof
 if(!roof)return
 let worst:Clash|undefined
 const check=(at:Sample)=>{
 if(!roof.covers(at.x,at.z))return
 const gap=roof.height(at.x,at.z)-roof.thickness-at.y
 if(gap<headroom&&(!worst||gap<worst.gap))worst={x:at.x,z:at.z,gap,need:at.y+headroom+roof.thickness}
 }
 for(const d of decks)for(let i=0;i<=12;i++){
 const t=i/12,limit=rowLimit(plan,d.part,t)
 if(limit<d.front.d0)continue
 check(topEdge(plan,d,t))
 for(let j=0;j<d.rows.length;j+=8){const at=lerp(d.rows[j].back.d0,d.rows[j].back.d1,t);if(at<=limit)check(sample(plan,d.part,t,d.rows[j].front))}
 }
 return worst
}
export function solve(p:Project,details=true):Layout{
 const plan=makePlan(p),warnings=new Set<string>(),bySide={north:0,east:0,south:0,west:0}
 const profilesBySide=Object.fromEntries(sides.map(s=>[s,profiles(p,plan,s,warnings)])) as Record<Side,Profile[]>
 const measured=plan.venue
 if(measured){
 const rows=sides.map(s=>profilesBySide[s].at(-1)!.rows.at(-1)!.end)
 plan.survey={rows,wall:sides.map((s,i)=>rows[i]+p.stands[s].tiers.at(-1)!.rear+p.facade.offset)}
 }
 let decks:Deck[]=[],zones:Zone[]=[],maxSeatY=0,maxDepth=0,tiers=0,total=0,sections=0,reserved=0,suites=0,covered=0
 const enabledCount=sides.filter(s=>p.stands[s].enabled&&p.stands[s].suites).length
 let suiteIndex=0
 const stacked=!!(p.suites.corners||p.suites.above||p.suites.open)
 for(const part of plan.parts){
 const a=profilesBySide[part.left],b=profilesBySide[part.right]
 const complex=part.corner&&['Suite tower','Scoreboard','Support','Entrance'].includes(part.type)
 let levels=!part.enabled||complex?0:part.corner?Math.min(a.length,b.length,part.type==='Reduced'?1:4):a.length
 const dz:Deck[]=[]
 for(let i=0;i<levels;i++){
 const deck=makeDeck(plan,part,a[i],part.corner?b[i]:undefined,i,p,warnings)
 decks.push(deck);dz.push(deck);sections+=deck.bySection.filter(n=>n>0).length
 reserved+=deck.reserved
 }
 const front=dz[0]?.front??flat(0,0)
 const last=dz.at(-1)
 const end=last?.back??flat(0,0)
 const back=last?shifted(end,last.config.rear):end
 const height=Math.max(back.y0,back.y1)
 const length=arc(plan,part.key,back).length
 const zone:Zone={part:part.key,side:part.left,enabled:part.enabled,front,back,decks:dz,capacity:dz.reduce((n,d)=>n+d.count,0),height,length,suites:0,extra:complex?part.type:undefined}
 if(!stacked&&!part.corner&&part.enabled&&p.stands[part.left].suites&&p.suites.enabled&&enabledCount){
 const wanted=Math.floor(p.suites.count/enabledCount)+(suiteIndex++<p.suites.count%enabledCount?1:0)
 const host=dz[p.suites.location],frontage=dz[p.suites.location+1]?arc(plan,part.key,suiteFront(host)).length:0
 const fit=suiteCapacity(frontage,p.suites.width)
 zone.suites=Math.min(wanted,fit)
 if(wanted>fit&&levels>1)warnings.add(labels[part.key]+' has room for '+fit+' suites at this width.')
 suites+=zone.suites
 }
 zones.push(zone)
 if(!levels)continue
 maxSeatY=Math.max(maxSeatY,height)
 maxDepth=Math.max(maxDepth,back.d0,back.d1)
 total+=zone.capacity
 if(part.corner){const left=Math.floor(zone.capacity/2);bySide[part.left]+=left;bySide[part.right]+=zone.capacity-left}
 else bySide[part.left]+=zone.capacity
 tiers=Math.max(tiers,dz.length)
 }
 if(stacked&&p.suites.enabled)suites=shareSuites(p,plan,zones)
 // Behind the goal there may be too few rows to walk out under. The teams then come out at a side.
 if(p.concourse.tunnel==='End'&&p.concourse.players!==false&&!decks.some(d=>d.players))return solve({...p,concourse:{...p.concourse,tunnel:undefined}},details)
 if(!total)warnings.add('No usable seating in this layout.')
 if(p.layout.radius>plan.radius&&!plan.ellipse&&['Rounded rectangle','Custom','Octagonal'].includes(p.layout.shape))warnings.add('Corner radius limited to retain field clearance.')
 if(measured?.drawn&&isFieldSport(p.sport.kind)&&Array.from(measured.front).some((d,i)=>{
 const q=rayPoint(measured.a,measured.b,i*Math.PI/180,d);return Math.abs(q.x)<p.sport.width/2&&Math.abs(q.z)<p.sport.length/2
 }))warnings.add('The front row crosses the playing surface.')
 if(p.roof.kind==='Surveyed'&&(p.layout.shape!=='Surveyed'||!p.layout.survey))warnings.add('The measured roof needs its surveyed shape.')
 if(p.roof.kind==='Freeform'&&!measured?.drawn)warnings.add('The drawn roof needs its freeform shape.')
 const inner=zones.filter(z=>z.part==='north'||z.part==='south').map(z=>plan.b+z.back.d0+p.facade.offset-roofDepth(p,z))
 const gap=roofGap(p,Math.max(0,...inner))
 for(const zone of zones)for(const d of zone.decks)for(const row of d.rows)covered+=coveredSeats(p,plan,zone,row,d.config.spacing,gap)
 const roofActive=zones.some(z=>z.decks.length&&hasRoof(p,z.side))
 const fitted=measured?.eave!==undefined&&builtRoof(p.roof.kind)
 const roofY=fitted?measured.eave!:maxSeatY+(roofActive?Math.max(p.roof.clearance,p.roof.trussDepth+2.5):1.3)
 if(roofActive&&!fitted&&p.roof.clearance<p.roof.trussDepth+2.5)warnings.add('Raised the canopy to leave room for the trusses.')
 if(isHung(p.equipment.board)&&!enclosed(p))warnings.add('Suspended display needs an overhead roof. The display was omitted.')
 const height=measured&&(fitted||!roofActive)?Math.max(measured.top,measured.drawn?maxSeatY:0):roofActive?roofY+p.roof.thickness+(p.roof.kind==='Dome'?p.roof.dome:p.roof.kind==='Cable'?10:Math.abs(Math.tan(p.roof.pitch*Math.PI/180))*p.roof.depth):maxSeatY+1.3
 const outer=maxDepth+p.facade.offset
 const footprint=plan.ellipse?Math.PI*(plan.a+outer)*(plan.b+outer):4*(plan.a+outer)*(plan.b+outer)-(4-Math.PI)*(plan.radius+outer)**2
 const radius=measured?.drawn?measured.drawn.reach:measured?Math.max(plan.a+Math.max(measured.outer[90],measured.outer[270]),plan.b+Math.max(measured.outer[0],measured.outer[180]))+measured.apron:Math.max(plan.a,plan.b)+outer+5
 const {walks,interiors}=details?planWalks(p,plan,zones,warnings,total):{walks:{},interiors:undefined}
 if(details&&measured?.drawn)suites=zones.reduce((n,z)=>n+z.suites,0)
 if(plan.survey){
  // The towers are located by the bridges onto the floors, so the ways in beside them can only be closed afterwards.
  const towers=spirals({plan,zones,walks} as Layout)
  if(towers.length)for(const z of zones)for(const d of z.decks){
   const w=(walks as Record<string,Walkway>)[d.key]
   if(!w?.gates.length)continue
   const closed=w.gates.filter(g=>besideTower(towers,walkFace(plan,z.part,w,'outer',g,w.bands.outer)))
   if(!closed.length)continue
   const flights=closed.map(g=>gateLink(w,g))
   w.gates=w.gates.filter(g=>!closed.includes(g))
   if(w.links)w.links=w.links.filter(r=>!flights.includes(r))
  }
 }
 const clash=roofClash(plan,decks)
 if(clash)warnings.add(clash.gap<0?'The roof cuts into the seats.':'The roof is too close to the seats.')
 const event=planEvent(p,plan,zones,roofY)
 if(event.fitted&&event.note)warnings.add(event.note)
 return{plan,zones,decks,walks,interiors,event,total,bySide,height,footprint,radius,tiers,maxDepth,maxSeatY,roofY,reserved,suites,sections,roofCoverage:covered/Math.max(1,total),clash,warnings:[...warnings]}
}
/** Top of the seating at a point along the deck, following the measured rim where rows run out. */
export function topEdge(plan:Plan,d:Deck,t:number):Sample{
 const depth=lerp(d.back.d0,d.back.d1,t),limit=Math.min(depth,rowLimit(plan,d.part,t))
 const i=d.rows.findLastIndex(r=>lerp(r.front.d0,r.front.d1,t)<=limit),r=d.rows[Math.max(0,i)]
 const start=lerp(r.front.d0,r.front.d1,t),next=d.rows[Math.max(0,i)+1]
 const rise=next?lerp(next.front.y0,next.front.y1,t)-lerp(r.front.y0,r.front.y1,t):0
 const y=lerp(r.front.y0,r.front.y1,t)+rise*clamp((limit-start)/d.config.depth,0,1)
 return {...sample(plan,d.part,t,flat(limit,y)),y}
}
/** The lengths of a row left between the openings cut through it. Only those `of` the sections named count, if any are. */
export function intervals(row:Row,of?:(h:Row['holes'][number])=>boolean){
 const ranges:[number,number][]=[]
 let start=0
 for(const h of [...row.holes].sort((a,b)=>a.start-b.start)){
 if(h.kind!=='portal'&&h.kind!=='cut'&&h.kind!=='players'||of&&!of(h))continue
 const from=atDistance(row.path,h.start),to=atDistance(row.path,h.end)
 if(from>start)ranges.push([start,from])
 start=to
 }
 if(start<1)ranges.push([start,1])
 return ranges
}
export function findDeck(l:Pick<Layout,'decks'>,key:string){return l.decks.find(d=>d.key===key)}
/** Seats in the selected tier, stand or corner. Any other part reports the whole venue. */
export function seatsIn(l:Layout,target:Target){
 const deck=findDeck(l,target)
 if(deck)return deck.count
 if(isSide(target))return l.bySide[target]
 return isCorner(target)?zoneFor(l,target).capacity:l.total
}
export function zoneFor(l:Layout,key:Segment){return l.zones[segments.indexOf(key)]}
export const seatId=(deck:string,section:number,row:number,index:number)=>`${deck}:${section}:${row}:${index}`
export function seatAt(plan:Plan,d:Deck,row:Row,span:Span,i:number,direction:Project['seating']['direction']):Seat{
 const s=span.seatOffset+i*d.config.spacing,u=atDistance(row.path,s)
 const pos=sample(plan,d.part,u,row.mid)
 const mix=direction==='Center'?1:direction==='Normal'?0:.32
 const r=Math.max(.1,Math.hypot(pos.x,pos.z))
 const yaw=Math.atan2(lerp(-pos.nx,-pos.x/r,mix),lerp(-pos.nz,-pos.z/r,mix))
 const index=span.first+i
 return{id:seatId(d.key,span.section,row.index,index),index:row.first+index,part:d.part,level:d.level,section:span.section,row:row.index,number:index,pos,yaw,u:s/row.path.length,v:(row.index+.5)/d.rows.length}
}
export function getSeat(p:Project,layout:Layout,k:SeatAddress){
 const d=findDeck(layout,tierKey(k.part,k.level))
 if(!d)return
 const r=d.rows[k.row]
 if(!r)return
 const span=r.spans.find(a=>a.first<=k.index&&a.first+a.count>k.index)
 if(span)return seatAt(layout.plan,d,r,span,k.index-span.first,p.seating.direction)
}
export function seatByInstance(p:Project,l:Layout,d:Deck,id:number){
 const row=d.rows.find(r=>r.first<=id&&r.first+r.count>id)
 if(row)return getSeat(p,l,{part:d.part,level:d.level,row:row.index,index:id-row.first})
}
export function middleSeat(d:Deck,row=Math.floor(d.rows.length*.4)):SeatAddress|undefined{
 const r=d.rows[row]?.count?d.rows[row]:d.rows.find(r=>r.count)
 if(!r)return
 return{part:d.part,level:d.level,row:r.index,index:Math.floor(r.count/2)}
}
export function navigateSeat(p:Project,layout:Layout,current:SeatAddress,axis:'index'|'row'|'section',step:number):SeatAddress{
 const d=findDeck(layout,tierKey(current.part,current.level)),seat=getSeat(p,layout,current)
 if(!d||!seat)return current
 const r=d.rows[current.row]
 if(axis==='index')return{...current,index:clamp(current.index+step,0,r.count-1)}
 if(axis==='section'){
 const k=seat.section+step
 const cols=r.spans.filter(s=>s.section===k&&s.count)
 if(cols.length)return{...current,index:cols[0].first+Math.floor(cols[0].count/2)}
 return current
 }
 const next=d.rows[r.index+step]
 if(!next?.count)return current
 let x=0,delta=Infinity
 for(const span of next.spans){
 if(!span.count)continue
 const i=clamp(Math.round((seat.u*next.path.length-span.seatOffset)/d.config.spacing),0,span.count-1)
 const diff=Math.abs(seat.u*next.path.length-(span.seatOffset+d.config.spacing*i))
 if(diff<delta){delta=diff;x=span.first+i}
 }
 return{...current,row:next.index,index:x}
}
export function boundsKey(p:Project){
 return JSON.stringify([p.sport.kind,p.sport.length,p.sport.width,p.sport.runoff,p.sport.event,p.layout.shape,p.layout.radius,p.layout.floor,p.layout.survey,p.layout.form,p.stands,p.corners,p.suites,p.concourse,p.interiors,p.roof,p.facade.offset,p.equipment.board,p.structure.bay,p.structure.columns])
}

