/** Property tests of one promise: no edit changes a locked stand or a locked tier, until someone unlocks it.
 *  Each run builds a project from a template with random links, settings and locks, opens it in the real store,
 *  and makes a random series of edits through the real entry points. After every step, each stand that was locked,
 *  and each locked tier of an unlocked stand, must be as it was. Capacity fitting goes through the real
 *  `runCapacity` and the real worker module, with the reply held back so that other edits can come first.
 *  Results go to $LOCKS_OUT as JSON, for the claim's run.mjs to report. */
import {writeFileSync} from 'node:fs'
import * as fc from 'fast-check'
import {it,vi} from 'vitest'
import {clamp,corners,layers,mirrors,shapes,sides,sports,tierKey,type Project,type Side,type Target} from '../../src/model/project'
import {linkGroup,type FitResult} from '../../src/engine/capacity'
import {makePreset,setShape,setSport,resizeBowlToSport,setTierCount,templates,variationScopes,vary} from '../../src/model/presets'
import {applyForm,clearRoof,mirrorForm,movePoint,pointsOf,raiseRoof,removePoint,sculptRoof,shapeLayers,starterForm,starters,traceForm,type ShapeLayer} from '../../src/engine/reshape'
import {bowlFloor} from '../../src/engine/plan'
import {copyStandLayout,current,edit,editStand,editTier,history,reorderTier,replace,resetSelection,select,set,toggleSection,toggleStand,type ArtworkScope} from '../../src/app/store'
import {applyPattern,discardPattern,stagePattern} from '../../src/app/art'
import {runCapacity} from '../../src/ui/Capacity'

// The browser's Worker, replaced by one that holds each message until a step hands it to the real worker module.
type Message={project:Project;side?:Side}
type Reply={ok:boolean;result:FitResult;error:string}
const held:{worker?:FakeWorker;data?:Message}={}
class FakeWorker{
 onmessage?:(ev:{data:Reply})=>void;onerror?:()=>void
 postMessage(data:Message){held.worker=this;held.data=structuredClone(data)}
 terminate(){}
}
vi.stubGlobal('Worker',FakeWorker)
// The real src/workers/capacity.worker.ts, run in this thread. `self` exists only while it runs.
const scope:{onmessage?:(ev:{data:Message})=>void;postMessage:(m:Reply)=>void}={postMessage:m=>{answer=m}}
let answer:Reply|undefined
const g=globalThis as unknown as {self?:unknown}
g.self=scope
await import('../../src/workers/capacity.worker')
delete g.self
function worker(data:Message):Reply{
 answer=undefined;g.self=scope
 try{scope.onmessage!({data:structuredClone(data)})}finally{delete g.self}
 return answer!
}

// A clock that moves by each step's gap, so that quick edits merge into one undo step as they do for a person.
let clock=0
vi.spyOn(performance,'now').mockImplementation(()=>clock)

type Of<A>=A extends fc.Arbitrary<infer T>?T:never

// Projects -------------------------------------------------------------------------------------------------

