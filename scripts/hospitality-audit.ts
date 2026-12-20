// bun scripts/hospitality-audit.ts > .source/hospitality.json
import {makePreset,templates} from '../src/model/presets'
import {readProject} from '../src/model/project'
import {briefFor} from '../src/interiors/brief'
import {solve} from '../src/engine/layout'
import {hospitalityStudy} from '../src/engine/hospitality-study'
import {planFit} from '../src/geometry/band-review'

const projects=templates.map((_,i)=>makePreset(i))
const stack=makePreset(0)
for(const [side,stand] of Object.entries(stack.stands))stand.suites=side==='north'
stack.name='Single raised stand study'
stack.stands.north.tiers[1].elevation=15
stack.suites.count=10
stack.interiors=briefFor(stack)
stack.interiors.counts.suite=50
projects.push(stack)
const inputs=projects.map(p=>({p,l:solve(p)}))
const results=inputs.map(({p,l},i)=>{
 const saved=JSON.stringify(p),fit=JSON.stringify(l.interiors)
 const study=hospitalityStudy(p,l,planFit(p,l)),reopened=readProject(JSON.parse(saved))
 const total=study.proposals.reduce((n,x)=>n+x.count,0)
 if(study.remaining+total!==Math.max(0,study.requested-l.suites))throw Error('Count mismatch '+p.name)
 if(saved!==JSON.stringify(p)||fit!==JSON.stringify(l.interiors))throw Error('Modified project '+p.name)
 if(JSON.stringify(study)!==JSON.stringify((r=>hospitalityStudy(reopened,r,planFit(reopened,r)))(solve(reopened))))throw Error('Reopen mismatch '+p.name)
 for(const b of study.proposals){
  const link=study.links.find(x=>x.side===b.side&&x.level===b.level)
  if(!link?.stops.includes(b.floor)||link.stops.some((y,j)=>j&&y<=link.stops[j-1]))throw Error('Missing stair '+p.name)
  if(b.floor+b.height>b.limit+1e-6||b.count*p.suites.width>b.frontage-1+1e-6)throw Error('Envelope '+p.name)
 }
 return {preset:i<templates.length?i:null,name:p.name,seats:l.total,total,...study}
})
let total=0
const ms=[]
for(let i=0;i<60;i++){
 const start=performance.now()
 for(const {p,l} of inputs)total+=hospitalityStudy(p,l,planFit(p,l)).remaining
 if(i>=10)ms.push(performance.now()-start)
}
console.log(JSON.stringify({results,ms,medianMs:ms.toSorted((a,b)=>a-b)[25],total},null,2))
