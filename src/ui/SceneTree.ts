import {Schema} from 'effect'
import {UiSchema} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {Armchair,ArrowUpRight,Blocks,Box,BringToFront,ChevronDown,ChevronRight,Component,Copy,Ellipsis,Eye,EyeOff,Focus,Footprints,Frame,Goal,Grid2x2,HardHat,Landmark,Layers,LockKeyhole,LockKeyholeOpen,PanelLeftClose,Plus,RotateCcw,Search,Settings2,SquareDashed,Sun,Ticket,Trash2,Trees,UsersRound,Warehouse,X,type IconNode} from 'lucide'
import {scopedName,targetInfo,tierKey,isSide,isCorner,sides,corners,type Side,type Target,type Project} from '../model/project'
import {setTierCount} from '../model/presets'
import {act,acting,Acting,actions,type Action} from '../app/actions'
import type {MenuItem} from '../app/menus'
import {active,changeTool,command,confirmAction,contextMenu,current,dialog,edit,editorStore,goView,isolateTargets,openPanel,reorderTier,resetSelection,select,set,toggleHidden,toggleStand,type Editor} from '../app/store'
import {IconButton} from './controls'
import {Icon} from './icons'
import {MenuButton} from './menu'

const partIcons:Record<string,IconNode>={
 pitch:Goal,stands:Blocks,corners:Component,seats:Armchair,suites:Landmark,concourse:Footprints,structure:HardHat,roof:Warehouse,facade:Grid2x2,equipment:Ticket,crowd:UsersRound,lighting:Sun,site:Trees,
}
const partIcon=(k:Target)=>targetInfo(k).tier!==null?Layers:isSide(k)?Warehouse:isCorner(k)?Component:partIcons[k]??Box

