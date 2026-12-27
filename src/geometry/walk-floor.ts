import {escalatorPlan,gateWidth,opening as shaftOpening,type Bay,type Walkway} from '../engine/circulation'
import {apronOpenings} from '../engine/access'
import {bayChord,chordPoint,distinctStations,outerDepth,straight,walkFace,walkSlab,walkSection,type Well} from '../engine/walk-section'
import {type Sweep,type Tone,type V,mix,radial,shade,up} from './surface'

type Section=ReturnType<typeof walkSection>

/** Structural floor. Split on the two ends of every well and the start of
 * its landing, so a cut cannot propagate down the bank or into the aisle. */
export function walkFloor(s:Sweep,w:Walkway,floor:Tone,detail:boolean){
 const wells:Well[]=detail?w.bays.flatMap(b=>shaftOpening(w,b)??[]):[]
 const recesses=apronOpenings(w,gateWidth)
 const stations=distinctStations([...w.stations,...wells.flatMap(x=>[x.bay.from,x.from,x.to,x.bay.to]),...recesses.flatMap(x=>[x.from,x.to])])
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
 const cuts=(t:number)=>wells.find(x=>x.bay.from<t&&x.bay.to>t)
 let a=walkSection(s.plan,s.part,w,0)
 for(let i=1;i<stations.length;i++){
 const lo=stations[i-1],hi=stations[i],t=(lo+hi)/2,b=walkSection(s.plan,s.part,w,hi)
 const first=i===1,last=i===stations.length-1
 const cut=cuts(t),chord=cut&&straight(cut.bay)
 // The band behind a straight machine is set out on its chord below.
 const opening=cut&&(chord||t>cut.from&&t<cut.to)
 const recess=recesses.find(x=>x.from<t&&t<x.to),outer=recess||opening&&cut.bay.band==='outer'
 const inside=cut?.bay.band==='inner'
 const front=inside?(opening?0:cut.bay.depth):Math.max(0,w.apron)
 const start=lo===cut?.from,end=hi===cut?.to
 const p=radial(a.inner,0,-front),q=radial(b.inner,0,-front)
 const outA=radial(a.outer,0,outerDepth(w,lo)),outB=radial(b.outer,0,outerDepth(w,hi))
 // An aisle and a room can have different tangents. Tying the slab
 // across both at a skew joint would bridge the first few treads.
 if(w.mitre&&w.bands.outer>0){
  slab(p,q,b.outer,a.outer,first,last)
  if(!outer)slab(a.outer,b.outer,outB,outA,first,last)
 }else slab(p,q,outer?b.outer:outB,outer?a.outer:outA,first,last)
 if(inside&&!opening){
 if(lo===cut.to||lo===cut.bay.from)edge(p,a.inner)
 if(hi===cut.from||hi===cut.bay.to)edge(b.inner,q)
 }
 if(recess){
 // At the end of a split-level flight the lower landing continues
 // into the next stand. A downstand here would cut right across it.
 if(!first&&Math.abs(lo-recess.from)<1e-7)edge(outA,a.outer)
 if(!last&&Math.abs(hi-recess.to)<1e-7)edge(b.outer,outB)
 }else if(opening&&outer&&!chord){
 const rearA=radial(a.outer,0,cut.bay.depth),rearB=radial(b.outer,0,cut.bay.depth)
 if(cut.bay.depth<outerDepth(w,t)-1e-6)slab(rearA,rearB,outB,outA,false,false)
 if(start)edge(rearA,a.outer)
 if(end)edge(b.outer,rearB)
 }
 a=b
 }
 for(const x of wells)if(straight(x.bay))chordFloor(s,w,x.bay,slab)
}
/** The floor of a band around a straight well. Sections run square to the
 * machine, so the hole is a true rectangle and both landings stay whole.
 * Only the two ends of the bay follow the stations of the floor beside it. */
function chordFloor(s:Sweep,w:Walkway,bay:Bay,slab:(a:V,b:V,c:V,d:V,start:boolean,end:boolean)=>void){
 const e=escalatorPlan(bay.rise),c=bayChord(s.plan,s.part,w,bay.band,bay.from,bay.to,e.landing)
 const outer=bay.band==='outer',half=c.length/2+e.landing,depth=bay.depth,reach=outer?Math.max(w.bands.outer,c.shift+depth):c.shift+depth
 const from=-half+e.landing,to=from+e.run
 const face=(t:number,v:number)=>({...walkFace(s.plan,s.part,w,bay.band,t,v)})
 const along=(p:V)=>(p.x-c.x)*c.ex+(p.z-c.z)*c.ez
 const across=(p:V)=>((p.x-c.x)*c.nx+(p.z-c.z)*c.nz)*c.into-c.shift
 // Where a line of the band crosses the section square to the machine at `u`.
 const cross=(u:number,v:number)=>{
 let lo=bay.from,hi=bay.to
 for(let i=0;i<26;i++){
 const mid=(lo+hi)/2
 if(along(face(mid,v))<u)lo=mid
 else hi=mid
 }
 return face((lo+hi)/2,v)
 }
 type Cut={front:V;near:V;far:V;back:V}
 const end=(t:number):Cut=>{
 const front=face(t,0),back=face(t,reach),a=across(front),b=across(back)
 const at=(v:number)=>mix(front,back,Math.max(0,Math.min(1,(v-a)/Math.max(1e-6,b-a))))
 return{front,near:at(0),far:at(depth),back}
 }
 const square=(u:number):Cut=>({front:cross(u,0),near:chordPoint(c,u,0,w.floor),far:chordPoint(c,u,depth,w.floor),back:cross(u,reach)})
 const n=Math.max(1,Math.ceil((2*half-1.4)/3))
 const us=distinctStations([from,to,...Array.from({length:n+1},(_,i)=>-half+.7+(2*half-1.4)*i/n)])
 const cuts=[end(bay.from),...us.map(square),end(bay.to)],at=[-half,...us,half]
 for(let i=1;i<cuts.length;i++){
 const a=cuts[i-1],b=cuts[i],u=(at[i-1]+at[i])/2,hole=u>from&&u<to
 // A piece runs from the field side to the wall side, whichever way the band faces.
 const piece=(p:V,q:V,r:V,t:V,start=false,stop=false)=>outer?slab(p,q,r,t,start,stop):slab(t,r,q,p,start,stop)
 piece(a.front,b.front,b.near,a.near)
 if(!hole)piece(a.near,b.near,b.far,a.far,Math.abs(at[i-1]-to)<1e-6,Math.abs(at[i]-from)<1e-6)
 if(outer)piece(a.far,b.far,b.back,a.back)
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
