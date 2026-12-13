import {decode} from '../render/images'
import {pickFile} from './library'
import {problem} from '../app/store'

const allowed=new Set('svg g path rect circle ellipse line polyline polygon text tspan defs lineargradient radialgradient stop clippath mask title desc'.split(' '))
const attrs=new Set('xmlns width height viewbox x y x1 y1 x2 y2 cx cy r rx ry d points fill stroke stroke-width stroke-linecap stroke-linejoin fill-rule stroke-dasharray opacity fill-opacity stroke-opacity transform offset stop-color stop-opacity font-size text-anchor font-family font-weight id clip-path clip-rule gradientunits gradienttransform preserveaspectratio'.split(' '))
export function stripSvg(raw:string){
 if(raw.length>2000000||/<!doctype|<!entity/i.test(raw))throw new Error('Choose a simpler SVG without entities.')
 const doc=new DOMParser().parseFromString(raw,'image/svg+xml')
 const root=doc.documentElement
 if(doc.querySelector('parsererror')||root.localName!=='svg'||root.namespaceURI!=='http://www.w3.org/2000/svg')throw new Error('Choose a valid SVG image.')
 for(const el of [root,...root.querySelectorAll('*')]){
 if(!allowed.has(el.localName.toLowerCase())||el.namespaceURI!==root.namespaceURI){el.remove();continue}
 for(const a of Array.from(el.attributes)){
 const key=a.name.toLowerCase()
 if(!attrs.has(key)||(key!=='xmlns'&&(/:|\\\\|@|expression|javascript/i.test(a.value)||(/url/i.test(a.value)&&!/^url\(#[\w.-]+\)$/.test(a.value)))))el.removeAttributeNode(a)
 }
 }
 return new XMLSerializer().serializeToString(root)
}
/** Store only a resized raster. The project never contains active SVG markup. */
export async function readArtwork(file:File){
 if(file.size>12000000)throw new Error('Choose an image under 12 MB.')
 const svg=file.type==='image/svg+xml'||/\.svg$/i.test(file.name)
 if(!svg&&!/^image\/(png|jpeg|webp)$/.test(file.type))throw new Error('Use a PNG, JPEG, WebP or SVG image.')
 const blob=svg?new Blob([stripSvg(await file.text())],{type:'image/svg+xml'}):file
 const url=URL.createObjectURL(blob)
 try{
 const img=new Image();img.src=url
 await img.decode()
 const w=img.naturalWidth,h=img.naturalHeight
 if(!w||!h||w*h>80000000)throw new Error('Choose an image with smaller dimensions.')
 const c=document.createElement('canvas')
 const ratio=Math.min(svg?6:1,1440/Math.max(w,h))
 c.width=Math.max(1,Math.round(w*ratio));c.height=Math.max(1,Math.round(h*ratio))
 c.getContext('2d')!.drawImage(img,0,0,c.width,c.height)
 let data=c.toDataURL('image/webp',.91)
 if(data.length>2190000)data=c.toDataURL('image/webp',.72)
 if(data.length>2190000)throw new Error('Resize the image to fit the local project.')
 await decode(data)
 return data
 }finally{URL.revokeObjectURL(url)}
}
export function pickArtwork(change:(raster:string)=>void){
 pickFile('image/png,image/jpeg,image/webp,image/svg+xml',async(file)=>{
 try{change(await readArtwork(file))}catch(err){problem(err)}
 })
}
