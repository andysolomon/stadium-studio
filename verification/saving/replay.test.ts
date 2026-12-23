/** Drives the real src/storage/library.ts and src/app/store.ts through the model's steps, and compares them after each one.
 *  Only the browser is replaced: storage answers when the model says so, and the clock moves when the model says so. */
import {readFileSync} from 'node:fs'
import {Effect} from 'effect'
import {beforeAll,expect,it,vi} from 'vitest'

type Job={id:string;ver:number};type Read={for:'open'|'card';id:string;behind:number}
type State={id:string;ver:number;drag:boolean;dirty:boolean;status:string;auto:boolean;timer:boolean;disk:Record<string,number>;jobs:Job[];head:string;reads:Read[];asked:Job;switches:number;work:number[];waived:number[]}
type Step={from:string;to:string;action:string}
type Input={repaired:string[];graphs:{states:Record<string,State>;steps:Step[];starts:string[]}[];findings:{name:string;rule:string;steps:{action:string;state:State}[]}[]}

/** IndexedDB, with each answer held back until the test sends it. `at` is the order in which the requests came in. */
const storage=vi.hoisted(()=>{
 type Write={at:number;entries:[string,unknown][];resolve:()=>void;reject:(e:Error)=>void}
 type Get={at:number;key:string;resolve:(v:unknown)=>void}
 return{data:new Map<string,unknown>(),writes:[] as Write[],gets:[] as Get[],count:0}
})
vi.mock('idb-keyval',()=>({
 createStore:()=>({}),entries:async()=>[...storage.data],delMany:async()=>{},
 get:(key:string)=>new Promise(resolve=>storage.gets.push({at:storage.count++,key,resolve})),
 setMany:(entries:[string,unknown][])=>new Promise<void>((resolve,reject)=>{
 // `show` also remembers which project is open. That holds no work, so it needs no turn of its own.
 if(entries.length===1&&entries[0][0]==='recent')resolve()
 else storage.writes.push({at:storage.count++,entries,resolve,reject})
 }),
}))
const page=Object.assign(new EventTarget(),{visibilityState:'visible'})
vi.stubGlobal('document',page);vi.stubGlobal('window',new EventTarget())
vi.useFakeTimers({toFake:['setTimeout','clearTimeout']})

const {current,dialog,edit,endPreview,preview,replace,settled}=await import('../../src/app/store')
const {autoSave,openProject,openStored,save,saveCopy}=await import('../../src/storage/library')
const {launch}=await import('../../src/app/runtime')
const {prefsStore,setPrefs}=await import('../../src/ui/preferences')
const {makePreset,templates}=await import('../../src/model/presets')
type Project=ReturnType<typeof makePreset>

const input=JSON.parse(readFileSync(process.env.SAVING_STEPS!,'utf8')) as Input
/** Enough turns for all work that can run to have run. A fiber that waited for its turn to save resumes in a later one. */
const settle=async()=>{for(let i=0;i<5;i++)await new Promise(done=>setImmediate(done))}
/** The venue name stands for the content, because a copy keeps it. */
const version=(p:Project)=>Number(p.equipment.name.slice(1))
const template=makePreset(templates.findIndex(t=>t.name==='Willow Track'))
const project=(id:string,ver:number):Project=>{const p=structuredClone(template);p.id=id;p.equipment.name='v'+ver;return p}
const card='card/',whole='project/'

