// bun run verify:saving
// Checks the rules for saving and switching projects, then that the code still does what the model says.
import {spawnSync} from 'node:child_process'
import {rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {check,here,readGraph,repaired,root} from './tlc.mjs'

/** Findings: what the code did wrong when the model was written. `Fixed` in Saving.cfg names the ones whose repair is in the code. */
const findings=[
 {repair:'open',rule:'NothingIsLost',name:'an edit made while another project opens is dropped',bounds:{MaxEdits:2,MaxSwitches:1}},
 {repair:'copy',rule:'NothingIsLost',name:'an edit made while a copy is saved is dropped',bounds:{MaxEdits:2,MaxSwitches:1}},
 {repair:'card',rule:'SavedIsTrue',name:'with autosave off, an edit made just after opening a project is marked as saved',bounds:{MaxEdits:1,MaxSwitches:1}},
 {repair:'reopen',rule:'NothingIsLost',name:'opening the same project twice puts the older version back',bounds:{MaxEdits:1,MaxSwitches:2,MaxFails:0}},
 {repair:'drag',rule:'SavedIsTrue',name:'a save during a drag stores a design that was never dropped',bounds:{MaxEdits:0,MaxSwitches:0,MaxFails:0,Drags:true}},
]
/** Deliberate mistakes. Each one must break its rule, or the rule proves nothing. */
const mistakes=[
 {Break:'never ask',rule:'NothingIsLost'},
 {Break:'ignore a refused save',rule:'NothingIsLost',Fixed:['copy','card','reopen'],MaxEdits:1},
 {Break:'no revision check',rule:'SavedIsTrue'},
 {Break:'no queue',rule:'SavedIsTrue'},
 {Break:'forget the timer',rule:'AutosaveCatchesUp'},
]
const repairs=findings.map(f=>f.repair),open=findings.filter(f=>!repaired.includes(f.repair))
const wide={MaxEdits:3,MaxSwitches:2,MaxFails:1,MaxToggles:1,MaxJobs:2,Drags:true}
const words={
 Edit:'you edit',Drag:'you start to drag a point of the outline',CancelDrag:'you press Escape, and the point goes back',PressSave:'you press Save',ToggleAutosave:'you switch autosave',OpenNew:'you create or import a project',OpenStored:'you open a project from the library',
 SaveCopy:'you save a copy',LeaveWithoutSaving:'you leave without saving',Stay:'you stay',TimerFires:'autosave starts',WriteIsStored:'the browser stores the first waiting save',
 WriteIsRefused:'the browser refuses the first waiting save',Overtake:'a later save overtakes',SaveReturns:'the app hears about that save and goes on',ReadReturns:'the stored project arrives',CardReturns:'the library entry arrives',
}
const trail=steps=>steps.map((s,i)=>`\n        ${i}. `+(i?`${words[s.action]} (${s.action})`:`autosave is ${s.state.auto?'on':'off'}`)).join('')
let bad=0
const good=text=>console.log('ok    '+text),fail=text=>{bad++;console.log('FAIL  '+text)}
const dirs=[],run=options=>{const r=check(options);dirs.push(dirname(r.dot));return r}

const all=run({...wide,Fixed:repairs})
if(all.rule)fail(`${all.rule} breaks in a way that is not a known finding:${trail(all.steps)}`)
else good(`${open.length?'apart from the known findings, ':''}every rule holds in all ${all.states.toLocaleString('en-US')} states`)
for(const f of findings){
 const r=run({...f.bounds,shortest:true,Fixed:repairs.filter(x=>x!==f.repair),rules:[f.rule]})
 f.steps=r.steps
 if(!r.rule)fail(`the finding "${f.name}" no longer shows in the model`)
 else if(open.includes(f))console.log(`known ${f.rule}: ${f.name}${trail(r.steps)}`)
 // A repair that is in the code must still be needed, or the model has stopped looking at it.
 else good(`${f.rule} needs the repair "${f.repair}": without it, ${f.name}`)
}
for(const {rule,...m} of mistakes){
 const usual={Fixed:repairs,MaxJobs:2,...m}
 const wrong=run({...usual,rules:[rule]})
 // Without the mistake the rule holds. With every repair on, the first check has shown that already.
 const right=m.Fixed?run({...usual,Break:'none',rules:[rule]}):all
 if(wrong.rule&&!right.rule)good(`${rule} catches the mistake "${m.Break}"`)
 else fail(`${rule} does not catch the mistake "${m.Break}"`)
}
// The code is driven through four small models: the one in Saving.cfg, one that opens projects twice,
// one that switches autosave while two saves wait, and one with drags.
const graphs=[{},{MaxEdits:1,MaxSwitches:2,MaxFails:0},{MaxEdits:1,MaxToggles:1,MaxFails:0,MaxJobs:2},{MaxEdits:1,MaxFails:0,Drags:true}].map(bounds=>readGraph(run({...bounds,rules:[],graph:true}).dot)),file=join(dirs[0],'steps.json')
const count=graphs.reduce((n,g)=>n+g.steps.length,0)
writeFileSync(file,JSON.stringify({repaired,graphs:graphs.map(g=>({...g,states:Object.fromEntries(g.states)})),findings:open.map(({name,rule,steps})=>({name,rule,steps}))}))
const replay=spawnSync('node',[join(root,'node_modules/vitest/vitest.mjs'),'run','--config',join(here,'vitest.config.ts')],{cwd:root,encoding:'utf8',env:{...process.env,SAVING_STEPS:file,NO_COLOR:'1'}})
if(replay.status===0)good(`the code takes all ${count.toLocaleString('en-US')} steps of the four small models with the same result${open.length?', and shows each known finding':''}`)
else fail('the code and the model differ\n'+(replay.stdout+replay.stderr).replace(/^/gm,'        '))
if(!bad)for(const dir of dirs)rmSync(dir,{recursive:true,force:true})
console.log(bad?`\n${bad} check${bad>1?'s':''} failed.`:`\nNothing new. ${open.length} known finding${open.length===1?'':'s'} still open.`)
process.exitCode=bad?1:0
