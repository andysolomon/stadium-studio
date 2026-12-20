import {well,type Walkway} from '../engine/circulation'
import {distinctStations,walkSlab,walkSection,type Well} from '../engine/walk-section'
import {type Sweep,type Tone,type V,mix,radial,shade,up} from './surface'

type Section=ReturnType<typeof walkSection>

/** Structural floor. Split on the two ends of every well and the start of
 * its landing, so a cut cannot propagate down the bank or into the aisle. */
export function walkFloor(s:Sweep,w:Walkway,floor:Tone,detail:boolean){
 const wells:Well[]=detail?w.bays.flatMap(b=>well(w,b)??[]):[]
 const stations=distinctStations([...w.stations,...wells.flatMap(x=>[x.from,x.to,x.bay.to])])
 const bottom=(v:V)=>up(v,-walkSlab),underside=shade(floor,.68)
 const edge=(a:V,b:V)=>s.quad(a,b,bottom(b),bottom(a),floor)
 // Along both faces of one strip, from the field towards the outer wall.
 function slab(a:V,b:V,c:V,d:V,start:boolean,end:boolean){
 // Very short panels still carry the walking surface in a distant model.
 const coarse=s.coarse
 s.coarse=false
 s.quad(a,b,c,d,floor)
 s.coarse=coarse
 s.quad(bottom(d),bottom(c),bottom(b),bottom(a),underside)
 if(start)edge(a,d)
 if(end)edge(c,b)
 edge(b,a)
 edge(d,c)
 }
 const cuts=(t:number)=>wells.find(x=>x.from<t&&x.bay.to>t)
 let a=walkSection(s.plan,s.part,w,0)
 for(let i=1;i<stations.length;i++){
 const lo=stations[i-1],hi=stations[i],t=(lo+hi)/2,b=walkSection(s.plan,s.part,w,hi)
 const first=i===1,last=i===stations.length-1
 const cut=cuts(t),opening=cut&&t<cut.to,outer=opening&&cut.bay.band==='outer'
 const inside=cut?.bay.band==='inner'
 const front=inside?(opening?0:cut.bay.depth):Math.max(0,w.apron)
 const start=lo===cut?.from,end=hi===cut?.to
 const p=radial(a.inner,0,-front),q=radial(b.inner,0,-front)
 const outA=radial(a.outer,0,w.bands.outer),outB=radial(b.outer,0,w.bands.outer)
 slab(p,q,outer?b.outer:outB,outer?a.outer:outA,first,last)
 if(inside&&!opening){
 if(lo===cut.to)edge(p,a.inner)
 if(hi===cut.bay.to)edge(b.inner,q)
 }
 if(outer){
 const rearA=radial(a.outer,0,cut.bay.depth),rearB=radial(b.outer,0,cut.bay.depth)
 if(cut.bay.depth<w.bands.outer-1e-6)slab(rearA,rearB,outB,outA,false,false)
 if(start)edge(rearA,a.outer)
 if(end)edge(b.outer,rearB)
 }
 a=b
 }
}

/** One ruled sheet on the same stations and face offsets as the supporting slab. */
export function walkStrip(s:Sweep,w:Walkway,v0:number,y0:number,v1:number,y1:number,tone:Tone,overlook=false){
 function point(a:Section,v:number,y:number){
 return overlook?radial(a.outer,0,-v,y):up(mix(a.inner,a.outer,v/w.aisle),y)
 }
 let a=walkSection(s.plan,s.part,w,0)
 for(let i=1;i<w.stations.length;i++){
 const b=walkSection(s.plan,s.part,w,w.stations[i])
 s.quad(point(a,v0,y0),point(b,v0,y0),point(b,v1,y1),point(a,v1,y1),tone,w.stations[i-1],0,w.stations[i],1)
 a=b
 }
}
