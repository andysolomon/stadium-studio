/** The stores that components and the renderer share, and the actions that controls send. */
import {Equal} from 'effect'
import {expect,it} from 'vitest'
import {actions,act,perform} from '../app/actions'
import {store} from '../app/registry'
import {current,replace} from '../app/store'
import {makePreset} from '../model/presets'

it('checks every state of a store before it is kept, and tells what it was before',()=>{
 const counter=store<'Counter',{n:number;step:number}>('Counter',{n:9,step:1},next=>next.n>5?{...next,n:5}:next)
 expect(counter.getState().n).toBe(5)
 const seen:number[][]=[],stop=counter.subscribe((now,before)=>seen.push([before.n,now.n]))
 counter.setState({n:2});counter.setState(s=>({n:s.n+s.step}));counter.setState({n:80})
 stop();counter.setState({n:1})
 expect(seen).toEqual([[5,2],[2,3],[3,5]])
})
it('tells two designs apart by identity, however alike they are',()=>{
 replace(makePreset())
 const {project}=current()
 expect(Equal.equals(project,project)).toBe(true)
 expect(Equal.equals(project,structuredClone(project))).toBe(false)
})
it('does what an action names, in order, and shows what went wrong',()=>{
 const said:string[]=[],test=actions('test',{say:(word:string)=>said.push(word),stop:()=>{throw new Error('Unlock the stand first.')}})
 const both=act.all(test.say('one'),test.say('two'))
 expect(said).toEqual([])
 perform(both)
 expect(said).toEqual(['one','two'])
 perform(test.stop())
 expect(current().notice).toMatchObject({message:'Unlock the stand first.',error:true})
})
