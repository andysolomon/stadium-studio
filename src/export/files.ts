import {Effect} from 'effect'
import {cityLocation,type Project} from '../model/project'
import {fail,type Problem} from '../model/problem'
import {attribution} from '../site/data'
import {activeSite,runtime} from '../render/stage'
import {current} from '../app/store'
import {seatPaint,recordFor} from '../engine/artwork'
import {seatAt,type Layout} from '../engine/layout'
import {lookup,loadProjectArt} from '../render/images'

export function baseName(name:string){return name.normalize('NFKC').replace(/[^\p{L}\p{N}._ -]+/gu,'').trim().replace(/\s+/g,'-').slice(0,80)||'Stadium'}
export function download(file:Blob,name:string){
 const url=URL.createObjectURL(file)
 const link=document.createElement('a')
 link.href=url;link.download=name
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),90000)
}
export function projectFile(p:Project){
 return new Blob([JSON.stringify(p,null,2)],{type:'application/json'})
}
export const canvasBlob=(canvas:HTMLCanvasElement)=>Effect.callback<Blob,Problem>(resume=>
 canvas.toBlob(result=>resume(result?Effect.succeed(result):fail('Unable to encode the image.')),'image/png'))
export const capture=Effect.fnUntraced(function*(scale:number,clear=false){
 const {stage}=runtime
 if(!stage)return yield* fail('Open the 3D model first.')
 const e=current(),canvas=stage.snapshot(scale,clear)
 if(cityLocation(activeSite(e).kind)&&!e.project.hidden.includes('site')){
 const c=canvas.getContext('2d')!
 const size=Math.max(12,canvas.width*.011)
 c.font=`400 ${size}px sans-serif`
 const w=c.measureText(attribution).width
 c.fillStyle='rgba(249,249,247,.9)';c.fillRect(0,canvas.height-size*2,w+size*1.5,size*2)
 c.fillStyle='#23262c';c.fillText(attribution,size*.7,canvas.height-size*.6)
 }
 return yield* canvasBlob(canvas)
})
export function svgFile(){
 const original=document.querySelector<SVGSVGElement>('svg.draft')
 if(!original)throw new Error('Open Plan or Section first.')
 const copy=original.cloneNode(true) as SVGSVGElement
 const a=[original,...original.querySelectorAll('*')],b=[copy,...copy.querySelectorAll('*')]
 for(const [i,node] of a.entries()){
 const style=getComputedStyle(node),clone=b[i]
 for(const attr of ['tabindex','role','aria-label','aria-pressed','style','class'])clone.removeAttribute(attr)
 for(const property of ['stroke','stroke-opacity','fill','fill-opacity','color','stroke-linejoin','stroke-linecap','stroke-width','stroke-dasharray','font-size','font-family','font-weight','opacity']){
 const v=style.getPropertyValue(property);if(v)clone.setAttribute(property,v)
 }
 }
 // Drop temporary section studies after copying styles, while the node
 // indices of the original and its clone still correspond during the loop.
 copy.querySelectorAll('[data-study-only]').forEach(node=>node.remove())
 // A plan study frames one band on screen. The drawing exports whole.
 const whole=original.dataset.exportViewbox
 copy.removeAttribute('data-export-viewbox')
 if(whole)copy.setAttribute('viewBox',whole)
 const box=copy.viewBox.baseVal
 copy.setAttribute('width','1800');copy.setAttribute('height',String(1800*box.height/box.width))
 const bg=document.createElementNS('http://www.w3.org/2000/svg','rect')
 for(const [key,v] of Object.entries({x:box.x,y:box.y,width:box.width,height:box.height}))bg.setAttribute(key,String(v))
 bg.setAttribute('fill',getComputedStyle(original.closest('.drawing-view')!).backgroundColor);copy.prepend(bg)
 return new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'})
}
/** Lets the browser draw and answer. Long work can be interrupted here. */
export const pauseUi=Effect.callback<void>(resume=>{
 const timer=setTimeout(()=>resume(Effect.void),0)
 return Effect.sync(()=>clearTimeout(timer))
})
export const seatCsv=Effect.fnUntraced(function*(p:Project,l:Layout,progress:(v:number)=>void){
 yield* loadProjectArt(p)
 const output:BlobPart[]=['id,stand,tier,section,row,seat,x_m,y_m,z_m,rotation_rad,type,color,occupied\r\n']
 let lines:string[]=[],n=0
 for(const d of l.decks){
 const paint=seatPaint(p,l,d,lookup)
 for(const row of d.rows)for(const block of row.spans)for(let j=0;j<block.count;j++){
 const r=recordFor(p,d,seatAt(l.plan,d,row,block,j,p.seating.direction),paint)
 lines.push([r.id,r.standId,d.level+1,r.sectionId,r.row,r.number,...r.position.map(x=>x.toFixed(5)),r.rotationY.toFixed(6),r.type,r.color,r.occupied].join(',')+'\r\n')
 if(++n%8000===0){output.push(lines.join(''));lines=[];progress(n/l.total);yield* pauseUi}
 }
 }
 output.push(lines.join(''))
 return new Blob(output,{type:'text/csv;charset=utf-8'})
})
