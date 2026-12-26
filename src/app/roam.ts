import type {Project} from '../model/project'
import {prefsStore} from '../ui/preferences'
import type {Editor} from './store'

export type Light=Project['lighting']['preset']
/** Lights with a flat backdrop, made for looking at the model from outside. From inside there is no sky above the stands. */
export const isBackdrop=(light:Light)=>light==='Studio'||light==='Gallery'
/** Inside the stadium with the project's own tools, with no visit or tour in charge of the light. */
export const roams=(e:Editor)=>e.workspace==='Explore'&&e.view==='Model'&&!e.visit&&['Walk','Fly','Seat'].includes(e.tool)
/** The light someone sees. Only the view changes, never the project. */
export function lightInside(e:Editor):Light{
 const {project:{lighting:{preset},site,hidden}}=e
 // A city keeps its own sky.
 const bare=site.kind==='Studio'||hidden.includes('site')
 return roams(e)&&bare&&isBackdrop(preset)&&prefsStore.getState().skyInside?'Daylight':preset
}
export function roamProject(e:Editor):Project{
 const p=e.project,preset=lightInside(e)
 return preset===p.lighting.preset?p:{...p,lighting:{...p.lighting,preset}}
}
