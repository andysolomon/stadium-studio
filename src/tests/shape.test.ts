import {beforeEach,describe,expect,it} from 'vitest'
import {makePreset,setShape,templates} from '../model/presets'
import {readProject,sides,type Form,type Project} from '../model/project'
import {solve,getSeat,middleSeat} from '../engine/layout'
import {bowlFloor} from '../engine/plan'
import {fitCapacity} from '../engine/capacity'
import {cast,curve,foot,plate,rayPoint,standDepth} from '../engine/form'
import {addPoint,applyForm,clearRoof,mirrorForm,movePoint,pointsOf,removePoint,setPoint,shapeLayers,starterForm,starters,traceForm,twin} from '../engine/reshape'
import {current,edit,endPreview,history,preview,replace} from '../app/store'

const drawnFrom=(name:string)=>{const p=makePreset();applyForm(p,starterForm(name,bowlFloor(p)));p.roof.kind='Freeform';clearRoof(p);return p}
const far=(f:Form,layer:(typeof shapeLayers)[number],e:number,s:number)=>cast(curve(pointsOf(f,layer)),0,0,e,s)!.r
describe('drawn outlines',()=>{
 it('keeps a smooth line through its points and a hard corner where one is sharp',()=>{
 const square=[[50,50],[-50,50],[-50,-50],[50,-50]].map(([e,s])=>({e,s,h:0}))
 const turns=(points:typeof square)=>{const c=curve(points);return Math.max(...c.map((q,i)=>{const a=c[(i+c.length-1)%c.length],b=c[(i+1)%c.length];const u=Math.atan2(q.s-a.s,q.e-a.e),v=Math.atan2(b.s-q.s,b.e-q.e);return Math.abs(Math.atan2(Math.sin(v-u),Math.cos(v-u)))}))}
 expect(turns(square)).toBeLessThan(.3)
 expect(turns(square.map(q=>({...q,sharp:true})))).toBeGreaterThan(1.5)
 for(const [i,q] of square.entries())expect(curve(square)[i*14]).toMatchObject({e:q.e,s:q.s,i})
 })
 it('carries a roof surface through every height it is given',()=>{
 const points=[{e:100,s:0,h:30},{e:0,s:80,h:44},{e:-120,s:0,h:12},{e:0,s:-80,h:50},{e:10,s:5,h:61}],h=plate(points)
 for(const q of points)expect(h(q.e,q.s)).toBeCloseTo(q.h,0)
 })
 it('finds its way back from a point to the angle and distance it came from',()=>{
 for(const angle of [.1,1.2,2.4,3.9,5.8])for(const d of [0,14,60]){
 const q=rayPoint(62,44,angle,d),at=foot(62,44,q.x,q.z)
 expect(at.angle).toBeCloseTo(angle,4);expect(at.d).toBeCloseTo(d,4)
 }
 })
 it.each(starters)('%s preserves the bowl and roof and reports any shaft shortfall',name=>{
 const p=readProject(drawnFrom(name)),l=solve(p)
 // The east stand is too narrow for a constant shaft band, so its stair
 // and lift stand where it widens and the aisle keeps its width.
 if(name==='Wedge'){
  const w=l.walks['east:1']
  expect(w.width).toBeCloseTo(3.19,2)
  expect(w.omitted).toBe(0)
  expect(w.localCores?.length).toBeGreaterThan(0)
  expect(w.aisle).toBeGreaterThanOrEqual(1.8)
  expect(l.suites).toBe(23)
 }
 expect(l.warnings).toEqual([])
 expect(l.clash).toBeUndefined()
 expect(l.total).toBeGreaterThan(15000)
 expect(l.total).toBe(l.decks.reduce((n,d)=>n+d.count,0))
 for(const d of l.decks){const at=middleSeat(d);if(at)expect(getSeat(p,l,at)).toBeTruthy()}
 })
 it.each(templates.map((t,i)=>[t.name,i] as const))('%s can be traced and drawn again at about the same size',(_,i)=>{
 const p=makePreset(i),before=solve(p),form=traceForm(p,before)
 applyForm(p,form);clearRoof(p)
 const l=solve(readProject(p))
 expect(p.layout.shape).toBe('Freeform');expect(p.layout.survey).toBeUndefined()
 expect(l.clash).toBeUndefined()
 // Courtside squeezes its corner rows together, which a drawn rim does not. The terrace at the end of Crypto.com Arena
 // is a notch in its rim, and a drawn rim comes down to it over the corners instead of at once.
 expect(l.total/before.total).toBeGreaterThan(templates[i].name==='Courtside'?.75:templates[i].name==='Crypto.com Arena'?.8:.88)
 })
 it('adds seats where the rim is pushed out, and takes the wall along',()=>{
 const p=drawnFrom('Ring'),before=solve(p),form=p.layout.form!
 const i=form.rim.findIndex(q=>q.e>90&&Math.abs(q.s)<5)
 const next=movePoint(form,p,'rim',i,form.rim[i].e+30,0)
 expect(far(next,'wall',1,0)).toBeGreaterThan(far(next,'rim',1,0)+2)
 applyForm(p,next)
 const after=solve(p)
 expect(after.bySide.east).toBeGreaterThan(before.bySide.east+500)
 expect(after.total).toBeGreaterThan(before.total)
 })
 it('holds points between their neighbours and the lines either side of them',()=>{
 const p=drawnFrom('Sweep'),form=p.layout.form!
 for(const layer of ['front','rim','wall','edge'] as const)for(const [e,s] of [[0,0],[-390,390],[300,-20]]){
 const next=movePoint(form,p,layer,0,e,s)
 const angle=(q:{e:number;s:number})=>Math.atan2(q.s,q.e)
 if(layer!=='edge')expect(Math.abs(angle(pointsOf(next,layer)[0]))).toBeLessThan(Math.PI/2)
 expect(far(next,'front',1,0)).toBeGreaterThan(p.sport.length/2)
 expect(far(next,'rim',1,0)).toBeGreaterThan(far(next,'front',1,0)+4)
 expect(far(next,'wall',1,0)).toBeGreaterThan(far(next,'rim',1,0))
 }
 })
 it('mirrors edits across the pitch',()=>{
 const p=drawnFrom('Sweep'),form=mirrorForm(p.layout.form!,'North and south')
 for(const layer of shapeLayers)for(const [i,q] of pointsOf(form,layer).entries())if(Math.abs(q.s)>4){
 const j=twin(form,layer,i);expect(pointsOf(form,layer)[j]).toMatchObject({e:q.e,h:q.h})
 }
 const i=form.roof.edge.findIndex(q=>q.s>20),mate=twin(form,'edge',i)
 const next=setPoint(movePoint(form,p,'edge',i,form.roof.edge[i].e+4,form.roof.edge[i].s+6),'edge',i,{h:71},mate)
 expect(next.roof.edge[mate]).toMatchObject({e:next.roof.edge[i].e,s:-next.roof.edge[i].s,h:71})
 })
 it('adds a point without moving the line, and keeps the fewest an outline needs',()=>{
 const form=drawnFrom('Wedge').layout.form!,made=addPoint(form,'wall',60,60,()=>0)!
 expect(made.form.wall).toHaveLength(form.wall.length+1)
 for(const [e,s] of [[1,0],[0,1],[-.6,-.8]])expect(far(made.form,'wall',e,s)).toBeCloseTo(far(form,'wall',e,s),-.5)
 let less=form
 for(let i=0;i<20;i++)less=removePoint(less,'wall',0)
 expect(less.wall).toHaveLength(4)
 let more=form
 for(let i=0;i<40;i++)more=addPoint(more,'lift',i,0,()=>40)?.form??more
 expect(more.roof.lift).toHaveLength(16);expect(addPoint(more,'lift',0,0,()=>40)).toBeUndefined()
 })
 it('reports a roof that cuts into the seats and raises it just clear',()=>{
 const p=drawnFrom('Ring')
 p.layout.form={...p.layout.form!,roof:{...p.layout.form!.roof,edge:p.layout.form!.roof.edge.map(q=>({...q,h:12}))}}
 const low=solve(p)
 expect(low.warnings).toContain('The roof cuts into the seats.');expect(low.clash!.gap).toBeLessThan(0)
 clearRoof(p)
 expect(solve(p).clash).toBeUndefined()
 expect(p.layout.form!.roof.edge[0].h).toBeLessThan(low.clash!.need+4)
 })
 it('leaves the survey and its roof behind when a standard shape is chosen',()=>{
 const p=drawnFrom('Saddle')
 setShape(p,'Oval')
 expect(p.roof.kind).toBe('Perimeter');expect(solve(readProject(p)).warnings.filter(w=>/roof/i.test(w))).toEqual([])
 })
})
describe('editing a drawn stadium',()=>{
 let p:Project
 beforeEach(()=>{p=drawnFrom('Ring');replace(p,{initial:true})})
 it('moves the rim and wall with the rows, so no row is cut off',()=>{
 const before=current().layout.bySide.north
 edit('Rows',q=>{q.stands.north.tiers.at(-1)!.rows+=8},false)
 const {project,layout}=current(),grown=standDepth(project.stands.north).end-standDepth(p.stands.north).end
 expect(layout.bySide.north).toBeGreaterThan(before*1.1)
 expect(far(project.layout.form!,'rim',0,-1)-far(p.layout.form!,'rim',0,-1)).toBeGreaterThan(grown*.8)
 history()
 expect(current().project.layout.form).toEqual(p.layout.form);expect(current().layout.bySide.north).toBe(before)
 })
 it('reaches a seat target',()=>{
 for(const change of [9000,-6000]){
 const q=structuredClone(p);q.layout.target=solve(p).total+change
 expect(Math.abs(fitCapacity(q).achieved-q.layout.target)).toBeLessThan(700)
 }
 })
 it('shows a drag without recording it, and records only where it ends',()=>{
 const start=current(),lift=(h:number)=>(q:Project)=>{q.layout.form=setPoint(q.layout.form!,'edge',0,{h})}
 for(const h of [50,60,70])preview(lift(h))
 expect(current().project.layout.form!.roof.edge[0].h).toBe(70)
 expect(current().undo).toHaveLength(0);expect(current().revision).toBe(start.revision)
 endPreview()
 expect(current().project).toBe(start.project)
 preview(lift(64));edit('Change height',lift(66),false)
 expect(current().undo).toHaveLength(1)
 preview(lift(90));history()
 expect(current().project).toEqual(start.project)
 })
 it('keeps locked stands as they are',()=>{
 edit('Lock',q=>{for(const k of sides)q.stands[k].locked=true},false)
 const rows=current().project.stands.east.tiers.map(t=>t.rows),form=current().project.layout.form!
 edit('Move point',q=>applyForm(q,movePoint(form,q,'rim',0,150,0)),false)
 expect(current().project.stands.east.tiers.map(t=>t.rows)).toEqual(rows)
 })
})
