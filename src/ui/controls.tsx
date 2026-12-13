import {type ButtonHTMLAttributes,type ReactNode,useEffect,useId,useLayoutEffect,useRef,useState} from 'react'
import {Check,ChevronDown,Minus,Plus,X} from 'lucide-react'
import {clamp} from '../model/project'
import {usePrefs} from './preferences'

export type Choice<T extends string>=T|{value:T;label:string;icon?:ReactNode;disabled?:boolean}
export const valueOf=<T extends string,>(c:Choice<T>)=>typeof c==='string'?{value:c,label:c}:c
export function IconButton({label,children,className='',...rest}:ButtonHTMLAttributes<HTMLButtonElement>&{label:string}){
 return <button type="button" {...rest} className={'icon-button '+className} aria-label={label} title={rest.title??label}>{children}</button>
}
export function SegmentButtons<T extends string>({items,value,onChange,label,className=''}:{label:string;items:readonly Choice<T>[];value:T;onChange:(v:T)=>void;className?:string}){
 return <div className={'segments '+className} role="group" aria-label={label}>{items.map(entry=>{
 const c=valueOf(entry)
 return <button key={c.value} type="button" disabled={c.disabled} aria-pressed={value===c.value} onClick={()=>onChange(c.value)}>{c.icon}<span>{c.label}</span></button>
 })}</div>
}
export function Select<T extends string>({label,items,value,onChange,compact=false,disabled=false,icon,help}:{label:string;items:readonly Choice<T>[];value:T;onChange:(v:T)=>void;compact?:boolean;disabled?:boolean;icon?:ReactNode;help?:string}){
 const id=useId()
 return <div className={'select-row field-row'+(compact?' compact':'')}>
 <label htmlFor={id} className={compact?'sr-only':''}>{label}</label>
 <div className="select-box">{icon}<select title={help??label} id={id} disabled={disabled} value={value} onChange={e=>onChange(e.target.value as T)}>
 {items.map(x=>{const c=valueOf(x);return <option key={c.value} value={c.value} disabled={c.disabled}>{c.label}</option>})}
 </select><ChevronDown size={14} aria-hidden/>
 </div></div>
}
export function Toggle({label,checked,onChange,disabled=false,hint}:{label:string;checked:boolean;onChange:(v:boolean)=>void;disabled?:boolean;hint?:string}){
 return <label className="toggle field-row" title={hint}><span>{label}</span><input type="checkbox" role="switch" checked={checked} onChange={e=>onChange(e.target.checked)} disabled={disabled}/><span className="switch" aria-hidden><span>{checked&&<Check size={10} strokeWidth={3}/>}</span></span></label>
}
export function ColorField({label,value,onChange}:{label:string;value:string;onChange:(color:string)=>void}){
 const id=useId()
 return <div className="color-row field-row">
 <label htmlFor={id}>{label}</label><label className="color-chip"><input id={id} value={value} type="color" onChange={e=>onChange(e.target.value)}/><span aria-hidden>{value.toUpperCase()}</span></label></div>
}
export function TextField({label,value,onChange,limit=60,placeholder='',instant=false}:{label:string;value:string;onChange:(value:string)=>void;limit?:number;placeholder?:string;instant?:boolean}){
 const [text,set]=useState(value)
 useEffect(()=>set(value),[value])
 const escape=useRef(false)
 return <label className="text-field"><span>{label}</span><input className="input" type="text" value={text} maxLength={limit} placeholder={placeholder} onFocus={()=>escape.current=false} onChange={e=>{set(e.target.value);if(instant)onChange(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape'){e.stopPropagation();escape.current=true;set(value);e.currentTarget.blur()}}} onBlur={()=>{if(!escape.current&&text!==value&&!instant)onChange(text);set(value)}}/></label>
}
export type NumberProps={label:string;value:number;onChange:(v:number)=>void;min:number;max:number;step?:number;unit?:string;slider?:boolean;buttons?:boolean;disabled?:boolean;decimals?:number;help?:string}
export function Numeric({label,value,onChange,min,max,step=1,unit='',slider=false,buttons=false,disabled=false,decimals,help}:NumberProps){
 const units=usePrefs(p=>p.units),imperial=units==='ft'&&unit==='m'
 const scale=imperial?1/.3048:unit==='%'?100:1
 const suffix=imperial?'ft':unit
 const precision=decimals??(imperial?2:Math.min(4,String(Number((step*scale).toFixed(5))).split('.')[1]?.length??0))
 const display=(value*scale).toFixed(precision), id=useId()
 const [draft,setDraft]=useState<string|null>(null)
 const cancel=useRef(false)
 function commit(v:number){
 if(!Number.isFinite(v))return
 const result=clamp(Number((Math.round(v/step)*step).toFixed(6)),min,max)
 if(value!==result)onChange(result)
 }
 const increase=(n:number)=>()=>commit(value+step*n)
 return <div className={'number-field'+(slider?' with-slider':'')} title={help}>
 <div className="field-row">
 <label htmlFor={id}>{label}</label>
 <div className={'number-input'+(buttons?' steppers':'')}>
 {buttons&&<IconButton label={`Decrease ${label}`} onClick={increase(-1)} disabled={disabled||value<=min}><Minus size={14}/></IconButton>}
 <input aria-label={label+(suffix?' ('+suffix+')':'')} title={help||label} id={id} type="number" inputMode={precision?'decimal':'numeric'} min={min*scale} max={max*scale} step="any" value={draft??display} disabled={disabled}
 onFocus={e=>{cancel.current=false;e.currentTarget.select()}} onChange={e=>setDraft(e.target.value)}
 onBlur={()=>{if(!cancel.current&&draft!==null&&draft.trim())commit(Number(draft)/scale);setDraft(null)}}
 onKeyDown={e=>{
 if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
 if(e.key==='Escape'){cancel.current=true;e.stopPropagation();e.currentTarget.blur()}
 if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();const v=draft===null?value:Number(draft)/scale;setDraft(null);commit(v+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1)*step)}
 }}/>
 {suffix&&<span aria-hidden>{suffix}</span>}
 {buttons&&<IconButton label={`Increase ${label}`} onClick={increase(1)} disabled={disabled||value>=max}><Plus size={14}/></IconButton>}
 </div>
 </div>
 {slider&&<input className="range" type="range" min={min} max={max} step={step} disabled={disabled} aria-label={label+' slider'} aria-valuetext={display+' '+suffix} value={value} onChange={e=>commit(Number(e.target.value))} style={{'--fill':((value-min)/(max-min)*100)+'%'} as React.CSSProperties}/>}
 </div>
}
export function PanelGroup({title,children,open=true,icon}:{title:string;children:ReactNode;open?:boolean;icon?:ReactNode}){
 return <details className="panel-group" open={open}><summary><ChevronDown size={15}/>{icon}{title}</summary><div className="panel-content">{children}</div></details>
}
/** Native dialogs confine focus, support Escape, and return focus to their trigger. */
export function Modal({title,close,children,className='',description}:{title:string;close:()=>void;children:ReactNode;className?:string;description?:string}){
 const ref=useRef<HTMLDialogElement>(null),h=useId(),d=useId()
 useLayoutEffect(()=>{
 const el=ref.current!
 const previous=document.activeElement as HTMLElement|null
 el.showModal()
 const target=el.querySelector<HTMLElement>('[data-initial-focus]')
 target?.focus({preventScroll:true})
 return()=>{el.close();if(previous?.isConnected)previous.focus({preventScroll:true})}
 },[])
 return <dialog ref={ref} aria-labelledby={h} aria-describedby={description?d:undefined} className={'modal '+className} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current){const box=ref.current.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close()}}}>
 <header className="modal-head"><h2 id={h}>{title}</h2><IconButton label="Close dialog" onClick={close}><X size={19}/></IconButton></header>
 {description&&<p className="modal-description" id={d}>{description}</p>}
 <div className="modal-body">{children}</div>
 </dialog>
}

