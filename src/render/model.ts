import {BufferGeometry,Group,InstancedBufferAttribute,InstancedMesh,Mesh,PerspectiveCamera,type Camera,type OrthographicCamera,Vector3} from 'three'
import {type Project,type Target,type VisualMode,isCorner,patternFor} from '../model/project'
import {type Layout,type Deck} from '../engine/layout'
import {paintInstances,seatPaint,seatTable,type SeatTable} from '../engine/artwork'
import {type Context,type Part,type Detail,tierLift} from '../geometry/types'
import {suiteSection} from '../engine/suite-section'
import {cornerFlight} from '../engine/corner-flight'
import {bowl} from '../geometry/bowl'
import {eventFloorSeats,eventGeometry} from '../geometry/event'
import {field} from '../geometry/field'
import {facade} from '../geometry/facade'
import {hasPassageWalls,landmark} from '../geometry/landmarks'
import {roof} from '../geometry/roof'
import {sculptedRoof} from '../geometry/sculpt'
import {ringKey} from '../engine/form'
import {seatingFace,walkSection} from '../engine/walk-section'
import {cornerFeature,frame,gantry,suites} from '../geometry/structure'
import {concourse,drawing} from '../geometry/concourse'
import {lookOf,sectionNumber} from '../geometry/naming'
import {farOff} from '../geometry/surface'
import {tunnels} from '../geometry/tunnels'
import {walkout} from '../geometry/walkout'
import {undercroft} from '../geometry/undercroft'
import {doorsOf,type Door} from '../geometry/doors'
import {carModel,fittingsModel,Hung,leafModel} from './doors'
import {skinMap,type Skin} from '../geometry/skins'
import {signAtlas,signKey,type Signs} from '../geometry/signage'
import {platform,equipment} from '../geometry/equipment'
import {audience,chair,spectatorModel,releaseSpectators} from '../geometry/seats'
import {Materials,type Paint,type Tag,visible} from './appearance'
import {lookup} from './images'
import {unpack} from '../geometry/transfer'
import type {Venue} from '../survey/rings'
import type {Answer,Ask} from '../workers/rooms'

export type ModelMesh=Mesh<BufferGeometry,Paint>|InstancedMesh<BufferGeometry,Paint>
export type Item={hung?:Hung;mesh:ModelMesh;tag:Tag;shared?:boolean;broad?:number;table?:SeatTable;style?:Project['seating']['style'];paintKey?:string;colors?:Float32Array;attribute?:InstancedBufferAttribute}
type Slot={id:string;items:Item[]}
type Walk={d:Deck;c:Context;id:string;/** Places along its middle, about 10 m apart, as x, y, z. */line:number[]}
/** Somewhere away from the page to draw concourses in: a worker in a browser. */
export type Helper={postMessage(ask:Ask):void;onmessage:((e:{data:Answer})=>void)|null;onerror:(()=>void)|null;terminate():void}
const helper=():Helper|undefined=>typeof Worker==='undefined'?undefined:new Worker(new URL('../workers/rooms.worker.ts',import.meta.url),{type:'module',name:'Concourses'}) as unknown as Helper
/** How many concourses are given to the helper at once. More would wait their turn there, and an edit can make them out of date. */
const inHand=2
/**
 * How large a concourse shows, in screen pixels to a metre, when its rooms are drawn in full. They stay until it falls
 * below `keep`. Where the camera lands somewhere new, those over `wait`, some 15 m off on foot, are drawn before anything is shown.
 */
export const detailAt={wait:40,load:9,keep:6}
const vector=new Vector3()
export function geometryKey(d:Deck){
 const {name,locked,paint,seatStyle,...dimensions}=d.config
 return [dimensions,d.front,d.back,d.count,d.rows.map(r=>[r.front.d1,r.front.y1,r.mid.d0,r.front.y0])]
}
function signature(data:unknown){return JSON.stringify(data)}
/** How large a concourse shows at its nearest: screen pixels to a metre, for a view this many pixels tall. `lift` is how far an exploded model holds it up. 0 where a flat projection leaves it out of the picture. */
export function sharpness(camera:PerspectiveCamera|OrthographicCamera,height:number,line:number[],lift=0){
 const flat=(camera as OrthographicCamera).isOrthographicCamera
 let best=Infinity
 for(let i=0;i<line.length;i+=3){
 vector.set(line[i],line[i+1]+lift,line[i+2])
 if(flat){vector.project(camera);best=Math.min(best,Math.max(Math.abs(vector.x),Math.abs(vector.y)))}
 else best=Math.min(best,camera.position.distanceTo(vector))
 }
 if(flat){const c=camera as OrthographicCamera;return best>1.3?0:height*c.zoom/(c.top-c.bottom)}
 // The places are 10 m apart and the concourse reaches some way to each side of them.
 const c=camera as PerspectiveCamera
 return height/(2*Math.tan(c.fov*Math.PI/360)*Math.max(1,best-6))
}

