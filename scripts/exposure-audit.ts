// bun scripts/exposure-audit.ts [--jump] [--compiled] [preset numbers] > exposure.json
// Looks for ways into the frame of the building. It goes everywhere a visitor can walk on the Roblox game's solid
// ground, starting where people arrive, and reports each place that is on the bare foundation with the underside of the
// seats, a suite or a raker straight overhead: concourses, lobbies and tunnels have a floor and a ceiling of their own.
// --jump lets the visitor jump as high as a player can, 0.42 m and the legs over whatever a
// step can climb from there, and drop any distance.
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {makePreset,templates} from '../src/model/presets'
import {solve} from '../src/engine/layout'
import {Surroundings,walk} from '../src/render/walker'
import {ground} from '../roblox/tests/ground'
import {destinations} from './access-routes'
import {doorsOf} from '../src/geometry/doors'
import {carSolids} from '../src/render/doors'

const step=.75
/** CharacterJumpHeight in roblox/default.project.json, in metres, at 0.28 m a stud. */
export const jumpHeight=1.5*.28
type Place={x:number;y:number;z:number;from?:string}
/** An edge somebody can walk over, or jump over with --jump, and how far they then fall. */
export type Fall=Place&{drop:number;to:[number,number]}
/** Every place reached on foot, on a grid, each with the one it was reached from, and every edge with a fall behind it. */
export function reach(id:number,jump=0){
 const p=makePreset(id),l=solve(p),cars=carSolids(doorsOf(p,l))
 // The server stands a car at every stop of every lift, as it is there for whoever comes to the doors.
 const met=[...ground(id),...cars?[{name:'Lift cars',solid:{geometry:cars,position:{x:0,y:0,z:0}}}]:[]],around=new Surroundings(met.map(m=>m.solid),.06)
 const falls:Fall[]=[],seen=new Map<string,Place>(),queue:string[]=[],limit=l.radius+8
 const push=(i:number,j:number,y:number,from?:string)=>{const k=i+','+j+','+Math.round(y/1.2);if(!seen.has(k)){seen.set(k,{x:i*step,y,z:j*step,from});queue.push(k)}}
 for(const {stop} of destinations(p,l))if(stop){
  const i=Math.round(stop.at.x/step),j=Math.round(stop.at.z/step),y=around.floor(i*step,j*step,stop.at.y-.4,stop.at.y+.4)
  if(y!==undefined)push(i,j,y)
 }
 // A body and not a line: its middle and both shoulders have to pass, or a hairline crack would count as a way in.
 const move=({x,y,z}:Place,nx:number,nz:number)=>{
  const ux=(nx-x)/step,uz=(nz-z)/step
  const clear=(lift:number)=>[0,-1,1].every(k=>{
   const ox=-uz*k*walk.side,oz=ux*k*walk.side
   return!around.sweep(x+ox,z+oz,nx+ox+ux*walk.reach,nz+oz+uz*walk.reach,y+lift+walk.rise+.03,y+lift+walk.duck)
  })
  // Someone falls only where the whole body fits. A seam between two floors holds them up.
  const land=(top:number)=>{
   const f=around.floor(nx,nz,y-(jump?60:walk.drop),top)
   if(f===undefined||y-f<=walk.drop)return f
   const fits=[[1,0],[-1,0],[0,1],[0,-1]].every(([i,k])=>(around.floor(nx+i*walk.side,nz+k*walk.side,f+walk.drop,top)===undefined))
   return fits?f:undefined
  }
  const over=(top:number)=>{
   if(around.floor(nx,nz,y-walk.drop,top)!==undefined||![[1,0],[-1,0],[0,1],[0,-1]].every(([i,k])=>around.floor(nx+i*walk.side,nz+k*walk.side,y-walk.drop,top)===undefined))return
   // Past the site there is open ground, at one height however high the street is.
   falls.push({x,y,z,to:[nx,nz],drop:y-(around.floor(nx,nz,y-90,top)??walk.ground)})
  }
  const open=clear(0),flat=open?land(y+walk.rise):undefined
  if(open&&(flat===undefined||y-flat>walk.drop))over(y+walk.rise)
  if(flat!==undefined||!jump)return flat
  if(around.ceiling(x,z,y+walk.rise,y+jump+walk.duck)!==undefined||!clear(jump))return
  if(!open)over(y+jump+walk.rise)
  return land(y+jump+walk.rise)
 }
 // The top of a rail holds nobody: a foot has floor under it a hand's width to one side or the other.
 const stands=(x:number,z:number,y:number)=>[[1,0],[0,1]].every(([i,k])=>[1,-1].some(u=>around.floor(x+i*u*.15,z+k*u*.15,y-.35,y+.35)!==undefined))&&[[1,1],[1,-1]].every(([i,k])=>[1,-1].some(u=>around.floor(x+i*u*.11,z+k*u*.11,y-.35,y+.35)!==undefined))
 for(let n=0;n<queue.length;n++){
  const k=queue[n],a=seen.get(k)!,[i,j]=k.split(',').map(Number)
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const nx=(i+di)*step,nz=(j+dj)*step
   if(Math.hypot(nx,nz)>limit)continue
   const f=move(a,nx,nz)
   if(f!==undefined&&stands(nx,nz,f)&&around.ceiling(nx,nz,f+walk.rise+.03,f+walk.duck)===undefined)push(i+di,j+dj,f,k)
  }
 }
 return{name:p.name,met,seen,falls}
}
/** The falls of more than a step, those close together as one, the longest first. */
function edges(falls:Fall[]){
 const out:{drop:number;from:number[];to:number[];places:number}[]=[]
 for(const f of falls.filter(f=>f.drop>1.25).sort((a,b)=>b.drop-a.drop)){
  const near=out.find(o=>Math.hypot(o.from[0]-f.x,o.from[2]-f.z)<12&&Math.abs(o.from[1]-f.y)<3)
  if(near)near.places++;else out.push({drop:+f.drop.toFixed(1),from:[f.x,+f.y.toFixed(1),f.z],to:f.to,places:1})
 }
 return out
}
export function exposure(id:number,jump=0){
 const {name,met,seen,falls}=reach(id,jump)
 const only=(test:RegExp)=>new Surroundings(met.filter(m=>test.test(m.name)).map(m=>m.solid),.06)
 const finished=only(/^(?!foundation)/),over=met.map(m=>({name:m.name,frame:/ (bowl|support|suite)$/.test(m.name),around:new Surroundings([m.solid],.06)}))
 const bare=new Map<string,Place>()
 for(const [k,c] of seen){
  if(finished.floor(c.x,c.z,c.y-.02,c.y+.02)!==undefined)continue
  let frame=false,high=Infinity
  for(const m of over){const y=m.around.ceiling(c.x,c.z,c.y+walk.rise,Math.min(high,c.y+80));if(y!==undefined&&y<high){high=y;frame=m.frame}}
  if(frame)bare.set(k,c)
 }
 // Where each way in crosses from somewhere finished. Those close together are one.
 const ways:Place[]=[]
 for(const c of bare.values())if(c.from&&!bare.has(c.from)&&!ways.some(o=>Math.hypot(o.x-c.x,o.z-c.z)<8))ways.push(c)
 return{id,name,reached:seen.size,bare:bare.size,falls:edges(falls),ways:ways.map(c=>{const a=seen.get(c.from!)!;return`in at ${c.x}, ${c.y.toFixed(1)}, ${c.z} from ${a.x}, ${a.y.toFixed(1)}, ${a.z}`})}
}
if(process.argv[1]?.endsWith('exposure-audit.ts')){
 const args=process.argv.slice(2),ids=args.filter(a=>!a.startsWith('--')).map(Number)
 if(!args.includes('--compiled'))execFileSync('bun',[join(import.meta.dirname,'../roblox/compile/build.ts')],{stdio:['ignore',2,2]})
 const results=(ids.length?ids:templates.map((_,i)=>i)).map(id=>exposure(id,args.includes('--jump')?jumpHeight:0))
 for(const r of results)console.error(r.id,r.name,r.reached,'reached',r.bare,'bare',r.ways.slice(0,5).join('; '),'|',r.falls.length,'edges',r.falls.slice(0,8).map(f=>`${f.drop} m at ${f.from} to ${f.to} ×${f.places}`).join('; '))
 console.log(JSON.stringify(results))
}
