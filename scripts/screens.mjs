import {chromium} from '@playwright/test'
import {glArgs} from './gl.mjs'
const browser=await chromium.launch({args:glArgs})
const args=process.argv.slice(2)
try{
for(const item of args.length?args:['1500x930','1370x850:d','1024x768:t','390x844:t']){
const [size,flags='',location='',light='',angle='',preset='']=item.split(':'),[width,height]=size.split('x').map(Number)
const page=await browser.newPage({viewport:{width,height},hasTouch:flags.includes('t'),isMobile:flags.includes('t'),colorScheme:flags.includes('d')?'dark':'light',reducedMotion:'reduce'})
page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('GL Driver'))console.log(m.text().slice(-900))})
page.on('pageerror',e=>console.log('Page error',e.stack))
await page.goto('http://127.0.0.1:5189/')
await page.waitForSelector('.scene-canvas',{state:'attached',timeout:7000})
await page.evaluate(()=>document.fonts.ready)
await page.waitForTimeout(550)
if(preset){
 await page.getByRole('button',{name:'Preset library',exact:true}).click()
 await page.getByLabel('Search presets').fill(preset)
 await page.getByRole('button',{name:'Create '+preset,exact:true}).click()
}
if(flags.includes('e'))await page.getByRole('button',{name:'Exploded',exact:true}).click()
if(flags.includes('r'))await page.getByRole('button',{name:'Properties',exact:true}).click()
if(flags.includes('s'))await page.getByRole('button',{name:'Site preview',exact:true}).click()
if(flags.includes('m'))await page.getByRole('button',{name:'Mosaic',exact:true}).click()
if(flags.includes('p'))await page.getByRole('button',{name:'Plan',exact:true}).click()
if(flags.includes('x'))await page.getByRole('button',{name:'Section',exact:true}).click()
if(flags.includes('l'))await page.getByRole('button',{name:'Preset library',exact:true}).click()
if(flags.includes('v')){await page.getByRole('button',{name:'Explore',exact:true}).click();await page.getByRole('button',{name:'Seat',exact:true}).click()}
if(location){
 const b=page.locator('.site-chooser,.scene-choices').getByRole('button',{name:location,exact:true})
 if(!await b.isVisible())await page.getByText('Illustrative settings',{exact:true}).click()
 await b.click()
}
if(light){
 await page.locator('.mood').click()
 await page.getByRole('menuitemradio',{name:light,exact:true}).click()
}
if(angle){
 await page.getByRole('button',{name:/^Camera and projection/}).click()
 await page.getByRole('menuitem',{name:angle,exact:true}).click()
}
await page.waitForTimeout(450)
console.log(item,await page.locator('.render-stats').allTextContents(),await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,errors:document.querySelector('.snackbar.error')?.textContent})))
await page.screenshot({path:'/tmp/qa-'+size+flags+[location,light,angle,preset].join('').replaceAll(' ','')+'.png'})
await page.close()
}
}finally{await browser.close()}
