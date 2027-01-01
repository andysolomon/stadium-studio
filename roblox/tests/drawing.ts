/** The app's own drawing of a venue, summed up the way drawing.luau sums up the game's. */
import {solve} from '../../src/engine/layout'
import {bowl} from '../../src/geometry/bowl'
import {equipment,platform} from '../../src/geometry/equipment'
import {undercroft} from '../../src/geometry/undercroft'
import {eventGeometry} from '../../src/geometry/event'
import {facade} from '../../src/geometry/facade'
import {field} from '../../src/geometry/field'
import {landmark} from '../../src/geometry/landmarks'
import {lookOf} from '../../src/geometry/naming'
import {roof} from '../../src/geometry/roof'
import {sculptedRoof} from '../../src/geometry/sculpt'
import {signLayout} from '../../src/geometry/signage'
import {concourse,cornerFeature,frame,gantry,suites} from '../../src/geometry/structure'
import {tunnels} from '../../src/geometry/tunnels'
import {walkout} from '../../src/geometry/walkout'
import type {Context,Detail,Part} from '../../src/geometry/types'
import {makePreset} from '../../src/model/presets'
import type {Project} from '../../src/model/project'

// The drawing asks a browser for a canvas to paint its pictures on. What is on them makes no difference here.
const nothing:any=new Proxy(()=>nothing,{get:(_,k)=>k==='canvas'?{width:1,height:1}:k==='width'?1:nothing,set:()=>true})
;(globalThis as any).document??={createElement:()=>({width:0,height:0,getContext:()=>nothing})}

function summary({geometry:g,name,finish,layer,target,cast}:Part,job:string){
 const p=g.attributes.position.array,c=g.attributes.color.array,index=g.index!.array
 let area=0,facing=0,level=0
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],paint=[0,0,0]
 for(let i=0;i<index.length;i+=3){
  const [a,b,d]=[index[i]*3,index[i+1]*3,index[i+2]*3]
  const [ax,ay,az]=[p[a],p[a+1],p[a+2]],bx=p[b]-ax,by=p[b+1]-ay,bz=p[b+2]-az,cx=p[d]-ax,cy=p[d+1]-ay,cz=p[d+2]-az
  const nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx,size=Math.sqrt(nx*nx+ny*ny+nz*nz)/2
  area+=size;facing+=(ax*nx+ay*ny+az*nz)/2;level+=Math.abs(ny)/2
  for(let k=0;k<3;k++)paint[k]+=c[a+k]*size
 }
 for(let i=0;i<p.length;i++){min[i%3]=Math.min(min[i%3],p[i]);max[i%3]=Math.max(max[i%3],p[i])}
 // How far the surface is turned to face away from the middle, from -1 to 1. The ends of a rail are too small to change it.
 facing/=area*Math.max(1,...min.map(Math.abs),...max.map(Math.abs))
 return{name,finish,layer,target,cast,area,facing,level,min,max,paint:paint.map(x=>x/area),job}
}
/** The concourses with their clubs and shops furnished, as the app draws them round a visitor. */
export function furnished(venue:number){
 const p=makePreset(venue),l=solve(p)
 const c:Context={p,l,q:1,close:true,image:()=>undefined,signs:signLayout(lookOf(p,l),p.equipment.name||p.name),skins:kind=>({skin:kind}) as never}
 return l.decks.flatMap(d=>l.walks[d.key]?concourse(c,d).map(x=>({...summary(x,d.key),closeRoom:x.closeRoom})):[])
}
export const drawing=(venue:number,detail:Detail)=>drawn(makePreset(venue),detail).map(x=>summary(x.part,x.job))
/** Every part of a venue as the app draws it, with the piece of the venue it came from. */
export function drawn(p:Project,detail:Detail){
 const l=solve(p),list:{job:string;part:Part}[]=[]
 const c:Context={p,l,q:detail,image:()=>undefined,signs:signLayout(lookOf(p,l),p.equipment.name||p.name),skins:kind=>({skin:kind}) as never}
 const add=(job:string,parts:Part[])=>list.push(...parts.map(part=>({job,part})))
 add('platform',platform(c));add('field',field(c))
 if(l.event.active)add('event',eventGeometry(c))
 const survey=l.plan.venue?.drawn
 if(p.roof.kind==='Freeform'&&survey?.roof)add('sculpt',sculptedRoof(c))
 if(l.plan.survey&&!survey)add('landmark',landmark(c))
 add('equipment',equipment(c))
 add('undercroft',undercroft(c))
 for(const z of l.zones){
  if(!z.enabled)continue
  if(z.extra){add('corner',cornerFeature(c,z));continue}
  if(!z.decks.length)continue
  add('frame',frame(c,z));add('suites',suites(c,z));add('gantry',gantry(c,z));add('roof',roof(c,z));add('facade',facade(c,z))
  for(const d of z.decks){
   add('bowl',bowl(c,d))
   if(!l.walks[d.key])continue
   add('tunnels',tunnels(c,d))
   if(l.walks[d.key].players)add('walkout',walkout(c,d))
   add('concourse',concourse(c,d))
  }
 }
 return list
}
