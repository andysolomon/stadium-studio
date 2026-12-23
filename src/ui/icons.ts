import type {IconNode} from 'lucide'
import type {Html} from 'effect/ui/html'

/** A Lucide icon. The control around it says what it means, so it is hidden from assistive technology. */
export const Icon=<M>(h:Html.H<M>,icon:IconNode,size=24,name?:string)=>
 h.svg.class('lucide',name).attrs({
 width:`${size}`,height:`${size}`,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',
 }).children(icon.map(([tag,attributes])=>h.el(tag).attrs(Object.fromEntries(Object.entries(attributes).map(([k,v])=>[k,String(v)])))))
