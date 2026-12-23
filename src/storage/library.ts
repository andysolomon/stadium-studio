import {Effect,Schema,Semaphore,type Fiber} from 'effect'
import {readProject,type Project} from '../model/project'
import {attempt,attemptAsync,fail} from '../model/problem'
import {confirmAction,copyProject,current,editorStore,notify,problem,replace,set,settled} from '../app/store'
import {prefsStore} from '../ui/preferences'
import {importMap} from '../site/data'
import {Documents} from './documents'
import {pickFile} from './files'

export const ProjectCard=Schema.Struct({id:Schema.String,name:Schema.String,kind:Schema.String,capacity:Schema.Finite,modified:Schema.Finite,colors:Schema.Tuple([Schema.String,Schema.String])})
export type ProjectCard=typeof ProjectCard.Type
const key=(id:string)=>'project/'+id
const summary=(id:string)=>'card/'+id
const pointer='recent'
const saves=()=>prefsStore.getState().autoSave

/** The saved projects, latest first. */
export const library=Effect.gen(function*(){
 const {all}=yield* Documents
 return (yield* all).filter(([k])=>k.startsWith('card/')).map(([,card])=>card as ProjectCard).sort((a,b)=>b.modified-a.modified)
})
export const remove=Effect.fnUntraced(function*(id:string){
 if(id===current().project.id)return yield* fail('Open a different project first.')
 const documents=yield* Documents
 yield* documents.remove(key(id),summary(id))
})
export function parseFile(value:unknown){
 const p=readProject(value)
 if(p.site.custom)importMap(p.site.custom)
 if(p.site.kind==='Custom map'&&!p.site.custom)throw new Error('This project needs a local GeoJSON file.')
 return p
}
/** One save goes to storage at a time, in the order they were asked for. */
const turn=Semaphore.makeUnsafe(1)
/** Reads a project once the saves that wait have run, so it is never an older version than the one just saved. */
export const projectById=Effect.fnUntraced(function*(id:string){
 const documents=yield* Documents
 yield* turn.withPermit(Effect.void)
 const stored=yield* documents.get(key(id))
 return yield* attempt(()=>parseFile(stored))
})
/** Opens the project that was open last. */
export const initialLoad=Effect.gen(function*(){
 const documents=yield* Documents
 const id=yield* documents.get(pointer)
 if(typeof id!=='string'||!id)return
 const p=yield* projectById(id)
 yield* attempt(()=>replace(p,{initial:true,saved:true}))
}).pipe(Effect.catch(()=>Effect.sync(()=>{
 set({status:'Unavailable'})
 notify('Saved projects could not be opened. You can still work and export a project file.',true)
})))

/** The autosave that waits for a pause in the work. */
let pending:Fiber.Fiber<void>|undefined
const forget=()=>{pending?.interruptUnsafe();pending=undefined}
/** Stores the design. Answers whether it was stored. */
export const save=Effect.fnUntraced(function*(manual=false){
 const documents=yield* Documents
 forget()
 const {project:p,layout}=settled(),{revision}=current()
 set({status:'Saving'})
 const card:ProjectCard={id:p.id,name:p.name,kind:p.sport.kind,capacity:layout.total,modified:Date.now(),colors:[p.seating.pattern.primary,p.seating.pattern.secondary]}
 return yield* turn.withPermit(documents.put([key(p.id),p],[summary(p.id),card],[pointer,p.id])).pipe(Effect.match({
 onSuccess:()=>{
 if(current().revision===revision){
 set({dirty:false,status:'Saved'})
 if(manual)notify('Saved '+p.name+' in this browser.')
 }
 return true
 },
 onFailure:()=>{
 if(current().revision===revision){set({status:'Unavailable'});notify('Local save failed. Export a project file to keep your changes.',true)}
 return false
 },
 }))
})
/** Saves a moment after each change, and at once when the page is hidden or closed, until its Scope closes. */
export const autoSave=Effect.gen(function*(){
 const start=Effect.runForkWith(yield* Effect.context<Documents>())
 const schedule=()=>{
 forget()
 if(saves()&&current().dirty)pending=start(Effect.andThen(Effect.sleep(630),Effect.sync(()=>{pending=undefined;start(save())})))
 }
 const flush=()=>{if(current().dirty&&saves())start(save())}
 const hidden=()=>{if(document.visibilityState==='hidden')flush()}
 const unload=(e:BeforeUnloadEvent)=>{if(current().dirty){flush();if(!saves()||current().status==='Unavailable'){e.preventDefault();e.returnValue=true}}}
 yield* Effect.acquireRelease(Effect.sync(()=>{
 const stops=[
 editorStore.subscribe((state,prev)=>{if(state.revision!==prev.revision)schedule()}),
 prefsStore.subscribe((s,t)=>{if(s.autoSave!==t.autoSave)schedule()}),
 ]
 document.addEventListener('visibilitychange',hidden)
 window.addEventListener('pagehide',flush);window.addEventListener('beforeunload',unload)
 return stops
 }),stops=>Effect.sync(()=>{
 for(const stop of stops)stop()
 forget()
 document.removeEventListener('visibilitychange',hidden)
 window.removeEventListener('pagehide',flush);window.removeEventListener('beforeunload',unload)
 }))
})
/** Shows a project in place of the one on screen, which is saved first. Asks before it leaves work that is not saved. */
export const openProject:(p:Project,copy?:boolean,then?:()=>void)=>Effect.Effect<void,never,Documents>=Effect.fnUntraced(function*(p:Project,copy=false,then?:()=>void){
 const show=Effect.gen(function*(){
 const documents=yield* Documents
 const next=copy?copyProject(p,p.name):p
 if(next.id===current().project.id)return
 yield* attempt(()=>replace(next))
 const {revision}=current()
 if(saves())yield* save()
 else if(!copy&&(yield* documents.get(summary(next.id)))){
 if(current().revision===revision)set({status:'Saved',dirty:false})
 yield* documents.put([pointer,next.id])
 }
 notify('Opened '+next.name)
 then?.()
 }).pipe(Effect.catch(error=>Effect.sync(()=>problem(error._tag==='StorageError'?error.cause:error))))
 if(!copy&&p.id===current().project.id)return
 if(!current().dirty)return yield* show
 // An edit made during that save is saved first too.
 if(saves()&&(yield* save()))return yield* openProject(p,copy,then)
 const start=Effect.runForkWith(yield* Effect.context<Documents>())
 confirmAction({title:'Leave this project?',detail:'You have unsaved changes in '+current().project.name+'. Save or export it first to keep them.',action:'Leave without saving',run:()=>void start(show),danger:true})
})
/** Opens a saved project, or a copy of it. */
export const openStored=(id:string,copy=false)=>Effect.flatMap(projectById(id),p=>openProject(copy?copyProject(p):p))
/** Opens a project file as a new project. */
export const loadFile=Effect.fnUntraced(function*(file:File){
 if(file.size>40_000_000)return yield* fail('Choose a project smaller than 40 MB.')
 const text=yield* attemptAsync(()=>file.text())
 yield* openProject(yield* attempt(()=>parseFile(JSON.parse(text))),true)
},Effect.catch(error=>Effect.sync(()=>problem(error))))
export const importProject=Effect.flatMap(pickFile('.json,.stadium,application/json'),file=>file?loadFile(file):Effect.void)
export const saveCopy=Effect.fnUntraced(function*(name:string){
 if(current().dirty&&saves()&&!(yield* save()))return
 yield* Effect.sync(()=>replace(copyProject(settled().project,name)))
 yield* save(true)
})
