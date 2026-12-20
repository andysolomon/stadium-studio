import {expect,test,type Page} from '@playwright/test'
import {slow} from '../scripts/gl.mjs'
import {prefsKey} from '../src/ui/preferences'
export const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
export const modal=(page:Page)=>page.getByRole('dialog')
export async function start(page:Page){
 // The project default already accounts for software rendering. Scale only overrides.
 const info=test.info()
 if(slow>1&&info.timeout!==info.project.timeout)info.setTimeout(info.timeout*slow)
 const errors:string[]=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,550))})
 await page.goto('/')
 await expect(page.locator('.app')).toBeVisible()
 await page.evaluate(()=>document.fonts.ready)
 await expect(page.locator('button[aria-pressed=true]',{}).first()).toBeVisible()
 return errors
}
/** A playing tour continuously redraws the bowl. Use the editor's low-detail
 * setting on SwiftShader so a pending frame doesn't stall the next interaction. */
export async function startTourTest(page:Page){
 if(slow>1&&test.info().project.use.browserName==='chromium'){
 await page.addInitScript(key=>{
 if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quality:'Draft'}))
 },prefsKey)
 page.setDefaultTimeout(60000*slow)
 }
 return start(page)
}
export async function projectAction(page:Page,name:string){
 await page.getByRole('button',{name:/^Project menu ·/}).click()
 await page.getByRole('menuitem',{name}).click()
}
export async function editNumber(page:Page,label:string,x:number){
 const input=page.getByRole('spinbutton',{name:label,exact:true})
 await input.fill(String(x));await input.press('Enter')
}
export async function closeModal(page:Page){
 await button(page,'Close dialog').click()
 await expect(page.locator('dialog.modal')).toHaveCount(0)
}
export async function checkDimensions(page:Page){
 const sizes=await page.evaluate(()=>{
 const root=document.querySelector<HTMLElement>('.app')!
 const list=Array.from(document.querySelectorAll<HTMLElement>('.topbar,.workspace,.scene,.panel,.view-top,.view-bottom,.bottom,.mobile-bar,.drawer,.modal,.panel-content,.inspector-body,.inspector-scroll,.inspector-head,.branch,.segments,.dialog-actions,.art-head,.shape-head,.export-grid'))
 const overflow=list.filter(el=>el.offsetWidth&&el.scrollWidth-el.clientWidth>3).map(el=>[el.className,el.scrollWidth-el.clientWidth])
 const under=Array.from(document.querySelectorAll<HTMLElement>('button,input,select')).filter(el=>{
 if(!el.offsetWidth||el.matches('.skip,.sr-only'))return false
 const r=el.getBoundingClientRect()
 return r.left< -2||r.right>innerWidth+2
 }).map(el=>el.title||el.innerText).slice(0,8)
 return{pageOverflow:root.scrollWidth-innerWidth,overflow,under}
 })
 expect.soft(sizes,JSON.stringify(page.viewportSize())).toEqual({pageOverflow:0,overflow:[],under:[]})
}
