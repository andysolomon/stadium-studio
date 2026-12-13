import {fitCapacity} from '../engine/capacity'
import type {Project,Side} from '../model/project'
self.onmessage=({data}:{data:{project:Project;side?:Side}})=>{
 try{ self.postMessage({ok:true,result:fitCapacity(data.project,data.side)}) }
 catch(e){self.postMessage({ok:false,error:e instanceof Error?e.message:'Could not fit this layout.'})}
}

