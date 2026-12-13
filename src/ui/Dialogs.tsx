import {useEditor} from '../app/store'
import {Library,Presets,ProjectName,Cameras,VariationDialog} from './Projects'
import {Statistics,Guide,Shortcuts,PreferencesDialog,ConfirmDialog} from './Details'
import {ExportDialog} from './Export'
export function Dialogs(){
 const name=useEditor(s=>s.dialog)
 switch(name){
 case 'presets':return <Presets/>
 case 'library':return <Library/>
 case 'export':return <ExportDialog/>
 case 'shot':return <ExportDialog shot/>
 case 'settings':return <PreferencesDialog/>
 case 'help':return <Guide/>
 case 'keys':return <Shortcuts/>
 case 'stats':return <Statistics/>
 case 'generate':return <VariationDialog/>
 case 'project':return <ProjectName/>
 case 'duplicate':return <ProjectName copy/>
 case 'cameras':return <Cameras/>
 case 'confirm':return <ConfirmDialog/>
 default:return null
 }
}
