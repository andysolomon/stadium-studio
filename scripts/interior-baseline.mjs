// With Vite on 5189: node scripts/interior-baseline.mjs [preset indexes ... | target]
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { glArgs } from './gl.mjs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const detail = process.env.DETAIL === '1'
const folder = process.env.OUT || (detail ? '.source/interior/details' : '.source/interior')
const replay = process.env.REPLAY
if (replay && (!process.env.OUT || resolve(replay) === resolve(folder)))
  throw new Error('Set OUT to a different directory from REPLAY')
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ args: glArgs })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => console.error(e))
  await page.goto('http://127.0.0.1:' + (process.env.PORT || 5189) + '/scripts/walk.html')
  await page.waitForFunction(() => window.ready)
  const ids = [...(await page.evaluate(() => window.names.map((_, i) => String(i)))), 'target']
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : ids) {
    if (!ids.includes(id)) throw new Error('Unknown preset ' + id)
    const saved = replay ? JSON.parse(await readFile(replay + '/' + id + '.json', 'utf8')) : undefined
    const { image, ...report } = await page.evaluate(
      async ({ id, detail, saved }) => {
        const { makePreset } = await import('/src/model/presets.ts')
        const { fitCapacity } = await import('/src/engine/capacity.ts')
        const { sample, shifted, atDistance } = await import('/src/engine/plan.ts')
        const { middleSeat } = await import('/src/engine/layout.ts')
        const { radial } = await import('/src/geometry/surface.ts')
        const { planTours } = await import('/src/render/tours.ts')
        const { tourPose } = await import('/src/render/tour.ts')
        const { seatPose, route, presetPose } = await import('/src/render/cameras.ts')
        const preset = id === 'target' ? 0 : Number(id)
        let p = makePreset(preset)
        if (saved?.starter) {
          const { applyForm, starterForm, clearRoof } = await import('/src/engine/reshape.ts')
          const { bowlFloor } = await import('/src/engine/plan.ts')
          const { readProject } = await import('/src/model/project.ts')
          applyForm(p, starterForm(saved.starter, bowlFloor(p)))
          p.roof.kind = 'Freeform'
          clearRoof(p)
          p = readProject(p)
        }
        if (saved?.rowEdit) {
          const { readProject } = await import('/src/model/project.ts')
          const { side, tier, rows } = saved.rowEdit
          p.stands[side].tiers[tier].rows = rows
          p = readProject(p)
        }
        if (saved?.balcony) {
          const { readProject } = await import('/src/model/project.ts')
          const { depth, seats } = saved.balcony
          p = readProject({ ...p, suites: { ...p.suites, balcony: depth, seats } })
        }
        if (saved?.direction) {
          if (!['Normal', 'Center', 'Blend'].includes(saved.direction)) throw new Error('Invalid seat direction')
          p.seating.direction = saved.direction
        }
        if (id === 'target') {
          p.layout.target = 300000
          p = fitCapacity(p).project
        }
        const q = saved?.q ?? (detail ? 2 : 1),
          load = window.load(preset, q, p),
          { l } = window.state()
        const tours = planTours(p, l)
        function capture({ w, h, cols, shots }) {
          const start = performance.now()
          window.free({ shots, w, h, cols })
          const image = document.querySelector('canvas').toDataURL('image/jpeg', 0.92).split(',')[1]
          return {
            preset,
            ...(saved?.starter ? { starter: saved.starter } : {}),
            ...(saved?.rowEdit ? { rowEdit: saved.rowEdit } : {}),
            ...(saved?.balcony ? { balcony: saved.balcony } : {}),
            load,
            seats: l.total,
            seed: p.seed,
            direction: p.seating.direction,
            light: 'Daylight',
            q,
            w,
            h,
            cols,
            shots,
            stops: Object.fromEntries(tours.map((t) => [t.id, t.stops.map((s) => s.id)])),
            captureMs: Math.round(performance.now() - start),
            image,
          }
        }
        if (saved) {
          if (saved.preset !== preset || saved.seed !== p.seed || saved.load.name !== p.name)
            throw new Error('Changed preset ' + id)
          return capture(saved)
        }
        const w = 400,
          h = 250,
          cols = 4,
          shots = []
        const add = (label, { position, target, fov = 68, orthographic = false }, extra = {}) => {
          const xyz = (v) => [v.x, v.y, v.z]
          const point = { label, position: xyz(position), target: xyz(target), fov, orthographic, ...extra }
          if (![...point.position, ...point.target, fov].every(Number.isFinite)) throw new Error(label)
          shots.push(point)
        }
        const aim = (label, position, target, fov) => add(label, { position, target, fov })
        const zone = l.zones.find((z) => z.decks[0]?.count),
          d = zone.decks[0],
          top = zone.decks.at(-1)
        const at = (deck, t, edge) => sample(l.plan, deck.part, t, edge)
        const corner = l.zones.find((z) => z.part.length === 2 && z.decks[0]?.count)
        const field = { x: 0, y: 1.66, z: 0 }
        for (const [name, x, z] of [
          ['main', -l.plan.b, 0],
          ['end', 0, -l.plan.a],
          ['corner', -l.plan.b, -l.plan.a],
        ]) {
          aim('Field / ' + name, field, { x, y: Math.max(2, l.maxSeatY * 0.32), z })
        }
        for (const [label, deck, f] of [
          ['Lower front', d, 0],
          ['Lower middle', d, 0.5],
          ['Lower rear', d, 1],
          ['Upper front', top, 0],
          ['Upper rear', top, 1],
        ]) {
          if (deck === d && label.startsWith('Upper')) continue
          const rows = deck.rows.filter((r) => r.count),
            address = middleSeat(deck, rows[Math.floor((rows.length - 1) * f)].index)
          add(label + ' / ' + deck.key + ' r' + address.row, seatPose(p, l, address), { address })
        }
        const t = Math.floor(d.config.sections / 2) / d.config.sections
        const row = d.rows[Math.floor(d.rows.length * 0.3)],
          a = at(d, atDistance(row.path, row.path.length * t), row.mid)
        aim('Aisle', radial(a, 0, 0, 1.6), at(d, t, d.rows[Math.floor(d.rows.length * 0.8)].mid))
        aim('Terrace', radial(a, 0, 0, 1.35), radial(a, 1.6, 0.25, 0.38))
        if (corner) {
          const c = corner.decks[0],
            r = c.rows[Math.floor(c.rows.length * 0.45)]
          aim('Joint / ' + c.key, radial(at(c, 0.18, r.mid), 0, 0, 1.7), radial(at(c, 0, r.mid), 0, 1, 0.4))
        }
        if (top !== d) {
          const next = zone.decks[1],
            edge = at(next, 0.43, next.front)
          aim('Deck nose', radial(edge, 0, -4, -3), radial(edge, 4, 2, -0.4))
        }
        const stop = (kind, key) => {
          const s = tours.find((t) => t.id === kind)?.stops.find((s) => s.id.startsWith(key))
          if (s) add(kind + ' / ' + s.id, tourPose(s, s.hold, w / h), { share: s.hold })
          return !!s
        }
        if (!stop('visit', 'concourse')) {
          const walk = l.walks[d.key]
          if (walk?.hosts)
            aim(
              'Route probe / ' + d.key,
              route(l, d.part, walk, 0.4, 1.66),
              route(l, d.part, walk, 0.4 + 12 / walk.length, 1.4),
            )
        }
        if (!stop('visit', 'tunnel')) stop('ways', 'tunnel-')
        stop('ways', 'stair')
        const suite = l.zones.find((z) => l.interiors?.rooms[z.part]?.some((r) => r.kind === 'suite'))
        if (suite) {
          const room = l.interiors.rooms[suite.part].find((r) => r.kind === 'suite'),
            deck = suite.decks[p.suites.location]
          const face = at(
            deck,
            (room.from + room.to) / 2,
            shifted(deck.back, Math.max(0.1, deck.config.rear - 0.76), 0.02),
          )
          aim('Suite front / ' + suite.part, radial(face, 0, -5, 1.6), radial(face, 0, 0, 1.4))
          aim(
            'Suite inside / ' + suite.part,
            radial(face, room.width * 0.24, p.suites.depth - 0.8, 1.6),
            radial(face, 0, 0, 1.2),
          )
        }
        stop('visit', 'suite')
        stop('rooms', 'club-')
        stop('food', '')
        stop('team', 'dressing')
        stop('team', 'walk')
        stop('team', 'press')
        add('Section / Z <= 0', presetPose('Section', p, l, w / h), { section: true })
        add('Top', presetPose('Top', p, l, w / h))
        add('Aerial', presetPose('Aerial', p, l, w / h))
        if (detail) {
          // Additional close-ups. Only the labelled shell views isolate components.
          const keep = shots.filter(
            (x) => x.label.startsWith('Suite') || x.label === 'Terrace' || x.label.startsWith('Route probe'),
          )
          shots.length = 0
          shots.push(...keep)
          if (suite) {
            const r = l.interiors.rooms[suite.part].find((r) => r.kind === 'suite'),
              deck = suite.decks[p.suites.location]
            const face = at(
              deck,
              (r.from + r.to) / 2,
              shifted(deck.back, Math.max(0.1, deck.config.rear - 0.76), 0.02),
            )
            aim('Guard and counter', radial(face, -r.width * 0.36, 2, 0.94), radial(face, 0, 0.75, 0.65))
          }
          if (corner) {
            const c = corner.decks.at(-1)
            const anchor = at(c, 0.45, c.rows[Math.floor(c.rows.length / 2)].mid)
            aim('Under deck', radial(anchor, 0, 0, -3.5), radial(anchor, 4, 1, -0.6))
            for (const d of corner.decks) {
              if (d.rows.length < 2) continue
              const row = d.rows.slice(1).reduce((best, r) => {
                const delta = (x) =>
                  Math.abs(x.front.y1 - d.rows[x.index - 1].back.y1 - (x.front.y0 - d.rows[x.index - 1].back.y0)) +
                  x.landing
                return delta(r) > delta(best) ? r : best
              })
              const join = at(d, 0.85, shifted(row.front, -row.landing, -d.config.thickness))
              add(
                'Shell / ' + d.key + ' r' + row.index,
                { position: radial(join, 0, -1, -2), target: join },
                { isolate: [d.key] },
              )
            }
          }
        }
        return capture({ w, h, cols, shots })
      },
      { id, detail, saved },
    )
    await writeFile(folder + '/' + id + '.jpg', Buffer.from(image, 'base64'))
    await writeFile(folder + '/' + id + '.json', JSON.stringify(report, null, 2) + '\n')
    console.log(id, report.load.name, report.shots.length, report.captureMs)
  }
} finally {
  await browser.close()
}
