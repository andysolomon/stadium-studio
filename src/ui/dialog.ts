import {Effect,Queue,Schema,Stream} from 'effect'
import {Mount,type View} from 'effect/ui'
import type {Html} from 'effect/ui/html'
import {X} from 'lucide'
import {IconButton} from './controls'
import {Icon} from './icons'
import {Overlays} from './Overlays'

/** What had the focus before the first dialog opened. One dialog can give way to another before the focus goes back. */
let opener:Element|null=null,open=0
/** Shows a `dialog` over the page with the focus on `first`. Reports each press outside of it. */
const ShowModal=Mount.makeStream('ShowModal',{args:{first:Schema.String}},(el:HTMLDialogElement,{first})=>Stream.callback<void>(queue=>Effect.acquireRelease(Effect.sync(()=>{
 if(!open++)opener=document.activeElement
 el.showModal()
 el.querySelector<HTMLElement>(first)?.focus({preventScroll:true})
 el.addEventListener('click',ev=>{
 if(ev.target!==el)return
 const box=el.getBoundingClientRect()
 if(ev.clientX<box.left||ev.clientX>box.right||ev.clientY<box.top||ev.clientY>box.bottom)Queue.offerUnsafe(queue,undefined)
 })
 }),()=>Effect.sync(()=>{
 el.close()
 if(!--open&&opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true})
 }))))

/** Native dialogs confine focus, support Escape, and return focus to their trigger. */
export const Modal=<M,C extends View.Children<M>>(h:Html.H<M>,{title,close,className,description}:{title:string;close:NoInfer<M>;className?:string;description?:string},children:C)=>{
 const heading=h.id('title'),about=h.id('about')
 return h.dialog.class('modal',className).attrs({'aria-labelledby':heading,'aria-describedby':description&&about})
 .on('cancel',close,{preventDefault:true}).onMount(ShowModal({first:'[data-initial-focus]'}).pipe(Mount.map(()=>close))).children(
 h.header.class('modal-head').children(h.h2.id(heading).children(title),IconButton(h,'Close dialog',Icon(h,X,19)).on('click',close)),
 description&&h.p.class('modal-description').id(about).children(description),
 h.div.class('modal-body').children(children),
 Overlays(h,{}))
}
/** A side panel over the page, on a screen that has no room for it beside the model. */
export const Drawer=<M,C extends View.Children<M>>(h:Html.H<M>,{label,side,close}:{label:string;side:'left'|'right';close:NoInfer<M>},children:C)=>
 h.dialog.key(side).class('drawer',side).attr('aria-label',label).on('cancel',close,{preventDefault:true})
 .onMount(ShowModal({first:'[aria-label="Close properties"],[aria-label="Close project tree"]'}).pipe(Mount.map(()=>close))).children(...children,Overlays(h,{}))
