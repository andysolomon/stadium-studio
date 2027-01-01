import {Effect,type Fiber} from 'effect'
import {previewArt,artStore} from '../app/art'
import {launch} from '../app/runtime'
import {Fog,Group,Plane,Scene,Vector3,WebGLRenderer,MeshStandardMaterial,Vector2,type PerspectiveCamera} from 'three'
import {type Editor,editorStore,current,metricsStore,set,notify,active,isTable,type Pick} from '../app/store'
import {prefsStore} from '../ui/preferences'
import {tourProject} from '../app/tour'
import {roamProject} from '../app/roam'
import {visitProject} from '../app/visit'
import {comparePair,cutOpen,visitPoint} from './visit'
import {closeUp,onSite,walkInRooms} from './close-up'
import {VisitDetail} from './visit-detail'
import {arrivals} from '../site/streets'
import type {V} from '../geometry/surface'
import {StadiumModel} from './model'
import {Navigation} from './navigation'
import {Lighting} from './lighting'
import {inputs} from './inputs'
import {clearGroup,highlight} from './picking'
import {loadProjectArt,lookup} from './images'
import {type Detail,Parts,roofLift} from '../geometry/types'
import {type Project,type VisualMode,targetInfo} from '../model/project'
import {loadMap,centerText,siteKey,type SiteConfig,type MapData} from '../site/data'
import {blankStats,mappedSite} from '../site/map'
import {generatedSite} from '../site/illustrative'

const modeOf=(e:Editor):VisualMode=>e.workspace==='Design'&&!['Mosaic','Shape'].includes(e.view)?e.visual:'Realistic'
export function activeSite(e:Editor){
 return e.workspace==='Site preview'?e.site:e.project.site
}
export function activeProject(e:Editor):Project{
 if(e.visit)return visitProject(e)
 return e.workspace==='Site preview'?{...e.project,lighting:{...e.project.lighting,preset:e.siteMood}}:e.tour?tourProject(e):roamProject(e)
}
export const lifted=(e:Editor)=>e.exploded&&e.workspace==='Design'&&!['Mosaic','Shape'].includes(e.view)?e.explodeBy*.0118*e.layout.radius:0
/** The Shape view lifts the roof off for the lines that sit under it. */
export const roofOff=(e:Editor)=>e.visit?.mode==='picking'||e.view==='Shape'&&(e.shape.inside||e.shape.layer==='front'||e.shape.layer==='rim')
const scenery=({lighting,crowd}:Project)=>JSON.stringify([lighting,crowd])
/** `onCut` receives the last frame before the tour jumps, to fade it out over the new one. */
export const runtime:{stage?:Stage;onCut?:(still:HTMLCanvasElement)=>void;chairFrame?:()=>DOMRect|undefined}={}

/** The live chair preview, comparison and saved views share one lens and target. */
function seatLens(camera:PerspectiveCamera,eye:Vector3,width:number,height:number){
 camera.fov=65;camera.zoom=1;camera.aspect=width/height
 camera.position.copy(eye);camera.lookAt(0,0,0);camera.updateProjectionMatrix()
}

