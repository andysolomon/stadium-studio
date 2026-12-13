import {useEffect} from 'react'
import {ArrowUpRight,Box,Camera,Check,ChevronDown,CircleHelp,Database,Download,FilePlus2,FolderOpen,Keyboard,LoaderCircle,Menu as MenuIcon,Moon,PanelLeftOpen,Pencil,Plus,Redo2,Save,SaveAll,Settings2,Shuffle,Sun,Undo2,Upload,View} from 'lucide-react'
import {dialog,history,useEditor,workspaces,workspace,openPanel,set,useMetrics,notify} from '../app/store'
import {save,importProject} from '../storage/library'
import {usePrefs} from './preferences'
import {IconButton,SegmentButtons} from './controls'
import {Menu,type Action,Dropdown} from './menu'
export function SymbolMark(){
 return <svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
 <path d="M2 11Q2 8 7 6L14 3.7Q18 2.4 22 4.1L27 6.2Q33 9 27.5 12L19 15Q15 16.4 10 14.8L5.4 13.4Q2 12 2 11Z"/>
 <path d="m2.6 15.5 8.9 3.4q4.5 1.5 9-.3l8.9-3.4M3.8 20.3l8.3 3a12 12 0 0 0 8.1-.2l8-3M5.3 25l7.2 2.6q3.5 1.3 7.3-.1l6.8-2.6"/></svg>
}
export function Header({dark}:{dark:boolean}){
 const e=useEditor(),phone=e.mode==='phone',desk=e.mode==='desktop'
 const update=usePrefs(p=>p.update)
 const webgl=useMetrics(s=>s.webgl)
 const available=webgl==='available'
 const changeTheme=()=>{update({theme:dark?'Light':'Dark'});notify((dark?'Light':'Dark')+' appearance')}
 const appearance=dark?<Sun size={17}/>:<Moon size={17}/>
 const saveIcon=e.status==='Saving'?<LoaderCircle className="spin" size={17}/>:e.status==='Saved'?<Check size={17}/>:<Save size={17}/>
 const undoTitle=e.undo.length?'Undo '+e.undo.at(-1)!.label.toLowerCase():'Undo'
 const redoTitle=e.redo.length?'Redo '+e.redo.at(-1)!.label.toLowerCase():'Redo'
 useEffect(()=>{document.title=e.project.name+' · Stadium Studio'},[e.project.name])
 const files:Action[]=[
 {label:'New from preset',icon:<FilePlus2/>,run:()=>dialog('presets'),shortcut:'⇧ N'},
 {label:'Open project',icon:<FolderOpen/>,run:()=>dialog('library'),shortcut:'⌘ O'},
 {label:'Import project file',icon:<Upload/>,run:importProject},
 {label:'Save locally',icon:<Save/>,run:()=>void save(true),shortcut:'⌘ S',separator:true},
 {label:'Save a copy',icon:<SaveAll/>,run:()=>dialog('duplicate')},
 {label:'Rename project',icon:<Pencil/>,run:()=>dialog('project')},
 {label:'Generate variation',icon:<Shuffle/>,run:()=>dialog('generate'),separator:true},
 {label:'Saved cameras',icon:<Camera/>,run:()=>dialog('cameras'),disabled:!available},
 {label:'Take a picture',icon:<View/>,run:()=>dialog('shot'),disabled:!available||e.view!=='Model'},
 {label:'Export',icon:<Download/>,run:()=>dialog('export'),shortcut:'⌘ E'},
 ]
 const main:Action[]=[
 ...(phone?files:[]),
 {label:'Project details',icon:<Database/>,run:()=>dialog('stats'),separator:phone},
 {label:'Appearance & access',icon:<Settings2/>,run:()=>dialog('settings'),shortcut:','},
 {label:dark?'Use light mode':'Use dark mode',icon:appearance,run:changeTheme},
 {label:'Keyboard shortcuts',icon:<Keyboard/>,run:()=>dialog('keys'),shortcut:'?',separator:true},
 {label:'Studio guide',icon:<CircleHelp/>,run:()=>dialog('help')},
 ]
 if(!phone)main.unshift(...files.slice(0,3))
 if(!phone)main[3].separator=true
 return <header className="topbar">
 <div className="top-left">
 <Menu label="Stadium Studio menu" items={main} className="brand" width={251}><SymbolMark/>{desk?<span>Stadium Studio</span>:phone?<MenuIcon className="mobile-menu" size={15}/>:null}</Menu>
 {!phone&&<><span className="divider"/><Menu label={'Project menu · '+e.project.name} items={files} className="project-select" width={237}>
 <span className="truncate">{e.project.name}</span>{e.dirty&&<span className="unsaved-dot" aria-label="Modified"/>}<ChevronDown size={14}/></Menu></>}
 {phone&&<button type="button" className="mobile-name truncate" onClick={()=>dialog('project')} aria-label={'Rename '+e.project.name}>{e.project.name}</button>}
 </div>
 {phone?<Dropdown label="Workspace" items={workspaces.map(k=>({value:k,label:k==='Site preview'?'Site':k,disabled:k!=='Design'&&!available}))} value={e.workspace} onChange={workspace} className="current-mode" width={174}><span>{e.workspace==='Site preview'?'Site':e.workspace}</span><ChevronDown size={14}/></Dropdown>:
 <SegmentButtons label="Workspace" className="workspace-select" value={e.workspace} items={workspaces.map(value=>({value,label:value,disabled:value!=='Design'&&!available}))} onChange={workspace}/>}
 <div className="top-right">
 <IconButton label="Undo" title={undoTitle} onClick={()=>history()} disabled={!e.undo.length}><Undo2 size={17}/></IconButton>
 <IconButton label="Redo" title={redoTitle} onClick={()=>history(true)} disabled={!e.redo.length}><Redo2 size={17}/></IconButton>
 {!phone&&<>
 <span className="divider"/>
 <IconButton label={dark?'Use light mode':'Use dark mode'} onClick={changeTheme}>{appearance}</IconButton>
 <IconButton className="shot-top" label="Take a picture" onClick={()=>dialog('shot')} disabled={e.view!=='Model'||!available}><Camera size={17}/></IconButton>
 <button className="save-top" type="button" title="Save locally (⌘ S)" aria-label={e.status==='Saved'?'Saved locally':'Save locally'} onClick={()=>void save(true)}>{saveIcon}<span>{e.status==='Saved'?'Saved':'Save'}</span></button>
 </>}
 <button className="export-top" type="button" onClick={()=>dialog('export')} aria-label="Export"><ArrowUpRight size={17}/>{!phone&&<span>Export</span>}</button>
 </div>
 </header>
}

export function LeftTrigger(){
 const open=useEditor(e=>e.mode==='desktop'?e.panels.project:e.compactPanel==='project')
 return <IconButton label="Open project tree" aria-expanded={open} onClick={()=>openPanel('project',true)}><PanelLeftOpen size={18}/></IconButton>
}
export function MobileBar(){
 const e=useEditor()
 if(e.mode!=='phone'||e.full)return null
 return <nav className="mobile-bar" aria-label="Workspace panels">
 {e.workspace==='Design'&&<button type="button" onClick={()=>openPanel('project',true)}><Box size={17}/>Project</button>}
 {e.workspace==='Design'&&<button type="button" onClick={()=>dialog('presets')}><Plus size={17}/>Presets</button>}
 {e.workspace!=='Design'&&<button type="button" onClick={()=>set({full:true})}><View size={17}/>Present</button>}
 <button type="button" className="accent" onClick={()=>openPanel('properties',true)}><Settings2 size={17}/>{e.workspace==='Design'?'Properties':e.workspace==='Explore'?'Camera':'Location'}</button>
 </nav>
}
