import {Effect} from 'effect'
import {launch} from '../app/runtime'
import {current,notify,problem,type Editor} from '../app/store'
import {attempt} from '../model/problem'
import {cityLocation} from '../model/project'
import {activeSite,runtime} from '../render/stage'
import {comparePair,crossesRail,samePoint} from '../render/visit'
import {attribution} from '../site/data'
import {lengthText,type Units} from '../ui/preferences'
import {baseName,canvasBlob,download} from './files'

/** A comparison that still identifies both seats and the limits of the
 * center check when the recipient doesn't have the project open. */
function sheet(e:Editor,unit:Units){
 const v=e.visit,stage=runtime.stage
 const pair=v&&comparePair(e.project,e.layout,v,e.seatHeight,e.eye)
 if(!v||!stage||!pair)throw new Error('Open a seat comparison first.')
 const seats=!samePoint(pair[0].where,pair[1].where)
 const canvas=document.createElement('canvas')
 canvas.width=2400;canvas.height=1350
 const c=canvas.getContext('2d')!
 const margin=64,gap=32,w=(canvas.width-margin*2-gap)/2,h=780,top=276
 const ink='#132a2a',muted='#aec4be',gold='#ffda8f',paper='#fffdf5'
 const label=(text:string,x:number,y:number,size:number,color:string,limit:number,right=false,weight=500)=>{
  c.font=weight+' '+size+'px Plex, sans-serif';c.fillStyle=color;c.textAlign=right?'right':'left'
  c.fillText(text,x,y,limit)
 }
 const rule=(y:number)=>{c.fillStyle='#3d5653';c.fillRect(margin,y,canvas.width-margin*2,2)}
 const ring=(x:number,y:number)=>{
  c.beginPath();c.arc(x,y,10,0,Math.PI*2)
  c.lineWidth=7;c.strokeStyle='#11201f99';c.stroke()
  c.lineWidth=3;c.strokeStyle=paper;c.stroke()
 }
 const edge=canvas.width-margin
 c.fillStyle=ink;c.fillRect(0,0,canvas.width,canvas.height)
 label('STADIUM STUDIO    /    SIGHTLINES',margin,63,25,gold,1200,false,600)
 label(e.project.name,margin,145,68,paper,1550,false,600)
 label(seats?'Seat comparison':'Eye height comparison',edge,81,40,paper,670,true,600)
 label(e.project.sport.kind+'   /   '+v.light,edge,137,29,muted,670,true)
 rule(185)
 const images=stage.seatImages(pair.map(view=>view.position),w,h)
 const hasRail=pair.some(({where})=>where.place==='balcony')
 for(const [i,{position,height,standing,name,address,where}] of pair.entries()){
  const x=margin+i*(w+gap)
  const rail=where.place==='balcony'?crossesRail(e.project,e.layout,v.plan.suites[where.suite],position):undefined
  const pose=standing?'Standing':'Seated'
  label('0'+(i+1),x,248,30,gold,55,false,600)
  label(seats?(i?'Selected':'Pinned'):pose,x+66,248,37,paper,480,false,600)
  label((seats?pose+'   /   ':'')+lengthText(height,unit,2)+' eye height',x+w,248,30,muted,545,true)
  c.drawImage(images[i],x,top)
  ring(x+w/2,top+h/2)
  label(name,x,1117,37,paper,w,false,600)
  label(address,x,1166,31,paper,w)
  label(lengthText(position.length(),unit)+' to center',x,1216,29,muted,w/2)
  if(rail!==undefined)label(rail?'Rail crosses center':'Center clears rail',x+w,1216,29,rail?gold:muted,w/2,true)
 }
 rule(1257)
 ring(margin+12,1301)
 label('Field center'+(hasRail?'    /    Only the line to center is checked against the balcony rail cap.':''),margin+42,1310,25,muted,1540)
 if(cityLocation(activeSite(e).kind)&&!e.project.hidden.includes('site'))label(attribution,edge,1310,22,muted,720,true)
 return canvas
}

export function saveComparison(unit:Units){
 const e=current(),name=baseName(e.project.name)+'-sightlines.png'
 launch(Effect.match(attempt(()=>sheet(e,unit)).pipe(Effect.flatMap(canvasBlob)),{
  onSuccess:file=>{download(file,name);notify('Exported '+name)},
  onFailure:problem,
 }))
}
