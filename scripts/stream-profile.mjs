// With the development server on 5189, node scripts/stream-profile.mjs > .source/profile.json
import { chromium } from '@playwright/test'
import { glArgs } from './gl.mjs'
const browser = await chromium.launch({ args: glArgs })
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  await page.goto('http://127.0.0.1:5189/scripts/performance.html')
  await page.waitForSelector('.render-stats')
  const profile = await page.evaluate(async () => {
    const { runtime } = await import('/src/render/stage.ts')
    const { current, editTier, replace } = await import('/src/app/store.ts')
    const { makePreset } = await import('/src/model/presets.ts')
    const { usePrefs } = await import('/src/ui/preferences.ts')
    const { Surface } = await import('/src/geometry/surface.ts')
    const { rooms } = await import('/src/workers/rooms.ts')
    const { unpack } = await import('/src/geometry/transfer.ts')
    const { model, renderer, nav } = runtime.stage
    usePrefs.getState().update({ autoSave: false })
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
    const now = () => performance.now()
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
    await pause(500)
    let totals = {}
    const count = (name, dt) => { totals[name] = (totals[name] ?? 0) + dt }
    function instrument(object, name, label = () => name) {
      const original = object[name]
      object[name] = function (...args) {
        const start = now()
        const value = original.apply(this, args)
        count(label(...args), now() - start)
        return value
      }
    }
    instrument(model, 'slot', key => 'slot.' + key.split(' ').at(-1))
    for (const name of ['update', 'stream', 'lod', 'receive']) instrument(model, name)
    for (const name of ['finish', 'sort', 'bake']) instrument(Surface.prototype, name)
    instrument(renderer, 'render')
    const edits = []
    for (let i = 0; i < 8; i++) {
      await frame()
      totals = {}
      const start = now()
      editTier('Rows', 'north', 1, t => { t.rows = i % 2 ? 32 : 33 })
      const solveAndEdit = now() - start
      await frame()
      const paint = now() - start
      if (i) edits.push({ ...totals, solveAndEdit, paint, fresh: model.fresh, fitted: model.fitted.size })
    }
    const p = makePreset()
    for (const side of Object.values(p.stands)) for (const t of side.tiers) t.rows = 39
    p.crowd.enabled = true
    p.crowd.attendance = 1
    replace(p)
    await pause(1100)
    const orbit = []
    let last = await frame()
    for (let i = 0; i < 156; i++) {
      totals = {}
      nav.orbit(.018, 0)
      const t = await frame()
      if (i >= 16) orbit.push({ ...totals, delta: t - last, dpr: renderer.getPixelRatio(), triangles: renderer.info.render.triangles, fitted: model.fitted.size })
      last = t
    }
    await pause(600)
    // The worker's exact generation and transfer path, measured inline to isolate scheduling and GPU effects.
    const worker = rooms(), { project, layout } = current()
    worker({ scene: { p: project, l: layout, q: 1 } })
    const builds = []
    for (const full of [false, true]) for (let i = 0; i < 8; i++) {
      totals = {}
      const start = now()
      const { answer, transfer } = worker({ key: 'south:0', id: String(i), full })
      if (!answer?.parts) throw Error(answer?.error || 'Missing worker result')
      const built = now()
      const bytes = transfer.reduce((sum, v) => sum + v.byteLength, 0)
      const parts = unpack(structuredClone(answer, { transfer }).parts, () => undefined)
      const moved = now()
      if (i) builds.push({ ...totals, full, build: built - start, transfer: moved - built, bytes, parts: parts.length })
      for (const part of parts) part.geometry.dispose()
    }
    return { edits, builds, orbit, crowd: model.crowd }
  })
  console.log(JSON.stringify(profile, null, 2))
} finally {
  await browser.close()
}
