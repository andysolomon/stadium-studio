// bun scripts/fitout-audit.ts > .source/fitout.json
import {Ray,Triangle,Vector3,type BufferGeometry} from 'three'
import {solve,type Deck} from '../src/engine/layout'
import {sample,shifted,subdivisions} from '../src/engine/plan'
import {upperSuites,suiteSection} from '../src/engine/suite-section'
import {drawBay,walkFrame} from '../src/geometry/interiors'
import {lookOf} from '../src/geometry/naming'
import {Cladding} from '../src/geometry/skins'
import {suites} from '../src/geometry/structure'
import {Sweep,length,type Tone,type V} from '../src/geometry/surface'
import {teamRoom} from '../src/geometry/team-draw'
import {teamPoint,teamsOf} from '../src/geometry/team-level'
import {makePreset,templates} from '../src/model/presets'

type Room={key:string;kind:string;seats:number;floating:number;rugs:number;raisedRugs:number;feet:number;outside:number;dressing:number;missingMat:number}
const close=(a:number,b:number)=>Math.abs(a-b)<1e-4
const down=new Ray(new Vector3(),new Vector3(0,-1,0)),hit=new Vector3()
function planes(g:BufferGeometry,y:number){
 const faces:Triangle[]=[],idx=g.index!,pos=g.attributes.position
 const vertex=(i:number)=>new Vector3().fromBufferAttribute(pos,idx.getX(i))
 for(let j=0;j<idx.count;j+=3){
  const a=vertex(j),b=vertex(j+1),c=vertex(j+2)
  if([a,b,c].every(v=>close(v.y,y)))faces.push(new Triangle(a,b,c))
 }
 return faces
}
function above(faces:Triangle[],point:V){
 down.origin.copy(point).y+=.1
 return faces.some(t=>down.intersectTriangle(t.a,t.b,t.c,false,hit))
}
export function auditFitout(id:number,q:1|2,p=makePreset(id)){
 const l=solve(p),look=lookOf(p,l)
 const suite={rooms:l.suites,requested:l.suites*p.suites.seats,chairs:0,offSlab:0,raised:0,guardKnots:0,open:0}
 for(const z of l.zones){
  const band=suiteSection(p,z)
  const upper=upperSuites(p,z)
  if(!band?.balcony&&!upper.length||!z.enabled||z.extra)continue
  const parts=suites({p,l,q,image:()=>undefined},z)
  const solid=parts.find(x=>x.name==='Hospitality suites')!.geometry
  const glass=parts.find(x=>x.name==='Suite glazing')!.geometry
  const n=subdivisions(l.plan,z.part)
  if(band?.balcony)for(let i=0;i<=n;i++){
   const nose=shifted(band.floor,-band.balcony)
   // A floor of suites that stops part way along has no guard past its end.
   if(z.suiteFit&&(i/n<z.suiteFit.from+.02||i/n>z.suiteFit.to-.02)&&(z.suiteFit.from>0||z.suiteFit.to<1))continue
   const v=sample(l.plan,z.part,i/n,nose)
   function height(g:BufferGeometry,range:number,low:number){
    const a=g.attributes.position,levels=[]
    for(let j=0;j<a.count;j++)if(Math.hypot(a.getX(j)-v.x,a.getZ(j)-v.z)<range){
     const y=a.getY(j)-v.y
     if(y>=low&&y<1.01)levels.push(y)
    }
    return levels
   }
   const panel=Math.max(...height(glass,.001,.7)),cap=Math.min(...height(solid,.25,.85))
   suite.guardKnots++
   if(!close(panel,cap))suite.open++
  }
  const floors=[...band?[band.floor.y0]:[],...upper.map(f=>f.floor.y0)],each=parts.filter(x=>x.name==='Hospitality suites')
  for(const y of floors)for(const {geometry:solid} of each){
  const deck=planes(solid,y).filter(t=>!close(t.getArea(),.49*.4/2)),pos=solid.attributes.position
  // A suite chair base has a 490 × 400 mm horizontal face. Read its four
  // corners directly from the unsorted suite mesh, including the old lift.
  for(let j=0;j+3<pos.count;j+=4){
   const a=Array.from({length:4},(_,k)=>new Vector3().fromBufferAttribute(pos,j+k))
   if(!a.every(v=>Math.abs(v.y-y)<.02&&close(v.y,a[0].y))||!close(a[0].distanceTo(a[1]),.49)||!close(a[1].distanceTo(a[2]),.4))continue
   suite.chairs++
   if(!close(a[0].y,y))suite.raised++
   // Exclude the base itself, including a second coplanar triangle.
   if(!a.every(v=>above(deck,v)))suite.offSlab++
  }
  }
 }
 const rooms:Room[]=[]
 const tones={look,brand:p.equipment.brand,steel:p.structure.steel,concrete:p.structure.concrete}
 type Recorded={s:Sweep;glow:Sweep;glass:Sweep;steel:Sweep;skins:Cladding}
 const measure=(key:string,kind:string,part:Deck['part'],ground:number,draw:(pens:Recorded)=>void)=>{
   const boxes:{c:V;x:V;z:V;w:number;d:number;h:number;bottom:number;top:number}[]=[]
   class RecordSweep extends Sweep{
    override prism(c:V,x:V,y:V,z:V,tone:Tone){
     if(y.y>0&&Math.abs(x.y)+Math.abs(z.y)<1e-8)boxes.push({c,x,z,w:length(x),d:length(z),h:y.y,bottom:c.y-y.y/2-ground,top:c.y+y.y/2-ground})
     super.prism(c,x,y,z,tone)
    }
   }
   const make=()=>new RecordSweep(l.plan,part)
   const pens={s:make(),glow:make(),glass:make(),steel:make(),skins:new Cladding(make)}
   draw(pens)
   const floor=[...pens.skins.floors.values()].flatMap(s=>planes(s.finish(),ground+.014))
   const size=(a:typeof boxes[number],x:number,z:number,h:number)=>close(a.w,x)&&close(a.d,z)&&close(a.h,h)
   const seats=boxes.filter(a=>size(a,.46,.46,.06)||size(a,.44,.44,.26)||size(a,2,.8,.3)||size(a,.72,.7,.28))
   const rugs=boxes.filter(a=>size(a,2.9,2.3,.012))
   const supports=boxes.filter(a=>seats.some(s=>close(a.top,s.bottom)&&Math.hypot(a.c.x-s.c.x,a.c.z-s.c.z)<.21))
   const floating=seats.filter(s=>!supports.some(a=>close(a.top,s.bottom)&&Math.hypot(a.c.x-s.c.x,a.c.z-s.c.z)<.21)).length
   const feet=supports.filter(a=>close(a.bottom,.014))
   const dressing=kind==='dressing'?boxes.filter(a=>close(a.top,.82)&&close(a.w,1.6)||close(a.top,.62)&&close(a.w,.06)||close(a.top,.85)&&close(a.w,.05)):[]
   const runner=kind==='dressing'?planes(pens.s.finish(),ground+.026):[]
   const missingMat=dressing.filter(a=>!close(a.bottom,.026)||!above(runner,a.c)).length
   const outside=feet.filter(a=>[-1,1].some(x=>[-1,1].some(z=>!above(floor,new Vector3().copy(a.c).addScaledVector(a.x,x/2).addScaledVector(a.z,z/2))))).length
   rooms.push({key,kind,seats:seats.length,floating,rugs:rugs.length,raisedRugs:rugs.filter(a=>!close(a.bottom,.014)).length,feet:feet.length,outside,dressing:dressing.length,missingMat})
 }
 for(const d of l.decks){
  const w=l.walks[d.key]
  if(!w?.hosts)continue
  for(const [i,b] of w.bays.entries()){
   const place=b.place===undefined?undefined:look.places[b.place]
   const kind=b.kind==='lounge'?'club':place?.style==='Carvery'?'buffet':place?.kind
   if(!kind||!['press','dressing','club','buffet'].includes(kind))continue
   measure(d.key,kind,d.part,w.floor,pens=>drawBay(walkFrame(pens.s,w,b.band,b.from,b.to,b.width),pens,b,q,tones,l.interiors!.brief.codes.egress,i+d.level*3))
  }
 }
 // The rooms on the teams' own level, by the names of the rooms they took the place of.
 const t=teamsOf(p,l)
 if(t)for(const r of t.rooms){
  const kind=r.kind==='home'||r.kind==='away'?'dressing':r.kind
  measure(t.deck,kind,t.part,teamPoint(t,0,0).y,pens=>teamRoom(pens,t,r,look,tones,q))
 }

 return {id,name:p.name,q,suite,rooms}
}
if(process.argv[1]?.endsWith('fitout-audit.ts'))console.log(JSON.stringify([1,2].flatMap(q=>templates.map((_,i)=>auditFitout(i,q as 1|2))),null,2))
