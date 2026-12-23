import {Data,Effect} from 'effect'

/** A failure whose message is written for the person at the screen. */
export class Problem extends Data.TaggedError('Problem')<{readonly message:string}>{}
const from=(error:unknown)=>error instanceof Problem?error:new Problem({message:error instanceof Error?error.message:'Unable to complete that operation.'})
export const fail=(message:string)=>Effect.fail(new Problem({message}))
/** Runs code that may throw. */
export const attempt=<A>(work:()=>A)=>Effect.try({try:work,catch:from})
export const attemptAsync=<A>(work:(signal:AbortSignal)=>PromiseLike<A>)=>Effect.tryPromise({try:work,catch:from})
