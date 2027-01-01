import {Effect,Queue,Schema,Stream} from 'effect'
import {Command,Component,Mount,UiSchema} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {ChevronDown,Eye,EyeOff,Layers,Minus,Plus,Ruler,SlidersHorizontal} from 'lucide'
import {act,acting,Acting,Action,actions} from '../app/actions'
import {byIdentity,store} from '../app/registry'
import {remember} from '../app/remember'
import {active,editorStore,fmt,goView,openPanel,select,set,type Editor} from '../app/store'
import type {RiserBlock} from '../engine/event'
import {hospitalityStudy} from '../engine/hospitality-study'
import {hasRoof,roofDepth,type Deck,type Layout} from '../engine/layout'
import {bowlFloor,flat,sample,shifted,type Edge} from '../engine/plan'
import {sectionName} from '../geometry/naming'
import {bandReview,planFit} from '../geometry/band-review'
import {facadeLean,occupiedTop} from '../geometry/facade'
import {clamp,isSide,scopedName,sides,targetInfo,tierKey,type Project,type Side,type Target} from '../model/project'
import {IconButton,SegmentButtons} from './controls'
import {Icon} from './icons'
import {Dropdown} from './menu'
import {MosaicView} from './Mosaic'
import {lengthText,Units} from './preferences'
import {at,planArc,planCoord,profilePath,Title} from './profiles'
import {ShapeView} from './Shape'
import {bandBox,BandOverlay,BandSummary,SuiteOverlay,SuiteSummary} from './SuiteStudy'

/** How far the drawing is enlarged, and what part of it is in the middle of the window. */
const View=Schema.Struct({zoom:Schema.Number,x:Schema.Number,y:Schema.Number})
/** Holds the middle of the drawing in place as its scale changes, and reports the keys that change it. */
const Window=Mount.makeStream('DrawingWindow',{args:{view:View}},(el:HTMLElement,_,changes)=>{
 const sheet=el.querySelector('.drawing-window')!
 const hold=Stream.runForEach(changes,({view:{x,y}})=>Effect.sync(()=>{
 sheet.scrollLeft=sheet.scrollWidth*x-sheet.clientWidth/2;sheet.scrollTop=sheet.scrollHeight*y-sheet.clientHeight/2
 }))
 const keys=Stream.callback<string>(queue=>Effect.acquireRelease(Effect.sync(()=>{
 const over=new AbortController()
 el.addEventListener('keydown',ev=>{
 if(!['+','=','-','0'].includes(ev.key))return
 ev.preventDefault();ev.stopPropagation()
 Queue.offerUnsafe(queue,ev.key)
 },{signal:over.signal})
 return over
 }),over=>Effect.sync(()=>over.abort())))
 return Stream.merge(keys,Stream.fromEffectDrain(hold))
})
const FrameMessage=UiSchema.TaggedEnum({Scaled:{by:Schema.NullOr(Schema.Number)},Aimed:{view:View}})
/** Finds the middle of the window before the scale changes. */
const Aim=Command.make('AimDrawing',{args:{zoom:Schema.Number}},({zoom})=>Effect.sync(()=>{
 const el=document.querySelector('.drawing-window')!
 return FrameMessage.Aimed({view:{zoom:clamp(zoom,.85,4),x:(el.scrollLeft+el.clientWidth/2)/el.scrollWidth,y:(el.scrollTop+el.clientHeight/2)/el.scrollHeight}})
}))
const DrawingFrame=Html.component({
 name:'DrawingFrame',props:Schema.Struct({name:Schema.String}),model:View,message:FrameMessage,slots:['controls','sheet','legend'],
}).make({
 init:()=>({zoom:1,x:.5,y:.5}),
 update:{Scaled:($,{by})=>$.run(Aim.make({zoom:by===null?1:$.model.zoom*by})),Aimed:($,{view})=>$.set(view)},
 view:(h,view)=>{
 const {name}=h.props,size=view.zoom*100+'%'
 return h.div.class('drawing-view',name).attrs({tabindex:'0',role:'region','aria-label':name+' drawing'})
 .onMount(Window({view}).pipe(Mount.map(key=>FrameMessage.Scaled({by:key==='0'?null:key==='-'?1/1.25:1.25})))).children(
 h.div.class('drawing-top').children(h.slots.controls),
 h.div.class('drawing-window').children(h.div.class('sheet').style({width:size,height:size}).children(h.slots.sheet)),
 h.div.class('drawing-bottom').children(h.div.class('legend').children(h.slots.legend),
 h.div.class('float').children(
 IconButton(h,'Reduce drawing scale',Icon(h,Minus,16)).on('click',FrameMessage.Scaled({by:1/1.25})),
 h.button.class('mono zoom-value').attr('title','Reset drawing scale').on('click',FrameMessage.Scaled({by:null})).children(Math.round(view.zoom*100)+'%'),
 IconButton(h,'Increase drawing scale',Icon(h,Plus,16)).on('click',FrameMessage.Scaled({by:1.25})))))
 },
})
/** Enter and Space press a part of a drawing as they press a button. */
const press=(action:Action)=>({key}:{key:string})=>key==='Enter'||key===' '?action:undefined
const drawing=actions('drawing',{
 section(target:Target,section:number,open=false){
 select(target);set({section,filter:'Section'})
 if(open)goView('Section')
 },
 planner(){select('stands');openPanel('properties',true)},
 plan:(values:Partial<PlanState>)=>planStore.setState(values),
})
const studyOf=remember((p:Project,l:Layout)=>byIdentity(hospitalityStudy(p,l,planFit(p,l))))
const reviewOf=remember(bandReview)

