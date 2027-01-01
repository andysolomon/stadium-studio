import {beforeEach,describe,expect,it} from 'vitest'
import {makePreset,setShape,setTierCount,templates} from '../model/presets'
import {shapes,sides,type Project} from '../model/project'
import {getSeat,solve} from '../engine/layout'
import {farthestSeat,planTour,stopSeconds,tourPose} from '../render/tour'
import {changeTool,current,edit,goView,history,replace,set,setSeat,tourPlan,tourStops,editorStore,metricsStore,workspace,type Editor} from '../app/store'
import {chooseTour,editStop,endTour,finishStop,goToStop,lookAround,startTour,stepTour,tourLength,tourProject,toggleTour} from '../app/tour'
import {planTours} from '../render/tours'
import {prefsStore} from '../ui/preferences'

const ids=(p:Project)=>planTour(p,solve(p)).map(s=>s.id)
const everything=['gate','concourse','tunnel','end','suite','farthest','field','house']
beforeEach(()=>{
 replace(makePreset(),{initial:true})
 metricsStore.setState({webgl:'available'})
 prefsStore.setState({tourLight:true,tourCrowd:true})
})

describe('planning the route',()=>{
 it.each(templates.map((t,i)=>[t.name,i] as const))('%s gets a complete route with usable cameras',(_,i)=>{
 const p=makePreset(i),l=solve(p),before=structuredClone(p),stops=planTour(p,l)
 expect(p).toEqual(before)
 const list=stops.map(s=>s.id)
 expect(list).toEqual(everything.filter(id=>list.includes(id as never)))
 expect(list).toEqual(expect.arrayContaining(['gate','end','farthest','field','house']))
 for(const stop of stops)for(const share of [0,.25,.5,.75,1])for(const aspect of [.46,1,1.6,2.4]){
 const {position,target,fov}=tourPose(stop,share,aspect)
 for(const v of [...position.toArray(),...target.toArray(),fov])expect(Number.isFinite(v)).toBe(true)
 expect(position.y,stop.id).toBeGreaterThan(1)
 expect(position.distanceTo(target),stop.id).toBeGreaterThan(1)
 expect(fov).toBeGreaterThanOrEqual(stop.fov);expect(fov).toBeLessThanOrEqual(84)
 }
 })
 it.each(templates.map((t,i)=>[t.name,i] as const))('%s: no seat is farther than the farthest seat',(_,i)=>{
 const p=makePreset(i),l=solve(p)
 let longest=0
 for(const d of l.decks)for(const r of d.rows)for(let index=0;index<r.count;index++){
 const {pos}=getSeat(p,l,{part:d.part,level:d.level,row:r.index,index})!
 longest=Math.max(longest,Math.hypot(pos.x,pos.y+d.config.eye,pos.z))
 }
 expect(longest-farthestSeat(p,l)!.distance).toBeLessThan(.05)
 })
 it('finds the farthest seat when the back rows of some sections are closed or broken up by entrances',()=>{
 const p=makePreset()
 for(const s of sides)for(const t of p.stands[s].tiers){t.disabledSections=[0,1,3];t.portalRow=t.rows}
 for(const c of Object.values(p.corners))c.enabled=false
 const l=solve(p)
 let longest=0
 for(const d of l.decks)for(const r of d.rows)for(let index=0;index<r.count;index++){
 const {pos}=getSeat(p,l,{part:d.part,level:d.level,row:r.index,index})!
 longest=Math.max(longest,Math.hypot(pos.x,pos.y+d.config.eye,pos.z))
 }
 expect(longest-farthestSeat(p,l)!.distance).toBeLessThan(.05)
 })
 it('leaves out what the design does not have',()=>{
 expect(ids(makePreset())).toEqual(everything)
 const p=makePreset();p.suites.enabled=false
 expect(ids(p)).not.toContain('suite')
 const hidden=makePreset();hidden.hidden=['concourse','suites']
 expect(ids(hidden)).toEqual(everything.filter(k=>k!=='concourse'&&k!=='suite'))
 const solid=makePreset();for(const s of sides)for(const t of solid.stands[s].tiers)t.portals=0
 expect(ids(solid)).not.toContain('tunnel');expect(ids(solid)).toContain('concourse')
 })
 it('sits opposite the end board, which hangs in front of the east stand',()=>{
 for(const [i] of templates.entries()){
 const p=makePreset(i),l=solve(p),end=planTour(p,l).find(s=>s.id==='end')!
 if(p.equipment.board==='End board'&&l.bySide.west)expect(end.target,templates[i].name).toMatch(/^west:/)
 }
 })
 it('opens above the stand when there are no gates to walk through',()=>{
 const p=makePreset(templates.findIndex(t=>t.name==='Ridge High')),l=solve(p),first=planTour(p,l)[0]
 expect(first).toMatchObject({title:'Arrival',target:'south'})
 expect(first.shots.at(-1)!.position.y).toBeGreaterThan(l.maxSeatY+5)
 expect(planTour(makePreset(),solve(makePreset()))[0].title).toBe('Gates')
 })
 it.each([1,2,3,4])('still works with %i stand(s)',n=>{
 const p=makePreset()
 for(const s of sides.slice(n))p.stands[s].enabled=false
 const stops=planTour(p,solve(p))
 expect(stops.map(s=>s.id)).toEqual(expect.arrayContaining(['gate','end','farthest','field','house']))
 })
 it.each(shapes)('plans a route for the %s bowl',shape=>{
 const p=makePreset();setShape(p,shape)
 for(const stop of planTour(p,solve(p)))expect(tourPose(stop,.5,1.6).position.toArray().every(Number.isFinite),stop.id).toBe(true)
 })
 it('arrives at street level on venues that bring their own outer wall',()=>{
 for(const [i,t] of templates.entries()){
 if(!t.survey)continue
 const p=makePreset(i),l=solve(p),first=planTour(p,l)[0]
 expect(first.title,t.name).toBe('Gates')
 for(const shot of first.shots)expect(shot.position.y-l.plan.venue!.grade,t.name).toBeCloseTo(1.71,1)
 }
 })
 it('preserves the public walk-in omission for surveyed open bowls',()=>{
 for(const [i,t] of templates.entries()){
 if(!t.survey)continue
 const p=makePreset(i),l=solve(p),found=planTour(p,l).map(s=>s.id)
 expect(found.includes('concourse'),t.name).toBe(p.roof.kind!=='None')
 // A concourse that looks into the bowl is at the top of its tier, so no tunnel leads from it to the seats.
 expect(found.includes('tunnel'),t.name).toBe(p.roof.kind!=='None'&&!Object.values(l.walks).some(w=>w.open))
 }
 })
 it('cuts to the tunnel when the concourse before it is hidden',()=>{
 const p=makePreset();p.hidden=['concourse']
 expect(planTour(p,solve(p)).find(s=>s.id==='tunnel')!.joins).toBe(false)
 })
 it('starts the tunnel exactly where the concourse walk ends',()=>{
 const stops=planTour(current().project,current().layout),walk=stops.find(s=>s.id==='concourse')!,tunnel=stops.find(s=>s.id==='tunnel')!
 expect(tunnel.joins).toBe(true)
 const end=tourPose(walk,1,1.6),start=tourPose(tunnel,0,1.6)
 expect(end.position.distanceTo(start.position)).toBeLessThan(.001)
 expect(end.target.distanceTo(start.target)).toBeLessThan(.001);expect(end.fov).toBe(start.fov)
 })
 it('describes its own length',()=>{
 const stops=planTour(current().project,current().layout)
 expect(stopSeconds).toBe(10);expect(tourLength(stops)).toBe('about 1 min 20 s')
 expect(tourLength(stops.slice(0,6))).toBe('about 1 min');expect(tourLength(stops.slice(0,5))).toBe('about 50 s')
 })
})

