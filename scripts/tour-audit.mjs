// With Vite on 5189, run node scripts/tour-audit.mjs [preset indices] > .source/tours.json
import {chromium} from '@playwright/test'
import {glArgs} from './gl.mjs'
const browser=await chromium.launch({args:glArgs})
try{
 const page=await browser.newPage()
 await page.goto('http://127.0.0.1:5189/scripts/walk.html')
 await page.waitForFunction(()=>window.ready)
 const args=process.argv.slice(2).map(Number),out=[]
 for(const id of args.length?args:await page.evaluate(()=>window.names.map((_,i)=>i))){
 const result=await page.evaluate(async({id,q})=>{
 const {audit}=await import('/scripts/tour-sweep.ts')
 window.load(id,q)
 const {p,l}=window.state()
 return {id,q,...audit(p,l,window.tourItems())}
 },{id,q:process.env.STANDARD?1:2})
 console.error(id,result.name,result.rows.length)
 out.push(result)
 }
 console.log(JSON.stringify(out,null,2))
}finally{await browser.close()}
