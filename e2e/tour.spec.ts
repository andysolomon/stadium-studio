import {expect,test,type Page} from '@playwright/test'
import {slow} from '../scripts/gl.mjs'
import {button,checkDimensions,modal,startTourTest} from './helpers'

const tour=(page:Page)=>page.getByRole('region',{name:'Stadium tour'})
const title=(page:Page)=>tour(page).getByRole('heading',{level:1})
const stop=(page:Page,name:string)=>tour(page).getByRole('group',{name:'Stops'}).getByRole('button',{name,exact:true})
const pin=(page:Page,name:string)=>page.getByRole('button',{name:new RegExp('^Start at stop \\d, '+name+'$')})
async function openTour(page:Page){
 await button(page,'Explore').click()
 await button(page,'Tour').click()
 await expect(page.getByRole('group',{name:'Tour route'})).toBeVisible()
}
async function pause(page:Page){await button(page,'Pause').click();await expect(button(page,'Play')).toBeVisible()}
/** The name of the stop on the card. */
const stopName=(page:Page)=>title(page).innerText()
/** The picture on screen, small enough to compare. */
const frame=(page:Page)=>page.locator('.scene canvas').first().screenshot()

test('a visitor can follow, stop, look round and leave the tour without changing the project',async({page})=>{
 test.setTimeout(170000)
 const errors=await startTourTest(page)
 const undo=button(page,'Undo'),saved=page.locator('.save-top')
 await expect(undo).toBeDisabled()
 const before=await saved.innerText()
 await openTour(page)
 await expect(page.getByRole('group',{name:'Tours'}).getByRole('button',{name:/^The visit/})).toContainText('8 stops, about 1 min 20 s')
 await button(page,'Start tour').first().click()
 await expect(title(page)).toHaveText('Gates')
 await expect(button(page,'Pause')).toBeFocused()
 await expect(page.locator('.topbar')).toHaveCount(0)
 await pause(page)
 // On a slow runner the tour can reach its second stop before the pause lands, so choose the first one again.
 await stop(page,'Gates').click()
 await expect(title(page)).toHaveText('Gates')
 const seen:string[]=[]
 for(const name of ['Concourse','Tunnel','Behind the goal','Suite','Farthest seat','On the pitch','Full house']){
 const last=await frame(page)
 await button(page,'Next stop').click()
 await expect(title(page)).toHaveText(name)
 await expect(stop(page,name)).toHaveAttribute('aria-current','step')
 await expect.poll(async()=>(await frame(page)).equals(last),{message:name+' shows a new view'}).toBe(false)
 seen.push(name)
 }
 expect(seen).toHaveLength(7)
 await expect(button(page,'Next stop')).toBeDisabled()
 await stop(page,'Farthest seat').click()
 await expect(tour(page)).toContainText('No seat is farther from the center of the field.')

 const box=(await page.locator('.scene').boundingBox())!
 await page.mouse.move(box.x+box.width*.55,box.y+box.height*.3);await page.mouse.down()
 await page.mouse.move(box.x+box.width*.4,box.y+box.height*.35,{steps:6});await page.mouse.up()
 await expect(button(page,'Resume tour')).toBeVisible()
 await expect(title(page)).toHaveCount(0)
 const still=await frame(page)
 await button(page,'Move forward').click()
 await expect.poll(async()=>(await frame(page)).equals(still)).toBe(false)
 await button(page,'Resume tour').click()
 await expect(title(page)).toHaveText('Farthest seat')
 await page.keyboard.press('Escape')
 await expect(tour(page)).toHaveCount(0)
 await expect(page.getByRole('group',{name:'Tour route'})).toBeVisible()
 await expect(page.locator('.topbar')).toBeVisible()
 await expect(undo).toBeDisabled()
 expect(await saved.innerText()).toBe(before)
 expect(errors).toEqual([])
})

