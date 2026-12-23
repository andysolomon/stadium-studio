import {Effect} from 'effect'

/** Asks for a file, and ends with nothing when the person closes the picker. A browser opens it only during a press. */
export const pickFile=(accept:string)=>Effect.callback<File|undefined>(resume=>{
 const input=document.createElement('input')
 input.type='file';input.accept=accept
 input.addEventListener('change',()=>resume(Effect.succeed(input.files?.[0])),{once:true})
 input.addEventListener('cancel',()=>resume(Effect.succeed(undefined)),{once:true})
 input.click()
})
