import {useEffect,useLayoutEffect,useState} from 'react'
import {create} from 'zustand'
import type {Quality} from '../model/project'

export type Theme='System'|'Light'|'Dark'
export type Size='Standard'|'Large'
export type Preferences={
 theme:Theme;typeSize:Size;contrast:boolean;reduceMotion:boolean;
 targets:boolean;quality:Quality;autoSave:boolean;units:'m'|'ft';grid:boolean;tourLight:boolean;tourCrowd:boolean
}
const defaults:Preferences={theme:'System',typeSize:'Standard',contrast:false,reduceMotion:false,targets:false,quality:'Auto',autoSave:true,units:'m',grid:false,tourLight:true,tourCrowd:true}
export const prefsKey='stadium-studio:preferences:1'
function initial():Preferences{
 try{
 const raw=JSON.parse(localStorage.getItem(prefsKey)||'{}')
 const opts={...defaults}
 for(const [k,v] of Object.entries(defaults)){
 if(typeof v==='boolean'&&typeof raw[k]==='boolean')Object.assign(opts,{[k]:raw[k]})
 }
 if(['System','Light','Dark'].includes(raw.theme))opts.theme=raw.theme
 if(['Auto','Draft','Standard','Fine'].includes(raw.quality))opts.quality=raw.quality
 if(raw.typeSize==='Large')opts.typeSize='Large'
 if(raw.units==='ft')opts.units='ft'
 return opts
 }catch{return {...defaults}}
}
export const usePrefs=create<Preferences & {update:(patch:Partial<Preferences>)=>void}>(set=>({...initial(),update:(patch)=>set(old=>{
 const next={...old,...patch}
 try{localStorage.setItem(prefsKey,JSON.stringify(next))}catch{/* Preferences remain usable in private mode. */}
 return next
})}))
export function useMedia(query:string){
 const [matches,match]=useState(()=>window.matchMedia(query).matches)
 useEffect(()=>{
 const mq=window.matchMedia(query);const f=()=>match(mq.matches)
 f();mq.addEventListener('change',f)
 return ()=>mq.removeEventListener('change',f)
 },[query])
 return matches
}
export function useAccessibility(){
 const pref=usePrefs()
 const darkSystem=useMedia('(prefers-color-scheme: dark)')
 const motion=useMedia('(prefers-reduced-motion: reduce)')
 const highContrast=useMedia('(prefers-contrast: more)')
 const touch=useMedia('(pointer:coarse)')
 const small=useMedia('(max-width: 699px), (max-height: 510px) and (max-width: 999px)')
 const large=useMedia('(min-width: 1190px)')
 const tablet=useMedia('(max-width: 1380px)')
 const mode:'phone'|'tablet'|'desktop'=small?'phone':!large||(touch&&tablet)?'tablet':'desktop'
 const dark=pref.theme==='Dark'||(pref.theme==='System'&&darkSystem)
 const reduce=motion||pref.reduceMotion
 useLayoutEffect(()=>{
 const el=document.documentElement
 el.dataset.theme=dark?'dark':'light'
 el.dataset.reduce=String(reduce)
 el.dataset.targets=String(touch||pref.targets)
 el.dataset.contrast=String(highContrast||pref.contrast)
 el.dataset.size=pref.typeSize.toLowerCase()
 el.dataset.layout=mode
 document.querySelector('meta[name=theme-color]')?.setAttribute('content',dark?'#17191c':'#f8f7f3')
 },[mode,dark,reduce,touch,pref.targets,pref.typeSize,pref.contrast,highContrast])
 return{mode,dark,reduce,touch,systemContrast:highContrast,systemMotion:motion}
}
export const unitsFromMeters=(v:number,unit:'m'|'ft')=>unit==='ft'?v/.3048:v
export const lengthText=(v:number,unit:'m'|'ft',digits=1)=>unitsFromMeters(v,unit).toFixed(digits)+' '+unit

