import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {describe,expect,it} from 'vitest'
import {inspectSoffit} from '../../scripts/terrace-edges'
import {cornerFlight} from '../engine/corner-flight'
import {findDeck,solve} from '../engine/layout'
import {atDistance,sample,shifted} from '../engine/plan'
import {bowl} from '../geometry/bowl'
import {makePreset} from '../model/presets'
import {readProject} from '../model/project'

describe('corner row correspondence',()=>{
 it.each([
 [5,0,15,43190],[6,2,15,71008],[8,2,15,97006],[11,0,13,17884],[22,0,5,87262]
 ])('joins both sides of preset %i tier %i at row %i after reopening', (id,level,index,count)=>{
 const p=readProject(JSON.parse(JSON.stringify(makePreset(id)))),l=solve(p)
 expect(l.total).toBe(count)
 const corner=findDeck(l,'ne:'+level)!
 for(const j of [index-1,index,index+1]){
 const r=corner.rows[j]
 for(const [t,side] of [[0,'north'],[1,'east']] as const){
 const neighbour=findDeck(l,side+':'+level)!.rows[j]
 const a=sample(l.plan,corner.part,t,r.front),b=sample(l.plan,side,1-t,neighbour.front)
 expect(a.y).toBeCloseTo(b.y,10)
 expect(a.x).toBeCloseTo(b.x,10)
 expect(a.z).toBeCloseTo(b.z,10)
 }
 }
 })
 it('keeps each side’s actual row fronts for every supported equal row count',()=>{
 const p=makePreset(),left=p.stands.north.tiers[0],right=p.stands.east.tiers[0]
 Object.assign(left,{rise:.32,depth:.84,rake:'Manual'})
 Object.assign(right,{elevation:2,rake:'Sightline',landing:15,crossAisle:1.4})
 for(let n=1;n<=100;n++){
 left.rows=right.rows=n
 const l=solve(p,false),corner=findDeck(l,'ne:0')!,a=findDeck(l,'north:0')!,b=findDeck(l,'east:0')!
 expect(corner.rows.map(r=>r.front),n+' rows').toEqual(a.rows.map((r,j)=>({
 d0:r.front.d0,y0:r.front.y0,d1:b.rows[j].front.d0,y1:b.rows[j].front.y0
 })))
 expect(corner.back).toEqual({d0:a.back.d0,d1:b.back.d0,y0:a.back.y0,y1:b.back.y0})
 }
 })
 it('keeps fractional depth on the longer side and the exact level at shared breaks',()=>{
 const p=makePreset()
 p.stands.north.tiers[0].rows=26
 p.stands.east.tiers[0].rows=39
 const l=solve(p,false),corner=findDeck(l,'ne:0')!,east=findDeck(l,'east:0')!,north=findDeck(l,'north:0')!
 expect(corner.rows).toHaveLength(26)
 for(const r of corner.rows){
 const j=r.index*1.5,other=east.rows[Math.floor(j)]
 expect(r.front.y0).toBe(north.rows[r.index].front.y0)
 expect(r.front.y1).toBe(other.front.y0)
 expect(r.front.d1).toBeCloseTo(Number.isInteger(j)?other.front.d0:other.mid.d0,10)
 }
 expect(corner.back.d1).toBe(east.back.d0)
 })
})

