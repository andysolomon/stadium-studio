import {Schema} from 'effect'
import {Html} from 'effect/ui/html'
import {Action,acting} from '../app/actions'
import {menuStore} from '../app/menus'
import {active,editorStore} from '../app/store'
import {PopMenu} from './menu'
import {actionsFor} from './SceneTree'

/** The open menu and the last notice. An open dialog holds them, since the rest of the page is out of reach behind it. */
export const Overlays=Html.component({
 name:'Overlays',model:Schema.Null,message:Action,reads:{editor:editorStore.shared,menu:menuStore.shared},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {editor:e,menu:{open}}=h.reads,{notice,context:at}=e
 const menu=at?{id:'component',label:'Component options',anchor:{left:at.x,right:at.x,top:at.y,bottom:at.y},items:actionsFor(e,active(e))}:open
 return h.div(
 menu&&PopMenu(h,menu),
 h.div.attrs({'aria-live':notice?.error?'assertive':'polite','aria-atomic':'true'}).children(
 notice&&h.div.key(`${notice.id}`).class('snackbar',notice.error&&'error').children(notice.message)))
 },
})
