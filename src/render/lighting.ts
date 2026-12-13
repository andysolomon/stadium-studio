import {survey} from '../survey/rings'
import {ACESFilmicToneMapping,BackSide,Color,DirectionalLight,Fog,GridHelper,HemisphereLight,Mesh,MeshBasicMaterial,MeshStandardMaterial,PCFShadowMap,PlaneGeometry,PMREMGenerator,PointLight,Scene,ShaderMaterial,SphereGeometry,SRGBColorSpace,Vector3,type WebGLRenderer,type WebGLRenderTarget} from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {type Project,isCorner} from '../model/project'
import {flat,sample} from '../engine/plan'
import type {Layout} from '../engine/layout'
import type {Detail} from '../geometry/types'
import {paintCanvas} from '../geometry/textures'

type Sky={sky:string;haze:string;sun:string;hemi:string;power:number;ambient:number;alt:number;exposure:number}
export const moods:Record<Project['lighting']['preset'],Sky>={
 Studio:{sky:'#b7c8db',haze:'#ece7de',sun:'#fff6e4',hemi:'#f5f8ff',power:2.75,ambient:1.09,alt:1.05,exposure:.91},
 Daylight:{sky:'#5796cf',haze:'#ebf1f0',sun:'#fff3d8',hemi:'#d3e7ff',power:3.4,ambient:1.83,alt:1.75,exposure:.99},
 Overcast:{sky:'#94acbf',haze:'#e0e4e4',sun:'#f7f9ff',hemi:'#e4ebfe',power:.8,ambient:2.9,alt:1.35,exposure:1.12},
 'Golden hour':{sky:'#7eacc9',haze:'#ffe0b2',sun:'#ffbe77',hemi:'#cbdfff',power:4.25,ambient:1.73,alt:.53,exposure:1.13},
 Sunset:{sky:'#585478',haze:'#ffa466',sun:'#ff8e46',hemi:'#d5d9ff',power:4.6,ambient:1.14,alt:.29,exposure:1.34},
 Night:{sky:'#07112b',haze:'#324266',sun:'#95b9ff',hemi:'#9eadde',power:.45,ambient:.94,alt:1.1,exposure:1.26},
 Arena:{sky:'#171929',haze:'#3c4861',sun:'#bed2eb',hemi:'#dde4ff',power:.38,ambient:1.24,alt:1.6,exposure:1.25},
 Gallery:{sky:'#ccd1d1',haze:'#fcf7ef',sun:'#fff8ed',hemi:'#faf7ee',power:2.13,ambient:2.1,alt:1.28,exposure:1.03}
}
const groundY=-.675
export class Lighting{
 sun=new DirectionalLight()
 ambient=new HemisphereLight()
 fill=new DirectionalLight()
 ground=new Mesh(new PlaneGeometry(16000,16000),new MeshStandardMaterial({roughness:.97}))
 sky=new Mesh(new SphereGeometry(4800,40,24),new ShaderMaterial({
 side:BackSide,depthWrite:false,
 uniforms:{upColor:{value:new Color()},haze:{value:new Color()},sun:{value:new Color()},direction:{value:new Vector3()},strength:{value:.7}},
 vertexShader:`varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
 fragmentShader:`varying vec3 ray;
 uniform vec3 upColor, haze, sun, direction;
 uniform float strength;
 void main(){
 vec3 d=normalize(ray);
 float f=smoothstep(-.165,.46,d.y);
 float h=max(0., dot(d,direction));
 vec3 c=mix(haze,upColor,f)+sun*strength*(pow(h,9.)*.32+pow(h,300.)*.63+smoothstep(.99984,.99993,h)*2.);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`
 }))
 grid=new GridHelper(1600,160,'#6d7671','#8b9189')
 lamps=Array.from({length:4},()=>new PointLight('#fff2d6',0,165,2))
 contact=new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,color:0x210f06,opacity:.52}))
 private env?:WebGLRenderTarget
 private lastFoot=''
 constructor(private scene:Scene,private renderer:WebGLRenderer){
 renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping
 renderer.shadowMap.type=PCFShadowMap;renderer.shadowMap.autoUpdate=false
 this.sky.renderOrder=-1000;this.sky.frustumCulled=false
 this.ground.rotation.x=-Math.PI/2;this.ground.position.y=groundY;this.ground.receiveShadow=true
 this.contact.rotation.x=-Math.PI/2;this.contact.position.y=groundY+.045;this.contact.renderOrder=-10
 this.grid.position.y=groundY+.027
 this.grid.material.transparent=true;this.grid.material.opacity=.245;this.grid.material.depthWrite=false
 this.sun.shadow.bias=-.00026;this.sun.shadow.normalBias=.186;this.sun.shadow.radius=2.4
 scene.add(this.ground,this.contact,this.sky,this.grid,this.ambient,this.fill,this.sun,this.sun.target,...this.lamps)
 }
 environment(){
 if(this.env)return
 const r=new RoomEnvironment(),g=new PMREMGenerator(this.renderer)
 this.env=g.fromScene(r,.06,.1,60,{size:128})
 this.scene.environment=this.env.texture
 g.dispose();r.dispose()
 }
 update(p:Project,l:Layout,dark:boolean,grid:boolean,q:Detail,isSite:boolean,lift=0,table=false){
 const r=this.renderer,lighting=p.lighting
 const m=moods[lighting.preset]
 const studio=(lighting.preset==='Studio'||lighting.preset==='Gallery')&&!isSite
 const night=['Night','Arena'].includes(lighting.preset)
 const sun=lighting.sun*Math.PI/180
 const rad=l.radius,reach=rad*1.47+lift
 const center=Math.max(1,(l.height+lift)*.29),v=new Vector3(Math.cos(sun),m.alt,Math.sin(sun)).normalize()
 this.sun.position.copy(v).multiplyScalar(reach*2.7);this.sun.position.y+=center
 this.sun.target.position.set(0,center,0);this.sun.color.set(m.sun);this.sun.intensity=m.power
 this.ambient.color.set(m.hemi);this.ambient.groundColor.set(night?'#787494':'#c1b7a9');this.ambient.intensity=m.ambient
 this.fill.position.set(-.57,.67,-.93);this.fill.color.set('#dbe9ff');this.fill.intensity=night?.1:.32
 r.toneMappingExposure=lighting.exposure*m.exposure
 this.scene.environmentIntensity=night?.013:.043
 this.sun.castShadow=r.shadowMap.enabled=lighting.shadows&&q>0
 const dim=q===2?3072:2048
 const shadow=this.sun.shadow
 if(shadow.mapSize.width!==dim){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(dim,dim)}
 Object.assign(shadow.camera,{near:.2,far:reach*6,left:-reach,right:reach,bottom:-reach,top:reach});shadow.camera.updateProjectionMatrix()
 r.shadowMap.needsUpdate=true
 this.sun.shadow.intensity=studio?(table?.5:.59):.81
 this.grid.visible=grid&&!isSite;this.grid.material.opacity=dark?.18:.36
 this.sky.visible=!studio
 const u=this.sky.material.uniforms
 u.upColor.value.set(m.sky);u.haze.value.set(m.haze);u.sun.value.set(m.sun);u.direction.value.copy(v);u.strength.value=night?.12:1
 const ground=studio?(dark?'#2d3036':table?'#ebe2d6':'#dfd8cc'):isSite?'#aba99e':'#81877e'
 this.ground.material.color.set(ground)
 // Floating decks would throw overlapping rings across the table and its labels.
 this.ground.receiveShadow=(!studio||!dark)&&!(table&&lift>0)
 this.scene.background=new Color(studio?ground:m.haze)
 this.scene.fog=studio?null:new Fog(m.haze,isSite?Math.max(420,rad*4.3):rad*3.9,isSite?2220:rad*10.5)
 this.contact.visible=!isSite
 const key=[table,l.plan.survey?.id,l.plan.a,l.plan.b,l.maxDepth,l.plan.radius,p.facade.offset,l.plan.ellipse,JSON.stringify(l.zones.map(z=>[z.part,z.back,z.enabled]))].join()
 if(this.lastFoot!==key){
 this.lastFoot=key
 const k=420/l.radius
 this.contact.scale.set(1024/k,1024/k,1)
 this.contact.material.map?.dispose()
 this.contact.material.map=paintCanvas(1024,1024,c=>{
 c.translate(512,512)
 for(const blur of [27,11,4]){
 c.fillStyle='#000000a8';c.filter='blur('+blur+'px)';c.beginPath()
 for(const [i,z] of l.zones.entries()){
 const dx=(j:number)=>{const zone=l.zones[(j+8)%8];return zone.decks.length?table?zone.decks[0].back.d0+zone.decks[0].config.rear+4.5:zone.back.d0+p.facade.offset+(l.plan.survey?survey(l.plan.survey.id).apron:4.9):2.1}
 const edge=isCorner(z.part)?{d0:dx(i-1),d1:dx(i+1),y0:0,y1:0}:flat(dx(i),0)
 for(let j=0;j<=20;j++){
 const pt=sample(l.plan,z.part,j/20,edge)
 c.lineTo(pt.x*k,pt.z*k)
 }
 }
 c.closePath()
 c.fill()
 }
 })
 this.contact.material.needsUpdate=true
 }
 this.contact.material.opacity=dark?.42:.3
 this.lamps.forEach((lamp,i)=>{
 lamp.position.set((i%2?1:-1)*l.plan.b*.89,Math.max(l.roofY*.79,14),(i>1?1:-1)*l.plan.a*.68)
 lamp.distance=rad*1.65
 lamp.intensity=p.equipment.lights&&(night||lighting.preset==='Sunset')?(night?1.06:.38)*Math.max(180,l.roofY*l.roofY):0
 lamp.color.set(night?'#fffbed':'#ffce89')
 })
 }
 dispose(){
 this.env?.dispose();this.sun.shadow.dispose()
 this.contact.material.map?.dispose()
 for(const mesh of [this.contact,this.grid,this.ground,this.sky]){mesh.geometry.dispose();mesh.material.dispose()}
 }
}
