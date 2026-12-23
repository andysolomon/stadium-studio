import {Effect,Option,Queue,Schema,Stream} from 'effect'
import {Command,Mount,UiSchema} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {byIdentity} from '../app/registry'
import {remember} from '../app/remember'
import {editorStore,type Editor} from '../app/store'
import {sample,flat} from '../engine/plan'
import {clamp,isCorner} from '../model/project'
import {centerText,loadMap,type MapData,type SiteConfig} from '../site/data'
import {Access} from './preferences'

const horizontal=1320,vertical=810
const limit=(n:number)=>Math.round(clamp(n,-720,720))
const position=(east:number,south:number)=>({east:limit(east),south:limit(south)})
function mapLayer(d:MapData,dark:boolean){
 const board=document.createElement('canvas')
 board.width=880;board.height=540
 const c=board.getContext('2d')!
 c.fillStyle=dark?'#292e33':'#e8e6de';c.fillRect(0,0,880,540)
 c.translate(440,270);c.scale(1/3,1/3)
 const rings=(coords:number[],closed:boolean)=>{
 c.moveTo(coords[0],coords[1])
 for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1])
 if(closed)c.closePath()
 }
 const terrain=(features:number[][][],color:string)=>{
 c.fillStyle=color
 for(const polygon of features){c.beginPath();for(const ring of polygon)rings(ring,true);c.fill('evenodd')}
 }
 terrain(d.green,dark?'#30473c':'#c4d8b9')
 terrain(d.water,dark?'#203c50':'#b4d4e0')
 c.strokeStyle=dark?'#10161d':'#fffefa'
 c.lineCap='round';c.lineJoin='round'
 for(const [w,line] of d.roads){c.beginPath();c.lineWidth=Math.max(4,w);rings(line,false);c.stroke()}
 c.fillStyle=dark?'#545b60':'#cbc9c1'
 c.beginPath()
 for(const [,points] of d.buildings)rings(points,true)
 c.fill()
 return board
}
function footprint(c:CanvasRenderingContext2D,{project:p,layout:l}:Editor,s:SiteConfig,dark:boolean){
 const color=dark?'#ffce7d':'#a44216'
 c.save()
 c.translate(s.east,s.south);c.rotate(s.rotation*Math.PI/180)
 const out=(i:number)=>{
 const z=l.zones[(i+8)%8]
 return z.decks.length?z.back.d0+p.facade.offset+5:3
 }
 c.beginPath()
 for(const [i,z] of l.zones.entries()){
 const edge=isCorner(z.part)?{d0:out(i-1),d1:out(i+1),y0:0,y1:0}:flat(out(i),0)
 for(let j=0;j<=18;j++){
 const a=sample(l.plan,z.part,j/18,edge)
 c.lineTo(-a.z,a.x)
 }
 }
 c.closePath()
 c.strokeStyle=dark?'#161819':'white';c.lineWidth=30;c.stroke()
 c.fillStyle=color;c.fill()
 const length=l.event.surfaceLength,width=l.event.surfaceWidth
 c.fillStyle=dark?'#473c22':'#fff7ef'
 c.fillRect(-l.event.centerZ-length/2,-width/2,length,width)
 c.restore()
 const r=Math.max(67,l.radius)+38
 c.lineWidth=8;c.strokeStyle=color;c.beginPath()
 for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]]){
 c.moveTo(s.east+x*r,s.south+y*r);c.lineTo(s.east+x*(r+66),s.south+y*(r+66))
 }
 c.stroke()
}
const Position=Schema.Struct({east:Schema.Number,south:Schema.Number})
const Drag=Schema.TaggedUnion({Dragged:{to:Position},Dropped:{to:Position},Released:{}})
const drags=(el:HTMLCanvasElement)=>Stream.callback<typeof Drag.Type>(queue=>Effect.acquireRelease(Effect.sync(()=>{
 const over=new AbortController(),{signal}=over,send=(d:typeof Drag.Type)=>{Queue.offerUnsafe(queue,d)}
 let held:number|undefined
 const at=(ev:PointerEvent)=>{
 const r=el.getBoundingClientRect()
 return position(((ev.clientX-r.left)/r.width*2-1)*horizontal,((ev.clientY-r.top)/r.height*2-1)*vertical)
 }
 const release=()=>{if(held!==undefined){held=undefined;send({_tag:'Released'})}}
 el.addEventListener('pointerdown',ev=>{
 if(!ev.isPrimary||ev.button!==0)return
 held=ev.pointerId
 el.setPointerCapture(held);el.focus({preventScroll:true})
 send({_tag:'Dragged',to:at(ev)})
 },{signal})
 el.addEventListener('pointermove',ev=>{if(ev.pointerId===held)send({_tag:'Dragged',to:at(ev)})},{signal})
 el.addEventListener('pointerup',ev=>{if(ev.pointerId===held){held=undefined;send({_tag:'Dropped',to:at(ev)})}},{signal})
 for(const lost of ['pointercancel','lostpointercapture'])el.addEventListener(lost,release,{signal})
 return over
}),over=>Effect.sync(()=>over.abort())))
/** Paints the map with the stadium on it, and reports where a drag takes the stadium. */
const Board=Mount.makeStream('PlacementBoard',{args:{editor:Schema.Any,site:Schema.Any,map:Schema.Any,dark:Schema.Boolean}},(el:HTMLCanvasElement,_,changes)=>{
 const c=el.getContext('2d')!,layer=remember(mapLayer)
 const paint=Stream.runForEach(changes,({editor,site,map,dark})=>Effect.sync(()=>{
 if(!map)return
 c.setTransform(1,0,0,1,0,0);c.drawImage(layer(map,dark),0,0)
 c.translate(440,270);c.scale(1/3,1/3)
 footprint(c,editor,site,dark)
 }))
 return Stream.merge(drags(el),Stream.fromEffectDrain(paint))
})

