import {Color,DoubleSide,MeshBasicMaterial,MeshStandardMaterial,type Texture} from 'three'
import type {Batch,Finish} from '../geometry/types'
import {type Layer,type Project,type VisualMode,isCorner,isSide,tierKey,type Target} from '../model/project'
import {findDeck,type Layout} from '../engine/layout'

export type Paint=MeshBasicMaterial|MeshStandardMaterial
export type Tag=Batch & {finish:Finish;name:string;map?:Texture;lent?:boolean}
const idColors:Record<Layer,string>={
 stands:'#b27553',corners:'#c3915a',pitch:'#66a977',roof:'#f2df9d',crowd:'#c35977',seats:'#3984b9',suites:'#8e6bb9',concourse:'#cfcbd9',equipment:'#ac4a5f',facade:'#4aa59f',lighting:'#e9b761',site:'#708988',structure:'#657384'
}
export const isNight=(p:Project)=>['Night','Arena'].includes(p.lighting.preset)
export const isTier=(m:Tag)=>m.part!==undefined&&m.level!==undefined&&['stands','corners','seats','crowd','structure','concourse'].includes(m.layer)
export function relates(m:Tag,t:Target){
 if(t==='root'||m.target===t||m.layer===t||m.part===t)return true
 if(isTier(m)&&tierKey(m.part!,m.level!)===t)return true
 if(t==='stands')return !!m.part&&isSide(m.part)&&m.layer!=='roof'
 return t==='corners'&&!!m.part&&isCorner(m.part)
}
export function visible(tag:Tag,p:Project,mode:VisualMode,isolate:Target[]){
 if(isolate.length&&!isolate.some(t=>relates(tag,t)))return false
 if(p.hidden.some(t=>relates(tag,t as Target)))return false
 if(mode==='Structure'&&!['structure','stands','corners','concourse'].includes(tag.layer)&&!(tag.layer==='roof'&&tag.finish==='metal'))return false
 if(['Capacity','Sightlines'].includes(mode)&&['roof','facade','crowd','equipment','lighting'].includes(tag.layer))return false
 return true
}
export function intensity(l:Layout,tag:Tag,sightline:boolean){
 const deck=tag.part&&tag.level!==undefined?findDeck(l,tierKey(tag.part,tag.level)):undefined
 if(!deck)return '#c9c5ba'
 const f=sightline?Math.min(1,Math.max(0,(deck.minC+20)/150)):deck.count/Math.max(1,...l.decks.map(d=>d.count))
 return '#'+new Color().setHSL(sightline?.36*f:.56-.54*f,.72,.45).getHexString()
}
/** Share programs and untextured materials, with a separate owner for every uploaded map. */
export class Materials{
 pool=new Map<string,Paint>()
 textured=new Map<Texture,Map<Finish,Paint>>()
 private tableMaps=new Map<Texture,Paint>()
 maquette(tag:Tag,level:number){
 const {layer,finish,map}=tag
 if(finish==='field'&&map){
 const known=this.tableMaps.get(map)
 if(known)return known
 const turf=new MeshStandardMaterial({map,roughness:.95,color:'#c4bba3',emissive:'#b9ad90',emissiveIntensity:.45,side:DoubleSide})
 this.tableMaps.set(map,turf)
 return turf
 }
 const selected=tag.level===level
 const tone=layer==='seats'?(selected?'#c36032':'#f5ece0'):
 layer==='pitch'?(finish==='metal'?'#f3eee1':'#9b9b72'):
 layer==='roof'?(finish==='metal'?'#c3b6a6':'#e3ded6'):
 layer==='structure'?(tag.level!==undefined?'#d6c6b2':'#ede1cf'):
 finish==='metal'?'#e0d8cb':selected?'#e0c7ad':'#eae0d3'
 const key='table '+tone
 let mat=this.pool.get(key)
 if(!mat){
 mat=new MeshStandardMaterial({color:tone,side:DoubleSide,roughness:.76,metalness:layer==='roof'?.13:.025})
 mat.name=key
 this.pool.set(key,mat)
 }
 return mat
 }
 get(m:Tag,p:Project,l:Layout,mode:VisualMode){
 const {finish,layer,map}=m
 const outside=['facade','roof'].includes(layer)
 const transparent=mode==='Transparent'&&outside
 const wire=mode==='Wireframe'
 const flat=mode==='White model'||mode==='Clay'||mode==='Structure'||mode==='Material ID'||mode==='Capacity'||mode==='Sightlines'||wire
 const night=isNight(p)
 const useMap=map&&!flat
 const worn=useMap&&this.textured.get(map)?.get(finish)
 if(worn)return worn
 const glass=finish==='glass',lamp=finish==='lamp',graphic=finish==='graphic',fabric=finish==='fabric'
 const fixed=mode==='Material ID'?idColors[layer]:mode==='Clay'?'#bc825d':mode==='Capacity'||mode==='Sightlines'?intensity(l,m,mode==='Sightlines'):wire?'#596e74':glass?'#a5aca9':layer==='pitch'?'#b5baaa':'#f2eee4'
 const col=flat?fixed:'#ffffff'
 const glassLayer=glass||finish==='window'?layer:''
 const lit=night?1:p.lighting.preset==='Sunset'?.42:p.lighting.preset==='Golden hour'?.15:0
 const id=[mode,finish,col,transparent,glassLayer,lamp||glass||finish==='window'?lit:0].join(':')
 let mat=this.pool.get(id)
 if(!mat||useMap){
 const opacity=transparent?.19:flat?1:glass?(layer==='suites'?.215:layer==='facade'?.65:.48):finish==='roof'?p.roof.opacity:1
 const painted=graphic||lamp||finish==='interior'
 const opts={color:col,vertexColors:!flat,transparent:opacity<1,opacity,depthWrite:opacity>=1,side:DoubleSide,map:useMap?map:null,wireframe:wire,forceSinglePass:true}
 if((painted&&!flat)||wire){
 mat=new MeshBasicMaterial({...opts,toneMapped:false})
 if(night&&lamp)mat.color.multiplyScalar(1.4)
 }else{
 const metal=finish==='metal',skin=finish==='facade'
 const glow=flat?0:finish==='window'?.83:glass&&layer==='suites'?.62:glass&&layer==='facade'?.072:0
 const roughness=flat?.8:glass?.21:metal?.44:skin?p.facade.roughness:finish==='roof'?.42:finish==='water'?.22:fabric?.93:.75
 const metalness=flat?.01:glass?.28:metal?.42:skin?p.facade.metalness:finish==='roof'?.16:.02
 mat=new MeshStandardMaterial({...opts,roughness,metalness,alphaTest:finish==='field'?.25:0,envMapIntensity:glass?.75:metal?.57:.33,emissive:glow?'#ffb769':'#000000',emissiveIntensity:lit*glow})
 }
 mat.name=flat?mode+' '+layer:finish
 if(useMap)this.textured.set(map,(this.textured.get(map)??new Map<Finish,Paint>()).set(finish,mat));else this.pool.set(id,mat)
 }
 return mat
 }
 update(p:Project){
 for(const mat of this.pool.values()){
 if(!(mat instanceof MeshStandardMaterial))continue
 if(mat.name==='facade'){mat.roughness=p.facade.roughness;mat.metalness=p.facade.metalness}
 if(mat.name==='roof'&&mat.opacity!==.19){const next=p.roof.opacity<1;mat.opacity=p.roof.opacity;if(mat.transparent!==next){mat.transparent=next;mat.needsUpdate=true}mat.depthWrite=!next}
 }
 }
 release(tex?:Texture){
 if(!tex)return
 this.tableMaps.get(tex)?.dispose();this.tableMaps.delete(tex)
 this.textured.get(tex)?.forEach(m=>m.dispose());this.textured.delete(tex);tex.dispose()
 }
 dispose(){this.pool.forEach(m=>m.dispose());this.pool.clear();for(const tex of new Set([...this.textured.keys(),...this.tableMaps.keys()]))this.release(tex)}
}
