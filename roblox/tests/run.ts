/**
 * Checks the Roblox game from the command line: bun roblox/tests/run.ts [--full]
 *
 * The game uses the app's own engine, compiled to Luau. These checks run that compiled engine in the Luau command
 * line and hold it against the app: every venue must solve to the same layout and draw the same parts. Then the
 * game's own sums are checked: the ball's flight, changes to a design, what can be stood on, and the seats. Then a
 * visitor is walked round the game's solid ground in five venues, the furnished clubs and shops of every venue are held
 * against the app's, and last its lifts and escalators.
 * `--full` also compares the close-up drawing and walks all 25 venues and the Riverside example.
 *
 * The engine is compiled once. Then each section of each venue is a job of its own, and several run at the same time:
 * TEST_WORKERS says how many. `--job <section> <venue>` runs one of them alone, on the engine as last compiled.
 */
import {execFile,execFileSync,spawnSync} from 'node:child_process'
import {availableParallelism} from 'node:os'
import {join} from 'node:path'
import {differences,luau,luauBin,luauEach} from './compare'
import {drawing,furnished} from './drawing'
import {ground} from './ground'
import {roam} from '../../scripts/roam-audit'
import {exposure,jumpHeight} from '../../scripts/exposure-audit'
import {audit as solidity} from '../../scripts/solid-audit'
import {seatPaint,seatTable} from '../../src/engine/artwork'
import {entryPoint} from '../../src/engine/access'
import {playersPoint} from '../../src/geometry/walkout'
import {solve} from '../../src/engine/layout'
import {makePreset,templates} from '../../src/model/presets'
import {readProject} from '../../src/model/project'
import riverside from '../designs/riverside.json'
import {doorsOf,leafOf} from '../../src/geometry/doors'
import {teamVisits} from '../../src/geometry/team-draw'
import {belts,lifts} from '../../src/render/transit'

const here=import.meta.dirname,full=process.argv.includes('--full')
let failed=0
const say=(ok:boolean,what:string,more='')=>{if(!ok)failed++;console.log((ok?'ok   ':'FAIL ')+what+(more?'\n     '+more:''))}

type Section={title:string;ids:number[];run:(id:number)=>void|Promise<void>}
const venues=[...templates.keys()],sections:Record<string,Section>={}

sections.layouts={title:'Layouts, app against game',ids:[0],run(){
for(const [i,line] of luau('layout.luau').trim().split('\n').entries()){
 const theirs=JSON.parse(line),p=makePreset(i);p.id=theirs.project.id
 const l=solve(p),d=differences({project:p,layout:l,entrance:entryPoint(l,true),concourse:entryPoint(l,false),tunnel:playersPoint(p,l)},theirs)
 say(!d.length,`${p.name}: ${theirs.layout.total} seats`,d.slice(0,4).join('\n     '))
}
}}

for(const q of full?[0,1] as const:[0] as const)sections['drawings'+q]={title:`Drawings, app against game, ${q?'close up':'in outline'}`,ids:venues,run(i){
  const t=templates[i]
  let theirs:any[]
  try{theirs=JSON.parse(luau('drawing.luau',String(q),String(i)))}catch(e:any){say(false,t.name,String(e.stderr??e).slice(-400));return}
  const ours=drawing(i,q)
  if(ours.length!==theirs.length){say(false,t.name,`the app drew ${ours.length} parts and the game ${theirs.length}`);return}
  // Inside the tunnels, the concourses and the event level the app lights each wall itself and the game leaves that to Roblox, so colour is not compared there.
  const lit=(x:any)=>x.job==='tunnels'||x.job==='walkout'||x.job==='concourse'||x.job==='undercroft'
  const bad=ours.map((x,k)=>({x,d:differences(lit(x)?{...x,paint:0}:x,lit(x)?{...theirs[k],paint:0}:theirs[k],2e-3)})).filter(x=>x.d.length)
  say(!bad.length,`${t.name}: ${ours.length} parts`,bad.slice(0,4).map(({x,d})=>`${x.job} / ${x.name}: ${d.slice(0,2).join('; ')}`).join('\n     '))
}}

sections.tones={title:'Seat colours, app against game',ids:[0],run(){
for(const [i,line] of luau('tones.luau').trim().split('\n').entries()){
 const p=makePreset(i),l=solve(p),ours={seats:0,red:0,green:0,blue:0}
 for(const d of l.decks){
  const places=seatTable(p,l,d),sample=seatPaint(p,l,d,()=>undefined)
  for(let k=0;k<places.count;k++){
   const row=places.rows[k],tone=sample({u:places.coords[2*k],v:places.coords[2*k+1],section:places.sections[k],row,index:k,number:k-d.rows[row].first})
   ours.seats++;ours.red+=tone>>16&255;ours.green+=tone>>8&255;ours.blue+=tone&255
  }
 }
 const d=differences(ours,JSON.parse(line),0)
 say(!d.length,`${p.name}: ${ours.seats} seats`,d.join('\n     '))
}
}}

