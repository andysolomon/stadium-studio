// Supplement scripts/benchmark.mjs with an actual tour move and two full exports.
// Run against Vite on 5189, without competing benchmark or test processes.
import { chromium } from '@playwright/test'
import { glArgs } from './gl.mjs'

const browser = await chromium.launch({ args: glArgs })
try {
  const page = await browser.newPage({
    viewport: { width: 1500, height: 940 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  })
  page.on('pageerror', (e) => console.error(e.stack))
  await page.goto((process.env.STUDIO_URL || 'http://127.0.0.1:5189') + '/scripts/performance.html')
  await page.waitForFunction(
    () => document.querySelector('.render-stats') && document.querySelector('.scene-canvas'),
  )
  const result = await page.evaluate(async () => {
    const { runtime } = await import('/src/render/stage.ts')
    const { metricsStore, current } = await import('/src/app/store.ts')
    const { startTour, endTour } = await import('/src/app/tour.ts')
    const { makePreset } = await import('/src/model/presets.ts')
    const { solve } = await import('/src/engine/layout.ts')
    const { exportModel } = await import('/src/export/model.ts')
    const { runtime: effects } = await import('/src/app/runtime.ts')
    const { renderer, model } = runtime.stage
    const stats = () => metricsStore.getState().stats
    const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const now = () => Math.round(performance.now())
    const snapshot = () => ({
      ...stats(),
      materials: new Set(model.items.map((x) => x.mesh.material)).size,
      resources: { ...renderer.info.memory },
      heapBytes: performance.memory?.usedJSHeapSize,
    })
    while (!stats().renders) await tick()
    const readyMs = now(),
      initial = snapshot()
    startTour('concourse')
    const started = now(),
      times = []
    while (now() - started < 5000) {
      const t = await tick()
      if (t - started >= 1000) times.push(t)
    }
    if (current().tour?.stop !== 'concourse' || times.length < 2) throw new Error('Concourse sampling interrupted')
    const delta = times
      .slice(1)
      .map((v, i) => v - times[i])
      .sort((a, b) => a - b)
    const tour = {
      ...snapshot(),
      samples: delta.length,
      medianMs: delta[Math.floor(delta.length * 0.5)],
      p95Ms: delta[Math.floor(delta.length * 0.95)],
    }
    endTour()
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const exports = []
    for (const [format, id] of [
      ['GLB', 0],
      ['OBJ', 16],
    ]) {
      const p = makePreset(id),
        l = solve(p),
        start = now()
      const blob = await effects.runPromise(
        exportModel(
          p,
          l,
          {
            format,
            scope: 'Everything',
            quality: 1,
            seats: true,
            crowd: false,
            context: false,
            expanded: false,
            isolated: [],
            selection: [],
            site: p.site,
          },
          () => {},
        ),
      )
      exports.push({ format, id, seats: l.total, bytes: blob.size, ms: now() - start })
    }
    return { readyMs, initial, tour, exports }
  })
  console.log(JSON.stringify(result, null, 2))
} finally {
  await browser.close()
}