/** Leftovers of the last run are answered with nothing, which the library reports as an error. */
let clearing=false
async function reset(start:State){
 clearing=true
 for(let i=0;storage.writes.length||storage.gets.length||vi.getTimerCount();i++){
 if(i>50)throw new Error('Saves never finish')
 storage.writes.shift()?.resolve();storage.gets.shift()?.resolve(undefined);vi.clearAllTimers();await settle()
 }
 clearing=false
 setPrefs({autoSave:start.auto})
 storage.data.clear()
 for(const [id,ver] of Object.entries(start.disk))if(ver>=0){storage.data.set(whole+id,project(id,ver));storage.data.set(card+id,{id})}
 replace(project(start.id,start.ver),{saved:true});vi.clearAllTimers();await settle()
}
/** Real ids of copies are random. Each takes the letter the model gives it when it first appears. */
let letters=new Map<string,string>()
const letter=(id:string,expected:string)=>{
 if(/^[A-E]$/.test(id))return id
 if(!letters.has(id)&&![...letters.values()].includes(expected))letters.set(id,expected)
 return letters.get(id)??id
}
/** IndexedDB answers in the order it was asked. The model must not have it answer in any other. */
const oldest=(kind:'writes'|'gets')=>{
 const other=storage[kind==='writes'?'gets':'writes'][0]
 if(other&&other.at<storage[kind][0].at)throw new Error('The model has storage answer a later request first')
}
async function act(action:string,from:State,to:State){
 // As Library does in src/ui/Projects.ts
 const library=(id:string)=>launch(openStored(id).pipe(Effect.catch(e=>clearing?Effect.void:Effect.die(e))))
 switch(action){
 case'Edit':edit('Rename venue',p=>{p.equipment.name='v'+to.ver},false);break
 // As a drag in src/ui/Shape.ts does. 9 is `Draft` in the model.
 case'Drag':preview(p=>{p.equipment.name='v9'});break
 case'CancelDrag':endPreview();break
 case'PressSave':launch(save(true));break
 case'ToggleAutosave':setPrefs({autoSave:to.auto});break
 // The model names each new project by how many switches came before it.
 case'OpenNew':launch(openProject(project(['C','D','E'][from.switches],0)));break
 case'OpenStored':library(to.reads.at(-1)!.id);break
 case'SaveCopy':launch(saveCopy('Copy'));break
 case'LeaveWithoutSaving':current().confirmation!.run();break
 case'Stay':dialog();break
 case'TimerFires':vi.runOnlyPendingTimers();break
 case'WriteIsStored':oldest('writes');for(const [key,value] of storage.writes[0].entries)storage.data.set(key,value);break
 case'WriteIsRefused':oldest('writes');break
 case'SaveReturns':{const w=storage.writes.shift()!;if(from.head==='stored')w.resolve();else w.reject(new Error('QuotaExceededError'));break}
 case'ReadReturns':case'CardReturns':{oldest('gets');const g=storage.gets.shift()!;g.resolve(storage.data.get(g.key));break}
 default:throw new Error('The replay does not know the step '+action)
 }
 await settle()
}
/** What both the code and the model can show. Later saves in the queue stay hidden until their turn. */
function code(to:State){
 const e=current(),write=storage.writes[0]?.entries.find(([k])=>k.startsWith(whole))?.[1] as Project|undefined
 const disk:Record<string,number>={A:-1,B:-1,C:-1,D:-1,E:-1}
 for(const [k,v] of storage.data)if(k.startsWith(whole)){const real=k.slice(whole.length);disk[letter(real,to.jobs[0]?.id??to.id)]=version(v as Project)}
 return{
 id:letter(e.project.id,to.id),ver:version(settled().project),shown:version(e.project),dirty:e.dirty,status:e.status,auto:prefsStore.getState().autoSave,timer:vi.getTimerCount()>0,disk,
 saving:write&&{id:letter(write.id,to.jobs[0]?.id),ver:version(write)},writes:storage.writes.length,
 reads:storage.gets.map(g=>g.key.startsWith(card)?'card '+letter(g.key.slice(card.length),to.id):'open '+g.key.slice(whole.length)),
 asked:e.dialog==='confirm',
 }
}
const model=(s:State)=>({
 id:s.id,ver:s.ver,shown:s.drag?9:s.ver,dirty:s.dirty,status:s.status,auto:s.auto,timer:s.timer,disk:s.disk,
 saving:s.jobs[0]&&{id:s.jobs[0].id,ver:s.jobs[0].ver},writes:Math.min(1,s.jobs.length),
 // With `reopen` repaired, the library asks for the project only after the waiting saves.
 reads:s.reads.filter(r=>r.for==='card'||!input.repaired.includes('reopen')||!r.behind).map(r=>r.for+' '+r.id),asked:s.asked.ver>=0,
})
async function walk(start:State,path:{action:string;from:State;to:State}[]){
 letters=new Map();await reset(start)
 const done:string[]=[]
 expect(code(start),'the starting point').toEqual(model(start))
 for(const {action,from,to} of path){
 await act(action,from,to);done.push(action)
 expect(code(to),'The code and the model differ after: '+(start.auto?'autosave on, ':'autosave off, ')+done.join(', ')).toEqual(model(to))
 }
}
beforeAll(()=>{launch(Effect.scoped(Effect.andThen(autoSave,Effect.never)))})

it.each(input.graphs.map((g,i)=>[i+1,g] as const))('the code takes every step of model %i, with the same result',async(_,{states,steps,starts})=>{
 const out=new Map<string,Step[]>(),left=new Set(steps)
 for(const s of steps)out.set(s.from,[...out.get(s.from)??[],s])
 /** The shortest way from here to a step not taken yet. */
 const next=(at:string):Step[]|undefined=>{
 const back=new Map<string,Step|undefined>([[at,undefined]])
 for(const here of back.keys())for(const s of out.get(here)??[]){
 if(left.has(s)){const path=[s];for(let b=back.get(here);b;b=back.get(b.from))path.unshift(b);return path}
 if(!back.has(s.to))back.set(s.to,s)
 }
 }
 let walks=0
 for(const start of starts)for(;;){
 const path:Step[]=[]
 for(let more=next(start);more;more=next(path.at(-1)!.to)){path.push(...more);for(const s of more)left.delete(s)}
 if(!path.length)break
 await walk(states[start],path.map(s=>({action:s.action,from:states[s.from],to:states[s.to]})));walks++
 }
 expect(left.size).toBe(0)
 console.log(`Replayed ${steps.length} steps in ${walks} runs.`)
},300000)

it.each(input.findings)('the real code breaks $rule: $name',async({rule,steps})=>{
 const path=steps.slice(1).map((s,i)=>({action:s.action,from:steps[i].state,to:s.state}))
 await walk(steps[0].state,path)
 const last=steps.at(-1)!.state,now=code(last)
 const stored=Object.values(now.disk),pending=last.jobs.map(j=>j.ver)
 if(rule==='NothingIsLost')expect(last.work.filter(v=>v!==now.ver&&!stored.includes(v)&&!pending.includes(v)&&!last.waived.includes(v))).not.toEqual([])
 else{expect(now.status==='Saved'||!now.dirty).toBe(true);expect(now.disk[now.id]).not.toBe(now.ver)}
})
