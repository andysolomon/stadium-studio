// With Vite on port 5189, validate Fine GLBs of the surveyed corner tiers and their frames.
import { createHash } from 'node:crypto'
import { chromium } from '@playwright/test'
import { glArgs } from './gl.mjs'
import { createRequire } from 'node:module'
const { validateBytes } = createRequire(import.meta.url)('gltf-validator')
const browser = await chromium.launch({ args: glArgs })
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:5189/scripts/walk.html')
  await page.waitForFunction(() => window.ready)
  const data = []
  for (const id of [19, 20]) {
    const { url, duration } = await page.evaluate(async (id) => {
      const { exportModel } = await import('/src/export/model.ts')
      const { runtime } = await import('/src/app/runtime.ts')
      const { makePreset } = await import('/src/model/presets.ts')
      const { solve } = await import('/src/engine/layout.ts')
      const p = makePreset(id),
        l = solve(p)
      const start = performance.now()
      const blob = await runtime.runPromise(
        exportModel(
          p,
          l,
          {
            format: 'GLB',
            scope: 'Selection',
            quality: 2,
            seats: false,
            crowd: false,
            context: false,
            expanded: false,
            selection: ['structure', 'ne', 'se', 'sw', 'nw'],
          },
          () => {},
        ),
      )
      return { url: URL.createObjectURL(blob), duration: performance.now() - start }
    }, id)
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.evaluate((url) => {
        const a = document.createElement('a')
        a.href = url
        a.download = 'model.glb'
        a.click()
      }, url),
    ])
    await page.evaluate((value) => URL.revokeObjectURL(value), url)
    const chunks = []
    for await (const chunk of await download.createReadStream()) chunks.push(chunk)
    const bytes = Buffer.concat(chunks)
    const { issues } = await validateBytes(new Uint8Array(bytes), { maxIssues: 0 })
    const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'))
    const decks = json.nodes.filter((n) => n.name?.includes('Stepped deck')).length
    const landings = json.nodes.filter((n) => n.name?.includes('rakers and landing')).length
    // GLB header, JSON chunk header and contents, then the binary chunk header.
    // Compare the geometry buffers independently of the serialized colours.
    const offset = 28 + bytes.readUInt32LE(12),
      h = createHash('sha256')
    for (const m of json.meshes)
      for (const p of m.primitives) {
        for (const i of [p.indices, p.attributes.POSITION, p.attributes.NORMAL, p.attributes.TEXCOORD_0]) {
          if (i == null) continue
          const view = json.bufferViews[json.accessors[i].bufferView],
            at = offset + (view.byteOffset ?? 0)
          h.update(bytes.subarray(at, at + view.byteLength))
        }
      }
    const codes = [...new Set(issues.messages.filter((x) => x.severity === 0).map((x) => x.code))]
    const warningCodes = [...new Set(issues.messages.filter((x) => x.severity === 1).map((x) => x.code))]
    const affected = [
      ...new Set(issues.messages.filter((x) => x.severity === 0).map((x) => +x.pointer.split('/')[2])),
    ]
    const names = json.nodes.filter((n) => affected.includes(n.mesh)).map((n) => n.name)
    data.push({
      id,
      duration,
      bytes: bytes.length,
      decks,
      landings,
      meshHash: h.digest('hex'),
      errors: issues.numErrors,
      warnings: issues.numWarnings,
      warningCodes,
      codes,
      names,
    })
    if (!decks || !landings || issues.truncated) throw new Error(JSON.stringify(data))
  }
  console.log(JSON.stringify(data, null, 2))
  if (data.some((x) => x.errors)) process.exitCode = 1
} finally {
  await browser.close()
}
