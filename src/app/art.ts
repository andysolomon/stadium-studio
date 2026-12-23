import {store} from './registry'
import {currentDeck,current,edit,notify,type Editor,type ArtworkScope} from './store'
import {type Pattern,type Project,patternFor,sides} from '../model/project'
import type {Deck} from '../engine/layout'

type Drafts={drafts:Record<string,Pattern>;compare:boolean}
export const artStore=store<'Art',Drafts>('Art',{drafts:{},compare:false})
export function artworkKey(e:Editor,d:Deck){
 const scope=e.scope
 const key=scope==='All seats'?'':scope==='Stand'?d.part:scope==='Tier'?d.key:d.key+':'+e.section
 return{key,id:e.project.id+'/'+key}
}
export function applied(p:Project,d:Deck,scope:ArtworkScope,section:number){
 if(scope==='All seats')return p.seating.pattern
 if(scope==='Stand')return p.seating.overrides[d.part]||p.seating.pattern
 return patternFor(p,d.part,d.level,scope==='Section'?section:undefined)
}
export function pending(e:Editor,d:Deck){
 const {id}=artworkKey(e,d)
 return artStore.getState().drafts[id]
}
export function stagePattern(update:Partial<Pattern>){
 const e=current(),d=currentDeck(e)
 if(!d)return
 const {id}=artworkKey(e,d)
 const a=pending(e,d)??applied(e.project,d,e.scope,e.section)
 artStore.setState(s=>({drafts:{...s.drafts,[id]:{...a,...update}},compare:false}))
}
export function discardPattern(e=current()){
 const d=currentDeck(e)
 if(!d)return
 const {id}=artworkKey(e,d)
 const drafts={...artStore.getState().drafts}
 delete drafts[id]
 artStore.setState({drafts,compare:false})
}
function installPattern(p:Project,e:Editor,d:Deck,a:Pattern){
 const {key}=artworkKey(e,d)
 if(key==='')p.seating.pattern=a
 else p.seating.overrides[key]=a
 for(const side of sides)for(const [level,tier] of p.stands[side].tiers.entries()){
 if((!key||d.part===side&&(e.scope==='Stand'||d.level===level))&&!tier.locked&&!p.stands[side].locked)delete tier.paint
 }
}
export function applyPattern(){
 const e=current(),d=currentDeck(e)
 if(!d)return
 const a=pending(e,d)
 if(!a)return
 edit('Apply seat mosaic',p=>installPattern(p,e,d,a),false)
 discardPattern(e)
 notify('Seat colors applied to '+e.scope.toLowerCase()+'.')
}
export function previewArt(e:Editor){
 if(e.view!=='Mosaic'||artStore.getState().compare)return e.project
 const d=currentDeck(e)
 if(!d)return e.project
 const a=pending(e,d)
 if(!a)return e.project
 const p=structuredClone(e.project)
 installPattern(p,e,d,a)
 return p
}
