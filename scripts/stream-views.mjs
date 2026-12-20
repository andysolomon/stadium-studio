// Replay the same camera path against streamed outlines and fitted rooms on port 5189.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { glArgs } from './gl.mjs'

const out = process.env.OUT || '.source/stream'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ args: glArgs })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  await page.goto('http://127.0.0.1:5189/scripts/walk.html')
  await page.waitForFunction(() => window.ready)
  for (const id of [0, 6, 18, 20]) {
    const shots = await page.evaluate(async id => {
      const { route } = await import('/src/render/cameras.ts')
      const { sharpness } = await import('/src/render/model.ts')
      const model = window.streamModel()
      model.fitted = new Set()
      window.load(id, 1)
      const { l } = window.state()
      const h = 320, w = 512, fov = 62
      const shots = []
      const at = (side,t) => route(l,side,l.walks[side + ':0'],t,1.65)
      function draw(side, position, target, label, jump = false, sampleOnly = false) {
        const key = side + ':0'
        model.style('Realistic', ['concourse'], 0)
        const cam = { position, fov }
        if (!sampleOnly) model.stream(cam,h,jump ? 0 : Infinity,jump)
        const line = model.walks.get(key).line
        const scale = sharpness(cam,h,line)
        const shot = { label, position: position.toArray(), target: target.toArray(), fov, isolate: ['concourse'] }
        window.free({ shots: [shot], w, h, cols: 1 })
        const image = document.querySelector('canvas').toDataURL('image/png').split(',')[1]
        shots.push({ ...shot, key, scale, full: model.fitted.has(key), image })
      }
      const line = model.walks.get('north:0').line
      const c = at('north',.5), away = c.clone().setY(0).normalize()
      for (const scale of [8.9,9.1,6.1,5.9]) {
        let lo = 0, hi = 300
        const eye = d => c.clone().addScaledVector(away,d)
        for (let i = 0; i < 35; i++) {
          const d = (lo + hi) / 2
          if (sharpness({ position: eye(d), fov },h,line) > scale) lo = d
          else hi = d
        }
        draw('north',eye(hi),c,'North · ' + scale + ' px/m')
      }
      for (const side of ['south','north']) {
        const position = at(side,.48), target = at(side,.56)
        draw(side,position,target,side + ' · jump',true)
        draw(side,position,target,side + ' · settled')
      }
      if (shots.some((s,i) => s.full !== ![0,3].includes(i))) throw Error('Unexpected detail at preset ' + id)
      // Leave and immediately return within one task. Let the actual worker
      // finish, then sample before a subsequent frame can repair a stale swap.
      async function drain() {
        const end = performance.now()+10000
        while (model.waiting) {
          if (performance.now()>end) throw Error('Worker stalled')
          await new Promise(resolve => setTimeout(resolve,5))
        }
      }
      await drain()
      const position = at('north',.48), target = at('north',.56)
      draw('north',position,target,'North · before leaving')
      model.stream({position:position.clone().setY(1000),fov},h,16)
      if (!model.asked.has('north:0')) throw Error('Missing outline request')
      model.stream({position,fov},h,16)
      await drain()
      draw('north',position,target,'North · after worker reply',false,true)
      return shots
    },id)
    if (!shots.at(-1).full && !process.env.RECORD_BASELINE) throw Error('A stale outline replaced the occupied room at preset ' + id)
    for (const [i,shot] of shots.entries()) {
      await writeFile(out + '/' + id + '-' + i + '.png',Buffer.from(shot.image,'base64'))
      delete shot.image
    }
    await writeFile(out + '/' + id + '.json',JSON.stringify(shots,null,2)+'\n')
  }
} finally {
  await browser.close()
}
