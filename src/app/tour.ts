import {store} from './registry'
import type {Project} from '../model/project'
import {stopSeconds,type Stop,type StopId} from '../render/tour'
import {prefsStore} from '../ui/preferences'
import type {TourId} from '../render/tours'
import {current,notify,openPanel,select,set,tourStops,metricsStore,workspace,type Editor,type Tour} from './store'

/** Moves every frame, so it lives outside the editor state. */
export const tourClock=store<'TourClock',{share:number;x:number;z:number;heading:number}>('TourClock',{share:0,x:0,z:0,heading:0})

export const tourStop=(e:Editor):Stop|undefined=>e.tour&&tourStops(e).find(s=>s.id===e.tour!.stop)
export const stopTitle=(s:Stop,filled:boolean)=>filled&&s.fullTitle||s.title
export function tourLength(stops:Stop[]){
 const s=stops.length*stopSeconds
 return 'about '+[s>=60&&Math.floor(s/60)+' min',s%60&&s%60+' s'].filter(Boolean).join(' ')
}
const cut=(tour:Tour,change:Partial<Tour>)=>set({tour:{...tour,take:tour.take+1,joined:false,...change}})

/** Choose a tour. One that is playing gives way to the new one from its first stop. */
export function chooseTour(route:TourId){
 const playing=!!current().tour
 set({route,tour:undefined})
 if(playing)startTour()
}
export function startTour(stop?:StopId){
 if(metricsStore.getState().webgl!=='available'){notify('The tour needs WebGL 2.');return}
 const first=stop??tourStops(current())[0]?.id
 if(!first){notify('Add a stand with seats to take a tour.');return}
 set({workspace:'Explore',view:'Model',tool:'Tour',full:false,compactPanel:undefined,context:undefined,selecting:false,projection:false,tour:{stop:first,phase:'playing',take:0,joined:false}})
}
export function endTour(){if(current().tour)set({tour:undefined,command:{type:'fit'}})}
export function goToStop(stop:StopId){
 const {tour}=current()
 if(tour&&tourStops(current()).some(s=>s.id===stop))cut(tour,{stop,phase:tour.phase==='playing'?'playing':'paused'})
}
export function stepTour(by:1|-1){
 const e=current(),stops=tourStops(e),next=stops[stops.findIndex(s=>s.id===e.tour?.stop)+by]
 if(e.tour&&next)goToStop(next.id)
}
/** The playing stop has run its time. */
export function finishStop(){
 const e=current(),{tour}=e
 if(tour?.phase!=='playing')return
 const stops=tourStops(e),next=stops[stops.findIndex(s=>s.id===tour.stop)+1]
 if(next)cut(tour,{stop:next.id,joined:!!next.joins})
 else set({tour:{...tour,phase:'done'}})
}
export function toggleTour(){
 const e=current(),{tour}=e
 if(!tour)return
 if(tour.phase==='playing')set({tour:{...tour,phase:'paused'}})
 else if(tour.phase==='paused')set({tour:{...tour,phase:'playing'}})
 else if(tour.phase==='looking')cut(tour,{phase:'playing'})
 else cut(tour,{stop:tourStops(e)[0].id,phase:'playing'})
}
/** Hand the camera to the visitor until they resume. */
export function lookAround(){
 const {tour}=current()
 if(tour&&tour.phase!=='looking')set({tour:{...tour,phase:'looking'}})
}
export function editStop(){
 const e=current(),stop=tourStop(e)
 if(!stop)return
 workspace('Design')
 select(stop.target)
 if(e.mode==='desktop'||stop.target!=='root')openPanel('properties',true)
}
/** The project as the tour shows it. The project itself never changes. */
export function tourProject(e:Editor):Project{
 const stop=tourStop(e)
 if(!stop)return e.project
 const {project:p}=e,{tourLight,tourCrowd}=prefsStore.getState()
 const filled=!!stop.full&&tourCrowd
 const enabled=!stop.seated&&(filled||p.crowd.enabled)
 return{
 ...p,lighting:tourLight?{...p.lighting,preset:stop.light}:p.lighting,
 crowd:{...p.crowd,enabled,attendance:filled?Math.max(.92,p.crowd.attendance):p.crowd.attendance},
 }
}