const side=fc.constantFrom(...sides)
const chance=(percent:number)=>fc.integer({min:0,max:99}).map(n=>n<percent)
const tweak=fc.oneof(
 fc.record({side,set:fc.constantFrom('roof','facade','suites','enabled' as const),value:fc.boolean()}),
 fc.record({side,set:fc.constant('tiers' as const),value:fc.integer({min:1,max:4})}),
 fc.record({side,set:fc.constant('paint' as const),value:fc.integer({min:0,max:3})}),
)
type Tweak=typeof tweak extends fc.Arbitrary<infer T>?T:never
const setup=(surveyed:boolean,stands=35,tiers=30)=>fc.record({
 template:surveyed?fc.oneof({weight:4,arbitrary:fc.integer({min:0,max:17})},{weight:1,arbitrary:fc.integer({min:18,max:templates.length-1})}):fc.integer({min:0,max:17}),
 links:fc.array(fc.record({side,mode:fc.constantFrom('None','Pair','All' as const)}),{maxLength:2}),
 tweaks:fc.array(tweak,{maxLength:4}),
 standLocks:fc.array(chance(stands),{minLength:4,maxLength:4}),
 tierLocks:fc.array(fc.array(chance(tiers),{minLength:4,maxLength:4}),{minLength:4,maxLength:4}),
 target:fc.integer({min:-25000,max:25000}),
})
type Setup=Of<ReturnType<typeof setup>>
function build(s:Setup,drawn:string|undefined):Project{
 const p=makePreset(s.template)
 for(const l of s.links)linkGroup(p,l.side,l.mode)
 for(const t of s.tweaks)apply(p,t)
 if(!sides.some(k=>p.stands[k].enabled))p.stands.north.enabled=true
 if(drawn)sculptRoof(p,starterForm(drawn,p.layout.floor??bowlFloor(p)))
 sides.forEach((k,i)=>{
 s.tierLocks[i].forEach((v,j)=>{const t=p.stands[k].tiers[j];if(t)t.locked=v})
 p.stands[k].locked=s.standLocks[i]
 })
 p.layout.target=clamp(p.layout.target+s.target,100,300000);p.layout.mode='Target'
 return p
}
const paints=['#aa3355','#2266aa','#f0c000','#118844']
function apply(p:Project,t:Tweak){
 const s=p.stands[t.side]
 if(t.set==='tiers')setTierCount(s,t.value)
 else if(t.set==='paint')s.tiers[t.value%s.tiers.length].paint=paints[t.value]
 else s[t.set]=t.value
}
const describe=(s:Setup,drawn?:string)=>{
 const locks=sides.flatMap((k,i)=>s.standLocks[i]?[k+' stand']:s.tierLocks[i].flatMap((v,j)=>v?[`${k}:${j}`]:[]))
 return`${templates[s.template].name}${drawn?`, drawn from ${drawn}`:''}${s.links.length?`, linked ${s.links.map(l=>`${l.side} ${l.mode}`).join(', ')}`:''}${s.tweaks.length?`, with ${s.tweaks.map(t=>`${t.side} ${t.set}=${t.value}`).join(', ')}`:''}; locked: ${locks.join(', ')||'nothing'}`
}

// Steps --------------------------------------------------------------------------------------------------

const gap=fc.constantFrom(100,1000)
const targets:Target[]=['root',...layers,...sides,...corners,...sides.flatMap(k=>[0,1,2,3].map(i=>tierKey(k,i)))]
const target=fc.constantFrom(...targets)
const selection=fc.uniqueArray(target,{minLength:1,maxLength:3})
const standValue=fc.constantFrom(['offset',4],['offset',0],['start',3],['end',2],['roof',true],['roof',false],['facade',true],['facade',false],['suites',true],['suites',false],['enabled',true],['enabled',false],['name','Renamed'],['roofDepth',12],['roofDepth',null],['facadeStyle',null])
const tierValue=fc.constantFrom(['rows',12],['rows',40],['depth',.9],['rise',.5],['spacing',.6],['sections',12],['elevation',3],['front',2],['paint','#aa3355'],['rake','Sightline'],['rake','Manual'],['accessible',4],['rail',true],['portals',3],['name','Club'],['disabledSections',[1]])
const plain=[
 fc.record({t:fc.constant('stand' as const),side,sel:selection,linked:fc.boolean(),set:standValue,gap}),
 fc.record({t:fc.constant('tiers' as const),side,sel:selection,n:fc.integer({min:1,max:4}),add:fc.boolean(),gap}),
 fc.record({t:fc.constant('tier' as const),side,index:fc.nat(3),sel:selection,set:tierValue,gap}),
 fc.record({t:fc.constant('section' as const),side,index:fc.nat(3),section:fc.nat(11),gap}),
 // Resetting a whole stand, all stands or the stadium is where locked parts are kept by hand, so it is asked for half the time.
 fc.record({t:fc.constant('reset' as const),target:fc.oneof(fc.constantFrom<Target>(...sides,'stands','root'),target),gap}),
 fc.record({t:fc.constant('link' as const),side,mode:fc.constantFrom('None','Pair','All' as const),gap}),
 // Asymmetric is the one shape that takes tiers away (from the east and west stands), so it is asked for a third of the time.
 fc.record({t:fc.constant('shape' as const),kind:fc.oneof({weight:1,arbitrary:fc.constant('Asymmetric' as const)},{weight:2,arbitrary:fc.constantFrom(...shapes)}),gap}),
 fc.record({t:fc.constant('sport' as const),kind:fc.constantFrom(...Object.keys(sports) as (keyof typeof sports)[]),how:fc.constantFrom('set','default','resize' as const),gap}),
 fc.record({t:fc.constant('vary' as const),scope:fc.constantFrom(...variationScopes),seed:fc.integer({min:1,max:5000}),gap}),
 fc.record({t:fc.constant('reorder' as const),side,index:fc.nat(3),action:fc.constantFrom('duplicate','delete' as const),gap}),
 fc.record({t:fc.constant('toggle stand' as const),side,gap}),
 fc.record({t:fc.constant('copy layout' as const),side,gap}),
 fc.record({t:fc.constant('paint' as const),scope:fc.constantFrom<ArtworkScope>('All seats','Stand','Tier','Section'),sel:target,kind:fc.constantFrom('Solid','Rows','Blocks'),gap}),
]
const locking=[
 // The scene tree offers Lock only on stands and tiers.
 fc.record({t:fc.constant('lock' as const),target:fc.constantFrom<Target>(...sides,...sides.flatMap(k=>[0,1,2,3].map(i=>tierKey(k,i)))),gap}),
 fc.record({t:fc.constant('unlock' as const),side,index:fc.option(fc.nat(3),{nil:undefined}),gap}),
 fc.record({t:fc.constant('undo' as const),gap}),
 fc.record({t:fc.constant('redo' as const),gap}),
]
const fitting=[
 fc.record({t:fc.constant('fit' as const),side:fc.option(side,{nil:undefined}),spacing:fc.boolean(),corners:fc.boolean(),tiers:fc.boolean(),target:fc.option(fc.integer({min:2000,max:120000}),{nil:undefined}),gap}),
 fc.record({t:fc.constant('fit returns' as const),gap}),
]
const layer=fc.constantFrom(...shapeLayers)
const shaping=[
 fc.record({t:fc.constant('move point' as const),layer,point:fc.nat(30),de:fc.integer({min:-12,max:12}),ds:fc.integer({min:-12,max:12}),gap}),
 fc.record({t:fc.constant('remove point' as const),layer,point:fc.nat(30),gap}),
 fc.record({t:fc.constant('mirror' as const),mirror:fc.constantFrom(...mirrors),gap}),
 fc.record({t:fc.constant('raise the roof' as const),gap}),
]
const reshaping=[
 fc.record({t:fc.constant('start from' as const),name:fc.constantFrom(...starters),gap}),
 fc.record({t:fc.constant('sculpt the roof' as const),layer:fc.constantFrom<ShapeLayer>('edge','lift'),gap}),
]
type Step=Of<typeof plain[number]>|Of<typeof locking[number]>|Of<typeof fitting[number]>|Of<typeof shaping[number]>|Of<typeof reshaping[number]>

