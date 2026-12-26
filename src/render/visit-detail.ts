import {
 BackSide,Color,Float32BufferAttribute,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,
 Plane,PlaneGeometry,Raycaster,ShaderMaterial,TorusGeometry,Vector3,type BufferGeometry,type Camera,type Scene,
 type Material,type Texture,type Vector2,type WebGLRenderer,
} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Editor} from '../app/store'
import {accentLight} from '../geometry/concourse'
import {skinMap,skinSize} from '../geometry/skins'
import type {V} from '../geometry/surface'
import type {Lighting} from './lighting'
import type {StadiumModel} from './model'
import {onSite,type CloseUp,type Standing} from './close-up'
import type {Balcony,RoomVisit} from './visit'
import {meets} from './walker'
import {vec} from './cameras'
import {roomShade} from './room-shade'
import {suiteDetail} from './suite-detail'

/** Geometry shared by all fitted chairs in one close-up. The pivot is the
 * original slab position. Keep the armrests inside the fitted seat width. */
function upholstery(brand:string){
 const pieces:BufferGeometry[]=[]
 const paint=(g:BufferGeometry,c:Color)=>{
  const colors=new Float32Array(g.getAttribute('position').count*3)
  for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  pieces.push(g)
 }
 function pad(w:number,h:number,d:number,r:number,x:number,y:number,z:number,c:Color,tilt=0){
  paint(new RoundedBoxGeometry(w,h,d,1,r).rotateX(tilt).translate(x,y,z),c)
 }
 const frame=new Color('#292830'),brass=new Color('#d1ad73')
 const fabric=new Color(brand).lerp(new Color('#51484a'),.14)
 const edge=fabric.clone().multiplyScalar(.68)
 pad(.29,.04,.28,.018,0,.02,0,frame)
 pad(.105,.36,.12,.016,0,.20,0,frame)
 pad(.45,.08,.36,.028,0,.38,0,frame)
 pad(.44,.107,.392,.042,0,.453,.005,fabric)
 pad(.45,.578,.091,.043,0,.704,-.151,edge,-.095)
 for(let j=0;j<3;j++)pad(.35,.089,.06,.029,0,.55+j*.089,-.083-j*.009,fabric,-.095)
 pad(.39,.152,.089,.042,0,.899,-.111,fabric,-.095)
 pad(.094,.011,.006,.003,0,.903,-.064,brass)
 for(const sign of [-1,1]){
  pad(.041,.24,.074,.015,sign*.209,.504,-.057,frame)
  pad(.062,.058,.315,.021,sign*.211,.628,.022,frame)
  pad(.048,.012,.148,.005,sign*.211,.657,-.016,edge)
 }
 paint(new TorusGeometry(.032,.005,5,20).toNonIndexed().rotateX(Math.PI/2).translate(.202,.658,.124),brass)
 const geometry=mergeGeometries(pieces)
 for(const g of pieces)g.dispose()
 return geometry
}
function footprints(count:number,width:number,depth:number){
 return new InstancedMesh(new PlaneGeometry(width,depth).rotateX(-Math.PI/2).translate(0,.008,0),new ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.07,.04,.025,.56*(1.-smoothstep(.1,.5,length(st-.5))));}',
 }),count)
}
class BalconyDetail{
 group=new Group()
 private chairs:InstancedMesh
 private outline:Mesh
 private shade:InstancedMesh
 private addresses:{suite:number;row:number;chair:number}[]=[]
 private ray=new Raycaster()
 private active=-1
 private interior?:ReturnType<typeof suiteDetail>
 constructor(readonly bay:Balcony,suites:Balcony[],brand:string,private name:string){
  const geometry=upholstery(brand)
  const count=suites.filter(s=>s.part===bay.part).reduce((n,s)=>n+s.rows.flat().length,0)
  const chairs=this.chairs=new InstancedMesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.68}),count)
  const shade=this.shade=footprints(count,.82,.77)
  const m=new Matrix4(),white=new Color('#fff')
  suites.forEach((b,suite)=>{if(b.part===bay.part)b.rows.forEach((row,r)=>row.forEach((s,i)=>{
   const index=this.addresses.length
   chairs.setMatrixAt(index,m.makeRotationY(Math.atan2(-s.nx,-s.nz)).setPosition(vec(s)))
   chairs.setColorAt(index,white)
   shade.setMatrixAt(index,m)
   this.addresses.push({suite,row:r,chair:i})
  }))})
  chairs.castShadow=chairs.receiveShadow=true
  // Expand the chosen shell in camera space so its outline stays legible at a distance.
  const outline=this.outline=new Mesh(geometry,new ShaderMaterial({
   side:BackSide,
   vertexShader:'void main(){ vec4 p=modelViewMatrix*vec4(position,1.); p.xyz+=normalize(normalMatrix*normal)*(-p.z)*.004; gl_Position=projectionMatrix*p; }',
   fragmentShader:'void main(){gl_FragColor=vec4(1.,.85,.47,1.);}',
  }))
  outline.matrixAutoUpdate=false
  this.group.add(chairs,shade,outline)
 }
 select(view:CloseUp,model:StadiumModel){
  const room=view.interior?view.suite:undefined
  if(this.interior?.bay!==room){
   this.interior?.dispose()
   this.interior=room&&suiteDetail(view.layout,room,this.name,model.items)
   if(this.interior)this.group.add(this.interior.group)
  }
  this.interior?.light(view.lit)
  this.shade.visible=!view.cut
  const {chair}=view
  this.outline.visible=!!chair
  const i=chair?this.addresses.findIndex(a=>a.suite===chair.suite&&a.row===chair.row&&a.chair===chair.chair):-1
  if(i===this.active)return
  if(this.active>=0)this.chairs.setColorAt(this.active,new Color('#fff'))
  if(i>=0){
   this.chairs.setColorAt(i,new Color(1.85,1.55,1.34))
   this.chairs.getMatrixAt(i,this.outline.matrix);this.outline.matrixWorldNeedsUpdate=true
  }
  this.active=i;this.chairs.instanceColor!.needsUpdate=true
 }
 pick(model:StadiumModel,camera:Camera,at:Vector2,planes:Plane[]){
  const ray=this.ray
  ray.setFromCamera(at,camera);ray.far=Infinity
  const shown=({point}:{point:Vector3})=>planes.every(p=>p.distanceToPoint(point)>=0)
  const hit=ray.intersectObject(this.chairs,false).find(shown)
  if(hit?.instanceId===undefined)return
  // Never select through an opaque wall or the rail. The chosen bay's
  // upholstery replaces its stock boxes, so no duplicate hit can intercept it.
  ray.far=hit.distance-.002
  for(const item of model.items)if(meets(item)&&item.tag.finish!=='glass'&&ray.intersectObject(item.mesh,false).some(shown))return
  return this.addresses[hit.instanceId]
 }
 dispose(){
  this.interior?.dispose()
  this.chairs.dispose();this.chairs.geometry.dispose();this.shade.dispose();this.shade.geometry.dispose()
  for(const mesh of [this.chairs,this.outline,this.shade])(mesh.material as Material).dispose()
  this.group.removeFromParent()
 }
}

