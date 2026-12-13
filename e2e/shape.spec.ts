import {expect,test,type Page} from '@playwright/test'
import {start,button,editNumber} from './helpers'

const seats=async(page:Page)=>Number((await page.locator('.inspector-footer strong').first().innerText()).replaceAll(',',''))
async function drag(page:Page,target:string,dx:number,dy:number){
 const r=(await page.locator(target).boundingBox())!,x=r.x+r.width/2,y=r.y+r.height/2
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x+dx/2,y+dy/2,{steps:4});await page.mouse.move(x+dx,y+dy,{steps:4})
 await page.mouse.up()
}
const layer=(page:Page,name:string)=>page.getByRole('group',{name:'Outline to edit'}).getByRole('button',{name}).click()

test('drawing a stadium: starting shape, dragging, keyboard, undo and reload',async({page})=>{
 test.setTimeout(150000)
 const errors=await start(page)
 await button(page,'Shape').click()
 await expect(page.getByRole('heading',{name:'Roof edge'})).toBeVisible()
 await expect(page.locator('.shape-plan [data-point]')).toHaveCount(12)
 await button(page,'Saddle').click()
 await expect(page.locator('.shape-plan [data-point]')).toHaveCount(8)
 const before=await seats(page)
 expect(before).not.toBe(65024)
 // Pushing the last row out on the plan adds seats.
 await layer(page,'Seating')
 await drag(page,'.shape-plan [data-point="0"]',40,0)
 await expect.poll(()=>seats(page)).toBeGreaterThan(before+1000)
 await button(page,'Undo').click()
 await expect.poll(()=>seats(page)).toBe(before)
 // One press of an arrow key moves a point a meter.
 await layer(page,'Outer wall')
 const point=page.locator('.shape-plan [data-point="0"]'),east=page.getByRole('spinbutton',{name:'East of center (m)'}),height=page.getByRole('spinbutton',{name:'Height (m)'})
 await point.focus()
 const from=Number(await east.inputValue()),high=Number(await height.inputValue())
 await page.keyboard.press('ArrowRight');await expect(east).toHaveValue((from+1).toFixed(1))
 await page.keyboard.press('PageUp');await expect(height).toHaveValue((high+1).toFixed(1))
 await layer(page,'Roof edge')
 if(await button(page,'Model').isEnabled()){
 // Dragging a point up on the model raises it.
 const roof=Number(await height.inputValue())
 await drag(page,'.shape-handles [data-knob="0"] .knob',0,-40)
 await expect.poll(async()=>Number(await height.inputValue())).toBeGreaterThan(roof+5)
 }
 await editNumber(page,'Height (m)',3)
 await expect(page.locator('.shape-alert')).toContainText('cuts into the seats')
 await button(page,'Raise the roof to clear').click()
 await expect(page.locator('.shape-alert')).toHaveCount(0)
 await page.locator('.bottom .valid').filter({hasText:'Valid layout'}).waitFor()
 // Outlines survive a reload.
 await expect(page.locator('.topbar')).toContainText('Saved')
 const value=await height.inputValue()
 await page.reload();await button(page,'Shape').click()
 await expect(height).toHaveValue(value)
 expect(errors).toEqual([])
})

test('famous venues are reshaped as a copy',async({page})=>{
 test.setTimeout(150000)
 const errors=await start(page)
 await button(page,'Preset library').click()
 await page.getByLabel('Search presets').fill('SoFi')
 await button(page,'Create SoFi Stadium').click()
 await expect(page.locator('.topbar')).toContainText('SoFi Stadium')
 await button(page,'Shape').click()
 await expect(page.locator('.shape-plan [data-point]')).toHaveCount(0)
 await button(page,'Reshape a copy').click()
 await expect(page.locator('.topbar')).toContainText('SoFi Stadium reshaped')
 await expect(page.locator('.shape-plan [data-point]')).toHaveCount(20)
 expect(await seats(page)).toBeGreaterThan(70000)
 expect(errors).toEqual([])
})

test('a save in the middle of a drag stores the design without the drag',async({page})=>{
 test.setTimeout(150000)
 const errors=await start(page)
 await button(page,'Shape').click()
 await button(page,'Saddle').click()
 await layer(page,'Seating')
 await expect(page.locator('.topbar')).toContainText('Saved')
 const point=page.locator('.shape-plan [data-point="0"]'),east=page.getByRole('spinbutton',{name:'East of center (m)'})
 await point.focus()
 const before=await seats(page),from=await east.inputValue()
 const r=(await point.boundingBox())!,x=r.x+r.width/2,y=r.y+r.height/2
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x+20,y,{steps:4});await page.mouse.move(x+40,y,{steps:4})
 // The model follows the drag before the point is let go.
 await expect.poll(()=>seats(page)).toBeGreaterThan(before+1000)
 await page.keyboard.press('Control+s')
 await expect(page.getByText('in this browser')).toBeVisible()
 await page.keyboard.press('Escape');await page.mouse.up()
 await expect.poll(()=>seats(page)).toBe(before)
 await expect(page.locator('.topbar')).toContainText('Saved')
 await page.reload();await button(page,'Shape').click()
 await layer(page,'Seating')
 await page.locator('.shape-plan [data-point="0"]').focus()
 await expect(east).toHaveValue(from)
 expect(await seats(page)).toBe(before)
 expect(errors).toEqual([])
})
