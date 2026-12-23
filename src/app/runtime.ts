import {Effect,Fiber,ManagedRuntime} from 'effect'
import {Documents} from '../storage/documents'

/** The services the app's work runs with. */
export type Services=Documents
export const runtime=ManagedRuntime.make(Documents.layer)
/** Starts work that outlives the control that asked for it: a save goes on after its dialog has closed. */
export const launch=<A>(work:Effect.Effect<A,never,Services>)=>runtime.runFork(work)
/** Waits for work that goes on even when nobody waits for it any more. */
export const waitFor=<A,E>(work:Effect.Effect<A,E,Services>)=>Effect.suspend(()=>Fiber.join(runtime.runFork(work)))