export class Stage{
 scene=new Scene()
 model=new StadiumModel()
 private visit=new VisitDetail(this.scene,this.model)
 renderer:WebGLRenderer
 nav:Navigation
 lights:Lighting
 selected=new Group();hover=new Group()
 private ghost=new MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.23,depthWrite:false})
 private raf=0;private alive=true;private lost=false;private un:Function[]=[]
 private width=0;private height=0;private motion=0;private idle=0
 private saved?:Editor;private art=0;private force=true;private wasMoving=false
 private theme=false;private reduce=false;private quality:Detail=1;private grid=false
 private time=0;private frames=0;private lastMeter=0;private fps=0;private generation=0;private measured=0
 private siteId='';private site?:MapData;private mapKey='';private reading?:Fiber.Fiber<void>
 private point=new Vector3();private hoverKey='';private scenery='';private ratio=1
 private at=new Vector3(Infinity);private loading=0;private view?:ReturnType<typeof closeUp>;private sky=true
 constructor(public canvas:HTMLCanvasElement){
 const context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:false})
 if(!context)throw new Error('WebGL 2 is unavailable.')
 const r=this.renderer=new WebGLRenderer({canvas,context,antialias:true,alpha:true})
 r.setClearAlpha(1)
 this.scene.add(this.model.group,this.selected,this.hover)
 this.model.fitted=new Set()
 this.lights=new Lighting(this.scene,r)
 this.nav=new Navigation(canvas,this.model,this.drawSoon)
 this.model.onDrawn=this.drawSoon
 this.un.push(inputs(canvas,this.nav,this.model,this.drawSoon,()=>r.clippingPlanes,(k)=>this.over(k),this.visit))
 const observer=new ResizeObserver(()=>this.drawSoon());observer.observe(canvas)
 this.un.push(()=>observer.disconnect())
 this.un.push(editorStore.subscribe((e,prev)=>{
 if(e.visit!==prev.visit)this.drawSoon()
 if(e.project!==prev.project||e.view!==prev.view||e.workspace!==prev.workspace||e.site!==prev.site||e.tool!==prev.tool||e.command!==prev.command||e.visual!==prev.visual||e.selected!==prev.selected||e.exploded!==prev.exploded||e.explodeBy!==prev.explodeBy||e.assembly!==prev.assembly||e.labels!==prev.labels||e.isolate!==prev.isolate||e.cut!==prev.cut||e.seat!==prev.seat||e.eye!==prev.eye||e.seatHeight!==prev.seatHeight||e.section!==prev.section||e.scope!==prev.scope||e.filter!==prev.filter||e.siteMood!==prev.siteMood||e.tour!==prev.tour||e.fadeCity!==prev.fadeCity||e.shape!==prev.shape)this.drawSoon()
 }))
 this.un.push(artStore.subscribe(()=>{if(current().view==='Mosaic'){this.force=true;this.drawSoon()}}))
 this.un.push(prefsStore.subscribe(()=>this.drawSoon()))
 const abort=new AbortController()
 canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();this.lost=true;metricsStore.setState({webgl:'lost'});set({view:'Plan',workspace:'Design'});notify('Graphics paused. Drawing views are available.',true)},{signal:abort.signal})
 canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.force=true;metricsStore.setState({webgl:'available'});this.drawSoon();notify('3D graphics are available again.')},{signal:abort.signal})
 this.un.push(()=>abort.abort())
 this.nav.controls.addEventListener('change',()=>{this.motion=performance.now()+125})
 metricsStore.setState({webgl:'available'})
 this.drawSoon()
 }
 appearance(dark:boolean,reduce:boolean){
 if(this.theme===dark&&this.reduce===reduce)return
 this.theme=dark;this.reduce=reduce;this.force=true;this.drawSoon()
 }
 private over(hit?:Pick){
 const key=hit?.target??''
 if(key===this.hoverKey)return
 this.hoverKey=key
 clearGroup(this.hover)
 if(hit&&this.saved)highlight(this.hover,this.saved.layout,this.model,[hit.target],lifted(this.saved),this.theme,true)
 this.drawSoon()
 }
 private siteUpdate(e:Editor,p:Project,q:Detail){
 const site=activeSite(e)
 const mapKey=site.kind+(site.kind==='Custom map'?site.custom:'')
 const {layout:l}=e
 const figures=onSite(e)&&site.kind==='Studio'&&!p.hidden.includes('site')
 const id=JSON.stringify([q,site.kind,site.density,site.details,site.rotation,site.east,site.south,site.seed,site.scale,l.plan,l.zones.map(z=>z.back),p.facade.offset,figures])
 if(this.mapKey!==mapKey){
 this.mapKey=mapKey;this.site=undefined;this.siteId=''
 this.model.site('',()=>[])
 metricsStore.setState({cityLoading:true,cityError:'',mapCenter:'',cityStats:undefined,siteId:siteKey(site)})
 this.reading?.interruptUnsafe()
 this.reading=launch(Effect.match(loadMap(site),{
 onSuccess:data=>{
 this.site=data
 if(data){this.siteId='';this.force=true;this.drawSoon()}
 else metricsStore.setState({cityLoading:false})
 },
 onFailure:({message})=>{
 metricsStore.setState({cityLoading:false,cityError:message})
 notify('Unable to display this map. '+message,true)
 },
 }))
 }
 if(id===this.siteId)return false
 this.siteId=id
 const stats=blankStats(),c={p,l,q,image:lookup}
 const named=['Miami','Atlanta','Los Angeles','New York','Seattle','Custom map'].includes(site.kind)
 const data=this.site
 const feet:V[]=[]
 this.model.site(data?id+'map':id,()=>{
 if(figures){
  const parts=new Parts({layer:'site',target:'site'})
  arrivals(c,{...site,density:.86},parts,false,feet)
  return parts.list
 }
 return data?mappedSite(c,site,data,stats):named?[]:generatedSite(c,site,stats)
 })
 this.visit.approach(feet)
 metricsStore.setState({cityStats:named&&!data?undefined:stats,cityLoading:named&&!data&&!metricsStore.getState().cityError,mapCenter:data?centerText(data,site):'',siteId:siteKey(site)})
 return true
 }
 private style(e:Editor,p:Project,site:SiteConfig,q:Detail,g:boolean){
 const {layout:l}=e,visual=modeOf(e)
 const lift=lifted(e)
 this.model.style(visual,e.workspace==='Design'?e.isolate:[],lift,isTable(e)?(targetInfo(active(e)).tier??-1):undefined)
 if(roofOff(e))for(const {mesh,tag} of this.model.items)if(tag.target==='roof')mesh.visible=false
 const showSite=site.kind!=='Studio'&&!p.hidden.includes('site')&&!lift
 const isSite=e.workspace==='Site preview'
 if(isSite&&e.fadeCity){
 for(const item of this.model.items)if(['Existing buildings','Illustrative window bands','Neighboring buildings','Glazing','Illuminated rooms'].includes(item.tag.name)&&item.tag.layer==='site')item.mesh.material=this.ghost
 }
 this.lights.update(p,l,this.theme,g&&!e.visit,q,showSite,lift*roofLift(l),isTable(e))
 const r=this.renderer
 if(visual==='Cutaway'){
 const {angle,type,offset,invert}=e.cut
 const a=angle*Math.PI/180,n=invert?1:-1
 const plane=type==='Horizontal'?new Plane(new Vector3(0,n,0),-n*(offset+.5)*l.height):new Plane(new Vector3(Math.cos(a)*n,0,Math.sin(a)*n),-n*offset*l.radius)
 r.clippingPlanes=type==='Quarter'?[plane,new Plane(new Vector3(-Math.sin(a)*n,0,Math.cos(a)*n),-n*offset*l.radius)]:[plane]
 }else r.clippingPlanes=[]
 this.visit.dress(e,this.lights,r,closeUp(e))
 r.shadowMap.needsUpdate=true
 }
 private update(e:Editor,time:number){
 const prev=this.saved,r=this.renderer,cn=this.canvas
 const pref=prefsStore.getState(),quality=pref.quality
 const w=cn.clientWidth,h=cn.clientHeight
 const resized=w!==this.width||h!==this.height
 if(w<1||h<1)return false
 const automatic=quality==='Auto'
 const draft=automatic&&(e.layout.total>300000||w<620&&e.layout.total>90000)
 const q:Detail=quality==='Draft'||draft?0:quality==='Fine'?2:1
 const generate=this.force||!prev||prev.project!==e.project||q!==this.quality
 if(resized){
 this.nav.resize(w/h);this.width=w;this.height=h
 r.setSize(w,h,false)
 }
 const p=e.view==='Mosaic'?previewArt(e):activeProject(e),site=activeSite(e)
 const v=e.visit,was=prev?.visit,view=closeUp(e),room=view?.room,suite=view?.suite,seen=this.view
 const entering=!!v!==!!was||room!==seen?.room||suite?.part!==seen?.suite?.part||v?.lettering!==was?.lettering||!!prev&&onSite(e)!==onSite(prev)
 const reset=entering||generate||!prev||isTable(e)!==isTable(prev)||e.view!==prev?.view||e.view==='Mosaic'&&(e.selected!==prev?.selected||e.section!==prev?.section||e.scope!==prev?.scope)||e.siteMood!==prev?.siteMood||e.workspace!==prev?.workspace||(e.tour!==prev?.tour||v!==was||e.tool!==prev?.tool||pref.skyInside!==this.sky)&&scenery(p)!==this.scenery
 if(!resized&&!this.reduce&&v&&was&&v.take!==was.take&&v.mode!=='flight'&&was.mode!=='flight'&&
   (v.place!==was.place||v.room!==was.room||v.suite!==was.suite||cutOpen(v)||cutOpen(was)))this.cut()
 if(prev&&!resized&&!this.reduce&&e.tour&&prev.tour&&e.tour.take!==prev.tour.take&&!e.tour.joined)this.cut()
 const before=performance.now()
 if(reset){
 this.quality=q;this.scenery=scenery(p);this.view=view;this.sky=pref.skyInside
 if(!prev||prev.project!==e.project)launch(Effect.match(loadProjectArt(p),{
 onSuccess:fresh=>{if(fresh&&this.alive){this.art++;this.force=true;this.drawSoon()}},
 onFailure:()=>notify('An uploaded graphic could not be decoded.',true),
 }))
 if(prev?.project.id!==e.project.id)this.model.fitted!.clear()
 this.model.update(p,e.layout,q,this.art,isTable(e),room,suite)
 if(q)this.lights.environment()
 if(generate&&this.model.fresh)this.generation=performance.now()-before
 }
 const siteDirty=reset||site!==activeSite(prev!)?this.siteUpdate(e,p,q):false
 const prefs=reset||siteDirty||isTable(e)&&e.selected!==prev?.selected||this.grid!==pref.grid||e.visual!==prev?.visual||e.fadeCity!==prev?.fadeCity||e.exploded!==prev?.exploded||e.explodeBy!==prev?.explodeBy||e.cut!==prev?.cut||e.isolate!==prev?.isolate||roofOff(e)!==roofOff(prev!)
 const suiteCut=v?.mode==='suite'||was?.mode==='suite'
 if(prefs||room&&(v?.mode!==was?.mode||v?.dimmed!==was?.dimmed)||suiteCut&&v?.take!==was?.take){
 this.style(e,p,site,q,pref.grid);this.grid=pref.grid
 }
 if(prefs||e.selected!==prev?.selected||e.seat!==prev?.seat||e.section!==prev?.section||e.filter!==prev?.filter){
 this.over()
 if(e.workspace==='Design'&&e.view==='Model')highlight(this.selected,e.layout,this.model,e.selected,lifted(e),this.theme,false,e.filter==='Section'||e.filter==='Seat'?e.section:undefined,e.seat)
 else clearGroup(this.selected)
 }
 this.nav.sync(e,prev,this.reduce,resized,lifted(e))
 this.saved=e;this.force=false
 const delta=Math.min(.055,(time-this.time)/1000)
 const walked=this.nav.tick(e,delta,time)||time<this.motion,moving=this.model.swing(this.nav.camera.position,delta||.016)||walked
 this.time=time
 if(this.scene.fog instanceof Fog){
 const near=Math.max(this.nav.camera.position.length()+e.layout.radius*.4,220)
 this.scene.fog.near=near;this.scene.fog.far=near+Math.max(850,e.layout.radius*9)
 }
 if(!view?.cut&&this.rooms(moving)){this.loading=performance.now();this.drawSoon()}else this.loading=0
 if(view)this.visit.update(view)
 this.visit.stand(onSite(e)&&!room&&!suite?walkInRooms(e.layout).find(r=>r.holds(this.nav.camera.position)):undefined)
 this.model.lod(this.nav.camera,moving,automatic)
 const base=Math.min(window.devicePixelRatio||1,quality==='Fine'?2.3:q?1.8:1)
 const ratio=automatic&&moving&&this.fps>0&&this.fps<32?Math.max(.75,base*.7):base
 if(this.ratio!==ratio){this.ratio=ratio;r.setPixelRatio(ratio)}
 if(moving){
 this.drawSoon()
 clearTimeout(this.idle)
 this.idle=window.setTimeout(()=>this.drawSoon(),150)
 }
 if(this.wasMoving&&!moving)this.drawSoon()
 this.wasMoving=moving
 return true
 }
 /**
  * Draw the rooms of the concourses near the camera: in a worker, or else a few milliseconds' worth to a frame and more while nothing moves.
  * Where the camera jumps, those right round it are drawn at once, so a scene never opens half drawn. A picture, given
  * its scale, waits for everything. Returns whether more are to come.
  */
 private rooms(moving:boolean,picture=0){
 const {camera}=this.nav,jumped=this.at.distanceTo(camera.position)>20
 // Where a frame takes long to draw, fewer frames with more in each are done sooner.
 const budget=Math.max(moving?6:16,this.loading?(performance.now()-this.loading)/2:0)
 this.at.copy(camera.position)
 return this.model.stream(camera,this.height*Math.max(1,picture),picture?Infinity:budget,jumped)
 }
 private meter(now:number){
 const r=this.renderer,nav=this.nav,prev=metricsStore.getState().stats
 if(!this.wasMoving){
 this.lastMeter=0;this.frames=0;this.measured=0
 }else if(!this.lastMeter||now-this.lastMeter>1150){
 this.lastMeter=now;this.frames=0
 }else if(++this.frames>=5&&now-this.lastMeter>=380){
 this.measured=this.fps=Math.max(1,Math.round(1000*this.frames/(now-this.lastMeter)))
 this.frames=0;this.lastMeter=now
 }
 const fps=this.measured
 const call=current().command
 const known=nav.fit?'Aerial':call?.type==='camera'?call.name:undefined
 const stats={fov:nav.perspective.fov,calls:r.info.render.calls,triangles:r.info.render.triangles,generation:this.generation,fps,renders:prev.renders+1,scale:this.width/Math.max(.01,nav.viewWidth),north:nav.heading-activeSite(current()).rotation,known,projection:nav.camera===nav.ortho}
 metricsStore.setState({stats})
 }
 drawSoon=()=>{
 if(!this.alive||this.raf||this.lost)return
 this.raf=requestAnimationFrame((time)=>{
 this.raf=0
 const e=current()
 if(!this.alive||this.lost||!['Model','Shape','Mosaic'].includes(e.view))return
 try{
 if(!this.update(e,time))return
 this.renderFrame(e)
 this.meter(time)
 }catch(err){
 console.error('Stadium view',err)
 set({view:'Plan',workspace:'Design'})
 notify('3D view interrupted. The project is intact. '+(err instanceof Error?err.message:''),true)
 }
 })
 }
 /** Scissored views of this one model. The editor camera, controls and
  * project stay untouched. No second canvas, geometry copy or render loop. */
 private renderFrame(e:Editor){
 const r=this.renderer,v=e.visit
 const pair=v?.comparing&&comparePair(e.project,e.layout,v,e.seatHeight,e.eye)
 if(!pair)r.render(this.scene,this.nav.camera)
 const frame=v?.place==='balcony'&&v.mode==='view'&&!v.panel?runtime.chairFrame?.():undefined
 if(!pair&&!frame?.width)return
 const w=this.width,h=this.height,stack=w<=h
 const camera=this.nav.perspective.clone()
 const draw=(x:number,y:number,width:number,height:number,eye:Vector3)=>{
  seatLens(camera,eye,width,height)
  r.setViewport(x,y,width,height);r.setScissor(x,y,width,height)
  r.render(this.scene,camera)
 }
 r.setScissorTest(true)
 try{
 if(frame&&v){
  const {suite,row,chair}=v,rect=this.canvas.getBoundingClientRect()
  const {position}=visitPoint(e.project,e.layout,v,{place:'balcony',suite,row,chair})
  position.y+=e.seatHeight
  draw(Math.round(frame.left-rect.left),Math.round(rect.bottom-frame.bottom),Math.ceil(frame.width),Math.ceil(frame.height),position)
 }
 if(pair)for(const [i,view] of pair.entries()){
  const split=Math.round((stack?h:w)/2)
  const x=stack||!i?0:split,y=stack&&!i?split:0
  const width=stack?w:i?w-split:split,height=stack?(i?split:h-split):h
  draw(x,y,width,height,view.position)
 }
 }finally{
  r.setScissorTest(false);r.setScissor(0,0,w,h);r.setViewport(0,0,w,h)
 }
 }
 /** A pair at the same resolution even on narrow screens. Use the current
  * renderer for the same shadows and color management and restore it before
  * the browser can display either intermediate view. */
 seatImages(eyes:Vector3[],width:number,height:number){
 const r=this.renderer,size=r.getSize(new Vector2()),ratio=r.getPixelRatio()
 const camera=this.nav.perspective.clone()
 try{
  r.setDrawingBufferSize(width,height,1)
  return eyes.map(eye=>{
   seatLens(camera,eye,width,height)
   r.render(this.scene,camera)
   const image=document.createElement('canvas')
   image.width=width;image.height=height
   image.getContext('2d')!.drawImage(r.domElement,0,0)
   return image
  })
 }finally{
  r.setDrawingBufferSize(size.x,size.y,ratio)
  this.renderFrame(current())
 }
 }
 /** Where a point in the model shows on the canvas, in pixels from its top left. */
 screen(x:number,y:number,z:number){
 const v=this.point.set(x,y,z).project(this.nav.camera)
 return{x:(v.x+1)/2*this.canvas.clientWidth,y:(1-v.y)/2*this.canvas.clientHeight}
 }
 /** Copy the frame on screen before the camera jumps. */
 private cut(){
 if(!runtime.onCut)return
 const r=this.renderer,still=document.createElement('canvas')
 r.render(this.scene,this.nav.camera)
 still.width=r.domElement.width;still.height=r.domElement.height
 still.getContext('2d')?.drawImage(r.domElement,0,0)
 runtime.onCut(still)
 }
 snapshot(scale=1,transparent=false){
 const r=this.renderer
 const priorSize=r.getSize(new Vector2()),priorRatio=r.getPixelRatio(),bg=this.scene.background
 const helpers=[this.hover,this.selected,this.lights.grid,...(transparent?[this.lights.ground,this.lights.sky,this.lights.contact]:[])]
 const visibility=helpers.map(v=>v.visible)
 try{
 for(const h of helpers)h.visible=false
 // A larger picture shows more of the rooms than the screen does.
 this.rooms(false,scale)
 if(transparent){this.scene.background=null;r.setClearColor(0,0)}
 r.setPixelRatio(Math.min(4096/Math.max(priorSize.width,priorSize.height),scale))
 r.render(this.scene,this.nav.camera)
 const canvas=document.createElement('canvas');canvas.width=r.domElement.width;canvas.height=r.domElement.height
 canvas.getContext('2d')!.drawImage(r.domElement,0,0)
 return canvas
 }finally{
 helpers.forEach((h,i)=>h.visible=visibility[i]);this.scene.background=bg
 r.setPixelRatio(priorRatio);this.drawSoon()
 }
 }
 dispose(){
 this.alive=false;this.reading?.interruptUnsafe();cancelAnimationFrame(this.raf);clearTimeout(this.idle)
 this.un.forEach(un=>un());this.nav.dispose()
 this.visit.dispose();this.model.dispose();this.ghost.dispose();this.lights.dispose()
 clearGroup(this.hover);clearGroup(this.selected)
 this.scene.clear();this.renderer.dispose()
 }
}
