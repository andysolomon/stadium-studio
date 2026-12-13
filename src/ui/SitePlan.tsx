import {useEffect,useMemo,useRef} from 'react'
import {useEditor} from '../app/store'
import {useMedia,usePrefs} from './preferences'
import type {SiteConfig} from '../site/data'
import {worldOf} from '../site/recipes'
import {planWorld,type Plan} from '../site/plan'
import {reserve} from '../site/map'
import type {Pt} from '../site/poly'

function trace(c:CanvasRenderingContext2D,pts:Pt[],close=true){
 if(pts.length<2)return
 c.moveTo(pts[0].x,pts[0].z)
 for(let i=1;i<pts.length;i++)c.lineTo(pts[i].x,pts[i].z)
 if(close)c.closePath()
}

function paintPlan(canvas:HTMLCanvasElement,plan:Plan,rotation:number,dark:boolean,accent:string){
 const dpr=Math.min(window.devicePixelRatio||1,2)
 const cssW=canvas.clientWidth||260,cssH=canvas.clientHeight||156
 const w=Math.max(1,Math.round(cssW*dpr)),h=Math.max(1,Math.round(cssH*dpr))
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const c=canvas.getContext('2d')
 if(!c)return
 const {world}=plan
 c.save()
 c.scale(dpr,dpr)

 const bg=world.climate==='Winter'
  ?(dark?'#262f37':'#e9eff3')
  :world.climate==='Arid'
  ?(dark?'#332d25':'#efe6d4')
  :world.climate==='Autumn'
  ?(dark?'#2d2b24':'#ece7d9')
  :(dark?'#272c30':'#ebe8df')
 c.fillStyle=bg
 c.fillRect(0,0,cssW,cssH)

 const scale=Math.min(cssW,cssH)/(plan.extent*1.58)
 c.translate(cssW/2,cssH/2)
 c.rotate(-rotation*Math.PI/180)
 c.scale(scale,scale)

 const waterCol=dark?'#24465a':world.climate==='Tropical'?'#8ecfd1':'#a8ccd9'
 const greenCol=dark?'#2d4435':world.climate==='Winter'?'#dce6ec':world.climate==='Autumn'?'#d8cb9a':'#c2d6b3'
 const farmCol=dark?'#353b2b':world.climate==='Winter'?'#e1e8ed':'#d6d9b8'
 const plazaCol=dark?'#3a3e42':'#ded7c8'
 const parkLotCol=dark?'#33383d':'#cfc9bc'
 const roadCol=dark?'#4b5158':'#ffffff'
 const railCol=dark?'#796960':'#948276'
 const bldCol=dark?'#69727b':'#8a8579'
 const towerCol=dark?'#8e98a2':'#57534b'

 // Open sea
 if(plan.sea){
  const {nx,nz,at}=plan.sea,tx=-nz,tz=nx,half=2400,reach=2400
  c.fillStyle=waterCol
  c.beginPath()
  c.moveTo(nx*at-tx*half,nz*at-tz*half)
  c.lineTo(nx*at+tx*half,nz*at+tz*half)
  c.lineTo(nx*(at+reach)+tx*half,nz*(at+reach)+tz*half)
  c.lineTo(nx*(at+reach)-tx*half,nz*(at+reach)-tz*half)
  c.closePath();c.fill()
 }

 // Land cover cells
 for(const cell of plan.cells){
  const pad=cell.pad??cell.pts
  if(pad.length<3)continue
  if(cell.use==='water'){
   c.fillStyle=waterCol
   c.beginPath();trace(c,cell.water??pad);c.fill()
  }else if(cell.use==='park'||cell.use==='woods'||cell.use==='meadow'||cell.use==='sports'||cell.use==='campus'){
   c.fillStyle=greenCol
   c.beginPath();trace(c,pad);c.fill()
  }else if(cell.use==='farm'){
   c.fillStyle=farmCol
   c.beginPath();trace(c,pad);c.fill()
  }else if(cell.use==='plaza'||cell.use==='square'){
   c.fillStyle=plazaCol
   c.beginPath();trace(c,pad);c.fill()
  }else if(cell.use==='parking'){
   c.fillStyle=parkLotCol
   c.beginPath();trace(c,pad);c.fill()
  }
 }

 // Roads, canals, rail, bridges
 c.lineCap='round';c.lineJoin='round'
 for(const road of plan.roads){
  if(road.kind==='hedge'||road.kind==='none'||road.pts.length<2)continue
  c.beginPath();trace(c,road.pts,false)
  if(road.kind==='canal'){c.strokeStyle=waterCol;c.lineWidth=road.w*.88}
  else if(road.kind==='rail'){c.strokeStyle=railCol;c.lineWidth=Math.max(4,road.w*.45)}
  else if(road.bridge){c.strokeStyle=dark?'#c4b9a3':'#736a5c';c.lineWidth=Math.max(6,road.w*.9)}
  else{c.strokeStyle=roadCol;c.lineWidth=Math.max(4,road.w*.85)}
  c.stroke()
 }

 // Buildings
 for(const b of plan.buildings){
  if(b.pts.length<3)continue
  c.fillStyle=b.kind==='tower'?towerCol:bldCol
  c.beginPath();trace(c,b.pts);c.fill()
 }

 // Stadium footprint centered in the unrotated world frame
 c.rotate(rotation*Math.PI/180)
 const {keep}=plan
 c.fillStyle=accent
 c.globalAlpha=.24
 c.fillRect(keep.x0,keep.z0,keep.x1-keep.x0,keep.z1-keep.z0)
 c.globalAlpha=.92
 c.strokeStyle=accent
 c.lineWidth=Math.max(6,2/scale)
 c.strokeRect(keep.x0,keep.z0,keep.x1-keep.x0,keep.z1-keep.z0)

 c.restore()
}

export function SitePlan({site}:{site:SiteConfig}){
 const e=useEditor()
 const theme=usePrefs(p=>p.theme)
 const contrast=usePrefs(p=>p.contrast)
 const systemDark=useMedia('(prefers-color-scheme: dark)')
 const dark=theme==='Dark'||(theme==='System'&&systemDark)
 const ref=useRef<HTMLCanvasElement>(null)

 const world=worldOf(site)
 const keep=useMemo(()=>{
  const b=reserve({p:e.project,l:e.layout,q:0,image:()=>undefined})
  const w=Math.max(Math.abs(b.x0),b.x1),d=Math.max(Math.abs(b.z0),b.z1)
  return{x0:-w,x1:w,z0:-d,z1:d}
 },[e.layout.plan,e.layout.zones,e.project.facade.offset])

 const worldStr=JSON.stringify(world)
 const plan=useMemo(
  ()=>planWorld({world,seed:site.seed,density:site.density,scale:site.scale,extent:740,keep}),
  [worldStr,site.seed,site.density,site.scale,keep]
 )

 useEffect(()=>{
  const canvas=ref.current
  if(!canvas)return
  const draw=()=>{
   const accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||(dark?'#f6c05e':'#93431d')
   paintPlan(canvas,plan,site.rotation,dark,accent)
  }
  draw()
  const ro=new ResizeObserver(draw)
  ro.observe(canvas)
  return()=>ro.disconnect()
 },[plan,site.rotation,dark,contrast])

 return <div className="site-plan" aria-hidden="true">
  <canvas ref={ref}/>
  <span className="map-north" style={{transform:`rotate(${-site.rotation}deg)`}}>N</span>
  <span className="site-plan-meta mono">{plan.stats.buildings} blocks · {world.terrain}</span>
 </div>
}
