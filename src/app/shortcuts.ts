import {openFile,saveNow} from './actions'
import {active,changeTool,command,current,goView,history,isolateTargets,notify,openPanel,reveal,select,set,setExplosion,toggleHidden,workspace,dialog} from './store'
import {endTour,stepTour,toggleTour} from './tour'
import {adjustSeat,visitBack} from './visit'

/** What the keys do everywhere in the app. Fields, menus and dialogs keep the keys they use themselves. */
export function onKey(e:KeyboardEvent){
 const k=e.key.toLowerCase(),s=current()
 const el=e.target as HTMLElement
 const field=el.matches('input,textarea,select,[contenteditable=true]')
 const mod=e.ctrlKey||e.metaKey
 if(e.defaultPrevented||el.closest('[role=menu]')||s.dialog||e.altKey)return
 if(s.visit){
 if(mod){if(k==='s'&&!e.shiftKey){e.preventDefault();saveNow()}return}
 if(k==='escape')visitBack()
 else if(!field&&e.shiftKey&&['arrowleft','arrowright'].includes(k))adjustSeat('index',k==='arrowleft'?-1:1)
 else return
 e.preventDefault();return
 }
 if(s.tour){
 if(mod){if(k==='s'&&!e.shiftKey){e.preventDefault();saveNow()}return}
 if(k==='escape')endTour()
 else if(k==='arrowright')stepTour(1)
 else if(k==='arrowleft')stepTour(-1)
 else if(k===' '&&!el.closest('button,a'))toggleTour()
 else return
 e.preventDefault();return
 }
 if(k==='escape'&&!field){
 if(s.context)set({context:undefined})
 else if(s.compactPanel&&document.querySelector('dialog.drawer[open]'))return
 else if(s.full)set({full:false})
 else if(s.isolate.length)reveal()
 else if(s.visual==='Cutaway')set({visual:'Realistic'})
 else if(s.workspace!=='Design'&&s.tool!=='Orbit')changeTool('Orbit')
 else if(s.workspace!=='Design')workspace('Design')
 else if(s.view!=='Model')goView('Model')
 else select(active(s))
 e.preventDefault();return
 }
 if(mod&&['s','o','e'].includes(k)){
 e.preventDefault()
 if(field)el.blur()
 if(k==='s')e.shiftKey?dialog('duplicate'):saveNow()
 if(k==='o')e.shiftKey?openFile():dialog('library')
 if(k==='e')dialog('export')
 return
 }
 if(field||document.querySelector('dialog.drawer[open]'))return
 if(mod){
 if(k==='z'||k==='y'){e.preventDefault();history(e.shiftKey||k==='y')}
 return
 }
 const shortcuts:Record<string,()=>void>={
 '0':()=>command('fit'),'f':()=>command('focus'),'=':()=>command('zoom',{x:1.2}),'+':()=>command('zoom',{x:1.2}),'-':()=>command('zoom',{x:1/1.2}),
 '?':()=>dialog('keys'),',':()=>dialog('settings'),
 '/':()=>{if(s.workspace!=='Design')workspace('Design');openPanel('project',true);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('#scene-filter')?.focus())},
 '[':()=>openPanel('project'),']':()=>openPanel('properties'),
 '1':()=>goView('Model'),'2':()=>goView('Plan'),'3':()=>goView('Section'),'4':()=>goView('Mosaic'),'5':()=>goView('Shape'),
 h:()=>{if(active(s)!=='root')toggleHidden();else notify('Select a component first.')},
 i:()=>isolateTargets(),x:()=>setExplosion(!s.exploded),
 p:()=>set({full:!s.full}),n:()=>{if(e.shiftKey)dialog('presets')},
 }
 if(shortcuts[k]){e.preventDefault();shortcuts[k]()}
}
