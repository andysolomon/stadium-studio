/**
 * Draws every scoreboard design from inside the bowl, to look at side by side.
 * With the dev server on port 5189: node scripts/boards.mjs <folder> [preset] [board ...]
 */
import {mkdir} from 'node:fs/promises'
import {chromium} from '@playwright/test'
import {glArgs} from './gl.mjs'
const [folder='.',preset='0',...only]=process.argv.slice(2)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({args:glArgs})
try{
 const page=await browser.newPage({viewport:{width:960,height:600}})
 page.on('pageerror',e=>console.error(e))
 await page.goto((process.env.STUDIO_ORIGIN||'http://127.0.0.1:5189')+'/scripts/scene-test.html')
 await page.waitForFunction(()=>!!window.test)
 for(const item of only){
  // board[:size[:places[:roof[:view]]]]
  const [board,size='',places='',roof='',view='']=item.split(':')
  const r=await page.evaluate(([i,board,size,places,roof,view])=>window.test(i,'Realistic','Studio',
   view==='ground'?(p,l)=>({position:{x:l.plan.b*.3,y:3,z:-l.plan.a*.55},target:{x:0,y:6,z:-l.plan.a},fov:60}):
   view==='behind'?(p,l)=>({position:{x:l.plan.b*1.1,y:l.roofY*.8,z:-l.plan.a-l.maxDepth*2.6},target:{x:0,y:l.roofY*.6,z:-l.plan.a-l.maxDepth},fov:55}):
   view==='close'?(p,l)=>({position:{x:l.plan.b*.35,y:l.roofY*.85,z:-l.plan.a*.55},target:{x:0,y:l.roofY*1.02,z:-l.plan.a-l.maxDepth},fov:50}):
   view||((p,l)=>({position:{x:l.plan.b*.5,y:l.maxSeatY*.55,z:l.plan.a*.9},target:{x:-l.plan.b*.1,y:l.maxSeatY*.75,z:-l.plan.a*.5},fov:75})),
   false,0,2,undefined,p=>{
    p.equipment.board=board
    if(size)p.equipment.boardSize=Number(size)
    if(places)p.equipment.boardPlaces=places.split('+')
    if(roof)p.roof.kind=roof
   }),[Number(preset),board,size,places,roof,view])
  console.log(item,r.warning.join(' '),r.tris)
  await page.screenshot({path:`${folder}/${preset}-${item.replaceAll(/[^a-z0-9.]+/gi,'-')}.png`})
 }
}finally{await browser.close()}
