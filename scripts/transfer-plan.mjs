// With the development server on 5189, capture one floor's plan study with walls on the post lines and then with
// transfers into wider corridors. The second picture swaps the overlay in the page; the project is unchanged.
import {chromium} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import {glArgs} from './gl.mjs'

const out=process.env.OUT??'.source/transfer-plan'
const id=Number(process.env.PRESET??21),side=process.env.SIDE??'north',corridors=JSON.parse(process.env.CORRIDORS??'[2.2,2.25]')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({args:glArgs})
try{
 const page=await browser.newPage({viewport:{width:1600,height:980},deviceScaleFactor:1,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const view=page.locator('.drawing-view.Plan'),manifest=[]
 // A fresh page each time: the swapped overlay is outside React's own tree.
 const open=async()=>{
  await page.goto('http://127.0.0.1:5189/scripts/performance.html')
  await page.waitForSelector('.render-stats')
  await page.evaluate(async({id,side})=>{
   const {usePrefs}=await import('/src/ui/preferences.ts')
   usePrefs.getState().update({autoSave:false})
   const {replace,goView,select}=await import('/src/app/store.ts')
   const {makePreset}=await import('/src/model/presets.ts')
   replace(makePreset(id));goView('Plan');select(side)
   await document.fonts.ready
  },{id,side})
  await view.locator('svg.draft').waitFor()
  await view.getByRole('button',{name:'Suite study',exact:true}).click()
  await page.mouse.move(0,0)
  await view.locator('.band-study').waitFor()
 }
 await open()
 const posts=await page.evaluate(async side=>(await import('/scripts/transfer-overlay.tsx')).showSetOut(side,{transfers:false}),side)
 await view.screenshot({path:`${out}/${id}-${side}-posts.png`})
 manifest.push({setOut:'post lines',text:posts})
 for(const corridor of corridors){
  await open()
  const text=await page.evaluate(async({side,corridor})=>(await import('/scripts/transfer-overlay.tsx')).showSetOut(side,{transfers:true,corridor}),{side,corridor})
  await page.mouse.move(0,0)
  await view.screenshot({path:`${out}/${id}-${side}-transfers-${corridor}.png`})
  manifest.push({setOut:'transfers '+corridor,text})
 }
 if(errors.length)throw Error(errors.join('\n'))
 await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,1)+'\n')
}finally{await browser.close()}
