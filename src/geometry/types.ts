import type {BufferGeometry,Texture} from 'three'
import type {Layer,Project,Segment,Target} from '../model/project'
import type {Layout} from '../engine/layout'
import type {Surface,V} from './surface'
import type {Signs} from './signage'
import type {Skin} from './skins'

export type Detail=0|1|2
/** An interior is drawn at the colours it is given: its light is worked into them. */
export type Finish='stone'|'interior'|'metal'|'glass'|'facade'|'roof'|'lamp'|'graphic'|'field'|'fabric'|'plastic'|'asphalt'|'plants'|'window'|'water'|'context'|'crowd'
export type Batch={
 layer:Layer;target:Target;part?:Segment;level?:number;lift?:number
 /** On a visit or a tour, one actual room is drawn separately so it can be lit and cut away. */
 visitRoom?:boolean
 /** The clubs and shops of a concourse near the camera, furnished to be walked through. */
 closeRoom?:boolean
}
/** The baseline and height of a complete sign, before its image is split into panels. */
export type Inscription={left:V;right:V;height:number;text:string;exit:boolean}
export type Part=Batch & {
 labels?:Inscription[]
 name:string;geometry:BufferGeometry;finish:Finish;map?:Texture
 /** The map belongs to the whole model, not to this part, and outlives it. */
 lent?:boolean
 cast?:boolean;receive?:boolean
 /** Depth below an upward face in the solid model, in metres. */
 plateDepth?:number
 /** How much of the geometry to draw from far away: what comes after it is too small to see from there. */
 broad?:number
}
export type Context={p:Project;l:Layout;q:Detail;image:(url?:string)=>CanvasImageSource|undefined;signs?:Signs;skins?:(kind:Skin)=>Texture|undefined
 /** Furnish clubs and shops for someone inside the building. Exports and drawings leave it out. */
 close?:boolean
 /** Native lettering for a renderer without a canvas. */
 words?:Record<string,string>}
export class Parts{
 list:Part[]=[]
 /** `sorted` is for rooms, which hold a great many small things that no one outside can make out. */
 constructor(private batch:Batch,private sorted=false){}
 emit(s:Surface,name:string,finish:Finish='stone',overrides:Partial<Omit<Part,'name'|'geometry'|'finish'>>={}){
 if(!s.size)return
 const geometry=s.finish(this.sorted)
 this.list.push({...this.batch,geometry,name,finish,...this.sorted?{broad:s.broad}:{},...overrides})
 }
}
export const tierLift=(i:number)=>i*1.23
export const roofLift=(l:Layout)=>tierLift(l.tiers-1)+1.155

