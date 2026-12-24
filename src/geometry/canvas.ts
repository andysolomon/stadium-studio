import {CanvasTexture,SRGBColorSpace} from 'three'

/** A picture for a surface, drawn once. The Roblox game has its own version of this file, in roblox/compile/runtime. */
export function paintCanvas(width:number,height:number,draw:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas')
 canvas.width=Math.ceil(width);canvas.height=Math.ceil(height)
 const c=canvas.getContext('2d')!
 draw(c)
 const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;t.anisotropy=8
 return t
}
