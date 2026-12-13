import {chromium} from '@playwright/test'
import {glArgs} from './gl.mjs'
const browser=await chromium.launch({args:glArgs})
try{
 const page=await browser.newPage({viewport:{width:1500,height:940},deviceScaleFactor:parseFloat(process.argv[2]||'1'),reducedMotion:'reduce'})
 page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,400))})
 await page.goto((process.env.STUDIO_URL||'http://127.0.0.1:5189')+'/scripts/performance.html')
 await page.waitForSelector('.render-stats')
 const value=await page.evaluate(()=>window.runBench())
 console.log(JSON.stringify(value,null,2))
}finally{await browser.close()}
