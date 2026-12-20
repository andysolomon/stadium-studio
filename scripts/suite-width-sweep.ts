// bun scripts/suite-width-sweep.ts [preset] [widths...] > .source/suite-width.json
// Solves one preset at several suite widths without changing the preset. Reports the modelled band
// (rooms, frame hits, balcony chairs) and every derived floor (set-out, clearance, solids, routes).
import {Box3,Triangle,Vector3} from 'three'
import {makePreset} from '../src/model/presets'
import {solve} from '../src/engine/layout'
import {hospitalityStudy} from '../src/engine/hospitality-study'
import {arc,atDistance,distanceAt,level,sample,shifted,type Sample} from '../src/engine/plan'
import {bandReview,corridor,planFit,suiteSlots} from '../src/geometry/band-review'
import {frame} from '../src/geometry/structure'
import {bowl} from '../src/geometry/bowl'
import type {Part} from '../src/geometry/types'
import {auditFitout} from './fitout-audit'

function intersects(parts:Part[],o:Sample,box:Box3){
 const tri=new Triangle()
 for(const {geometry:g} of parts){
  const v=g.getAttribute('position'),idx=g.index!.array
  const local=(a:Vector3,i:number)=>{const x=v.getX(i)-o.x,z=v.getZ(i)-o.z;a.set(z*o.nx-x*o.nz,v.getY(i)-o.y,x*o.nx+z*o.nz)}
  for(let i=0;i<idx.length;i+=3){local(tri.a,idx[i]);local(tri.b,idx[i+1]);local(tri.c,idx[i+2]);if(box.intersectsTriangle(tri))return true}
 }
 return false
}
const f=(x:number)=>Math.round(x*100)/100
const id=Number(process.argv[2]??19),widths=process.argv.slice(3).map(Number)
// Reproduce the post-line width trial against the original, unmoved frame.
const postLines={transfers:false}
const results=[]
for(const width of widths.length?widths:[5,4.5,4.2,4,3.8,3.65,3.5]){
 const p=makePreset(id)
 p.suites.width=width
 const l=solve(p),a=p.suites,ctx={p,l,q:2 as const,image:()=>undefined}
 // The modelled band, as the suite audit checks it.
 const modelled={suites:l.suites,span:[] as number[],frameHits:0,warnings:[...l.warnings].filter(w=>/suite/i.test(w))}
 for(const z of l.zones.filter(z=>z.suites)){
  const d=z.decks[a.location],next=z.decks[a.location+1]
  const floor=shifted(d.back,Math.max(.1,d.config.rear-.76),.02),path=arc(l.plan,z.part,floor)
  const h=Math.max(2.3,Math.min(a.height,next.front.y0-next.config.thickness-floor.y0-.15)),supports=frame(ctx,z)
  const rooms=(l.interiors?.rooms[z.part]??[]).filter(r=>r.kind==='suite')
  modelled.span.push(f(rooms.reduce((s,r)=>s+r.width,0)))
  for(const r of rooms){
   const from=distanceAt(path,r.from),to=distanceAt(path,r.to),o=sample(l.plan,z.part,atDistance(path,(from+to)/2),floor)
   if(intersects(supports,o,new Box3(new Vector3(-r.width*.4,.05,.1),new Vector3(r.width*.4,h-.23,a.depth-.1))))modelled.frameHits++
  }
  for(const x of supports)x.geometry.dispose()
 }
 const fit=auditFitout(id,2,p).suite
 // The derived floors.
 const study=hospitalityStudy(p,l,planFit(p,l,postLines)),floors=[]
 for(const band of study.proposals){
  const r=bandReview(p,l,study,band,postLines)!,z=l.zones.find(z=>z.part===band.side)!
  const solids=[...frame(ctx,z),...bowl(ctx,z.decks[band.level+1])],glazing=level(r.face,r.floor)
  let inside=0,behind=0,agree=0
  for(const room of r.rooms){
   const o=sample(l.plan,band.side,(room.from+room.to)/2,glazing,false),w=room.width
   const i=intersects(solids,o,new Box3(new Vector3(-w*.4,.05,.1),new Vector3(w*.4,r.ceiling-r.floor-.05,a.depth-.1)))
   const b=intersects(solids,o,new Box3(new Vector3(-w*.5,.05,a.depth+.05),new Vector3(w*.5,2.25,a.depth+corridor-.05)))
   inside+=+i;behind+=+b;agree+=+(i===(room.column||room.downstand||room.well))
  }
  for(const x of solids)x.geometry.dispose()
  const L=arc(l.plan,band.side,r.face).length,gaps=r.rooms.slice(1).map((x,i)=>(x.from-r.rooms[i].to)*L).filter(g=>g>.05)
  floors.push({side:band.side,floor:band.floor,count:r.count,clear:r.clear,aligned:r.aligned,capacity:suiteSlots(p,l,band,undefined,postLines).slots.length,
   widths:[f(Math.min(...r.rooms.map(x=>x.width))),f(Math.max(...r.rooms.map(x=>x.width)))],empty:gaps.map(f),
   posts:{suite:r.columns.filter(c=>c.zone==='room').length,wall:r.columns.filter(c=>c.zone==='wall').length,corridor:r.columns.filter(c=>c.zone==='corridor').length},
   passage:f(Math.min(99,...r.columns.map(c=>c.passage??99))),solids:{inside,behind,agree},pinches:r.pinches,
   escape:{stairs:r.escape.stairs,oneWay:r.escape.oneWay,longest:f(r.escape.longest)},lift:{reached:r.stepFree.reached,longest:r.stepFree.longest&&f(r.stepFree.longest)}})
 }
 const proposed=floors.reduce((n,x)=>n+x.count,0)
 results.push({width,modelled,chairs:{requested:fit.requested,placed:fit.chairs,offSlab:fit.offSlab,raised:fit.raised},
  requested:l.interiors!.brief.counts.suite,proposed,remaining:study.remaining,rejected:study.rejected.length,floors})
 console.error([p.name.slice(0,10),'w',width,'modelled',l.suites,'span',modelled.span.join('/'),'hits',modelled.frameHits,'chairs',fit.chairs+'/'+fit.requested,
  'derived',floors.map(x=>x.side[0]+' '+x.count+'('+x.clear+(x.aligned?' post':' centred')+') w'+x.widths.join('-')+(x.empty.length?' empty '+x.empty.join(','):'')+' solid '+x.solids.inside+'/'+x.solids.agree+' esc '+x.escape.longest+' lift '+x.lift.longest).join(' | '),
  'total',l.suites+proposed,'remaining',study.remaining].join(' '))
}
console.log(JSON.stringify(results,null,1))
