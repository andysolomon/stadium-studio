import {describe,expect,it} from 'vitest'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {solve} from '../engine/layout'
import {arc,atDistance,distanceAt,sample,shifted} from '../engine/plan'
import {bowl} from '../geometry/bowl'
import {suiteSection,suiteSupport,suiteSlab} from '../engine/suite-section'
import {Frame} from '../geometry/interiors'
import {columnAt,frame,frames} from '../geometry/structure'
import {mix,radial,Sweep} from '../geometry/surface'
import {makePreset} from '../model/presets'
import {readProject} from '../model/project'

const material=new MeshBasicMaterial({side:DoubleSide})
describe('hospitality level',()=>{
 it.each([5,6,21])('keeps the occupied suite clear of frame members after reopening preset %i',id=>{
 const p=readProject(JSON.parse(JSON.stringify(makePreset(id)))),l=solve(p),a=p.suites
 const hits:string[]=[]
 for(const z of l.zones.filter(z=>z.suites)){
 const d=z.decks[a.location],floor=shifted(d.back,d.config.rear-.76,.02),path=arc(l.plan,z.part,floor)
 const parts=frame({p,l,q:2,image:()=>undefined},z)
 const meshes=parts.map(part=>new Mesh(part.geometry,material))
 for(const r of l.interiors!.rooms[z.part]!.filter(r=>r.kind==='suite')){
 const at=atDistance(path,distanceAt(path,r.from)+r.width/2),o=sample(l.plan,z.part,at,floor)
 for(const depth of [.1,.25,.5,.75,.9])for(const y of [.3,1.6,2.1]){
 const v=radial(o,-r.width*.4,a.depth*depth,y)
 const ray=new Raycaster(new Vector3(v.x,v.y,v.z),new Vector3(-o.nz,0,o.nx),0,r.width*.8)
 if(ray.intersectObjects(meshes).length)hits.push([z.part,r.from,depth,y].join('/'))
 }
 }
 for(const x of parts)x.geometry.dispose()
 }
 expect(hits.slice(0,3)).toEqual([])
 })
 it.each([10,18,19,20,21,23,24])('measures every hospitality bay on its own glazed arc in preset %i',id=>{
 const p=makePreset(id),l=solve(p)
 for(const z of l.zones.filter(z=>z.suites)){
 const d=z.decks[p.suites.location],edge=shifted(d.back,Math.max(.1,d.config.rear-.76),.02),path=arc(l.plan,z.part,edge)
 const rooms=l.interiors!.rooms[z.part]!
 // Floors that run round the corners are shared out without a plan of their own there.
 if(!rooms&&p.suites.corners)continue
 expect(rooms.filter(r=>r.kind==='suite')).toHaveLength(z.suites)
 for(const r of rooms)expect(distanceAt(path,r.to)-distanceAt(path,r.from),z.part+' '+r.kind).toBeCloseTo(r.width,7)
 }
 })
 it.each([0,5,6,21])('keeps the counter clear and restores the rear rail on an exposed tier in preset %i',id=>{
 const p=makePreset(id)
 for(const enabled of [false,true]){
 p.suites.enabled=enabled
 const l=solve(p),d=l.zones[0].decks[p.suites.location]
 const edge=shifted(d.back,d.config.rear),at=sample(l.plan,d.part,.36,edge)
 for(const q of [1,2] as const){
 const parts=bowl({p,l,q,image:()=>undefined},d)
 const mesh=new Mesh(parts.find(x=>x.name==='Rails and portals')!.geometry,material)
 const ray=new Raycaster(new Vector3(at.x,at.y+1.1,at.z),new Vector3(0,-1,0),0,.3)
 expect(ray.intersectObject(mesh).length>0).toBe(!enabled)
 for(const x of parts)x.geometry.dispose()
 }
 }
 })
 it.each([5,6,10,21])('routes the posts between the original foot and bearing at preset %i',id=>{
 const p=makePreset(id),l=solve(p),z=l.zones[0],s=suiteSection(p,z)!,d=z.decks[s.level+1]
 const {a,b,at}=frames(l,p,d),outer=shifted(z.back,p.facade.offset-.94)
 const parts=frame({p,l,q:1,image:()=>undefined},z)
 const mesh=new Mesh(parts.find(x=>x.name==='Columns and transfers')!.geometry,material)
 for(const u of at){
 const pt=(e:typeof a)=>sample(l.plan,d.part,u,e)
 const mid=mix(pt(a),pt(b),columnAt(d)),foot={...mid,y:.08}
 const [lower,base,top,upper]=suiteSupport(l.plan,d,u,s,foot,mid,.72,outer)!
 expect(lower).toMatchObject({x:foot.x,z:foot.z})
 expect(upper).toMatchObject({x:mid.x,z:mid.z})
 expect(lower.y+.36).toBeCloseTo(pt(s.floor).y-suiteSlab,8)
 expect(upper.y-.36).toBeCloseTo(pt(s.floor).y+s.height,8)
 expect(base).toMatchObject({x:top.x,z:top.z,y:lower.y})
 expect(top.y).toBe(upper.y)
 const rear=pt(s.back)
 expect(Math.hypot(rear.x-top.x,rear.z-top.z)).toBeGreaterThan(.36)
 // Along each member, probe perpendicular to the axis in the actual frame mesh.
 const nodes=[foot,lower,base,top,upper,mid]
 for(let i=1;i<nodes.length;i++){
 const x=mix(nodes[i-1],nodes[i],.5),axis=i%2?new Vector3(1,0,0):new Vector3(0,1,0)
 const v=new Vector3(x.x,x.y,x.z).addScaledVector(axis,-.6)
 expect(new Raycaster(v,axis,0,1.2).intersectObject(mesh).length).toBeGreaterThan(0)
 }
 }
 for(const x of parts)x.geometry.dispose()
 })
 it('fits on the host glazing when the upper tier is much longer and keeps a prescribed width',()=>{
 const p=makePreset(10)
 p.suites.count=100
 p.stands.north.tiers[1].rows=90
 const l=solve(p),z=l.zones[0],s=suiteSection(p,z)!,path=arc(l.plan,z.part,s.floor)
 expect(z.suites).toBe(Math.floor((path.length-1)/p.suites.width))
 expect(z.suites).toBeLessThan(Math.floor((z.length-1)/p.suites.width))
 const r=l.interiors!.rooms.north!.find(r=>r.kind==='suite')!
 const f=new Frame(new Sweep(l.plan,z.part),s.floor,r.from,r.to,r.width,1,0,true,path)
 for(const x of [-.5,-.25,0,.25,.5]){
 const target=sample(l.plan,z.part,atDistance(path,distanceAt(path,r.from)+(x+.5)*r.width),s.floor)
 const actual=f.at(x*r.width)
 expect(actual.x).toBeCloseTo(target.x,8)
 expect(actual.z).toBeCloseTo(target.z,8)
 }
 })
 it('keeps exposed guards and does not reroute a post into an adjacent wall',()=>{
 const p=makePreset(5)
 p.suites.balcony=0
 p.stands.north.tiers[0].rear=0
 const l=solve(p),z=l.zones[0],s=suiteSection(p,z)!,d=z.decks[1]
 expect(s.protectedRear).toBe(false)
 const pt=sample(l.plan,z.part,.4,shifted(s.floor,2))
 expect(suiteSupport(l.plan,d,.4,s,{...pt,y:.08},{...pt,y:pt.y+10},.72,shifted(s.back,.2))).toBeUndefined()
 })
})
