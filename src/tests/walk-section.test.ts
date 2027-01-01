import {describe,expect,it} from 'vitest'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {makePreset,templates} from '../model/presets'
import {readProject} from '../model/project'
import {solve} from '../engine/layout'
import {atDistance,distanceAt,sample} from '../engine/plan'
import {topLanding,well} from '../engine/circulation'
import {clearWidth,frontage,rakeLimit,walkClearance,walkFace,walkSection} from '../engine/walk-section'
import {concourse,frame} from '../geometry/structure'
import {lookOf} from '../geometry/naming'
import {passageAxes,passages} from '../geometry/tunnels'
import {walkoutOf} from '../geometry/walkout'
import {walkFrame} from '../geometry/interiors'
import {mix,radial,Sweep,type V} from '../geometry/surface'
import {route} from '../render/cameras'

describe('concourse sections',()=>{
 it.each(templates.map((_,i)=>i))('bounds the public volume and room fronts throughout preset %i',id=>{
  const p=makePreset(id),l=solve(p),errors:string[]=[]
  for(const d of l.decks){
   const w=l.walks[d.key]
   if(!w?.hosts)continue
   if(w.omitted||w.aisle<1.8-1e-6||Math.min(w.soffit.inner,w.soffit.outer)<walkClearance)errors.push(d.key+' envelope')
   for(const t of w.stations){
    const {inner,outer,width}=walkSection(l.plan,d.part,w,t)
    if(!(width>=w.aisle-1e-6&&inner.y===w.floor&&outer.y===w.floor))errors.push(d.key+' width at '+t)
   }
   if(!w.accessible||w.open)continue
   if(rakeLimit(l.plan,d,w.inner,w.stations,w.soffit.inner)+w.apron<-.001)errors.push(d.key+' wall')
   const g=w.gallery
   if(g){
    const width=clearWidth(l.plan,d.part,w.stations,g.edge,w.inner)+w.apron-g.depth
    if(width<2.4||rakeLimit(l.plan,d,g.edge,w.stations,g.head)<-.001)errors.push(d.key+' gallery clearance')
    for(const [a,b] of g.runs){
     if(w.players&&!w.below&&w.players[0]<b&&w.players[1]>a)errors.push(d.key+' players')
     if(w.bays.some(r=>r.band==='inner'&&r.from<b&&r.to>a&&r.depth>g.depth))errors.push(d.key+' room back')
    }
    for(const [x,y] of [...g.doors,...g.entries])if(!g.runs.some(([a,b])=>x>=a&&y<=b))errors.push(d.key+' isolated entrance')
   }
   for(const b of w.bays){
    if(Math.abs(frontage(w,b.from,b.to)-b.width)>.0001)errors.push(d.key+' frontage')
    if(b.band==='inner'&&rakeLimit(l.plan,d,w.inner,[b.from,b.at,b.to],b.head)+w.apron<b.depth-.001)errors.push(d.key+' room')
   }
  }
  expect(errors.slice(0,5)).toEqual([])
 })
 it('puts extra depth at the facade into the public floor without lengthening the passage under the seats',()=>{
  const p=makePreset(0)
  const section=()=>{
   const l=solve(p),d=l.decks.find(d=>d.key==='north:0')!,w=l.walks[d.key]
   return {hall:w.gallery!.width,lengths:passageAxes(l.plan,d,w).map(x=>x.L)}
  }
  const before=section()
  p.facade.offset+=8
  const after=section()
  expect(after.hall-before.hall).toBeCloseTo(8)
  expect(after.lengths).toEqual(before.lengths)
  expect(after.lengths.length).toBeGreaterThan(0)
 })
 it('keeps a direct doorway on a shallow stand and leaves a bowl overlook on its own level',()=>{
  const small=solve(makePreset(2)),w=small.walks['north:0']
  expect(w.gallery).toBeUndefined()
  expect(passageAxes(small.plan,small.decks.find(d=>d.key==='north:0')!,w).length).toBeGreaterThan(0)
  const overlook=solve(makePreset(21)).walks['north:0']
  expect(overlook.open).toBe(true)
  expect(overlook.gallery).toBeUndefined()
 })
 it.each([18,20,22])('uses a single metric position for rooms, doorways and route in preset %i',id=>{
  const p=readProject(JSON.parse(JSON.stringify(makePreset(id)))),l=solve(p)
  let doors=0
  for(const d of l.decks){
   const w=l.walks[d.key],s=new Sweep(l.plan,d.part)
   if(!w.hosts||!w.accessible||w.open)continue
   for(const b of w.bays){
    const f=walkFrame(s,w,b.band,b.from,b.to)
    for(const t of [b.from,b.at,b.to]){
     const p=f.point(distanceAt(w.path,t)-distanceAt(w.path,b.at),b.depth,0)
     const target=walkFace(l.plan,d.part,w,b.band,t,b.depth)
     expect(Math.hypot(p.x-target.x,p.z-target.z,p.y-w.floor)).toBeLessThan(.0001)
    }
   }
   const check=(a:number,b:number,door:V,seating=false)=>{
    const face=(t:number)=>seating&&w.gallery?sample(l.plan,d.part,t,w.gallery.edge,false):walkFace(l.plan,d.part,w,'inner',t)
    const centre=mix(face(a),face(b),.5)
    expect(Math.hypot(door.x-centre.x,door.z-centre.z,door.y-centre.y)).toBeLessThan(.001)
    doors++
   }
   for(const {a,b,passage} of passages(l.plan,d,w,lookOf(p,l)))check(a,b,passage.at(0,0,0),true)
   const teams=walkoutOf(p,l,d)
   if(teams&&w.players&&!w.below)check(...w.players,teams.passage.at(0,0,0))
   expect(route(l,d.part,w,.37,1.65).y).toBeCloseTo(w.floor+1.65,6)
  }
  expect(doors).toBeGreaterThan(0)
 })
 it.each([18,20,21,22])('carries the aisle and top landings while leaving the wells open in preset %i',id=>{
  const p=makePreset(id),l=solve(p),material=new MeshBasicMaterial({side:DoubleSide})
  const failures:string[]=[]
  for(const d of l.decks.filter(d=>['north','east'].includes(d.part)&&d.level===0)){
   const w=l.walks[d.key]
   for(const far of [false,true]){
    const parts=concourse({p,l,q:1,image:()=>undefined},d,far)
    const floor=parts.filter(p=>p.name==='Public concourse').map(p=>new Mesh(p.geometry,material))
    const carries=(v:V)=>new Raycaster(new Vector3(v.x,w.floor+.001,v.z),new Vector3(0,-1,0),0,.002).intersectObjects(floor).length>0
    for(const t of [.001,.07,.45,.72,.999]){
     const a=sample(l.plan,d.part,t,w.inner,false),b=sample(l.plan,d.part,t,w.outer,false)
     for(const f of [.05,.5,.95]){
      const p=mix(radial(a,0,w.apron),radial(b,0,-w.bands.outer),f)
      if(!carries(p))failures.push(d.key+' floor '+t)
     }
    }
    for(const b of w.bays){
     const cut=well(w,b)
     if(!cut)continue
     const landing=topLanding(b),left=b.exit===-1
     expect(left?frontage(w,b.from,cut.from):frontage(w,cut.to,b.to)).toBeCloseTo(landing,5)
     for(const dist of [landing-.12,landing+.12]){
      const t=atDistance(w.path,left?distanceAt(w.path,b.from)+dist:distanceAt(w.path,b.to)-dist)
      if(carries(walkFace(l.plan,d.part,w,b.band,t,b.depth/2))!==(dist<landing))failures.push(d.key+' '+b.kind)
     }
    }
    for(const part of parts)part.geometry.dispose()
   }
  }
  material.dispose()
  expect(failures).toEqual([])
 })
 it('keeps the Tottenham upper shafts aligned through the narrowest level',()=>{
  const l=solve(makePreset(20))
  for(const part of ['north','south','west'] as const){
   const shafts=[0,1,2].map(i=>{
    const w=l.walks[part+':'+i]
    return w.bays.filter(b=>well(w,b)||b.kind==='lift').map(b=>{const v=walkFace(l.plan,part,w,b.band,b.at);return [b.kind,v.x,v.z]})
   })
   expect(shafts[2].length).toBeGreaterThan(1)
   expect(shafts[2]).toEqual(shafts[1])
   // The escalators start at the podium. The 3 m storey from the street has no headroom for a machine under the next one.
   expect(shafts[2].filter(x=>x[0]!=='escalator')).toEqual(shafts[0])
   expect(shafts[2].some(x=>x[0]==='escalator')).toBe(part!=='west')
  }
 })
 it('sets the whole pavilion aisle outside the low rear landing without raising the seats',()=>{
  for(const [id,key,head] of [[16,'south:0',1.46],[17,'north:0',1.795]] as const){
   const l=solve(makePreset(id)),w=l.walks[key],d=l.decks.find(d=>d.key===key)!
   expect(d.back.y0-d.config.thickness-w.floor).toBeCloseTo(head)
   expect(w.lowLanding).toBeUndefined()
   expect(w.inner.d0+w.apron).toBeGreaterThan(d.back.d0+d.config.rear)
   expect(w.aisle).toBeGreaterThanOrEqual(1.8)
   expect(w.bands.outer).toBeGreaterThanOrEqual(2.4)
  }
 })
 it('clears the lightweight rear support where the pavilion has room',()=>{
  const p=makePreset(16),l=solve(p),z=l.zones.find(z=>z.part==='north')!,w=l.walks['north:0']
  const parts=frame({p,l,q:1,image:()=>undefined},z),material=new MeshBasicMaterial({side:DoubleSide})
  const meshes=parts.map(p=>new Mesh(p.geometry,material))
  for(let i=1;i<100;i++){
   const v=route(l,z.part,w,i/100,.02)
   expect(new Raycaster(v,new Vector3(0,1,0),0,walkClearance-.02).intersectObjects(meshes)).toHaveLength(0)
  }
  for(const part of parts)part.geometry.dispose()
  material.dispose()
 })
})
