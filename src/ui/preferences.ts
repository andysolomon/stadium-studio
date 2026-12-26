import {Option,Schema} from 'effect'
import {Atom} from 'effect/reactivity'
import {UiAtom} from 'effect/ui'
import {part,registry,store} from '../app/registry'
import {flag,oneOf} from '../model/checks'
import {qualityLevels} from '../model/project'

const fields={
 theme:oneOf(['System','Light','Dark']),typeSize:oneOf(['Standard','Large']),contrast:flag,reduceMotion:flag,
 targets:flag,quality:oneOf(qualityLevels),autoSave:flag,units:oneOf(['m','ft']),grid:flag,tourLight:flag,tourCrowd:flag,
 skyInside:flag,mapInside:flag,
}
export type Preferences={-readonly [K in keyof typeof fields]:typeof fields[K]['Type']}
export type Units=Preferences['units']
const defaults:Preferences={theme:'System',typeSize:'Standard',contrast:false,reduceMotion:false,targets:false,quality:'Auto',autoSave:true,units:'m',grid:false,tourLight:true,tourCrowd:true,skyInside:true,mapInside:true}
export const prefsKey='stadium-studio:preferences:1'
/** What was kept in this browser. A setting that no longer makes sense falls back to its default, and the rest stay. */
function initial():Preferences{
 try{
 const raw=JSON.parse(localStorage.getItem(prefsKey)||'{}')
 return Object.fromEntries(Object.entries(fields).map(([k,field])=>[k,Option.getOrElse(Schema.decodeUnknownOption(field as Schema.Decoder<unknown>)(raw[k]),()=>defaults[k as keyof Preferences])])) as Preferences
 }catch{return {...defaults}}
}
export const prefsStore=store<'Preferences',Preferences>('Preferences',initial())
export function setPrefs(patch:Partial<Preferences>){
 prefsStore.setState(patch)
 try{localStorage.setItem(prefsKey,JSON.stringify(prefsStore.getState()))}catch{/* Preferences remain usable in private mode. */}
}
export const Units=part('Units',prefsStore,p=>p.units)

/** Follows a media query for as long as something reads it. */
const media=Atom.family((query:string)=>Atom.make(get=>{
 const list=window.matchMedia(query),follow=()=>get.setSelf(list.matches)
 list.addEventListener('change',follow)
 get.addFinalizer(()=>list.removeEventListener('change',follow))
 return list.matches
}))
export type Access={mode:'phone'|'tablet'|'desktop';dark:boolean;reduce:boolean;touch:boolean;systemContrast:boolean;systemMotion:boolean;wide:boolean}
/** What the screen, the system and the preferences ask of the layout. */
const accessAtom=Atom.make((get):Access=>{
 const pref=get(prefsStore.atom)
 const touch=get(media('(pointer:coarse)')),systemMotion=get(media('(prefers-reduced-motion: reduce)'))
 const small=get(media('(max-width: 699px), (max-height: 510px) and (max-width: 999px)'))
 const large=get(media('(min-width: 1190px)')),tablet=get(media('(max-width: 1380px)'))
 return{
 mode:small?'phone':!large||(touch&&tablet)?'tablet':'desktop',
 dark:pref.theme==='Dark'||(pref.theme==='System'&&get(media('(prefers-color-scheme: dark)'))),
 reduce:systemMotion||pref.reduceMotion,touch,systemMotion,
 systemContrast:get(media('(prefers-contrast: more)')),wide:get(media('(min-width: 995px) and (min-height: 590px)')),
 }
}).pipe(Atom.withLabel('Access'))
export const Access=UiAtom.share(accessAtom,{name:'Access'})
/** Keeps the document's look, and what `follow` does, in step with the access settings until the returned function is called. */
export function watchAccess(follow:(now:Access,before?:Access)=>void){
 let before:Access|undefined
 const apply=(a:Access)=>{
 const el=document.documentElement,pref=prefsStore.getState()
 el.dataset.theme=a.dark?'dark':'light'
 el.dataset.reduce=String(a.reduce)
 el.dataset.targets=String(a.touch||pref.targets)
 el.dataset.contrast=String(a.systemContrast||pref.contrast)
 el.dataset.size=pref.typeSize.toLowerCase()
 el.dataset.layout=a.mode
 document.querySelector('meta[name=theme-color]')?.setAttribute('content',a.dark?'#17191c':'#f8f7f3')
 follow(a,before);before=a
 }
 return registry.subscribe(accessAtom,apply,{immediate:true})
}
export const unitsFromMeters=(v:number,unit:Units)=>unit==='ft'?v/.3048:v
export const lengthText=(v:number,unit:Units,digits=1)=>unitsFromMeters(v,unit).toFixed(digits)+' '+unit
