import {BoxGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,PlaneGeometry,PointLight} from 'three'
import type {Layout} from '../engine/layout'
import {sample} from '../engine/plan'
import {paintCanvas} from '../geometry/canvas'
import {skinMap,skinSize} from '../geometry/skins'
import {Surface,V} from '../geometry/surface'
import type {Item} from './model'
import {roomShade} from './room-shade'
import type {Balcony} from './visit'

/** A print of this venue's seating plan. The highlighted stand and dot mark
 * the actual suite. Each partition follows its own pair of survey points. */
function framedPlan(l:Layout,bay:Balcony,name:string){
 const {room}=bay,wall=room.ends[1]
 const width=Math.min(2.16,wall.away.length()*.46,(room.height-.6)*1.5),height=width/1.5
 const print=paintCanvas(900,600,c=>{
  c.fillStyle='#efe0c3';c.fillRect(0,0,900,600)
  c.fillStyle='#173032';c.fillRect(26,26,848,548)
  const scale=201/l.radius
  c.lineWidth=3
  for(const zone of l.zones){
   if(!zone.decks.some(d=>d.count))continue
   const here=zone.part===bay.part
   c.strokeStyle=here?'#ffcb80':'#b5cfc5'
   for(let j=0;j<=7;j++){
    c.beginPath()
    for(let i=0;i<=24;i++){
     const a=sample(l.plan,zone.part,i/24,zone.front),b=sample(l.plan,zone.part,i/24,zone.back)
     c.lineTo(450-scale*(a.z+(b.z-a.z)*j/7),240+scale*(a.x+(b.x-a.x)*j/7))
    }
    c.stroke()
   }
  }
  c.fillStyle='#ffcb80';c.beginPath();c.arc(450-room.front.z*scale,240+room.front.x*scale,10,0,Math.PI*2);c.fill()
  c.fillStyle='#fff4de';c.textAlign='center';c.font='600 49px Plex, sans-serif'
  c.fillText(name,450,489,786)
  c.fillStyle='#ffcb80';c.font='400 26px Plex, sans-serif'
  c.fillText(bay.title.toUpperCase(),450,535,784)
 })
 const frame=new Mesh(new BoxGeometry(width+.08,height+.08,.06),new MeshStandardMaterial({color:'#7d4b2d'}))
 frame.position.copy(wall.point).addScaledVector(wall.away,.43).addScaledVector(wall.normal,.11)
 frame.position.y+=Math.min(1.62,room.height/2+.16)
 frame.rotation.y=Math.atan2(wall.normal.x,wall.normal.z)
 const picture=new Mesh(new PlaneGeometry(width,height),new MeshStandardMaterial({map:print,roughness:.82}))
 picture.position.z=.032;frame.add(picture)
 return frame
}

/** A thin finish inside the two surveyed partitions, with seams at true
 * scale. The slab remains the walk surface and the boundary of the room. */
function finishes({room}:Balcony){
 const group=new Group(),floor=new PlaneGeometry(1,1)
 const floorMap=skinMap('boards').clone(),trimMap=skinMap('timber').clone()
 const stone=new MeshStandardMaterial({map:floorMap,color:'#c49c76',roughness:.83,side:DoubleSide})
 const timber=new MeshStandardMaterial({map:trimMap,color:'#826044',roughness:.65})
 const brass=new MeshStandardMaterial({color:'#c69d60',metalness:.6,roughness:.33})
 const edges=room.ends.map(({point,away,normal},i)=>{
  const d=away.length(),axis=away.clone().normalize(),start=point.clone().addScaledVector(normal,.069)
  const a=start.clone().addScaledVector(axis,.11),b=start.clone().addScaledVector(axis,d-.13)
  floor.getAttribute('position').setXYZ(i,a.x,room.floor+.006,a.z)
  floor.getAttribute('position').setXYZ(i+2,b.x,room.floor+.006,b.z)
  for(const rail of [false,true]){
   const panel=new Mesh(new BoxGeometry(d-.24,rail?.024:.78,rail?.042:.027),rail?brass:timber)
   panel.position.copy(a).lerp(b,.5).addScaledVector(normal,.013)
   panel.position.y+=rail?.79:.39
   panel.rotation.y=Math.atan2(normal.x,normal.z)
   group.add(panel)
  }
  return {a,b}
 })
 const depth=edges[0].a.distanceTo(edges[0].b)
 floorMap.repeat.set(edges[0].a.distanceTo(edges[1].a)/skinSize.boards,depth/skinSize.boards)
 trimMap.repeat.set(depth/skinSize.timber,.78/skinSize.timber)
 floor.computeVertexNormals()
 group.add(new Mesh(floor,stone))
 return {group,dispose(){
  group.traverse(m=>{if(m instanceof Mesh)m.geometry.dispose()})
  floorMap.dispose();trimMap.dispose();timber.dispose();brass.dispose();stone.dispose()
 }}
}

/** Small brass lamps stand on the counter, with a short falloff onto the
 * place settings. Only the room in view needs lights or a framed print. */
export function suiteDetail(l:Layout,bay:Balcony,name:string,items:Item[]){
 const group=new Group(),lights:PointLight[]=[]
 const frame=framedPlan(l,bay,name)
 const surfaces=finishes(bay)
 const shadow=roomShade(bay.room,items.filter(({tag})=>tag.layer==='suites'&&tag.part===bay.part))
 shadow.drop.visible=false
 group.add(frame,surfaces.group,shadow.group)
 const foot=new Surface(),shade=new Surface()
 const gold='#c49655'
 foot.rod(V(0,0,0),V(0,.024,0),.091,gold,24,.08)
 foot.rod(V(0,.023,0),V(0,.291,0),.013,gold,12,.009)
 foot.rod(V(0,.243,0),V(0,.25,0),.122,gold,24)
 foot.rod(V(0,.406,0),V(0,.418,0),.078,gold,24,.07)
 shade.rod(V(0,.25,0),V(0,.406,0),.122,'#fff6de',24,.078)
 const brass=new MeshStandardMaterial({vertexColors:true,metalness:.64,roughness:.32})
 const linen=new MeshBasicMaterial({vertexColors:true,toneMapped:false})
 const base=foot.finish(),cap=shade.finish()
 for(const position of bay.room.lamps){
  const lamp=new Group(),light=new PointLight('#ffbc74',0,2.6)
  lamp.position.copy(position)
  light.position.y=.32
  lamp.add(new Mesh(base,brass),new Mesh(cap,linen),light)
  group.add(lamp);lights.push(light)
 }
 return {bay,group,
  light(on:boolean){
   linen.color.set(on?'#fff1b7':'#908578')
   for(const light of lights)light.intensity=on?2.15:0
  },
  dispose(){
   group.removeFromParent()
   surfaces.dispose();shadow.dispose()
   base.dispose();cap.dispose();brass.dispose();linen.dispose()
   frame.traverse(m=>{if(m instanceof Mesh){m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}})
  },
 }
}
