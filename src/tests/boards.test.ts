import {describe,expect,it} from 'vitest'
import {makePreset,templates,vary} from '../model/presets'
import {boardPlaces,hungBoards,isHung,readProject,segments,standBoards,type Board,type Project,type Segment} from '../model/project'
import {enclosed,solve} from '../engine/layout'
import {equipment} from '../geometry/equipment'
import type {Part} from '../geometry/types'

// Pictures are painted in a browser. Here every pen stroke goes nowhere.
const pen:any=new Proxy({},{get:(_,key)=>key==='measureText'?()=>({width:1}):key==='canvas'?{width:1,height:1}:()=>pen,set:()=>true})
if(typeof document==='undefined')(globalThis as {document?:unknown}).document={createElement:()=>({width:0,height:0,getContext:()=>pen})}

type P3=[number,number,number]
const isScreen=(x:Part)=>x.name==='Video display'||x.name==='Lamp scoreboard'
/** Every panel of every screen: its corners, which way it faces, and the part of a picture on it. */
const panels=(parts:Part[])=>parts.filter(isScreen).flatMap(({geometry:g})=>{
 const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv
 return Array.from({length:p.count/4},(_,i)=>({
  at:[0,1,2,3].map(j=>[p.getX(i*4+j),p.getY(i*4+j),p.getZ(i*4+j)] as P3),
  facing:[n.getX(i*4),n.getY(i*4),n.getZ(i*4)] as P3,u:[uv.getX(i*4),uv.getX(i*4+1)],
 }))
})
function draw(i:number,board:Board,more:Partial<Project['equipment']>={},change?:(p:Project)=>void){
 const p=makePreset(i);delete p.equipment.boardSize;delete p.equipment.boardPlaces
 Object.assign(p.equipment,{board,...more});change?.(p)
 const l=solve(p),parts=equipment({p,l,q:1,image:()=>undefined})
 return{p,l,parts,screens:panels(parts)}
}
const ys=(s:ReturnType<typeof panels>)=>s.flatMap(x=>x.at.map(a=>a[1]))

