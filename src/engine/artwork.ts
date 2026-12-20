import {seatWidthScale} from './chair'
import {Color} from 'three'
import {clamp,patternFor,randomAt,segments,type Pattern,type Project} from '../model/project'
import {seatAt,type Layout,type Deck,type Seat} from './layout'

export type Pixels={data:Uint8ClampedArray;width:number;height:number}
export type Artwork={u:number;v:number;section:number;row:number;number:number;index:number}
export type ImageSource=(url?:string)=>CanvasImageSource|undefined
export type Sampler=(s:Artwork)=>number
export const hexInt=(s:string)=>parseInt(s.slice(1),16)
export const hexColor=(s:number)=>'#'+s.toString(16).padStart(6,'0')
export const seatSeed=(deck:Deck)=>(segments.indexOf(deck.part)+1)*111113+deck.level*33703
export const occupied=(crowd:Project['crowd'],deck:Deck,idx:number)=>crowd.enabled&&randomAt(crowd.seed+seatSeed(deck),idx)<crowd.attendance
export function recordFor(p:Project,deck:Deck,seat:Seat,paint:Sampler){
 return{id:seat.id,standId:seat.part,tierId:deck.key,sectionId:seat.section+1,row:seat.row+1,number:seat.number+1,position:[seat.pos.x,seat.pos.y,seat.pos.z],rotationY:seat.yaw,type:deck.config.seatStyle??p.seating.style,color:hexColor(paint(seat)),occupied:occupied(p.crowd,deck,seat.index)}
}
function raster(a:Pattern,aspect:number,image:ImageSource):Pixels|undefined{
 if(typeof document==='undefined'||!['Image','Lettering'].includes(a.kind))return
 const w=Math.max(64,Math.round(Math.min(2048,384*aspect))),h=Math.max(64,Math.round(w/Math.max(.25,aspect)))
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d',{willReadFrequently:true})
 if(!c)return
 const anchor=({Left:0,Center:.5,Right:1})[a.align]
 c.translate((anchor+a.x/2)*w,(.5+a.y/2)*h)
 c.rotate(a.rotate*Math.PI/180)
 c.scale((a.mirror?-1:1)*a.stretch,a.flip?-1:1)
 if(a.kind==='Lettering'){
 c.fillStyle=a.ink
 const size=Math.round(h*1.28)
 const family=a.font==='IBM Plex Sans'?'Plex':a.font
 c.font=`${a.weight} ${size}px "${family}", sans-serif`
 c.textAlign=a.align.toLowerCase() as CanvasTextAlign
 c.textBaseline='alphabetic'
 if('letterSpacing' in c)c.letterSpacing=`${a.track*size}px`
 const m=c.measureText(a.text)
 const fit=Math.min(1,w*.94/Math.max(1,m.width))
 c.scale(a.size*fit,a.size*fit)
 c.fillText(a.text,0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5)
 }else{
 const source=image(a.image)
 if(!source)return
 const nw=Number('width'in source?source.width:w)||w,nh=Number('height'in source?source.height:h)||h
 const k=(a.fit==='Cover'?Math.max(w/nw,h/nh):Math.min(w/nw,h/nh))*a.size
 const x=a.fit==='Stretch'?w*a.size:nw*k,y=a.fit==='Stretch'?h*a.size:nh*k
 if(a.fit==='Repeat'){
 const dx=Math.max(8,x),dy=Math.max(8,y)
 for(let i=-Math.ceil(w/dx)-1;i<=Math.ceil(w/dx)+1;i++)for(let j=-Math.ceil(h/dy)-1;j<=Math.ceil(h/dy)+1;j++)c.drawImage(source,(i-anchor)*dx,(j-.5)*dy,dx,dy)
 }else c.drawImage(source,-anchor*x,-y*.5,x,y)
 }
 return c.getImageData(0,0,w,h)
}
const distance=(x:number,y:number)=>((x>>16)-(y>>16))**2+((x>>8&255)-(y>>8&255))**2+((x&255)-(y&255))**2
function lerpColor(a:number,b:number,f:number){
 return Math.round((a>>16)*(1-f)+(b>>16)*f)<<16|Math.round((a>>8&255)*(1-f)+(b>>8&255)*f)<<8|Math.round((a&255)*(1-f)+(b&255)*f)
}
function patternSampler(p:Project,l:Layout,d:Deck,a:Pattern,section:number|undefined,image:ImageSource):Sampler{
 const k=a.frequency,primary=hexInt(a.primary),secondary=hexInt(a.secondary),ink=hexInt(a.ink)
 const palette=[primary,secondary,ink],seed=p.seed+seatSeed(d)
 const decks=l.decks.filter(t=>t.level===d.level)
 const widthOf=(t:Deck)=>t.rows[t.rows.length>>1].path.length
 const panorama=a.scope==='Panorama'&&section===undefined
 const width=panorama?decks.reduce((sum,t)=>sum+widthOf(t),0):widthOf(d)/(section===undefined?1:d.config.sections)
 const start=panorama?decks.slice(0,decks.indexOf(d)).reduce((sum,t)=>sum+widthOf(t),0)/width:0
 const imageData=raster(a,width/Math.max(1,d.rows.length*d.config.spacing),image)
 const scale=panorama?widthOf(d)/width:section===undefined?1:d.config.sections
 const base=section??0
 return(s)=>{
 const u=clamp(start+s.u*scale-base,0,.999999),v=1-s.v
 const x=Math.floor(u*k),y=Math.floor(v*k)
 switch(a.kind){
 case 'Solid':return primary
 case 'Rows':return s.row%2?secondary:primary
 case 'Sections':return s.section%2?secondary:primary
 case 'Checker':return (x+y)%2?secondary:primary
 case 'Bands':return y%2?secondary:primary
 case 'Vertical':return x%2?secondary:primary
 case 'Diagonal':return Math.floor((u+v*.42)*k)%2?secondary:primary
 case 'Scatter':return palette[Math.floor(randomAt(seed,s.index)*3)]
 case 'Weighted':return randomAt(seed,s.index)<a.weighting?secondary:primary
 case 'Gradient':return lerpColor(primary,secondary,s.v)
 case 'Blocks':return palette[(x+Math.floor(y*.55)*2)%3]
 case 'Radial':return Math.floor((Math.atan2(v-.48,u-.5)/Math.PI+1)*k)%2?primary:secondary
 case 'Lettering':case 'Image':{
 if(!imageData)return primary
 const {width:w,height:h,data}=imageData,i=4*(Math.min(h-1,Math.floor(v*h))*w+Math.floor(u*w))
 if(data[i+3]<100)return primary
 if(a.kind==='Lettering')return ink
 const color=data[i]<<16|data[i+1]<<8|data[i+2]
 if(a.quantize)return palette.reduce((best,c)=>distance(c,color)<distance(best,color)?c:best)
 return lerpColor(primary,color,data[i+3]/255)
 }
 }
 }
}
export function seatPaint(p:Project,l:Layout,d:Deck,image:ImageSource):Sampler{
 const a=patternFor(p,d.part,d.level)
 const base=d.config.paint?()=>hexInt(d.config.paint!):patternSampler(p,l,d,a,undefined,image)
 const bySection=d.bySection.map((_,k)=>{
 const override=p.seating.overrides[`${d.key}:${k}`]
 return override?patternSampler(p,l,d,override,k,image):base
 })
 return seat=>bySection[seat.section](seat)
}
export const matrixStride=16
export type SeatTable={matrices:Float32Array;coords:Float32Array;sections:Uint8Array;rows:Uint8Array;count:number}
export function seatTable(p:{seating:Pick<Project['seating'],'direction'>},l:Pick<Layout,'plan'>,d:Deck):SeatTable{
 const count=d.count,matrices=new Float32Array(count*16),coords=new Float32Array(count*2),sections=new Uint8Array(count),rows=new Uint8Array(count)
 const w=seatWidthScale(d.config.spacing)
 for(const r of d.rows)for(const block of r.spans)for(let i=0;i<block.count;i++){
 const s=seatAt(l.plan,d,r,block,i,p.seating.direction),id=s.index,j=id*16
 const c=Math.cos(s.yaw),t=Math.sin(s.yaw)
 matrices[j]=c*w;matrices[j+2]=-t*w;matrices[j+5]=1;matrices[j+8]=t;matrices[j+10]=c
 matrices[j+12]=s.pos.x;matrices[j+13]=s.pos.y;matrices[j+14]=s.pos.z;matrices[j+15]=1
 coords[id*2]=s.u;coords[id*2+1]=s.v;sections[id]=s.section;rows[id]=s.row
 }
 return{matrices,coords,sections,rows,count}
}
export function paintInstances(table:SeatTable,d:Deck,sample:Sampler,colors:Float32Array){
 const s:Artwork={u:0,v:0,section:0,row:0,index:0,number:0},color=new Color()
 let previous=-1
 for(let i=0;i<table.count;i++){
 s.u=table.coords[2*i];s.v=table.coords[2*i+1];s.index=i;s.section=table.sections[i];s.row=table.rows[i];s.number=i-d.rows[s.row].first
 const tone=sample(s)
 if(previous!==tone){color.setHex(tone);previous=tone}
 color.toArray(colors,i*3)
 }
}

