import {expect,test,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {briefFor} from '../src/interiors/brief'
import {makePreset} from '../src/model/presets'
import {button,closeModal,modal,projectAction,start} from './helpers'

async function sectionFile(page:Page){
 await button(page,'Export').click()
 await modal(page).locator('.export-grid button').filter({hasText:'Drawing'}).click()
 const file=page.waitForEvent('download')
 await button(page,'Download SVG').click()
 const svg=await readFile(await (await file).path(),'utf8')
 await closeModal(page)
 return svg
}

test('suite study is temporary and never changes the section export',async({page})=>{
 const errors=await start(page),project=makePreset(24)
 const chooser=page.waitForEvent('filechooser')
 await projectAction(page,'Import project file')
 await (await chooser).setFiles({name:'arena.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))})
 await expect(page.locator('.project-select')).toHaveText(project.name)
 await button(page,'Section').click()
 const toggle=button(page,'Suite study')
 await expect(toggle).toHaveAttribute('aria-pressed','false')
 const original=await sectionFile(page)
 await toggle.focus()
 await page.keyboard.press('Enter')
 await expect(page.locator('.suite-summary')).toContainText('Actual floor levels unknown')
 await expect(page.locator('.study-option rect')).toBeVisible()
 await expect(page.locator('.study-link circle')).toBeVisible()
 const studied=await sectionFile(page)
 expect(studied).toEqual(original)
 await button(page,'Model').click()
 await button(page,'Section').click()
 await expect(toggle).toHaveAttribute('aria-pressed','false')
 await expect(page.locator('.suite-study')).toHaveCount(0)
 expect(errors).toEqual([])
})

test('plan study frames one band for review and never changes the plan export',async({page})=>{
 const errors=await start(page),project=makePreset(21)
 const chooser=page.waitForEvent('filechooser')
 await projectAction(page,'Import project file')
 await (await chooser).setFiles({name:'sofi.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))})
 await expect(page.locator('.project-select')).toHaveText(project.name)
 await button(page,'Plan').click()
 const sheet=page.locator('.drawing-view.Plan svg.draft'),toggle=button(page,'Suite study')
 const whole=await sheet.getAttribute('viewBox')
 const original=await sectionFile(page)
 await toggle.click()
 await expect(page.locator('.band-study')).toBeVisible()
 await expect(page.locator('.suite-summary')).toContainText('13 posts transferred · corridor 2.25 m · 22 of 23 suites clear · 1.27 m clear behind posts · 1 door blocked')
 await expect(page.locator('.suite-summary')).toContainText('2 stairs · 3 one way · longest 48.9 m')
 await expect(page.locator('.band-lane title')).toHaveText('Clear route behind transferred posts · 1.27 m')
 await expect(page.locator('.suite-summary')).toContainText('Actual floor levels unknown')
 await expect(page.locator('.band-room')).toHaveCount(23)
 await expect(page.locator('.band-post title')).toHaveCount(13)
 await expect(page.locator('.band-corridor title')).toHaveText('Corridor 2.25 m')
 // Two frames 2.4 m apart shut one door on the north stand.
 await expect(page.locator('.band-room.conflict')).toHaveCount(1)
 await expect(page.getByRole('button',{name:'Reviewed floor'})).toBeVisible()
 expect(await sheet.getAttribute('viewBox')).not.toBe(whole)
 expect(await sectionFile(page)).toEqual(original)
 await toggle.click()
 await expect(page.locator('.band-study')).toHaveCount(0)
 expect(await sheet.getAttribute('viewBox')).toBe(whole)
 expect(errors).toEqual([])
})

test('raised suite study keeps a clear lane behind fixed posts on all three floors',async({page})=>{
 const errors=await start(page),p=makePreset(0)
 for(const [key,s] of Object.entries(p.stands))s.suites=key==='north'
 p.stands.north.tiers[1].elevation=15
 p.suites.count=10
 p.interiors=briefFor(p)
 p.interiors.counts.suite=50
 const chooser=page.waitForEvent('filechooser')
 await projectAction(page,'Import project file')
 await (await chooser).setFiles({name:'raised.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))})
 await expect(page.locator('.project-select')).toHaveText(p.name)
 await button(page,'Plan').click()
 const original=await sectionFile(page)
 await button(page,'Suite study').click()
 for(const floor of ['18.34','23.20','28.06']){
  await page.getByRole('button',{name:'Reviewed floor'}).click()
  await page.getByRole('menuitemradio',{name:new RegExp(floor+' m')}).click()
  const summary=page.locator('.suite-summary')
  await expect(summary).toContainText('floor '+floor+' m · 12 of 12 suites clear · 1.80 m clear behind posts')
  await expect(summary).toContainText('12 reach a lift')
  await expect(page.locator('.band-lane')).toBeVisible()
  await expect(page.locator('.band-post')).toHaveCount(11)
  await expect(page.locator('.band-study .conflict')).toHaveCount(0)
 }
 expect(await sectionFile(page)).toEqual(original)
 expect(errors).toEqual([])
})