export class StadiumModel{
 group=new Group()
 materials=new Materials()
 slots=new Map<string,Slot>()
 chairs=new Map<string,BufferGeometry>()
 items:Item[]=[]
 fresh=0;revision=0;crowd=0
 private p!:Project;private l!:Layout;private q:Detail=1;private mode:VisualMode='Realistic'
 private current=new Set<string>()
 private signs?:{key:string;atlas:Signs}
 /** The concourses drawn in full. The rest are only their outlines. Left undefined every one is full, as an export needs. */
 fitted?:Set<string>
 private walks=new Map<string,Walk>()
 private focus?:{deck:string;bay:number}
 /** Concourses that are part way through being drawn. */
 private drafts=new Map<string,{id:string;full:boolean;steps:Generator<void,Part[]>}>()
 /** The concourses the helper is drawing, by what was asked for each, and how many answers are still to come. */
 private asked=new Map<string,{id:string;full:boolean;wanted:boolean}>()
 private waiting=0
 /** The concourses right round the camera when it last looked: an edit draws these in full at once. */
 private near=new Set<string>()
 /** null where there is no helper, or it has failed. */
 private help?:Helper|null
 private told=-1
 /** Called when the helper has drawn a concourse, so that the view can show it. */
 onDrawn?:()=>void
 constructor(private spawn:()=>Helper|undefined=helper){}
 private worn?:[mode:VisualMode,isolate:Target[],explosion:number,tableLevel?:number]
 private getChair(style:Project['seating']['style'],q:Detail){
 const key=style+q;let model=this.chairs.get(key)
 if(!model){model=chair(style,q);this.chairs.set(key,model)}
 return model
 }
 private put(mesh:ModelMesh,tag:Tag,shared=false):Item{
 mesh.name=[tag.part,tag.level!==undefined?'Tier '+(tag.level+1):'',tag.name].filter(Boolean).join(' · ')
 mesh.userData={target:tag.target,layer:tag.layer,part:tag.part,level:tag.level}
 mesh.frustumCulled=true
 this.group.add(mesh)
 return{mesh,tag,shared}
 }
 private create(part:Part){
 const {geometry,cast,receive,broad,...tag}=part
 const mat=this.materials.get(tag,this.p,this.l,this.mode)
 const mesh=new Mesh(geometry,mat)
 mesh.castShadow=(cast??!['concourse','suites'].includes(tag.layer))&&!(tag.finish==='roof'&&this.p.roof.opacity<.65);mesh.receiveShadow=receive??true
 return{...this.put(mesh,tag),broad}
 }
 private instances(tag:Tag,model:BufferGeometry,matrices:Float32Array,colors:Float32Array){
 const mesh=new InstancedMesh(model,this.materials.get(tag,this.p,this.l,this.mode),matrices.length/16)
 mesh.instanceMatrix=new InstancedBufferAttribute(matrices,16)
 mesh.instanceColor=new InstancedBufferAttribute(colors,3)
 mesh.receiveShadow=true
 mesh.computeBoundingSphere();mesh.computeBoundingBox()
 return {...this.put(mesh,tag,true),attribute:mesh.instanceColor} as Item
 }
 private clear(slot:Slot){
 for(const item of slot.items){
 const {mesh,tag}=item
 this.group.remove(mesh)
 if(mesh instanceof InstancedMesh){if(item.attribute)mesh.instanceColor=item.attribute;mesh.dispose()}
 if(!item.shared)mesh.geometry.dispose()
 if(!tag.lent)this.materials.release(tag.map)
 }
 }
 private slot(key:string,id:string,builder:()=>Item[]):Item[]{
 this.current.add(key)
 const existing=this.slots.get(key)
 if(existing?.id===id)return existing.items
 if(existing)this.clear(existing)
 const items=builder()
 this.slots.set(key,{id,items});this.fresh++
 return items
 }
 private parts(key:string,id:unknown,builder:()=>Part[]){
 this.slot(key,signature(id),()=>builder().map(x=>this.create(x)))
 }
 private walk(key:string,made?:Part[]){
 const {d,c,id}=this.walks.get(key)!,full=!this.fitted||this.fitted.has(key)
 if(this.focus?.deck===key){
  this.asked.delete(key);this.drafts.delete(key)
  const {bay}=this.focus
  this.parts(key+' walk',[id,'room',bay],()=>concourse({...c,q:c.q||1},d,false,bay))
  return
 }
 this.parts(key+' walk',[id,full],()=>made??concourse(c,d,!full))
 }
 /** Put a concourse that is now drawn in place of the one shown. */
 private place(key:string,full:boolean,made:Part[]){
 if(full)this.fitted!.add(key);else this.fitted!.delete(key)
 this.walk(key,made)
 if(this.worn)for(const item of this.slots.get(key+' walk')!.items)this.dress(item,...this.worn)
 }
 private helper(){
 if(this.help===undefined){
  let h:Helper|undefined
  try{h=this.spawn()}catch{h=undefined}
  this.help=h??null
  if(h){h.onmessage=({data})=>this.receive(data);h.onerror=()=>this.fail()}
 }
 return this.help??undefined
 }
 /** Without a helper, every concourse is drawn on the page as before. */
 private fail(){
 this.help?.terminate();this.help=null;this.asked.clear();this.waiting=0
 this.onDrawn?.()
 }
 /** Give a concourse to the helper. False where the design cannot be sent, and it must be drawn here. */
 private ask(help:Helper,key:string,id:string,full:boolean){
 try{
  if(this.told!==this.revision){
   // A measured venue names itself in a function, which cannot be sent. The drawing does not use it.
   const l=this.l,{toJSON:_,...venue}=l.plan.venue??{}
   help.postMessage({scene:{p:this.p,q:this.q,l:l.plan.venue?{...l,plan:{...l.plan,venue:venue as Venue}}:l}})
   this.told=this.revision
  }
  help.postMessage({key,id,full})
 }catch(e){console.error('Concourse helper',e);this.fail();return false}
 this.asked.set(key,{id,full,wanted:true});this.waiting++
 return true
 }
 private receive(answer:Answer){
 if(!this.help)return
 this.waiting=Math.max(0,this.waiting-1)
 const {key,id,full}=answer,asked=this.asked.get(key)
 // Something else has been asked of it since, or it has been drawn here.
 if(asked?.id!==id||asked.full!==full){this.onDrawn?.();return}
 this.asked.delete(key)
 if('error' in answer){console.error('Concourse helper',answer.error);this.fail();return}
 if(asked.wanted&&this.fitted&&this.walks.get(key)?.id===id){
  this.place(key,full,unpack(answer.parts,name=>name==='signs'?this.signs?.atlas.map:skinMap(name.slice(5) as Skin)))
  this.collect();this.group.updateMatrixWorld(true)
 }
 this.onDrawn?.()
 }
 /**
  * Draw in full the concourses the camera is close enough to see into, nearest first, and then go back to the outline
  * of those it has left. Stops once `budget` milliseconds are spent, part way through a concourse if need be, and takes
  * it up again in the next frame. A camera that has `landed` somewhere new gets the rooms right round it whatever they
  * take. Where there is a helper, the rest are drawn there instead, and `onDrawn` says when each is ready. Returns
  * whether there is more to do here.
  */
 stream(camera:PerspectiveCamera|OrthographicCamera,height:number,budget=Infinity,landed=false){
 const fitted=this.fitted
 if(!fitted||!this.q)return false
 const start=performance.now(),jobs:{key:string;full:boolean;scale:number}[]=[]
 this.near.clear()
 for(const [key,{line}] of this.walks){
 if(this.focus?.deck===key)continue
 const shown=this.slots.get(key+' walk')!.items.find(i=>i.mesh.visible),scale=shown?sharpness(camera,height,line,shown.mesh.position.y):0
 if(scale>=detailAt.wait)this.near.add(key)
 if(fitted.has(key)){if(scale<detailAt.keep)jobs.push({key,full:false,scale:-1})}
 else if(scale>=detailAt.load)jobs.push({key,full:true,scale})
 }
 for(const [key,draft] of this.drafts)if(draft.id!==this.walks.get(key)?.id||!jobs.some(j=>j.key===key&&j.full===draft.full))this.drafts.delete(key)
 // A camera move can make either a fit or an outline obsolete without a design edit.
 // Keep the request in flight so a quick return can still use the same answer.
 for(const [key,request] of this.asked)request.wanted=jobs.some(j=>j.key===key&&j.full===request.full)
 if(!jobs.length)return false
 // A picture is taken at once, with every room it shows, so it draws them all here.
 const help=budget<Infinity?this.helper():undefined
 const first=(j:typeof jobs[number])=>landed&&j.scale>=detailAt.wait?2:this.drafts.has(j.key)?1:0
 let changed=false,over=false,left=jobs.length
 for(const job of jobs.sort((a,b)=>first(b)-first(a)||b.scale-a.scale)){
 const {d,c,id}=this.walks.get(job.key)!,must=first(job)===2
 if(help&&!must){
  const asked=this.asked.get(job.key)
  if(asked?.id===id&&asked.full===job.full||this.waiting>=inHand||this.ask(help,job.key,id,job.full)){left--;continue}
 }
 this.asked.delete(job.key)
 if(over&&!must)break
 const draft=this.drafts.get(job.key)??{id,full:job.full,steps:drawing(c,d,!job.full)}
 this.drafts.set(job.key,draft)
 let step=draft.steps.next()
 while(!step.done&&(must||!(over=performance.now()-start>budget)))step=draft.steps.next()
 if(!step.done)break
 this.drafts.delete(job.key)
 this.place(job.key,job.full,step.value);changed=true;left--
 over=performance.now()-start>budget
 }
 if(changed){this.collect();this.group.updateMatrixWorld(true)}
 return left>0
 }
 private seating(ctx:Context,d:Deck,shape:string,asset:number){
 const {p,l,q}=ctx
 const {part,level}=d
 const tag:Tag={name:'Seats',target:d.key,layer:'seats',part,level,lift:tierLift(level),finish:'plastic'}
 const style=d.config.seatStyle??p.seating.style
 const id=signature([shape,p.seating.direction,d.config.spacing,style])
 const [item]=this.slot(d.key+' seats',id,()=>{
 const table=seatTable(p,l,d)
 const colors=new Float32Array(d.count*3)
 const item=this.instances(tag,this.getChair(style,q),table.matrices,colors)
 return [{...item,table,style,colors}]
 })
 const pattern=patternFor(p,part,level)
 const bySection=Object.entries(p.seating.overrides).filter(([k])=>k.startsWith(d.key+':'))
 const code=signature([p.seed,d.config.paint,asset,pattern,bySection,pattern.scope==='Panorama'&&l.total])
 if(item.paintKey!==code){
 paintInstances(item.table!,d,seatPaint(p,l,d,lookup),item.colors!)
 item.paintKey=code
 if(item.attribute)item.attribute.needsUpdate=true
 }
 if(p.crowd.enabled&&p.crowd.attendance>0){
 const quality=Math.min(q,p.crowd.detail==='High'?2:p.crowd.detail==='Low'?0:1) as Detail
 this.slot(d.key+' audience',signature([id,p.crowd,quality,p.seating.pattern.primary,p.seating.pattern.secondary]),()=>{
 const {buckets,accessories}=audience(p,d,item.table!,quality)
 const crowdTag:Tag={...tag,target:'crowd',layer:'crowd',finish:'crowd',name:'Supporters'}
 const result=buckets.flatMap(({matrices,colors},j)=>matrices.length?[this.instances(crowdTag,spectatorModel(quality,j),matrices,colors)]:[])
 if(accessories.size)result.push(this.create({...crowdTag,geometry:accessories.finish(),name:'Scarves and flags',cast:false}))
 return result
 })
 }
 }
 update(p:Project,l:Layout,q:Detail,asset=0,table=false,room?:{deck:string;bay:number},suite?:{part:string}){
 this.focus=room
 this.fresh=0;this.revision++;this.current.clear();this.walks.clear()
 this.p=p;this.l=l;this.q=q
 this.group.name=p.name
 // One image holds every sign in the building. It is painted again only when the look or the name changes.
 const look=lookOf(p,l),lettering=signKey(look,p.equipment.name||p.name,q===2)
 if(this.signs?.key!==lettering){
 const old=this.signs?.atlas.map
 this.signs={key:lettering,atlas:signAtlas(look,p.equipment.name||p.name,q===2)}
 this.materials.release(old)
 }
 // Only a model someone can look around in is furnished close up. An export asks for none of it.
 const c={p,l,q,image:lookup,signs:this.signs.atlas,skins:skinMap,close:!!this.fitted}
 const {plan}=l
 const a=p.facade,e=p.equipment
 const stadium=[plan,l.zones.map(z=>[z.part,z.back,z.extra]),a.offset]
 const entrances=l.decks.flatMap(d=>{
  const w=l.walks[d.key]
  return w&&(w.gates.length||w.lobby!==undefined||w.links)?[[d.key,w.gates,w.floor,w.inner,w.outer,w.bands,w.lobby,w.links,w.setback]]:[]
 })
 const ramps=l.decks.flatMap(d=>{
  const w=l.walks[d.key],doors=w?.bays.filter(b=>b.spiral)
  return doors?.length?[[d.key,w.floor,w.outer,doors]]:[]
 })
 this.parts('foundation',[stadium,q,table,ramps,entrances,table&&l.zones.map(z=>z.decks[0]?.back),plan.survey&&l.decks.map(d=>{const w=l.walks[d.key];return w&&[w.floor,w.outer,w.bands,w.lobby,w.hosts,w.accessible]})],()=>platform(c,table))
 this.parts('pitch',[q,plan,p.sport,l.event,e.brand,e.name,e.signs,e.benches,e.sponsor,e.logo,p.seed,asset,l.decks.filter(d=>d.players).map(d=>[d.key,l.walks[d.key]?.players,d.players,d.front])],()=>field(c))
 if(l.event.active){
  this.parts('event',[q,l.event,e.brand,e.name,e.screen,p.roof.kind,l.roofY,asset],()=>eventGeometry(c))
  if(l.event.floorSeats>0){
   const evTag:Tag={name:'Event floor seats',target:'pitch',layer:'pitch',finish:'plastic'}
   const evSeatId=signature([q,l.event.risers,p.seating.pattern.primary,p.seating.pattern.secondary])
   this.slot('event seats',evSeatId,()=>{
    const {matrices,colors,count}=eventFloorSeats(l.event,p.seating.pattern.primary,p.seating.pattern.secondary)
    if(!count)return []
    const item=this.instances(evTag,this.getChair('Folding',q),matrices,colors)
    return [{...item,style:'Folding',colors}]
   })
  }
 }
 /** A drawn roof is one piece. Moving it leaves the stands as they are. */
 const drawn=p.roof.kind==='Freeform'?plan.venue?.drawn?.roof:undefined,roofY=drawn?0:l.roofY
 if(drawn)this.parts('sculpted roof',[drawn.key,plan.venue,q,p.roof.color,p.roof.steel,e.lights,l.tiers],()=>sculptedRoof(c))
 if(plan.survey&&!plan.venue?.drawn){
 const {opacity:_,...form}=p.roof
 const openings=p.layout.survey&&hasPassageWalls(p.layout.survey)&&[look.tunnels,l.decks.flatMap(d=>{
 const w=l.walks[d.key]
 return w?.portals.length?[[d.key,geometryKey(d),d.cut,w.floor,w.inner,w.apron,w.open,w.hosts,w.portals,w.gallery,w.soffit]]:[]
 })]
 this.parts('landmark',[p.layout.survey,plan.survey,q,form,a,e.brand,p.structure,l.tiers,openings,ramps,entrances],()=>landmark(c))
 }
 const standFlags=Object.values(p.stands).map(s=>[s.name,s.roof,s.facade,s.facadeStyle])
 const fixtures=[a.depth,a.height,a.taper,a.style,a.wave,a.frequency]
 this.parts('equipment',[stadium,entrances,e,p.sport.court,p.layout.survey,p.layout.survey==='crypto'&&[l.decks.map(geometryKey),l.zones.map(z=>z.suiteFit),p.suites,p.seating.pattern.primary],standFlags,fixtures,p.structure.steel,p.roof.kind,p.roof.thickness,l.roofY,q,asset],()=>equipment(c))
 if(p.concourse.undercroft)this.parts('undercroft',[plan,l.decks.filter(d=>d.level===0).map(geometryKey),Object.values(l.walks).map(w=>w.floor),p.sport.kind,q],()=>undercroft(c))
 const doors=q?doorsOf(p,l,q):[]
 for(const z of l.zones){
 const part=z.part,key=part+' '
 if(!z.enabled)continue
 if(z.extra){
 this.parts(key+'extra',[plan,z.extra,l.maxSeatY,l.maxDepth,p.structure,e.brand,l.roofY],()=>cornerFeature(c,z))
 continue
 }
 if(!z.decks.length)continue
 const info=plan.parts.find(s=>s.key===part)!,local=signature([plan.ellipse,plan.a,plan.b,plan.radius,info,plan.venue&&ringKey(plan.venue,info.from,info.to)])
 const decks=z.decks.map(geometryKey)
 const zone=[local,z.back,q]
 const perimeter=z.decks.map(d=>{
  const w=l.walks[d.key]
  return w&&[w.floor,w.soffit.outer,w.gates,w.setback]
 })
 const stand=p.stands[z.side]
 const section=suiteSection(p,z)
 const flights=z.decks.map(d=>cornerFlight(l,d))
 // Walls that close a joint are drawn with one stand and follow the stand on the other side of it.
 const at=l.zones.indexOf(z),beside=[-1,1].map(o=>{
  const n=l.zones[(at+o+l.zones.length)%l.zones.length]
  return[n.enabled,n.extra,n.decks.map(d=>{const w=l.walks[d.key];return[geometryKey(d),d.cut,w&&[w.floor,w.lobby,w.inner,w.outer,w.apron,w.bands,w.aisle,w.mitre,w.soffit,w.open,w.accessible,w.hosts]]})]
 })
 const landings=flights.map(f=>f&&[f.end,f.inner,f.last,f.rows.at(-1)!.back.y0])
 this.parts(key+'support',[zone,beside,decks,landings,section,z.suiteFit,p.structure,roofY,a.taper,a.offset,stand.roof,p.roof.kind,p.roof.trussDepth,look.tunnels,z.decks.map(d=>[l.walks[d.key]?.portals,l.walks[d.key]?.players,l.walks[d.key]?.away,l.walks[d.key]?.columns,l.walks[d.key]?.bays.map(b=>[b.from,b.to,b.band,b.kind,b.depth,b.head,b.rise,b.spiral]),l.walks[d.key]&&[l.walks[d.key].apron,l.walks[d.key].soffit,l.walks[d.key].bands,l.walks[d.key].width,l.walks[d.key].floor,l.walks[d.key].hosts,l.walks[d.key].accessible,l.walks[d.key].open,l.walks[d.key].suited,l.walks[d.key].inner,l.walks[d.key].outer,l.walks[d.key].lowLanding,l.walks[d.key].setback,l.walks[d.key].links,l.walks[d.key].gallery]])],()=>frame(c,z))
 const focus=suite?.part===part
 this.parts(key+'suite',[zone,p.suites,stand.suites,z.suiteFit,z.storeys,p.equipment.ribbon,p.structure.concrete,p.structure.steel,z.suites,e.brand,look.lounge,look.accent,decks,l.interiors?.rooms[part],focus&&lettering],()=>suites(focus?{...c,q:2}:c,z,focus))
 this.parts(key+'gantry',[zone,p.structure.concrete,p.structure.steel,e.brand,decks,l.interiors?.gantry?.part===part&&[l.interiors.gantry,l.walks[z.decks.at(-1)!.key]?.floor]],()=>gantry(c,z))
 const {opacity:ignored,...roofForm}=p.roof
 this.parts(key+'roof',[zone,roofForm,stand.roof,stand.roofDepth,roofY,a.offset,a.taper,e.lights,l.tiers,isCorner(part)&&stadium],()=>roof(c,z))
 const {metalness:metal,roughness:rough,...skin}=a
 this.parts(key+'facade',[zone,perimeter,ramps,stand.facadeStyle,stand.facade,stand.roof,p.roof.kind,p.roof.thickness,skin,roofY,p.seed,e.lights],()=>facade(c,z))
 for(const d of z.decks){
 const shape=signature([local,decks[d.level]])
 const flight=flights[d.level]
 const join=flight&&[flight.end,flight.inner,flight.last,flight.rows.map(r=>[r.front.d0,r.front.y0,r.back.d0,r.landing])]
 this.parts(d.key+' bowl',[shape,beside,join,section?.level===d.level&&section.protectedRear,q,p.structure.steel,p.structure.concrete,e.ribbon,e.brand,p.sport.court?.apron,l.walks[d.key]?.inner.d0,l.walks[d.key]?.apron,l.walks[d.key]?.open,d.cut&&l.walks[d.key]?.soffit,d.players],()=>bowl(c,d,flight))
 {const w=l.walks[d.key];if(w)this.parts(d.key+' tunnels',[shape,q,p.structure.concrete,lettering,w.inner,w.apron,w.open,w.hosts,w.floor,w.portals,w.gallery,w.soffit,l.zones.map(v=>v.decks[d.level]?.config.sections)],()=>tunnels(c,d))
 if(w?.players)this.parts(d.key+' players',[shape,q,p.structure,p.seed,w.below&&[w.outer,w.lobby,w.bands,w.bays.filter(b=>b.band==='inner'&&b.first),decks],lettering,w.inner,w.apron,w.open,w.hosts,w.accessible,w.floor,w.players,w.away,w.soffit,p.sport.kind],()=>walkout(c,d))
 const hung=doors.filter(x=>x.deck===d.key)
 if(hung.length)this.slot(d.key+' doors',signature(hung),()=>this.hang(hung,{name:'Door leaves',layer:'stands',target:d.key,finish:'interior',part,level:d.level,lift:tierLift(d.level)}))}
 // The tier over an arena's back of house has no concourse of its own.
 const walk=l.walks[d.key]
 if(walk){
 const n=Math.max(1,Math.ceil(walk.length/10))
 const block=walk.gallery||walk.open?[d.config.sections,sectionNumber(l,d,0,look.numbering==='Plain')]:undefined
 // A camera by the seats can be several structural bays from the main aisle.
 const line:number[]=[]
 for(let i=0;i<n;i++){
  const t=(i+.5)/n,{inner,outer}=walkSection(plan,part,walk,t),y=walk.floor+1.5
  line.push((inner.x+outer.x)/2,y,(inner.z+outer.z)/2)
  if(walk.gallery?.runs.some(([a,b])=>t>=a&&t<=b)){
   const edge=seatingFace(plan,part,walk,t),steps=Math.ceil(Math.hypot(edge.x-inner.x,edge.z-inner.z)/10)
   for(let j=0;j<steps;j++)line.push(edge.x+(inner.x-edge.x)*j/steps,y,edge.z+(inner.z-edge.z)*j/steps)
  }
 }
 this.walks.set(d.key,{d,c,id:signature([q,local,walk,beside,d.back,d.config.thickness,d.config.rear,stand.facade,walk.gates.length&&[fixtures,a.offset,stand.facadeStyle,perimeter,entrances.map(e=>e[1])],block,p.concourse,p.structure.concrete,p.structure.steel,p.equipment.brand,l.interiors?.brief.codes.egress,lettering,z.decks.map(x=>{const w=l.walks[x.key];return w&&[w.open,w.width,w.bays.filter(b=>['stair','ramp','lift','escalator'].includes(b.kind)).map(b=>[b.band,b.from,b.to])]})]),line})
 // An edit draws again in full only the concourses right round the camera. The others show their outlines until the helper is done.
 if(this.fitted?.has(d.key)&&!this.near.has(d.key)&&this.slots.get(d.key+' walk')?.id!==signature([this.walks.get(d.key)!.id,true])&&this.helper())this.fitted.delete(d.key)
 this.walk(d.key)
 }
 this.seating(c,d,shape,asset)
 }
 }
 if(this.fitted)for(const key of this.fitted)if(!this.walks.has(key))this.fitted.delete(key)
 for(const [key,slot] of this.slots)if(!this.current.has(key)&&key!=='surroundings'){this.clear(slot);this.slots.delete(key)}
 this.collect()
 this.materials.update(p)
 }
 private collect(){
 this.items=Array.from(this.slots.values()).flatMap(s=>s.items)
 this.crowd=this.items.reduce((n,v)=>n+(v.tag.layer==='crowd'&&v.mesh instanceof InstancedMesh?v.mesh.count:0),0)
 }
 site(id:string,builder:()=>Part[]){
 this.slot('surroundings',id,()=>builder().map(x=>this.create(x)))
 this.collect()
 }
 style(mode:VisualMode,isolate:Target[],explosion:number,tableLevel?:number){
 this.mode=mode;this.worn=[mode,isolate,explosion,tableLevel]
 for(const item of this.items)this.dress(item,mode,isolate,explosion,tableLevel)
 this.group.updateMatrixWorld(true)
 }
 private dress(item:Item,mode:VisualMode,isolate:Target[],explosion:number,tableLevel?:number){
 const table=tableLevel!==undefined,ceramic=table&&mode==='Realistic'
 const mono=['White model','Material ID','Clay','Capacity','Sightlines','Wireframe'].includes(mode)
 const {mesh,tag}=item
 mesh.material=ceramic?this.materials.maquette(tag,tableLevel):this.materials.get(tag,this.p,this.l,mode)
 mesh.visible=visible(tag,this.p,mode,isolate)
 if(explosion>0&&['facade','structure','site'].includes(tag.layer)&&!tag.name.includes('rakers')&&!tag.name.includes('plinth')&&!tag.name.includes('Plinth'))mesh.visible=false
 if(table&&['equipment','suites','crowd','concourse'].includes(tag.layer))mesh.visible=false
 if(table&&tag.layer==='lighting'&&tag.target!=='roof')mesh.visible=false
 if(item.attribute&&mesh instanceof InstancedMesh)mesh.instanceColor=mono||ceramic?null:item.attribute
 const extra=!table&&tag.level!==undefined&&tag.layer!=='roof'?.195:0
 mesh.position.y=explosion*((tag.lift||0)+extra)
 }
 private hang(doors:Door[],tag:Tag){
  const stalls=doors.filter(d=>d.stall),lifts=doors.filter(d=>d.slide),hung=new Hung(doors.filter(d=>!d.stall&&!d.slide)),out:Item[]=[]
  if(hung.leaves.length)out.push({...this.instances(tag,leafModel(),hung.matrices,hung.colors),shared:false,hung},{...this.instances({...tag,name:'Door fittings'},fittingsModel(),hung.matrices,hung.plain),shared:false,hung})
  if(stalls.length){const hung=new Hung(stalls);out.push({...this.instances({...tag,name:'Cubicle doors'},leafModel(),hung.matrices,hung.colors),shared:false,hung})}
  if(lifts.length){
   const hung=new Hung(lifts),white=new Float32Array(lifts.length*3).fill(1),car=(name:string,lit:boolean)=>{
    // Someone in a car has its doors behind them, and the car is nowhere until they open.
    const item={...this.instances({...tag,name,...lit?{finish:'lamp' as const}:{}},carModel(lit),hung.cars!,white),shared:false,hung};item.mesh.frustumCulled=false;out.push(item)
   }
   out.push({...this.instances({...tag,name:'Lift doors'},leafModel(),hung.matrices,hung.colors),shared:false,hung});car('Lift cars',false);car('Lift car lights',true)
  }
  return out
 }
 /** Swing the doors for a camera at this place, as if a visitor stood under it. Says whether any is still moving. */
 swing({x,y,z}:Vector3,seconds:number){
  const turned=new Map<Hung,boolean>()
  for(const {hung,mesh} of this.items){
   if(!hung)continue
   let moved=turned.get(hung)
   if(moved===undefined)turned.set(hung,moved=hung.step(x,y-1.66,z,seconds))
   if(moved)(mesh as InstancedMesh).instanceMatrix.needsUpdate=true
  }
  return [...turned.values()].some(Boolean)
 }
 lod(camera:Camera,moving:boolean,auto:boolean){
 // A long lens brings what is far away closer. A drawing to scale has no distance, and shows everything.
 const reach=camera instanceof PerspectiveCamera?farOff*.4663/Math.tan(camera.fov*Math.PI/360):Infinity
 for(const item of this.items){
 if(item.broad!==undefined){
 const {geometry,position}=item.mesh,sphere=geometry.boundingSphere!
 geometry.setDrawRange(0,camera.position.distanceTo(vector.copy(sphere.center).add(position))-sphere.radius>reach?item.broad:Infinity)
 continue
 }
 if(!item.style||!item.mesh.visible)continue
 const mesh=item.mesh as InstancedMesh
 const sphere=mesh.boundingSphere!
 const dist=camera.position.distanceTo(vector.copy(sphere.center).add(mesh.position))
 const target=auto?(moving&&dist>this.l.radius*1.42?0:!moving&&this.q>0&&dist<Math.min(this.l.radius*.6,sphere.radius+14)&&this.l.total<130000?2:this.q):this.q
 mesh.geometry=this.getChair(item.style,target)
 }
 }
 dispose(){
 this.slots.forEach(slot=>this.clear(slot));this.slots.clear();this.chairs.forEach(g=>g.dispose());this.chairs.clear()
 releaseSpectators();this.materials.release(this.signs?.atlas.map);this.signs=undefined;this.materials.dispose();this.group.clear();this.items=[];this.walks.clear();this.drafts.clear()
 this.help?.terminate();this.help=undefined;this.asked.clear();this.waiting=0;this.told=-1;this.near.clear()
 }
}
