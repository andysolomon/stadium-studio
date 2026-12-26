/**
 * Checks the Roblox game from the command line: bun roblox/tests/run.ts [--full]
 *
 * The game uses the app's own engine, compiled to Luau. These checks run that compiled engine in the Luau command
 * line and hold it against the app: every venue must solve to the same layout and draw the same parts. Then the
 * game's own sums are checked: the ball's flight, changes to a design, what can be stood on, and the seats. Then a
 * visitor is walked round the game's solid ground in four venues, the furnished clubs and shops of every venue are held
 * against the app's, and last its lifts and escalators.
 * `--full` also compares the close-up drawing and walks all 25 venues, which takes several minutes.
 */
import {execFileSync,spawnSync} from 'node:child_process'
import {join} from 'node:path'
import {differences,luau,luauBin,luauEach} from './compare'
import {drawing,furnished} from './drawing'
import {ground} from './ground'
import {roam} from '../../scripts/roam-audit'
import {seatPaint,seatTable} from '../../src/engine/artwork'
import {solve} from '../../src/engine/layout'
import {makePreset,templates} from '../../src/model/presets'
import {belts,lifts} from '../../src/render/transit'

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
// The clubs and shops as they are when somebody is near, the signs in them, and where "Go to" puts people down.
console.log('\nFurnished clubs and shops, app against game')
const drawnRooms=await luauEach('rooms.luau',templates.map((_,i)=>[String(i+1)]))
for(const id of templates.keys()){
 type Rooms={rooms:number;parts:any[];close:number;astray:number;panels:number;signs:number;lettered:number;wrong:string[]}
 const said=drawnRooms[id]
 if(said instanceof Error){say(false,templates[id].name,String((said as any).stderr||said).slice(-400));continue}
 const theirs:Rooms=JSON.parse(said)
 const ours=furnished(id),d=Object.values(theirs.wrong as Record<string,string>|string[]).slice(0,4),plain=({paint,...x}:any)=>x
 if(ours.length!==theirs.parts.length)d.push(`the app drew ${ours.length} parts and the game ${theirs.parts.length}`)
 else ours.forEach((x,k)=>{const found=differences(plain({...x,job:0}),plain({...theirs.parts[k],job:0}),2e-3);if(found.length)d.push(`${x.job} / ${x.name}: ${found.slice(0,2).join('; ')}`)})
 // Where no room can be walked to, the game never furnishes one.
 if(theirs.rooms&&theirs.astray)d.push(`${theirs.astray} of ${theirs.panels} furnished surfaces are outside the rooms`)
 if(theirs.rooms&&(!theirs.close||!theirs.signs||!theirs.lettered))d.push(`${theirs.rooms} rooms with ${theirs.close} furnished parts, ${theirs.signs} signs and ${theirs.lettered} lines of lettering`)
 say(!d.length,`${templates[id].name}: ${theirs.rooms} rooms, ${theirs.panels} furnished surfaces, ${theirs.signs} signs`,d.slice(0,5).join('\n     '))
}
// The lifts stop and the escalators run where the app has them, and every step of every escalator is set moving.
console.log('\nLifts and escalators, app against game')
for(const id of templates.keys()){
 const p=makePreset(id),l=solve(p),theirs=JSON.parse(luau('transit.luau',String(id+1))) as {moved:number;wrong:number;lifts:unknown[];belts:unknown[];cover:{covered:number;gaps:string}[]}
 const d=differences({lifts:lifts(l).map(({key,stops})=>({key,stops})),belts:belts(l)},{lifts:theirs.lifts,belts:theirs.belts},1e-4),still=theirs.cover.filter(b=>b.covered<1)
 // Nothing else moves: a riser every 0.2 m of the climb, and level steps 0.4 m deep at each end. See escalators() in
 // src/geometry/stairs.ts. A climb that divides evenly by 0.2 m may be drawn with one riser more, by the last bit of the sum.
 const count=(slack:number)=>belts(l).reduce((n,b)=>n+Math.ceil((b.high-b.low)/.2-slack)+2*Math.round(b.flat/.4),0)
 if(theirs.moved<count(1e-9)||theirs.moved>count(-1e-9))d.push(`${count(0)} steps are drawn and ${theirs.moved} blocks move`)
 if(theirs.wrong)d.push(`${theirs.wrong} steps run against their escalator`)
 if(still.length)d.push(`${still.length} escalators have steps that stand still: ${still[0].gaps} from the foot of the first`)
 say(!d.length,`${p.name}: ${theirs.lifts.length} lifts, ${theirs.belts.length} escalators with ${theirs.moved} moving steps`,d.slice(0,4).join('\n     '))
}
console.log(failed?`\n${failed} failed`:'\nAll passed')
process.exit(failed?1:0)
