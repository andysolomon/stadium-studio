import {Schema} from 'effect'
import {Component,UiSchema,type View} from 'effect/ui'
import {Html,HtmlCommand} from 'effect/ui/html'
import {Check,ChevronDown,Minus,Plus} from 'lucide'
import {clamp} from '../model/project'
import {Icon} from './icons'
import {Units,type Preferences} from './preferences'

export type Choice<T extends string>=T|{readonly value:T;readonly label:string;readonly disabled?:boolean}
export const valueOf=<T extends string>(c:Choice<T>):{value:T;label:string;disabled?:boolean}=>typeof c==='string'?{value:c,label:c}:c

/** A button with an icon and text. The caller adds what a press does. */
export const Button=<M,C extends View.Children<M>>(h:Html.H<M>,className:string,...children:C)=>
 h.button.class(className).attr('type','button').children(...children)
/** An icon with a name instead of text. The caller adds what a press does. */
export const IconButton=<M>(h:Html.H<M>,label:string,icon:View.Content<M>,className='')=>
 h.button.class('icon-button',className).attrs({type:'button','aria-label':label,title:label}).children(icon)

type Segment<T extends string,M>=T|{readonly value:T;readonly label:string;readonly disabled?:boolean;readonly icon?:View.Content<M>}
export const SegmentButtons=<M,T extends string>(h:Html.H<M>,{label,items,value,to,className}:{label:string;items:readonly Segment<T,M>[];value:NoInfer<T>;to:(value:T)=>M;className?:string})=>
 h.div.class('segments',className).attrs({role:'group','aria-label':label}).children(items.map(entry=>{
 const c=typeof entry==='string'?{value:entry,label:entry}:entry
 return h.button.key(c.value).attrs({type:'button','aria-pressed':`${value===c.value}`}).disabled(!!c.disabled).on('click',to(c.value)).children(c.icon,h.span(c.label))
 }))

export const Select=<M,T extends string>(h:Html.H<M>,{label,key=label,items,value,to,compact=false,disabled=false}:{label:string;key?:string;items:readonly Choice<T>[];value:NoInfer<T>;to:(value:T)=>M;compact?:boolean;disabled?:boolean})=>{
 const id=h.id('select',key)
 return h.div.key('select '+key).class('select-row field-row',compact&&'compact').children(
 h.label.class(compact&&'sr-only').attr('for',id).children(label),
 h.div.class('select-box').children(
 h.select.id(id).attr('title',label).disabled(disabled).value(value).on('change',({value})=>to(value as T))
 .children(items.map(valueOf).map(c=>h.option.key(c.value).attr('value',c.value).disabled(!!c.disabled).children(c.label))),
 Icon(h,ChevronDown,14)))
}

export const Toggle=<M>(h:Html.H<M>,{label,checked,to,disabled=false,hint}:{label:string;checked:boolean;to:(checked:boolean)=>M;disabled?:boolean;hint?:string})=>
 h.label.class('toggle field-row').attr('title',hint).children(
 h.span(label),
 h.input.attrs({type:'checkbox',role:'switch'}).checked(checked).disabled(disabled).on('change',({checked})=>to(checked)),
 h.span.class('switch').attr('aria-hidden','true').children(h.span(checked&&Icon(h,Check,10).attr('stroke-width','3'))))

export const ColorField=<M>(h:Html.H<M>,{label,value,to}:{label:string;value:string;to:(color:string)=>M})=>{
 const id=h.id('color',label)
 return h.div.class('color-row field-row').children(
 h.label.attr('for',id).children(label),
 h.label.class('color-chip').children(
 h.input.id(id).attr('type','color').value(value).on('input',({value})=>to(value)),
 h.span.attr('aria-hidden','true').children(value.toUpperCase())))
}

