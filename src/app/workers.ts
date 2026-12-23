import {Effect} from 'effect'
import {fail,type Problem} from '../model/problem'

/** Asks a worker one question. The worker goes once it has answered, or when nobody waits for the answer any more. */
export const ask=<A>(start:()=>Worker,question:unknown)=>Effect.suspend(()=>{
 const worker=start()
 return Effect.callback<A,Problem>(resume=>{
 worker.onmessage=({data})=>resume(Effect.succeed(data))
 worker.onerror=()=>resume(fail('The background work stopped.'))
 worker.postMessage(question)
 }).pipe(Effect.ensuring(Effect.sync(()=>worker.terminate())))
})
