// bun scripts/terrace-audit.ts > .source/terraces.json
// Compare saved outputs across revisions. Seat heights may change without moving a seat in plan.
import { createHash } from 'node:crypto'
import { seatAt, solve } from '../src/engine/layout'
import { facade } from '../src/geometry/facade'
import { roof } from '../src/geometry/roof'
import type { Context } from '../src/geometry/types'
import { makePreset, templates } from '../src/model/presets'
import { isCorner } from '../src/model/project'

function exterior(ctx: Context) {
  const hash = createHash('sha256')
  let draws = 0
  for (const z of ctx.l.zones) {
    if (!z.enabled || z.extra || !z.decks.length) continue
    for (const part of [...roof(ctx, z), ...facade(ctx, z)]) {
      const g = part.geometry
      for (const b of [g.index, ...Object.values(g.attributes)]) {
        if (b) hash.update(Buffer.from(b.array.buffer, b.array.byteOffset, b.array.byteLength))
      }
      draws++
      g.dispose()
    }
  }
  return { draws, hash: hash.digest('hex') }
}

function audit(i: number) {
  const p = makePreset(i)
  const l = solve(p)
  const ids = createHash('sha256')
  const plan = createHash('sha256')
  const rows = []
  for (const d of l.decks) {
    for (const r of d.rows) {
      for (const s of r.spans) {
        for (let k = 0; k < s.count; k++) {
          const a = seatAt(l.plan, d, r, s, k, p.seating.direction)
          ids.update(a.id + ';')
          plan.update([a.pos.x, a.pos.z, a.yaw].map((v) => Math.round(v * 1e7)).join(',') + ';')
        }
      }
      if (isCorner(d.part)) {
        rows.push({
          row: d.key + ' r' + r.index,
          y: [r.front.y0, r.front.y1],
          n: r.count,
          depth: [r.front.d0, r.front.d1, r.back.d0, r.back.d1],
        })
      }
    }
  }
  return {
    i,
    name: p.name,
    total: l.total,
    ids: ids.digest('hex'),
    plan: plan.digest('hex'),
    exterior: exterior({ p, l, q: 2, image: () => undefined }),
    rows,
  }
}
console.log(JSON.stringify(templates.map((_, i) => audit(i))))