for(const [file,what] of [['game.luau','Flight, edits and solid ground'],['seats.luau','Seats and crowd']])sections[file]={title:what,ids:[0],run(){
 const r=spawnSync(luauBin(),['-O2','--codegen',join(here,file)],{encoding:'utf8',maxBuffer:2**30})
 console.log((r.stdout+r.stderr).trim())
 if(r.status!==0)failed++
}}
// A visitor on foot, sent round the game's solid ground as the app's own audit sends one round its drawing: along
// every concourse, up and down every stair, ramp and escalator, out to the seats, and at the walls and guards.
sections.walks={title:'On foot in the game',ids:full?[...venues,templates.length]:[3,12,18,21,24],run(id){
 const project=id===templates.length?readProject(riverside):undefined
 const r=roam(id,1.68,8/60,ground(project??id),undefined,{project})
 say(!r.failed.length&&!r.pokes,`${r.name}: ${r.passed} of ${r.trips} walks`,r.failed.slice(0,4).map(t=>`${t.key} ${t.way}: ${t.note}`).join('\n     ')+(r.pokes?`\n     ${r.pokes} places where something was left between knee and eye`:''))
}}
// What is drawn as a floor or a roof holds people up, and nothing holds them where nothing is drawn. A surveyed canopy is
// left some overhang, high over anywhere there is a way to.
sections.solid={title:'Solid where it is drawn, and only there',ids:full?venues:[0,1,4,20],run(id){
 const {name,floating,hollow}=solidity(id),most=(list:{area:number}[])=>Math.max(0,...list.map(x=>x.area)),show=(x:{what:string;area:number;at:unknown})=>`${x.what} ${x.area} m² at ${x.at}`
 const surveyed=id>=18
 say(most(floating)<=(surveyed?120:35)&&most(hollow)<=(surveyed?400:4),`${name}: ${most(floating)} m² to stand on that is not drawn, ${most(hollow)} m² drawn that holds nobody`,[...floating,...hollow].slice(0,3).map(show).join('\n     '))
}}
// Nobody gets in under the seats, among the frames, by any way there is on foot.
sections.exposure={title:'Closed off from the frame of the building',ids:full?venues:[0,3,11,19,24],run(id){
 const r=exposure(id)
 say(r.bare<=5,`${r.name}: ${r.reached} places reached, ${r.bare} among the frames`,r.ways.slice(0,4).join('\n     '))
 // Stand ends, concourses, landings, lift shafts and the street over a sunken bowl all have a rail, a wall or a door.
 const falls=r.falls.filter(f=>f.drop>4.6)
 say(!falls.length,`${r.name}: nothing to walk off that is higher than ${Math.max(0,...r.falls.map(f=>f.drop))} m`,falls.slice(0,4).map(f=>`${f.drop} m at ${f.from}`).join('\n     '))
}}
// Nor by jumping, which gets over a sill that stops somebody on foot.
sections.jumps={title:'Closed off from somebody who jumps',ids:full?venues:[6],run(id){
 const r=exposure(id,jumpHeight)
 say(r.bare<=5,`${r.name}: ${r.reached} places reached by jumping, ${r.bare} among the frames`,r.ways.slice(0,4).join('\n     '))
}}
// The clubs and shops as they are when somebody is near, the signs in them, and where "Go to" puts people down.
sections.rooms={title:'Furnished clubs and shops, app against game',ids:venues,async run(id){
 type Rooms={rooms:number;parts:any[];close:number;astray:number;panels:number;signs:number;lettered:number;wrong:string[]}
 const [said]=await luauEach('rooms.luau',[[String(id+1)]])
 if(said instanceof Error){say(false,templates[id].name,String((said as any).stderr||said).slice(-400));return}
 const theirs:Rooms=JSON.parse(said)
 const ours=furnished(id),d=Object.values(theirs.wrong as Record<string,string>|string[]).slice(0,4),plain=({paint,...x}:any)=>x
 if(ours.length!==theirs.parts.length)d.push(`the app drew ${ours.length} parts and the game ${theirs.parts.length}`)
 else ours.forEach((x,k)=>{const found=differences(plain({...x,job:0}),plain({...theirs.parts[k],job:0}),2e-3);if(found.length)d.push(`${x.job} / ${x.name}: ${found.slice(0,2).join('; ')}`)})
 // Where no room can be walked to, the game never furnishes one.
 if(theirs.rooms&&theirs.astray)d.push(`${theirs.astray} of ${theirs.panels} furnished surfaces are outside the rooms`)
 if(theirs.rooms&&(!theirs.close||!theirs.signs||!theirs.lettered))d.push(`${theirs.rooms} rooms with ${theirs.close} furnished parts, ${theirs.signs} signs and ${theirs.lettered} lines of lettering`)
 say(!d.length,`${templates[id].name}: ${theirs.rooms} rooms, ${theirs.panels} furnished surfaces, ${theirs.signs} signs`,d.slice(0,5).join('\n     '))
}}
// The lifts stop and the escalators run where the app has them, and every step of every escalator is set moving.
sections.transit={title:'Lifts and escalators, app against game',ids:venues,run(id){
 const p=makePreset(id),l=solve(p),theirs=JSON.parse(luau('transit.luau',String(id+1))) as {moved:number;wrong:number;lifts:unknown[];belts:unknown[];cover:{covered:number;gaps:string}[]}
 const d=differences({lifts:lifts(l).map(({key,stops})=>({key,stops})),belts:belts(l)},{lifts:theirs.lifts,belts:theirs.belts},1e-4),still=theirs.cover.filter(b=>b.covered<1)
 // Nothing else moves: a riser every 0.2 m of the climb, and level steps 0.4 m deep at each end. See escalators() in
 // src/geometry/stairs.ts. A climb that divides evenly by 0.2 m may be drawn with one riser more, by the last bit of the sum.
 const count=(slack:number)=>belts(l).reduce((n,b)=>n+Math.ceil((b.high-b.low)/.2-slack)+2*Math.round(b.flat/.4),0)
 if(theirs.moved<count(1e-9)||theirs.moved>count(-1e-9))d.push(`${count(0)} steps are drawn and ${theirs.moved} blocks move`)
 if(theirs.wrong)d.push(`${theirs.wrong} steps run against their escalator`)
 if(still.length)d.push(`${still.length} escalators have steps that stand still: ${still[0].gaps} from the foot of the first`)
 say(!d.length,`${p.name}: ${theirs.lifts.length} lifts, ${theirs.belts.length} escalators with ${theirs.moved} moving steps`,d.slice(0,4).join('\n     '))
}}

