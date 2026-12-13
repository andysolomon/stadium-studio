// Runs the TLA+ model checker and reads its output.
import {createHash} from 'node:crypto'
import {execFileSync,spawnSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'

export const here=dirname(fileURLToPath(import.meta.url)),root=join(here,'../..')
const cache=join(root,'node_modules/.cache/saving')
const version='1.7.4',sha='936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88'
const url=`https://github.com/tlaplus/tlaplus/releases/download/v${version}/tla2tools.jar`

async function checker(){
 const jar=join(cache,`tla2tools-${version}.jar`)
 if(!existsSync(jar)){
 mkdirSync(cache,{recursive:true})
 const res=await fetch(url)
 if(!res.ok)throw new Error(`Could not download the TLA+ checker: ${res.status} ${url}`)
 writeFileSync(jar+'.part',Buffer.from(await res.arrayBuffer()));renameSync(jar+'.part',jar)
 }
 if(createHash('sha256').update(readFileSync(jar)).digest('hex')!==sha)throw new Error(`${jar} is not TLA+ tools ${version}. Delete it and run again.`)
 return jar
}
function java(){
 const works=(cmd,args)=>{try{execFileSync(cmd,[...args,'-version'],{stdio:'ignore'});return[cmd,...args]}catch{return undefined}}
 const found=works('java',[])??works('mise',['x','java@temurin-21','--','java'])
 if(!found)throw new Error('The model checker needs Java 11 or later. Install one, or install mise and run this again.')
 return found
}
const jar=await checker(),[cmd,...args]=java()
const config=readFileSync(join(here,'Saving.cfg'),'utf8')
export const repaired=[...config.match(/^\s*Fixed = \{(.*)\}/m)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1])

/** Check the model with some settings changed. Returns the broken rule and the steps to it, if any.
 * `shortest` and `graph` use one worker, so that the same model always gives the same steps. */
export function check({rules,graph,shortest,...changes}={}){
 mkdirSync(cache,{recursive:true})
 const dir=mkdtempSync(join(cache,'run-'))
 copyFileSync(join(here,'Saving.tla'),join(dir,'Saving.tla'))
 let cfg=config
 for(const [name,value] of Object.entries(changes)){
 const text=Array.isArray(value)?`{${value.map(v=>JSON.stringify(v)).join(',')}}`:typeof value==='boolean'?String(value).toUpperCase():JSON.stringify(value)
 const line=new RegExp(`^(\\s*${name} = ).*$`,'m')
 if(!line.test(cfg))throw new Error('Saving.cfg has no '+name)
 cfg=cfg.replace(line,(_,start)=>start+text)
 }
 if(rules)cfg=cfg.replace(/^INVARIANTS\n(?: {2}.*\n)+/m,rules.length?'INVARIANTS\n'+rules.map(r=>'  '+r+'\n').join(''):'')
 writeFileSync(join(dir,'Saving.cfg'),cfg)
 const dot=join(dir,'graph.dot')
 const {stdout,stderr}=spawnSync(cmd,[...args,'-XX:+UseParallelGC','-cp',jar,'tlc2.TLC','-workers',graph||shortest?'1':'4','-metadir',join(dir,'states'),...(graph?['-dump','dot,actionlabels',dot]:[]),'Saving.tla'],{cwd:dir,encoding:'utf8',maxBuffer:1<<28})
 const states=Number(stdout.match(/([\d,]+) distinct states found, \d+ states left on queue/)?.[1].replaceAll(',','')??0)
 const rule=stdout.match(/Invariant (\w+) is violated/)?.[1]
 if(!rule&&!stdout.includes('No error has been found'))throw new Error('The model checker stopped:\n'+stdout.slice(-3000)+stderr)
 const steps=rule?[...stdout.matchAll(/^State \d+: <(.+?)>\n([\s\S]+?)\n\n/gm)].map(([,name,text])=>({action:name.split(' ')[0],state:readState(text)})):[]
 return{rule,states,steps,dot}
}
/** Read a state as the checker prints it: `/\ name = value` on each line. */
export function readState(text){
 return Object.fromEntries(('\n'+text.trim()).split(/\n\/\\ /).slice(1).map(part=>{
 const at=part.indexOf(' = ')
 return[part.slice(0,at),readValue(part.slice(at+3))]
 }))
}
function readValue(text){
 const words=text.match(/<<|>>|\|->|[[\]{},]|"[^"]*"|-?\d+|\w+/g)
 let i=0
 const list=end=>{const out=[];while(words[i]!==end){if(words[i]===','){i++;continue}out.push(one())}i++;return out}
 const one=()=>{
 const w=words[i++]
 if(w==='<<')return list('>>')
 if(w==='{')return list('}')
 if(w==='['){const out={};while(words[i]!==']'){if(words[i]===','){i++;continue}const name=words[i++];i++;out[name]=one()}i++;return out}
 if(w==='TRUE'||w==='FALSE')return w==='TRUE'
 return w[0]==='"'?w.slice(1,-1):Number(w)
 }
 return one()
}
/** Every state and step of a small model, from the checker's graph file. */
export function readGraph(file){
 const states=new Map(),steps=[],starts=[]
 for(const line of readFileSync(file,'utf8').split('\n')){
 const step=line.match(/^(-?\d+) -> (-?\d+) \[label="(\w+)"/)
 if(step){if(step[1]!==step[2])steps.push({from:step[1],to:step[2],action:step[3]});continue}
 const node=line.match(/^(-?\d+) \[label="((?:[^"\\]|\\.)*)"(,style = filled)?\]/)
 if(node){states.set(node[1],readState(node[2].replace(/\\(.)/g,(_,c)=>c==='n'?'\n':c)));if(node[3])starts.push(node[1])}
 }
 return{states,steps,starts}
}
