import {readFileSync} from 'node:fs'
import {describe,expect,it} from 'vitest'
import {cityNames,neighborhoods,type Project} from '../model/project'
import {makePreset} from '../model/presets'
import {solve} from '../engine/layout'
import {type Context,type Detail,type Part} from '../geometry/types'
import {V} from '../geometry/surface'
import {blankStats,mappedSite,outside,reserve,transform} from '../site/map'
import {generatedSite} from '../site/illustrative'
import {importMap,centerText,siteKey,siteWith,mapName,type MapData} from '../site/data'
import {defaultWorld,worldSchema} from '../model/world'
import {presetNames,randomWorld,recipeFor,worldOf} from '../site/recipes'
import {planWorld} from '../site/plan'
import {area,inside} from '../site/poly'

const context=(p:Project,q:Detail=1):Context=>({p,l:solve(p),q,image:()=>undefined})
const trisOf=(parts:Part[])=>parts.reduce((s,p)=>s+p.geometry.index!.count/3,0)
function check(parts:Part[]){
 expect(parts.length).toBeGreaterThan(0)
 for(const {geometry:g,name} of parts){
  const a=g.attributes
  const count=a.position.count
  expect(count,name).toBeGreaterThan(2)
  expect(a.normal.count).toBe(count);expect(a.color.count).toBe(count);expect(a.uv.count).toBe(count)
  for(const attr of Object.values(a))expect(attr.array.every(Number.isFinite),name).toBe(true)
  expect(g.index!.array.every(i=>i>=0&&i<count),name).toBe(true)
  expect(g.index!.count%3).toBe(0)
  g.dispose()
 }
}
describe('site projection and clearance',()=>{
 it('centers on the chosen spot and preserves distance for compass rotations',()=>{
 const map:MapData={center:[-122.4,47.6],buildings:[],roads:[],water:[],green:[],radius:1260,release:'fixture'}
 const offset={...makePreset().site,east:300,south:-200}
 expect(centerText(map,offset)).toMatch(/^47\.6018° N\s+122\.3960° W$/)
 for(let i=0;i<360;i+=15){
 const project=transform({...offset,rotation:i})
 const [x,z]=project([310,-190])
 const a=i*Math.PI/180
 expect(-z*Math.cos(a)-x*Math.sin(a)).toBeCloseTo(10)
 expect(x*Math.cos(a)-z*Math.sin(a)).toBeCloseTo(10)
 expect(Math.hypot(x,z)).toBeCloseTo(Math.sqrt(200))
 }
 })
 it('cuts out road segments crossing a stadium lot and preserves surrounding roads',()=>{
 const c=context(makePreset(16)),r=reserve(c)
 const a=V(-600,0,0),b=V(600,0,0)
 const cuts=outside(a,b,r,2)
 expect(cuts).toHaveLength(2)
 expect(cuts[0][1].x).toBeCloseTo(r.x0-2)
 expect(cuts[1][0].x).toBeCloseTo(r.x1+2)
 expect(outside(V(-3,0,0),V(3,0,0),r,3)).toEqual([])
 expect(outside(V(-3,0,920),V(3,0,920),r,3)).toHaveLength(1)
 })
 it.each(cityNames)('loads %s offline and clears the stadium footprint',name=>{
 const data:MapData=JSON.parse(readFileSync('public/context/'+mapName(name)+'.json','utf8'))
 const c=context(makePreset()),site=siteWith(name,c.p.site),stats=blankStats()
 expect(data.radius).toBe(1260)
 expect(data.center[0]).toBeLessThan(-70)
 check(mappedSite(c,site,data,stats))
 expect(stats.buildings).toBeGreaterThan(100)
 expect(stats.omitted).toBeGreaterThan(0)
 expect(stats.estimated).toBeLessThan(stats.buildings)
 expect(stats.roads).toBeGreaterThan(50)
 })
 it.each(neighborhoods.filter(k=>k!=='Studio'))('builds valid %s geometry for a school venue',name=>{
  const c=context(makePreset(17))
  check(generatedSite(c,siteWith(name,c.p.site),blankStats()))
 })
 it('covers all presets and respects procedural planner invariants, bridges, water and keep clearance',()=>{
  expect([...presetNames].sort()).toEqual(neighborhoods.filter(k=>k!=='Studio').sort())
  const c=context(makePreset(17)),r=reserve(c)
  const keep={x0:r.x0,x1:r.x1,z0:r.z0,z1:r.z1}
  const cases=[...presetNames.map(k=>({name:k,world:recipeFor(k),seed:4255})),...Array.from({length:20},(_,i)=>({name:'random-'+i,world:randomWorld(1000+i),seed:1000+i}))]
  for(const item of cases){
   expect(worldSchema.safeParse(item.world).success,item.name).toBe(true)
   const plan=planWorld({world:item.world,seed:item.seed,density:.65,scale:1,extent:900,keep})
   expect(plan.roads.length,item.name).toBeGreaterThan(0)
   expect(plan.stats.buildings,item.name).toBe(plan.buildings.length)
   expect(inside(plan.plaza,(keep.x0+keep.x1)/2,(keep.z0+keep.z1)/2),item.name).toBe(true)
   for(const cell of plan.cells){
    expect(cell.pts.length,item.name).toBeGreaterThanOrEqual(3)
    expect(area(cell.pts),item.name).toBeGreaterThan(1)
    for(const pt of cell.pts)expect(Number.isFinite(pt.x)&&Number.isFinite(pt.z),item.name).toBe(true)
   }
   for(const b of plan.buildings){
    expect(b.pts.length,item.name).toBeGreaterThanOrEqual(3)
    expect(area(b.pts),item.name).toBeGreaterThan(1)
    for(const pt of b.pts){
     expect(Number.isFinite(pt.x)&&Number.isFinite(pt.z),item.name).toBe(true)
     const inKeep=pt.x>keep.x0&&pt.x<keep.x1&&pt.z>keep.z0&&pt.z<keep.z1
     expect(inKeep,item.name).toBe(false)
    }
   }
  }
  const river=planWorld({world:recipeFor('Riverside'),seed:4255,density:.65,scale:1,extent:900,keep})
  expect(river.cells.some(x=>x.use==='water')).toBe(true)
  expect(river.sea).toBeUndefined()
  expect(river.roads.some(x=>x.bridge)).toBe(true)
  const canal=planWorld({world:recipeFor('Canal city'),seed:4255,density:.65,scale:1,extent:900,keep})
  expect(canal.roads.some(x=>x.kind==='canal')).toBe(true)
  expect(canal.roads.some(x=>x.bridge)).toBe(true)
  const coast=planWorld({world:recipeFor('Waterfront'),seed:4255,density:.65,scale:1,extent:900,keep})
  expect(coast.sea).toBeDefined()
  const radial=planWorld({world:recipeFor('Garden city'),seed:4255,density:.65,scale:1,extent:900,keep})
  expect(radial.radial).toBe(true)
  const ind=planWorld({world:recipeFor('Industrial'),seed:4255,density:.65,scale:1,extent:900,keep})
  expect(ind.roads.some(x=>x.kind==='rail')).toBe(true)
 })
 it('distinguishes recipes, respects quality budgets, and changes cache keys on world edits',()=>{
  const willow=makePreset(17),big=makePreset(0)
  expect(generatedSite(context(willow,1),siteWith('Studio',willow.site),blankStats())).toEqual([])
  const dt=generatedSite(context(willow,1),siteWith('Downtown',willow.site),blankStats())
  const cc=generatedSite(context(willow,1),siteWith('Canal city',willow.site),blankStats())
  const md=generatedSite(context(willow,1),siteWith('Meadow',willow.site),blankStats())
  expect(trisOf(dt)).not.toBe(trisOf(cc))
  expect(cc.some(p=>p.finish==='water')).toBe(true)
  expect(md.some(p=>p.finish==='water')).toBe(false)
  check(dt);check(cc);check(md)

  for(const [q,cap] of [[0,35000],[1,120000],[2,240000]] as [Detail,number][]){
   const parts=generatedSite(context(big,q),siteWith('Downtown',big.site),blankStats())
   expect(parts.length).toBeLessThanOrEqual(16)
   expect(trisOf(parts)).toBeLessThanOrEqual(cap)
   check(parts)
  }
  const genA={...siteWith('Generated',willow.site),world:{...defaultWorld,streets:'Grid' as const}}
  const genB={...genA,world:{...defaultWorld,streets:'Radial' as const}}
  expect(siteKey(genA)).not.toBe(siteKey(genB))
  expect(worldOf(genB).streets).toBe('Radial')
  expect(siteWith('Downtown',genB).world).toBeUndefined()
  check(generatedSite(context(willow,1),genB,blankStats()))
 })
})
describe('custom GeoJSON',()=>{
 const polygon=[[[0,0],[.0007,0],[.0007,.0005],[0,.0005],[0,0]]]
 const line=[[-.002,0],[.004,.002]]
 const feature=(type:string,coordinates:unknown,properties={})=>({type:'Feature',geometry:{type,coordinates},properties})
 const parse=(...features:unknown[])=>importMap(JSON.stringify({type:'FeatureCollection',features}))
 it('parses heights, floors, water, greenspace and road widths',()=>{
 const m=parse(feature('MultiLineString',[line],{width:8}),feature('Polygon',polygon,{height:'12 m'}),feature('MultiPolygon',[polygon],{'building:levels':5}),feature('Polygon',polygon,{natural:'water'}),feature('Polygon',polygon,{leisure:'park'}))
 expect(m.buildings.map(([height])=>height)).toEqual([12,17])
 expect(m.water.length).toBe(1);expect(m.green.length).toBe(1)
 expect(m.roads[0][0]).toBe(8)
 expect(m.center).toEqual([.001,.001])
 })
 it('rejects invalid, out-of-range and excessively detailed areas',()=>{
 expect(()=>importMap('abc')).toThrow('valid GeoJSON')
 expect(()=>importMap(' '.repeat(4000001))).toThrow('4 MB')
 expect(()=>parse(feature('Polygon',[[[240,36],[240,37],[240,38]]]))).toThrow('longitude')
 expect(()=>parse(feature('LineString',[[1,1],[2,2]]))).toThrow('8 km')
 expect(()=>parse(feature('LineString',Array.from({length:7201},()=>[1,1])))).toThrow('7,200')
 expect(()=>parse(...Array.from({length:12001},()=>null))).toThrow('12,000')
 })
})