export const PanelGroup=<M,C extends View.Children<M>>(h:Html.H<M>,{title,open=true}:{title:string;open?:boolean},children:C)=>
 h.details.key('group '+title).class('panel-group').attr('open',open?'':undefined).children(
 h.summary(Icon(h,ChevronDown,15),title),
 h.div.class('panel-content').children(children))

const Field=Html.ref('field','input')
const TextMessage=UiSchema.TaggedEnum({Typed:{value:Schema.String},Entered:{},Escaped:{},Left:{}})
const TextChange=UiSchema.TaggedEnum({Changed:{value:Schema.String}})
const TextInput=Html.component({
 name:'TextInput',
 props:Schema.Struct({label:Schema.String,value:Schema.String,limit:Schema.Number,instant:Schema.Boolean}),
 model:Schema.Struct({draft:Schema.NullOr(Schema.String)}),
 message:Schema.Union([TextMessage,Schema.Struct({_tag:Schema.tag('Replaced')})]),events:TextChange,
}).make({
 init:()=>({draft:null}),
 onPropsChange:(props,before)=>props.value===before.value?undefined:{_tag:'Replaced'},
 update:{
 Replaced:()=>({draft:null}),
 Typed:($,{value})=>$.props.instant?$.set({draft:value}).emit(TextChange.Changed({value})):$.set({draft:value}),
 Entered:$=>$.run(HtmlCommand.blur(Field,()=>Component.noop)),
 Escaped:$=>$.set({draft:null}).run(HtmlCommand.blur(Field,()=>Component.noop)),
 Left:$=>{
 const {draft}=$.model,{value,instant}=$.props
 return draft===null||draft===value||instant?$.set({draft:null}):$.set({draft:null}).emit(TextChange.Changed({value:draft}))
 },
 },
 view:(h,{draft})=>h.label.class('text-field').children(
 h.span(h.props.label),
 h.input.ref(Field).class('input').attrs({type:'text',maxlength:`${h.props.limit}`}).value(draft??h.props.value)
 .on('input',({value})=>TextMessage.Typed({value})).on('blur',TextMessage.Left())
 .on('keydown',({key})=>key==='Enter'?TextMessage.Entered():key==='Escape'?TextMessage.Escaped():undefined)),
})
/** Text that is sent on when the field is left, or as it is typed. */
export const TextField=<M>(h:Html.H<M>,{label,value,to,limit=60,instant=false}:{label:string;value:string;to:(value:string)=>M;limit?:number;instant?:boolean})=>
 TextInput(h,{key:label,props:{label,value,limit,instant},onEmit:{Changed:({value})=>to(value)}})

