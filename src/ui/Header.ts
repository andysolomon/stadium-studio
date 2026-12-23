import type {Html} from 'effect/ui/html'
import {ArrowUpRight,Box,Camera,Check,ChevronDown,CircleHelp,Database,Download,FilePlus2,FolderOpen,Keyboard,LoaderCircle,Menu,Moon,PanelLeftOpen,Pencil,Plus,Redo2,Save,SaveAll,Settings2,Shuffle,Sun,Undo2,Upload,View} from 'lucide'
import {act,actions,type Action} from '../app/actions'
import type {MenuItem} from '../app/menus'
import {notify,workspaces,type Editor,type Metrics} from '../app/store'
import {IconButton,SegmentButtons} from './controls'
import {Icon} from './icons'
import {Dropdown,MenuButton} from './menu'
import {setPrefs} from './preferences'

const SymbolMark=<M>(h:Html.H<M>)=>
 h.svg.attrs({viewBox:'0 0 32 32',width:'28',height:'28',fill:'none',stroke:'currentColor','stroke-width':'2.2','stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'}).children(
 h.path.attr('d','M2 11Q2 8 7 6L14 3.7Q18 2.4 22 4.1L27 6.2Q33 9 27.5 12L19 15Q15 16.4 10 14.8L5.4 13.4Q2 12 2 11Z'),
 h.path.attr('d','m2.6 15.5 8.9 3.4q4.5 1.5 9-.3l8.9-3.4M3.8 20.3l8.3 3a12 12 0 0 0 8.1-.2l8-3M5.3 25l7.2 2.6q3.5 1.3 7.3-.1l6.8-2.6'))

const look=actions('look',{
 theme(theme:'Light'|'Dark'){setPrefs({theme});notify(theme+' appearance')},
})
export const Header=(h:Html.H<Action>,e:Editor,webgl:Metrics['webgl'],dark:boolean)=>{
 const phone=e.mode==='phone',desk=e.mode==='desktop',available=webgl==='available',saved=e.status==='Saved'
 const changeTheme=look.theme(dark?'Light':'Dark'),appearance=dark?Sun:Moon
 const undone=e.undo.at(-1),redone=e.redo.at(-1)
 const files:MenuItem[]=[
 {label:'New from preset',icon:FilePlus2,action:act.dialog('presets'),shortcut:'⇧ N'},
 {label:'Open project',icon:FolderOpen,action:act.dialog('library'),shortcut:'⌘ O'},
 {label:'Import project file',icon:Upload,action:act.openFile()},
 {label:'Save locally',icon:Save,action:act.saveNow(),shortcut:'⌘ S',separator:true},
 {label:'Save a copy',icon:SaveAll,action:act.dialog('duplicate')},
 {label:'Rename project',icon:Pencil,action:act.dialog('project')},
 {label:'Generate variation',icon:Shuffle,action:act.dialog('generate'),separator:true},
 {label:'Saved cameras',icon:Camera,action:act.dialog('cameras'),disabled:!available},
 {label:'Take a picture',icon:View,action:act.dialog('shot'),disabled:!available||e.view!=='Model'},
 {label:'Export',icon:Download,action:act.dialog('export'),shortcut:'⌘ E'},
 ]
 const main:MenuItem[]=[
 ...phone?files:files.slice(0,3),
 {label:'Project details',icon:Database,action:act.dialog('stats'),separator:true},
 {label:'Appearance & access',icon:Settings2,action:act.dialog('settings'),shortcut:','},
 {label:dark?'Use light mode':'Use dark mode',icon:appearance,action:changeTheme},
 {label:'Keyboard shortcuts',icon:Keyboard,action:act.dialog('keys'),shortcut:'?',separator:true},
 {label:'Studio guide',icon:CircleHelp,action:act.dialog('help')},
 ]
 return h.header.class('topbar').children(
 h.div.class('top-left').children(
 MenuButton(h,{label:'Stadium Studio menu',items:main,className:'brand',width:251},[SymbolMark(h),desk?h.span('Stadium Studio'):phone&&Icon(h,Menu,15,'mobile-menu')]),
 !phone&&[h.span.class('divider'),MenuButton(h,{key:'project',label:'Project menu · '+e.project.name,items:files,className:'project-select',width:237},[
 h.span.class('truncate').children(e.project.name),e.dirty&&h.span.class('unsaved-dot').attr('aria-label','Modified'),Icon(h,ChevronDown,14)])],
 phone&&h.button.class('mobile-name truncate').attrs({type:'button','aria-label':'Rename '+e.project.name}).on('click',act.dialog('project')).children(e.project.name)),
 phone?Dropdown(h,{label:'Workspace',items:workspaces.map(k=>({value:k,label:k==='Site preview'?'Site':k,disabled:k!=='Design'&&!available})),value:e.workspace,to:act.workspace,className:'current-mode',width:174},[h.span(e.workspace==='Site preview'?'Site':e.workspace),Icon(h,ChevronDown,14)])
 :SegmentButtons(h,{label:'Workspace',className:'workspace-select',value:e.workspace,items:workspaces.map(value=>({value,label:value,disabled:value!=='Design'&&!available})),to:act.workspace}),
 h.div.class('top-right').children(
 IconButton(h,'Undo',Icon(h,Undo2,17)).attr('title',undone?'Undo '+undone.label.toLowerCase():'Undo').disabled(!undone).on('click',act.history()),
 IconButton(h,'Redo',Icon(h,Redo2,17)).attr('title',redone?'Redo '+redone.label.toLowerCase():'Redo').disabled(!redone).on('click',act.history(true)),
 !phone&&[
 h.span.class('divider'),
 IconButton(h,dark?'Use light mode':'Use dark mode',Icon(h,appearance,17)).on('click',changeTheme),
 IconButton(h,'Take a picture',Icon(h,Camera,17),'shot-top').disabled(e.view!=='Model'||!available).on('click',act.dialog('shot')),
 h.button.class('save-top').attrs({type:'button',title:'Save locally (⌘ S)','aria-label':saved?'Saved locally':'Save locally'}).on('click',act.saveNow()).children(
 e.status==='Saving'?Icon(h,LoaderCircle,17,'spin'):Icon(h,saved?Check:Save,17),h.span(saved?'Saved':'Save')),
 ],
 h.button.class('export-top').attrs({type:'button','aria-label':'Export'}).on('click',act.dialog('export')).children(Icon(h,ArrowUpRight,17),!phone&&h.span('Export'))))
}
/** Opens the project tree from the workspace while the tree is closed. */
export const LeftTrigger=(h:Html.H<Action>,e:Editor)=>
 IconButton(h,'Open project tree',Icon(h,PanelLeftOpen,18)).attr('aria-expanded',`${e.mode==='desktop'?e.panels.project:e.compactPanel==='project'}`).on('click',act.openPanel('project',true))
export const MobileBar=(h:Html.H<Action>,e:Editor)=>{
 if(e.mode!=='phone'||e.full)return null
 const design=e.workspace==='Design'
 return h.nav.class('mobile-bar').attr('aria-label','Workspace panels').children(
 design&&h.button.attr('type','button').on('click',act.openPanel('project',true)).children(Icon(h,Box,17),'Project'),
 design&&h.button.attr('type','button').on('click',act.dialog('presets')).children(Icon(h,Plus,17),'Presets'),
 !design&&h.button.attr('type','button').on('click',act.set({full:true})).children(Icon(h,View,17),'Present'),
 h.button.class('accent').attr('type','button').on('click',act.openPanel('properties',true)).children(Icon(h,Settings2,17),design?'Properties':e.workspace==='Explore'?'Camera':'Location'))
}
