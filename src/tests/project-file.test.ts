/** What opening a project file checks, and what it says when something is wrong. */
import {expect,it} from 'vitest'
import {makePreset} from '../model/presets'
import {readProject} from '../model/project'

const file=(change:(p:any)=>void)=>{const p=JSON.parse(JSON.stringify(makePreset()));change(p);return p}

it('names the field that is wrong and what it may hold, never what was there',()=>{
 expect(()=>readProject(null)).toThrow('Invalid project at root.')
 expect(()=>readProject(file(p=>{p.stands.north.tiers[0].rows=900}))).toThrow(/^Invalid project at stands\.north\.tiers\.0\.rows\. Expected a whole number from \d+ to \d+\.$/)
 expect(()=>readProject(file(p=>{p.sport.color='green'}))).toThrow('Invalid project at sport.color. Expected a color such as #1a2b3c.')
 const picture='x'.repeat(50000)
 let said=''
 try{readProject(file(p=>{p.sport.color=picture}))}catch(error){said=(error as Error).message}
 expect(said.length).toBeLessThan(200)
})
it('counts an emoji as one character, as names always have',()=>{
 expect(readProject(file(p=>{p.name='🏟'.repeat(70)})).name).toBe('🏟'.repeat(70))
 expect(()=>readProject(file(p=>{p.name='🏟'.repeat(71)}))).toThrow('Expected at most 70 characters.')
 expect(readProject(file(p=>{p.name='  Harbor  '})).name).toBe('Harbor')
 expect(()=>readProject(file(p=>{p.name='   '}))).toThrow('Expected a name.')
})
it('drops fields it does not know and gives the caller a copy to change',()=>{
 const raw=file(p=>{p.future=true}),p=readProject(raw)
 expect(p).not.toHaveProperty('future')
 p.stands.north.tiers[0].rows++
 expect(raw.stands.north.tiers[0].rows).toBe(p.stands.north.tiers[0].rows-1)
})