describe('stepped deck undersides',()=>{
 it.each([
 [18,'ne:0',1],[19,'ne:2',2],[20,'sw:2',12],[21,'ne:3',20],[22,'ne:0',28]
 ] as const)('shares oppositely wound edges in preset %i at %s row %i',(id,key,row)=>{
 const p=makePreset(id),l=solve(p),deck=findDeck(l,key)!
 expect(deck.rows[row-1].holes).toHaveLength(0)
 expect(deck.rows[row].holes).toHaveLength(0)
 const parts=bowl({p,l,q:2,image:()=>undefined},deck)
 const mesh=parts.find(x=>x.name==='Stepped deck')!.geometry
 const {checked,failures}=inspectSoffit(l.plan,deck,mesh)
 expect(checked).toBeGreaterThan(0)
 expect(failures.find(f=>f.row===row)).toBeUndefined()
 expect(failures.slice(0,3)).toEqual([])
 })
 it.each([0,1,2] as const)('retains the slab beside a portal and leaves its opening clear at detail %i',q=>{
 const p=makePreset(),t=p.stands.north.tiers[0]
 Object.assign(t,{crossAisle:1.3,landing:12,portalRow:15,portals:3})
 const l=solve(p),d=findDeck(l,'north:0')!
 const row=d.rows[12],portal=row.holes.find(h=>h.kind==='portal')!
 expect(row.landing).toBe(1.3)
 const mesh=bowl({p,l,q,image:()=>undefined},d).find(x=>x.name==='Stepped deck')!.geometry
 const {checked,failures}=inspectSoffit(l.plan,d,mesh)
 expect(checked).toBeGreaterThan(0)
 expect(checked).toBeLessThan(d.rows.length-1)
 expect(failures.slice(0,3)).toEqual([])
 const shell=new Mesh(mesh,new MeshBasicMaterial({side:DoubleSide}))
 for(const edge of [row.mid,shifted(row.front,-row.landing/2)]){
 const hits=(distance:number)=>{
 const a=sample(l.plan,d.part,atDistance(row.path,distance),edge)
 return new Raycaster(new Vector3(a.x,a.y+.05,a.z),new Vector3(0,-1,0),0,1).intersectObject(shell)
 }
 expect(hits((portal.start+portal.end)/2)).toHaveLength(0)
 for(const side of [portal.start-.5,portal.end+.5]){
 const slab=hits(side)
 expect(slab[0].distance).toBeCloseTo(.05,5)
 expect(slab.at(-1)!.distance).toBeGreaterThan(t.thickness)
 }
 }
 shell.material.dispose()
 })
})

describe('intermediate aisle steps',()=>{
 it.each([
 [18,'se:0',0],[19,'ne:2',1],[20,'sw:2',11],[20,'nw:2',11],[21,'ne:3',19],[22,'ne:0',75]
 ] as const)('splits the local rise on both sides of each aisle in preset %i at %s row %i',(id,key,j)=>{
 const p=makePreset(id),l=solve(p),deck=findDeck(l,key)!,r=deck.rows[j],next=deck.rows[j+1]
 const flight=cornerFlight(l,deck)
 const cell=r.path.length/deck.config.sections,half=Math.min(deck.config.aisle,cell*.64)/2
 expect(r.holes).toHaveLength(0)
 for(const q of [1,2] as const){
 const parts=bowl({p,l,q,image:()=>undefined},deck)
 const points=(name:string)=>{
 const v=parts.find(x=>x.name===name)!.geometry.getAttribute('position')
 return new Set(Array.from({length:v.count},(_,i)=>[v.getX(i),v.getY(i),v.getZ(i)].join(',')))
 }
 const shell=points('Stepped deck'),trim=q===2?points('Rails and portals'):undefined
 for(let k=0;k<=deck.config.sections;k++)for(const offset of [-half,half]){
 // The longer stand owns the shared stair. Its complete profile is checked in corner-flight.test.ts.
 if(flight&&k===flight.end*deck.config.sections)continue
 const t=atDistance(r.path,k*cell+offset)
 const low=sample(l.plan,deck.part,t,r.front),high=sample(l.plan,deck.part,t,next.front)
 const y=(low.y+high.y)/2
 for(const edge of [r.mid,r.back]){
 const {x,z}=sample(l.plan,deck.part,t,edge)
 const vertex=(height:number)=>[x,height,z].map(Math.fround).join(',')
 expect(shell.has(vertex(y)),key+' at '+t+' should pass through '+y).toBe(true)
 if(trim&&edge===r.mid){
 // The surveyed wall can clamp the whole paint strip to a line. Only require a marking on retained tread.
 const paint=sample(l.plan,deck.part,t,shifted(edge,.055))
 if(Math.hypot(paint.x-x,paint.z-z)>1e-6)expect(trim.has(vertex(y+.005))).toBe(true)
 }
 }
 }
 }
 })
})
