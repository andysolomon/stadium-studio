import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {Armchair,Blocks,Box,BringToFront,ChevronDown,ChevronRight,Component,Copy,Ellipsis,Eye,EyeOff,Focus,Footprints,Frame,Goal,Grid2x2,HardHat,Landmark,Layers,LockKeyhole,LockKeyholeOpen,PanelLeftClose,Plus,RotateCcw,Search,Settings2,SquareDashed,Sun,Ticket,Trash2,Trees,UsersRound,Warehouse,X,ArrowUpRight,Armchair as SeatIcon} from 'lucide-react'
import {scopedName,targetInfo,tierKey,isSide,isCorner,sides,corners,type Target,type Project} from '../model/project'
import {setTierCount} from '../model/presets'
import {active,command,contextMenu,dialog,edit,set,openPanel,select,useEditor,toggleHidden,isolateTargets,current,resetSelection,reveal,confirmAction,goView,changeTool} from '../app/store'
import {IconButton} from './controls'
import {Menu,Popover,type Action} from './menu'

export function partIcon(k:Target,size=16){
 const {tier}=targetInfo(k)
 const Icon=tier!==null?Layers:isSide(k)?Warehouse:isCorner(k)?Component:({
 root:Box,pitch:Goal,stands:Blocks,corners:Component,seats:Armchair,suites:Landmark,concourse:Footprints,structure:HardHat,roof:Warehouse,facade:Grid2x2,equipment:Ticket,crowd:UsersRound,lighting:Sun,site:Trees,
 } as Record<string,typeof Box>)[k]??Box
 return <Icon size={size} aria-hidden/>
}
function updateTierOrder(target:Target,action:'duplicate'|'delete'){
 const {side,tier}=targetInfo(target)
 if(tier===null)return
 const ok=edit(action==='duplicate'?'Duplicate tier':'Remove tier',p=>{
 const stand=p.stands[side],list=stand.tiers
 if(list[tier].locked||stand.locked)return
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
export function actionsFor(target:Target):Action[]{
 const e=current(),p=e.project,info=targetInfo(target),label=scopedName(p,target)
 const items:Action[]=[]
 const group=e.selected.includes(target)?e.selected:[target]
 const single=group.length===1
 const activate=()=>{if(!group.includes(active(current())))select(target)}
 items.push({label:'Edit properties',icon:<Settings2/>,run:()=>{select(target);openPanel('properties',true)}})
 items.push({label:'Frame selection',icon:<Frame/>,shortcut:'F',run:()=>{activate();goView('Model');command('focus')}})
 if(target!=='root'){
 items.push({label:p.hidden.includes(target)?'Show':'Hide',icon:p.hidden.includes(target)?<Eye/>:<EyeOff/>,shortcut:'H',run:()=>toggleHidden(group)})
 items.push({label:e.isolate.includes(target)?'End isolation':'Isolate',icon:<Focus/>,shortcut:'I',run:()=>isolateTargets(group)})
 }
 if(info.part&&isSide(info.part)&&single){
 const {side,tier}=info,s=p.stands[side],t=tier!==null?s.tiers[tier]:s
 if(t)items.push({label:t.locked?'Unlock':'Lock',icon:t.locked?<LockKeyholeOpen/>:<LockKeyhole/>,separator:true,disabled:tier!==null&&s.locked,run:()=>edit('Lock component',p=>{
 const stand=p.stands[side],v=tier===null?stand:stand.tiers[tier];v.locked=!v.locked
 },false)})
 if(tier!==null){
 items.push({label:'View from a seat',icon:<SeatIcon/>,disabled:!s.enabled,run:()=>{select(target);changeTool('Seat')}})
 items.push({label:'Duplicate tier',icon:<Copy/>,disabled:s.tiers.length>=4||s.locked||s.tiers.slice(tier).some(v=>v.locked),run:()=>updateTierOrder(target,'duplicate')})
 items.push({label:'Remove tier',icon:<Trash2/>,danger:true,disabled:s.tiers.length<=1||s.locked||s.tiers.slice(tier).some(v=>v.locked),run:()=>updateTierOrder(target,'delete')})
 }else{
 items.push({label:'Add tier',icon:<Plus/>,disabled:s.locked||s.tiers.length>=4,run:()=>{edit('Add tier',p=>setTierCount(p.stands[side],s.tiers.length+1),false);select(tierKey(side,s.tiers.length))}})
 items.push({label:s.enabled?'Remove stand':'Restore stand',icon:s.enabled?<Trash2/>:<Plus/>,disabled:s.locked,run:()=>edit('Toggle stand',p=>p.stands[side].enabled=!s.enabled,false)})
 }
 }
 if(single)items.push({label:'Reset to defaults',icon:<RotateCcw/>,separator:true,run:()=>{activate();confirmAction({title:'Reset '+label+'?',detail:'Default settings will replace the current values. You can undo this change.',action:'Reset',run:resetSelection})}})
 items.push({label:'Export selection',icon:<ArrowUpRight/>,run:()=>{activate();set({exportSelection:true});dialog('export')}})
 return items
}
export function ContextPopover(){
 const xy=useEditor(e=>e.context)
 const target=useEditor(active)
 const bounds=useMemo(()=>xy?{left:xy.x,right:xy.x,bottom:xy.y,top:xy.y}:undefined,[xy])
 if(!bounds)return null
 return <Popover label="Component options" anchor={bounds} items={actionsFor(target)} close={()=>set({context:undefined})}/>
}
type Node={id:Target;title:string;hidden?:boolean;kids?:Node[];locked?:boolean;icon?:ReactNode}
export function hierarchy(p:Project):Node{
 const one=(id:Target,kids?:Node[]):Node=>({id,title:scopedName(p,id),kids})
 const stands=sides.map(side=>{
 const st=p.stands[side]
 const tiers=st.tiers.map((t,i)=>({...one(tierKey(side,i)),locked:t.locked})).reverse()
 return{...one(side,tiers),locked:st.locked,hidden:!st.enabled}
 })
 return one('root',[one('pitch'),one('stands',stands),one('corners',corners.map(k=>({...one(k),hidden:!p.corners[k].enabled||p.corners[k].type==='Open'}))),...(['seats','suites','concourse','structure','roof','facade','equipment','crowd','lighting','site'] as const).map(k=>one(k))])
}
export function SceneTree(){
 const e=useEditor(),p=e.project,target=active(e)
 const selectedSide=targetInfo(target).side
 const [expanded,expand]=useState<Set<Target>>(()=>new Set(['root','stands',selectedSide]))
 const [search,query]=useState('')
 const input=useRef<HTMLInputElement>(null)
 useEffect(()=>{
 const {part,tier}=targetInfo(target)
 expand(prev=>{
 const next=new Set(prev)
 next.add('root')
 if(part){next.add(isCorner(part)?'corners':'stands');if(tier!==null)next.add(part)}
 return next
 })
 },[target])
 const root=hierarchy(p)
 function branch(node:Node,depth=0,disabled=false):ReactNode{
 const key=node.id,open=expanded.has(key)||!!search.trim(),children=node.kids?.map(k=>branch(k,depth+1,disabled||!!node.hidden||p.hidden.includes(key))).filter(Boolean)
 if(search.trim()&&!children?.length&&!node.title.toLowerCase().includes(search.trim().toLowerCase()))return null
 const hide=p.hidden.includes(key),can=!!node.kids?.length
 const isSelected=e.selected.includes(key)
 const root=key==='root'
 const toggle=()=>expand(prev=>{const next=new Set(prev);if(open)next.delete(key);else next.add(key);return next})
 return <li key={key} data-node={key}>
 <div className={'branch'+(isSelected?' selected':'')+(disabled||node.hidden||hide?' dim':'')+(root?' tree-root':'')} style={{'--depth':depth} as React.CSSProperties} onContextMenu={ev=>{ev.preventDefault();if(!isSelected)select(key);contextMenu(ev.clientX,ev.clientY)}}>
 {can?<button type="button" className="fold" aria-expanded={open} aria-label={(open?'Collapse ':'Expand ')+node.title} onClick={toggle}>{open?<ChevronDown size={14}/>:<ChevronRight size={14}/>}</button>:<span className="fold"/>}
 <button type="button" className="part" aria-pressed={isSelected} title={node.title} onClick={ev=>{
 select(key,ev.metaKey||ev.shiftKey)
 if(e.mode!=='desktop'&&(!can||isSelected))openPanel('properties',true)
 }} onDoubleClick={()=>{if(e.view==='Model')command('focus')}}>
 {node.icon||partIcon(key)}<span className="truncate">{node.title}</span>
 {node.locked&&<LockKeyhole size={12} aria-label="Locked"/>}
 </button>
 {root?<Menu label="Project actions" items={[{label:'Rename project',icon:<Settings2/>,run:()=>dialog('project')},{label:'Save a copy',icon:<Copy/>,run:()=>dialog('duplicate')},{label:'Show all parts',icon:<BringToFront/>,run:reveal}]}><Ellipsis size={15}/></Menu>:<IconButton className="visibility" label={(hide?'Show ':'Hide ')+node.title} aria-pressed={hide} onClick={()=>toggleHidden([key])}>{hide?<EyeOff size={14}/>:<Eye size={14}/>}</IconButton>}
 </div>
 {open&&children?.length?<ul>{children}</ul>:null}
 </li>
 }
 return <>
 <div className="panel-top"><h2>Project</h2><span className="grow"/>
 <IconButton label="New project" onClick={()=>dialog('presets')}><Plus size={17}/></IconButton>
 <IconButton label="Close project tree" onClick={()=>openPanel('project',false)}>{e.mode==='desktop'?<PanelLeftClose size={16}/>:<X size={19}/>}</IconButton>
 </div>
 <div className="project-filter">
 <label className="tree-search"><Search size={15}/><input id="scene-filter" type="search" ref={input} aria-label="Find in project" placeholder="Find in project" value={search} onChange={e=>query(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'&&search){e.stopPropagation();query('')}}}/>{!search&&<kbd>/</kbd>}</label>
 </div>
 <nav className="tree" aria-label="Project components"><ul>{branch(root)||<li className="empty">No matching parts.</li>}</ul></nav>
 {e.isolate.length>0||p.hidden.length>0?<button className="reveal accent" type="button" onClick={reveal}><Eye size={16}/>Show all parts</button>:null}
 <button type="button" className="library-link" onClick={()=>dialog('presets')}><Blocks size={17}/>Preset library<span className="grow"/><ChevronRight size={16}/></button>
 </>
}
export function SelectionMenu(){
 const target=useEditor(active)
 return <Menu label="Selection actions" align="end" items={actionsFor(target)}><Ellipsis size={18}/></Menu>
}
export function TargetSummary(){
 const e=useEditor()
 return <div className="row notice-box"><SquareDashed size={17}/><span>{e.selected.length} selected</span><span className="grow"/><button type="button" onClick={()=>select(active(e))}>Clear group</button></div>
}

