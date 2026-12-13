import {createPortal} from 'react-dom'
import {Dialogs} from '../ui/Dialogs'
import {MosaicView,MosaicEditor} from '../ui/Mosaic'
import {ShapeView,ShapeEditor} from '../ui/Shape'
import {PlanView,SectionView} from '../ui/Drawings'
import {useEffect,useLayoutEffect,useRef,type ReactNode} from 'react'
import {useAccessibility,useMedia} from '../ui/preferences'
import {current,openPanel,set,useEditor,type Panel} from './store'
import {useShortcuts} from './shortcuts'
import {autoSave} from '../storage/library'
import {Header,MobileBar} from '../ui/Header'
import {ContextPopover,SceneTree} from '../ui/SceneTree'
import {Inspector} from '../ui/Inspector'
import {Status,Viewport} from '../ui/Viewport'

function PanelDrawer({kind,children}:{kind:Panel;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{
 const el=ref.current!,old=document.activeElement as HTMLElement|null
 el.showModal()
 el.querySelector<HTMLElement>('[aria-label="Close properties"],[aria-label="Close project tree"]')?.focus({preventScroll:true})
 return()=>{el.close();if(old?.isConnected)old.focus({preventScroll:true})}
 },[kind])
 return <dialog className={'drawer '+(kind==='project'?'left':'right')} aria-label={kind==='project'?'Project':'Properties'} ref={ref} onCancel={e=>{e.preventDefault();openPanel(kind,false)}} onClick={e=>{
 if(e.target===ref.current){const r=e.currentTarget.getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)openPanel(kind,false)}
 }}>{children}</dialog>
}
function Notice(){
 const item=useEditor(s=>s.notice)
 useEffect(()=>{
 if(!item)return
 const timeout=setTimeout(()=>{if(current().notice===item)set({notice:undefined})},item.error?7200:3200)
 return()=>clearTimeout(timeout)
 },[item])
 const dialog=item&&document.querySelector('dialog[open]')
 const alert=<div aria-live={item?.error?'assertive':'polite'} aria-atomic="true">{item&&<div className={'snackbar'+(item.error?' error':'')}>{item.message}</div>}</div>
 return dialog?createPortal(alert,dialog):alert
}
export function App(){
 const a=useAccessibility(),e=useEditor(),wide=useMedia('(min-width: 995px) and (min-height: 590px)')
 useShortcuts()
 useEffect(()=>autoSave(),[])
 useLayoutEffect(()=>{
 set({mode:a.mode,compactPanel:a.mode==='tablet'&&wide?'properties':undefined})
 },[a.mode,wide])
 const desk=a.mode==='desktop',docked=a.mode==='tablet'&&wide&&e.compactPanel==='properties'
 const tree=<aside aria-label="Project" className="panel project"><SceneTree/></aside>
 const inspector=<aside className="panel properties" aria-label="Properties"><Inspector mosaic={<MosaicEditor/>} shape={<ShapeEditor/>}/></aside>
 const bare=e.full||!!e.tour
 return <div className={'app '+(bare?'presenting':'')}>
 <a href="#workspace" className="skip" onClick={()=>requestAnimationFrame(()=>document.querySelector<HTMLCanvasElement>('.scene-canvas:not([hidden])')?.focus())}>Skip to workspace</a>
 {!bare&&<button type="button" className="skip" onClick={()=>openPanel('properties',true)}>Open properties</button>}
 {!bare&&<Header dark={a.dark}/>}
 <div className="workspace">
 {!bare&&e.workspace==='Design'&&desk&&e.panels.project&&tree}
 <Viewport dark={a.dark} reduce={a.reduce} drawings={e.view==="Plan"?<PlanView/>:e.view==="Section"?<SectionView/>:e.view==="Mosaic"?<MosaicView/>:e.view==="Shape"?<ShapeView/>:null}/>
 {!bare&&(desk&&e.panels.properties||docked)&&inspector}
 </div>
 {!bare&&a.mode!=='phone'&&<Status/>}
 {!bare&&<MobileBar/>}
 {!bare&&!desk&&!docked&&e.compactPanel&&!e.dialog&&<PanelDrawer kind={e.compactPanel}>{e.compactPanel==='project'?tree:inspector}</PanelDrawer>}
 <ContextPopover/><Dialogs/>
 <Notice/>
 </div>
}