const say=(s:Step)=>Object.entries(s).filter(([k])=>k!=='gap'&&k!=='t').map(([k,v])=>`${k}=${JSON.stringify(v)}`).join(' ')

/** The scene tree offers only tiers that exist: a generated tier key is taken to the stand's tiers. */
function existing(t:Target):Target{
 const [k,i]=t.split(':') as [Side,string|undefined]
 if(i===undefined||!sides.includes(k))return t
 return tierKey(k,Number(i)%current().project.stands[k].tiers.length)
}
/** What a person's action does, by the entry point the app's control calls. Lines marked "as" repeat the control's one-line handler in that file. */
function act(s:Step){
 clock+=s.gap
 const e=current(),p=e.project
 switch(s.t){
 case 'stand':
 // TierEditor.tsx StandEditor: setValue -> editStand
 set({selected:s.sel.map(existing)});editStand('Stand '+s.set[0],s.side,st=>Object.assign(st,{[s.set[0]]:s.set[1]}),s.linked);return
 case 'tiers':
 set({selected:s.sel.map(existing)})
 // as TierEditor.tsx "Number of tiers", and SceneTree.tsx "Add tier"
 if(!s.add)editStand('Tier count',s.side,st=>{if(!st.tiers.slice(s.n).some(t=>t.locked))setTierCount(st,s.n)})
 else if(!p.stands[s.side].locked&&p.stands[s.side].tiers.length<4)edit('Add tier',q=>setTierCount(q.stands[s.side],p.stands[s.side].tiers.length+1),false)
 return
 case 'tier':{
 const index=s.index%p.stands[s.side].tiers.length
 set({selected:s.sel.map(existing)})
 // TierEditor.tsx TierEditor: patch -> editTier
 editTier(s.set[0],s.side,index,t=>Object.assign(t,{[s.set[0]]:structuredClone(s.set[1])}));return
 }
 case 'section':toggleSection(s.side,s.index%p.stands[s.side].tiers.length,s.section);return
 case 'reset':select(existing(s.target));resetSelection();return
 case 'link':edit('Change linked stands',q=>linkGroup(q,s.side,s.mode),false);return // as TierEditor.tsx Linked
 case 'shape':
 // as Capacity.tsx "Shape", which offers Surveyed and Freeform only to a project that has their outline
 if(s.kind==='Surveyed'&&!p.layout.survey||s.kind==='Freeform'&&!p.layout.form)return
 edit('Change shape',q=>setShape(q,s.kind),false);return
 case 'sport': // as TierEditor.tsx PitchEditor
 if(s.how==='set')edit('Sport',q=>setSport(q,s.kind),false)
 else if(s.how==='default')edit('Default dimensions',q=>setSport(q,q.sport.kind),false)
 else edit('Resize bowl to sport',q=>resizeBowlToSport(q),false)
 return
 case 'vary':{ // as Projects.tsx VariationDialog
 const v=structuredClone(p);vary(v,s.scope,s.seed)
 edit('Generate variation',q=>Object.assign(q,v),false);return
 }
 case 'reorder':reorderTier(tierKey(s.side,s.index%p.stands[s.side].tiers.length),s.action);return // SceneTree.tsx Duplicate tier, Remove tier
 case 'toggle stand':toggleStand(s.side);return // SceneTree.tsx Remove stand, Restore stand
 case 'copy layout':copyStandLayout(s.side,sides[(sides.indexOf(s.side)+2)%4]);return // TierEditor.tsx Copy layout to the opposite stand
 case 'paint':
 select(existing(s.sel));set({scope:s.scope,view:'Mosaic'});discardPattern()
 stagePattern({kind:s.kind as never,primary:'#aa3355'});applyPattern();return
 case 'lock':{ // as SceneTree.tsx "Lock" and "Unlock", which is disabled on a tier of a locked stand
 const [k,i]=existing(s.target).split(':') as [Side,string|undefined]
 if(!sides.includes(k)||i!==undefined&&(p.stands[k].locked||!p.stands[k].tiers[Number(i)]))return
 edit('Lock component',q=>{const st=q.stands[k],v=i===undefined?st:st.tiers[Number(i)];v.locked=!v.locked});return
 }
 case 'unlock':{ // as TierEditor.tsx LockNotice
 const st=p.stands[s.side],index=s.index===undefined?undefined:s.index%st.tiers.length
 if(!st.locked&&(index===undefined||!st.tiers[index].locked))return
 edit('Unlock component',q=>{if(st.locked)q.stands[s.side].locked=false;else if(index!==undefined)q.stands[s.side].tiers[index].locked=false});return
 }
 case 'undo':history();return
 case 'redo':history(true);return
 case 'fit': // as Capacity.tsx Capacity, then the real runCapacity
 if(s.target!==undefined)edit('Set target',q=>{q.layout.target=s.target!;q.layout.mode='Target'})
 edit('Spacing lock',q=>q.layout.lockSpacing=!s.spacing)
 edit('Corner lock',q=>q.layout.lockCorners=!s.corners)
 edit('Tier count lock',q=>q.layout.lockTiers=!s.tiers)
 if(current().project.layout.mode!=='Target')edit('Capacity mode',q=>q.layout.mode='Target')
 runCapacity(s.side);return
 case 'fit returns':returnFit();return
 default:return shape(s)
 }
}
/** The worker answers the message it holds, and the page takes the answer. */
function returnFit(){
 const {worker:w,data}=held
 if(!w||!data)return
 held.worker=held.data=undefined
 const reply=worker(data)
 tally.delivered++
 if(reply.ok){
 const changed=differences(data.project,reply.result.project,{unlock:new Set(),restore:new Set()})
 if(changed.length)throw new Broken(`fitCapacity(${data.side??'all stands'}) returned ${changed.join('; ')}`)
 }
 w.onmessage?.({data:reply})
}

