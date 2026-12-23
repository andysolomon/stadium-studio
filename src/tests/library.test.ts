/** Edits made while a save or a read is on its way. `bun run verify:saving` tries every order; these are the ones that once lost work or stored the wrong design. */
import {Effect} from 'effect'
import {beforeEach,expect,it,vi} from 'vitest'

/** IndexedDB, with each answer held back until the test sends it. */
const storage=vi.hoisted(()=>({data:new Map<string,unknown>(),writes:[] as {entries:[string,unknown][];done:()=>void}[],gets:[] as {key:string;done:(v:unknown)=>void}[]}))
vi.mock('idb-keyval',()=>({
 createStore:()=>({}),entries:async()=>[...storage.data],delMany:async()=>{},
 get:(key:string)=>new Promise(done=>storage.gets.push({key,done})),
 setMany:(entries:[string,unknown][])=>new Promise<void>(done=>{if(entries[0][0]==='recent')done();else storage.writes.push({entries,done})}),
}))

const {current,edit,endPreview,preview,replace}=await import('../app/store')
const {openProject,openStored,save,saveCopy}=await import('../storage/library')
const {launch}=await import('../app/runtime')
const {setPrefs}=await import('../ui/preferences')
const {makePreset}=await import('../model/presets')
type Project=ReturnType<typeof makePreset>

const settle=()=>new Promise(done=>setImmediate(done))
const rename=(name:string)=>edit('Rename venue',p=>{p.equipment.name=name},false)
const named=(id:string,name:string)=>{const p=makePreset();p.id=id;p.equipment.name=name;return p}
const stored=(id:string)=>(storage.data.get('project/'+id) as Project|undefined)?.equipment.name
const keep=(p:Project)=>{storage.data.set('project/'+p.id,structuredClone(p));storage.data.set('card/'+p.id,{id:p.id})}
/** Storage finishes the oldest save, or answers the oldest read. */
const write=async()=>{const w=storage.writes.shift()!;for(const [k,v] of w.entries)storage.data.set(k,structuredClone(v));w.done();await settle()}
const read=async()=>{const g=storage.gets.shift()!;g.done(storage.data.get(g.key));await settle()}
const autosave=(on:boolean)=>setPrefs({autoSave:on})

beforeEach(async()=>{
 while(storage.writes.length||storage.gets.length){storage.writes.shift()?.done();storage.gets.shift()?.done(undefined);await settle()}
 storage.data.clear()
 const a=named('A','first');keep(a);replace(a,{saved:true});await settle()
})

it('keeps an edit made while the project is saved before another one opens',async()=>{
 autosave(true);rename('second')
 launch(openProject(named('C','new')));await settle()
 rename('third')
 await write()
 expect(current().project.id).toBe('A')
 await write()
 expect(stored('A')).toBe('third')
 expect(current().project.id).toBe('C')
})
it('puts an edit made while the original is saved into the copy',async()=>{
 autosave(true);rename('second')
 launch(saveCopy('Copy'));await settle()
 rename('third')
 await write()
 expect(current().project.name).toBe('Copy')
 expect(current().project.equipment.name).toBe('third')
})
it('does not mark an edit as saved when it is made just after a project opens',async()=>{
 autosave(false);keep(named('B','stored'))
 launch(openProject(named('B','stored')));await settle()
 rename('changed')
 await read()
 expect(current().dirty).toBe(true)
 expect(current().status).toBe('Modified')
})
it('keeps an edit when the same project is opened a second time',async()=>{
 autosave(true);keep(named('B','stored'))
 launch(Effect.orDie(openStored('B')));launch(Effect.orDie(openStored('B')));await settle()
 await read();await write()
 rename('changed')
 await read()
 while(storage.writes.length)await write()
 expect(current().project.equipment.name).toBe('changed')
})
it('stores the design as it was before a drag that is still going on',async()=>{
 autosave(false);rename('second')
 preview(p=>{p.equipment.name='dragged'})
 launch(save(true));await settle();await write()
 expect(stored('A')).toBe('second')
 endPreview()
 expect(current().project.equipment.name).toBe('second')
 expect(current().status).toBe('Saved')
})
it('copies the design as it was before a drag that is still going on',async()=>{
 autosave(false)
 preview(p=>{p.equipment.name='dragged'})
 launch(saveCopy('Copy'));await settle();await write()
 expect(current().project.name).toBe('Copy')
 expect(current().project.equipment.name).toBe('first')
 expect(stored(current().project.id)).toBe('first')
})
