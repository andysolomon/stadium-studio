// bun scripts/walk-audit.ts [--far] [--knots] [preset indices] > .source/walks.json
import {makePreset,templates} from '../src/model/presets'
import {solve} from '../src/engine/layout'
import {sample,arc,atDistance,distanceAt} from '../src/engine/plan'
import {escalatorPlan,flight} from '../src/engine/circulation'
import {radial} from '../src/geometry/surface'
import {concourse,frame} from '../src/geometry/structure'
import {bowl} from '../src/geometry/bowl'
import type {Part} from '../src/geometry/types'

// Vertical rays against the generated triangles, without material culling.
// Filter by elevation before testing to exclude applied floor finishes.
function surface(parts:Part[],floor:number,top:boolean){
 const tris:number[][]=[]
 for(const {geometry:g} of parts){
 const v=g.getAttribute('position'),idx=g.index!.array
 for(let i=0;i<idx.length;i+=3){
 const a=idx[i],b=idx[i+1],c=idx[i+2],y=v.getY(a)-floor,h=v.getY(b)-floor,k=v.getY(c)-floor
 if(top?Math.max(y,h,k)<.02||Math.min(y,h,k)>2.3:Math.max(Math.abs(y),Math.abs(h),Math.abs(k))>.0005)continue
 const x=v.getX(a),z=v.getZ(a),dx=v.getX(b)-x,dz=v.getZ(b)-z,ex=v.getX(c)-x,ez=v.getZ(c)-z,det=dx*ez-dz*ex
 if(Math.abs(det)>1e-10)tris.push([x,z,dx,dz,ex,ez,det,y,h-y,k-y])
 }
 }
 return (p:{x:number;z:number})=>tris.some(t=>{
 const x=p.x-t[0],z=p.z-t[1],u=(x*t[5]-z*t[4])/t[6],v=(z*t[2]-x*t[3])/t[6]
 if(u< -1e-6||v< -1e-6||u+v>1.000001)return false
 const h=t[7]+t[8]*u+t[9]*v
 return !top||h>.02&&h<2.3
 })
}
const args=process.argv.slice(2),far=args.includes('--far'),knots=args.includes('--knots')
const ids=args.filter(x=>!x.startsWith('--')).map(Number)
function audit(id:number){
 const p=makePreset(id),l=solve(p),ctx={p,l,q:1 as const,image:()=>undefined}
 const rows=[]
 for(const zone of l.zones){
 if(!zone.decks.length)continue
 const structure=frame(ctx,zone)
 for(const d of zone.decks){
 const w=l.walks[d.key]
 if(!w.hosts)continue
 const parts=concourse(ctx,d,far),tier=bowl(ctx,d)
 const supported=surface(parts.filter(x=>x.name==='Public concourse'),w.floor,false)
 const covered=surface(tier.filter(x=>x.name==='Stepped deck'),w.floor,true)
 const framed=surface(structure,w.floor,true)
 const low=surface(parts.filter(x=>x.name==='Concourse ceiling'),w.floor,true)
 let misses=0,deckHits=0,frameHits=0,lowHits=0,min=Infinity,rays=0,voids=0,blocked=0,landings=0,unsupported=0
 const path=arc(l.plan,d.part,w.outer)
 const stations=knots?w.stations.slice(1,-1):Array.from({length:99},(_,i)=>(i+1)/100)
 if(!stations.length)stations.push(.5)
 for(const t of stations){
 const a=sample(l.plan,d.part,t,w.inner,false),b=sample(l.plan,d.part,t,w.outer,false)
 const width=Math.hypot(a.x-b.x,a.z-b.z)-w.bands.outer-w.apron
 min=Math.min(min,width)
 for(const f of [.05,.25,.5,.75,.95]){
 const point=radial(a,0,w.apron+f*width)
 if(!supported(point))misses++
 if(covered(point))deckHits++
 if(framed(point))frameHits++
 if(low(point))lowHits++
 rays++
 }
 }
 for(const bay of w.bays){
 if(!['stair','ramp','escalator'].includes(bay.kind))continue
 const land=bay.kind==='escalator'?(bay.width-escalatorPlan(bay.rise).run)/2:flight.landing
 for(const f of [.1,.5,.9])for(const u of [.1,.5,.9]){
 const start=distanceAt(path,bay.from),isOuter=bay.band==='outer'
 const pt=(x:number)=>radial(sample(l.plan,d.part,atDistance(path,start+x),isOuter?w.outer:w.inner,false),0,isOuter?-w.bands.outer+bay.depth*f:w.apron-bay.depth*f)
 if(supported(pt(u*(bay.width-land))))blocked++
 voids++
 if(!supported(pt(bay.width-u*land)))unsupported++
 landings++
 }
 }
 rows.push({key:d.key,lowLanding:w.lowLanding,omitted:w.omitted,accessible:w.accessible,bays:w.bays.length,min:+min.toFixed(4),aisle:+w.aisle.toFixed(4),rays,misses,deckHits,frameHits,lowHits,voids,blocked,landings,unsupported})
 for(const {geometry} of [...parts,...tier])geometry.dispose()
 }
 for(const {geometry} of structure)geometry.dispose()
 }
 return {id,name:p.name,rows}
}
console.log(JSON.stringify((ids.length?ids:templates.map((_,i)=>i)).map(audit),null,2))