function blockOutline(l:Layout,d:Deck,index:number){
 const r=d.rows[d.rows.length>>1],cell=r.path.length/d.config.sections,space=Math.min(d.aisleWidth*.46,cell*.28)/r.path.length
 return planArc(l,d.part,d.front,d.back,index/d.config.sections+space,(index+1)/d.config.sections-space)
}
function riserPoints(r:RiserBlock){
 const hw=r.width/2,pt=(along:number,back:number)=>{
 const wx=r.x-r.fx*back+r.fz*along,wz=r.z-r.fz*back-r.fx*along
 return `${(-wz).toFixed(2)} ${wx.toFixed(2)}`
 }
 return `M${pt(-hw,0)} L${pt(hw,0)} L${pt(hw,r.depth)} L${pt(-hw,r.depth)} Z`
}
const FieldPlan=(h:Html.H<Action>,{project:{sport:f},layout:l}:Editor)=>{
 const ev=l.event,w=ev.surfaceLength,d=ev.surfaceWidth,half=w/2,ts=ev.trackScale,{stage,foh,entranceRamp:ramp,drape}=ev,catwalk=stage?.catwalk
 const concert=f.kind==='Concert',ball=f.kind==='Soccer'||f.kind==='Athletics',round=f.kind==='Ice hockey'?Math.min(8,d*.35):0
 const box=(x:number,y:number,width:number,height:number,fill:string)=>h.rect.attrs(at({x,y,width,height,fill}))
 const label=(x:number,y:number,size:number,text:string)=>h.svgText.attrs(at({x,y,'text-anchor':'middle',fill:'#fffdf6','font-family':'var(--mono)','font-size':size})).children(text)
 const edge=(width:number)=>({stroke:'var(--panel)','stroke-width':`${width}`})
 return h.g.class('plan-field').attrs({role:'button',tabindex:'0','aria-label':'Edit playing surface'}).on('click',act.select('pitch')).on('keydown',press(act.select('pitch')),{preventDefault:true}).children(
 ev.turfCover&&h.rect.attrs(at({x:-l.plan.a+1,y:-l.plan.b+1,width:(l.plan.a-1)*2,height:(l.plan.b-1)*2,rx:l.plan.ellipse?l.plan.b:l.plan.radius,fill:'#6b737a','fill-opacity':.22,stroke:'var(--stroke)','stroke-width':.25})),
 ev.risers.map(r=>h.path.key(`riser ${r.id}`).attrs({d:riserPoints(r),fill:r.raked?'#4b7a70':'#526274','fill-opacity':'.52',...edge(.24)})),
 ev.standing.map(z=>h.g.key(`pit ${z.id}`).children(
 h.rect.attrs(at({x:-z.z-z.l/2,y:z.x-z.w/2,width:z.l,height:z.w,fill:'#7e8892','fill-opacity':.28,stroke:'var(--ink)','stroke-opacity':.5,'stroke-dasharray':'1.4 1','stroke-width':.3})),
 h.svgText.attrs(at({x:-z.z,y:z.x+1.1,'text-anchor':'middle',fill:'var(--ink)',opacity:.65,'font-family':'var(--mono)','font-size':Math.max(2.2,Math.min(4.2,z.l*.25))})).children('GA'))),
 concert&&stage&&h.g(...stage.kind==='center'?[
 h.circle.attrs(at({cx:-stage.z,cy:stage.x,r:stage.w/2,fill:'#262c34'})).attrs(edge(.4)),
 ...catwalk?[-1,1].map(s=>h.g.key(`${s}`).children(
 box(-(stage.z+s*(stage.w/2+catwalk.length/2))-catwalk.length/2,-catwalk.width/2,catwalk.length,catwalk.width,'#2f3640'),
 box(-(stage.z+s*(stage.w/2+catwalk.length+catwalk.bStageW/2))-catwalk.bStageW/2,-catwalk.bStageW/2,catwalk.bStageW,catwalk.bStageW,'#262c34'))):[],
 label(-stage.z,stage.x+1.2,Math.max(2.4,stage.w*.17),'360°'),
 ]:[
 box(-stage.z-stage.l/2,stage.x-stage.w/2,stage.l,stage.w,'#262c34').attrs(edge(.35)),
 ...stage.wingsW>=1.8?[-1,1].map(s=>box(-stage.z-stage.l*.24,s>0?stage.w/2+.35:-stage.w/2-stage.wingsW-.35,stage.l*.48,stage.wingsW,'#3c434d').key(`${s}`)):[],
 ...catwalk?[
 box(-(stage.z+stage.l/2+catwalk.length),-catwalk.width/2,catwalk.length,catwalk.width,'#2f3640'),
 box(-(stage.z+stage.l/2+catwalk.length+catwalk.bStageL),-catwalk.bStageW/2,catwalk.bStageL,catwalk.bStageW,'#262c34')]:[],
 label(-stage.z,stage.x+1.3,Math.max(2.5,Math.min(4.6,stage.l*.32)),'STAGE'),
 ]),
 foh&&h.g(box(-foh.z-foh.l/2,foh.x-foh.w/2,foh.l,foh.w,'#2e353d').attrs(edge(.25)),label(-foh.z,foh.x+.85,Math.max(1.8,Math.min(2.8,foh.l*.45)),'FOH')),
 ev.delayTowers.map((t,i)=>h.g.key(`tower ${i}`).attr('transform',`translate(${-t.z} ${t.x})`).children(
 box(-1.2,-1.2,2.4,2.4,'#3a4149').attrs(edge(.22)),
 h.path.attrs({d:'M-1.2 -1.2L1.2 1.2M-1.2 1.2L1.2 -1.2',stroke:'#fffdf6','stroke-width':'.22'}))),
 !concert&&h.g.attr('transform',`translate(${-ev.centerZ} 0)`).children(
 ev.platformH>0&&box(-ev.apronL/2,-ev.apronW/2,ev.apronL,ev.apronW,'#2d333b').attrs(edge(.3)),
 f.kind==='Athletics'&&[
 box(-92*ts,-42*ts,184*ts,84*ts,'#ae6554').attr('rx',`${42*ts}`),
 box(-81.8*ts,-32*ts,163.6*ts,64*ts,f.color).attr('rx',`${32*ts}`)],
 box(-w/2,-d/2,w,d,f.color).attr('rx',`${round}`),
 Array.from({length:9},(_,i)=>box(-half+i*w/9,-d*.5,w/18,d,'white').key(`${i}`).attr('opacity','.078')),
 h.g.attrs(at({fill:'none',stroke:'#fff','stroke-width':Math.max(.12,w*.0048),'stroke-opacity':.93})).children(
 h.rect.attrs(at({x:-w/2,y:-d/2,width:w,height:d,rx:round})),
 h.path.attr('d',`M0 ${-d/2}V${d/2}`),
 ball&&[h.circle.attr('r',`${w*.087}`),...[-1,1].map(v=>h.g.key(`${v}`).attr('transform',`scale(${v},1)`).children(
 h.rect.attrs(at({x:w*.343,y:-d*.295,width:w*.157,height:d*.59})),
 h.rect.attrs(at({x:w*.448,y:-d*.137,width:w*.052,height:d*.274})),
 h.path.attr('d',`M${w*.343} ${-d*.107} Q${w*.27} 0 ${w*.343} ${d*.107}`)))],
 f.kind==='American football'&&Array.from({length:21},(_,j)=>h.path.key(`yard ${j}`).attr('d',`M${(j-10)*w/24} ${-d/2}V${d/2}`)))),
 ramp&&h.rect.attrs(at({x:-ramp.z1,y:ramp.x-ramp.w/2,width:ramp.z1-ramp.z0,height:ramp.w,fill:'#7d2b30','fill-opacity':.85})).attrs(edge(.22)),
 drape&&h.path.attrs({d:`M${-drape.z} ${-drape.width/2}V${drape.width/2}`,stroke:'#1b1f25','stroke-width':'1.2','stroke-dasharray':'2.4 1.2'}))
}

