import {Effect,FiberHandle} from 'effect'
import {autoSave,initialLoad} from '../storage/library'
import {watchAccess} from '../ui/preferences'
import {onKey} from './shortcuts'
import {current,editorStore,set,type Editor} from './store'

/** Keeps a subscription until the Scope closes. */
const listen=(subscribe:()=>()=>void)=>Effect.acquireRelease(Effect.sync(subscribe),stop=>Effect.sync(stop))

/** A notice goes after a while, unless another one takes its place first. */
const expireNotices=Effect.gen(function*(){
 const run=yield* FiberHandle.makeRuntime<never>()
 const wait=({notice}:Editor)=>{run(notice?Effect.andThen(Effect.sleep(notice.error?7200:3200),Effect.sync(()=>set({notice:undefined}))):Effect.void)}
 wait(current())
 yield* listen(()=>editorStore.subscribe((e,before)=>{if(e.notice!==before.notice)wait(e)}))
})
const nameWindow=listen(()=>{
 const name=({project}:Editor)=>{document.title=project.name+' · Stadium Studio'}
 name(current())
 return editorStore.subscribe((e,before)=>{if(e.project.name!==before.project.name)name(e)})
})
/** The layout follows the screen. A wide tablet starts with the properties beside the model. */
const followScreen=listen(()=>watchAccess(({mode,wide},before)=>{
 if(mode!==before?.mode||wide!==before.wide)set({mode,compactPanel:mode==='tablet'&&wide?'properties':undefined})
}))
const shortcuts=listen(()=>{
 document.addEventListener('keydown',onKey)
 return()=>document.removeEventListener('keydown',onKey)
})
/** Opens the last project, then everything that goes on around the interface until the Scope closes. */
export const session=Effect.gen(function*(){
 yield* initialLoad
 yield* followScreen
 yield* nameWindow
 yield* expireNotices
 yield* autoSave
 yield* shortcuts
})
