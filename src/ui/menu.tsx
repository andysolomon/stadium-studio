import {useCallback,useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {Check,ChevronDown} from 'lucide-react'
import {valueOf,type Choice} from './controls'

export type Action={label:string;icon?:ReactNode;shortcut?:string;run:()=>void;checked?:boolean;disabled?:boolean;danger?:boolean;separator?:boolean;info?:string}
type Anchor=Pick<DOMRect,'left'|'right'|'bottom'|'top'>
const margin=9
export function Popover({label,anchor,align='start',items,close,width=222,trigger}:{label:string;anchor:Anchor;align?:'start'|'end';items:Action[];close:(returnFocus?:boolean)=>void;width?:number;trigger?:HTMLButtonElement|null}){
 const box=useRef<HTMLDivElement>(null)
 const cleanup=useRef(close);cleanup.current=close
 useLayoutEffect(()=>{
 const el=box.current!
 const h=el.offsetHeight,w=el.offsetWidth
 const x=align==='end'?anchor.right-w:anchor.left
 const y=anchor.bottom+h+margin+6>innerHeight&&anchor.top>h+margin+6?anchor.top-h-6:anchor.bottom+6
 el.style.top=Math.max(margin,Math.min(y,innerHeight-h-margin))+'px'
 el.style.left=Math.max(margin,Math.min(x,innerWidth-w-margin))+'px'
 const focus=el.querySelector<HTMLElement>('[aria-checked=true]:not([disabled])')||el.querySelector<HTMLElement>('button:not([disabled])')
 focus?.focus({preventScroll:true});focus?.scrollIntoView({block:'nearest'})
 const avoid=(ev:Event)=>{if(!el.contains(ev.target as Node)&&!trigger?.contains(ev.target as Node))cleanup.current(false)}
 const resize=()=>cleanup.current()
 document.addEventListener('pointerdown',avoid,true)
 document.addEventListener('focusin',avoid,true)
 window.addEventListener('resize',resize)
 return()=>{document.removeEventListener('pointerdown',avoid,true);document.removeEventListener('focusin',avoid,true);window.removeEventListener('resize',resize)}
 },[align,anchor,trigger])
 const content=<div role="menu" aria-label={label} ref={box} className="pop" style={{width}} onKeyDown={e=>{
 const targets=Array.from(box.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
 const index=targets.indexOf(document.activeElement as HTMLButtonElement)
 let next=index
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
 if(e.key==='Tab'){close();return}
 if(e.key==='ArrowDown')next=(index+1)%targets.length
 else if(e.key==='ArrowUp')next=(index+targets.length-1)%targets.length
 else if(e.key==='Home')next=0
 else if(e.key==='End')next=targets.length-1
 else if(/^[a-z0-9]$/i.test(e.key)){
 const k=targets.findIndex((t,i)=>i>index&&t.innerText.trim().toLowerCase().startsWith(e.key.toLowerCase()))
 if(k>=0)next=k
 }else return
 e.preventDefault();e.stopPropagation();targets[next]?.focus()
 }}>
 {items.map((i,k)=><div key={i.label+k}>
 {i.separator&&<div className="pop-rule" role="separator"/>}
 <button type="button" role={i.checked!==undefined?'menuitemradio':'menuitem'} aria-checked={i.checked} tabIndex={-1} className={'pop-item'+(i.danger?' danger':'')} disabled={i.disabled} onClick={()=>{close();i.run()}}>
 {i.icon}<span className="grow">{i.label}{i.info&&<small>{i.info}</small>}</span>
 {i.checked&&<Check size={16}/>} {i.shortcut&&<kbd aria-hidden>{i.shortcut}</kbd>}
 </button></div>)}
 </div>
 return createPortal(content,document.querySelector("dialog[open]")??document.body)
}
export function Menu({label,items,children,className='icon-button',align='start',width,disabled=false}:{label:string;items:Action[];children:ReactNode;className?:string;align?:'start'|'end';width?:number;disabled?:boolean}){
 const [at,show]=useState<DOMRect>()
 const id=useId()
 const ref=useRef<HTMLButtonElement>(null)
 const close=useCallback((returnFocus=true)=>{show(undefined);if(returnFocus)ref.current?.focus({preventScroll:true})},[])
 function open(){if(at)close();else show(ref.current!.getBoundingClientRect())}
 return <>
 <button type="button" aria-label={label} title={label} ref={ref} className={className} id={id} aria-haspopup="menu" aria-expanded={!!at} disabled={disabled} onClick={open} onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open()}}}>{children}</button>
 {at&&<Popover label={label} anchor={at} trigger={ref.current} items={items} align={align} close={close} width={width}/>}
 </>
}
export function Dropdown<T extends string>({label,items,value,onChange,valueLabel,align='start',className='drop',children,width}:{label:string;items:readonly Choice<T>[];value:T;onChange:(v:T)=>void;valueLabel?:string;className?:string;align?:'start'|'end';children?:ReactNode;width?:number}){
 const options=items.map(valueOf)
 const selected=options.find(c=>c.value===value)
 return <Menu label={label+' · '+(valueLabel??selected?.label??value)} width={width} align={align} className={className} items={options.map(c=>({label:c.label,icon:c.icon,checked:c.value===value,disabled:c.disabled,run:()=>onChange(c.value)}))}>
 {children??<>{selected?.icon}<span className="truncate">{selected?.label??value}</span><ChevronDown size={14}/></>}
 </Menu>
}