test('each tour shows one part of the building, and another can be chosen on the way',async({page})=>{
 test.setTimeout(170000)
 const errors=await startTourTest(page)
 await openTour(page)
 const tours=page.getByRole('group',{name:'Tours'})
 await expect(tours.getByRole('button',{name:/^The visit/})).toHaveAttribute('aria-pressed','true')
 await tours.getByRole('button',{name:/^Food and drink/}).click()
 await expect(tours.getByRole('button',{name:/^Food and drink/})).toHaveAttribute('aria-pressed','true')
 await button(page,'Start tour').first().click()
 await pause(page)
 const pick=page.getByRole('combobox',{name:'Choose a tour'}),names=await pick.locator('option').allInnerTexts()
 expect(names.length).toBeGreaterThanOrEqual(4)
 const first:string[]=[]
 let shown=await stopName(page),running=await pick.inputValue()
 for(const name of names){
 await pick.selectOption({label:name})
 // Choosing a tour starts it playing. On a slow runner it can move to its second stop before the card is read,
 // so hold it and choose its first stop again: a paused tour stays where it is put.
 await pause(page)
 const start=tour(page).getByRole('group',{name:'Stops'}).getByRole('button').first()
 await start.click()
 await expect(start).toHaveAttribute('aria-current','step')
 // Wait for the card to change before reading it: each tour starts at a different stop.
 const chosen=await pick.inputValue()
 if(chosen!==running)await expect(title(page)).not.toHaveText(shown)
 shown=await stopName(page);running=chosen
 await expect(stop(page,shown)).toHaveAttribute('aria-current','step')
 first.push(shown)
 }
 expect(new Set(first).size).toBe(names.length)
 await page.keyboard.press('Escape')
 await expect(tour(page)).toHaveCount(0)
 expect(errors).toEqual([])
})

test('the tour plays by itself and can be played again',async({page})=>{
 test.setTimeout(170000)
 const errors=await startTourTest(page)
 await openTour(page)
 await pin(page,'On the pitch').click()
 await expect(title(page)).toHaveText('On the pitch')
 // Navigation caps elapsed time per rendered frame, so a stop can take longer in software.
 await expect(title(page)).toHaveText('Full house',{timeout:40000*slow})
 await expect(button(page,'Play again')).toBeVisible({timeout:40000*slow})
 await button(page,'Play again').click()
 await expect(title(page)).toHaveText('Gates')
 await expect(button(page,'Pause')).toBeVisible()
 expect(errors).toEqual([])
})

test('the keyboard controls the tour and leaves editing shortcuts alone',async({page})=>{
 const errors=await startTourTest(page)
 await openTour(page)
 await button(page,'Start tour').first().click()
 await page.keyboard.press('Space')
 await expect(button(page,'Play')).toBeVisible()
 await page.keyboard.press('ArrowRight')
 await expect(title(page)).toHaveText('Concourse')
 await page.keyboard.press('ArrowLeft')
 await expect(title(page)).toHaveText('Gates')
 for(const key of ['2','p','n','Delete','Control+z'])await page.keyboard.press(key)
 await expect(title(page)).toHaveText('Gates')
 await expect(modal(page)).toHaveCount(0)
 await page.keyboard.press('Escape')
 await expect(tour(page)).toHaveCount(0)
 await expect(button(page,'Undo')).toBeDisabled()
 expect(errors).toEqual([])
})

test('every stop opens its own part in Design',async({page})=>{
 test.setTimeout(170000)
 const errors=await startTourTest(page)
 const parts=[['Gates','Edit facade','Facade'],['Concourse','Edit concourses','Concourses'],['Suite','Edit hospitality','Hospitality'],['On the pitch','Edit surface','Playing surface']] as const
 await button(page,'Explore').click()
 await button(page,'Tour').click()
 for(const [name,edit,heading] of parts){
 await pin(page,name).click()
 // Hold the stop. On a slow runner the tour can move on before the pause lands,
 // so choose the stop again once paused: a paused tour stays where it is put.
 await pause(page)
 await stop(page,name).click()
 await expect(title(page)).toHaveText(name)
 await button(page,edit).click()
 await expect(tour(page)).toHaveCount(0)
 await expect(button(page,'Design')).toHaveAttribute('aria-pressed','true')
 await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible()
 await button(page,'Explore').click()
 await button(page,'Tour').click()
 }
 expect(errors).toEqual([])
})

