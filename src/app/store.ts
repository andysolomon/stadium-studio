import {byIdentity,store} from './registry'
import {boundsKey,findDeck,getSeat,middleSeat,navigateSeat,solve,type Deck,type Layout,type SeatAddress} from '../engine/layout'
import {type Project,type Target,type ViewName,type VisualMode,type Side,type Stand,type Tier,type SavedCamera,type CameraName,readProject,targetInfo,scopedName,isSide,isCorner,isSegment,tierKey,sides,corners,newId,clamp} from '../model/project'
import {defaultEventConfig,makePreset,makeTier} from '../model/presets'
import {bowlFloor} from '../engine/plan'
import {relatedSides} from '../engine/capacity'
import {followRows} from '../engine/form'
import type {ShapeLayer} from '../engine/reshape'
import {siteWith,type SiteConfig} from '../site/data'
import type {SiteStats} from '../site/map'
import type {Stop,StopId} from '../render/tour'
import {cutOpen,type Visit} from '../render/visit'
import {planTours,type TourId,type TourPlan} from '../render/tours'

export const workspaces=['Design','Explore','Site preview'] as const
export type Workspace=typeof workspaces[number]
export const tools=['Orbit','Walk','Fly','Seat','Tour'] as const
export type Tool=typeof tools[number]
export const filters=['Component','Stadium','Stand','Tier','Section','Seat'] as const
export type Filter=typeof filters[number]
export const cuts=['Vertical','Horizontal','Quarter'] as const
export type Cut={type:typeof cuts[number];angle:number;offset:number;invert:boolean}
export type Panel='project'|'properties'
export type Dialog='presets'|'library'|'export'|'settings'|'keys'|'project'|'duplicate'|'generate'|'cameras'|'stats'|'shot'|'confirm'|'search'|'art'|'map'|'help'
export type EditorMode='desktop'|'tablet'|'phone'
export type Pick={target:Target;seat?:SeatAddress;section?:number}
/** `take` counts camera cuts. A joined take carries on from where the last stop ended. */
export type Tour={stop:StopId;phase:'playing'|'paused'|'looking'|'done';take:number;joined:boolean}
export type Command={type:'fit'|'focus'|'camera'|'restore'|'zoom'|'rotate'|'pan'|'move'|'ride'|'projection'|'site'|'aim'|'look'|'fov';name?:CameraName;camera?:SavedCamera;x?:number;y?:number;z?:number}
export type CamState={fov:number;generation:number;calls:number;triangles:number;fps:number;renders:number;scale:number;north:number;known?:CameraName;projection:boolean}
export type Metrics={stats:CamState;webgl:'checking'|'available'|'fallback'|'lost';cityStats?:SiteStats;cityLoading:boolean;cityError:string;mapCenter:string;siteId:string}
export const metricsStore=store<'Metrics',Metrics>('Metrics',{stats:{fov:27,generation:0,calls:0,triangles:0,fps:0,renders:0,scale:1,north:0,known:'Aerial',projection:false},webgl:'checking',cityLoading:false,mapCenter:'',siteId:'',cityError:''})

/** What a visitor on foot is standing at. It changes as they walk and not with the design, so it lives outside the editor state. */
export const walkStore=store<'Walk',{lift?:{stop:number;stops:number}}>('Walk',{})

