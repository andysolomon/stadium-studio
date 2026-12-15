import {Box3,BufferAttribute,BufferGeometry,Sphere,Vector3,type Texture,type TypedArray} from 'three'
import type {Part} from './types'

/**
 * Parts drawn in a worker cross to the page as plain arrays, which move rather than copy. A picture a part is painted
 * with cannot cross: it goes as its `name`, and the page puts its own copy back.
 */
type Array={array:TypedArray;itemSize:number;normalized:boolean}
export type Packed=Omit<Part,'geometry'|'map'> & {
 map?:string;attributes:Record<string,Array>;index?:TypedArray;range:[start:number,count:number]
 box?:number[];sphere?:number[]
}

/** The stand-in for a picture while a part is drawn where there are no pictures to be had. */
export const marker=(name:string)=>({name}) as Texture

export function pack(parts:Part[]){
 const transfer:ArrayBuffer[]=[],own=(a:TypedArray)=>{if(!transfer.includes(a.buffer as ArrayBuffer))transfer.push(a.buffer as ArrayBuffer);return a}
 const packed=parts.map(({geometry:g,map,...rest}):Packed=>{
  const attributes:Record<string,Array>={}
  for(const [name,a] of Object.entries(g.attributes) as [string,BufferAttribute][])attributes[name]={array:own(a.array),itemSize:a.itemSize,normalized:a.normalized}
  const {boundingBox:b,boundingSphere:s}=g
  return{...rest,...map?{map:map.name}:{},attributes,index:g.index?own(g.index.array):undefined,range:[g.drawRange.start,g.drawRange.count],
   box:b?[...b.min.toArray(),...b.max.toArray()]:undefined,sphere:s?[...s.center.toArray(),s.radius]:undefined}
 })
 return{parts:packed,transfer}
}

export function unpack(packed:Packed[],picture:(name:string)=>Texture|undefined):Part[]{
 return packed.map(({attributes,index,range,box,sphere,map,...rest})=>{
  const g=new BufferGeometry()
  for(const [name,a] of Object.entries(attributes))g.setAttribute(name,new BufferAttribute(a.array,a.itemSize,a.normalized))
  if(index)g.setIndex(new BufferAttribute(index,1))
  g.setDrawRange(range[0],range[1])
  if(box)g.boundingBox=new Box3(new Vector3(box[0],box[1],box[2]),new Vector3(box[3],box[4],box[5]))
  if(sphere)g.boundingSphere=new Sphere(new Vector3(sphere[0],sphere[1],sphere[2]),sphere[3])
  return{...rest,geometry:g,...map!==undefined?{map:picture(map)}:{}}
 })
}