test('the route follows the design, and the look can be switched off',async({page})=>{
 const errors=await startTourTest(page)
 await button(page,'Preset library').click()
 await modal(page).locator('.preset-card').filter({hasText:'Ridge High'}).click()
 await button(page,'Create Ridge High').click()
 await expect(page.locator('.project-select')).toHaveText('Ridge High')
 await openTour(page)
 await expect(page.getByText('5 stops, about 50 s')).toBeVisible()
 await expect(page.getByRole('list').filter({hasText:'Arrival'})).not.toContainText('Suite')
 await page.locator('.toggle').filter({hasText:'Fill the stands at the end'}).click()
 await page.locator('.toggle').filter({hasText:'Day to night lighting'}).click()
 await page.locator('.tour-route button').filter({hasText:'From above'}).click()
 await expect(title(page)).toHaveText('From above')
 expect(errors).toEqual([])
})

test('full motion fades between stops and leaves nothing behind',async({browser})=>{
 const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:1100,height:760}})
 const errors=await startTourTest(page)
 await openTour(page)
 await button(page,'Start tour').first().click()
 // Hold the tour so only the chosen stop cuts: playing on, it would fade into the next stop by itself.
 await pause(page)
 await page.evaluate(()=>{const w=window as unknown as {fades:number};w.fades=0;new MutationObserver(list=>{for(const m of list)w.fades+=m.addedNodes.length}).observe(document.querySelector('.tour-fade')!,{childList:true})})
 await stop(page,'Suite').click()
 await expect(title(page)).toHaveText('Suite')
 await expect.poll(()=>page.evaluate(()=>(window as unknown as {fades:number}).fades)).toBe(1)
 await expect(page.locator('.tour-fade canvas')).toHaveCount(0)
 expect(errors).toEqual([])
 await page.close()
})

test.describe('on a phone',()=>{
 test.use({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 test('the tour fits every screen and stays in reach',async({page})=>{
 test.setTimeout(170000)
 const errors=await startTourTest(page)
 await page.getByRole('button',{name:/^Workspace ·/}).tap()
 await page.getByRole('menuitemradio',{name:'Explore'}).tap()
 await button(page,'Tour').tap()
 await checkDimensions(page)
 await button(page,'Start tour').first().tap()
 await expect(title(page)).toHaveText('Gates')
 await pause(page)
 for(const [width,height] of [[390,844],[320,640],[844,390],[820,1180]]){
 await page.setViewportSize({width,height})
 await stop(page,'Farthest seat').tap()
 await expect(title(page)).toHaveText('Farthest seat')
 await checkDimensions(page)
 const overlap=await page.evaluate(()=>{
 const box=(s:string)=>document.querySelector(s)!.getBoundingClientRect(),list=['.tour-end','.tour-map','.tour-card','.tour-bar']
 const hit=(a:DOMRect,b:DOMRect)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1
 return list.flatMap((a,i)=>list.slice(i+1).filter(b=>hit(box(a),box(b))).map(b=>a+' '+b))
 })
 expect.soft(overlap,width+' by '+height).toEqual([])
 const full=await page.locator('.tour-card').boundingBox()
 await button(page,'Hide details').tap()
 await expect(tour(page).locator('dl')).toHaveCount(0)
 await expect(title(page)).toHaveText('Farthest seat')
 const small=await page.locator('.tour-card').boundingBox()
 expect.soft(small!.height*small!.width,'folded card at '+width+' by '+height).toBeLessThan(full!.height*full!.width/3)
 await stop(page,'Gates').tap()
 await expect(title(page)).toHaveText('Gates')
 await expect(button(page,'Show details')).toBeVisible()
 await checkDimensions(page)
 await button(page,'Show details').tap()
 await stop(page,'Farthest seat').tap()
 await button(page,'Look around').tap()
 await expect(button(page,'Resume tour')).toBeVisible()
 await checkDimensions(page)
 await button(page,'Resume tour').tap();await pause(page)
 }
 await button(page,'End tour').tap()
 await expect(tour(page)).toHaveCount(0)
 expect(errors).toEqual([])
 })
})
