import type {Project} from '../model/project'
import type {ImageSource} from '../engine/artwork'

const decoded=new Map<string,HTMLImageElement>()
const waiting=new Map<string,Promise<void>>()
export const lookup:ImageSource=(key)=>key?decoded.get(key):undefined
export function decode(key:string){
 const ready=decoded.get(key)
 if(ready)return Promise.resolve()
 const task=waiting.get(key)
 if(task)return task
 const img=new Image()
 img.src=key
 const work=img.decode().then(()=>{
 if(decoded.size>=48)decoded.delete(decoded.keys().next().value!)
 decoded.set(key,img)
 }).finally(()=>waiting.delete(key))
 waiting.set(key,work)
 return work
}
export function loadProjectArt(p:Project){
 const e=p.equipment
 const assets=[e.screen,e.logo,e.sponsor,p.sport.logo,p.seating.pattern.image,...Object.values(p.seating.overrides).map(o=>o.image)]
 const pending=[...new Set(assets.filter((url):url is string=>!!url&&!decoded.has(url)))]
 return pending.length?Promise.all(pending.map(decode)):null
}
