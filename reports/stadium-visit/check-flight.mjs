// Use the repository's full model and camera clearance tests in a disposable browser.
import {strict as assert} from 'node:assert'
import {chromium} from '@playwright/test'
import {createServer} from 'vite'
import {glArgs} from '../../scripts/gl.mjs'

const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:52549}})
let browser
try {
  await server.listen()
  browser=await chromium.launch({args:glArgs})
  const page=await browser.newPage()
  await page.goto(server.resolvedUrls.local[0]+'scripts/walk.html')
  await page.waitForFunction(()=>window.ready)
  const venues=await page.evaluate(async()=>{
    const {makePreset,templates}=await import('/src/model/presets.ts')
    return templates.map((_,i)=>i).filter(i=>makePreset(i).sport.kind==='Soccer')
  })
  const rows=[]
  for (const i of venues) {
    const data=await page.evaluate(async i=>{
      const {inspect,sweep}=await import('/scripts/tour-sweep.ts')
      const {pitchArrival}=await import('/reports/stadium-visit/flight.ts')
      window.load(i,2)
      const {p,l}=window.state(),items=window.tourItems()
      return ['direct','wide','tight'].flatMap(path=>{
        const move=pitchArrival(p,l,path)
        const tests=[16/9,.46].map(aspect=>({aspect,points:sweep(move,aspect)}))
        inspect(items,tests.flatMap(t=>t.points))
        return tests.map(({aspect,points})=>({
          name:p.name,path,aspect,samples:points.length,
          contact:points.filter(pt=>pt.contact).length,
          risk:points.filter(pt=>pt.risk).length,
          obstruction:points.filter(pt=>pt.obstruction).length,
          firstContact:points.find(pt=>pt.contact)?.contact,
        }))
      })
    },i)
    rows.push(...data)
  }
  console.log(JSON.stringify(rows,null,2))
  assert(venues.length>0)
  for(const r of rows.filter(x=>x.path==='tight')) {
    assert.equal(r.contact+r.risk+r.obstruction,0,JSON.stringify(r))
  }
} finally {
  await browser?.close()
  await server.close()
}
