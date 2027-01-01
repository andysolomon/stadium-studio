import {beforeAll,describe,expect,it} from 'vitest'
import {Vector3} from 'three'
import {makePreset} from '../model/presets'
import {solve,type Layout} from '../engine/layout'
import {walkStore,type Editor} from '../app/store'
import {StadiumModel} from '../render/model'
import {Navigation} from '../render/navigation'
import {belts,lifts,type Belt,type Lift} from '../render/transit'

// Signs and turf are painted on canvases, which nobody here looks at.
const pen:unknown=new Proxy(()=>{},{get:(_,k)=>k==='canvas'?{width:1024,height:1024}:k==='width'?10:k===Symbol.toPrimitive?()=>0:pen,apply:()=>pen,set:()=>true})
if(typeof document==='undefined')(globalThis as {document?:unknown}).document={createElement:()=>({width:0,height:0,getContext:()=>pen})}
/** A canvas that takes listeners and has a size, which is all the controls ask of one. */
const hears={addEventListener(){},removeEventListener(){}}
const canvas={...hears,style:{},clientWidth:800,clientHeight:600,ownerDocument:hears,getRootNode:()=>hears,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600})} as unknown as HTMLCanvasElement
const eye=1.68
/** What Navigation keeps to itself, which is what a visitor on foot is moved by. */
type Inner={inside:boolean;ride(e:Editor,by:number):void;hail(e:Editor):void;carry(e:Editor,delta:number):boolean}

describe('a visitor on foot in Harbor Park',()=>{
 let l:Layout,nav:Navigation,inner:Inner,e:Editor,cars:Lift[],stairs:Belt[]
 const stand=(x:number,feet:number,z:number,nx=1,nz=0)=>{
  const position=new Vector3(x,feet+eye,z)
  nav.apply({position,target:new Vector3(x+nx*25,feet+eye,z+nz*25),fov:68,orthographic:false,zoom:1})
  inner.inside=true
 }
 beforeAll(()=>{
  const p=makePreset(0),m=new StadiumModel(()=>undefined)
  l=solve(p);m.update(p,l,1);m.style('Realistic',[],0)
  expect(m.items.length).toBeGreaterThan(100)
  nav=new Navigation(canvas,m,()=>undefined);inner=nav as unknown as Inner
  e={tool:'Walk',project:p,layout:l,eye,speed:4} as unknown as Editor
  cars=lifts(l);stairs=belts(l)
 },60000)
 it('rides a lift a floor at a time, door to door, and no further than it goes',()=>{
  const car=cars.find(c=>c.stops.length>2)!,[low,next]=car.stops,top=car.stops.at(-1)!
  stand(low.x,low.y,low.z)
  inner.hail(e)
  expect(walkStore.getState().lift).toEqual({stop:0,stops:car.stops.length})
  inner.ride(e,-1)
  expect(nav.camera.position.y).toBeCloseTo(low.y+eye)
  inner.ride(e,1)
  expect(nav.camera.position.distanceTo(new Vector3(next.x,next.y+eye,next.z))).toBeLessThan(1e-6)
  // They step out with the doors behind them.
  const facing=nav.camera.getWorldDirection(new Vector3())
  expect(facing.x*next.nx+facing.z*next.nz).toBeLessThan(-.99)
  inner.hail(e)
  expect(walkStore.getState().lift?.stop).toBe(1)
  for(let i=0;i<car.stops.length+2;i++)inner.ride(e,1)
  expect(nav.camera.position.y).toBeCloseTo(top.y+eye)
  // There is a floor to walk out onto at the top.
  const before=nav.camera.position.clone()
  nav.move(0,0,1.5,e)
  expect(nav.camera.position.distanceTo(before)).toBeGreaterThan(1)
  expect(Math.abs(nav.camera.position.y-before.y)).toBeLessThan(.3)
 })
 it('walks into a car, rides it where it stands and walks out on the floor above',()=>{
  const [low,next]=cars.find(c=>c.stops.length>2)!.stops
  stand(low.x,low.y,low.z,low.nx,low.nz)
  for(let i=0;i<20;i++)nav.move(0,0,.1,e)
  const into=(nav.camera.position.x-low.x)*low.nx+(nav.camera.position.z-low.z)*low.nz
  expect(into).toBeGreaterThan(1.5)
  inner.hail(e)
  expect(walkStore.getState().lift?.stop).toBe(0)
  inner.ride(e,1)
  const p=nav.camera.position
  expect((p.x-next.x)*next.nx+(p.z-next.z)*next.nz).toBeCloseTo(into,2)
  // It turns them to the doors, so the way out is straight on.
  for(let i=0;i<30;i++)nav.move(0,0,.1,e)
  expect((p.x-next.x)*next.nx+(p.z-next.z)*next.nz).toBeLessThan(0)
  expect(Math.abs(p.y-eye-next.y)).toBeLessThan(.1)
 })
 it('shows no lift to someone away from one, or not on foot',()=>{
  const s=cars[0].stops[0]
  stand(s.x-s.nx*6,s.y,s.z-s.nz*6)
  inner.hail(e)
  expect(walkStore.getState().lift).toBeUndefined()
  stand(s.x,s.y,s.z)
  inner.inside=false
  inner.hail(e)
  expect(walkStore.getState().lift).toBeUndefined()
  const at=nav.camera.position.clone()
  inner.ride(e,1)
  expect(nav.camera.position.distanceTo(at)).toBe(0)
 })
 it.each([[true,'up'],[false,'down']] as const)('is carried %s by an escalator that runs that way',(up,_)=>{
  const b=stairs.find(b=>b.up===up)!,dx=b.bx-b.ax,dz=b.bz-b.az,length=Math.hypot(dx,dz)
  stand(b.ax+dx*.5,(b.low+b.high)/2,b.az+dz*.5,dx/length,dz/length)
  const from=nav.camera.position.clone()
  for(let i=0;i<20;i++)expect(inner.carry(e,.1)).toBe(true)
  const gone=nav.camera.position.clone().sub(from),along=(gone.x*dx+gone.z*dz)/length
  // Two seconds at half a metre a second, along the steps and with their slope.
  expect(along*(up?1:-1)).toBeGreaterThan(.9)
  expect(along*(up?1:-1)).toBeLessThan(1.1)
  expect(gone.y*(up?1:-1)).toBeGreaterThan(.2)
  inner.inside=false
  expect(inner.carry(e,.1)).toBe(false)
 })
})