type Snapshot={project:Project;selected:Target[];label:string}
type Status='Local'|'Modified'|'Saving'|'Saved'|'Unavailable'
type Confirmation={title:string;detail:string;action:string;run:()=>void;danger?:boolean}
export type ArtworkScope='All seats'|'Stand'|'Tier'|'Section'
export type Editor={
 project:Project;layout:Layout;undo:Snapshot[];redo:Snapshot[];selected:Target[];isolate:Target[]
 section:number;seat?:SeatAddress;scope:ArtworkScope;editTab:'Geometry'|'Seating'|'Finish'
 workspace:Workspace;view:ViewName;tool:Tool;visual:VisualMode;filter:Filter
 panels:Record<Panel,boolean>;mode:EditorMode;compactPanel?:Panel;full:boolean;selecting:boolean
 site:SiteConfig;fadeCity:boolean;exploded:boolean;explodeBy:number;assembly:'Model table'|'All parts';labels:boolean;cut:Cut
 speed:number;eye:number;projection:boolean;command?:Command
 notice?:{id:number;message:string;error?:boolean};dialog?:Dialog;confirmation?:Confirmation
 context?:{x:number;y:number};status:Status;dirty:boolean;revision:number
 /** What the Shape view is editing. `inside` takes the roof off the model there. */
 shape:{layer:ShapeLayer;point:number;inside:boolean}
 tour?:Tour
 visit?:Visit
 /** Which of the tours is chosen, playing or not. */
 route:TourId
 exportSelection?:boolean;busy:string;seatHeight:number;siteMood:Project['lighting']['preset']
}
const initial=makePreset()
const chooseStart=(p:Project):Target=>{
 const side=sides.find(s=>p.stands[s].enabled)!
 return tierKey(side,p.stands[side].tiers.length-1)
}
function previewFor(p:Project){
 return p.site.kind==='Studio'?siteWith('Seattle',p.site):{...p.site}
}
let planned:{project:Project;layout:Layout;tours:TourPlan[]}|undefined
export function toursFor({project,layout}:{project:Project;layout:Layout}):TourPlan[]{
 if(!planned||planned.project!==project||planned.layout!==layout)planned={project,layout,tours:planTours(project,layout)}
 return planned.tours
}
/** The chosen tour, or the visit where a changed design no longer offers it. */
export const tourPlan=(e:{project:Project;layout:Layout;route?:TourId}):TourPlan=>{const tours=toursFor(e);return tours.find(t=>t.id===e.route)??tours[0]}
export const tourStops=(e:{project:Project;layout:Layout;route?:TourId}):Stop[]=>tourPlan(e).stops
/** A tour runs only over the visible model, in Explore, at a stop the design still has. */
const canTour=(e:Editor)=>!e.full&&e.workspace==='Explore'&&e.tool==='Tour'&&e.view==='Model'&&tourStops(e).some(s=>s.id===e.tour?.stop)
export const editorStore=store<'Editor',Editor>('Editor',{
 project:initial,layout:solve(initial),selected:[chooseStart(initial)],undo:[],redo:[],isolate:[],
 section:0,scope:'Tier',editTab:'Geometry',
 workspace:'Design',view:'Model',tool:'Orbit',visual:'Realistic',filter:'Component',
 panels:{project:true,properties:true},mode:'desktop',full:false,selecting:false,
 site:previewFor(initial),fadeCity:false,exploded:false,explodeBy:50,assembly:'Model table',labels:true,cut:{type:'Vertical',angle:0,offset:0,invert:false},
 shape:{layer:'edge',point:0,inside:false},route:'visit',speed:8,eye:1.68,projection:false,status:'Local',dirty:false,revision:0,busy:'',seatHeight:1.15,siteMood:'Daylight'
},next=>{
 byIdentity(next.project);byIdentity(next.layout)
 // Neither player can outlive its workspace or hold addresses from a previous edit.
 if(next.tour&&!canTour(next))next={...next,tour:undefined}
 if(next.visit&&(next.workspace!=='Explore'||next.view!=='Model'||next.tour||next.full||next.visit.revision!==next.revision||next.visit.plan.layout!==next.layout))next={...next,visit:undefined}
 return next
})
export const current=editorStore.getState
export const set=editorStore.setState
/** The camera stands inside the stadium instead of orbiting it. */
export const roaming=(e:Editor)=>e.workspace==='Explore'&&(e.visit?e.visit.place!=='overview'&&!cutOpen(e.visit):e.tool==='Tour'?!!e.tour:e.tool!=='Orbit')
export const active=(e:Editor)=>e.selected.at(-1)??'root'
export const currentDeck=(e:Editor):Deck|undefined=>{
 const target=active(e),info=targetInfo(target)
 return findDeck(e.layout,target)||e.layout.decks.find(d=>d.part===info.part)||e.layout.decks.find(d=>d.part===info.side)||e.layout.decks.find(d=>d.count>0)
}
export const fmt=(n:number)=>n.toLocaleString('en-US')
let noticeId=0
export function notify(message:string,error=false){set({notice:{id:++noticeId,message,error}})}
export function problem(e:unknown){notify(e instanceof Error?e.message:'Unable to complete that operation.',true)}
export function dialog(which?:Dialog){set({dialog:which,context:undefined})}
export const closeDialog=()=>set({dialog:undefined,exportSelection:false})
export function confirmAction(confirmation:Confirmation){set({confirmation,dialog:'confirm',context:undefined})}
export function command(type:Command['type'],data:Omit<Command,'type'>={}){set({command:{type,...data}})}
export const camera=(name:CameraName)=>{
 const e=current()
 if(name==='Section')set({visual:'Cutaway',cut:{type:'Vertical',angle:90,offset:0,invert:false}})
 else if(e.visual==='Cutaway')set({visual:'Realistic'})
 set({tool:'Orbit',view:'Model',projection:['Top','Elevation','Section'].includes(name),command:{type:'camera',name}})
}
export function openPanel(name:Panel,show?:boolean){
 const e=current()
 if(e.mode==='desktop')set({panels:{...e.panels,[name]:show??!e.panels[name]},full:false})
 else set({compactPanel:(show??(e.compactPanel!==name))?name:undefined,full:false})
}
export function contextMenu(x:number,y:number){set({context:{x,y}})}
export function select(target:Target,multiple=false,show=false,hit?:Pick){
 const e=current()
 const selected=!multiple?[target]:e.selected.includes(target)&&e.selected.length>1?e.selected.filter(t=>t!==target):[...e.selected.filter(t=>t!==target),target]
 const section=hit?.section??(active(e)===target?e.section:0)
 set({selected,section,context:undefined,seat:hit?.seat,editTab:active(e)===target?e.editTab:'Geometry'})
 if(show)openPanel('properties',true)
}
export function selectPick(hit:Pick,multiple=false){
 const e=current()
 select(hit.target,multiple,false,hit)
 if(hit.seat&&e.tool==='Seat')set({command:{type:'aim'}})
 if(e.mode!=='desktop'&&e.workspace==='Design'&&e.compactPanel==='project')openPanel('properties',true)
}
export function isolateTargets(targets=current().selected){
 const e=current()
 const toggling=e.isolate.length===targets.length&&e.isolate.every(t=>targets.includes(t))
 set({isolate:toggling?[]:targets,context:undefined})
 if(!toggling)command('focus')
 else command('fit')
}
export function validSelection(p:Project,selection:Target[]){
 const valid=selection.filter(t=>{
 const {part,side,tier}=targetInfo(t)
 return !(part&&tier!==null&&isSide(part)&&!p.stands[side].tiers[tier])
 })
 return valid.length?valid:[chooseStart(p)]
}
let lastEdit={key:'',at:0}
export function replace(project:Project,{initial=false,saved=false}:{initial?:boolean;saved?:boolean}={}){
 held=undefined
 const p=readProject(project)
 const l=solve(p)
 lastEdit={key:'',at:0}
 set(e=>({
 project:p,layout:l,selected:[chooseStart(p)],section:0,seat:undefined,isolate:[],undo:[],redo:[],dirty:!saved&&!initial,status:saved?'Saved':initial?'Local':'Modified',revision:e.revision+1,
 context:undefined,workspace:'Design',tool:'Orbit',view:['lost','fallback'].includes(metricsStore.getState().webgl)?'Plan':'Model',exportSelection:false,selecting:false,visual:'Realistic',filter:'Component',full:false,
 exploded:false,assembly:l.tiers===1&&p.roof.kind==='None'?'All parts':'Model table',projection:false,site:previewFor(p),siteMood:'Daylight',fadeCity:false,compactPanel:undefined,editTab:'Geometry',
 dialog:undefined,command:{type:'fit'},scope:'Tier',notice:undefined,shape:{layer:'edge',point:0,inside:false},
 }))
}
function install(e:Editor,p:Project,selected:Target[]){
 const layout=boundsKey(e.project)===boundsKey(p)?e.layout:solve(p)
 const valid=validSelection(p,selected)
 const seat=e.seat&&getSeat(p,layout,e.seat)?e.seat:undefined
 const deck=findDeck(layout,valid.at(-1)!)
 return{project:p,layout,seat,selected:valid,section:clamp(e.section,0,(deck?.bySection.length??1)-1),status:'Modified' as const,dirty:true,revision:e.revision+1}
}
/** The design as it was before a drag began. The drag shows on the model, but only its end result is an edit. */
type Held={project:Project;layout:Layout;selected:Target[];seat?:SeatAddress;section:number}
let held:Held|undefined
export function preview(change:(p:Project)=>void){
 const {project,layout,selected,seat,section}=current()
 held??={project,layout,selected,seat,section}
 const draft=structuredClone(held.project)
 try{
 change(draft)
 const p=readProject(draft)
 set({project:p,layout:solve(p),selected:validSelection(p,selected)})
 }catch{/* Keep the last design that worked. */}
}
export function endPreview(){
 if(!held)return
 const before=held
 held=undefined;set(before)
}
/** The design as edits have made it. This is what gets stored, not what a drag shows. */
export const settled=():{project:Project;layout:Layout}=>held??current()
export function edit(label:string,change:(p:Project)=>void,group=true){
 endPreview()
 const e=current()
 try{
 const draft=structuredClone(e.project)
 change(draft)
 if(JSON.stringify(draft.layout.form)===JSON.stringify(e.project.layout.form)){
 const form=followRows(draft,e.project,e.layout.plan.venue)
 if(form)draft.layout.form=form
 }
 // After removing levels, inactive masks or artwork must not leak into later tiers.
 for(const side of sides){
 const count=draft.stands[side].tiers.length
 if(count>=e.project.stands[side].tiers.length)continue
 const stale=(key:string)=>key.startsWith(side+':')&&Number(key.split(':')[1])>=count
 draft.hidden=draft.hidden.filter(k=>!stale(k))
 for(const key of Object.keys(draft.seating.overrides))if(stale(key))delete draft.seating.overrides[key]
 }
 const p=readProject(draft)
 if(JSON.stringify(p)===JSON.stringify(e.project))return false
 const now=performance.now(),key=[label,...e.selected].join('|')
 const merge=group&&lastEdit.key===key&&now-lastEdit.at<610
 const undo=merge?e.undo:[...e.undo.slice(-71),{project:e.project,selected:e.selected,label}]
 lastEdit={key:group?key:'',at:now}
 set({...install(e,p,e.selected),undo,redo:[]})
 return true
 }catch(err){problem(err);return false}
}
export function history(redo=false){
 endPreview()
 const e=current(),from=redo?'redo':'undo',to=redo?'undo':'redo'
 const prev=e[from].at(-1)
 if(!prev)return
 lastEdit={key:'',at:0}
 set({...install(e,prev.project,prev.selected),[from]:e[from].slice(0,-1),[to]:[...e[to],{project:e.project,selected:e.selected,label:prev.label}],isolate:[]})
 notify((redo?'Redid ':'Undid ')+prev.label.toLowerCase())
}
export function toggleHidden(targets=current().selected){
 edit('Change visibility',p=>{
 const show=targets.every(t=>p.hidden.includes(t))
 p.hidden=show?p.hidden.filter(t=>!targets.includes(t as Target)):[...new Set([...p.hidden,...targets])]
 },false)
 set({context:undefined})
}
export function reveal(){edit('Show all parts',p=>p.hidden=[],false);set({isolate:[],context:undefined})}
export function editStand(label:string,side:Side,change:(s:Stand,p:Project,k:Side)=>void,linked=true){
 edit(label,p=>{
 const selected=current().selected.filter(isSide)
 const list=new Set((selected.includes(side)&&linked?selected:[side]).flatMap(k=>linked?relatedSides(p,k):[k]))
 for(const k of list)if(!p.stands[k].locked)change(p.stands[k],p,k)
 })
}
export function editTier(label:string,side:Side,index:number,change:(t:Tier,p:Project,k:Side,i:number)=>void){
 edit(label,p=>{
 const e=current(),targets=e.selected.includes(tierKey(side,index))?e.selected:[tierKey(side,index)]
 const done=new Set<Target>()
 for(const target of targets){
 const info=targetInfo(target),i=info.tier
 if(i===null||info.corner)continue
 for(const key of relatedSides(p,info.side)){
 const k=tierKey(key,i),t=p.stands[key].tiers[i]
 if(!t||t.locked||p.stands[key].locked||done.has(k))continue
 done.add(k);change(t,p,key,i)
 }
 }
 })
}
/** Linked tiers all follow the tier being edited, even if their closed sections differed before. */
export function toggleSection(side:Side,index:number,section:number){
 const close=!current().project.stands[side].tiers[index]?.disabledSections.includes(section)
 editTier('Toggle section',side,index,t=>{
 const others=t.disabledSections.filter(k=>k!==section)
 t.disabledSections=close?[...others,section].sort((a,b)=>a-b):others
 })
}
/** Removes or duplicates a tier, and moves the colours and hidden parts of the tiers above it. Refused while the stand, this tier
 * or any tier above it is locked, since each tier above moves a level. */
