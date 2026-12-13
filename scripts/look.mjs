import {chromium} from '@playwright/test'
import {glArgs} from './gl.mjs'
const browser=await chromium.launch({args:glArgs})
try {
const page=await browser.newPage({viewport:{width:1100,height:860}})
page.on('console',msg=>{if(['error','warning'].includes(msg.type()))console.log(msg.text().slice(0,900))})
page.on('pageerror',err=>console.log('error',err.message,err.stack?.slice(0,500)))
await page.goto('http://127.0.0.1:5189/scripts/scene-test.html')
await page.waitForFunction(()=>!!window.test,null,{timeout:12000})
const cases=process.argv.slice(2)
for(const x of cases.length?cases:['0']){
const config=JSON.parse('['+x+']')
console.log(x,await page.evaluate(x=>window.test(...x),config))
await page.screenshot({path:'/tmp/stadium-'+(config[0]||0)+'-'+(config[3]||'Aerial')+'-'+(config[2]||'Studio')+'-'+(config[4]?'dark':'light')+'-'+(config[7]||config[1]||'Realistic')+'.png'})
}
}finally{await browser.close()}
