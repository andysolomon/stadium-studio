// Capture aid for scripts/transfer-plan.mjs: draws the plan study of the shown floor with another set-out in place
// of the live one. Nothing in the app imports it.
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {useEditor} from '../src/app/store'
import {hospitalityStudy} from '../src/engine/hospitality-study'
import {bandReview,planFit,type SetOut} from '../src/geometry/band-review'
import {BandOverlay,BandSummary} from '../src/ui/SuiteStudy'

export function showSetOut(side:string,setOut:SetOut){
 const {project:p,layout:l}=useEditor.getState() as any
 const study=hospitalityStudy(p,l,planFit(p,l,setOut)),band=study.proposals.find(b=>b.side===side)!
 const review=bandReview(p,l,study,band,setOut)!
 const view=document.querySelector('.drawing-view.Plan')!,svg=view.querySelector('svg.draft')!
 const old=svg.querySelector('.band-study')!,host=document.createElementNS('http://www.w3.org/2000/svg','g')
 old.replaceWith(host)
 flushSync(()=>createRoot(host).render(<BandOverlay review={review} box={svg.getAttribute('data-export-viewbox')!}/>))
 const summary=view.querySelector('.suite-summary')!,box=document.createElement('div')
 summary.replaceWith(box)
 flushSync(()=>createRoot(box).render(<BandSummary review={review} name={p.stands[side].name+' · T'+(band.level+1)} unknown={study.unknownFloors}/>))
 return view.querySelector('.suite-summary')!.textContent
}
