import {Context,Data,Effect,Layer} from 'effect'
import {createStore,delMany,entries,get,setMany} from 'idb-keyval'

export class StorageError extends Data.TaggedError('StorageError')<{readonly cause:unknown}>{}
const ask=<A>(work:()=>Promise<A>)=>Effect.tryPromise({try:work,catch:cause=>new StorageError({cause})})

/** The documents this browser keeps. IndexedDB answers in the order it is asked, which `src/storage/library.ts` relies on. */
export class Documents extends Context.Service<Documents,{
 readonly all:Effect.Effect<ReadonlyArray<readonly [string,unknown]>,StorageError>
 readonly get:(key:string)=>Effect.Effect<unknown,StorageError>
 /** Stores all of these or none. */
 readonly put:(...documents:ReadonlyArray<readonly [string,unknown]>)=>Effect.Effect<void,StorageError>
 readonly remove:(...keys:ReadonlyArray<string>)=>Effect.Effect<void,StorageError>
}>()('stadium-studio/Documents'){
 static readonly layer=Layer.sync(Documents,()=>{
 // Projects saved by every earlier version are under these names.
 const database=createStore('stadium-studio-v1','documents')
 return{
 all:ask(()=>entries<string,unknown>(database)),
 get:key=>ask(()=>get(key,database)),
 put:(...documents)=>ask(()=>setMany(documents.map(([key,value])=>[key,value]),database)),
 remove:(...keys)=>ask(()=>delMany([...keys],database)),
 }
 })
}
