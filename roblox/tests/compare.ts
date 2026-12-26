/** Compares what the compiled engine worked out with the app's own answer, and says where they part. */
import {execFile,execFileSync} from 'node:child_process'
import {promisify} from 'node:util'
import {homedir} from 'node:os'
import {existsSync} from 'node:fs'
import {join} from 'node:path'

const here=import.meta.dirname
/** The Luau command line, from mise or from the path. */
export const luauBin=()=>{
 const own=join(homedir(),'.local/share/mise/installs/github-luau-lang-luau/0.751/luau')
 return process.env.LUAU??(existsSync(own)?own:'luau')
}
export const luau=(file:string,...args:string[])=>execFileSync(luauBin(),['-O2','--codegen',join(here,file),...(args.length?['-a',...args]:[])],{encoding:'utf8',maxBuffer:2**31-1})

/** The same for several sets of arguments, a few at a time. What failed comes back as its error. */
export const luauEach=async(file:string,sets:string[][],together=4)=>{
 const out:(string|Error)[]=[],run=promisify(execFile);let next=0
 await Promise.all(Array.from({length:together},async()=>{
  for(let i=next++;i<sets.length;i=next++)out[i]=await run(luauBin(),['-O2','--codegen',join(here,file),'-a',...sets[i]],{encoding:'utf8',maxBuffer:2**31-1}).then(r=>r.stdout,(e:Error)=>e)
 }))
 return out
}

/** Names each place where two values differ by more than rounding. Luau writes null, undefined and "not there" alike, and an empty list as an empty object. */
export function differences(ours:unknown,theirs:unknown,tolerance=1e-6,most=20){
 const found:string[]=[],above=new Set<unknown>()
 const say=(path:string,a:unknown,b:unknown)=>{if(found.length<most)found.push(`${path}: app ${JSON.stringify(a)?.slice(0,90)}, game ${JSON.stringify(b)?.slice(0,90)}`)}
 const walk=(a:any,b:any,path:string)=>{
  if(found.length>=most||typeof a==='function')return
  if(typeof a==='number'){
   const other=typeof b==='string'?Number(b):b
   if(typeof other!=='number'||!(Object.is(a,other)||a===other||Number.isNaN(a)&&Number.isNaN(other)||Math.abs(a-other)<=tolerance*Math.max(1,Math.abs(a))))say(path,a,b)
   return
  }
  if(a===undefined||a===null){if(b!==undefined&&b!==null)say(path,a,b);return}
  if(typeof a!=='object'){if(a!==b)say(path,a,b);return}
  if(a instanceof Map||a instanceof Set||b==='loop'||above.has(a))return
  above.add(a)
  if(Array.isArray(a)||ArrayBuffer.isView(a)){
   const list=a as unknown as unknown[],other=(Array.isArray(b)?b:b?.length!==undefined?Array.from({length:Number(b.length)},(_,i)=>b[i]):[]) as unknown[]
   if(list.length!==other.length&&!(b===undefined&&!list.length))say(path+'.length',list.length,other.length)
   else for(let i=0;i<list.length;i++)walk(list[i],other[i],`${path}[${i}]`)
  }else{
   if(b===undefined||b===null||typeof b!=='object')say(path,a,b)
   else for(const key of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[key],b[key],`${path}.${key}`)
  }
  above.delete(a)
 }
 walk(ours,theirs,'')
 return found
}