// as Shape.tsx: formOf, apply, commit, and the "Start from", "Sculpt the roof", "Raise the roof" and "Mirror" controls, which call the real sculptRoof and applyForm
const roofed=(p:Project)=>p.layout.shape==='Freeform'?p.roof.kind==='Freeform':p.roof.kind!=='None'
const onRoof=(l:ShapeLayer)=>l==='edge'||l==='lift'
const formOf=()=>{const e=current();return e.project.layout.shape==='Freeform'&&e.project.layout.form?e.project.layout.form:traceForm(e.project,e.layout)}
const applied=(l:ShapeLayer,form:ReturnType<typeof formOf>)=>(p:Project)=>applyForm(p,form,l==='front'||l==='rim'||p.layout.shape!=='Freeform')
function shape(s:Step){
 const {project:p,layout:l}=current()
 if(p.layout.shape==='Surveyed')return
 switch(s.t){
 case 'move point':case 'remove point':{
 if(onRoof(s.layer)&&!roofed(p))return
 const form=formOf(),points=pointsOf(form,s.layer)
 if(!points.length)return
 const i=s.point%points.length,q=points[i]
 const next=s.t==='move point'?movePoint(form,p,s.layer,i,q.e+s.de,q.s+s.ds):removePoint(form,s.layer,i)
 if(next!==form)edit(s.t==='move point'?'Move point':'Remove point',applied(s.layer,next),s.t==='move point')
 return
 }
 case 'mirror':edit('Mirror outlines',q=>applyForm(q,mirrorForm(formOf(),s.mirror)),false);return
 case 'raise the roof':if(l.clash)edit('Raise the roof',q=>{if(q.layout.form&&l.clash)q.layout.form=raiseRoof(q.layout.form,l.clash);clearRoof(q)},false);return
 case 'start from':
 edit('Start from '+s.name,q=>sculptRoof(q,starterForm(s.name,q.layout.floor??bowlFloor(q))),false);return
 case 'sculpt the roof':{
 if(roofed(p))return
 const form=formOf()
 edit('Sculpt the roof',q=>sculptRoof(q,form,q.layout.shape!=='Freeform'),false);return
 }
 }
}

