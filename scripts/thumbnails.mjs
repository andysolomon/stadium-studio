import {writeFile} from 'node:fs/promises'
import {chromium} from '@playwright/test'
import {glArgs} from './gl.mjs'
const browser=await chromium.launch({args:glArgs})
try{
 const page=await browser.newPage({viewport:{width:620,height:372}})
 page.on('pageerror',e=>console.error(e))
 await page.goto((process.env.STUDIO_ORIGIN||'http://127.0.0.1:5189')+'/scripts/scene-test.html')
 await page.waitForFunction(()=>!!window.test)
 const count=await page.evaluate(()=>window.presetCount??18)
 const list=process.argv.length>2?process.argv.slice(2).map(Number):Array.from({length:count},(_,i)=>i)
 for(const i of list){
 const {data,model}=await page.evaluate(async k=>{
 const model=await window.test(k,'Realistic','Studio','Aerial',false,0,1,undefined,p=>{if(window.hideRoofThumb?.(k))p.hidden=['roof']})
 return {model,data:document.querySelector('canvas').toDataURL('image/webp',.92).split(',')[1]}
 },i)
 console.log(i,model.seatCount,model.calls,model.warning.length)
 await writeFile('public/presets/'+i+'.webp',Buffer.from(data,'base64'))
 }
}finally{await browser.close()}
