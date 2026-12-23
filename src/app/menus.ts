import type {IconNode} from 'lucide'
import {perform,actions,type Action} from './actions'
import {store} from './registry'
import {current,set} from './store'

export type MenuItem={label:string;action:Action;icon?:IconNode;shortcut?:string;checked?:boolean;disabled?:boolean;danger?:boolean;separator?:boolean;info?:string}
/** `id` is the button the menu hangs from. */
export type Menu={id:string;label:string;anchor:Pick<DOMRect,'left'|'right'|'bottom'|'top'>;items:readonly MenuItem[];align?:'start'|'end';width?:number}
/** One menu is open at a time. */
export const menuStore=store<'Menu',{open?:Menu}>('Menu',{})

/** Closes the open menu, or the one on a component in the model or the tree. */
export function closeMenu(returnFocus=true){
 const {open}=menuStore.getState()
 if(current().context)set({context:undefined})
 if(!open)return
 menuStore.setState({open:undefined})
 if(returnFocus)document.getElementById(open.id)?.focus({preventScroll:true})
}
export const menus=actions('menu',{
 toggle(menu:Omit<Menu,'anchor'>){
 if(menuStore.getState().open?.id===menu.id)closeMenu()
 else menuStore.setState({open:{...menu,anchor:document.getElementById(menu.id)!.getBoundingClientRect()}})
 },
 pick(action:Action){closeMenu();perform(action)},
})
