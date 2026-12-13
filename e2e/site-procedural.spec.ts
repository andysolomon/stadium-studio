import {expect,test} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {readFile} from 'node:fs/promises'
import {button,checkDimensions,closeModal,modal,start} from './helpers'

test('curated environment groups, procedural generator, non-destructive apply, GLB export and accessibility',async({page})=>{
 test.setTimeout(150000)
 const errors=await start(page)
 await button(page,'Site preview').click()
 await page.getByText('Illustrative settings',{exact:true}).click()

 // Browse one environment from each of the four groups
 const choices=page.locator('.scene-choices')
 for(const group of ['Urban','Neighborhood','Water','Landscape']){
  await expect(choices.locator('.scene-group',{hasText:group})).toBeVisible()
 }
 for(const name of ['Old town','Garden city','Canal city','Mountain valley']){
  await choices.getByRole('button',{name,exact:true}).click()
  await expect(page.locator('.location-chip')).toHaveText(name)
  await expect(page.locator('.site-plan canvas')).toBeVisible()
 }

 // Customize into the procedural environment generator
 await button(page,'Customize').click()
 await expect(page.locator('.location-chip')).toHaveText('Generated')
 await page.getByRole('combobox',{name:'Streets',exact:true}).selectOption('Radial')
 await page.getByRole('combobox',{name:'Water',exact:true}).selectOption('River')
 await page.getByRole('combobox',{name:'Terrain',exact:true}).selectOption('Mountains')
 await page.getByRole('combobox',{name:'Climate',exact:true}).selectOption('Winter')
 await page.getByRole('combobox',{name:'Architecture',exact:true}).selectOption('Timber')
 await button(page,'New seed').click()
 await button(page,'Randomize').click()
 await expect(page.locator('.location-chip')).toHaveText('Generated')

 // Accessibility check on the open procedural generator panel
 const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
 expect(axe.violations).toEqual([])

 // Non-destructive until applied
 await page.locator('.back-design').click()
 await expect(page.locator('.mood')).toContainText('Studio')
 await expect(button(page,'Undo')).toBeDisabled()

 // Apply to Design and undo
 await button(page,'Site preview').click()
 await expect(page.locator('.location-chip')).toHaveText('Generated')
 await button(page,'Use this site in Design').click()
 await page.locator('.back-design').click()
 await expect(button(page,'Undo')).toBeEnabled()

 // Export GLB with generated site context included
 await button(page,'Export').click()
 await modal(page).locator('.export-grid button').filter({hasText:'GLB model'}).click()
 const option=page.locator('.toggle').filter({hasText:'Site context'})
 await option.click()
 await button(page,'Draft').click()
 const file=page.waitForEvent('download')
 await button(page,'Download GLB').click()
 const contents=await readFile(await(await file).path())
 const json=JSON.parse(contents.subarray(20,20+contents.readUInt32LE(12)).toString())
 expect(json.nodes.some((n:{extras?:{layer:string}})=>n.extras?.layer==='site')).toBe(true)
 await closeModal(page)

 await button(page,'Undo').click()
 await expect(button(page,'Undo')).toBeDisabled()
 expect(errors).toEqual([])
})

test('procedural generator fits mobile layout without horizontal overflow',async({page})=>{
 test.setTimeout(90000)
 await page.setViewportSize({width:390,height:844})
 const errors=await start(page)
 await page.getByRole('button',{name:/^Workspace/}).click()
 await page.getByRole('menuitemradio',{name:'Site',exact:true}).click()
 await button(page,'Location').click()
 await page.getByText('Illustrative settings',{exact:true}).click()
 await page.locator('.scene-choices').getByRole('button',{name:'Riverside',exact:true}).click()
 await button(page,'Customize').click()
 await expect(page.locator('.site-plan canvas')).toBeVisible()
 await checkDimensions(page)
 expect(errors).toEqual([])
})
