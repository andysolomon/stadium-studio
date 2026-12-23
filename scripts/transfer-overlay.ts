// Capture aid for scripts/transfer-plan.mjs: draws the plan study of the shown floor with another set-out in place
// of the live one. Nothing in the app imports it.
import {Effect,Schema} from 'effect'
import {BrowserHost,Html} from 'effect/ui/html'
import {editorStore} from '../src/app/store'
import {hospitalityStudy} from '../src/engine/hospitality-study'
import {bandReview,planFit,type SetOut} from '../src/geometry/band-review'
import {prefsStore} from '../src/ui/preferences'
import {BandOverlay,BandSummary} from '../src/ui/SuiteStudy'

export async function showSetOut(side:string,setOut:SetOut){
 const {project:p,layout:l}=editorStore.getState(),{units}=prefsStore.getState()
 const study=hospitalityStudy(p,l,planFit(p,l,setOut)),band=study.proposals.find(b=>b.side===side)!
 const review=bandReview(p,l,study,band,setOut)!
 const view=document.querySelector('.drawing-view.Plan')!,svg=view.querySelector('svg.draft')!
 const Study=Html.component({name:'SetOut',model:Schema.Null,message:Schema.Never}).make({
 init:()=>null,update:$=>$.model,
 view:h=>h.div(h.svg(BandOverlay(h,l,review,svg.getAttribute('data-export-viewbox')!)),BandSummary(h,review,p.stands[band.side].name+' · T'+(band.level+1),study.unknownFloors,units)),
 })
 // Drawn once beside the page, then moved to where the live study stands.
 const host=document.createElement('div')
 Effect.runFork(Effect.scoped(Effect.andThen(BrowserHost.mountEffect(Study,{},host,{head:false}),Effect.never)))
 while(!host.querySelector('.suite-summary'))await new Promise(requestAnimationFrame)
 const summary=host.querySelector('.suite-summary')!
 svg.querySelector('.band-study')!.replaceWith(host.querySelector('.band-study')!)
 view.querySelector('.suite-summary')!.replaceWith(summary)
 return summary.textContent
}