describe('scoreboards in a project file',()=>{
 it('opens a file from before boards had a size or a place, and puts its board where it was',()=>{
  const raw=JSON.parse(JSON.stringify(makePreset()))
  delete raw.equipment.boardSize;delete raw.equipment.boardPlaces
  for(const board of ['None','End board','Corner','Center hung','Cylinder','Halo','Traditional','Freestanding'] as const){
   raw.equipment.board=board
   expect(readProject(raw).equipment.board).toBe(board)
   expect(boardPlaces(readProject(raw).equipment)).toEqual([board==='Corner'?'ne':'east'])
  }
 })
 it('refuses a place that does not exist, no place at all, and a size out of range',()=>{
  for(const [key,value] of [['boardPlaces',['middle']],['boardPlaces',[]],['boardSize',9]] as const){
   const raw=JSON.parse(JSON.stringify(makePreset()));raw.equipment[key]=value
   expect(()=>readProject(raw)).toThrow(key)
  }
 })
})
describe('scoreboard designs',()=>{
 it('draws every design differently',()=>{
  const seen=new Map<string,Board>()
  for(const board of [...hungBoards,...standBoards]){
   // A corner board is an end board in the corner, and a freestanding one differs only on open ground.
   if(board==='Corner'||board==='Freestanding')continue
   const key=JSON.stringify(draw(11,board).screens.map(s=>s.at.map(a=>a.map(v=>v.toFixed(2)))))
   expect(seen.get(key),board).toBeUndefined();seen.set(key,board)
  }
 })
 it('never shows a picture in a mirror',()=>{
  for(const board of [...hungBoards,...standBoards])for(const {at:[a,b,,d],facing:f,u} of draw(11,board).screens){
   expect(u[1]).toBeGreaterThan(u[0])
   // Someone in front of the panel has its start on their left: the way it runs, up, and the way it faces are a right-handed set.
   const x=b.map((v,k)=>v-a[k]),y=d.map((v,k)=>v-a[k])
   expect((x[1]*y[2]-x[2]*y[1])*f[0]+(x[2]*y[0]-x[0]*y[2])*f[1]+(x[0]*y[1]-x[1]*y[0])*f[2],board).toBeGreaterThan(0)
  }
 })
 it('runs one picture on from each panel of a round or bent board to the next',()=>{
  for(const board of ['Cylinder','Stacked','Wraparound','Halo','Oval ring','Panorama'] as const){
   const all=draw(11,board).screens;let joints=0
   for(const s of all)for(const o of all){
    if(s===o||Math.hypot(...s.at[1].map((v,i)=>v-o.at[0][i]))>.02||s.facing[0]*o.facing[0]+s.facing[2]*o.facing[2]<.5)continue
    // A picture may end where the next begins.
    const jump=Math.abs(s.u[1]-o.u[0]);joints++
    expect(Math.min(jump,Math.abs(jump-1)),board).toBeLessThan(.001)
   }
   expect(joints,board).toBeGreaterThan(board==='Panorama'?1:board==='Wraparound'?50:60)
  }
 })
 it.each([...hungBoards,...standBoards])('%s grows with its size',board=>{
  const area=(boardSize?:number)=>draw(isHung(board)?9:0,board,boardSize?{boardSize}:{}).screens.reduce((n,{at:[a,b,c]})=>n+Math.hypot(b[0]-a[0],b[2]-a[2])*Math.hypot(...c.map((v,i)=>v-b[i])),0)
  expect(area()).toBeCloseTo(area(1));expect(area(.5)).toBeLessThan(area(1)*.8);expect(area(2)).toBeGreaterThan(area(1)*1.02)
 })
 // Open, open at one end, whole roof, oculus, a school, surveyed venues with and without a roof, and a retractable roof.
 const venues=[0,1,3,4,7,9,11,13,16,18,19,23,24]
 it.each(standBoards)('%s stands at every place in every kind of venue, facing the field',board=>{
  for(const i of venues)for(const boardSize of [.5,3]){
   const places=[...segments],{l,screens,parts}=draw(i,board,{boardSize,boardPlaces:places}),name=templates[i].name
   expect(screens.length,name).toBeGreaterThanOrEqual(8)
   expect(Math.min(...ys(screens)),name).toBeGreaterThan(1)
   for(const s of screens)for(const v of s.at.flat())expect(Number.isFinite(v)).toBe(true)
   expect(screens.every(({at,facing:f})=>{const x=(at[0][0]+at[2][0])/2,z=(at[0][2]+at[2][2])/2;return x*f[0]+z*f[2]<0}),name).toBe(true)
   expect(parts.every(x=>x.geometry.attributes.position.array.every(Number.isFinite)),name).toBe(true)
   expect(l.warnings).toEqual(solve(makePreset(i)).warnings)
  }
 })
 it('leaves the far side of the field in view from the last row, under a board at a roofed stand',()=>{
  for(const i of [0,5,6,10])for(const board of standBoards)for(const boardSize of [1,3]){
   const {l,screens}=draw(i,board,{boardSize,boardPlaces:['east']}),z=l.zones.find(z=>z.part==='east')!
   const eye=z.height+1.2,back=-(l.plan.a+z.back.d0)
   for(const {at} of screens)for(const [,y,zz] of at){
    if(zz<back)continue
    expect(y,`${templates[i].name} ${board} ${boardSize}`).toBeGreaterThan(eye*(l.plan.a-zz)/(l.plan.a-back)-.3)
   }
  }
 })
 it.each(hungBoards)('%s hangs between the field and the roof at any size, and only where there is a roof',board=>{
  for(const i of [9,11,12,21,23,24])for(const boardSize of [.5,1,3]){
   const {l,screens}=draw(i,board,{boardSize}),name=templates[i].name+' '+boardSize
   expect(screens.length,name).toBeGreaterThanOrEqual(4)
   expect(Math.min(...ys(screens)),name).toBeGreaterThan(4.5)
   expect(Math.max(...ys(screens)),name).toBeLessThan(l.roofY)
   // From the last row beside the field, its far side is in view under the board.
   const {b}=l.plan,eye=l.maxSeatY+1.2
   for(const {at} of screens)for(const [x,y] of at)expect(y,name).toBeGreaterThan(eye*(b+Math.min(Math.abs(x),b*.8))/(2*b+l.maxDepth)-.3)
  }
  const open=draw(0,board)
  expect(open.screens).toEqual([]);expect(open.l.warnings.join()).toContain('needs an overhead roof')
 })
 it('keeps boards at neighbouring places out of each other',()=>{
  const side=(a:P3,b:P3,c:P3)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
  for(const i of [0,1,3,4,5,7,9,10,13,16,18,19])for(const board of standBoards)for(const boardSize of [1,3]){
   const {screens}=draw(i,board,{boardSize,boardPlaces:[...segments]})
   for(const [j,s] of screens.entries())for(const o of screens.slice(j+1)){
    // Seen from above, one runs through the other, and they are at the same height.
    const [a,b]=s.at,[c,d]=o.at
    // The cabinets of one bent board meet at their edges.
    if([[b,c],[a,d]].some(([x,y])=>Math.hypot(x[0]-y[0],x[2]-y[2])<1))continue
    if(Math.min(s.at[2][1],o.at[2][1])<Math.max(a[1],c[1]))continue
    const across=side(a,b,c)*side(a,b,d)<-1e-3&&side(c,d,a)*side(c,d,b)<-1e-3
    expect(across,`${templates[i].name} ${board} ${boardSize}`).toBe(false)
   }
  }
 })
 it('draws one board for each place, once',()=>{
  const count=(places:Segment[])=>draw(0,'End board',{boardPlaces:places}).screens.length
  expect(count(['east'])).toBe(1);expect(count(['east','west','ne'])).toBe(3);expect(count(['east','east'])).toBe(1)
 })
})
describe('scoreboards of the built-in and generated venues',()=>{
 it('gives the presets many designs, each of which can be seen',()=>{
  const used=new Set<Board>()
  templates.forEach((t,i)=>{
   const p=makePreset(i),{board}=p.equipment;used.add(board)
   if(board!=='None')expect(panels(equipment({p,l:solve(p),q:1,image:()=>undefined})).length,t.name).toBeGreaterThan(0)
  })
  expect(used.size).toBeGreaterThan(10)
 })
 it('gives a stand with hardly any straight a board of a proper size',()=>{
  for(const board of ['End board','Panorama','Triptych','Marquee'] as const){
   const at=draw(8,board).screens.flatMap(s=>s.at.map(a=>a[0]))
   expect(Math.max(...at)-Math.min(...at),board).toBeGreaterThan(14)
  }
 })
 it('varies the board with the architecture, and never leaves one without the roof it hangs from',()=>{
  const used=new Set<string>()
  for(let seed=1;seed<60;seed++)for(const scope of ['All','Architecture','Roof'] as const){
   const p=makePreset(11);vary(p,scope,seed*7919)
   expect(isHung(p.equipment.board)&&!enclosed(p)).toBe(false)
   used.add(p.equipment.board+p.equipment.boardPlaces);readProject(JSON.parse(JSON.stringify(p)))
  }
  expect(used.size).toBeGreaterThan(20)
  const none=makePreset(18);vary(none,'All',5);expect(none.equipment.board).toBe('None')
 })
})
