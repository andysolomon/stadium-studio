/**
 * The interior brief a project gets when it has none of its own: one saved before interiors had a brief, or a new one.
 * It is read from the building: the sport picks the tradition and its codes, the tiers name the concourse levels, and
 * the suites already drawn are the suites wanted.
 */
import {type Project,sides} from '../model/project'
import {type Archetype,type Interiors,type LevelKind,brief} from './modules'
import {suite} from './standards'

const traditions:Partial<Record<Project['sport']['kind'],Archetype>>={'Soccer':'European football','American football':'American football','Athletics':'World football'}
export function briefFor(p:Project):Interiors{
 const b=brief(traditions[p.sport.kind]??(p.sport.kind==='Custom'?'European football':'Arena'))
 const stands=sides.map(s=>p.stands[s]).filter(s=>s.enabled),tall=stands.reduce((a,s)=>s.tiers.length>a.tiers.length?s:a,stands[0]??p.stands.north)
 // A short tier between two longer ones is a club tier, and its concourse a club concourse.
 const longest=Math.max(...tall.tiers.map(t=>t.rows))
 const levels:LevelKind[]=tall.tiers.map((t,i,all)=>i&&i<all.length-1&&t.rows<=.6*longest?'Club':'Public')
 const seats=p.layout.target,suites=p.suites.enabled&&stands.some(s=>s.suites&&s.tiers.length>p.suites.location+1)
 // The premium share is what the building holds: its suites, and the seats of its club tiers.
 const rows=tall.tiers.reduce((n,t)=>n+t.rows,0),club=tall.tiers.reduce((n,t,i)=>n+(levels[i]==='Club'?t.rows:0),0)/Math.max(1,rows)
 const premium=suites?Math.min(.4,p.suites.count*(suite.seats+suite.stools)/Math.max(1,seats)+club):0
 return{...b,levels,uefa:seats>=8000?4:seats>=4500?3:seats>=1500?2:1,premium,counts:suites?{suite:p.suites.count}:{suite:0,pantry:0,lounge:0}}
}
