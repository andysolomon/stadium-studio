import {Box3,Group,Mesh,MeshBasicMaterial,PlaneGeometry,Vector3} from 'three'
import {paintCanvas} from '../geometry/canvas'
import type {Item} from './model'
import type {RoomVisit} from './visit'

/** Contact shadows for the single furnished bay being visited. Work directly
 * from its fitted geometry. The same floor mask works in the cutaway and on
 * foot, with no extra light or shadow pass as the camera moves. */
export function roomShade(room:Pick<RoomVisit,'corners'|'floor'>,items:Item[]){
 const box=new Box3().setFromPoints(room.corners).expandByScalar(1.5)
 const center=box.getCenter(new Vector3()),{x:w,z:d}=box.getSize(new Vector3())
 const scale=Math.min(60,1024/Math.max(w,d)),width=Math.ceil(w*scale),height=Math.ceil(d*scale)
 const floor=document.createElement('canvas'),objects=document.createElement('canvas')
 for(const sheet of [floor,objects]){sheet.width=width;sheet.height=height}
 const base=floor.getContext('2d')!,mask=objects.getContext('2d')!
 mask.lineWidth=Math.max(1,scale*.038)
 for(const {tag,mesh} of items){
  if(tag.finish==='lamp'||tag.finish==='graphic'||tag.finish==='glass'||tag.map)continue
  const g=mesh.geometry,p=g.getAttribute('position'),index=g.index
  const id=(i:number)=>index?index.getX(i):i
  const x=(i:number)=>(p.getX(i)-box.min.x)*scale,z=(i:number)=>(p.getZ(i)-box.min.z)*scale
  for(let i=0,n=index?.count??p.count;i<n;i+=3){
   const a=id(i),b=id(i+1),c=id(i+2)
   if(Math.max(x(a),x(b),x(c))<0||Math.min(x(a),x(b),x(c))>width||
      Math.max(z(a),z(b),z(c))<0||Math.min(z(a),z(b),z(c))>height)continue
   const lo=Math.min(p.getY(a),p.getY(b),p.getY(c))-room.floor
   const hi=Math.max(p.getY(a),p.getY(b),p.getY(c))-room.floor
   if(lo>1.15||hi<-.01)continue
   const ctx=hi<=.015?base:mask
   if(ctx===mask&&hi<.04)continue
   ctx.beginPath()
   ctx.moveTo(x(a),z(a));ctx.lineTo(x(b),z(b));ctx.lineTo(x(c),z(c));ctx.closePath()
   ctx.fill();ctx.stroke()
  }
 }
 const group=new Group(),plane=new PlaneGeometry(w,d).rotateX(-Math.PI/2)
 function layer(source:HTMLCanvasElement,y:number,amounts:number[][]){
  const map=paintCanvas(width,height,c=>{
   // Drawing outside the canvas leaves just the soft shadow on the sheet.
   c.shadowColor='#1b1009';c.shadowOffsetX=width*2
   for(const [radius,opacity,offset] of amounts){
    c.shadowBlur=radius*scale;c.globalAlpha=opacity;c.shadowOffsetY=offset*scale
    c.drawImage(source,-width*2,0)
   }
  })
  const m=new Mesh(plane,new MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  m.position.copy(center).setY(room.floor+y);group.add(m)
  return m
 }
 const contact=layer(objects,.021,[[.34,.4,.085],[.105,.26,.02]])
 const drop=layer(floor,-.31,[[.79,.34,.25],[.23,.23,.08]])
 return {group,drop,dispose(){
  group.removeFromParent();plane.dispose()
  for(const layer of [contact,drop]){layer.material.map?.dispose();layer.material.dispose()}
 }}
}
