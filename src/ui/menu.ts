import {Effect,Schema} from 'effect'
import {Component,Mount,type View} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {Check,ChevronDown,type IconNode} from 'lucide'
import {Action,acting} from '../app/actions'
import {closeMenu,menus,menuStore,type Menu,type MenuItem} from '../app/menus'
import {part} from '../app/registry'
import {valueOf,type Choice} from './controls'
import {Icon} from './icons'

const margin=9
/** Places the menu by its button, moves the focus through it, and closes it when the person turns to something else. */
const Popover=Mount.make('Popover',{args:{id:Schema.String,anchor:Schema.Any,align:Schema.String}},(el:HTMLElement,{id,anchor,align})=>Effect.andThen(Effect.acquireRelease(Effect.sync(()=>{
 const h=el.offsetHeight,w=el.offsetWidth
 const x=align==='end'?anchor.right-w:anchor.left
 const y=anchor.bottom+h+margin+6>innerHeight&&anchor.top>h+margin+6?anchor.top-h-6:anchor.bottom+6
 el.style.top=Math.max(margin,Math.min(y,innerHeight-h-margin))+'px'
 el.style.left=Math.max(margin,Math.min(x,innerWidth-w-margin))+'px'
 const focus=el.querySelector<HTMLElement>('[aria-checked=true]:not([disabled])')||el.querySelector<HTMLElement>('button:not([disabled])')
 focus?.focus({preventScroll:true});focus?.scrollIntoView({block:'nearest'})
 const over=new AbortController(),{signal}=over
 const avoid=(ev:Event)=>{const at=ev.target as Node;if(!el.contains(at)&&!document.getElementById(id)?.contains(at))closeMenu(false)}
 document.addEventListener('pointerdown',avoid,{capture:true,signal})
 document.addEventListener('focusin',avoid,{capture:true,signal})
 window.addEventListener('resize',()=>closeMenu(),{signal})
 el.addEventListener('keydown',ev=>{
 const targets=Array.from(el.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
 const index=targets.indexOf(document.activeElement as HTMLButtonElement)
 let next=index
 if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();closeMenu();return}
 if(ev.key==='Tab'){closeMenu();return}
 if(ev.key==='ArrowDown')next=(index+1)%targets.length
 else if(ev.key==='ArrowUp')next=(index+targets.length-1)%targets.length
 else if(ev.key==='Home')next=0
 else if(ev.key==='End')next=targets.length-1
 else if(/^[a-z0-9]$/i.test(ev.key)){
 const k=targets.findIndex((t,i)=>i>index&&t.innerText.trim().toLowerCase().startsWith(ev.key.toLowerCase()))
 if(k>=0)next=k
 }else return
 ev.preventDefault();ev.stopPropagation();targets[next]?.focus()
 },{signal})
 return over
}),over=>Effect.sync(()=>over.abort())),Effect.succeed(Component.noop)))

export const PopMenu=(h:Html.H<Action>,{id,label,anchor,items,align='start',width=222}:Menu)=>
 h.div.key(`${id} ${anchor.left} ${anchor.top}`).class('pop').attrs({role:'menu','aria-label':label}).style({width:`${width}px`}).onMount(Popover({id,anchor,align})).children(items.map((i,k)=>
 h.div.key(i.label+k).children(
 i.separator&&h.div.class('pop-rule').attr('role','separator'),
 h.button.class('pop-item',i.danger&&'danger').attrs({type:'button',role:i.checked!==undefined?'menuitemradio':'menuitem','aria-checked':i.checked===undefined?undefined:`${i.checked}`,tabindex:'-1'}).disabled(!!i.disabled).on('click',menus.pick(i.action)).children(
 i.icon&&Icon(h,i.icon),h.span.class('grow').children(i.label,i.info&&h.small(i.info)),
 i.checked&&Icon(h,Check,16),' ',i.shortcut&&h.kbd.attr('aria-hidden','true').children(i.shortcut)))))

/** Closes the menu with the button it hangs from. */
const Trigger=Mount.make('Trigger',{},(el:HTMLElement)=>Effect.acquireRelease(Effect.succeed(Component.noop),()=>Effect.sync(()=>{
 if(menuStore.getState().open?.id===el.id)closeMenu(false)
})))
const MenuTrigger=Html.component({
 name:'MenuButton',
 props:Schema.Struct({label:Schema.String,className:Schema.String,disabled:Schema.Boolean,items:Schema.Any,align:Schema.Any,width:Schema.Any}),
 model:Schema.Null,message:Action,slots:['face'],reads:{open:part('OpenMenu',menuStore,({open})=>open?.id)},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {label,className,disabled,items,align,width}=h.props,id=h.id('menu'),toggle=menus.toggle({id,label,items,align,width})
 return h.button.id(id).class(className).attrs({type:'button','aria-label':label,title:label,'aria-haspopup':'menu','aria-expanded':`${h.reads.open===id}`}).disabled(disabled).onMount(Trigger())
 .on('click',toggle).on('keydown',({key})=>key==='ArrowDown'||key==='ArrowUp'?toggle:undefined,{preventDefault:true})
 .children(h.slots.face)
 },
})
type ButtonOptions={key?:string;className?:string;align?:'start'|'end';width?:number;disabled?:boolean}
/** A button that opens a menu. Its `key` stays the same while its label changes. */
export const MenuButton=<M,C extends View.Children<M>>(h:Html.H<M>,{label,items,key=label,className='icon-button',align,width,disabled=false}:ButtonOptions&{label:string;items:readonly MenuItem[]},face:C)=>
 MenuTrigger(h,{key,props:{label,items,className,align,width,disabled},slots:{face}})

type Option<T extends string>=Choice<T>&(string|{readonly icon?:IconNode})
/** A menu of choices, with the chosen one on its face. */
export const Dropdown=<M,T extends string,C extends View.Children<M>=never>(h:Html.H<M>,{label,items,value,to,valueLabel,className='drop',...options}:ButtonOptions&{label:string;items:readonly Option<T>[];value:NoInfer<T>;to:(value:T)=>Action;valueLabel?:string},face?:C)=>{
 const list=items.map(c=>({...valueOf<T>(c),icon:typeof c==='string'?undefined:c.icon})),selected=list.find(c=>c.value===value)
 return MenuButton(h,{key:label,...options,className,label:label+' · '+(valueLabel??selected?.label??value),
 items:list.map(c=>({label:c.label,icon:c.icon,checked:c.value===value,disabled:c.disabled,action:to(c.value)}))},
 face??[selected?.icon&&Icon(h,selected.icon),h.span.class('truncate').children(selected?.label??value),Icon(h,ChevronDown,14,'lucide-chevron-down')])
}
