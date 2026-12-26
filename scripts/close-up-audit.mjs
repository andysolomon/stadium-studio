// node scripts/close-up-audit.mjs [first] [last]
// Play every tour stop and step into every club and shop on foot, on each preset.
// Checks that close-up detail appears, stays clear of the camera and leaves
// nothing behind in Orbit. Pass a range of presets to run parts side by side.
import {strict as assert} from 'node:assert'
import {chromium} from '@playwright/test'
import {createServer} from 'vite'
import {glArgs} from './gl.mjs'

const [first=0,last=99]=process.argv.slice(2).map(Number)
assert(Number.isInteger(first)&&Number.isInteger(last)&&first<=last,'Give the first and last preset as two numbers, such as 0 8')
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:52560+first,hmr:false,watch:null}})
let browser
try{
 await server.listen()
 browser=await chromium.launch({args:glArgs})
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',event=>{if(event.type()==='error')errors.push(event.text().slice(0,180))})
 await page.goto(server.resolvedUrls.local[0])
 await page.locator('.scene-canvas').waitFor()
 const totals=await page.evaluate(async([first,last])=>{
  const store=await import('/src/app/store.ts'),tour=await import('/src/app/tour.ts')
  const {templates,makePreset}=await import('/src/model/presets.ts')
  const {runtime}=await import('/src/render/stage.ts')
  const {flightClear}=await import('/src/render/arrival.ts')
  const {closeUp,walkInRooms}=await import('/src/render/close-up.ts')
  const stage=runtime.stage
  if(!stage)throw new Error('This check requires WebGL 2')
  const drawn=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
  const out={venues:0,stops:0,rooms:0,suites:0,entered:0,slowest:0,problems:[]}
  for(const [i,{name}] of templates.entries()){
   if(i<first||i>last)continue
   const check=(ok,message)=>{if(!ok)out.problems.push(name+' · '+message)}
   store.replace(makePreset(i),{initial:true});store.workspace('Explore');await drawn()
   const {project,layout,undo}=store.current(),json=JSON.stringify(project),{ground,sky}=stage.lights
   const before=[ground.material.map,ground.material.color.getHex(),sky.visible]
   const paved=project.site.kind==='Studio'
   for(const route of store.toursFor(store.current())){
    store.set({route:route.id});tour.startTour()
    for(const stop of route.stops){
     tour.goToStop(stop.id);await drawn()
     const view=closeUp(store.current()),label=route.id+' '+stop.id
     const shot=stage.nav.pose(),still={shots:[shot,shot],fov:shot.fov}
     // The added figures and furniture must keep off the camera as well as the building does.
     const extra=stage.model.items.filter(({tag})=>tag.visitRoom||tag.closeRoom||tag.layer==='site')
     check(flightClear(still,stage.nav.perspective.aspect,extra),label+' camera is close to an added object')
     check(!paved||!!ground.material.map,label+' ground is bare')
     if(view?.room){out.rooms++;check(stage.model.items.some(i=>i.tag.visitRoom&&i.mesh.visible),label+' room is not detailed')}
     if(stop.id==='suite'&&project.suites.seats&&layout.suites){
      if(view?.suite)out.suites++
     }
     out.stops++
    }
    tour.endTour()
   }
   store.changeTool('Walk');await drawn()
   for(const [n,room] of walkInRooms(layout).entries()){
    const {front,inward,floor}=room.view,eye=front.clone().addScaledVector(inward,1.2).setY(floor+1.66)
    check(room.holds(eye),'room '+n+' does not hold its own door')
    const target=eye.clone().addScaledVector(inward,4)
    stage.nav.apply({position:eye,target,fov:72,zoom:1,orthographic:false});await drawn()
    const wait=performance.now()
    while(!stage.visit.floor&&performance.now()-wait<3000)await drawn()
    out.slowest=Math.max(out.slowest,Math.round(performance.now()-wait))
    // A draft has no concourse close-ups to ground.
    check(stage.visit.floor,'room '+n+' stayed bare on foot')
    out.entered++
   }
   store.changeTool('Orbit');await drawn()
   const after=[ground.material.map,ground.material.color.getHex(),sky.visible]
   check(after.every((v,k)=>v===before[k]),'Orbit did not get its backdrop back')
   check(!stage.visit.floor&&!stage.model.items.some(i=>i.tag.visitRoom),'close-up detail was left behind')
   check(store.current().project===project&&JSON.stringify(project)===json&&store.current().undo===undo,'the project changed')
   out.venues++
  }
  return out
 },[first,last])
 console.log(JSON.stringify(totals,null,1))
 assert.deepEqual(errors,[])
 assert.deepEqual(totals.problems,[])
}finally{await browser?.close();await server.close()}
