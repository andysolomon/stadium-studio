import type {Project} from '../model/project'
import type {Deck,Zone} from './layout'
import {sample,shifted,type Edge,type Plan} from './plan'

/** Common datum for room fit, glazing, the balcony and the rear landing. */
export const suiteOffset=(d:Deck)=>Math.max(.1,d.config.rear-.76)
export const suiteFront=(d:Deck)=>shifted(d.back,suiteOffset(d),.02)
export const suiteSlab=.36
export const suiteCapacity=(frontage:number,width:number)=>Math.max(0,Math.floor((frontage-1)/width))
export const suiteMargin=.15

export function suiteSection(p:Project,z:Zone){
 const a=p.suites,d=z.decks[a.location],above=z.decks[a.location+1]
 if(!a.enabled||!p.stands[z.side].suites||!d||!above)return
 const floor=suiteFront(d),height=Math.max(2.3,Math.min(a.height,above.front.y0-above.config.thickness-floor.y0-suiteMargin))
 const balcony=a.balcony>.05?a.balcony:0
 // Both the glazed wall and the balcony are continuous over the host tier,
 // including lounges and unpartitioned ends. A detached floor cannot guard it.
 return {level:d.level,floor,height,back:shifted(floor,a.depth),balcony,protectedRear:suiteOffset(d)-balcony<=d.config.rear}
}
export type SuiteSection=NonNullable<ReturnType<typeof suiteSection>>
type Point={x:number;y:number;z:number}

/** Route only the storey crossing the occupied band. The lower post, tunnel
 * station and raker bearing keep their original coordinates. The transfers
 * meet the bypass column below the slab and above the room ceiling. */
export function suiteSupport(plan:Plan,d:Deck,u:number,section:SuiteSection,base:Point,bearing:Point,width:number,limit:Edge){
 const front=sample(plan,d.part,u,section.floor),back=sample(plan,d.part,u,section.back)
 const depth=Math.hypot(back.x-front.x,back.z-front.z)
 if(depth<1e-6)return
 const nx=(back.x-front.x)/depth,nz=(back.z-front.z)/depth
 const along=(v:Point)=>(v.x-front.x)*nx+(v.z-front.z)*nz
 const offset=along(bearing)
 // Vertical posts have square sections in world axes. Project the actual
 // half section onto the local outward normal, including diagonal stands.
 const radius=width*(Math.abs(nx)+Math.abs(nz))/2
 if(offset+radius<=-section.balcony||offset-radius>=depth)return
 const low=front.y-suiteSlab-width/2,high=front.y+section.height+width/2
 // Do not push a support through the outer frame or an open route. A
 // shallow custom section without a transfer zone retains its original post.
 const clearance=.1
 if(low<=base.y||high>=bearing.y||depth+2*radius+clearance>along(sample(plan,d.part,u,limit)))return
 const shift=depth-offset+radius+clearance
 const x=bearing.x+nx*shift,z=bearing.z+nz*shift
 return [{...base,y:low},{x,z,y:low},{x,z,y:high},{...bearing,y:high}]
}
