// bun scripts/access-audit.ts [--roblox [--compiled]] [--starters] [venue numbers] > access.json
// The catalog includes the imported game example. Verify travel on the
// assembled building, including arrival, level changes and working guards.
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {makePreset,templates} from '../src/model/presets'
import {readProject,type Project} from '../src/model/project'
import {solve} from '../src/engine/layout'
import {bowlFloor,gradeOf} from '../src/engine/plan'
import {applyForm,clearRoof,starterForm,starters} from '../src/engine/reshape'
import {ground} from '../roblox/tests/ground'
import riverside from '../roblox/designs/riverside.json'
import {roam} from './roam-audit'

const args=process.argv.slice(2),game=args.includes('--roblox'),drawn=args.includes('--starters')
// --compiled uses the engine as last compiled, so several venues can be audited at the same time.
if(game&&!args.includes('--compiled'))execFileSync('bun',[join(import.meta.dirname,'../roblox/compile/build.ts')],{stdio:['ignore',2,2]})
const examples=[...templates.map((_,i)=>()=>makePreset(i)),()=>readProject(riverside)]
if(drawn)for(const name of starters)examples.push(()=>{
 const p=makePreset()
 applyForm(p,starterForm(name,bowlFloor(p)))
 p.name=name;p.roof.kind='Freeform';clearRoof(p)
 return readProject(p)
})

function audit(id:number,p:Project){
 const l=solve(p),walks=Object.values(l.walks).filter(w=>w.hosts)
 const gates=walks.reduce((n,w)=>n+w.gates.length,0)
 const halls=walks.reduce((n,w)=>n+(w.lobby===undefined?0:w.gates.length),0)
 const links=walks.flatMap(w=>w.links??[]),split=links.filter(r=>r.end!==undefined).length
 const r=roam(id,1.68,8/60,game?ground(id<templates.length?id:p):undefined,undefined,{project:p})
 const clearance=Math.min(2.31,...Object.values(r.clearance))
 const problems:string[]=[]
 if(!gates||!r.byWay.street||!r.byWay.arrival)problems.push('no tested street route')
 if(walks.some(w=>w.lowLanding!==undefined||w.closedEnds?.length))problems.push('low landing or blocked joint')
 if(r.pokes)problems.push(r.pokes+' intrusions')
 if(r.failed.length)problems.push(r.failed.length+' failed checks')
 if(clearance<1.8)problems.push('less than 1.80 m standing clearance')
 const rise=Math.max(0,...['approach','lobby','lobby joint','street','joint'].map(k=>r.stepHeight[k]??0))
 return {...r,grade:gradeOf(l.plan),gates,halls,split,stairs:links.length-split,clearanceMin:clearance,
  aisleMin:+Math.min(...walks.map(w=>w.aisle)).toFixed(2),entryStepMax:rise,warnings:l.warnings,problems}
}
const ids=args.filter(a=>!a.startsWith('--')).map(Number)
const rows=(ids.length?ids:[...examples.keys()]).map(i=>{
 if(!examples[i])throw new Error('No venue '+i)
 const r=audit(i,examples[i]())
 console.error(i,r.name,r.passed+'/'+r.trips,'entrance step',r.entryStepMax,'clearance',r.clearanceMin,r.problems.join(', '))
 if(r.problems.length){
  process.exitCode=1
  for(const f of r.failed.slice(0,6))console.error(' ',f.key,f.way,f.note,JSON.stringify(f.at))
 }
 return r
})
console.log(JSON.stringify({geometry:game?'Roblox':'Web',trips:rows.reduce((n,r)=>n+r.trips,0),passed:rows.reduce((n,r)=>n+r.passed,0),rows},null,2))
