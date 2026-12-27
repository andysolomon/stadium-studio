/** The look of a venue's interiors, and how it numbers its blocks of seats and its ways in. */
import type {Deck,Layout} from '../engine/layout'
import {characterOf} from '../interiors/character'
import {type Look,lookFor} from '../interiors/look'
import type {Project,Segment} from '../model/project'

/** The look of a project's interiors: its brief's, filled in from its tradition and colour. */
export function lookOf(p:Project,l:Layout):Look{
 const b=l.interiors?.brief
 return lookFor(b?b.archetype!=='European football'&&b.archetype!=='World football':p.sport.kind==='American football',p.equipment.brand,characterOf(p))
}
/** The number on a vomitory: the hundred of its level and then its place round the bowl, or its place alone where the venue numbers them in one run. */
export function sectionNumber(l:Layout,d:Deck,section:number,plain=false){
 let before=0
 for(const z of l.zones){
  if(z.part===d.part)break
  before+=z.decks.find(x=>x.level===d.level)?.config.sections??0
 }
 return plain?before+section+1:(d.level+1)*100+(before+section)%99+1
}
/** How many ways in come before a stand's own, going round the bowl. */
export function gatesBefore(l:Layout,part:Segment){
 let n=0
 for(const z of l.zones){
  if(z.part===part)break
  for(const d of z.decks)n+=l.walks[d.key]?.gates.length??0
 }
 return n
}