describe('the tours of one part of the building',()=>{
 it.each(templates.map((t,i)=>[t.name,i] as const))('%s: every stop has a usable camera inside the room it names',(_,i)=>{
 const p=makePreset(i),l=solve(p),tours=planTours(p,l)
 expect(tours[0]).toMatchObject({id:'visit'});expect(tours[0].stops.map(s=>s.id)).toEqual(ids(p))
 for(const t of tours){
 expect(new Set(t.stops.map(s=>s.id)).size,t.id).toBe(t.stops.length)
 expect(t.stops.length,t.id).toBeGreaterThan(1)
 if(t.id==='visit')continue
 for(const stop of t.stops)for(const share of [0,.5,1]){
 const {position,target}=tourPose(stop,share,.46)
 for(const v of [...position.toArray(),...target.toArray()])expect(Number.isFinite(v),stop.id).toBe(true)
 expect(position.distanceTo(target),stop.id).toBeGreaterThan(.8)
 // Eye height over the floor of one of the levels, the event level at 0 among them where there is one, which on a measured corner follows the seats up or down a little.
 if(stop.target==='concourse')expect(Math.min(...[...Object.values(l.walks).flatMap(w=>[w.floor,...w.lobby===undefined?[]:[w.lobby]]),...p.concourse?.undercroft?[0]:[]].map(y=>Math.abs(position.y-y-1.66))),stop.id).toBeLessThan(.6)
 }
 }
 })
 it('finds food, ways up, clubs and the dressing room at a large ground, and only the visit at a school field',()=>{
 const p=makePreset(0),tours=planTours(p,solve(p))
 expect(tours.map(t=>t.id)).toEqual(['visit','food','ways','rooms','team'])
 const food=tours[1].stops.map(s=>s.title)
 expect(food).toContain('Quayside Market');expect(food).toContain('The Galley')
 const track=makePreset(templates.findIndex(t=>t.name==='Willow Track'))
 expect(planTours(track,solve(track)).map(t=>t.id)).toEqual(['visit'])
 const hidden=makePreset();hidden.hidden=['concourse'];expect(planTours(hidden,solve(hidden)).map(t=>t.id)).toEqual(['visit'])
 })
 it('switches tours, starting the new one only where the old one was playing',()=>{
 chooseTour('food');expect(current().tour).toBeUndefined();expect(tourPlan(current()).id).toBe('food')
 startTour();expect(current().tour!.stop).toBe(tourStops(current())[0].id)
 chooseTour('team');expect(current().tour).toMatchObject({stop:'dressing',phase:'playing'})
 endTour();expect(current().route).toBe('team')
 // A design that loses its concourses falls back to the visit.
 edit('Hide',p=>{p.hidden=['concourse']},false);expect(tourPlan(current()).id).toBe('visit')
 chooseTour('visit')
 })
})

