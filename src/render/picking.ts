import {DoubleSide,Group,InstancedMesh,Mesh,MeshBasicMaterial,Raycaster,Vector2,Vector3,type Camera,type Plane} from 'three'
import {findDeck,seatByInstance,type Deck,type Layout,type SeatAddress} from '../engine/layout'
import {atDistance,sample,shifted} from '../engine/plan'
import {isSide,targetInfo,type Project,type Target} from '../model/project'
import type {Filter,Pick} from '../app/store'
import {Sweep} from '../geometry/surface'
import {tierLift} from '../geometry/types'
import type {Item,StadiumModel} from './model'
import {relates} from './appearance'

function seatPick(p:Project,l:Layout,d:Deck,id:number):Pick|undefined{
 const s=seatByInstance(p,l,d,id)
 return s?{target:d.key,section:s.section,seat:{part:d.part,level:d.level,row:s.row,index:s.number}}:undefined
}
export function pickAt(m:StadiumModel,p:Project,l:Layout,camera:Camera,position:Vector2,filter:Filter,planes:Plane[],hover=false,visibleOnly=false):Pick|undefined{
 if(filter==='Stadium')return{target:'root'}
 const ray=new Raycaster()
 ray.setFromCamera(position,camera)
 const byObject=new Map(m.items.map(v=>[v.mesh.uuid,v]))
 const seating=['Seat','Section','Tier'].includes(filter)
 const objects=m.items.filter(item=>{
 const {tag,mesh}=item
 if(!mesh.visible||mesh instanceof InstancedMesh||tag.layer==='site')return false
 if(seating)return tag.name==='Stepped deck'
 if(filter==='Stand')return tag.part&&isSide(tag.part)&&!['structure','facade','roof'].includes(tag.layer)
 if(hover&&['metal','lamp','graphic'].includes(tag.finish))return false
 return true
 }).map(i=>i.mesh)
 const hit=ray.intersectObjects(objects,false).find(h=>planes.every(pl=>pl.distanceToPoint(h.point)>=0))
 const item=hit&&byObject.get(hit.object.uuid)
 if(!hit||!item)return
 const {tag}=item
 if(filter==='Stand'&&tag.part)return{target:tag.part}
 const deck=findDeck(l,tag.target)
 if(!deck||hover||!['Seat','Section'].includes(filter))return{target:tag.target}
 const chairs=m.items.find(i=>i.table&&i.tag.target===deck.key)
 if(!chairs?.table||!chairs.mesh.visible)return{target:tag.target}
 const chair=ray.intersectObject(chairs.mesh,false).find(h=>h.instanceId!==undefined&&planes.every(pl=>pl.distanceToPoint(h.point)>=0))
 if(visibleOnly){
  // The normal editor picker deliberately reaches through the shell. A visitor
  // should only be able to sit where the chair or its tread is in sight.
  ray.far=(chair?.distance??hit.distance)-.002
  for(const {mesh,tag} of m.items){
   if(!mesh.visible||mesh instanceof InstancedMesh||tag.finish==='glass'||mesh.material.opacity<.5)continue
   if(ray.intersectObject(mesh,false).length)return
  }
 }
 let id=chair?.instanceId
 // When the ray falls in the gap between shells, snap only to a nearby seat on the same deck.
 if(id===undefined){
 const {matrices,count}=chairs.table
 let dist=1.05
 const query=hit.point.clone();query.y-=chairs.mesh.position.y
 for(let j=0;j<count;j++){
 const i=j*16
 const sq=(query.x-matrices[i+12])**2+(query.y-matrices[i+13])**2+(query.z-matrices[i+14])**2
 if(sq<dist){dist=sq;id=j}
 }
 }
 const result=id!==undefined?seatPick(p,l,deck,id):undefined
 if(filter==='Seat'&&result)return result
 return{target:tag.target,section:result?.section}
}
export function clearGroup(g:Group){
 for(const child of [...g.children]){
 if(child instanceof Mesh){
 if(!child.userData.borrowed)child.geometry.dispose()
 child.material.dispose()
 }
 g.remove(child)
 }
}
function drawTier(l:Layout,d:Deck,g:Group,position:number,hover:boolean,dark:boolean,section?:number,seat?:SeatAddress){
 const s=new Sweep(l.plan,d.part),outline=new Sweep(l.plan,d.part)
 const color=dark?'#ffbd32':'#b64612'
 const step=hover?.18:.265
 const count=d.config.sections
 const edge=(k:number)=>section===undefined?k:(section+k)/count
 const from=edge(0),to=edge(1)
 for(const r of d.rows){
 const y=shifted(r.front,0,.52),top=shifted(r.back,0,.52)
 let a=from
 for(const h of [...r.holes].sort((a,b)=>a.start-b.start)){
 if(h.kind!=='portal'&&h.kind!=='cut'&&h.kind!=='players'||h.kind!=='cut'&&section!==undefined&&h.section!==section)continue
 const b=atDistance(r.path,h.start)
 s.band(y,top,color,a,Math.min(to,b))
 a=Math.max(from,atDistance(r.path,h.end))
 }
 s.band(y,top,color,a,to)
 }
 const a=shifted(d.front,0,.88),b=shifted(d.back,0,.9)
 outline.trim(a,step*1.55,.34,color,from,to)
 outline.trim(b,step*1.55,.34,color,from,to)
 for(const u of [from,to])outline.beam(sample(l.plan,d.part,u,a),sample(l.plan,d.part,u,b),step*1.5,step*1.5,color)
 if(seat&&seat.level===d.level&&seat.part===d.part){
 const r=d.rows[seat.row],span=r?.spans.find(v=>seat.index>=v.first&&seat.index<v.first+v.count)
 if(span){
 const center=atDistance(r.path,span.seatOffset+(seat.index-span.first)*d.config.spacing)
 outline.box(outline.at(center,shifted(r.mid,0,.67)),.72,1.4,.72,color)
 }
 }
 const tint=new Mesh(s.finish(),new MeshBasicMaterial({side:DoubleSide,transparent:true,toneMapped:false,opacity:hover?.115:.32,color,depthWrite:false,forceSinglePass:true}))
 const edgeMesh=new Mesh(outline.finish(),new MeshBasicMaterial({side:DoubleSide,color,toneMapped:false,transparent:true,opacity:hover?.7:1,depthWrite:false}))
 for(const mesh of [tint,edgeMesh]){mesh.position.y=position;mesh.renderOrder=6;g.add(mesh)}
}
export function highlight(g:Group,l:Layout,m:StadiumModel,targets:Target[],lift:number,dark:boolean,hover=false,section?:number,seat?:SeatAddress){
 clearGroup(g)
 for(const target of targets){
 const {part,tier}=targetInfo(target)
 if(part){
 const decks=l.decks.filter(d=>d.part===part&&(tier===null||d.level===tier))
 for(const d of decks){
 const shown=m.items.find(i=>i.tag.target===d.key&&i.mesh.visible)
 if(shown)drawTier(l,d,g,shown.mesh.position.y??lift*tierLift(d.level),hover,dark,section,seat)
 }
 continue
 }
 if(['root','site','concourse','seats','crowd','stands','corners','structure'].includes(target))continue
 const items=m.items.filter(i=>i.mesh.visible&&i.tag.layer===target&&!(i.mesh instanceof InstancedMesh))
 for(const i of items){
 if(i.tag.map&&target!=='pitch')continue
 const mesh=new Mesh(i.mesh.geometry,new MeshBasicMaterial({side:DoubleSide,transparent:true,opacity:hover?.15:.21,depthWrite:false,color:dark?'#ffb529':'#bd581e',toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
 mesh.userData.borrowed=true;mesh.renderOrder=7;mesh.position.copy(i.mesh.position);g.add(mesh)
 }
 }
}
export function boundsFor(items:Item[],selection:Target[]){
 const available=items.filter(i=>i.mesh.visible&&i.tag.layer!=='site'&&selection.some(t=>relates(i.tag,t)))
 const points=available.map(i=>{
 const sphere=i.mesh instanceof InstancedMesh?i.mesh.boundingSphere:i.mesh.geometry.boundingSphere
 if(!sphere)return
 const center=sphere.center.clone().add(i.mesh.position)
 return{center,r:sphere.radius}
 }).filter((s):s is {center:Vector3;r:number}=>!!s)
 const center=points.reduce((v,p)=>v.add(p.center),new Vector3()).divideScalar(Math.max(1,points.length))
 const radius=points.reduce((n,p)=>Math.max(n,p.r+center.distanceTo(p.center)),0)
 return{center,radius}
}
