import {expect,test,type Page} from '@playwright/test'
import {startTourTest} from './helpers'

/** The compass needle's turn in degrees: it follows the camera's heading. */
const heading=async(page:Page)=>Number((await page.locator('.compass-dial g').getAttribute('transform'))!.match(/rotate\(([-\d.e]+)/)![1])
const turned=(a:number,b:number)=>Math.abs(((b-a)%360+540)%360-180)
const scale=async(page:Page)=>(await page.locator('.scale-line i').evaluate(i=>i.getBoundingClientRect().width))+' '+(await page.locator('.scale-line span').textContent())
async function canvasBox(page:Page){
 const box=(await page.locator('.scene-canvas').boundingBox())!
 return {x:box.x+box.width/2,y:box.y+box.height*.45}
}
/** Moves touch points in even steps from their first places to their last, as a real gesture reports them. */
async function touch(page:Page,from:[number,number][],to:[number,number][],steps=8){
 const cdp=await page.context().newCDPSession(page)
 const points=(t:number)=>from.map(([x,y],id)=>({x:x+(to[id][0]-x)*t,y:y+(to[id][1]-y)*t,id}))
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(0)})
 for(let s=1;s<=steps;s++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(s/steps)});await page.waitForTimeout(16)}
 await page.waitForTimeout(120)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await cdp.detach()
 await page.waitForTimeout(250)
}
const settle=(page:Page)=>page.waitForTimeout(400)

test.describe('map gestures on a phone',()=>{
 test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 test('one finger moves, two pinch, twist and tilt',async({page})=>{
 // Each gesture waits on drawn frames, which take a while on software rendering.
 test.setTimeout(150000)
 const errors=await startTourTest(page)
 await settle(page)
 const c=await canvasBox(page),canvas=page.locator('.scene-canvas')
 const north=await heading(page),zoomed=await scale(page)
 let before=await canvas.screenshot()
 await touch(page,[[c.x,c.y+60]],[[c.x+70,c.y-40]])
 expect(turned(north,await heading(page))).toBeLessThan(.5)
 expect(Buffer.compare(before,await canvas.screenshot())).not.toBe(0)
 // The canvas a gesture focuses stays under the compass drawn over it.
 await expect(page.locator('.compass-dial')).toBeVisible()
 expect(await page.locator('.compass-dial').evaluate(c=>{const r=c.getBoundingClientRect();return c.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})).toBe(true)
 await touch(page,[[c.x-40,c.y],[c.x+40,c.y]],[[c.x-110,c.y],[c.x+110,c.y]])
 expect(await scale(page)).not.toBe(zoomed)
 expect(turned(north,await heading(page))).toBeLessThan(.5)
 const r=70,a=Math.PI/3
 await touch(page,[[c.x-r,c.y],[c.x+r,c.y]],[[c.x-r*Math.cos(a),c.y-r*Math.sin(a)],[c.x+r*Math.cos(a),c.y+r*Math.sin(a)]],12)
 const twisted=await heading(page)
 expect(turned(north,twisted)).toBeGreaterThan(30)
 before=await canvas.screenshot()
 await touch(page,[[c.x-70,c.y+80],[c.x+70,c.y+80]],[[c.x-70,c.y-60],[c.x+70,c.y-60]])
 expect(turned(twisted,await heading(page))).toBeLessThan(.5)
 expect(Buffer.compare(before,await canvas.screenshot())).not.toBe(0)
 expect(errors).toEqual([])
 })
})
test('a mouse drags to move and right drags to turn',async({page})=>{
 test.setTimeout(120000)
 const errors=await startTourTest(page)
 await settle(page)
 const c=await canvasBox(page)
 const north=await heading(page)
 await page.mouse.move(c.x,c.y);await page.mouse.down()
 await page.mouse.move(c.x+120,c.y+40,{steps:5});await page.mouse.up()
 await settle(page)
 expect(turned(north,await heading(page))).toBeLessThan(.5)
 await page.mouse.move(c.x,c.y);await page.mouse.down({button:'right'})
 await page.mouse.move(c.x+160,c.y,{steps:5});await page.mouse.up({button:'right'})
 await settle(page)
 expect(turned(north,await heading(page))).toBeGreaterThan(10)
 await page.keyboard.press('Escape')
 expect(errors).toEqual([])
})
