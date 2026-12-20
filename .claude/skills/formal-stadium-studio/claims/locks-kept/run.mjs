#!/usr/bin/env node
// Runs verification/locks/locks.test.ts on $CODE_ROOT and reports it in the claim contract:
// "compared <n>" with the generated projects that ran, or "differ <n>" and the shrunk case of each property that failed.
// A property named in $FINDINGS is reported apart, as "finding <name>" with its case, or "holds <name>".
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const root=process.env.CODE_ROOT||process.cwd()
const findings=(process.env.FINDINGS||'').split(/\s+/).filter(Boolean)
const out=join(mkdtempSync(join(tmpdir(),'locks-')),'results.json')
const vitest=join(root,'node_modules','.bin','vitest')
if(!existsSync(vitest)){console.log(`no vitest in ${root}/node_modules: run bun install`);process.exit(2)}
const r=spawnSync(vitest,['run','--config','verification/locks/vitest.config.ts'],{cwd:root,encoding:'utf8',env:{...process.env,LOCKS_OUT:out},maxBuffer:1<<26})
if(!existsSync(out)){console.log(`the test wrote no results (exit ${r.status}):\n${`${r.stdout}${r.stderr}`.slice(-3000)}`);process.exit(2)}
const results=JSON.parse(readFileSync(out,'utf8'))
const crashed=results.filter(x=>x.crash)
if(crashed.length){for(const x of crashed)console.log(`${x.name} crashed:\n${x.crash}`);process.exit(2)}

for(const x of results)console.log(`  ${x.name}: ${x.runs} projects, ${x.tally.steps} steps, ${x.tally.changed} of them changed the project${x.tally.delivered?`, ${x.tally.delivered} fit replies`:''}, ${x.seconds} s${x.failed?`, failed after ${x.shrinks} shrinks`:''}`)
const rest=results.filter(x=>!findings.includes(x.name))
const failed=rest.filter(x=>x.failed)
for(const name of findings){
 const x=results.find(y=>y.name===name)
 if(!x){console.log(`no property ${name} ran`);process.exit(2)}
 console.log(x.failed?`finding ${name}\n${x.says}`:`holds ${name}`)
}
if(failed.length){
 console.log(`differ ${failed.length}`)
 for(const x of failed)console.log(`${x.name} fails:\n${x.says}`)
 process.exit(1)
}
console.log(`compared ${rest.reduce((n,x)=>n+x.runs,0)}`)