// The rule -----------------------------------------------------------------------------------------------

class Broken extends Error{}
let tally={steps:0,changed:0,delivered:0,kinds:{} as Record<string,number>,said:{} as Record<string,number>}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
/** What changed in each part that `before` has locked, apart from what `free` allows. */
function differences(before:Project,after:Project,free:Free):string[]{
 const out:string[]=[]
 const compare=(name:string,a:Record<string,unknown>|undefined,b:Record<string,unknown>|undefined,skip:string[])=>{
 if(free.restore.has(name))return
 if(!a||!b){if(a!==b)out.push(`${name} ${b?'appeared':'is gone'}`);return}
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
 if(skip.includes(k)||k==='locked'&&free.unlock.has(name)&&b.locked===false)continue
 if(!same(a[k],b[k]))out.push(`${name} ${k}: ${JSON.stringify(a[k])?.slice(0,60)} -> ${JSON.stringify(b[k])?.slice(0,60)}`)
 }
 }
 for(const k of sides){
 const a=before.stands[k],b=after.stands[k]
 if(a.locked){
 compare(k,a,b,['tiers'])
 if(a.tiers.length!==b.tiers.length&&!free.restore.has(k))out.push(`${k} tiers: ${a.tiers.length} -> ${b.tiers.length}`)
 a.tiers.forEach((t,i)=>compare(`${k}:${i}`,t,b.tiers[i],[]))
 }else a.tiers.forEach((t,i)=>{if(t.locked)compare(`${k}:${i}`,t,b.tiers[i],[])})
 }
 return out
}
/** What a step may do to locked parts. `unlock`: parts whose lock it may take off, and nothing else. `restore`: parts that undo or redo
 *  may change freely, because the design it brings back does not have them locked: the step being undone or redone put that lock
 *  there or took it off. A part locked both now and in the design brought back must stay as it is. */
type Free={unlock:Set<string>;restore:Set<string>}
const lockedIn=(p:Project,part:string)=>{
 const [k,i]=part.split(':') as [Side,string|undefined],st=p.stands[k]
 return i===undefined?st.locked:st.locked||!!st.tiers[Number(i)]?.locked
}
function freed(s:Step):Free{
 const e=current(),none=new Set<string>()
 if(s.t==='lock')return{unlock:new Set([existing(s.target)]),restore:none}
 if(s.t==='unlock'){const st=e.project.stands[s.side];return{unlock:new Set(st.locked?[s.side]:s.index===undefined?[]:[tierKey(s.side,s.index%st.tiers.length)]),restore:none}}
 const step=s.t==='undo'?e.undo.at(-1):s.t==='redo'?e.redo.at(-1):undefined
 if(!step)return{unlock:none,restore:none}
 const parts=sides.flatMap(k=>[k as string,...e.project.stands[k].tiers.map((_,i)=>tierKey(k,i) as string)])
 return{unlock:none,restore:new Set(parts.filter(part=>lockedIn(e.project,part)&&!lockedIn(step.project,part)))}
}
function check(s:Setup,steps:Step[],drawn?:string){
 held.worker=held.data=undefined;set({busy:''})
 replace(build(s,drawn))
 const done:string[]=[]
 for(const step of [...steps,{t:'fit returns',gap:100} as Step]){
 const before=current().project,free=freed(step),said=current().notice
 done.push(`${step.t} ${say(step)}`.trim())
 try{act(step)}catch(err){
 if(err instanceof Broken)throw new Broken(`${describe(s,drawn)}\n${done.map((d,i)=>`  ${i+1}. ${d}`).join('\n')}\n  ${err.message}`)
 throw err
 }
 tally.steps++
 if(current().project!==before){tally.changed++;tally.kinds[step.t]=(tally.kinds[step.t]??0)+1}
 const notice=current().notice
 if(notice&&notice!==said&&(notice.error||step.t==='fit returns')){const m=notice.message.replace(/[\d,]+/g,'#').slice(0,60);tally.said[m]=(tally.said[m]??0)+1}
 const changed=differences(before,current().project,free)
 if(changed.length)throw new Broken(`${describe(s,drawn)}\n${done.map((d,i)=>`  ${i+1}. ${d}`).join('\n')}\n  changed: ${changed.join('; ')}`)
 }
}

