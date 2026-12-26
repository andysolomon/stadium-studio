// Run the packed file offline. No remote requests, editor storage or dev server.
import {strict as assert} from 'node:assert'
import {chromium} from '@playwright/test'
import {glArgs} from '../../scripts/gl.mjs'

const browser = await chromium.launch({args:glArgs})
const file = new URL('../../.source/port-union-study.html',import.meta.url).href
try {
  for (const [width,height] of [[1440,810],[390,844],[320,620]]) {
    const phone=width<700
    const page=await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,offline:true,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.setDefaultTimeout(10000)
    const tap=s=>phone?page.locator(s).tap():page.locator(s).click()
    const go=name=>tap('[data-go="'+name+'"]')
    const note=()=>page.locator('#note').innerText()
    const here=()=>page.locator('#marker').getAttribute('transform')
    async function fit(){
      const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('button,nav')).filter(b=>{
        const r=b.getBoundingClientRect()
        return r.width&&(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)
      }).map(el=>el.textContent))
      assert.deepEqual(overflow,[])
    }
    async function walk(){
      const previous=await here()
      await tap('#startWalk')
      await fit()
      const from=await here()
      if(phone)await tap('[aria-label="Move forward"]')
      else {
        await page.keyboard.down('w')
        await page.waitForFunction(x=>document.getElementById('marker').getAttribute('transform')!==x,from)
        await page.keyboard.up('w')
      }
      const moved=await here()
      assert.notEqual(moved,from)
      await page.mouse.move(width*.5,height*.5)
      await page.mouse.down()
      await page.mouse.move(width*.72,height*.58,{steps:4})
      await page.mouse.up()
      assert.notEqual(await here(),moved)
      await tap('#leave')
      assert.equal(await here(),previous)
    }
    await page.goto(file)
    await page.locator('nav').waitFor()
    await fit()
    await go('overview')
    await go('gate')
    await go('pitch')
    assert.equal(await page.locator('#location').textContent(),'South-east corner')
    await walk()
    await tap('#light')
    await tap('#flight')
    await tap('#flight')
    assert.equal(await page.locator('#location').textContent(),'South-east corner')
    await go('club')
    await fit()
    await tap('#accent')
    await tap('#room')
    assert.equal(await page.locator('#accent').getAttribute('aria-pressed'),'false')
    await walk()
    await tap('#doll')
    await go('balcony')
    await fit()
    if(phone)await page.touchscreen.tap(width*.295,height*.55)
    else{
      await page.mouse.move(429,460)
      await page.mouse.down()
      await page.mouse.move(471,499,{steps:3})
      await page.mouse.up()
      assert.equal(await page.locator('#stand').isVisible(),false)
      await page.mouse.click(471,499)
    }
    const seated=await note()
    assert.match(seated,/1\.15 m/)
    await tap('#stand')
    await fit()
    const standing=await note()
    assert.match(standing,/1\.68 m/)
    assert.equal(seated.split(' · ')[0],standing.split(' · ')[0])
    const chairs=new Set()
    for(let i=0;i<8;i++){chairs.add(await note());await tap('#next')}
    assert.equal(chairs.size,8)
    await tap('#row')
    await tap('#take')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('#stand').isVisible(),false)
    if(!phone){
      await tap('#flight')
      await page.waitForFunction(()=>document.getElementById('progress').hidden,null,{timeout:15000})
      assert.equal(await page.locator('#location').textContent(),'South-east corner')
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log('Passed offline at '+width+' × '+height)
  }
}finally{await browser.close()}
