// bun scripts/lighting-audit.ts > .source/lighting.json
import {solve} from '../src/engine/layout'
import {wallTop} from '../src/engine/plan'
import {drawBay,walkFrame} from '../src/geometry/interiors'
import {lookOf} from '../src/geometry/naming'
import {Lights,Sweep,type V} from '../src/geometry/surface'
import {makePreset,templates} from '../src/model/presets'

/** Exercise the actual drawn partitions with one known lamp per room. A
 * zero ambient makes any transmitted direct contribution measurable. */
class Probe extends Lights{
 override add(){}
 place(p:V,reach:number){super.add(p,reach,1)}
 reaches(p:V){
  const out:number[]=[]
  this.at(p.x,p.y,p.z,0,1,0,out)
  return out[0]>0
 }
}
export function lightingAudit(id:number,q:1|2){
 const p=makePreset(id),l=solve(p),look=lookOf(p,l)
 const failures:string[]=[]
 let rooms=0,opaque=0,leaks=0,clear=0,blocked=0
 for(const d of l.decks){
  const w=l.walks[d.key]
  if(!w?.hosts||!w.accessible)continue
  const decks=l.zones.find(z=>z.part===d.part)!.decks
  if(look.ceiling==='Open'&&d===decks.at(-1))continue
  for(const [i,b] of w.bays.entries()){
   if(b.band==='outer'&&wallTop(l.plan,d.part,b.at)-w.floor<2.2)continue
   const kind=b.place===undefined?undefined:look.places[b.place]?.kind
   const closed=['firstAid','accessibleWC','changingPlaces','kitchen','cellar','pantry'].includes(b.kind)
   const team=kind==='press'||kind==='dressing'
   const glazed=b.kind==='lounge'||b.kind==='shop'&&!team
   if(!closed&&!team&&!glazed&&b.kind!=='stand'&&b.kind!=='bar')continue
   const make=()=>new Sweep(l.plan,d.part),lights=new Probe(0),s=make()
   const f=walkFrame(s,w,b.band,b.from,b.to,b.width)
   const y=Math.min(1.55,b.head*.6),a=f.point(0,.65,y)
   lights.place(a,2*(b.width+b.depth+1))
   drawBay(f,{s,lights,glow:make(),steel:make(),glass:make()},b,q,
    {look,concrete:p.structure.concrete,steel:p.structure.steel,brand:p.equipment.brand},
    l.interiors!.brief.codes.egress,i+d.level*3)
   rooms++
   function check(name:string,target:V,visible:boolean){
    if(visible)clear++;else opaque++
    if(lights.reaches(target)===visible)return
    if(visible)blocked++;else leaks++
    if(failures.length<6)failures.push(d.key+' '+i+' '+(kind??b.kind)+' '+name)
   }
   check('inside',f.point(0,.55,y),true)
   check('back',f.point(0,b.depth+.25,y),false)
   // Extend the ray just past the measured side wall, even at a curved bay.
   for(const side of [-1,1]){
    const edge=f.point(side*(b.width/2-.1),b.depth*.5,y)
    check('return '+side,{x:edge.x+.1*(edge.x-a.x),y:edge.y,z:edge.z+.1*(edge.z-a.z)},false)
   }
   if(team||closed||glazed)check('front',f.point(0,-.65,y),!closed)
   if((team||glazed)&&b.width>5)check('jamb or glass',f.point(b.width*.48,-.15,y),glazed)
  }
 }
 return {id,name:p.name,q,rooms,opaque,leaks,clear,blocked,failures}
}
if(process.argv[1]?.endsWith('lighting-audit.ts'))console.log(JSON.stringify([1,2].flatMap(q=>templates.map((_,i)=>lightingAudit(i,q as 1|2))),null,2))