type PlanState={mode:'Capacity'|'Tiers';focus:string;studying:boolean;picked?:string}
const fresh:PlanState={mode:'Capacity',focus:'All tiers',studying:false,picked:undefined}
/** What the plan shows. Its menus change it too, so it is kept outside of the drawing, for as long as the plan is open. */
const planStore=store<'Plan',PlanState>('Plan',fresh)
const PlanOpen=Mount.make('PlanOpen',{},()=>Effect.acquireRelease(Effect.succeed(Component.noop),()=>Effect.sync(()=>planStore.setState(fresh))))
const fills=['#a9cec0','#86bca8','#63aa93','#478f7a','#2f7765','#256254','#1e554b'],tierColors=['#619883','#416865','#90a7c1','#9f8379']
const PlanView=Html.component({
 name:'PlanView',model:Schema.Null,message:Action,reads:{editor:editorStore.shared,plan:planStore.shared,unit:Units},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {editor:e,plan:{mode,focus,studying,picked},unit}=h.reads,{layout:l,project:p}=e
 const r=l.radius,half=l.plan.b+l.maxDepth+14,selected=active(e)
 // The plan study reviews one possible floor at a time and frames it.
 const study=studying?studyOf(p,l):undefined
 const bandKey=(b:{side:string;level:number;floor:number})=>b.side+':'+b.level+':'+b.floor.toFixed(3)
 const bandName=(b:{side:Side;level:number})=>p.stands[b.side].name+' · T'+(b.level+1)
 const bands=study?.proposals??[],own=targetInfo(selected).side
 const band=bands.find(b=>bandKey(b)===picked)??bands.find(b=>b.side===own)??bands[0]
 const review=study&&band?reviewOf(p,l,study,band):undefined
 const full=`${-r-7} ${-half} ${r*2+14} ${half*2}`
 const peak=Math.max(1,...l.decks.flatMap(d=>d.bySection))
 const legend=review?BandSummary(h,review,bandName(review),study!.unknownFloors,unit)
 :study?h.div.class('suite-summary').attr('role','status').children(h.strong('Suite study'),' · No possible floor to review'+(study.remaining?' · '+study.remaining+' suites unplaced':''))
 :[h.span.class('legend-key').children(h.i(),'Selected block'),mode==='Capacity'&&h.span.class('swatch-line').children('Fewer seats ',h.b(fills.map(c=>h.i.key(c).style({background:c}))),' More')]
 const controls=[
 SegmentButtons(h,{label:'Plan color',items:['Capacity','Tiers'],value:mode,to:mode=>drawing.plan({mode})}),
 Dropdown(h,{label:'Visible tiers',items:['All tiers',...Array.from({length:l.tiers},(_,i)=>'Tier '+(i+1))],value:focus,to:focus=>drawing.plan({focus})}),
 h.button.class('drop plan-fit').attr('type','button').on('click',drawing.planner()).children(Icon(h,SlidersHorizontal,15),'Capacity planner'),
 band&&Dropdown(h,{label:'Reviewed floor',items:bands.map(b=>({value:bandKey(b),label:bandName(b)+' · '+lengthText(b.floor,unit,2)})),value:bandKey(band),to:picked=>drawing.plan({picked})},
 [h.span.class('truncate').children(bandName(band)+' · '+lengthText(band.floor,unit,2)),Icon(h,ChevronDown,15)]),
 h.button.class('drop study-toggle').attrs({'aria-label':'Suite study',title:'Review one possible suite floor in plan','aria-pressed':`${studying}`}).on('click',drawing.plan({studying:!studying})).children(Icon(h,Layers,15),h.span('Suite study')),
 ]
 const block=(d:Deck)=>(n:number,i:number)=>{
 const current=(selected===d.key||selected===d.part)&&(selected===d.part||e.filter!=='Section'||e.section===i)
 const title=scopedName(p,d.part)+' · '+scopedName(p,d.key)+' · Section '+sectionName(p.layout.survey,d,i)+' · '+fmt(n)+' seats',choose=drawing.section(d.key,i)
 return h.path.key(`${i}`).attrs({
 d:blockOutline(l,d,i),stroke:current?'var(--accent)':'var(--field)','stroke-width':current?'.64':'.23',
 fill:current?'var(--accent)':n===0?'var(--stroke)':mode==='Tiers'?tierColors[d.level]:fills[Math.round(n/peak*(fills.length-1))],
 tabindex:'0',role:'button','aria-label':title,'aria-pressed':`${current}`,
 }).on('click',choose).on('dblclick',drawing.section(d.key,i,true)).on('keydown',press(choose),{preventDefault:true}).children(Title(h,title))
 }
 const label=(k:Side)=>{
 const z=l.zones.find(z=>z.part===k)!
 if(!z.enabled||!z.decks.length)return
 const [x,y]=planCoord(l,k,shifted(z.front,-6),.5),name=k[0].toUpperCase()+k.slice(1),on=selected===k
 return h.g.key('label '+k).class('plan-label').attrs({transform:`translate(${x} ${y})`,role:'button',tabindex:'0','aria-label':name+' '+fmt(l.bySide[k])+' seats · Edit '+p.stands[k].name}).on('click',act.select(k)).on('keydown',press(act.select(k)),{preventDefault:true}).children(
 h.rect.attrs(at({x:-r*.159,y:-r*.037,width:r*.318,height:r*.074,rx:r*.016,fill:on?'var(--brand)':'var(--panel)',stroke:'var(--line)','stroke-width':r*.002})),
 h.svgText.attrs(at({'text-anchor':'middle',fill:on?'var(--on-brand)':'var(--ink)','font-weight':550,'font-size':r*.032,y:r*.011})).children(name+'\u2002'+fmt(l.bySide[k])))
 }
 const sheet=h.svg.class('draft').attrs({role:'group','aria-label':'Overhead seating plan',viewBox:review?bandBox(l,review):full,'data-export-viewbox':review?full:undefined}).onMount(PlanOpen()).children(
 h.path.attrs({d:`M${-r-5} 0H${r+5}M0 ${-half} V${half}`,stroke:'var(--stroke)','stroke-dasharray':'2 2','stroke-width':'.28'}),
 l.zones.map(z=>z.decks.length>0&&h.path.key('zone '+z.part).attrs({d:planArc(l,z.part,flat(-1,0),shifted(z.back,p.facade.offset+2.7)),fill:'var(--panel-2)',stroke:'var(--stroke)','stroke-width':'.3'})),
 FieldPlan(h,e),
 l.decks.map(d=>(focus==='All tiers'||focus==='Tier '+(d.level+1))&&h.g.key(d.key).attr('opacity',l.event.blockedParts.includes(d.part)?'.34':'1').children(
 d.bySection.map(block(d)),
 h.g.attrs({'pointer-events':'none',fill:'none',stroke:'var(--panel)','stroke-opacity':'.3','stroke-width':'.145'}).children(
 d.rows.filter((_,i)=>i%2===0).map(r=>h.path.key(`${r.index}`).attr('d',planArc(l,d.part,r.mid,shifted(r.mid,.025))))),
 h.g.attrs({'pointer-events':'none',fill:'var(--panel)'}).children(
 d.rows.flatMap(r=>r.holes.filter(o=>o.kind==='portal'||o.kind==='players').map(o=>h.path.key(r.index+o.kind+o.section).attr('d',planArc(l,d.part,r.front,r.back,o.start/r.path.length,o.end/r.path.length))))))),
 review&&BandOverlay(h,l,review,full),
 sides.map(label),
 h.g.attr('transform',`translate(${r*.924} ${-half*.87})`).children(h.path.attrs({d:'M0 -4L-1.5 2L0 1L1.5 2Z',fill:'var(--ink)'}),h.svgText.attrs(at({'text-anchor':'middle','font-family':'var(--mono)','font-size':r*.034,y:-6,fill:'var(--ink)'})).children('N')))
 return DrawingFrame(h,{props:{name:'Plan'},slots:{controls,sheet,legend}})
 },
})

