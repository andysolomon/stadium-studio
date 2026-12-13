import {solve} from './layout'
import {sides,type Project,type Side,type Tier,clamp} from '../model/project'
import {setTierCount} from '../model/presets'
import {followRows} from './form'
import {venueOf} from './plan'

export function relatedSides(p:Project,side:Side){
 const group=p.stands[side].link
 if(group==='None')return [side]
 return sides.filter(k=>p.stands[k].link===group)
}
export function linkGroup(p:Project,side:Side,mode:'None'|'Pair'|'All'){
 const selected=mode==='All'?sides:mode==='None'?[side]:[side,sides[(sides.indexOf(side)+2)%4]]
 const label=mode==='Pair'?(sides.indexOf(side)%2?'Ends':'Sides'):mode
 for(const k of selected)if(!p.stands[k].locked)p.stands[k].link=label
 for(const k of sides)if(!p.stands[k].locked&&relatedSides(p,k).length===1)p.stands[k].link='None'
}
type Group=Tier[]
function freeGroups(p:Project,only?:Side){
 const groups:Group[]=[],seen=new Set<Side>()
 for(const key of only?[only]:sides){
 if(seen.has(key)||!p.stands[key].enabled)continue
 const linked=relatedSides(p,key).filter(k=>p.stands[k].enabled)
 linked.forEach(k=>seen.add(k))
 if(linked.some(k=>p.stands[k].locked))continue
 const levels=Math.max(...linked.map(k=>p.stands[k].tiers.length))
 for(let j=levels-1;j>=0;j--){
 const group=linked.map(k=>p.stands[k].tiers[j]).filter(Boolean)
 if(group.length&&!group.some(t=>t.locked))groups.push(group)
 }
 }
 return groups
}
export type FitResult={project:Project;before:number;achieved:number;iterations:number;changed:boolean}
export function fitCapacity(source:Project,only?:Side):FitResult{
 const target=source.layout.target,before=solve(source,false).total
 let best=source,achieved=before,iterations=0,base=source
 function assess(p:Project){
 // Drawn outlines stretch with the rows, or the rim would cut the new ones off.
 const form=followRows(p,base,venueOf(base)),tried=form?{...p,layout:{...p.layout,form}}:p
 const n=solve(tried,false).total;iterations++
 if(Math.abs(n-target)<Math.abs(achieved-target)){
 best=structuredClone(tried);achieved=n
 }
 return n
 }
 if(before===target||freeGroups(source,only).length===0)return{project:source,before,achieved,iterations,changed:false}
 const shapes=[structuredClone(source)]
 if(!only&&!source.layout.lockCorners){
 const clone=structuredClone(source)
 for(const c of Object.values(clone.corners)){
 c.enabled=before<target
 if(c.enabled&&c.type==='Open')c.type='Rounded'
 }
 shapes.push(clone)
 }
 if(!only&&!source.layout.lockTiers){
 const clone=structuredClone(source)
 for(const k of sides){
 const s=clone.stands[k]
 if(!s.enabled||s.locked||s.tiers.some(t=>t.locked))continue
 setTierCount(s,s.tiers.length+(before<target?1:-1))
 }
 shapes.push(clone)
 }
 // Vary unlocked rows together first. Every comparison uses the complete seat layout.
 for(const p of shapes){
 const groups=freeGroups(p,only),orig=groups.map(g=>g.map(t=>t.rows))
 let lo=0,hi=100
 for(let i=0;i<14&&target!==achieved;i++){
 const f=(lo+hi)/2
 groups.forEach((g,k)=>g.forEach((t,j)=>t.rows=clamp(Math.round(orig[k][j]*f),1,100)))
 if(assess(p)<target)lo=f
 else hi=f
 }
 }
 for(let pass=0;pass<2&&achieved!==target;pass++){
 for(let k=0;k<freeGroups(best,only).length&&achieved!==target;k++){
 base=best
 const p=structuredClone(best),group=freeGroups(p,only)[k],rows=group.map(t=>t.rows)
 const dir=Math.sign(target-achieved)
 for(const n of [dir,-dir,dir*2]){group.forEach((t,j)=>t.rows=clamp(rows[j]+n,1,100));assess(p)}
 }
 }
 if(!source.layout.lockSpacing&&achieved!==target){
 base=best
 const p=structuredClone(best),groups=freeGroups(p,only),spacing=groups.map(g=>g.map(t=>t.spacing))
 let lo=-.4,hi=.4
 for(let i=0;i<11&&target!==achieved;i++){
 const d=(lo+hi)/2;groups.forEach((g,k)=>g.forEach((t,j)=>t.spacing=clamp(Math.round((spacing[k][j]+d)*1000)/1000,.4,.8)))
 if(assess(p)>target)lo=d
 else hi=d
 }
 }
 return{project:best,before,achieved,iterations,changed:achieved!==before}
}

