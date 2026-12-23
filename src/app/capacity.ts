import {Effect} from 'effect'
import type {FitResult} from '../engine/capacity'
import type {Side} from '../model/project'
import {launch} from './runtime'
import {command,current,edit,fmt,notify,problem,set} from './store'
import {ask} from './workers'

/** Looks for rows, tiers and corners that bring the seats closest to the target, and makes that one edit. */
const fit=Effect.fnUntraced(function*(side:Side|undefined){
 const e=current()
 set({busy:'Fitting capacity'})
 const {ok,result,error}=yield* ask<{ok:boolean;result:FitResult;error:string}>(()=>new Worker(new URL('../workers/capacity.worker.ts',import.meta.url),{type:'module'}),{project:e.project,side}).pipe(Effect.ensuring(Effect.sync(()=>set({busy:''}))))
 if(!ok)return notify(error,true)
 if(current().revision!==e.revision)return notify('Project changed during fitting. Run the fit again.')
 if(result.changed){
 edit('Fit capacity',p=>Object.assign(p,result.project),false)
 if(current().view==='Model')command('fit')
 }
 const diff=result.achieved-e.project.layout.target
 notify(diff===0?'Capacity target reached.':result.changed?fmt(result.achieved)+' seats · '+fmt(Math.abs(diff))+(diff>0?' above':' below')+' target':'No closer fit found. Try unlocking a parameter.')
},Effect.catchCause(()=>Effect.sync(()=>problem(new Error('Unable to run capacity fitting.')))))
/** One fit runs at a time. */
export function runCapacity(side?:Side){if(!current().busy)launch(fit(side))}