// The doors hang where the app hangs them, give way to whoever walks at them, and "Go to" puts people in the right room.
sections.doors={title:'Doors and the teams\u2019 rooms, app against game',ids:venues,run(id){
 const p=makePreset(id),l=solve(p),theirs=JSON.parse(luau('doors.luau',String(id+1))) as {doors:any[];leaves:any[];rooms:any[];stuck:number;ajar:number;astray:number}
 const doors=doorsOf(p,l),leaves=doors.flatMap(d=>Array.from({length:d.leaves},(_,i)=>leafOf(d,i))),rooms=teamVisits(p,l),list=(x:any)=>Array.isArray(x)?x:[]
 const plain=({tone,...d}:any)=>d,d=differences({doors:doors.map(plain),leaves,rooms},{doors:list(theirs.doors).map(plain),leaves:list(theirs.leaves),rooms:list(theirs.rooms)},1e-4)
 if(theirs.stuck)d.push(`${theirs.stuck} doors do not open for someone who walks through them`)
 if(theirs.ajar)d.push(`${theirs.ajar} doors stay open behind them`)
 if(theirs.astray)d.push(`${theirs.astray} rooms are not where "Go to" puts people`)
 say(!d.length,`${p.name}: ${doors.length} doors, ${rooms.length} rooms for the teams`,d.slice(0,4).join('\n     '))
}}

const job=process.argv.indexOf('--job')
if(job>0){
 await sections[process.argv[job+1]].run(Number(process.argv[job+2]))
 process.exit(failed?1:0)
}
console.log('Compiling the engine to Luau')
execFileSync('bun',[join(here,'../compile/build.ts')],{stdio:'inherit'})
const jobs=Object.entries(sections).flatMap(([key,s])=>s.ids.map(id=>({key,id,out:'',ok:false,done:false})))
// The longest first, so that nothing long is left to run by itself at the end.
const order=['game.luau','walks','jumps','exposure','solid','drawings1','rooms'],rank=(key:string)=>(order.indexOf(key)+order.length+1)%(order.length+1)
const queue=[...jobs].sort((a,b)=>rank(a.key)-rank(b.key))
const run=(j:typeof jobs[number])=>new Promise<void>(done=>{
 execFile(process.execPath,[import.meta.filename,...(full?['--full']:[]),'--job',j.key,String(j.id)],{encoding:'utf8',maxBuffer:2**30},(error,out,err)=>{
  j.out=(out+err).trimEnd();j.ok=!error&&!!j.out;j.done=true
  // A job that stopped without saying what failed is a failure too.
  if(!j.ok&&!/^FAIL /m.test(j.out))j.out+=`\nFAIL ${j.key} ${j.id} stopped: ${String(error?.signal??error?.code??'no output')}`
  done()
 })
})
const workers=Number(process.env.TEST_WORKERS)||Math.max(1,Math.min(6,Math.floor(availableParallelism()/2)))
const working=Array.from({length:workers},async()=>{for(let j=queue.shift();j;j=queue.shift())await run(j)})
await Promise.all(working)
for(const [key,s] of Object.entries(sections)){
 console.log('\n'+s.title)
 for(const j of jobs)if(j.key===key){console.log(j.out.trimStart());if(!j.ok)failed++}
}
const missed=jobs.filter(j=>!j.done).length
if(missed)failed+=missed
console.log(failed?`\n${failed} of ${jobs.length} jobs failed`:`\nAll passed: ${jobs.length} jobs`)
process.exit(failed?1:0)
