/** Keeps the last answer of costly work until one of its inputs is a different one. */
export function remember<A extends readonly unknown[],B>(work:(...inputs:A)=>B){
 let last:{inputs:A;answer:B}|undefined
 return(...inputs:A):B=>{
 if(!last||inputs.some((v,i)=>!Object.is(v,last!.inputs[i])))last={inputs,answer:work(...inputs)}
 return last.answer
 }
}
