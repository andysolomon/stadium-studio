import type {BufferGeometry,Texture} from 'three'
import type {Layer,Project,Segment,Target} from '../model/project'
import type {Layout} from '../engine/layout'
import type {Surface} from './surface'
import type {Signs} from './signage'

export type Detail=0|1|2
export type Finish='stone'|'metal'|'glass'|'facade'|'roof'|'lamp'|'graphic'|'field'|'fabric'|'plastic'|'asphalt'|'plants'|'window'|'water'|'context'|'crowd'
export type Batch={
 layer:Layer;target:Target;part?:Segment;level?:number;lift?:number
}
export type Part=Batch & {
 name:string;geometry:BufferGeometry;finish:Finish;map?:Texture
 /** The map belongs to the whole model, not to this part, and outlives it. */
 lent?:boolean
 cast?:boolean;receive?:boolean
}
export type Context={p:Project;l:Layout;q:Detail;image:(url?:string)=>CanvasImageSource|undefined;signs?:Signs}
export class Parts{
 list:Part[]=[]
 constructor(private batch:Batch){}
 emit(s:Surface,name:string,finish:Finish='stone',overrides:Partial<Omit<Part,'name'|'geometry'|'finish'>>={}){
 if(s.size)this.list.push({...this.batch,geometry:s.finish(),name,finish,...overrides})
 }
}
export const tierLift=(i:number)=>i*1.23
export const roofLift=(l:Layout)=>tierLift(l.tiers-1)+1.155