const MapMessage=UiSchema.TaggedEnum({Moved:{},Loaded:{map:Schema.Any},Drag:{drag:Drag},Escaped:{},Stepped:{to:Position}})
const Load=Command.make('LoadMap',{args:{site:Schema.Any},mode:'switch'},({site}:{site:SiteConfig})=>
 Effect.map(Effect.option(loadMap(site)),map=>MapMessage.Loaded({map:Option.getOrUndefined(Option.map(map,m=>m&&byIdentity(m)))})))
const Placement=UiSchema.TaggedEnum({Placed:{to:Position}})
export const PlacementMap=Html.component({
 name:'PlacementMap',props:Schema.Struct({site:Schema.Any as Schema.Codec<SiteConfig>}),
 model:Schema.Struct({map:Schema.Any as Schema.Codec<MapData|undefined>,drag:Schema.optional(Position)}),
 message:MapMessage,events:Placement,reads:{editor:editorStore.shared,access:Access},
}).make({
 init:$=>$.set({map:undefined}).run(Load.make({site:$.props.site})),
 onPropsChange:({site},before)=>site.kind===before.site.kind&&site.custom===before.site.custom?undefined:MapMessage.Moved(),
 update:{
 Moved:$=>$.set({map:undefined}).run(Load.make({site:$.props.site})),
 Loaded:($,{map})=>$.set({...$.model,map}),
 Drag:($,{drag})=>{
 const {map}=$.model
 if(!map)return $.model
 if(drag._tag==='Dragged')return $.set({map,drag:drag.to})
 return drag._tag==='Dropped'&&$.model.drag?$.set({map}).emit(Placement.Placed({to:drag.to})):$.set({map})
 },
 Escaped:$=>$.set({map:$.model.map}),
 Stepped:($,{to})=>$.set($.model).emit(Placement.Placed({to})),
 },
 view:(h,{map,drag})=>{
 const {site}=h.props,{editor,access}=h.reads,help=h.id('help'),shown=drag?{...site,...drag}:site
 return h.div.class('placement-wrap').children(
 h.div.class('placement-map').children(
 h.canvas.attrs({width:'880',height:'540',role:'application',tabindex:'0','aria-label':'Place stadium on '+site.kind+' map','aria-describedby':help})
 .onMount(Board({editor,site:shown,map,dark:access.dark}).pipe(Mount.map(drag=>MapMessage.Drag({drag}))))
 .on('keydown',({key,shift})=>{
 if(key==='Escape')return drag&&MapMessage.Escaped()
 if(key==='Home')return MapMessage.Stepped({to:position(0,0)})
 const dx=Number(key==='ArrowRight')-Number(key==='ArrowLeft'),dy=Number(key==='ArrowDown')-Number(key==='ArrowUp'),step=shift?50:10
 return dx||dy?MapMessage.Stepped({to:position(site.east+dx*step,site.south+dy*step)}):undefined
 },{preventDefault:true}),
 h.span.class('map-north').attr('aria-hidden','true').children(h.svg.attrs({viewBox:'0 0 20 20',width:'15',fill:'currentColor'}).children(h.path.attr('d','M10 1 16 18 10 14 4 18Z')),'N'),
 h.span.class('map-scale').attr('aria-hidden','true').children('250 m'),
 h.span.class(drag?'map-readout':'sr-only').attr('aria-live','polite').children(map&&centerText(map,shown))),
 h.p.class('help').id(help).children('Tap or drag to place the stadium. Arrow keys move 10 m. Hold Shift for 50 m.'))
 },
})
