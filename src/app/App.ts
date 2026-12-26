import {Schema} from 'effect'
import {Html} from 'effect/ui/html'
import {Header,MobileBar} from '../ui/Header'
import {Inspector} from '../ui/Inspector'
import {Overlays} from '../ui/Overlays'
import {SceneTree} from '../ui/SceneTree'
import {Status,Viewport} from '../ui/Viewport'
import {dialogOf} from '../ui/Dialogs'
import {drawingOf} from '../ui/Drawings'
import {Drawer} from '../ui/dialog'
import {Access,prefsStore} from '../ui/preferences'
import {act,acting,Action,actions} from './actions'
import {part} from './registry'
import {active,editorStore,metricsStore} from './store'

const scene=actions('scene',{
 focus:()=>requestAnimationFrame(()=>document.querySelector<HTMLCanvasElement>('.scene-canvas:not([hidden])')?.focus()),
})
export const App=Html.component({
 name:'App',model:Schema.Null,message:Action,
 reads:{editor:editorStore.shared,webgl:part('WebGL',metricsStore,m=>m.webgl),prefs:prefsStore.shared,access:Access},
}).make({
 init:()=>null,update:acting,
 view:h=>{
 const {editor:e,webgl,prefs,access}=h.reads,{mode,compactPanel:panel}=e
 const desk=access.mode==='desktop',docked=access.mode==='tablet'&&access.wide&&panel==='properties'
 const bare=e.full||!!e.tour||!!e.visit,shown=dialogOf(h,e,prefs,access),drawer=!bare&&!desk&&!docked&&!shown&&panel
 const tree=()=>SceneTree(h,{props:{target:active(e)}}),inspector=()=>Inspector(h,e,prefs.units)
 return h.div.class('app',bare&&'presenting').children(
 h.a.key('skip').class('skip').attr('href','#workspace').on('click',scene.focus()).children('Skip to workspace'),
 !bare&&[
 h.button.key('properties').class('skip').attr('type','button').on('click',act.openPanel('properties',true)).children('Open properties'),
 Header(h,e,webgl,access.dark)],
 // The model lives in here, so its element has to outlast everything around it that comes and goes.
 h.div.key('workspace').class('workspace').children(
 !bare&&e.workspace==='Design'&&desk&&e.panels.project&&tree(),
 Viewport(h,{editor:e,webgl,access,prefs},drawingOf(h,e,webgl==='available')),
 !bare&&(desk&&e.panels.properties||docked)&&inspector()),
 !bare&&[mode!=='phone'&&Status(h,{}),MobileBar(h,e)],
 drawer&&Drawer(h,{label:drawer==='project'?'Project':'Properties',side:drawer==='project'?'left':'right',close:act.openPanel(drawer,false)},[drawer==='project'?tree():inspector()]),
 shown??(!drawer&&Overlays(h,{})))
 },
})
