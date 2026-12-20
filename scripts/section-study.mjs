// With the development server on 5189, compare the same longitudinal and transverse cuts.
import {chromium} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import {glArgs} from './gl.mjs'

const out=process.env.OUT??'.source/sections',baseline=!!process.env.RECORD_BASELINE
await mkdir(out,{recursive:true})
const browser=await chromium.launch({args:glArgs})
try{
 const page=await browser.newPage({viewport:{width:1600,height:980},deviceScaleFactor:1,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:5189/scripts/performance.html')
 await page.waitForSelector('.render-stats')
 await page.evaluate(async()=>{
  const {usePrefs}=await import('/src/ui/preferences.ts')
  usePrefs.getState().update({autoSave:false})
  await document.fonts.ready
 })
 const manifest=[]
 const view=page.locator('.drawing-view.Section')
 const toggle=view.getByRole('button',{name:'Suite study',exact:true})
 for(const id of [0,21,24,22,'stack']){
  for(const side of ['north','east']){
   const record=await page.evaluate(async({id,side})=>{
    const {replace,goView,select,current}=await import('/src/app/store.ts')
    const {makePreset}=await import('/src/model/presets.ts')
    const {briefFor}=await import('/src/interiors/brief.ts')
    const p=makePreset(id==='stack'?0:id)
    if(id==='stack'){
     for(const [key,s] of Object.entries(p.stands))s.suites=key==='north'
     p.stands.north.tiers[1].elevation=15
     p.suites.count=10
     p.interiors=briefFor(p)
     p.interiors.counts.suite=50
    }
    replace(p)
    goView('Section')
    select(side+':0')
    return {id,side,seats:current().layout.total,suites:current().layout.suites,project:JSON.stringify(current().project)}
   },{id,side})
   await view.locator('.section-sheet').waitFor()
   await page.waitForTimeout(200)
   const key=id+'-'+side
   const frame=()=>view.locator('.section-sheet').getAttribute('viewBox')
   const pose=await frame()
   await view.screenshot({path:out+'/'+key+'.png'})
   let text=''
   if(!baseline){
    await toggle.click()
    await page.mouse.move(0,0)
    const summary=view.locator('.suite-summary')
    text=await summary.innerText()
    if(await frame()!==pose)throw Error('Changed section framing')
    await view.screenshot({path:out+'/'+key+'-study.png'})
    await toggle.click()
    await page.mouse.move(0,0)
    if(await page.evaluate(async()=>JSON.stringify((await import('/src/app/store.ts')).current().project))!==record.project)throw Error('Project changed')
    await view.screenshot({path:out+'/'+key+'-restored.png'})
   }
   delete record.project
   manifest.push({...record,pose,text})
  }
 }
 if(errors.length)throw Error(errors.join('\n'))
 await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2)+'\n')
}finally{await browser.close()}
