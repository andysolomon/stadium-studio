// bun scripts/circulation-audit.ts [preset indices] > /tmp/routes.json
// Walk the actual triangles, including the other levels of the same shaft,
// the perimeter frame, plinth, facade and venue-specific structures.
import {makePreset,templates} from '../src/model/presets'
import {solve} from '../src/engine/layout'
import {linkPoint,linkTreads} from '../src/engine/access'
import {flight,rampPlan,stairPlan} from '../src/engine/circulation'
import {bridgeEnd,spiralFloor,spiralPoint,spirals} from '../src/engine/spirals'
import {walkFace} from '../src/engine/walk-section'
import {bayFrame} from '../src/geometry/interiors'
import {concourse,frame,suites} from '../src/geometry/structure'
import {landmark} from '../src/geometry/landmarks'
import {platform} from '../src/geometry/equipment'
import {facade} from '../src/geometry/facade'
import {bowl} from '../src/geometry/bowl'
import {machine} from '../src/geometry/stairs'
import {Sweep,mix,type V} from '../src/geometry/surface'
import type {Part} from '../src/geometry/types'

type Probe=V&{key:string;at:string;support:boolean;head:number;hit?:string}
export function audit(id:number){
 const p=makePreset(id),l=solve(p),ctx={p,l,q:1 as const,image:()=>undefined},code=l.interiors!.brief.codes.egress
 const points:Probe[]=[],grid=new Map<number,Probe[]>()
 // Only visit triangles above a point. Long, narrow shafts occupy
 // a very small part of a stadium.
 const bin=(x:number)=>Math.floor(x/2)
 function probe(key:string,at:string,v:V){
  const {x,y,z}=v,k=bin(x)*10000+bin(z),list=grid.get(k)??[]
  const q={key,at,x,y,z,support:false,head:Infinity}
  list.push(q);grid.set(k,list);points.push(q)
 }
 for(const d of l.decks){
  const w=l.walks[d.key],s=new Sweep(l.plan,d.part)
  // A complete stair or level transfer including both end landings.
  // Sample each actual tread at three positions across the flight.
  for(const [i,run] of (w.links??[]).entries()){
   const key=d.key+(run.end===undefined?' street stair ':' split stair ')+(i+1)
   for(const [j,t] of linkTreads(w,run).entries())for(const v of [.24,.5,.76]){
    probe(key,(t.landing?'landing ':'tread ')+j,linkPoint(l.plan,d.part,w,run,(t.a+t.b)/2,v*run.depth,t.y))
   }
  }
  for(const b of w.bays){
   if(b.first===undefined||b.spiral)continue
   const key=d.key+' '+b.kind+' '+b.at.toFixed(3)
   const f=bayFrame(s,w,b)
   const add=(at:string,v:V)=>probe(key,at,v)
   if(b.kind==='lift'){
    for(let i=0;i<b.units;i++)for(const v of [-.4,-.8]){
     add('door',f.point(flight.car*(i+.5)-b.width/2,v,0))
     if(b.first&&d.level>0)add('low door',f.point(flight.car*(i+.5)-b.width/2,v,-b.rise))
    }
   }else if(b.kind==='escalator'){
    const m=machine(f,b),n=Math.ceil(b.rise/.2)
    for(let j=0;j<b.units;j++){
     const v=(j+.5)*flight.escalator
     for(const side of [-.3,0,.3]){
      for(let t=0;t<n;t++)add('step '+t+'/'+n,m.point(m.lower+(m.upper-m.lower)*(t+.5)/n,v+side,-b.rise*(1-(t+1)/n)))
      for(const end of [0,1]){
       const y=end?0:-b.rise,x=end?m.end:m.start
       for(const t of [.18,.68])add('flat '+end,m.point(x+(end?-t:t),v+side,y))
       for(const t of [.3,1.3,2])add('plate '+end,f.point(x+(end?t:-t),v+side,y))
      }
     }
    }
   }else if(b.kind==='stair'||b.kind==='ramp'){
    const steps=stairPlan(b.rise,code,b.width),slope=rampPlan(b.rise,code)
    const ramp=b.kind==='ramp',flights=ramp?slope.flights:steps.flights
    const each=(b.depth-flight.wall)/2,run=b.width-2*flight.landing
    let y=0
    for(let i=0;i<flights;i++){
     const dir=(i%2?-1:1)*(b.exit??1),v=dir>0?each/2:each*1.5+flight.wall
     const at=(x:number,h:number,side=0)=>f.point(dir*(run/2-x),v+side,h)
     const n=steps.counts[i],drop=ramp?slope.drop:n*steps.riser
     for(const side of [-each/4,0,each/4]){
      if(ramp){
       const len=(run-(slope.runs-1)*slope.landing)/slope.runs
       for(let j=0;j<slope.runs;j++)for(const a of [.05,.5,.95]){
        add('run '+i+'-'+j,at((len+slope.landing)*j+len*a,y-drop*(j+a)/slope.runs,side))
       }
      }else{
       for(let j=0;j<n-1;j++)add('tread '+i+'-'+j,at(steps.going*(j+.5),y-(j+1)*steps.riser,side))
      }
      for(const x of [-1.45,-.38])add('landing '+i,at(x,y,side))
      if(i===flights-1)for(const x of [.45,1.19])add('bottom',at(run+x,y-drop,side))
     }
     y-=drop
     if(i+1<flights)add('turn '+i,f.point(-dir*(run/2+.85),b.depth/2,y))
    }
   }
  }
 }
 for(const s of spirals(l)){
  const key=s.part+' spiral '+s.landings[0].bay.spiral
  for(let t=s.landings[0].turn;t<=s.landings.at(-1)!.turn;t+=1/64){
   for(const radius of [s.inner+.6,(s.inner+s.outer)/2,s.outer-.6])probe(key,'turn '+t.toFixed(2),spiralPoint(s,t,radius,spiralFloor(s,t)))
  }
  for(const k of s.landings){
   const outer=spiralPoint(s,k.turn,s.outer,k.floor)
   if(k.key==='plaza'){
    for(const d of [.05,.65,1.1,1.65,2.8])probe(key,'street',spiralPoint(s,k.turn,s.outer+d,k.floor-.06*Math.min(1,d/1.6)))
   }else{
    const end=bridgeEnd(l,s,k,0),front=walkFace(l.plan,s.part,k.walk,'outer',k.bay.at,-.55)
    for(let u=.01;u<1;u+=.1){
     probe(key,k.key+' bridge',mix(outer,end,u))
     probe(key,k.key+' threshold',mix(end,front,u))
    }
   }
  }
 }
 function cast(parts:Part[]){
  for(const {geometry:g,name,part,level} of parts){
   const v=g.getAttribute('position'),idx=g.index!.array
   for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2]
    const x=v.getX(a),z=v.getZ(a),dx=v.getX(b)-x,dz=v.getZ(b)-z,ex=v.getX(c)-x,ez=v.getZ(c)-z,det=dx*ez-dz*ex
    if(Math.abs(det)<1e-10)continue
    const minX=bin(x+Math.min(0,dx,ex)),maxX=bin(x+Math.max(0,dx,ex)),minZ=bin(z+Math.min(0,dz,ez)),maxZ=bin(z+Math.max(0,dz,ez))
    for(let col=minX;col<=maxX;col++)for(let row=minZ;row<=maxZ;row++){
     const qs=grid.get(col*10000+row)
     if(!qs)continue
     for(const q of qs){
      const u=((q.x-x)*ez-(q.z-z)*ex)/det
      if(u< -1e-6||u>1.000001)continue
      const t=((q.z-z)*dx-(q.x-x)*dz)/det
      if(t< -1e-6||t+u>1.000001)continue
      const h=v.getY(a)*(1-u-t)+u*v.getY(b)+t*v.getY(c)-q.y
      if(Math.abs(h)<.055)q.support=true
      if(h>.055&&h<q.head){
       q.head=h
       q.hit=[part,level,name].filter(k=>k!==undefined).join('/')
      }
     }
    }
   }
   g.dispose()
  }
 }
 cast(landmark(ctx));cast(platform(ctx))
 for(const z of l.zones){
  if(!z.decks.length)continue
  cast(frame(ctx,z));cast(facade(ctx,z));cast(suites(ctx,z))
  for(const d of z.decks){cast(bowl(ctx,d));cast(concourse(ctx,d))}
 }
 const blocked=points.filter(q=>q.head<2.299),unsupported=points.filter(q=>!q.support)
 return {id,points:points.length,blocked,unsupported}
}
const ids=process.argv.slice(2).map(Number)
console.log(JSON.stringify((ids.length?ids:templates.map((_,i)=>i)).map(audit)))
