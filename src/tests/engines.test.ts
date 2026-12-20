import {afterEach,describe,expect,it} from 'vitest'
import {solve} from '../engine/layout'
import {frames} from '../geometry/structure'
import {makePreset,templates} from '../model/presets'

// JavaScriptCore (Safari, Bun) and V8 (Chrome, Node) can differ in the last bit of `Math.sin`, `cos` and the like.
// Mirrored stands then differ by about 1e-14 m, and an exact comparison let the engine choose between two mirrored places.
// Nudging every result by one unit in the last place stands in for the other engine.
const names=['sin','cos','tan','atan2','atan','asin','acos','exp','log','pow','hypot','cbrt'] as const
const exact=Object.fromEntries(names.map(n=>[n,Math[n]])) as Record<(typeof names)[number],(...a:number[])=>number>
const math=Math as unknown as Record<string,unknown>
const nudge=(sign:number)=>{for(const n of names)math[n]=(...a:number[])=>exact[n](...a)*(1+sign*2**-52)}
const restore=()=>{for(const n of names)math[n]=exact[n]}
afterEach(restore)

/** Every choice the layout makes about concourse rooms and frames, with the positions they lead to. */
function choices(id:number){
 const p=makePreset(id),l=solve(p)
 return {
  main:l.interiors?.main,
  rooms:Object.entries(l.walks).map(([key,w])=>[key,w.bays.map(b=>[b.kind,b.band,b.from,b.to,b.units])]),
  frames:l.decks.map(d=>[d.key,frames(l,p,d).at]),
 }
}
/** Same kinds, bands and counts in the same order, and positions within a millionth of the stand, about 0.1 mm.
 * Frames come from an iterative search that differs by about 1e-8. A different choice moves a room or frame by centimetres. */
function same(a:unknown,b:unknown,path=''):string|undefined{
 if(typeof a==='number'&&typeof b==='number')return Math.abs(a-b)<1e-6?undefined:path+': '+a+' against '+b
 if(Array.isArray(a)&&Array.isArray(b)){
  if(a.length!==b.length)return path+': '+a.length+' against '+b.length
  for(const [i,x] of a.entries()){const d=same(x,b[i],path+'/'+i);if(d)return d}
  return
 }
 if(a&&b&&typeof a==='object'&&typeof b==='object'){
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){const d=same((a as never)[k],(b as never)[k],path+'/'+k);if(d)return d}
  return
 }
 return a===b?undefined:path+': '+String(a)+' against '+String(b)
}

describe('the same layout on every JavaScript engine',()=>{
 // Before the fix, rooms swapped stands or sides, frames moved and the main stand changed on most presets.
 for(const [id] of templates.entries())it('keeps '+makePreset(id).name+' when the last bit of trigonometry changes',()=>{
  const base=choices(id)
  for(const sign of [1,-1]){
   nudge(sign)
   const other=choices(id)
   restore()
   expect(same(base,other),sign>0?'one ulp up':'one ulp down').toBeUndefined()
  }
 },30000)
})