export type NumberProps={label:string;value:number;min:number;max:number;step?:number;unit?:string;slider?:boolean;buttons?:boolean;disabled?:boolean;decimals?:number}
const NumberMessage=UiSchema.TaggedEnum({
 Focused:{},Typed:{value:Schema.String},Left:{},Entered:{},Escaped:{},Stepped:{by:Schema.Number},Slid:{value:Schema.Number},
})
const NumberChange=UiSchema.TaggedEnum({Changed:{value:Schema.Number}})
const NumberInput=Html.component({
 name:'NumberInput',
 props:Schema.Struct({
 label:Schema.String,value:Schema.Number,min:Schema.Number,max:Schema.Number,step:Schema.optional(Schema.Number),unit:Schema.optional(Schema.String),
 slider:Schema.optional(Schema.Boolean),buttons:Schema.optional(Schema.Boolean),disabled:Schema.optional(Schema.Boolean),decimals:Schema.optional(Schema.Number),
 }),
 /** What is being typed, in the unit on screen. */
 model:Schema.Struct({draft:Schema.NullOr(Schema.String)}),
 message:NumberMessage,events:NumberChange,reads:{units:Units},
}).make({
 init:()=>({draft:null}),
 update:($,message)=>{
 const {value,step=1,min,max}=$.props,{scale}=shownIn($.reads.units,$.props.unit),{draft}=$.model
 const typed=()=>draft===null?value:Number(draft)/scale
 /** Every way of setting the number ends here: on a step, within its limits. */
 const commit=(v:number)=>{
 const next=$.set({draft:null}),result=clamp(Number((Math.round(v/step)*step).toFixed(6)),min,max)
 return Number.isFinite(v)&&result!==value?next.emit(NumberChange.Changed({value:result})):next
 }
 return NumberMessage.match(message,{
 Focused:()=>$.run(HtmlCommand.select(Field,()=>Component.noop)),
 Typed:({value})=>$.set({draft:value}),
 Left:()=>draft?.trim()?commit(typed()):$.set({draft:null}),
 Entered:()=>$.run(HtmlCommand.blur(Field,()=>Component.noop)),
 Escaped:()=>$.set({draft:null}).run(HtmlCommand.blur(Field,()=>Component.noop)),
 Stepped:({by})=>commit(typed()+by*step),
 Slid:({value})=>commit(value),
 })
 },
 view:(h,{draft})=>{
 const {label,value,min,max,step=1,unit='',slider,buttons,disabled=false,decimals}=h.props,{scale,suffix}=shownIn(h.reads.units,unit)
 const precision=decimals??(suffix==='ft'?2:Math.min(4,String(Number((step*scale).toFixed(5))).split('.')[1]?.length??0))
 const display=(value*scale).toFixed(precision),id=h.id('number')
 return h.div.class('number-field',slider&&'with-slider').children(
 h.div.class('field-row').children(
 h.label.attr('for',id).children(label),
 h.div.class('number-input',buttons&&'steppers').children(
 buttons&&IconButton(h,`Decrease ${label}`,Icon(h,Minus,14)).disabled(disabled||value<=min).on('click',NumberMessage.Stepped({by:-1})),
 h.input.ref(Field).id(id).attrs({'aria-label':label+(suffix&&` (${suffix})`),title:label,type:'number',inputmode:precision?'decimal':'numeric',min:`${min*scale}`,max:`${max*scale}`,step:'any'})
 .value(draft??display).disabled(disabled)
 .on('focus',NumberMessage.Focused()).on('input',({value})=>NumberMessage.Typed({value})).on('blur',NumberMessage.Left())
 .on('keydown',({key,shift})=>key==='Enter'?NumberMessage.Entered():key==='Escape'?NumberMessage.Escaped():key==='ArrowUp'||key==='ArrowDown'?NumberMessage.Stepped({by:(key==='ArrowUp'?1:-1)*(shift?10:1)}):undefined,{preventDefault:true}),
 suffix&&h.span.attr('aria-hidden','true').children(suffix),
 buttons&&IconButton(h,`Increase ${label}`,Icon(h,Plus,14)).disabled(disabled||value>=max).on('click',NumberMessage.Stepped({by:1})))),
 slider&&h.input.class('range').attrs({type:'range',min:`${min}`,max:`${max}`,step:`${step}`,'aria-label':label+' slider','aria-valuetext':display+' '+suffix})
 .value(`${value}`).disabled(disabled).style({'--fill':`${(value-min)/(max-min)*100}%`}).on('input',({value})=>NumberMessage.Slid({value:Number(value)})))
 },
})
/** Lengths are kept in meters and shares from 0 to 1, whatever is on screen. */
const shownIn=(units:Preferences['units'],unit='')=>units==='ft'&&unit==='m'?{scale:1/.3048,suffix:'ft'}:{scale:unit==='%'?100:1,suffix:unit}
/** A number with its unit. It changes when the field is left, with the arrow keys, the buttons or the slider. Two with one label need a `key` each. */
export const Numeric=<M>(h:Html.H<M>,{to,key,...props}:NumberProps&{to:(value:number)=>M;key?:string})=>
 NumberInput(h,{key:key??props.label,props,onEmit:{Changed:({value})=>to(value)}})
