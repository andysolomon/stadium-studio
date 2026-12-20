// bun scripts/suite-audit.ts > .source/suites.json
// Compare identical local boxes on each solved frontage. No renderer or camera dependence.
import { Box3, Triangle, Vector3 } from 'three'
import { solve } from '../src/engine/layout'
import { arc, atDistance, distanceAt, sample, shifted, type Sample } from '../src/engine/plan'
import { frame } from '../src/geometry/structure'
import { bowl } from '../src/geometry/bowl'
import type { Part } from '../src/geometry/types'
import { makePreset, templates } from '../src/model/presets'

function intersects(parts: Part[], o: Sample, box: Box3) {
  const tri = new Triangle()
  for (const { geometry: g } of parts) {
    const v = g.getAttribute('position'),
      idx = g.index!.array
    const local = (a: Vector3, i: number) => {
      const x = v.getX(i) - o.x,
        z = v.getZ(i) - o.z
      a.set(z * o.nx - x * o.nz, v.getY(i) - o.y, x * o.nx + z * o.nz)
    }
    for (let i = 0; i < idx.length; i += 3) {
      local(tri.a, idx[i])
      local(tri.b, idx[i + 1])
      local(tri.c, idx[i + 2])
      if (box.intersectsTriangle(tri)) return true
    }
  }
  return false
}
function inspect(id: number) {
  const p = makePreset(id),
    l = solve(p),
    a = p.suites,
    ctx = { p, l, q: 2 as const, image: () => undefined }
  const frameHits: string[] = [],
    guardHits: string[] = []
  let checked = 0,
    counters = 0,
    maxWidthError = 0
  for (const z of l.zones.filter((z) => z.suites)) {
    const d = z.decks[a.location],
      next = z.decks[a.location + 1]
    const floor = shifted(d.back, Math.max(0.1, d.config.rear - 0.76), 0.02),
      path = arc(l.plan, z.part, floor)
    const h = Math.max(2.3, Math.min(a.height, next.front.y0 - next.config.thickness - floor.y0 - 0.15))
    const supports = frame(ctx, z),
      deck = bowl(ctx, d),
      rails = deck.filter((x) => x.name === 'Rails and portals')
    for (const [i, r] of (l.interiors?.rooms[z.part] ?? []).entries()) {
      if (r.kind !== 'suite') continue
      const from = distanceAt(path, r.from),
        to = distanceAt(path, r.to)
      maxWidthError = Math.max(maxWidthError, Math.abs(to - from - r.width))
      const o = sample(l.plan, z.part, atDistance(path, (from + to) / 2), floor)
      const key = z.part + '/' + i
      // Keep the centre 80% clear up to the underside of the ceiling slab.
      const volume = new Box3(
        new Vector3(-r.width * 0.4, 0.05, 0.1),
        new Vector3(r.width * 0.4, h - 0.23, a.depth - 0.1),
      )
      if (intersects(supports, o, volume)) frameHits.push(key)
      checked++
      if (!a.detail) continue
      // Nominal footprint at the glazing station. The actual furniture follows
      // the local tangent, which can differ from the outward vector on a survey.
      const counter = new Box3(
        new Vector3(-r.width * 0.305, 0, 0.715),
        new Vector3(r.width * 0.305, 1, 1.285),
      )
      if (intersects(rails, o, counter)) guardHits.push(key)
      counters++
    }
    for (const x of [...supports, ...deck]) x.geometry.dispose()
  }
  return { id, name: p.name, checked, counters, maxWidthError, frameHits, guardHits }
}
console.log(
  JSON.stringify(
    templates.map((_, i) => inspect(i)),
    null,
    2,
  ),
)