describe('what the tour shows',()=>{
 const at=(stop:string)=>{goToStop(stop as never);return tourProject(current())}
 it('changes the light and crowd on screen and never in the project',()=>{
 const {project,undo,revision,dirty}=current(),before=structuredClone(project)
 startTour()
 expect(at('gate').lighting.preset).toBe('Daylight')
 expect(at('farthest')).toMatchObject({lighting:{preset:'Sunset'},crowd:{enabled:false}})
 expect(at('house')).toMatchObject({lighting:{preset:'Night'},crowd:{enabled:true}})
 expect(current()).toMatchObject({revision,dirty});expect(current().undo).toBe(undo)
 endTour()
 expect(current().project).toBe(project);expect(project).toEqual(before)
 expect(tourProject(current())).toBe(project)
 })
 it('follows the switches, and keeps spectators out of seat views even when the project has a crowd',()=>{
 prefsStore.setState({tourLight:false,tourCrowd:false})
 edit('Crowd',p=>{p.crowd.enabled=true;p.lighting.preset='Overcast'},false)
 startTour()
 expect(at('gate')).toMatchObject({lighting:{preset:'Overcast'},crowd:{enabled:true}})
 expect(at('end').crowd.enabled).toBe(false);expect(at('farthest').crowd.enabled).toBe(false)
 expect(at('house')).toMatchObject({lighting:{preset:'Overcast'},crowd:{enabled:true,attendance:current().project.crowd.attendance}})
 })
})

describe('moving through the tour',()=>{
 it('plays every stop once and then offers to start again',()=>{
 startTour()
 const seen=[current().tour!.stop]
 for(let i=0;i<20&&current().tour!.phase==='playing';i++){finishStop();if(current().tour!.phase==='playing')seen.push(current().tour!.stop)}
 expect(seen).toEqual(everything);expect(current().tour!.phase).toBe('done')
 toggleTour();expect(current().tour).toMatchObject({stop:'gate',phase:'playing'})
 })
 it('joins the concourse and tunnel only when one plays into the other',()=>{
 startTour('concourse');finishStop()
 expect(current().tour).toMatchObject({stop:'tunnel',joined:true})
 goToStop('tunnel');expect(current().tour!.joined).toBe(false)
 })
 it('stays paused when stepping, and stops at each end',()=>{
 startTour();toggleTour();stepTour(-1)
 expect(current().tour).toMatchObject({stop:'gate',phase:'paused'})
 stepTour(1);expect(current().tour).toMatchObject({stop:'concourse',phase:'paused'})
 finishStop();expect(current().tour!.stop).toBe('concourse')
 })
 it('opens the part on screen in Design',()=>{
 startTour('farthest');editStop()
 expect(current()).toMatchObject({workspace:'Design',selected:['nw:1'],tour:undefined})
 startTour('suite');editStop();expect(current().selected).toEqual(['suites'])
 })
 it('keeps its place through an edit, and ends if its stop disappears',()=>{
 startTour('suite');edit('Rename',p=>p.name='Riverside',false)
 expect(current().tour!.stop).toBe('suite')
 edit('No suites',p=>p.suites.enabled=false,false)
 expect(current().tour).toBeUndefined();expect(current().tool).toBe('Tour')
 })
 it('does not start without 3D graphics',()=>{
 metricsStore.setState({webgl:'lost'});startTour()
 expect(current().tour).toBeUndefined();expect(current().notice?.message).toMatch('WebGL')
 })
})

