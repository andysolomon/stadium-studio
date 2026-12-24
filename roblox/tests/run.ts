/**
 * Checks the Roblox game from the command line: bun roblox/tests/run.ts [--full]
 *
 * The game uses the app's own engine, compiled to Luau. These checks run that compiled engine in the Luau command
 * line and hold it against the app: every venue must solve to the same layout and draw the same parts. Then the
 * game's own sums are checked: the ball's flight, changes to a design, what can be stood on, and the seats. Last, a
 * visitor is walked round the game's solid ground in four venues.
 * `--full` also compares the close-up drawing and walks all 25 venues, which takes several minutes.
 */
import {execFileSync,spawnSync} from 'node:child_process'
import {join} from 'node:path'
import {differences,luau,luauBin} from './compare'
import {drawing} from './drawing'
import {ground} from './ground'
import {roam} from '../../scripts/roam-audit'
import {seatPaint,seatTable} from '../../src/engine/artwork'
import {solve} from '../../src/engine/layout'
import {makePreset,templates} from '../../src/model/presets'

const here=import.meta.dirname,full=process.argv.includes('--full')
let failed=0
const say=(ok:boolean,what:string,more='')=>{if(!ok)failed++;console.log((ok?'ok   ':'FAIL ')+what+(more?'\n     '+more:''))}

console.log('Compiling the engine to Luau')
execFileSync('bun',[join(here,'../compile/build.ts')],{stdio:'inherit'})

console.log('\nLayouts, app against game')
for(const [i,line] of luau('layout.luau').trim().split('\n').entries()){
 const theirs=JSON.parse(line),p=makePreset(i);p.id=theirs.project.id
 const d=differences({project:p,layout:solve(p)},theirs)
 say(!d.length,`${p.name}: ${theirs.layout.total} seats`,d.slice(0,4).join('\n     '))
}

for(const q of full?[0,1] as const:[0] as const){
 console.log(`\nDrawings, app against game, ${q?'close up':'in outline'}`)
 for(const [i,t] of templates.entries()){
  let theirs:any[]
  try{theirs=JSON.parse(luau('drawing.luau',String(q),String(i)))}catch(e:any){say(false,t.name,String(e.stderr??e).slice(-400));continue}
  const ours=drawing(i,q)
  if(ours.length!==theirs.length){say(false,t.name,`the app drew ${ours.length} parts and the game ${theirs.length}`);continue}
  // Inside the tunnels and concourses the app lights each wall itself and the game leaves that to Roblox, so colour is not compared there.
  const lit=(x:any)=>x.job==='tunnels'||x.job==='walkout'||x.job==='concourse'
  const bad=ours.map((x,k)=>({x,d:differences(lit(x)?{...x,paint:0}:x,lit(x)?{...theirs[k],paint:0}:theirs[k],2e-3)})).filter(x=>x.d.length)
  say(!bad.length,`${t.name}: ${ours.length} parts`,bad.slice(0,4).map(({x,d})=>`${x.job} / ${x.name}: ${d.slice(0,2).join('; ')}`).join('\n     '))
 }
}

console.log('\nSeat colours, app against game')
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

for(const [file,what] of [['game.luau','Flight, edits and solid ground'],['seats.luau','Seats and crowd']]){
 console.log('\n'+what)
 const r=spawnSync(luauBin(),['-O2','--codegen',join(here,file)],{encoding:'utf8',maxBuffer:2**30})
 console.log((r.stdout+r.stderr).trim())
 if(r.status)failed++
}
// A visitor on foot, sent round the game's solid ground as the app's own audit sends one round its drawing: along
// every concourse, up and down every stair, ramp and escalator, out to the seats, and at the walls and guards.
console.log('\nOn foot in the game')
for(const id of full?templates.map((_,i)=>i):[3,12,18,21]){
 const r=roam(id,1.68,8/60,ground(id))
 say(!r.failed.length&&!r.pokes,`${r.name}: ${r.passed} of ${r.trips} walks`,r.failed.slice(0,4).map(t=>`${t.key} ${t.way}: ${t.note}`).join('\n     ')+(r.pokes?`\n     ${r.pokes} places where something was left between knee and eye`:''))
}
console.log(failed?`\n${failed} failed`:'\nAll passed')
process.exit(failed?1:0)
