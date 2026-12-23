import {Effect,Option,Schema,Stream} from 'effect'
import {Component,Mount,UiSchema} from 'effect/ui'
import {Html,HtmlCommand} from 'effect/ui/html'
import {ArrowUpRight,Check,ChevronDown,Image as Picture,Palette,RotateCcw,Type} from 'lucide'
import {act,acting,Acting,actions,type Action} from '../app/actions'
import {applied,applyPattern,artStore,artworkKey,discardPattern,pending,previewArt,stagePattern} from '../app/art'
import {byIdentity} from '../app/registry'
import {remember} from '../app/remember'
import {launch} from '../app/runtime'
import {currentDeck,edit,editorStore,fmt,problem,type Editor} from '../app/store'
import {hexColor,seatPaint} from '../engine/artwork'
import {findDeck,seatAt,type Deck,type Layout} from '../engine/layout'
import {clamp,patternFor,patternTypes,scopedName,type Pattern,type Project} from '../model/project'
import {loadProjectArt,lookup} from '../render/images'
import {pickArtwork} from '../storage/images'
import {Button,ColorField,IconButton,Numeric,PanelGroup,SegmentButtons,Select,TextField,Toggle} from './controls'
import {Icon} from './icons'
import {Dropdown} from './menu'
import {Access} from './preferences'
import {ArtUpload} from './Systems'