/** What a visit, a tour or a walk adds round the visitor. Only this holds the
 * meshes and paint overrides. No shared material or export batch is edited, and
 * the normal stage style is restored on leaving. */
export class VisitDetail{
 private balcony?:BalconyDetail
 private paving?:Texture
 private feet?:ReturnType<typeof footprints>
 private shade?:ReturnType<typeof roomShade>
 private room?:RoomVisit
 private standing?:Standing
 private floor?:ReturnType<typeof roomShade>
 private paints:Material[]=[]
 private brand=''
 constructor(private scene:Scene,private model:StadiumModel){}
 approach(points:V[]){
  const old=this.feet
  if(old){old.removeFromParent();old.dispose();old.geometry.dispose();old.material.dispose();this.feet=undefined}
  if(!points.length)return
  const shade=this.feet=footprints(points.length,1.16,1.02),m=new Matrix4()
  points.forEach(({x,y,z},i)=>shade.setMatrixAt(i,m.makeTranslation(x,y,z)))
  this.scene.add(shade)
 }
 dress(e:Editor,lights:Lighting,r:WebGLRenderer,view?:CloseUp){
  this.clearPaints()
  const bay=view?.suite,brand=e.project.equipment.brand
  // A studio backdrop is one flat color. Paving would show where the ground ends.
  const paved=onSite(e)&&e.project.site.kind==='Studio'&&!e.project.hidden.includes('site')&&(!!e.visit||lights.sky.visible)
  const ground=lights.ground.material
  if(paved&&!this.paving){
   this.paving=skinMap('paving').clone()
   this.paving.repeat.setScalar(lights.ground.geometry.parameters.width/skinSize.paving)
  }
  const map=paved?this.paving!:null
  if(ground.map!==map){ground.map=map;ground.needsUpdate=true}
  if(paved)ground.color.set('#a7a69f')
  const doll=!!view?.cut
  lights.ground.visible=!doll
  if(this.feet)this.feet.visible=!doll
  if(this.balcony?.bay.part!==bay?.part||brand!==this.brand){
   this.balcony?.dispose();this.balcony=undefined
   this.brand=brand
   if(bay){
    this.balcony=new BalconyDetail(bay,view!.suites,brand,e.project.name)
    this.scene.add(this.balcony.group)
   }
  }
  const room=view?.room
  if(room!==this.room){
   this.shade?.dispose()
   this.room=room;this.shade=room&&roomShade(room,this.model.items.filter(i=>i.tag.visitRoom))
   if(this.shade)this.scene.add(this.shade.group)
  }
  if(doll){
   if(room){
    // Lower the cut just below the ceiling and open the glazed front.
    r.clippingPlanes=[
     new Plane(new Vector3(0,-1,0),room.floor+room.height-.205),
     new Plane(room.inward,-room.inward.dot(room.front)-.24),
    ]
   }else if(bay){
    const {floor,height,ends}=bay.room
    r.clippingPlanes=[
     new Plane(new Vector3(0,-1,0),floor+height-.235),
     ...ends.map(({point,normal})=>new Plane(normal,-normal.dot(point)+.072)),
    ]
   }
   lights.contact.visible=lights.sky.visible=lights.grid.visible=false
   this.scene.background=new Color('#e9e3d7')
   this.scene.fog=null
  }
  if(!room)return
  this.shade!.drop.visible=doll
  for(const {mesh,tag} of this.model.items){
   if(!tag.visitRoom)continue
   if(tag.finish==='glass'||tag.finish==='metal')continue
   const paint=mesh.material.clone()
   if(tag.finish==='lamp'){
    if(!view!.lit)paint.color.set('#49433e')
   }else paint.color.multiply(view!.lit?new Color(...accentLight):new Color(.45,.49,.61))
   mesh.material=paint;this.paints.push(paint)
  }
 }
 update(view:CloseUp){
  this.balcony?.select(view,this.model)
  // Streaming may have completed other concourses since the last change of style.
  if(view.cut){
   const bay=view.suite
   for(const {tag,mesh} of this.model.items){
    if(bay?tag.layer!=='suites'||tag.part!==bay.part:!tag.visitRoom)mesh.visible=false
   }
  }
 }
 /** Ground the furniture of a club or shop someone has walked into, once it is drawn. */
 stand(at?:Standing){
  if(at===this.standing&&(!at||this.floor))return
  this.floor?.dispose();this.floor=undefined;this.standing=at
  const items=at?this.model.items.filter(({tag})=>tag.closeRoom&&tag.part+':'+tag.level===at.deck):[]
  if(!at||!items.length)return
  this.floor=roomShade(at.view,items)
  this.floor.drop.visible=false
  this.scene.add(this.floor.group)
 }
 pick(camera:Camera,at:Vector2,planes:Plane[]=[]){return this.balcony?.pick(this.model,camera,at,planes)}
 private clearPaints(){for(const p of this.paints)p.dispose();this.paints=[]}
 dispose(){this.approach([]);this.stand();this.shade?.dispose();this.paving?.dispose();this.clearPaints();this.balcony?.dispose();this.balcony=undefined}
}
