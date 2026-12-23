import {Effect,Schema} from 'effect'
import {Command,Component} from 'effect/ui'
import type {Project,Side,Stand,Tier} from '../model/project'
import {importProject,save} from '../storage/library'
import {setPrefs} from '../ui/preferences'
import {launch} from './runtime'
import {camera,changeTool,closeDialog,command,dialog,edit,editStand,editTier,goView,history,openPanel,problem,reveal,select,set,setExplosion,setSeat,stepSeat,workspace} from './store'

/** Something the app can do, by name, and what to do it with. Components send these as messages, and menus hold them. */
export type Action={readonly _tag:'Act';readonly name:string;readonly args:ReadonlyArray<unknown>}
const fields={name:Schema.String,args:Schema.Array(Schema.Unknown)}
/** The message of a component whose controls only act on the app. */
export const Action:Schema.Codec<Action>=Schema.TaggedStruct('Act',fields)
/** The same message, for a component that has messages of its own too. */
export const Acting={Act:fields}

type Work=(...args:never[])=>unknown
const known=new Map<string,Work>()
/** Names what a part of the interface can do. Calling one makes the message for it, and `perform` does it. */
export function actions<const T extends Record<string,Work>>(part:string,list:T){
 return Object.fromEntries(Object.entries(list).map(([key,work])=>{
 const name=part+'.'+key
 known.set(name,work)
 return[key,(...args:unknown[]):Action=>({_tag:'Act',name,args})]
 })) as Record<string,unknown> as {readonly [K in keyof T]:(...args:Parameters<T[K]>)=>Action}
}
export function perform({name,args}:Action){
 try{known.get(name)!(...args as never[])}catch(error){problem(error)}
}
const Perform=Command.make('Perform',{args:fields},action=>Effect.sync(()=>{
 perform({_tag:'Act',...action})
 return Component.noop
}))
/** Answers an action. It is the whole `update` of a component without state. */
export const acting=<Model,Msg,Events,L>($:Component.Step<Model,Msg,Events,never,L>,{name,args}:Action)=>$.run(Perform.make({name,args}))

export const saveNow=()=>{launch(save(true))}
export const openFile=()=>{launch(importProject)}

const app=actions('app',{
 set,select,dialog,closeDialog,openPanel,goView,workspace,changeTool,setSeat,camera,command,history,reveal,setExplosion,stepSeat,setPrefs,saveNow,openFile,
 change:(label:string,group:keyof Project,values:object,together?:boolean)=>edit(label,p=>Object.assign(p[group] as object,values),together),
 editTier:(label:string,side:Side,index:number,values:Partial<Tier>)=>editTier(label,side,index,t=>Object.assign(t,values)),
 editStand:(label:string,side:Side,values:Partial<Stand>,linked?:boolean)=>editStand(label,side,s=>Object.assign(s,values),linked),
 /** Does several things in order. */
 all:(...list:Action[])=>list.forEach(perform),
})
export const act={
 ...app,
 /** Changes some fields of one part of the design. */
 change:app.change as <K extends keyof Project>(label:string,group:K,values:Partial<Project[K]>,together?:boolean)=>Action,
}
