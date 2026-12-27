import {describe,expect,it} from 'vitest'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {findDeck,intervals,solve,type Deck,type Layout,type Row} from '../engine/layout'
import {cornerFlight} from '../engine/corner-flight'
import {atDistance,bowlFloor,distanceAt,sample,shifted} from '../engine/plan'
import {frame} from '../geometry/structure'
import {bowl} from '../geometry/bowl'
import {makePreset} from '../model/presets'
import {readProject,type Project} from '../model/project'
import {applyForm,clearRoof,starterForm,starters} from '../engine/reshape'

function surface(p:Project,l:Layout,d:Deck,q:0|1|2){
 const parts=bowl({p,l,q,image:()=>undefined},d)
 const mesh=new Mesh(parts.find(x=>x.name==='Stepped deck')!.geometry,new MeshBasicMaterial({side:DoubleSide}))
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
 return (x:number,z:number)=>{
 ray.ray.origin.set(x,l.height+20,z)
 return ray.intersectObject(mesh)[0]?.point.y??NaN
 }
}

const open=(r:Row,t:number)=>intervals(r).some(([u,v])=>u<=t&&v>=t)
// Compare actual walking surfaces on either side, away from the vertical faces.
// Points where an opening takes the tread on either bank, and corner rows behind
// the flight, are skipped. Returns how many were compared.
function compare(p:Project,key:string,q:0|1|2){
 const l=solve(p),corner=findDeck(l,key)!,info=l.plan.parts.find(x=>x.key===corner.part)!
 const a=findDeck(l,info.left+':'+corner.level)!,b=findDeck(l,info.right+':'+corner.level)!
 const stand=a.rows.length>b.rows.length?a:b,left=stand===a
 const flight=cornerFlight(l,corner)!
 expect(flight.end).toBe(left?0:1)
 const stair=surface(p,l,corner,q),side=surface(p,l,stand,q)
 const mismatches=[],at=left?.0005:.9995
 let pairs=0
 for(const r of stand.rows){
 const t=atDistance(r.path,left?r.path.length-.08:.08)
 for(const f of [.25,.75,...(r.landing?[-r.landing/(2*stand.config.depth)]:[])]){
 const d=r.front.d0+f*stand.config.depth,e={d0:d,d1:d,y0:0,y1:0}
 const row=corner.rows.find(x=>d<(left?x.back.d0:x.back.d1))
 if(!row||row.index>flight.last||!open(row,at)||!open(r,t))continue
 pairs++
 const outer=sample(l.plan,stand.part,t,e)
 const inner=sample(l.plan,corner.part,at,e)
 const y=side(outer.x,outer.z),other=stair(inner.x,inner.z)
 if(!Number.isFinite(y)||!Number.isFinite(other)||Math.abs(y-other)>.001)mismatches.push({row:r.index,f,y,other})
 }
 }
 expect(mismatches.slice(0,3),key+' at detail '+q).toEqual([])
 return pairs
}
const drawn=(name:string)=>{const p=makePreset();applyForm(p,starterForm(name,bowlFloor(p)));p.roof.kind='Freeform';clearRoof(p);return p}
const edited=(id:number,side:'north'|'east',rows:number)=>{const p=makePreset(id);p.stands[side].tiers[2].rows=rows;return p}

