import type {Html} from 'effect/ui/html'
import type {Deck,Layout} from '../engine/layout'
import {sample,subdivisions,type Edge} from '../engine/plan'
import type {Project,Segment,Tier} from '../model/project'

/** Attributes as text, for drawings, where most of them are numbers. */
export const at=<T extends Record<string,string|number|undefined>>(values:T)=>
 Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v===undefined?undefined:String(v)])) as {readonly [K in keyof T]:string|undefined}

/** What a browser shows when the pointer rests on a part of a drawing. */
export const Title=<M>(h:Html.H<M>,text:string)=>h.el('title').children(text)

const rad=(n:number)=>n*180/Math.PI
export const rakeAngle=(t:Tier)=>rad(Math.atan(t.rise/t.depth))
export function profilePath(d:Deck,sy=1){
 let result=`M${d.front.d0} ${-d.front.y0*sy}`
 for(const r of d.rows)result+=`H${r.front.d0} V${-r.front.y0*sy} H${r.back.d0}`
 const t=d.config
 return result+`v${t.thickness*sy} L${d.front.d0} ${(-d.front.y0+t.thickness)*sy} Z`
}
export const Steps=<M>(h:Html.H<M>,angle:number)=>{
 const w=5.9,rise=w*Math.tan(angle*Math.PI/180)
 return h.svg.class('step-design').attrs({viewBox:'0 0 68 43',fill:'none','aria-hidden':'true'}).children(
 h.path.attrs({d:'M6 36H62M6 31H62M6 26H62M6 21H62M6 16H62M6 11H62',stroke:'currentColor',opacity:'0.15','stroke-dasharray':'1 4'}),
 h.path.attrs({d:`M8 34 ${('h'+w+'v-'+rise).repeat(8)}h3v4L8 38Z`,fill:'currentColor','fill-opacity':'0.08',stroke:'currentColor','stroke-width':'1.02','stroke-linejoin':'round'}),
 h.path.attrs({d:`M8 30 l47 -${8*rise}`,stroke:'currentColor','stroke-dasharray':'2 3',opacity:'.55'}))
}
export const sectionAngle=(d:Deck)=>rad(Math.atan2(d.back.y0-d.front.y0,d.back.d0-d.front.d0))
export const MiniSection=<M>(h:Html.H<M>,d:Deck)=>{
 const rise=d.back.y0-d.front.y0,w=d.back.d0-d.front.d0
 const k=Math.min(222/Math.max(w,.1),84/Math.max(rise,.1))
 const angle=sectionAngle(d)
 return h.svg.class('mini-section').attrs({viewBox:'0 0 248 102','aria-hidden':'true'}).children(
 h.path.attrs({d:'M12 91H233M12 10V91',stroke:'currentColor',opacity:'.3',fill:'none','stroke-dasharray':'2 4'}),
 h.g.attr('transform',`translate(${(248-w*k)/2} 87) scale(${k}) translate(${-d.front.d0} ${d.front.y0})`).children(
 h.path.attrs(at({d:profilePath(d),stroke:'var(--accent)','stroke-width':1.36/k,fill:'var(--accent)','fill-opacity':.2,'stroke-linejoin':'round'})),
 d.rows.map(r=>h.circle.key(`${r.index}`).attrs(at({cx:r.mid.d0,cy:-r.front.y0-.45,r:Math.min(.148,.96/k),fill:'var(--accent)'})))),
 h.path.attrs({d:`M53 90 A35 35 0 0 0 ${18+35*Math.cos(angle*Math.PI/180)} ${90-35*Math.sin(angle*Math.PI/180)}`,stroke:'var(--accent)',fill:'none','stroke-width':'1.1'}),
 h.svgText.attrs({x:'224',y:'83','text-anchor':'end',fill:'var(--accent)','font-family':'var(--mono)','font-size':'11'}).children(angle.toFixed(1)+'°'))
}
export function planCoord(l:Layout,part:Segment,e:Edge,t:number){
 const p=sample(l.plan,part,t,e)
 return [-p.z,p.x] as const
}
export function planArc(l:Layout,part:Segment,front:Edge,back:Edge,u=0,v=1){
 const n=Math.max(1,subdivisions(l.plan,part))
 const points=[]
 const m=(a:number)=>u+(v-u)*a/n
 for(let i=0;i<=n;i++)points.push(planCoord(l,part,front,m(i)))
 for(let i=n;i>=0;i--)points.push(planCoord(l,part,back,m(i)))
 return 'M'+points.map(v=>v.map(x=>x.toFixed(2)).join(' ')).join(' L')+' Z'
}
export const PlanThumb=<M>(h:Html.H<M>,p:Project,l:Layout)=>{
 const r=l.radius,ev=l.event,w=ev.surfaceLength,b=ev.surfaceWidth,{stage}=ev
 return h.svg.class('plan-thumb').attrs({viewBox:`${-r} ${-r*.91} ${r*2} ${r*1.82}`,'aria-hidden':'true'}).children(
 stage?[
 h.rect.attrs(at({x:-l.plan.a+1,y:-l.plan.b+1,width:(l.plan.a-1)*2,height:(l.plan.b-1)*2,rx:l.plan.radius,fill:'#6b737a',opacity:'.28'})),
 stage.kind==='center'?h.circle.attrs(at({cx:-stage.z,cy:stage.x,r:stage.w/2,fill:'#262c34'})):h.rect.attrs(at({x:-stage.z-stage.l/2,y:stage.x-stage.w/2,width:stage.l,height:stage.w,fill:'#262c34'})),
 ]:[
 h.rect.attrs(at({x:-ev.centerZ-w/2,y:-b/2,width:w,height:b,rx:'.7',fill:p.sport.color,opacity:'.58'})),
 h.path.attrs({d:`M${-ev.centerZ} ${-b/2}v${b}`,stroke:'var(--panel)','stroke-width':'1.2'}),
 h.circle.attrs(at({cx:-ev.centerZ,r:b*.117,fill:'none',stroke:'var(--panel)','stroke-width':'1.2'})),
 ],
 l.decks.map(d=>h.path.key(d.key).attrs(at({d:planArc(l,d.part,d.front,d.back),fill:d.level%2?p.seating.pattern.secondary:p.seating.pattern.primary,opacity:ev.blockedParts.includes(d.part)?.35:1,stroke:'var(--panel)','stroke-width':r*.017}))))
}