/** A menu on one part of a group acts on the whole group. */
const activate=(group:Target[],target:Target)=>{if(!group.includes(active(current())))select(target)}
const parts=actions('parts',{
 toggleHidden,isolateTargets,reorderTier,toggleStand,
 edit(target:Target){select(target);openPanel('properties',true)},
 frame(group:Target[],target:Target){activate(group,target);goView('Model');command('focus')},
 lock:(side:Side,tier:number|null)=>edit('Lock component',p=>{
 const stand=p.stands[side],v=tier===null?stand:stand.tiers[tier];v.locked=!v.locked
 },false),
 sit(target:Target){select(target);changeTool('Seat')},
 addTier(side:Side,count:number){edit('Add tier',p=>setTierCount(p.stands[side],count+1),false);select(tierKey(side,count))},
 askReset(group:Target[],target:Target,label:string){
 activate(group,target)
 confirmAction({title:'Reset '+label+'?',detail:'Default settings will replace the current values. You can undo this change.',action:'Reset',run:resetSelection})
 },
 exportOnly(group:Target[],target:Target){activate(group,target);set({exportSelection:true});dialog('export')},
 choose(target:Target,multiple:boolean,show:boolean){select(target,multiple);if(show)openPanel('properties',true)},
 menu(target:Target,x:number,y:number){if(!current().selected.includes(target))select(target);contextMenu(x,y)},
})
export function actionsFor(e:Editor,target:Target):MenuItem[]{
 const p=e.project,info=targetInfo(target),label=scopedName(p,target)
 const items:MenuItem[]=[]
 const group=e.selected.includes(target)?e.selected:[target]
 const single=group.length===1
 items.push({label:'Edit properties',icon:Settings2,action:parts.edit(target)})
 items.push({label:'Frame selection',icon:Frame,shortcut:'F',action:parts.frame(group,target)})
 if(target!=='root'){
 items.push({label:p.hidden.includes(target)?'Show':'Hide',icon:p.hidden.includes(target)?Eye:EyeOff,shortcut:'H',action:parts.toggleHidden(group)})
 items.push({label:e.isolate.includes(target)?'End isolation':'Isolate',icon:Focus,shortcut:'I',action:parts.isolateTargets(group)})
 }
 if(info.part&&isSide(info.part)&&single){
 const {side,tier}=info,s=p.stands[side],t=tier!==null?s.tiers[tier]:s
 if(t)items.push({label:t.locked?'Unlock':'Lock',icon:t.locked?LockKeyholeOpen:LockKeyhole,separator:true,disabled:tier!==null&&s.locked,action:parts.lock(side,tier)})
 if(tier!==null){
 const held=s.locked||s.tiers.slice(tier).some(v=>v.locked)
 items.push({label:'View from a seat',icon:Armchair,disabled:!s.enabled,action:parts.sit(target)})
 items.push({label:'Duplicate tier',icon:Copy,disabled:s.tiers.length>=4||held,action:parts.reorderTier(target,'duplicate')})
 items.push({label:'Remove tier',icon:Trash2,danger:true,disabled:s.tiers.length<=1||held,action:parts.reorderTier(target,'delete')})
 }else{
 items.push({label:'Add tier',icon:Plus,disabled:s.locked||s.tiers.length>=4,action:parts.addTier(side,s.tiers.length)})
 items.push({label:s.enabled?'Remove stand':'Restore stand',icon:s.enabled?Trash2:Plus,disabled:s.locked,action:parts.toggleStand(side)})
 }
 }
 if(single)items.push({label:'Reset to defaults',icon:RotateCcw,separator:true,action:parts.askReset(group,target,label)})
 items.push({label:'Export selection',icon:ArrowUpRight,action:parts.exportOnly(group,target)})
 return items
}
type Node={id:Target;title:string;hidden?:boolean;kids?:Node[];locked?:boolean}
function hierarchy(p:Project):Node{
 const one=(id:Target,kids?:Node[]):Node=>({id,title:scopedName(p,id),kids})
 const stands=sides.map(side=>{
 const st=p.stands[side]
 const tiers=st.tiers.map((t,i)=>({...one(tierKey(side,i)),locked:t.locked})).reverse()
 return{...one(side,tiers),locked:st.locked,hidden:!st.enabled}
 })
 return one('root',[one('pitch'),one('stands',stands),one('corners',corners.map(k=>({...one(k),hidden:!p.corners[k].enabled||p.corners[k].type==='Open'}))),...(['seats','suites','concourse','structure','roof','facade','equipment','crowd','lighting','site'] as const).map(k=>one(k))])
}
/** The branches that have to be open for a part to show in the tree. */
function above(target:Target):Target[]{
 const {part,tier}=targetInfo(target)
 return['root',...part?[isCorner(part)?'corners' as const:'stands' as const,...tier!==null?[part]:[]]:[]]
}
const TreeMessage=UiSchema.TaggedEnum({...Acting,Revealed:{},Folded:{id:Schema.String,open:Schema.Boolean},Searched:{value:Schema.String}})
export const SceneTree=Html.component({
 name:'SceneTree',
 /** The part being edited. The tree opens down to it. */
 props:Schema.Struct({target:Schema.String}),
 model:Schema.Struct({expanded:Schema.Array(Schema.String),search:Schema.String}),
 message:TreeMessage,reads:{editor:editorStore.shared},
}).make({
 init:({props})=>({expanded:['stands',targetInfo(props.target as Target).side,...above(props.target as Target)],search:''}),
 onPropsChange:(props,before)=>props.target===before.target?undefined:TreeMessage.Revealed(),
 update:{
 Act:acting,
 Revealed:$=>$.evolve({expanded:list=>[...list,...above($.props.target as Target)]}),
 Folded:($,{id,open})=>$.evolve({expanded:list=>open?[...list,id]:list.filter(k=>k!==id)}),
 Searched:($,{value})=>$.evolve({search:value}),
 },
 view:(h,{expanded,search})=>{
 const e=h.reads.editor,p=e.project,find=search.trim().toLowerCase()
 const branch=(node:Node,depth=0,disabled=false):ReturnType<typeof h.li>|null=>{
 const key=node.id,open=expanded.includes(key)||!!find,hide=p.hidden.includes(key),can=!!node.kids?.length,root=key==='root'
 const children=node.kids?.map(k=>branch(k,depth+1,disabled||!!node.hidden||hide)).filter(k=>k!==null)
 if(find&&!children?.length&&!node.title.toLowerCase().includes(find))return null
 const isSelected=e.selected.includes(key)
 return h.li.key(key).attr('data-node',key).children(
 h.div.class('branch',isSelected&&'selected',(disabled||node.hidden||hide)&&'dim',root&&'tree-root').style({'--depth':`${depth}`}).on('contextmenu',({x,y})=>parts.menu(key,x,y),{preventDefault:true}).children(
 can?h.button.class('fold').attrs({type:'button','aria-expanded':`${open}`,'aria-label':(open?'Collapse ':'Expand ')+node.title}).on('click',TreeMessage.Folded({id:key,open:!open})).children(Icon(h,open?ChevronDown:ChevronRight,14)):h.span.class('fold'),
 h.button.class('part').attrs({type:'button','aria-pressed':`${isSelected}`,title:node.title})
 .on('click',({meta,shift})=>parts.choose(key,meta||shift,e.mode!=='desktop'&&(!can||isSelected)))
 .on('dblclick',()=>e.view==='Model'?act.command('focus'):undefined).children(
 Icon(h,partIcon(key),16),h.span.class('truncate').children(node.title),
 node.locked&&Icon(h,LockKeyhole,12).attrs({'aria-hidden':undefined,'aria-label':'Locked'})),
 root?MenuButton(h,{label:'Project actions',items:[{label:'Rename project',icon:Settings2,action:act.dialog('project')},{label:'Save a copy',icon:Copy,action:act.dialog('duplicate')},{label:'Show all parts',icon:BringToFront,action:act.reveal()}]},[Icon(h,Ellipsis,15)])
 :IconButton(h,(hide?'Show ':'Hide ')+node.title,Icon(h,hide?EyeOff:Eye,14),'visibility').attr('aria-pressed',`${hide}`).on('click',parts.toggleHidden([key]))),
 open&&!!children?.length&&h.ul(children))
 }
 return h.aside.class('panel project').attr('aria-label','Project').children(
 h.div.class('panel-top').children(h.h2('Project'),h.span.class('grow'),
 IconButton(h,'New project',Icon(h,Plus,17)).on('click',act.dialog('presets')),
 IconButton(h,'Close project tree',e.mode==='desktop'?Icon(h,PanelLeftClose,16):Icon(h,X,19)).on('click',act.openPanel('project',false))),
 h.div.class('project-filter').children(
 h.label.class('tree-search').children(Icon(h,Search,15),
 h.input.id('scene-filter').attrs({type:'search','aria-label':'Find in project',placeholder:'Find in project'}).value(search)
 .on('input',({value})=>TreeMessage.Searched({value})).on('keydown',({key})=>key==='Escape'&&search?TreeMessage.Searched({value:''}):undefined),
 !search&&h.kbd('/'))),
 h.nav.class('tree').attr('aria-label','Project components').children(h.ul(branch(hierarchy(p))??h.li.class('empty').children('No matching parts.'))),
 (e.isolate.length>0||p.hidden.length>0)&&h.button.key('reveal').class('reveal accent').attr('type','button').on('click',act.reveal()).children(Icon(h,Eye,16),'Show all parts'),
 h.button.key('library').class('library-link').attr('type','button').on('click',act.dialog('presets')).children(Icon(h,Blocks,17),'Preset library',h.span.class('grow'),Icon(h,ChevronRight,16)))
 },
})
export const SelectionMenu=(h:Html.H<Action>,e:Editor)=>MenuButton(h,{label:'Selection actions',align:'end',items:actionsFor(e,active(e))},[Icon(h,Ellipsis,18)])
export const TargetSummary=(h:Html.H<Action>,e:Editor)=>
 h.div.class('row notice-box').children(Icon(h,SquareDashed,17),h.span(`${e.selected.length} selected`),h.span.class('grow'),h.button.attr('type','button').on('click',act.select(active(e))).children('Clear group'))
