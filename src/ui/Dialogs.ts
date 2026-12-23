import type {Html} from 'effect/ui/html'
import type {Action} from '../app/actions'
import type {Editor} from '../app/store'
import {ConfirmDialog,Guide,PreferencesDialog,Shortcuts,Statistics} from './Details'
import {ExportDialog} from './Export'
import type {Access,Preferences} from './preferences'
import {Cameras,Library,Presets,ProjectName,VariationDialog} from './Projects'

/** The open dialog, if there is one. Each has a key of its own, so that going from one to another starts the new one afresh. */
export function dialogOf(h:Html.H<Action>,e:Editor,prefs:Preferences,access:Access){
 switch(e.dialog){
 case 'presets':return Presets(h,{})
 case 'library':return Library(h,{})
 case 'export':return ExportDialog(h,{key:'export',props:{editor:e,shot:false}})
 case 'shot':return ExportDialog(h,{key:'shot',props:{editor:e,shot:true}})
 case 'settings':return PreferencesDialog(h,prefs,access).key('settings')
 case 'help':return Guide(h).key('help')
 case 'keys':return Shortcuts(h).key('keys')
 case 'stats':return Statistics(h,e,prefs.units).key('stats')
 case 'generate':return VariationDialog(h,{props:{seed:e.project.seed}})
 case 'project':return ProjectName(h,{key:'project',props:{name:e.project.name,copy:false}})
 case 'duplicate':return ProjectName(h,{key:'duplicate',props:{name:e.project.name,copy:true}})
 case 'cameras':return Cameras(h,{})
 case 'confirm':return e.confirmation&&ConfirmDialog(h,e.confirmation).key('confirm')
 }
}