export function reorderTier(target:Target,action:'duplicate'|'delete'){
 const {side,tier}=targetInfo(target)
 if(tier===null)return
 const ok=edit(action==='duplicate'?'Duplicate tier':'Remove tier',p=>{
 const stand=p.stands[side],list=stand.tiers
 if(stand.locked||list.slice(tier).some(t=>t.locked))return
 if(action==='delete'&&list.length>1)list.splice(tier,1)
 if(action==='duplicate'&&list.length<4){
 const next=structuredClone(list[tier])
 next.name=undefined;list.splice(tier+1,0,next)
 }
 const remap=(k:string)=>{
 const [a,b,c]=k.split(':')
 if(a!==side||!b)return k
 const i=Number(b)
 if(action==='delete'&&i===tier)return null
 if(i<=tier)return k
 return [a,i+(action==='delete'?-1:1),c].filter(v=>v!==undefined).join(':')
 }
 p.seating.overrides=Object.fromEntries(Object.entries(p.seating.overrides).flatMap(([k,v])=>{
 const key=remap(k)
 if(key===null)return []
 return action==='duplicate'&&k.startsWith(side+':'+tier)&&k.split(':')[1]===String(tier)?[[key,v],[key.replace(side+':'+tier,side+':'+(tier+1)),structuredClone(v)]]:[[key,v]]
 }))
 p.hidden=p.hidden.map(remap).filter((v):v is string=>!!v)
 },false)
 if(ok)select(action==='delete'?side:tierKey(side,tier+1))
}
/** Removes or restores a stand, unless it is locked. */
export function toggleStand(side:Side){
 edit('Toggle stand',p=>{const s=p.stands[side];if(!s.locked)s.enabled=!s.enabled},false)
}
/** Gives one stand the layout of another. It keeps its own name and link. Refused while that stand or any of its tiers is locked. */
export function copyStandLayout(from:Side,to:Side){
 edit('Copy stand layout',p=>{
 const dest=p.stands[to]
 if(dest.locked)throw new Error('Unlock the destination stand first.')
 if(dest.tiers.some(t=>t.locked))throw new Error('Unlock the destination tiers first.')
 Object.assign(dest,structuredClone(p.stands[from]),{name:dest.name,link:dest.link})
 },false)
}
function resetStand(s:Stand,initial:Stand){
 if(s.locked)return s
 const lastLocked=s.tiers.findLastIndex(t=>t.locked)
 for(let i=0;i<=lastLocked;i++)if(s.tiers[i].locked||!initial.tiers[i])initial.tiers[i]=s.tiers[i]
 return initial
}
export function resetSelection(){
 const e=current(),target=active(e),{part,tier,side}=targetInfo(target)
 const defaults=makePreset()
 edit('Reset '+scopedName(e.project,target),p=>{
 if(tier!==null&&!isCorner(part||'')&&!p.stands[side].locked&&!p.stands[side].tiers[tier]?.locked)p.stands[side].tiers[tier]=defaults.stands[side].tiers[tier]||makeTier(23,tier)
 else if(part&&isSide(part)&&tier===null&&!p.stands[part].locked)p.stands[part]=resetStand(p.stands[part],defaults.stands[part])
 else if(part&&isCorner(part))p.corners[part]=defaults.corners[part]
 else if(target==='pitch'){const floor=p.layout.floor;p.sport={...defaults.sport,event:defaultEventConfig(defaults.sport.kind,floor??bowlFloor(p))}}
 else if(target==='seats')p.seating=defaults.seating
 else if(target==='stands')for(const k of sides){p.stands[k]=resetStand(p.stands[k],defaults.stands[k])}
 else if(target==='corners')for(const k of corners)p.corners[k]=defaults.corners[k]
 else if(target==='root'){
 for(const k of sides)defaults.stands[k]=resetStand(p.stands[k],defaults.stands[k])
 Object.assign(p,defaults,{name:p.name,id:p.id,cameras:p.cameras})
 }
 else if(!isSegment(target)&&Object.hasOwn(defaults,target))Object.assign(p,{[target]:defaults[target as keyof Project]})
 },false)
 set({context:undefined})
}
export function goView(view:ViewName){
 const e=current(),deck=currentDeck(e)
 const enabled=metricsStore.getState().webgl==='available'
 if(view==='Model'&&!enabled){notify('WebGL 2 is unavailable. Plan, section and mosaic editing still work.');return}
 if(view==='Mosaic'||view==='Section'){
 if(view==='Section'&&deck&&isCorner(deck.part))select(tierKey(deck.side,Math.min(deck.level,e.project.stands[deck.side].tiers.length-1)))
 else if(deck&&!findDeck(e.layout,active(e)))select(deck.key)
 }
 if(view==='Plan'&&e.view!=='Plan')select('stands')
 set({view,...(view==='Shape'&&e.view!=='Shape'?{command:{type:'fit'} as const}:{}),tool:'Orbit',workspace:'Design',context:undefined,compactPanel:undefined})
}
export function workspace(workspace:Workspace){
 const e=current()
 if(e.workspace===workspace)return
 if(metricsStore.getState().webgl!=='available'&&workspace!=='Design'){notify('This view needs WebGL 2.');return}
 set({workspace,tool:'Orbit',view:'Model',full:false,compactPanel:undefined,context:undefined,projection:false,command:{type:'fit'},filter:'Component',selecting:false})
}
export function setSeat(key:SeatAddress){
 if(metricsStore.getState().webgl!=='available'){notify('Seat views need WebGL 2.');return}
 const e=current(),seat=getSeat(e.project,e.layout,key)
 if(!seat)return
 set({workspace:'Explore',view:'Model',tool:'Seat',seat:key,section:seat.section,selected:[tierKey(key.part,key.level)],selecting:false,projection:false,command:{type:'aim'}})
}
export function changeTool(tool:Tool){
 const e=current()
 if(tool==='Seat'){
 const d=currentDeck(e)
 const a=e.seat||(d&&middleSeat(d))
 if(!a){notify('Choose a tier that contains seats.');return}
 setSeat(a);return
 }
 set({tool,selecting:false,projection:false,tour:undefined,command:tool==='Orbit'||tool==='Tour'?{type:'fit'}:{type:'camera',name:tool==='Walk'?'Field':'Aerial'}})
}
export function stepSeat(axis:'section'|'row'|'index',delta:number){
 const {project,layout,seat}=current()
 if(seat)setSeat(navigateSeat(project,layout,seat,axis,delta))
}
export function copyProject(p:Project,name?:string):Project{return{...p,id:newId(),name:(name?.trim()||p.name+' copy').slice(0,70)}}
export function adjustSite(update:Partial<SiteConfig>){set(e=>({site:{...e.site,...update}}))}
export const isTable=(e:Editor)=>e.workspace==='Design'&&e.view==='Model'&&e.exploded&&e.assembly==='Model table'
export function setExplosion(exploded:boolean){
 const e=current()
 if(e.workspace!=='Design'||metricsStore.getState().webgl!=='available')return
 if(e.exploded===exploded&&e.view==='Model')return
 set({exploded,view:'Model',command:{type:'fit'}})
}

