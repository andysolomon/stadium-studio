import {Cache,Effect} from 'effect'
import type {Project} from '../model/project'
import type {ImageSource} from '../engine/artwork'
import {attemptAsync} from '../model/problem'

const decoded=new Map<string,HTMLImageElement>()
export const lookup:ImageSource=(key)=>key?decoded.get(key):undefined
/** The pictures being decoded now, so that two who ask for the same one share the work. */
const waiting=Effect.runSync(Cache.makeWith((key:string)=>{
 const img=new Image()
 img.src=key
 return Effect.map(attemptAsync(()=>img.decode()),()=>{
 if(decoded.size>=48)decoded.delete(decoded.keys().next().value!)
 decoded.set(key,img)
 })
},{capacity:Infinity,timeToLive:()=>0}))
export const decode=(key:string)=>Effect.suspend(()=>decoded.has(key)?Effect.void:Cache.get(waiting,key))
/** Decodes every picture the design uses. Answers whether there were any that `lookup` did not have yet. */
export const loadProjectArt=(p:Project)=>Effect.suspend(()=>{
 const e=p.equipment
 const assets=[e.screen,e.logo,e.sponsor,p.sport.logo,p.seating.pattern.image,...Object.values(p.seating.overrides).map(o=>o.image)]
 const missing=[...new Set(assets.filter((url):url is string=>!!url&&!decoded.has(url)))]
 return Effect.as(Effect.forEach(missing,decode,{concurrency:'unbounded',discard:true}),missing.length>0)
})