describe('joining the aisle to a longer stand',()=>{
 const joins=[19,20].flatMap(id=>{
 const l=solve(makePreset(id))
 return l.decks.filter(d=>{
 const part=l.plan.parts.find(x=>x.key===d.part)!
 return part.corner&&findDeck(l,part.left+':'+d.level)!.rows.length!==findDeck(l,part.right+':'+d.level)!.rows.length
 }).map(d=>[id,d.key] as const)
 })
 it.each(joins)('aligns every tread after reopening preset %i at %s',(id,key)=>{
 const p=readProject(JSON.parse(JSON.stringify(makePreset(id))))
 for(const q of [2,1,0] as const)compare(p,key,q)
 })

 it.each(['Rounded','Diagonal','Square'] as const)('continues across a trimmed %s corner with separate cross aisles',type=>{
 const p=makePreset()
 p.stands.north.end=2
 p.stands.east.start=1
 p.corners.ne.type=type
 for(const rows of [17,39]){
 Object.assign(p.stands.north.tiers[0],{rows,landing:9,crossAisle:1.3})
 Object.assign(p.stands.east.tiers[0],{rows:26,landing:12,crossAisle:1.7})
 compare(p,'ne:0',2)
 }
 })
 it('keeps the entire return inside the half aisle and retains the stand nosings',()=>{
 expect(joins).toHaveLength(14)
 for(const [id,key] of joins){
 const p=makePreset(id),l=solve(p),d=findDeck(l,key)!,{end,inner,rows}=cornerFlight(l,d)!
 for(const r of d.rows){
 const width=Math.abs(distanceAt(r.path,inner)-end*r.path.length)
 expect(width).toBeGreaterThan(0)
 expect(width).toBeLessThanOrEqual(Math.min(d.config.aisle/2,r.path.length/d.config.sections*.32)+1e-8)
 for(const s of r.spans)expect(end?r.path.length-s.end:s.start).toBeGreaterThanOrEqual(width-1e-8)
 }
 const parts=bowl({p,l,q:2,image:()=>undefined},d)
 const v=parts.find(x=>x.name==='Rails and portals')!.geometry.getAttribute('position')
 const trim=new Set(Array.from({length:v.count},(_,i)=>[v.getX(i),v.getY(i),v.getZ(i)].join(',')))
 for(const r of rows.slice(0,-1)){
 const next=rows[r.index+1]
 if(next.landing||next.front.y0-r.front.y0<.2)continue
 const {x,z}=sample(l.plan,d.part,end,r.mid)
 expect(trim.has([x,(r.front.y0+next.front.y0)/2+.005,z].map(Math.fround).join(',')),key+' row '+r.index).toBe(true)
 }
 }
 })
 it.each([[19,'ne:1'],[19,'se:1'],[20,'sw:2'],[20,'nw:2']] as const)('supports the rear landing and exposed guard on preset %i at %s',(id,key)=>{
 const p=makePreset(id),l=solve(p),d=findDeck(l,key)!,flight=cornerFlight(l,d)!
 const ctx={p,l,q:2 as const,image:()=>undefined}
 const landing=frame(ctx,l.zones.find(z=>z.part===d.part)!).find(x=>x.level===d.level)!
 // Test the original landing in place. A continuous suite wall owns the edge
 // while it is present, so check the standalone guard on the exposed tier.
 const exposed=makePreset(id)
 if(exposed.suites.location===d.level)exposed.suites.enabled=false
 const open=solve(exposed),tier=findDeck(open,key)!
 const trim=bowl({...ctx,p:exposed,l:open},tier).find(x=>x.name==='Rails and portals')!
 const height=flight.rows.at(-1)!.back.y0
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
 for(const [part,depth,y] of [[landing,d.config.rear/2,height],[trim,d.config.rear,height+1.12+.03]] as const){
 const mesh=new Mesh(part.geometry,new MeshBasicMaterial({side:DoubleSide}))
 const a=sample(l.plan,d.part,(flight.end+flight.inner)/2,shifted(d.back,depth))
 ray.ray.origin.set(a.x,y+.1,a.z)
 expect(ray.intersectObject(mesh)[0]?.point.y,part.name).toBeCloseTo(y,4)
 mesh.material.dispose()
 }
 })
 it.each([
 ['Arrowhead with 54 rows north',()=>edited(18,'north',54),['ne:2','nw:2']],
 ['Hard Rock with 34 rows east',()=>edited(19,'east',34),['ne:2','se:2']],
 ...starters.map(name=>['the '+name+' starter',()=>drawn(name),['ne:1','se:1','sw:1','nw:1']] as const),
 ] as const)('runs the stair up to the first rim cut at %s',(_,make,keys)=>{
 const p=readProject(JSON.parse(JSON.stringify(make()))),l=solve(p)
 for(const key of keys){
 const d=findDeck(l,key)!,flight=cornerFlight(l,d)!
 expect(flight.last,key).toBeLessThan(d.rows.length-1)
 // The rows behind the flight keep a floor in the strip wherever they are open.
 const t=flight.end?.9995:.0005,stair=surface(p,l,d,2)
 for(const r of d.rows.slice(flight.last+1).filter(r=>open(r,t))){
 const a=sample(l.plan,d.part,t,r.mid)
 expect(stair(a.x,a.z),key+' row '+r.index).toBeGreaterThan(r.front.y0-1e-3)
 }
 expect(compare(p,key,2),key).toBeGreaterThan(0)
 }
 })
 it.each(['players','portal','cut'] as const)('stops before a %s opening on either side and never bridges it',kind=>{
 const p=makePreset()
 p.stands.east.tiers[0].rows=p.stands.north.tiers[0].rows+4
 const l=solve(p),corner=findDeck(l,'ne:0')!
 expect(cornerFlight(l,corner)!.last).toBe(corner.rows.length-1)
 const row=corner.rows[3],a=sample(l.plan,corner.part,atDistance(row.path,row.path.length-.06),row.mid)
 const was=surface(p,l,corner,2)(a.x,a.z)
 expect(was).toBeCloseTo(row.front.y0,0)
 for(const d of [corner,findDeck(l,'east:0')!]){
 const row=d.rows[3],start=d===corner?row.path.length-.12:0
 row.holes.push({start,end:start+.12,section:0,kind})
 const flight=cornerFlight(l,corner)!
 // The corner row that holds the start of the opening is the last the stair takes.
 const at=row.front.d0-row.landing
 expect(flight.last,d.key).toBe(d===corner?2:corner.rows.findLastIndex(r=>r.front.d1-r.landing<at-1e-8))
 // Nothing is drawn across the opening in the corner where the stair was.
 if(d===corner)expect(surface(p,l,corner,2)(a.x,a.z),kind).not.toBeCloseTo(was,2)
 // Every step up to it still meets the stand.
 expect(compare(p,'ne:0',2),kind).toBeGreaterThan(0)
 row.holes.pop()
 }
 })
 it.each(['players','portal'] as const)('leaves a %s opening at the end aisle without a step across it',kind=>{
 const p=makePreset(),l=solve(p),d=findDeck(l,'east:0')!,row=d.rows[2]
 const a=sample(l.plan,d.part,atDistance(row.path,.1),row.mid),was=surface(p,l,d,2)(a.x,a.z)
 expect(was).toBeCloseTo(row.front.y0,0)
 row.holes.push({start:0,end:.6,section:0,kind})
 expect(surface(p,l,d,2)(a.x,a.z)).not.toBeCloseTo(was,2)
 })
 it('finds every tier end an opening reaches cut to the back, so a stair never resumes above one',()=>{
 // Portals and the players' route sit inside a section. Only a rim cut reaches an end aisle, and it
 // grows with depth. If that ever changes, a corner flight should pick up again behind the opening.
 const reach=(r:Row,end:number)=>r.holes.some(h=>(h.kind==='cut'||h.kind==='players'||h.kind==='portal')&&(end?h.end>=r.path.length-.6:h.start<=.6))
 let ends=0
 for(const p of [...Array.from({length:25},(_,i)=>makePreset(i)),edited(18,'north',54),edited(19,'east',34),...starters.map(drawn)]){
 for(const d of solve(p).decks)for(const end of [0,1]){
 const first=d.rows.findIndex(r=>reach(r,end))
 if(first<0)continue
 ends++
 expect(d.rows.slice(first).every(r=>reach(r,end)),d.key+' end '+end).toBe(true)
 }
 }
 expect(ends).toBeGreaterThanOrEqual(100)
 })
 it('retains the aisle beside a closed section and limits its width on steep returns',()=>{
 const p=makePreset(),east=p.stands.east.tiers[0]
 Object.assign(east,{rows:39,disabledSections:[0]})
 Object.assign(p.stands.north.tiers[0],{rows:26,elevation:8,thickness:.15})
 const l=solve(p),d=findDeck(l,'ne:0')!,flight=cornerFlight(l,d)!
 expect(findDeck(l,'east:0')!.rows[0].holes.some(h=>h.kind==='closed')).toBe(true)
 for(const r of d.rows){
 const at=sample(l.plan,d.part,flight.inner,r.front)
 expect(at.y-r.front.y1).toBeLessThanOrEqual(d.config.thickness/2+1e-8)
 }
 compare(p,'ne:0',2)
 })
 it('keeps equal rows, open corners and stand geometry independent',()=>{
 const p=makePreset(),l=solve(p)
 expect(cornerFlight(l,findDeck(l,'north:0')!)).toBeUndefined()
 expect(cornerFlight(l,findDeck(l,'ne:0')!)).toBeUndefined()
 p.corners.ne.type='Open'
 p.stands.east.tiers[0].rows++
 expect(findDeck(solve(p),'ne:0')).toBeUndefined()
 })
})
