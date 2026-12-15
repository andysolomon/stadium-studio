// Contact sheets of the interiors. Needs the dev server: bunx vite --port 5189 --strictPort
// node scripts/walk.mjs <out folder> '<json list of jobs>'
// A job: {"preset":0,"q":1,"call":"tour"|"views"|"free","args":{...},"as":"name"}
import {chromium} from '@playwright/test'
import {glArgs} from './gl.mjs'
const [folder,list]=process.argv.slice(2),jobs=JSON.parse(list)
const browser=await chromium.launch({args:glArgs})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',err=>console.log('error',err.message,err.stack?.slice(0,700)))
 const seen=new Set()
 page.on('console',m=>{const t=m.text().slice(0,400);if(m.type()==='error'&&!seen.has(t)){seen.add(t);console.log(t)}})
 await page.goto('http://127.0.0.1:'+(process.env.PORT??5189)+'/scripts/walk.html')
 await page.waitForFunction(()=>window.ready,null,{timeout:40000})
 let at
 for(const job of jobs){
  const key=job.preset+':'+(job.q??1)
  if(at!==key){console.log(JSON.stringify(await page.evaluate(([i,q])=>window.load(i,q),[job.preset,job.q??1])));at=key}
  const size=await page.evaluate(([call,args])=>window[call](args),[job.call??'tour',job.args??{}])
  if(!size[1]){console.log('nothing to draw',job.as);continue}
  const url=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.88))
  const file=folder+'/'+(job.as??'p'+job.preset)+'.jpg'
  ;(await import('node:fs')).writeFileSync(file,Buffer.from(url.split(',')[1],'base64'));console.log(file,size.join('x'))
 }
}finally{await browser.close()}
