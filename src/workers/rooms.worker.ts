import {rooms,type Ask} from './rooms'

const draw=rooms()
self.onmessage=({data}:{data:Ask})=>{
 const {answer,transfer}=draw(data)
 if(answer)self.postMessage(answer,{transfer})
}
