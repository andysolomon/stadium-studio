import {describe,it,expect} from 'vitest'
import {Surface,V} from '../geometry/surface'

describe('room surface buffers',()=>{
 it.each([0,5,2800])('matches Three bounds from the rounded positions of %i rotated boxes',count=>{
  const s=new Surface()
  for(let i=0;i<count;i++)s.box(V(i*.007-18,Math.sin(i)*4,-4.32),.24,2,1.21,0,i*.017)
  const g=s.finish(true)
  const box=g.boundingBox!.clone(),sphere=g.boundingSphere!.clone()
  g.computeBoundingBox();g.computeBoundingSphere()
  expect(box.equals(g.boundingBox!)).toBe(true)
  expect(sphere.equals(g.boundingSphere!)).toBe(true)
  expect(g.index!.array).toBeInstanceOf(count*24<65536?Uint16Array:Uint32Array)
  expect(g.index!.count).toBe(count*36)
 })
 it('preserves the original broad range and both index orders at the distance cutoffs',()=>{
  const s=new Surface()
  for(const width of [.1,.5999999,.6,.6000001,1,50])for(const height of [.01,.11999999,.12,.12000001,.2,1]){
   for(const shift of [0,-7.27,120.32])s.tri(V(shift,0,0),V(shift+width,0,0),V(shift+width*.4,height,0),0)
  }
  // Reference using the original Heron classification, including Float32 rounding.
  const original=s.finish(),p=original.attributes.position.array
  const side=(a:number,b:number)=>Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2])
  const broad:number[]=[],fine:number[]=[]
  for(let i=0;i<s.size;i+=3){
   const x=side(i,i+1),y=side(i+1,i+2),z=side(i+2,i),long=Math.max(x,y,z),h=(x+y+z)/2
   const altitude=2*Math.sqrt(Math.max(0,h*(h-x)*(h-y)*(h-z)))/(long||1)
   if(altitude<.12||long<.6)fine.unshift(i,i+1,i+2)
   else broad.push(i,i+1,i+2)
  }
  const g=s.finish(true)
  expect(s.broad).toBe(broad.length)
  expect([...g.index!.array]).toEqual([...broad,...fine])
  expect([...s.finish(true).index!.array]).toEqual([...g.index!.array])
 })
 it.each([[0,1,2],[2,0,1],[1,2,0]])('retains the same face dimensions along axes %i %i %i',(x,y,z)=>{
  function build(lengths:number[],coarse=false){
   const s=new Surface()
   s.coarse=coarse
   s.grain=2.2
   s.box(V(),lengths[x],lengths[y],lengths[z],0)
   return s.finish(true).index!.count
  }
  expect(build([1.2,.2,.1],true)).toBe(12)
  expect(build([1.19,.2,.1],true)).toBe(0)
  expect(build([1.2,.199,.1],true)).toBe(0)
  expect(build([1,.03,.03])).toBe(12)
  expect(build([1,.031,.03])).toBe(24)
  expect(build([1,.075,.03])).toBe(36)
 })
})
