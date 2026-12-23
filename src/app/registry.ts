/**
 * The app's state lives in Atoms. One registry holds them, so the components, the 3D stage and the keyboard all read
 * and write the same values.
 */
import {Equal} from 'effect'
import {Atom,AtomRegistry} from 'effect/reactivity'
import {UiAtom} from 'effect/ui'

export const registry=AtomRegistry.make()

/** What a store holds. The mark keeps the UI from comparing two whole designs field by field: a new state is a changed one. */
class State{}
const hold=<S extends object>(state:S):S=>byIdentity(Object.assign(new State,state))
/** Marks something large, so that it equals nothing but itself and no comparison goes through its contents. */
export const byIdentity=Equal.byReferenceUnsafe

export type Change<S>=Partial<S>|((state:S)=>Partial<S>)
/** State that code outside the components reads and writes too. `check` sees every change before it is kept. */
export function store<const Name extends string,S extends object>(name:Name,initial:S,check:(next:S)=>S=next=>next){
 const atom=Atom.make(hold(check(initial))).pipe(Atom.keepAlive,Atom.withLabel(name))
 registry.mount(atom)
 const getState=():S=>registry.get(atom)
 return{
 atom,getState,
 setState(change:Change<S>){
 const state=getState()
 registry.set(atom,hold(check({...state,...(typeof change==='function'?change(state):change)})))
 },
 /** Calls back after each change, until the returned function is called. */
 subscribe(notice:(state:S,before:S)=>void){
 let before=getState()
 return registry.subscribe(atom,state=>{const last=before;before=state;notice(state,last)})
 },
 /** For a component's `reads`. */
 shared:UiAtom.share(atom,{name}),
 }
}
/** One part of a store, for a component that has no use for the rest of it. */
export const part=<const Name extends string,S extends object,A>(name:Name,from:{readonly atom:Atom.Atom<S>},pick:(state:S)=>A)=>
 UiAtom.share(Atom.make(get=>pick(get(from.atom))).pipe(Atom.withLabel(name)),{name})