const levelAt=(d:Deck)=>(d.front.y0+d.back.y0)/2
const Dim=<M>(h:Html.H<M>,a:number,b:number,y:number,label:string)=>h.g.class('measure').children(
 h.path.attr('d',`M${a} ${y-1}v2m0 -1 H${b}m0 -1v2`),h.svgText.attrs(at({x:(a+b)/2,y:y-.84,'text-anchor':'middle'})).children(label))
const SectionMessage=UiSchema.TaggedEnum({...Acting,Studied:{},Sighted:{},Measured:{}})
const SectionView=Html.component({
 name:'SectionView',model:Schema.Struct({studying:Schema.Boolean,lines:Schema.Boolean,measure:Schema.Boolean}),message:SectionMessage,reads:{editor:editorStore.shared,unit:Units},
}).make({
 init:()=>({studying:false,lines:true,measure:true}),
 update:{
 Act:acting,
 Studied:$=>$.set({...$.model,studying:!$.model.studying}),
 Sighted:$=>$.set({...$.model,lines:!$.model.lines}),
 Measured:$=>$.set({...$.model,measure:!$.model.measure}),
 },
 view:(h,{studying,lines,measure})=>{
 const {editor:e,unit}=h.reads,p=e.project,l=e.layout
 const initial=targetInfo(active(e)),fallback=l.zones.find(z=>z.decks.length&&isSide(z.part))!
 const side:Side=p.stands[initial.side].enabled?initial.side:fallback.side
 const z=l.zones.find(v=>v.part===side)!,decks=z.decks
 const study=studying?studyOf(p,l):undefined
 const d=decks[Math.min(initial.tier??0,decks.length-1)]
 const floor=bowlFloor(p)
 const focus=-(side==='north'||side==='south'?l.plan.b-(floor.width/2-floor.runoff):l.plan.a-(floor.length/2-floor.runoff))
 const own=l.plan.venue?.drawn&&l.plan.venue,turn=sides.indexOf(side)*90
 const last=own?own.outer[turn]:z.back.d0+p.facade.offset,height=l.height
 // A drawn roof is cut where it crosses the middle of the stand.
 const sculpt=p.roof.kind==='Freeform'?l.plan.venue?.drawn?.roof:undefined,canopy:[number,number][][]=[]
 if(sculpt)for(let d=focus,run:[number,number][]|undefined;d<last+150;d++){
 const q=sample(l.plan,side,.5,flat(d,0),false)
 if(sculpt.covers(q.x,q.z)){if(!run)canopy.push(run=[]);run.push([d,sculpt.height(q.x,q.z)])}else run=undefined
 }
 const start=Math.min(focus-6,-13),range=Math.max(last,(canopy.at(-1)?.at(-1)?.[0]??0)-6)-start+20
 const roof=hasRoof(p,z.side)&&!sculpt
 const lip=last-roofDepth(p,z),roofY=l.roofY,outer=last+1,top=own?own.wall[turn]:roofY
 const deckPath=(edge:Edge)=>edge.d0+' '+(-edge.y0)
 const sampleRow=d.rows.at(-1)!
 const ev=l.event,sideSpan=side==='north'||side==='south'?l.plan.b:l.plan.a
 const nearRiser=ev.risers.find(r=>r.raked&&(side==='north'?r.fx>0:side==='south'?r.fx<0:side==='east'?r.fz>0:r.fz<0))
 const riser=()=>{
 if(!nearRiser)return
 const front=side==='north'||side==='south'?Math.abs(nearRiser.x)-sideSpan:Math.abs(nearRiser.z)-sideSpan
 const x0=Math.max(start+1,front),x1=Math.min(-.4,front+nearRiser.depth),topY=nearRiser.baseY+(nearRiser.rows-1)*nearRiser.rise
 return x1>x0&&h.path.attrs({d:`M${x0} 0V${-nearRiser.baseY}L${x1} ${-topY}V0Z`,fill:'var(--accent)','fill-opacity':'.14'})
 }
 const controls=[
 Dropdown(h,{label:'Stand section',items:sides.map(value=>({value,label:p.stands[value].name,disabled:!p.stands[value].enabled})),value:side,to:s=>act.select(tierKey(s,Math.min(d.level,p.stands[s].tiers.length-1)))},[h.span.class('truncate').children(p.stands[side].name),Icon(h,ChevronDown,15)]),
 h.button.class('drop').attr('aria-pressed',`${lines}`).on('click',SectionMessage.Sighted()).children(Icon(h,lines?Eye:EyeOff,15),'Sightlines'),
 IconButton(h,'Dimensions',Icon(h,Ruler,16)).attr('aria-pressed',`${measure}`).on('click',SectionMessage.Measured()),
 h.button.class('drop study-toggle').attrs({'aria-label':'Suite study',title:'Study possible suite floors in this section only','aria-pressed':`${studying}`}).on('click',SectionMessage.Studied()).children(Icon(h,Layers,15),h.span('Suite study')),
 ]
 const legend=study?SuiteSummary(h,study,side,p.suites.enabled&&p.stands[side].suites,unit)
 :h.span.class('legend-key').children(h.i(),`${scopedName(p,d.key)} · ${d.maxRake.toFixed(1)}° max · ${isFinite(sampleRow.clearance)?Math.round(sampleRow.clearance)+' mm at rear':'One row'}`)
 const sheet=h.svg.class('draft section-sheet').attrs({role:'group','aria-label':p.stands[side].name+' cross section',viewBox:`${start} ${-height-9} ${range} ${height+16}`}).style({'--dimension-size':range*.0175+'px','--section-weight':`${Math.max(.074,range/615)}`}).children(
 h.path.class('section-ground').attr('d',`M${start+1} 0H${last+(measure?4:16)}`),
 ev.active&&h.g.class('profile-structure').attr('opacity','.72').children(
 riser(),
 ev.platformH>0&&h.rect.attrs(at({x:Math.max(start+1,-sideSpan),y:-ev.platformH,width:Math.min(sideSpan,Math.max(3,Math.min(ev.apronW,ev.apronL)/2)),height:ev.platformH,fill:'var(--ink)','fill-opacity':.18})),
 ev.stage&&h.rect.attrs(at({x:Math.max(start+1,-sideSpan),y:-ev.stage.h,width:Math.min(sideSpan,Math.max(4,ev.stage.l/2)),height:ev.stage.h,fill:'var(--ink)','fill-opacity':.22}))),
 h.svgText.attrs(at({x:start+1,y:3.65})).children('Pitch level'),
 measure&&h.g.class('measure').children([0,...decks.map(k=>k.back.y0),...roof?[roofY]:[]].map((y,i)=>h.g.key(`${i}`).children(
 h.path.attrs({d:`M${last-3} ${-y}h8`,'stroke-dasharray':'.7 .6'}),h.circle.attrs(at({cx:last+5,cy:-y,r:.24})),h.svgText.attrs(at({x:last+6,y:-y+.45})).children(lengthText(y,unit))))),
 h.g.class('profile-structure').children(
 p.stands[side].facade&&h.path.attr('d',`M${last} 0 L${last} ${-Math.min(top,p.facade.taper<0?occupiedTop(l,z):0)} L${last+facadeLean(p,l,z,top)} ${-top}`),
 canopy.map((run,i)=>h.path.key(`canopy ${i}`).attr('d','M'+run.map(([d,y])=>`${d} ${-y}`).join('L')+'L'+[...run].reverse().map(([d,y])=>`${d} ${p.roof.thickness-y}`).join('L')+'Z')),
 roof&&[
 h.path.attr('d',`M${outer} ${-roofY} H${lip}v${p.roof.thickness} H${outer} Z M${outer} ${-roofY+p.roof.trussDepth}H${lip}V${-roofY}`),
 ...Array.from({length:10},(_,i)=>h.path.key(`truss ${i}`).attr('d',`M${lip+(outer-lip)*i/10} ${-roofY}l${(outer-lip)/20} ${p.roof.trussDepth}l${(outer-lip)/20} ${-p.roof.trussDepth}`)),
 measure&&Dim(h,lip,outer,-roofY-3.5,lengthText(outer-lip,unit))],
 decks.map(k=>{
 const walk=l.walks[k.key],edge=walk.gallery?.edge??walk.inner,x=k.back.d0-k.config.depth*7
 return h.g.key(k.key).children(
 h.path.attr('d',`M${k.back.d0} ${-k.back.y0}H${last} M${x} 0V${-levelAt(k)}L${k.back.d0} ${-k.back.y0} M${last-1} 0V${-top+1}`),
 h.path.attr('d',`M${deckPath(edge)}H${walk.outer.d0}v.48H${edge.d0}Z`),
 h.path.attr('d',`M${x-1.6} 0v-.6h3.2V0 M${last-2.5} 0v-.6h3V0`))
 })),
 decks.map(k=>{
 const on=d.key===k.key
 return h.g.key(k.key).class(on?'current-deck':'other-deck').attrs({role:'button','aria-pressed':`${on}`,'aria-label':scopedName(p,k.key)+', '+k.rows.length+' rows',tabindex:'0'}).on('click',act.select(k.key)).on('keydown',press(act.select(k.key)),{preventDefault:true}).children(
 h.path.class('deck-slice').attr('d',profilePath(k)),
 k.rows.map(r=>h.path.key(`${r.index}`).attr('d',`M${r.mid.d0-.25} ${-r.mid.y0-.43}h.43l.082 -.45 M${r.mid.d0} ${-r.mid.y0-.43}v.43`)),
 h.path.attr('d',`M${k.front.d0-.4} ${-k.front.y0-2}l-2.5 -2.1h-5`),
 h.svgText.attrs(at({x:k.front.d0-2.8,y:-k.front.y0-5,'text-anchor':'end'})).children(scopedName(p,k.key)))
 }),
 measure&&Dim(h,d.front.d0,d.back.d0,4.3,lengthText(d.back.d0-d.front.d0,unit)),
 lines&&h.g.class('sightlines').children(
 h.circle.attrs(at({cx:focus,cy:0,r:.38})),
 d.rows.filter((_,i)=>i===0||i===d.rows.length-1||i%Math.ceil(d.rows.length/5)===0).map(r=>h.g.key(`${r.index}`).children(
 h.path.attr('d',`M${focus} 0L${r.mid.d0} ${-r.mid.y0-d.config.eye}`),
 h.circle.attrs(at({cx:r.mid.d0,cy:-r.mid.y0-d.config.eye,r:.17}))))),
 study&&SuiteOverlay(h,study,side,unit))
 return DrawingFrame(h,{props:{name:'Section'},slots:{controls,sheet,legend}})
 },
})
/** What is open beside or in place of the model. */
export const drawingOf=(h:Html.H<Action>,e:Editor,ready:boolean)=>
 e.view==='Plan'?[PlanView(h,{})]:e.view==='Section'?[SectionView(h,{})]:e.view==='Mosaic'?MosaicView(h,ready):e.view==='Shape'?ShapeView(h,e,ready):[]
