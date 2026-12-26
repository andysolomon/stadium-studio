import type {Layout} from '../engine/layout'
import type {Project} from '../model/project'
import {concourse} from '../geometry/concourse'
import {lookOf} from '../geometry/naming'
import {signLayout} from '../geometry/signage'
import {marker,pack,type Packed} from '../geometry/transfer'
import type {Context,Detail} from '../geometry/types'

/** What the page sends: the design as it now stands, or a concourse to draw from it. */
export type Ask={scene:{p:Project;l:Layout;q:Detail}}|{key:string;id:string;full:boolean}
export type Answer={key:string;id:string;full:boolean}&({parts:Packed[]}|{error:string})

/**
 * Draws concourses away from the page, so that walking or flying on is not held up while they are made. It keeps the
 * last design it was sent and draws from that. The page checks each answer against the design it has by then.
 */
export function rooms(){
 let ctx:Context|undefined
 return(ask:Ask):{answer?:Answer;transfer:ArrayBuffer[]}=>{
  if('scene' in ask){
   const {p,l,q}=ask.scene
   ctx={p,l,q,close:true,image:()=>undefined,signs:{...signLayout(lookOf(p,l),p.equipment.name||p.name),map:marker('signs')},skins:kind=>marker('skin:'+kind)}
   return{transfer:[]}
  }
  const {key,id,full}=ask
  try{
   const d=ctx?.l.decks.find(d=>d.key===key)
   if(!ctx||!d)throw new Error('No concourse '+key)
   const {parts,transfer}=pack(concourse(ctx,d,!full))
   return{answer:{key,id,full,parts},transfer}
  }catch(e){return{answer:{key,id,full,error:e instanceof Error?e.message:String(e)},transfer:[]}}
 }
}
