import {Effect} from 'effect'
import {BufferAttribute,BufferGeometry,Group,InstancedMesh,Matrix3,Matrix4,Mesh,Vector3,Color} from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {cityLocation,type Project,type Target} from '../model/project'
import {attemptAsync,fail} from '../model/problem'
import type {Layout} from '../engine/layout'
import {type Detail} from '../geometry/types'
import {relates,visible} from '../render/appearance'
import {StadiumModel,type Item} from '../render/model'
import {loadProjectArt,lookup} from '../render/images'
import {type SiteConfig,attribution,loadMap} from '../site/data'
import {blankStats,mappedSite} from '../site/map'
import {generatedSite} from '../site/illustrative'
import {baseName,pauseUi} from './files'

export type ModelOptions={
 format:'GLB'|'OBJ';quality:Detail;crowd:boolean;context:boolean;seats:boolean
 selection:Target[];scope:'Everything'|'Visible'|'Selection';isolated:Target[];site:SiteConfig;expanded:boolean
}
function bake(item:Item,root:Group,clean:BufferGeometry[]){
 const mesh=item.mesh
 if(!(mesh instanceof InstancedMesh)){root.add(mesh);return}
 const src=mesh.geometry,position=src.getAttribute('position'),normal=src.getAttribute('normal'),color=src.getAttribute('color')
 const vertices=position.count,index=src.index
 const size=index?.count??vertices
 const v=new Vector3(),mat=new Matrix4(),nmat=new Matrix3(),tint=new Color(),col=new Color()
 const step=Math.max(1,Math.floor(64000/vertices))
 for(let i=0;i<mesh.count;i+=step){
 const n=Math.min(step,mesh.count-i)
 const coords=new Float32Array(n*vertices*3),norms=new Float32Array(coords.length),tones=new Float32Array(coords.length),idx=new Uint16Array(n*size)
 for(let j=0;j<n;j++){
 mesh.getMatrixAt(i+j,mat);nmat.getNormalMatrix(mat)
 if(mesh.instanceColor)mesh.getColorAt(i+j,tint)
 for(let k=0;k<vertices;k++){
 const a=(j*vertices+k)*3
 v.fromBufferAttribute(position,k).applyMatrix4(mat).toArray(coords,a)
 v.fromBufferAttribute(normal,k).applyNormalMatrix(nmat).toArray(norms,a)
 col.fromBufferAttribute(color,k).multiply(tint).toArray(tones,a)
 }
 for(let k=0;k<size;k++)idx[j*size+k]=(index?.getX(k)??k)+j*vertices
 }
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new BufferAttribute(coords,3));geometry.setAttribute('normal',new BufferAttribute(norms,3));geometry.setAttribute('color',new BufferAttribute(tones,3))
 geometry.setIndex(new BufferAttribute(idx,1))
 clean.push(geometry)
 const out=new Mesh(geometry,mesh.material)
 out.userData=mesh.userData;out.name=mesh.name+' '+(i+1);root.add(out)
 }
}
// Baked interior lights can exceed white. glTF COLOR_0 is bounded, even for
// floating point attributes. Only the private export model passes through here.
function boundVertexColors(root:Group){
 const seen=new Set<BufferGeometry>()
 root.traverse(node=>{
 if(!(node instanceof Mesh)||seen.has(node.geometry))return
 const geometry:BufferGeometry=node.geometry
 seen.add(geometry)
 const color=geometry.getAttribute('color')
 if(!(color instanceof BufferAttribute)||!(color.array instanceof Float32Array))return
 const values=color.array
 for(let i=0;i<values.length;i++){
 if(values[i]>1)values[i]=1
 else if(values[i]<0)values[i]=0
 }
 })
}
const binary=Effect.fnUntraced(function*(p:Project,items:Item[],expanded:boolean,credits:string,progress:(v:number)=>void){
 const root=new Group()
 const clean=yield* Effect.acquireRelease(Effect.sync(():BufferGeometry[]=>[]),list=>Effect.sync(()=>{for(const g of list)g.dispose()}))
 root.name=p.name;root.userData={generator:'Stadium Studio',metersPerUnit:1,attribution:credits}
 const groups=new Map<string,Group>()
 for(const [i,item] of items.entries()){
 const name=[item.tag.layer,item.tag.part].filter(Boolean).join(' / ')
 let folder=groups.get(name)
 if(!folder){folder=new Group();folder.name=name;root.add(folder);groups.set(name,folder)}
 if(expanded)bake(item,folder,clean)
 else folder.add(item.mesh)
 if(i%12===0){progress(.34+i*.28/items.length);yield* pauseUi}
 }
 boundVertexColors(root)
 root.updateMatrixWorld()
 progress(.69);yield* pauseUi
 const result=yield* attemptAsync(()=>new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:false,trs:true,maxTextureSize:4096}))
 if(!(result instanceof ArrayBuffer))return yield* fail('Could not build a binary glTF.')
 return new Blob([result],{type:'model/gltf-binary'})
})
/** Builds the design again, away from the one on screen, and writes it to a file. */
export const exportModel=Effect.fnUntraced(function*(source:Project,l:Layout,opt:ModelOptions,progress:(x:number)=>void){
 const p=structuredClone(source)
 if(!opt.crowd)p.crowd.enabled=false
 const model=yield* Effect.acquireRelease(Effect.sync(()=>new StadiumModel()),model=>Effect.sync(()=>model.dispose()))
 progress(.032);yield* pauseUi
 yield* loadProjectArt(p)
 model.update(p,l,opt.quality)
 progress(.15);yield* pauseUi
 let credits=''
 if(opt.context&&opt.site.kind!=='Studio'){
 const c={p,l,q:opt.quality,image:lookup},map=yield* loadMap(opt.site)
 if(cityLocation(opt.site.kind))credits=attribution+' · ODbL 1.0 · https://www.openstreetmap.org/copyright · https://docs.overturemaps.org/attribution/ · Esri Community Maps contributors (CC BY 4.0), Microsoft, USGS, TomTom · modified local extract '+map?.release
 model.site('context',()=>map?mappedSite(c,opt.site,map,blankStats()):generatedSite(c,opt.site,blankStats()))
 }
 const items=model.items.filter(({tag,mesh})=>{
 if(!opt.seats&&tag.layer==='seats'||!opt.crowd&&tag.layer==='crowd'||mesh instanceof InstancedMesh&&mesh.count===0)return false
 if(opt.scope==='Selection')return opt.selection.some(t=>relates(tag,t))
 if(opt.scope==='Visible')return visible(tag,p,'Realistic',opt.isolated)
 return true
 })
 if(!items.length)return yield* fail('No geometry in this selection. Check the layer options.')
 progress(.31);yield* pauseUi
 if(opt.format==='GLB')return yield* binary(p,items,opt.expanded,credits,progress)
 const {objFile}=yield* attemptAsync(()=>import('./obj'))
 return yield* objFile(items,baseName(p.name),credits,v=>progress(.31+v*.68))
},Effect.scoped)
