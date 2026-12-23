import {Effect} from 'effect'
import {Matrix3,Matrix4,Vector3,Color,InstancedMesh,SRGBColorSpace} from 'three'
import {OBJExporter} from 'three/addons/exporters/OBJExporter.js'
import {Zip,ZipDeflate,ZipPassThrough,strToU8} from 'fflate'
import {attempt,attemptAsync,fail} from '../model/problem'
import type {Item} from '../render/model'
import {canvasBlob,pauseUi} from './files'

const num=(v:number)=>Number(v.toFixed(5)).toString()
const clean=(v:string)=>v.replace(/[^a-z0-9_-]+/gi,'_')
/** Stream geometry to ZIP in bounded chunks. OBJ uses 1-based indices across all objects. */
export const objFile=Effect.fnUntraced(function*(items:Item[],name:string,credits:string,progress:(v:number)=>void){
 const chunks:BlobPart[]=[],materials=new Set<string>(),maps=new Map<string,Blob>()
 const base=clean(name)||'Stadium'
 let error:Error|undefined,done=false
 const zip=yield* Effect.acquireRelease(Effect.sync(()=>new Zip((err,data)=>{if(err)error=err;else chunks.push(data.slice().buffer)})),zip=>Effect.sync(()=>{if(!done)zip.terminate()}))
 const obj=new ZipDeflate(base+'.obj',{level:2})
 zip.add(obj)
 const mtl:string[]=['# Stadium Studio · sRGB diffuse colors\n']
 function append(id:string,color:Color,alpha=1,texture?:string){
 if(materials.has(id))return
 materials.add(id)
 const rgb=color.clone().convertLinearToSRGB()
 mtl.push(`newmtl ${id}\nKd ${num(rgb.r)} ${num(rgb.g)} ${num(rgb.b)}\nd ${num(alpha)}\nillum 2\n`)
 if(texture)mtl.push('map_Kd '+texture+'\n')
 }
 const writer=new OBJExporter()
 let block=`# Stadium Studio · meters, Y up\n# ${credits}\nmtllib ${base}.mtl\n`
 let vertices=0,normals=0,uv=0
 let lastYield=performance.now()
 const flush=Effect.fnUntraced(function*(final=false){
 yield* attempt(()=>{
 if(error)throw error
 if(block.length>460000||final){obj.push(strToU8(block),final);block=''}
 })
 if(performance.now()-lastYield>42&&!final){yield* pauseUi;lastYield=performance.now()}
 })
 const position=new Vector3(),normal=new Vector3(),matrix=new Matrix4(),normalMatrix=new Matrix3(),rgb=new Color(),mul=new Color()
 let material=''
 const count=items.reduce((n,i)=>n+(i.mesh instanceof InstancedMesh?i.mesh.count:1)*i.mesh.geometry.getAttribute('position').count,0)
 for(const [j,item] of items.entries()){
 const {mesh,tag}=item
 const g=mesh.geometry
 const pts=g.getAttribute('position'),axes=g.getAttribute('normal'),colors=g.getAttribute('color')
 if(!pts?.count)continue
 const objectName=clean(mesh.name)+'_'+j
 if(tag.map){
 // OBJExporter preserves authored UVs. Remap its local indices into this file.
 const id='map_'+j,filename='textures/'+id+'.png'
 const img=tag.map.image as HTMLCanvasElement
 maps.set(filename,yield* canvasBlob(img));append(id,new Color(0xffffff),1,filename)
 const clone=mesh.clone();clone.name=objectName
 clone.material=mesh.material.clone();clone.material.name=id
 clone.updateMatrixWorld()
 const source=writer.parse(clone)
 block+=source.replace(/^f .+$/gm,line=>line.replace(/(\d+)\/(\d+)\/(\d+)/g,(_,v:string,t:string,n:string)=>[vertices+Number(v),uv+Number(t),normals+Number(n)].join('/')))
 vertices+=pts.count;normals+=axes.count;uv+=g.getAttribute('uv').count;material=id
 clone.material.dispose();yield* flush()
 continue
 }
 block+='o '+objectName+'\n'
 const instanced=mesh instanceof InstancedMesh
 const instances=instanced?mesh.count:1,idx=g.index
 const triangles=idx?.count??pts.count
 for(let i=0;i<instances;i++){
 if(instanced){mesh.getMatrixAt(i,matrix);if(mesh.instanceColor)mesh.getColorAt(i,mul);else mul.set(0xffffff)}
 else{matrix.identity();mul.set(0xffffff)}
 normalMatrix.getNormalMatrix(matrix)
 for(let k=0;k<pts.count;k++){
 position.fromBufferAttribute(pts,k).applyMatrix4(matrix)
 normal.fromBufferAttribute(axes,k).applyNormalMatrix(normalMatrix)
 block+=`v ${num(position.x)} ${num(position.y)} ${num(position.z)}\nvn ${num(normal.x)} ${num(normal.y)} ${num(normal.z)}\n`
 if((k&4095)===4095)yield* flush()
 }
 for(let k=0;k<triangles;k+=3){
 const a=(idx?.getX(k)??k)+1,b=(idx?.getX(k+1)??k+1)+1,c=(idx?.getX(k+2)??k+2)+1
 rgb.fromBufferAttribute(colors,a-1).multiply(mul)
 const id='m_'+rgb.getHexString(SRGBColorSpace)+'_'+Math.round(mesh.material.opacity*100)
 if(id!==material){
 append(id,rgb,mesh.material.opacity)
 block+='usemtl '+id+'\n';material=id
 }
 block+=`f ${vertices+a}//${normals+a} ${vertices+b}//${normals+b} ${vertices+c}//${normals+c}\n`
 if(k%12288===12285)yield* flush()
 }
 vertices+=pts.count;normals+=axes.count
 if(block.length>460000){progress(vertices/count);yield* flush()}
 }
 }
 yield* flush(true)
 const mat=new ZipDeflate(base+'.mtl',{level:3})
 zip.add(mat);mat.push(strToU8(mtl.join('')),true)
 if(credits){const file=new ZipDeflate('CREDITS.txt');zip.add(file);file.push(strToU8(credits),true)}
 for(const [filename,blob] of maps){
 const file=new ZipPassThrough(filename)
 zip.add(file);file.push(new Uint8Array(yield* attemptAsync(()=>blob.arrayBuffer())),true)
 }
 zip.end();done=true
 if(error)return yield* fail(error.message)
 return new Blob(chunks,{type:'application/zip'})
},Effect.scoped)