/** Runs the real store through every order of these events until no new situation appears. */
describe('every order of events',()=>{
 const plain=makePreset(),small=makePreset(1),bare=makePreset()
 bare.suites.enabled=false;setTierCount(bare.stands.north,1)
 const moves:Record<string,()=>void>={
 'start':()=>startTour(),'start at the suite':()=>startTour('suite'),
 'play or pause':toggleTour,'look around':lookAround,'next':()=>stepTour(1),'previous':()=>stepTour(-1),'stop finishes':finishStop,
 'end':endTour,'edit this stop':editStop,
 }
 const outside:Record<string,()=>void>={
 'go to Design':()=>workspace('Design'),'go to Explore':()=>workspace('Explore'),'go to Site preview':()=>workspace('Site preview'),
 'orbit':()=>changeTool('Orbit'),'walk':()=>changeTool('Walk'),'tour mode':()=>changeTool('Tour'),
 'take a seat':()=>setSeat({part:'north',level:0,row:4,index:4}),'open the plan':()=>goView('Plan'),'present':()=>set({full:true}),
 'graphics lost':()=>{metricsStore.setState({webgl:'lost'});set({view:'Plan',workspace:'Design'})},
 'graphics return':()=>metricsStore.setState({webgl:'available'}),
 'a saved project opens':()=>replace(small,{saved:true}),'the first project opens':()=>replace(plain,{saved:true}),
 'suites are removed':()=>{edit('No suites',p=>{p.suites.enabled=false},false)},'undo':()=>history(),
 }
 type Situation={editor:Editor;webgl:'available'|'lost'}
 const key=({editor:e,webgl}:Situation)=>JSON.stringify([webgl,e.workspace,e.view,e.tool,e.full,e.tour?.stop,e.tour?.phase,e.project.name,e.project.suites.enabled,Math.min(1,e.undo.length)])
 const restore=({editor,webgl}:Situation)=>{editorStore.setState({...editor,tour:editor.tour});metricsStore.setState({webgl})}
 const take=():Situation=>({editor:current(),webgl:metricsStore.getState().webgl as Situation['webgl']})
 it('never strands the tour, and never lets it change the project',()=>{
 const first=take(),found=new Map([[key(first),first]]),queue=[first]
 let steps=0
 for(const from of queue)for(const [name,run] of [...Object.entries(moves),...Object.entries(outside)]){
 restore(from);run();steps++
 const now=take(),e=now.editor,path=key(from)+' → '+name
 if(e.tour){
 if(e.workspace!=='Explore'||e.tool!=='Tour'||e.view!=='Model'||e.full)throw new Error('The tour runs where it cannot be seen: '+path)
 if(!tourStops(e).some(s=>s.id===e.tour!.stop))throw new Error('The tour is at a missing stop: '+path)
 }else if(tourProject(e)!==e.project)throw new Error('Tour scenery stayed on: '+path)
 const before=from.editor
 if(name in moves&&(e.project!==before.project||e.undo!==before.undo||e.redo!==before.redo||e.revision!==before.revision||e.dirty!==before.dirty||e.status!==before.status))throw new Error('The tour changed the project: '+path)
 if(!found.has(key(now))){found.set(key(now),now);queue.push(now)}
 }
 expect(found.size).toBeGreaterThan(80);expect(steps).toBe(found.size*(Object.keys(moves).length+Object.keys(outside).length))
 const touring=[...found.values()].filter(s=>s.editor.tour)
 expect(new Set(touring.map(s=>s.editor.tour!.phase)).size).toBe(4)
 for(const s of touring){
 restore(s);endTour();expect(current()).toMatchObject({tour:undefined,workspace:'Explore',tool:'Tour'})
 restore(s);if(current().tour!.phase!=='playing')toggleTour()
 for(let i=0;i<10;i++)finishStop()
 expect(current().tour!.phase).toBe('done')
 }
 },60000)
})
