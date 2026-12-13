import {beforeEach,describe,expect,it} from 'vitest'
import {makePreset,makeTier,setTierCount} from '../model/presets'
import {linkGroup} from '../engine/capacity'
import {solve} from '../engine/layout'
import {current,edit,editStand,editTier,history,replace,resetSelection,select,set,toggleSection} from '../app/store'

const stand=(k:'north'|'south'|'east'|'west')=>current().project.stands[k]
beforeEach(()=>{replace(makePreset(),{initial:true})})

describe('linked stand edits',()=>{
 it('changes linked stands together in one undo step and skips a locked tier',()=>{
 const p=makePreset();linkGroup(p,'north','Pair');replace(p)
 select('north:0')
 editTier('Rows','north',0,t=>t.rows=20)
 expect([stand('north').tiers[0].rows,stand('south').tiers[0].rows]).toEqual([20,20])
 history()
 expect([stand('north').tiers[0].rows,stand('south').tiers[0].rows]).toEqual([34,34])
 edit('Lock',p=>p.stands.south.tiers[0].locked=true,false)
 editTier('Rows','north',0,t=>t.rows=22)
 expect([stand('north').tiers[0].rows,stand('south').tiers[0].rows]).toEqual([22,34])
 })
 it('closes a section on every linked stand even when they started out different',()=>{
 const p=makePreset();linkGroup(p,'north','Pair')
 p.stands.south.tiers[0].disabledSections=[2];replace(p)
 select('north:0')
 toggleSection('north',0,2)
 expect(stand('north').tiers[0].disabledSections).toEqual([2])
 expect(stand('south').tiers[0].disabledSections).toEqual([2])
 toggleSection('north',0,2)
 expect(stand('north').tiers[0].disabledSections).toEqual([])
 expect(stand('south').tiers[0].disabledSections).toEqual([])
 })
 it('ignores edits to a locked stand without adding an undo step',()=>{
 edit('Lock',p=>p.stands.north.locked=true,false)
 const steps=current().undo.length,before=structuredClone(stand('north'))
 select('north')
 expect(editStand('Offset','north',s=>s.offset=9)).toBeFalsy()
 editTier('Rows','north',0,t=>t.rows=12)
 expect(stand('north')).toEqual(before);expect(current().undo).toHaveLength(steps)
 })
})
describe('locks and removed levels',()=>{
 it('keeps a locked tier when its stand or the whole project is reset',()=>{
 edit('Set up',p=>{const t=p.stands.north.tiers[1];t.rows=11;t.locked=true;p.stands.north.tiers[0].rows=9},false)
 for(const target of ['north','stands','root'] as const){
 select(target);resetSelection()
 expect(stand('north').tiers[1]).toMatchObject({rows:11,locked:true})
 }
 expect(stand('north').tiers[0].rows).toBe(34)
 })
 it('starts a re-added tier clean and restores the old one through undo',()=>{
 edit('Set up',p=>{p.hidden=['north:1'];p.seating.overrides['north:1:2']={...p.seating.pattern,kind:'Solid'}},false)
 edit('Tier count',p=>setTierCount(p.stands.north,1),false)
 expect(current().project.hidden).toEqual([]);expect(current().project.seating.overrides).toEqual({})
 history()
 expect(current().project.hidden).toEqual(['north:1'])
 expect(current().project.seating.overrides).toHaveProperty('north:1:2')
 })
 it('selects a surviving part and keeps the layout in step when a selected tier disappears',()=>{
 edit('Add',p=>p.stands.north.tiers.push(makeTier(10,2)),false)
 select('north:2')
 edit('Tier count',p=>setTierCount(p.stands.north,1),false)
 expect(current().selected).not.toContain('north:2')
 expect(current().layout.total).toBe(solve(current().project).total)
 })
})
describe('editing history',()=>{
 it('rejects an invalid edit and leaves the project and history alone',()=>{
 const {project,undo}=current()
 expect(edit('Remove everything',p=>{for(const s of Object.values(p.stands))s.enabled=false})).toBe(false)
 expect(current().project).toBe(project);expect(current().undo).toBe(undo)
 expect(current().notice?.error).toBe(true)
 })
 it('merges a quick slider drag, clears redo on a new edit, and returns to the first value',()=>{
 select('north:0')
 for(const rows of [30,31,32])editTier('Rows','north',0,t=>t.rows=rows)
 expect(current().undo).toHaveLength(1)
 history();expect(stand('north').tiers[0].rows).toBe(34)
 history(true);expect(stand('north').tiers[0].rows).toBe(32)
 history();edit('Radius',p=>p.layout.radius+=3)
 expect(current().redo).toHaveLength(0)
 set({notice:undefined})
 })
})
