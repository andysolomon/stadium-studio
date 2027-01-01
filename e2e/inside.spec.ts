import {expect,test,type Page} from '@playwright/test'
import {button,checkDimensions,startTourTest} from './helpers'

const map=(page:Page)=>page.locator('.roam-map .tour-map')
const marker=(page:Page)=>map(page).locator('.you').getAttribute('transform')
const light=(page:Page)=>page.getByRole('button',{name:/^Lighting setting/})
const toggle=(page:Page,name:string)=>page.locator('.toggle').filter({hasText:name})
const tool=(page:Page,name:string)=>button(page,name).click()

test('walking, flying and taking a seat show a map and the sky, and leave the project alone',async({page})=>{
 const errors=await startTourTest(page)
 await tool(page,'Explore')
 const status=await page.locator('.save-top').innerText()
 await expect(light(page)).toContainText('Studio')
 await expect(map(page)).toHaveCount(0)
 await tool(page,'Walk')
 await expect(map(page)).toBeVisible()
 await expect(light(page)).toContainText('Daylight')
 const start=await marker(page)
 await tool(page,'Move forward')
 await expect.poll(()=>marker(page)).not.toBe(start)
 for(const name of ['Fly','Seat']){
  const last=await marker(page)
  await tool(page,name)
  await expect(map(page)).toBeVisible()
  await expect(light(page)).toContainText('Daylight')
  if(name==='Seat')await expect.poll(()=>marker(page)).not.toBe(last)
 }
 await checkDimensions(page)
 await tool(page,'Orbit')
 await expect(map(page)).toHaveCount(0)
 await expect(light(page)).toContainText('Studio')
 await expect(button(page,'Undo')).toBeDisabled()
 expect(await page.locator('.save-top').innerText()).toBe(status)
 expect(errors).toEqual([])
})

test('the map and the sky can be switched off, and a chosen backdrop is shown',async({page})=>{
 const errors=await startTourTest(page)
 await tool(page,'Explore');await tool(page,'Walk')
 await toggle(page,'Location map').click()
 await expect(map(page)).toHaveCount(0)
 await toggle(page,'Sky in place of a studio backdrop').click()
 await expect(light(page)).toContainText('Studio')
 await toggle(page,'Sky in place of a studio backdrop').click()
 await expect(light(page)).toContainText('Daylight')
 // Asking for the backdrop by name shows it, though the project already has it.
 await light(page).click()
 await page.getByRole('menuitemradio',{name:'Studio',exact:true}).click()
 await expect(light(page)).toContainText('Studio')
 await expect(toggle(page,'Sky in place of a studio backdrop').getByRole('switch')).not.toBeChecked()
 await expect(button(page,'Undo')).toBeDisabled()
 await page.reload()
 await tool(page,'Explore');await tool(page,'Walk')
 await expect(light(page)).toContainText('Studio')
 await expect(map(page)).toHaveCount(0)
 expect(errors).toEqual([])
})

test.describe('on a phone',()=>{
 test.use({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 test('the map stays clear of the controls',async({page})=>{
  const errors=await startTourTest(page)
  await page.getByRole('button',{name:/^Workspace ·/}).tap()
  await page.getByRole('menuitemradio',{name:'Explore'}).tap()
  for(const [width,height] of [[390,844],[320,640],[844,390]]){
   await page.setViewportSize({width,height})
   for(const name of ['Walk','Fly','Seat']){
    await button(page,name).tap()
    await expect(map(page)).toBeVisible()
    await checkDimensions(page)
    const overlap=await page.evaluate(()=>{
     const a=document.querySelector('.roam-map .tour-map')!.getBoundingClientRect()
     return [...document.querySelectorAll<HTMLElement>('.scene button,.scene .float')].filter(el=>{
      const b=el.getBoundingClientRect()
      return b.width&&!el.closest('.roam-map')&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1
     }).map(el=>el.title||el.className)
    })
    expect.soft(overlap,name+' at '+width+' by '+height).toEqual([])
   }
  }
  expect(errors).toEqual([])
 })
})

test('the concourse panel counts the ways in, and opens a view of the entrance hall and the players’ tunnel',async({page})=>{
 const errors=await startTourTest(page)
 await page.keyboard.press('/');await page.keyboard.type('Concourses')
 await button(page,'Concourses').click()
 const fact=(name:string)=>page.locator('.fit div').filter({hasText:name}).locator('dd')
 await expect(fact('Street entrances')).toHaveText(/^[1-9]\d*$/)
 await expect(fact('Narrowest public aisle')).toHaveText(/^\d+\.\d\d m$/)
 const picture=()=>page.locator('.scene-canvas').screenshot()
 let last=await picture()
 for(const name of ['View entrance hall','View players’ tunnel']){
  await button(page,name).click()
  await expect.poll(async()=>(await picture()).equals(last)).toBe(false)
  last=await picture()
 }
 await expect(button(page,'Undo')).toBeDisabled()
 expect(errors).toEqual([])
})

test('the teams’ way out takes another place, entrance and passage, and undo brings back the last one',async({page})=>{
 const errors=await startTourTest(page)
 await page.keyboard.press('/');await page.keyboard.type('Concourses')
 await button(page,'Concourses').click()
 const choice=(label:string)=>page.getByRole('combobox',{name:label,exact:true})
 await choice('Position').selectOption('Two tunnels')
 await choice('Field entrance').selectOption('Cloth cover');await expect(choice('Cloth')).toHaveValue('Plain')
 await choice('Cloth').selectOption('Banded');await choice('Passage').selectOption('Mosaic')
 await choice('Field entrance').selectOption('Field gate');await expect(choice('Cloth')).toHaveCount(0)
 await expect(choice('Position')).toHaveValue('Two tunnels');await expect(choice('Passage')).toHaveValue('Mosaic')
 await button(page,'Undo').click();await expect(choice('Field entrance')).toHaveValue('Cloth cover');await expect(choice('Cloth')).toHaveValue('Banded')
 expect(errors).toEqual([])
})
