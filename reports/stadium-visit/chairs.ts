// Optional close-up used only for the one fitted north balcony in the study.
// The editor keeps its original suite batch and seat accounting.
import {
  Box3, Color, Float32BufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3,
} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {StadiumModel} from '../../src/render/model'
import type {Sample} from '../../src/engine/plan'
import {vec} from '../../src/render/cameras'

export function closeUp(model:StadiumModel, row:Sample[]) {
  // The stock chairs are two boxes in one mesh. Omit only their triangles.
  const fixed=model.items.find(i=>i.tag.part==='north'&&i.tag.name==='Hospitality suites')!.mesh.geometry
  const point=fixed.getAttribute('position'),index=fixed.getIndex()!
  const keep:number[]=[]
  const at=new Vector3()
  const boxes=row.map(s=>new Box3().setFromCenterAndSize(vec(s).add(new Vector3(-.01,.49,0)),new Vector3(.424,.985,.495)))
  for(let i=0;i<index.count;i+=3) {
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)]
    if(!boxes.some(b=>ids.every(j=>b.containsPoint(at.fromBufferAttribute(point,j)))))keep.push(...ids)
  }
  if(index.count-keep.length!==row.length*2*12*3)throw new Error('The fitted chair geometry has changed.')
  fixed.setIndex(keep)
  const parts:RoundedBoxGeometry[]=[]
  function pad(w:number,h:number,d:number,r:number,x:number,y:number,z:number,hex:string,tilt=0){
    const g=new RoundedBoxGeometry(w,h,d,2,r).rotateX(tilt).translate(x,y,z)
    const c=new Color(hex)
    const colors=new Float32Array(g.getAttribute('position').count*3)
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
    g.setAttribute('color',new Float32BufferAttribute(colors,3))
    parts.push(g)
  }
  const frame='#312832',trim='#bb995b',leather='#7b2028',seat='#9b3438'
  pad(.29,.04,.28,.018,0,.02,0,frame)
  pad(.105,.36,.12,.016,0,.20,0,frame)
  pad(.45,.08,.36,.028,0,.38,0,frame)
  pad(.44,.107,.392,.042,0,.453,.005,seat)
  pad(.45,.578,.091,.043,0,.704,-.151,leather,-.095)
  for(let j=0;j<3;j++)pad(.35,.089,.06,.029,0,.55+j*.089,-.083-j*.009,seat,-.095)
  pad(.39,.152,.089,.042,0,.899,-.111,leather,-.095)
  pad(.094,.011,.006,.003,0,.903,-.064,trim)
  for(const sign of [-1,1]){
    pad(.041,.24,.074,.015,sign*.215,.504,-.057,frame)
    pad(.06,.058,.315,.021,sign*.216,.628,.022,frame)
    pad(.049,.012,.211,.005,sign*.216,.657,.031,trim)
  }
  const merged=mergeGeometries(parts)
  parts.forEach(g=>g.dispose())
  const chairs=new InstancedMesh(merged,new MeshStandardMaterial({vertexColors:true,roughness:.61}),row.length)
  row.forEach((s,i)=>chairs.setMatrixAt(i,new Matrix4().makeRotationY(Math.atan2(-s.nx,-s.nz)).setPosition(vec(s))))
  chairs.castShadow=chairs.receiveShadow=true
  const normal=new Color('#ffffff'),highlight=new Color(2.1,1.72,1.18)
  function pointTo(n:number) {
    row.forEach((_,i)=>chairs.setColorAt(i,n===i?highlight:normal))
    chairs.instanceColor!.needsUpdate=true
  }
  pointTo(-1)
  return {chairs,pointTo}
}
