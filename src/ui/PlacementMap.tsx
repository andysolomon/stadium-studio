import {useEffect,useId,useMemo,useRef,useState,type PointerEvent} from 'react'
import {useEditor} from '../app/store'
import {clamp,isCorner,type Project} from '../model/project'
import {sample,flat} from '../engine/plan'
import type {Layout} from '../engine/layout'
import {centerText,loadMap,type MapData,type SiteConfig} from '../site/data'
import {useMedia,usePrefs} from './preferences'

type Position=Pick<SiteConfig,'east'|'south'>
const horizontal=1320,vertical=810
const limit=(n:number)=>Math.round(clamp(n,-720,720))
const position=(east:number,south:number):Position=>({east:limit(east),south:limit(south)})
function mapLayer(d:MapData,dark:boolean){
 const board=document.createElement('canvas')
 board.width=880;board.height=540
 const c=board.getContext('2d')!
 c.fillStyle=dark?'#292e33':'#e8e6de';c.fillRect(0,0,880,540)
 c.translate(440,270);c.scale(1/3,1/3)
 const rings=(coords:number[],closed:boolean)=>{
 c.moveTo(coords[0],coords[1])
 for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1])
 if(closed)c.closePath()
 }
 const terrain=(features:number[][][],color:string)=>{
 c.fillStyle=color
 for(const polygon of features){c.beginPath();for(const ring of polygon)rings(ring,true);c.fill('evenodd')}
 }
 terrain(d.green,dark?'#30473c':'#c4d8b9')
 terrain(d.water,dark?'#203c50':'#b4d4e0')
 c.strokeStyle=dark?'#10161d':'#fffefa'
 c.lineCap='round';c.lineJoin='round'
 for(const [w,line] of d.roads){c.beginPath();c.lineWidth=Math.max(4,w);rings(line,false);c.stroke()}
 c.fillStyle=dark?'#545b60':'#cbc9c1'
 c.beginPath()
 for(const [,points] of d.buildings)rings(points,true)
 c.fill()
 return board
}
function footprint(c:CanvasRenderingContext2D,p:Project,l:Layout,s:SiteConfig,dark:boolean){
 const color=dark?'#ffce7d':'#a44216'
 c.save()
 c.translate(s.east,s.south);c.rotate(s.rotation*Math.PI/180)
 const out=(i:number)=>{
 const z=l.zones[(i+8)%8]
 return z.decks.length?z.back.d0+p.facade.offset+5:3
 }
 c.beginPath()
 for(const [i,z] of l.zones.entries()){
 const edge=isCorner(z.part)?{d0:out(i-1),d1:out(i+1),y0:0,y1:0}:flat(out(i),0)
 for(let j=0;j<=18;j++){
 const a=sample(l.plan,z.part,j/18,edge)
 c.lineTo(-a.z,a.x)
 }
 }
 c.closePath()
 c.strokeStyle=dark?'#161819':'white';c.lineWidth=30;c.stroke()
 c.fillStyle=color;c.fill()
 const length=l.event.surfaceLength,width=l.event.surfaceWidth
 c.fillStyle=dark?'#473c22':'#fff7ef'
 c.fillRect(-l.event.centerZ-length/2,-width/2,length,width)
 c.restore()
 const r=Math.max(67,l.radius)+38
 c.lineWidth=8;c.strokeStyle=color;c.beginPath()
 for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]]){
 c.moveTo(s.east+x*r,s.south+y*r);c.lineTo(s.east+x*(r+66),s.south+y*(r+66))
 }
 c.stroke()
}
export function PlacementMap({site,place}:{site:SiteConfig;place:(pos:Position)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const p=useEditor(e=>e.project),layout=useEditor(e=>e.layout)
 const [map,changeMap]=useState<MapData>()
 const [drag,preview]=useState<(Position&{id:number})>()
 const theme=usePrefs(s=>s.theme),system=useMedia('(prefers-color-scheme: dark)')
 const dark=theme==='Dark'||theme==='System'&&system
 const help=useId()
 const {kind,custom}=site
 useEffect(()=>{
 let live=true
 changeMap(undefined)
 void loadMap(site).then(data=>{if(live)changeMap(data)}).catch(()=>{})
 return()=>{live=false}
 },[kind,custom])
 const backing=useMemo(()=>map&&mapLayer(map,dark),[map,dark])
 useEffect(()=>{
 const c=canvas.current?.getContext('2d')
 if(!c||!backing)return
 c.setTransform(1,0,0,1,0,0);c.drawImage(backing,0,0)
 c.translate(440,270);c.scale(1/3,1/3)
 footprint(c,p,layout,drag?{...site,...drag}:site,dark)
 },[backing,p,layout,drag,site,dark])
 function locate(ev:PointerEvent<HTMLCanvasElement>){
 const r=ev.currentTarget.getBoundingClientRect()
 return position(((ev.clientX-r.left)/r.width*2-1)*horizontal,((ev.clientY-r.top)/r.height*2-1)*vertical)
 }
 const caption=map&&centerText(map,drag?{...site,...drag}:site)
 return <div className="placement-wrap">
 <div className="placement-map">
 <canvas width={880} height={540} ref={canvas} role="application" tabIndex={0}
 aria-label={'Place stadium on '+site.kind+' map'} aria-describedby={help}
 onPointerDown={ev=>{
 if(!ev.isPrimary||ev.button!==0||!map)return
 ev.currentTarget.setPointerCapture(ev.pointerId);ev.currentTarget.focus({preventScroll:true})
 preview({...locate(ev),id:ev.pointerId})
 }}
 onPointerMove={ev=>{if(drag?.id===ev.pointerId)preview({...locate(ev),id:ev.pointerId})}}
 onPointerUp={ev=>{if(drag?.id===ev.pointerId){preview(undefined);place(locate(ev))}}}
 onPointerCancel={()=>preview(undefined)}
 onLostPointerCapture={()=>preview(undefined)}
 onKeyDown={ev=>{
 if(ev.key==='Escape'&&drag){ev.stopPropagation();ev.preventDefault();preview(undefined);return}
 const dx=Number(ev.key==='ArrowRight')-Number(ev.key==='ArrowLeft'),dy=Number(ev.key==='ArrowDown')-Number(ev.key==='ArrowUp')
 if(!dx&&!dy&&ev.key!=='Home')return
 ev.stopPropagation();ev.preventDefault()
 const step=ev.shiftKey?50:10
 place(ev.key==='Home'?position(0,0):position(site.east+dx*step,site.south+dy*step))
 }}/>
 <span className="map-north" aria-hidden><svg viewBox="0 0 20 20" width="15" fill="currentColor"><path d="M10 1 16 18 10 14 4 18Z"/></svg>N</span>
 <span className="map-scale" aria-hidden>250 m</span>
 <span aria-live="polite" className={drag?'map-readout':'sr-only'}>{caption}</span>
 </div>
 <p className="help" id={help}>Tap or drag to place the stadium. Arrow keys move 10 m. Hold Shift for 50 m.</p>
 </div>
}
