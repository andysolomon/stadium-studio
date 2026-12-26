// node scripts/visit-audit.mjs
// Drive the production visit actions and renderer on every preset. The ordinary
// browser specs cover touch, keyboard, sound and the user-facing controls.
import {strict as assert} from 'node:assert'
import {chromium} from '@playwright/test'
import {createServer} from 'vite'
import {glArgs} from './gl.mjs'

const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:52547}})
let browser
try{
 await server.listen()
 browser=await chromium.launch({args:glArgs})
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'no-preference'})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',event=>{if(event.type()==='error')errors.push(event.text().slice(0,180))})
 await page.goto(server.resolvedUrls.local[0])
 await page.locator('.scene-canvas').waitFor()
 const totals=await page.evaluate(async()=>{
  const store=await import('/src/app/store.ts'),actions=await import('/src/app/visit.ts')
  const {templates,makePreset}=await import('/src/model/presets.ts')
  const {runtime}=await import('/src/render/stage.ts')
  const {flightClear,arrival}=await import('/src/render/arrival.ts')
  const {visitPose}=await import('/src/render/visit.ts')
  const {vec}=await import('/src/render/cameras.ts')
  const {meets,Walker}=await import('/src/render/walker.ts')
  const {setPrefs}=await import('/src/ui/preferences.ts')
  const stage=runtime.stage
  if(!stage)throw new Error('This check requires WebGL 2')
  const state=()=>store.current().visit
  const drawn=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
  const pose=()=>{const {position,target,fov,zoom}=stage.nav.pose();return [...position,...target,fov,zoom]}
  const same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<.0001)
  const out={venues:0,rooms:0,suites:0,bays:0,chairPicks:0,cutawayPicks:0,walks:0,flights:0,blocked:[],direct:0}
  for(const [i,{name}] of templates.entries()){
   const check=(ok,message)=>{if(!ok)throw new Error(name+' · '+message)}
   setPrefs({quality:i%3===2?'Draft':'Auto'})
   store.replace(makePreset(i),{initial:true});store.workspace('Explore');await drawn()
   const {project,layout,selected,undo,eye,seatHeight}=store.current(),before=pose(),json=JSON.stringify(project)
   const walk=async place=>{
    const from=pose()
    actions.visitWalk();await drawn()
    check(state().mode==='walking'&&same([from[0],from[2]],[pose()[0],pose()[2]]),place+' walk moved the starting point')
    const start=pose()
    store.command('move',{z:.46});await drawn()
    const step=pose()
    check(step.every(Number.isFinite),place+' walk lost the camera')
    check(Math.hypot(step[0]-start[0],step[2]-start[2])>.3,place+' first step blocked')
    if(state().place==='gate')check(Math.abs(step[1]-start[1])<.1,place+' dropped on first step')
    actions.endWalk();await drawn()
    check(same(pose(),from),place+' walk did not return')
    out.walks++
   }
   const clearance=place=>{
    // A stationary segment tests a padded volume enclosing the near plane.
    const shot=stage.nav.pose(),still={shots:[shot,shot],fov:shot.fov}
    check(flightClear(still,stage.nav.perspective.aspect,stage.model.items),place+' camera is close to an object')
   }
   actions.startVisit();await drawn()
   const {plan}=state()
   const canPick=(camera,suite,row,chair)=>[.875,.72,.475].some(height=>{
    const point=vec(plan.suites[suite].rows[row][chair]);point.y+=height;point.project(camera)
    if(point.z<=-1||point.z>=1||Math.abs(point.x)>.99||Math.abs(point.y)>.73)return false
    const pick=stage.visit.pick(camera,point,stage.renderer.clippingPlanes)
    return pick?.suite===suite&&pick.row===row&&pick.chair===chair
   })
   actions.goVisit('gate');await drawn()
   if(plan.gate.streetEye!==undefined)await walk('gate')
   if(plan.flight){
    const aspect=stage.nav.perspective.aspect
    const path=arrival(project,layout,plan.gate,aspect,stage.model.items)
    check(same([...path.shots[0].position],pose()),'flight does not start at the gate')
    const clear=flightClear(path,aspect,stage.model.items)
    check(clear===!state().blocked,'flight control disagrees with roof clearance')
    if(clear){
     actions.flyIn();await drawn()
     check(state().mode==='flight','missing flight')
     actions.landVisit();await drawn();clearance('arrival')
     out.flights++
    }else out.blocked.push(name)
   }else out.direct++
   if(state().place!=='field'){actions.goVisit('field');await drawn()}
   await walk('field')
   if(plan.places.includes('tunnel')){
    actions.goVisit('tunnel');await drawn();clearance('tunnel');await walk('tunnel')
   }
   if(plan.suites.length){
    actions.goVisit('balcony');await drawn();clearance('balcony')
    actions.enterSuite('suite');await drawn()
    check(stage.renderer.clippingPlanes.length,'missing suite cut')
    const selectedSuite=state().suite
    const chair=plan.suites[selectedSuite].rows[0].findIndex((_,k)=>canPick(stage.nav.camera,selectedSuite,0,k))
    check(chair>=0,'no visible chair in suite cutaway')
    actions.sitBalcony(0,chair);await drawn()
    check(!stage.renderer.clippingPlanes.length,'cut carried over into seat view')
    actions.visitBack();await drawn()
    check(state().mode==='suite'&&state().suite===selectedSuite,'did not return to the selected suite')
    out.cutawayPicks++
    actions.enterSuite('door');await drawn();clearance('suite door');await walk('suite door')
    actions.enterSuite('inside');await drawn();clearance('suite');await walk('suite')
    actions.enterSuite('view');await drawn()
    actions.sitBalcony(0,0);await drawn()
    actions.compareView();await drawn();actions.compareView();await drawn()
    out.suites++
    // All bays along one stand share an instanced mesh. Check every address
    // against that mesh and the actual room solids without rendering every seat.
    actions.enterSuite('view');await drawn()
    const camera=stage.nav.perspective.clone()
    let part,solids
    for(const [suite,bay] of plan.suites.entries()){
     if(part!==bay.part){
      actions.chooseSuite(suite);await drawn();part=bay.part
      solids=stage.model.items.filter(meets).map(i=>i.mesh)
     }
     const v={...state(),suite}
     for(const mode of ['door','inside']){
      const view=visitPose(project,layout,{...v,mode},1.78,seatHeight,eye)
      const still={shots:[view,view],fov:view.fov}
      check(flightClear(still,1.78,stage.model.items),bay.title+' '+mode+' camera obstructed')
      const direction=view.target.sub(view.position).setY(0).normalize()
      const start=view.position.setY(bay.room.floor+eye)
      const step=new Walker().move(solids,start,direction.multiplyScalar(.46),eye)
      check(Math.hypot(step.x,step.z)>.3,bay.title+' '+mode+' first step blocked')
     }
     out.bays++
     for(const row of bay.rows.keys())for(const aspect of [.46,1.65]){
      const shot=visitPose(project,layout,{...v,row},aspect,seatHeight,eye)
      camera.aspect=aspect;camera.fov=shot.fov;camera.zoom=shot.zoom
      camera.position.copy(shot.position);camera.lookAt(shot.target);camera.updateMatrixWorld();camera.updateProjectionMatrix()
      check(canPick(camera,suite,row,0),bay.title+' row '+(row+1)+' first chair unreachable at aspect '+aspect)
      out.chairPicks++
     }
    }
   }
   for(const [j,room] of plan.rooms.entries()){
    actions.chooseRoom(j);await drawn()
    const visible=stage.model.items.filter(i=>i.mesh.visible)
    check(visible.length&&visible.every(i=>i.tag.visitRoom),room.title+' cutaway')
    actions.enterRoom('door');await drawn();clearance(room.title+' door');await walk(room.title+' door')
    actions.enterRoom('inside');await drawn();clearance(room.title+' inside')
    await walk(room.title);out.rooms++
   }
   actions.leaveVisit();await drawn()
   const after=store.current()
   check(!after.visit&&project===after.project&&undo===after.undo&&selected===after.selected&&JSON.stringify(project)===json,'editor state changed')
   check(same(before,pose()),'camera changed')
   check(stage.lights.ground.visible&&!stage.lights.ground.material.map&&!stage.renderer.clippingPlanes.length,'scene overrides remain')
   out.venues++
  }
  return out
 })
 assert.deepEqual(errors,[])
 console.log(totals)
}finally{
 await browser?.close()
 await server.close()
}
