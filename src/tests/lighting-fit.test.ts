import {describe,expect,it} from 'vitest'
import {lightingAudit} from '../../scripts/lighting-audit'
import {Lights,Surface,V,blend,rgb,type Tone} from '../geometry/surface'
import {solve} from '../engine/layout'
import {suiteSection} from '../engine/suite-section'
import {furnishing} from '../geometry/food'
import {lookOf} from '../geometry/naming'
import {suites} from '../geometry/structure'
import {makePreset} from '../model/presets'

function wallFixture(door=false){
 const lights=new Lights('#78787a')
 lights.add(V(-1,1.6,0),5,1.8,'#ffbb66')
 if(door){
  lights.partition(V(0,0,-3),V(0,0,-1),3)
  lights.partition(V(0,0,1),V(0,0,3),3)
  lights.partition(V(0,2.2,-1),V(0,2.2,1),.8)
 }else lights.partition(V(0,0,-3),V(0,0,3),3)
 return lights
}

function at(lights:Lights,x:number,y:number,z:number,nx=0,ny=1){
 const out:number[]=[]
 lights.at(x,y,z,nx,ny,0,out)
 return out
}

describe('local light at an opaque partition',()=>{
 it('retains only ambient across the wall and lights the near face',()=>{
  const sealed=wallFixture(),off=new Lights('#78787a')
  expect(at(sealed,1,0,0)).toEqual(at(off,1,0,0))
  expect(at(sealed,.1,1.6,0,1,0)).toEqual(at(off,.1,1.6,0,1,0))
  expect(at(sealed,-.1,1.6,0,-1,0)[0]).toBeGreaterThan(1)
 })
 it('uses the intersection height and station at the opening',()=>{
  const door=wallFixture(true),off=new Lights('#78787a')
  expect(at(door,1,0,0)[0]).toBeCloseTo(.87176098,6)
  expect(at(door,1,2.9,0)).toEqual(at(off,1,2.9,0))
  expect(at(door,1,1.6,2.01)).toEqual(at(off,1,1.6,2.01))
  expect(at(door,1,1.6,-1.99)[0]).toBeGreaterThan(.3)
  expect(at(door,1,1.6,-2.01)).toEqual(at(off,1,1.6,-2.01))
 })
 it.each([1,-1])('blocks a diagonal crossing in either direction (%i) across negative cells',side=>{
  const l=new Lights(0)
  l.partition(V(-14,3,-14),V(-6,3,-6),3)
  l.add(V(-10-side,4,-10+side),6,.8)
  expect(at(l,-10+side,4,-10-side)).toEqual([0,0,0])
  expect(at(l,-10-side,4,-10+side)[0]).toBeGreaterThan(0)
 })
 it('can add walls and lamps between queries without losing the local contribution',()=>{
  const l=new Lights(0)
  l.add(V(-.5,1,0),3,1)
  const single=at(l,.5,0,0)
  l.partition(V(0,0,-2),V(0,0,2),2)
  expect(at(l,.5,0,0)).toEqual([0,0,0])
  l.add(V(1.5,1,0),3,1)
  expect(at(l,.5,0,0)).toEqual(single)
 })
 it('preserves the per-channel base colour and the 4096 vertex bake boundary',()=>{
  const build=(chunked:boolean)=>{
   const s=new Surface(),l=wallFixture()
   s.grain=.04
   s.quad(V(.2,0,-1),V(.2,0,1),V(2,0,1),V(2,0,-1),'#d5a080')
   expect(s.size).toBeGreaterThan(4096)
   if(chunked)for(let i=0;i<s.size;i+=4096)s.bake(l,i,i+4096)
   else s.bake(l)
   return s.finish().attributes.color.array
  }
  const c=build(true)
  expect(c).toEqual(build(false))
  expect(c[0]).toBeGreaterThan(c[2])
 })
})

describe('shared suite finishes',()=>{
 it.each(['Classic','Modern','Coastal','Loft'] as const)('uses the %s palette on real faces, leaving the slab edges concrete',lounge=>{
  const p=makePreset(0)
  p.concourse.look={lounge}
  const l=solve(p),z=l.zones.find(x=>x.suites)!,look=lookOf(p,l)
  const palette=furnishing(look,{concrete:p.structure.concrete,steel:p.structure.steel,brand:p.equipment.brand})
  const parts=suites({p,l,q:2,image:()=>undefined},z)
  const g=parts.find(x=>x.name==='Hospitality suites')!.geometry
  const band=suiteSection(p,z)!,floor=band.floor.y0,{position,color}=g.attributes
  const has=(tone:Tone,y:number)=>{
   const c=rgb(tone)
   for(let j=0;j<position.count;j+=4){
    if(![0,1,2,3].every(i=>Math.abs(position.getY(j+i)-y)<1e-4))continue
    if(Math.abs(color.getX(j)-c.r)+Math.abs(color.getY(j)-c.g)+Math.abs(color.getZ(j)-c.b)<1e-5)return true
   }
   return false
  }
  expect(look.lounge).toBe(lounge)
  expect(has(blend(p.structure.concrete,palette.floorTone,.5),floor)).toBe(true)
  expect(has(palette.lid,floor+band.height-.22)).toBe(true)
  expect(has(palette.top,floor+1)).toBe(true)
  expect(has(blend('#d7bd99',palette.seat,.7),floor+.46)).toBe(true)
  expect(has(p.structure.concrete,floor)).toBe(true)
  for(const part of parts)part.geometry.dispose()
 })
})

describe('baked room envelopes',()=>{
 it.each([0,6,13,18,19,20,21,23,24])('keeps returns opaque and entries clear at both qualities on preset %i',id=>{
  for(const q of [1,2] as const){
   const report=lightingAudit(id,q)
   expect(report.rooms).toBeGreaterThan(0)
   expect(report.opaque).toBeGreaterThanOrEqual(report.rooms*3)
   expect(report.clear).toBeGreaterThanOrEqual(report.rooms)
   expect(report).toMatchObject({leaks:0,blocked:0,failures:[]})
  }
 })
})