const palettes=[
 ['#173c69','#5489af','#fffcf3'],['#923b2e','#d08a55','#fcdfab'],['#0d504a','#d7b953','#fdf7e7'],['#271a45','#a783ec','#e9e3ff'],['#29313e','#c1c2bd','#f7f4ec'],
]
const mosaic=actions('mosaic',{
 stage:stagePattern,apply:applyPattern,discard:()=>discardPattern(),
 compare:(compare:boolean)=>artStore.setState({compare}),
 inherit(key:string){discardPattern();edit('Use inherited colors',p=>delete p.seating.overrides[key],false)},
 upload(){launch(Effect.match(pickArtwork,{onSuccess:image=>{if(image)stagePattern({image})},onFailure:problem}))},
})
export const MosaicEditor=(h:Html.H<Action>,e:Editor)=>{
 const d=currentDeck(e)
 if(!d)return
 const draft=pending(e,d),a=draft??applied(e.project,d,e.scope,e.section),{key}=artworkKey(e,d)
 const tab=a.kind==='Lettering'?'Text':a.kind==='Image'?'Image':'Pattern'
 const shift=(k:keyof Pattern,label:string,min:number,max:number,step:number,unit='')=>
 Numeric(h,{label,value:a[k] as number,min,max,step,unit,slider:true,to:v=>mosaic.stage({[k]:v})})
 const source=(v:'Text'|'Image'|'Pattern')=>mosaic.stage(v==='Image'?{kind:'Image'}:v==='Pattern'?{kind:'Weighted'}:draft||a.kind==='Lettering'?{kind:'Lettering'}:{kind:'Lettering',text:a.text||'NORTH'})
 return[
 SegmentButtons(h,{label:'Artwork source',className:'inspector-tabs art-tabs',items:[{value:'Text',label:'Text',icon:Icon(h,Type,14)},{value:'Image',label:'Image',icon:Icon(h,Picture,14)},{value:'Pattern',label:'Pattern',icon:Icon(h,Palette,14)}],value:tab,to:source}),
 h.div.key('source').class('inspector-group').children(
 Select(h,{label:'Apply to',value:e.scope,items:['All seats','Stand','Tier','Section'],to:scope=>act.set({scope})}),
 e.scope==='Section'&&Numeric(h,{label:'Section',min:1,max:d.bySection.length,buttons:true,value:e.section+1,to:n=>act.set({section:n-1})}),
 tab==='Text'&&[
 TextField(h,{label:'Lettering',value:a.text,limit:32,instant:true,to:text=>mosaic.stage({text})}),
 Select(h,{label:'Font',value:a.font,items:['Inter','IBM Plex Sans','Newsreader','monospace'],to:font=>mosaic.stage({font})}),
 Numeric(h,{label:'Weight',value:a.weight,min:400,max:900,step:50,to:weight=>mosaic.stage({weight})}),
 SegmentButtons(h,{label:'Alignment',items:['Left','Center','Right'],value:a.align,to:align=>mosaic.stage({align})}),
 shift('track','Tracking',-.12,.4,.01,'em')],
 tab==='Image'&&[
 ArtUpload(h,{title:'image',image:a.image,upload:mosaic.upload(),remove:mosaic.stage({image:undefined})}),
 Select(h,{label:'Image fit',value:a.fit,items:['Contain','Cover','Stretch','Repeat'],to:fit=>mosaic.stage({fit})}),
 Toggle(h,{label:'Restrict to palette',checked:a.quantize,to:quantize=>mosaic.stage({quantize})})],
 tab==='Pattern'&&[
 Select(h,{label:'Pattern',value:a.kind as Pattern['kind'],items:patternTypes.filter((t):t is Pattern['kind']=>t!=='Image'&&t!=='Lettering'),to:kind=>mosaic.stage({kind})}),
 a.kind==='Weighted'?shift('weighting','Secondary share',0,1,.01,'%'):!['Solid','Rows','Sections','Gradient','Scatter'].includes(a.kind)&&shift('frequency','Repetitions',1,40,1)]),
 PanelGroup(h,{title:'Seat colors'},[
 h.div.class('palettes').children(palettes.map(([primary,secondary,ink],i)=>Button(h,'',...[primary,secondary,ink].map(c=>h.i.key(c).style({background:c})))
 .key(primary).attrs({title:'Palette '+(i+1),'aria-label':'Palette '+(i+1),'aria-pressed':`${a.primary===primary}`}).on('click',mosaic.stage({primary,secondary,ink})))),
 ColorField(h,{label:'Base',value:a.primary,to:primary=>mosaic.stage({primary})}),
 tab!=='Text'&&ColorField(h,{label:'Secondary',value:a.secondary,to:secondary=>mosaic.stage({secondary})}),
 ColorField(h,{label:tab==='Text'?'Letters':'Accent',value:a.ink,to:ink=>mosaic.stage({ink})})]),
 tab!=='Pattern'&&PanelGroup(h,{title:'Position & scale'},[
 shift('size','Size',.2,2,.01,'%'),
 shift('stretch','Width',.2,3,.01,'%'),
 shift('x','Horizontal',-1,1,.01,'%'),
 shift('y','Vertical',-1,1,.01,'%'),
 shift('rotate','Rotation',-180,180,1,'°'),
 Toggle(h,{label:'Mirror',checked:a.mirror,to:mirror=>mosaic.stage({mirror})}),
 Toggle(h,{label:'Flip',checked:a.flip,to:flip=>mosaic.stage({flip})})]),
 e.scope==='All seats'&&h.div.key('mapping').class('inspector-group').children(
 Select(h,{label:'Mapping',value:a.scope,items:['Each stand','Panorama'],to:scope=>mosaic.stage({scope})}),
 h.p.class('help').children('More specific patterns keep their colors.')),
 key&&e.project.seating.overrides[key]&&h.div.key('inherit').class('inspector-group').children(Button(h,'button','Use inherited colors').on('click',mosaic.inherit(key))),
 h.div.key('apply').class('art-apply').children(
 IconButton(h,'Discard draft',Icon(h,RotateCcw,16)).disabled(!draft).on('click',mosaic.discard()),
 Button(h,'button primary grow',Icon(h,Check,16),'Apply to '+e.scope.toLowerCase()).disabled(!draft||a.kind==='Image'&&!a.image).on('click',mosaic.apply())),
 ]
}
function preview(ctx:CanvasRenderingContext2D,p:ReturnType<typeof previewArt>,l:Layout,d:Deck,dark:boolean,section:number){
 const canvas=ctx.canvas,w=canvas.width,h=canvas.height
 const ratio=Math.max(1,w/Math.max(1,canvas.clientWidth)),pad=17*ratio
 const rows=d.rows.length,span=d.rows[rows>>1].path.length
 const maxSeats=span/d.config.spacing
 const dx=(w-pad*2)/maxSeats,dy=Math.min((h-3*pad)/rows,dx*1.4)
 const top=(h-dy*rows)*.5
 const current={...d,config:p.stands[d.side].tiers[d.level]??d.config}
 const color=seatPaint(p,l,current,lookup)
 ctx.clearRect(0,0,w,h)
 ctx.textAlign='center';ctx.font=`${ratio*10.5}px 'Plex Mono', monospace`
 ctx.fillStyle=dark?'#b7bfc8':'#525b5f'
 for(let i=0;i<d.bySection.length;i++){
 const width=(w-2*pad)/d.bySection.length,x=pad+(i+.5)*width
 if(width>ratio*25)ctx.fillText(String(i+1).padStart(2,'0'),x,top-10*ratio)
 if(i===section){
 ctx.strokeStyle=dark?'#fac35b':'#aa5226';ctx.lineWidth=1.25*ratio
 ctx.strokeRect(pad+i*width+1,top-3*ratio,width-2,rows*dy+6*ratio)
 }
 }
 for(const row of d.rows)for(const block of row.spans)for(let j=0;j<block.count;j++){
 const s=seatAt(l.plan,d,row,block,j,p.seating.direction)
 const cell=(w-pad*2)*d.config.spacing/row.path.length
 const x=pad+s.u*(w-pad*2),y=top+(1-s.v)*dy*rows
 const width=Math.max(1,cell*.88),height=Math.max(1,dy*.82)
 ctx.fillStyle=hexColor(color(s));ctx.fillRect(x-width/2,y-height/2,width,height)
 }
}
/** The design with the draft on its seats, unless the applied colors are being compared. */
const shownArt=remember((e:Editor,_drafts:object)=>byIdentity(previewArt(e)))
const MapArgs={project:Schema.Any,layout:Schema.Any,tier:Schema.String,section:Schema.Number,zoom:Schema.Number,dark:Schema.Boolean}
/** Paints every seat of the tier, and again when its size, the fonts or an artwork changes what it looks like. */
const SeatMap=Mount.make('SeatMap',{args:MapArgs},(el:HTMLCanvasElement,first,changes)=>Effect.gen(function*(){
 let shown=first
 const draw=()=>{
 const {project,layout,tier,section,dark}=shown as {project:Project;layout:Layout;tier:Deck['key'];section:number;dark:boolean},d=findDeck(layout,tier),c=el.getContext('2d')
 if(!d||!c)return
 const scale=Math.min(2.5,Math.max(1.5,window.devicePixelRatio))
 el.width=Math.round(el.clientWidth*scale);el.height=Math.round(el.clientHeight*scale)
 preview(c,project,layout,d,dark,section)
 }
 yield* Effect.acquireRelease(Effect.sync(()=>{const seen=new ResizeObserver(draw);seen.observe(el);return seen}),seen=>Effect.sync(()=>seen.disconnect()))
 yield* Effect.forkScoped(Effect.andThen(Effect.promise(()=>document.fonts.ready),Effect.sync(draw)))
 yield* Stream.runDrain(Stream.switchMap(changes,next=>Stream.fromEffectDrain(Effect.gen(function*(){
 shown=next
 draw()
 if(yield* Effect.orElseSucceed(loadProjectArt(next.project),()=>false))draw()
 }))))
 return Component.noop
}))
const Seats=Html.ref('seats','canvas')
const MapMessage=UiSchema.TaggedEnum({...Acting,Scaled:{zoom:Schema.Number},Pressed:{x:Schema.Number},Measured:{x:Schema.Number,left:Schema.Number,width:Schema.Number}})
const MosaicMap=Html.component({
 name:'MosaicMap',props:Schema.Struct({ready:Schema.Boolean}),model:Schema.Struct({zoom:Schema.Number}),message:MapMessage,
 reads:{editor:editorStore.shared,art:artStore.shared,access:Access},
}).make({
 init:()=>({zoom:1}),
 update:{
 Act:acting,
 Scaled:($,{zoom})=>$.set({zoom}),
 Pressed:($,{x})=>$.run(HtmlCommand.measure(Seats,box=>Option.match(box,{onNone:()=>Component.noop,onSome:({x:left,width})=>MapMessage.Measured({x,left,width})}))),
 Measured:($,{x,left,width})=>{
 const count=currentDeck($.reads.editor)?.bySection.length??1
 return acting($,act.set({scope:'Section',section:clamp(Math.floor((x-left-17)/Math.max(1,width-34)*count),0,count-1)}))
 },
 },
 view:(h,{zoom})=>{
 const {editor:e,art,access}=h.reads,d=currentDeck(e)
 if(!d)return h.div.class('empty').children('Enable at least one seating tier.')
 const p=shownArt(e,art),title=scopedName(p,d.part)+' · '+scopedName(p,d.key)
 return h.div.class('mosaic-window',!h.props.ready&&'only-map').children(
 h.div.class('art-head between').children(
 Dropdown(h,{label:'Mosaic tier',items:e.layout.decks.map(d=>({value:d.key,label:scopedName(p,d.part)+' · '+scopedName(p,d.key)})),value:d.key,to:v=>act.select(v),width:261},[h.span.class('truncate').children(title),Icon(h,ChevronDown,14)]),
 h.div.class('row').children(
 pending(e,d)&&Button(h,'button','Compare').key('compare').attr('aria-pressed',`${art.compare}`).on('click',mosaic.compare(!art.compare)),
 IconButton(h,'Return to stadium',Icon(h,ArrowUpRight,16)).key('return').on('click',act.goView('Model')))),
 h.div.class('seat-map').children(h.canvas.ref(Seats).style({width:zoom*100+'%',height:zoom*100+'%'}).attrs({role:'img','aria-label':`${fmt(d.count)} seats across ${d.rows.length} rows using ${patternFor(p,d.part,d.level,e.section).kind}`})
 .onMount(SeatMap({project:p,layout:e.layout,tier:d.key,section:e.scope==='Section'?e.section:-1,zoom,dark:access.dark})).on('click',({x})=>MapMessage.Pressed({x}))),
 h.div.class('art-foot between').children(h.span.class('mono').children(`${fmt(d.count)} seats · ${d.rows.length} rows`),
 SegmentButtons(h,{label:'Seat map scale',items:['1×','2×','3×'],value:`${zoom}×` as '1×'|'2×'|'3×',to:v=>MapMessage.Scaled({zoom:parseInt(v)})})))
 },
})
const MosaicTag=Html.component({
 name:'MosaicTag',model:Schema.Null,message:Schema.Never,reads:{editor:editorStore.shared,art:artStore.shared},
}).make({
 init:()=>null,update:{},
 view:h=>{
 const {editor:e,art}=h.reads,d=currentDeck(e)
 return d?h.div.class('mosaic-tag float').children(h.span((pending(e,d)&&!art.compare?'Preview':'Applied')+' · '+scopedName(e.project,d.part))):h.text('')
 },
})
/** The seats of one tier, laid flat, beside the stand on the model. */
export const MosaicView=<M>(h:Html.H<M>,ready:boolean)=>[ready&&MosaicTag(h,{}),MosaicMap(h,{props:{ready}})]
