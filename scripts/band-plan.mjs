// With the development server on 5189, capture the plan review of one band with the study off, on and off again.
import {chromium} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import {glArgs} from './gl.mjs'

const out=process.env.OUT??'.source/band-plan'
const cases=JSON.parse(process.env.CASES??'[[21,"north"],[19,"north"],[24,"east"],["stack","north"]]')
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
 const view=page.locator('.drawing-view.Plan')
 const toggle=view.getByRole('button',{name:'Suite study',exact:true})
 const manifest=[]
 for(const [id,side] of cases){
  const project=await page.evaluate(async({id,side})=>{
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
   goView('Plan')
   select(side)
   return JSON.stringify(current().project)
  },{id,side})
  const sheet=view.locator('svg.draft')
  await sheet.waitFor()
  await page.waitForTimeout(200)
  const key=id+'-'+side,box=await sheet.getAttribute('viewBox')
  await view.screenshot({path:out+'/'+key+'.png'})
  await toggle.click()
  await page.mouse.move(0,0)
  await view.locator('.band-study').waitFor()
  const text=await view.locator('.suite-summary').innerText()
  await view.screenshot({path:out+'/'+key+'-study.png'})
  // Record every additional floor in the raised stand at the same plan scale.
  if(id==='stack'){
   const picker=view.getByRole('button',{name:'Reviewed floor'})
   for(let i=1;i<3;i++){
    await picker.click()
    await page.getByRole('menuitemradio').nth(i).click()
    await page.mouse.move(0,0)
    const summary=await view.locator('.suite-summary').innerText()
    await view.screenshot({path:out+'/'+key+'-'+(i+1)+'-study.png'})
    manifest.push({id,side,floorIndex:i,box,text:summary})
   }
  }
  await toggle.click()
  await page.mouse.move(0,0)
  if(await sheet.getAttribute('viewBox')!==box)throw Error('Plan framing not restored')
  if(await page.evaluate(async()=>JSON.stringify((await import('/src/app/store.ts')).current().project))!==project)throw Error('Project changed')
  await view.screenshot({path:out+'/'+key+'-restored.png'})
  manifest.push({id,side,box,text})
 }
 if(errors.length)throw Error(errors.join('\n'))
 await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,1)+'\n')
 console.log(JSON.stringify(manifest,null,1))
}finally{await browser.close()}
