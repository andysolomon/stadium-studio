import {createStore,get,setMany,delMany,entries} from 'idb-keyval'
import {readProject,type Project} from '../model/project'
import {copyProject,current,notify,problem,replace,set,settled,useEditor,confirmAction} from '../app/store'
import {usePrefs} from '../ui/preferences'
import {importMap} from '../site/data'

export type ProjectCard={id:string;name:string;kind:string;capacity:number;modified:number;colors:[string,string]}
const database=createStore('stadium-studio-v1','documents')
const key=(id:string)=>'project/'+id
const summary=(id:string)=>'card/'+id
const pointer='recent'
export async function library():Promise<ProjectCard[]>{
 const data=await entries<string,ProjectCard>(database)
 return data.filter(([k])=>k.startsWith('card/')).map(([,v])=>v).sort((a,b)=>b.modified-a.modified)
}
export async function remove(id:string){
 if(id===current().project.id)throw new Error('Open a different project first.')
 await delMany([key(id),summary(id)],database)
}
export function parseFile(value:unknown){
 const p=readProject(value)
 if(p.site.custom)importMap(p.site.custom)
 if(p.site.kind==='Custom map'&&!p.site.custom)throw new Error('This project needs a local GeoJSON file.')
 return p
}
export async function projectById(id:string){await queue.catch(()=>{});return parseFile(await get(key(id),database))}
export async function initialLoad(){
 try{
 const id=await get<string>(pointer,database)
 if(id)replace(await projectById(id),{initial:true,saved:true})
 }catch{
 set({status:'Unavailable'})
 notify('Saved projects could not be opened. You can still work and export a project file.',true)
 }
}
let queue:Promise<unknown>=Promise.resolve()
let pending:ReturnType<typeof setTimeout>|undefined
export async function save(manual=false){
 clearTimeout(pending)
 const {project:p,layout}=settled(),{revision}=current()
 set({status:'Saving'})
 const card:ProjectCard={id:p.id,name:p.name,kind:p.sport.kind,capacity:layout.total,modified:Date.now(),colors:[p.seating.pattern.primary,p.seating.pattern.secondary]}
 const result=queue.catch(()=>{}).then(()=>setMany([[key(p.id),p],[summary(p.id),card],[pointer,p.id]],database))
 queue=result
 try{
 await result
 if(current().revision===revision){
 set({dirty:false,status:'Saved'})
 if(manual)notify('Saved '+p.name+' in this browser.')
 }
 return true
 }catch{
 if(current().revision===revision){set({status:'Unavailable'});notify('Local save failed. Export a project file to keep your changes.',true)}
 return false
 }
}
export function autoSave(){
 const schedule=()=>{
 clearTimeout(pending)
 if(usePrefs.getState().autoSave&&current().dirty)pending=setTimeout(()=>void save(),630)
 }
 const un=useEditor.subscribe((state,prev)=>{if(state.revision!==prev.revision)schedule()})
 const unpref=usePrefs.subscribe((s,t)=>{if(s.autoSave!==t.autoSave)schedule()})
 const flush=()=>{if(current().dirty&&usePrefs.getState().autoSave)void save()}
 const vis=()=>{if(document.visibilityState==='hidden')flush()}
 const unload=(e:BeforeUnloadEvent)=>{if(current().dirty){flush();if(!usePrefs.getState().autoSave||current().status==='Unavailable'){e.preventDefault();e.returnValue=true}}}
 document.addEventListener('visibilitychange',vis)
 window.addEventListener('pagehide',flush);window.addEventListener('beforeunload',unload)
 return()=>{un();unpref();clearTimeout(pending);document.removeEventListener('visibilitychange',vis);window.removeEventListener('pagehide',flush);window.removeEventListener('beforeunload',unload)}
}
export async function openProject(p:Project,copy=false,then?:()=>void){
 const show=async()=>{
 try{
 const next=copy?copyProject(p,p.name):p
 if(next.id===current().project.id)return
 replace(next)
 const {revision}=current()
 if(usePrefs.getState().autoSave)await save()
 else if(!copy&&await get(summary(next.id),database)){if(current().revision===revision)set({status:'Saved',dirty:false});await setMany([[pointer,next.id]],database)}
 notify('Opened '+next.name)
 then?.()
 }catch(err){problem(err)}
 }
 if(!copy&&p.id===current().project.id)return
 if(!current().dirty)return show()
 if(usePrefs.getState().autoSave&&await save())return openProject(p,copy,then)
 confirmAction({title:'Leave this project?',detail:'You have unsaved changes in '+current().project.name+'. Save or export it first to keep them.',action:'Leave without saving',run:()=>void show(),danger:true})
}
export async function loadFile(file:File){
 try{
 if(file.size>40_000_000)throw new Error('Choose a project smaller than 40 MB.')
 const input=JSON.parse(await file.text())
 await openProject(parseFile(input),true)
 }catch(e){problem(e)}
}
export function pickFile(accept:string,onFile:(f:File)=>void){
 const input=document.createElement('input')
 input.type='file';input.accept=accept
 input.addEventListener('change',()=>{const f=input.files?.[0];if(f)onFile(f)},{once:true})
 input.click()
}
export function importProject(){pickFile('.json,.stadium,application/json',loadFile)}
export async function saveCopy(name:string){
 const e=current()
 if(e.dirty&&usePrefs.getState().autoSave&&!(await save()))return
 replace(copyProject(settled().project,name))
 await save(true)
}