// The properties -----------------------------------------------------------------------------------------

const runs=Number(process.env.LOCKS_RUNS||600),seed=Number(process.env.LOCKS_SEED||7)
const series=(arbs:fc.Arbitrary<Step>[],max:number)=>fc.array(fc.oneof(...arbs),{minLength:1,maxLength:max})
/** Some edits, a fit, usually nothing before its reply but sometimes an edit, then more of the same. */
// A lock or unlock while the worker runs is what a late reply must not undo, so those come up as often as all other edits together.
const between=fc.oneof({weight:3,arbitrary:fc.constant([] as Step[])},{weight:2,arbitrary:fc.array(fc.oneof({weight:1,arbitrary:fc.oneof(...plain)},{weight:1,arbitrary:fc.oneof(...locking)}),{minLength:1,maxLength:2})})
const fitSeries=fc.tuple(fc.array(fc.oneof(...plain,...locking),{maxLength:2}),fitting[0],between,fc.array(fc.oneof(...fitting,...plain,...locking),{maxLength:3}))
 .map(([pre,fit,mid,post])=>[...pre,fit,...mid,{t:'fit returns',gap:100} as Step,...post])
const properties:{name:string;runs:number;property:fc.IProperty<never>}[]=[
 {name:'edits_keep_locks',runs,property:fc.property(setup(true),series([...plain,...locking],6),(s,steps)=>check(s,steps)) as never},
 {name:'fit_keeps_locks',runs:Math.ceil(runs/2),property:fc.property(setup(true,20,25),fitSeries,(s,steps)=>check(s,steps)) as never},
 {name:'drawn_shape_edits_keep_locks',runs:Math.ceil(runs/4),property:fc.property(setup(false),fc.constantFrom(...starters),series([...shaping,...shaping,...locking,plain[0],plain[2]],5),(s,name,steps)=>check(s,steps,name)) as never},
 // A surveyed venue can be reshaped once a variation or a new shape takes it off 'Surveyed': its survey stays until applyForm.
 {name:'shape_edits_keep_locks',runs:Math.ceil(runs/4),property:fc.property(setup(true),series([...shaping,...reshaping,...locking,plain[0],plain[6],plain[8],plain[8]],6),(s,steps)=>check(s,steps)) as never},
]
const only=process.env.LOCKS_ONLY?.split(/\s+/).filter(Boolean)
it('no edit changes a locked stand or tier',()=>{
 const results=[]
 for(const {name,runs:numRuns,property} of properties){
 if(only?.length&&!only.includes(name))continue
 const started=Date.now()
 tally={steps:0,changed:0,delivered:0,kinds:{},said:{}}
 const r=fc.check(property,{seed,numRuns,interruptAfterTimeLimit:Number(process.env.LOCKS_LIMIT||1_200_000)})
 const error=r.errorInstance
 results.push({name,runs:r.numRuns,failed:r.failed,shrinks:r.numShrinks,seconds:(Date.now()-started)/1000,tally,
 says:r.failed?(error instanceof Error?error.message:String(error)):undefined,crash:r.failed&&!(error instanceof Broken)?(error instanceof Error?error.stack:String(error)):undefined})
 }
 if(process.env.LOCKS_OUT)writeFileSync(process.env.LOCKS_OUT,JSON.stringify(results,null,1))
 else for(const r of results)console.log(r.name,r.failed?'FAILED':'held',r.runs,r.seconds+'s',r.says??'')
})
