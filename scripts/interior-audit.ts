// bun scripts/interior-audit.ts > .source/interior/audit.json
// Sampled witnesses, not tolerances for design or assertions about real venues.
import { inspectSoffit } from './terrace-edges'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { makePreset, templates } from '../src/model/presets'
import { isCorner } from '../src/model/project'
import { solve } from '../src/engine/layout'
import { arc, distanceAt, sample, shifted } from '../src/engine/plan'
import { bowl } from '../src/geometry/bowl'
import { frame } from '../src/geometry/structure'
import { route } from '../src/render/cameras'
import { planTours } from '../src/render/tours'

const material = new MeshBasicMaterial({ side: DoubleSide })
const round = (x: number) => Number(x.toFixed(5))
function measure(id: number) {
  const p = makePreset(id),
    l = solve(p),
    ctx = { p, l, q: 1 as const, image: () => undefined }
  const seams = [],
    flatRises = [],
    fronts = [],
    routes = [],
    columns = []
  let checkedEdges = 0
  for (const d of l.decks) {
    const parts = bowl(ctx, d)
    const mesh = parts.find((x) => x.name === 'Stepped deck')!.geometry
    const { checked, failures } = inspectSoffit(l.plan, d, mesh)
    checkedEdges += checked
    if (failures.length)
      seams.push({
        key: d.key,
        edges: failures.length,
        rows: [...new Set(failures.map((e) => e.row))],
        first: failures[0],
      })
    parts.forEach((x) => x.geometry.dispose())
    if (!isCorner(d.part)) continue
    for (const r of d.rows.slice(1)) {
      const prev = d.rows[r.index - 1]
      if (prev.holes.length || r.holes.length) continue
      const rise0 = r.front.y0 - prev.back.y0,
        rise1 = r.front.y1 - prev.back.y1
      if (!rise0 || !rise1)
        flatRises.push({ key: d.key, row: r.index, rise0: round(rise0), rise1: round(rise1) })
    }
  }
  for (const z of l.zones) {
    if (isCorner(z.part) || !z.decks.length) continue
    const part = z.part,
      rooms = l.interiors?.rooms[part] ?? [],
      deck = z.decks[p.suites.location]
    const supports = frame(ctx, z)
    const meshes = supports.map((x) => Object.assign(new Mesh(x.geometry, material), { name: x.name }))
    if (deck && rooms.length) {
      const edge = shifted(deck.back, Math.max(0.1, deck.config.rear - 0.76), 0.02),
        path = arc(l.plan, part, edge)
      for (const [i, r] of rooms.entries()) {
        if (r.kind !== 'suite') continue
        const actual = distanceAt(path, r.to) - distanceAt(path, r.from)
        fronts.push({
          part,
          i,
          from: round(r.from),
          to: round(r.to),
          width: r.width,
          actual: round(actual),
          delta: round(actual - r.width),
        })
        // Cast across the central 80% of a suite, at eye height. Only test the stand's frame.
        const o = sample(l.plan, part, (r.from + r.to) / 2, edge)
        const dir = new Vector3(-o.nz, 0, o.nx)
        for (const depth of [0.25, 0.5, 0.75]) {
          const from = new Vector3(o.x, o.y + 1.6, o.z)
            .addScaledVector(dir, -r.width * 0.4)
            .addScaledVector(new Vector3(o.nx, 0, o.nz), p.suites.depth * depth)
          const hit = new Raycaster(from, dir, 0, r.width * 0.8).intersectObjects(meshes)[0]
          if (hit)
            columns.push({ part, i, depth, mesh: hit.object.name, point: hit.point.toArray().map(round) })
        }
      }
    }
    if ([0, 18, 22].includes(id)) {
      const d = z.decks[0],
        w = l.walks[d.key],
        parts = bowl(ctx, d).filter((x) => x.name === 'Stepped deck')
      const solid = [
        ...meshes,
        ...parts.map((x) => Object.assign(new Mesh(x.geometry, material), { name: x.name })),
      ]
      const hits = []
      for (let j = 1; j < 100; j++) {
        const at = route(l, part, w, j / 100),
          hit = new Raycaster(at, new Vector3(0, 1, 0), 0.02, 2.3).intersectObjects(solid)[0]
        if (hit) hits.push({ t: j / 100, y: round(hit.distance), mesh: hit.object.name })
      }
      routes.push({
        part,
        floor: round(w.floor),
        width: round(w.width),
        aisle: round(w.aisle),
        apron: round(w.apron),
        hosts: w.hosts,
        accessible: w.accessible,
        portals: w.portals.length,
        belowEye: hits.filter((x) => x.y < 1.66).length,
        below2_3: hits.length,
        lowest: hits.sort((a, b) => a.y - b.y)[0],
      })
      parts.forEach((x) => x.geometry.dispose())
    }
    supports.forEach((x) => x.geometry.dispose())
  }
  const tours = planTours(p, l)
  return {
    id,
    name: p.name,
    total: l.total,
    suites: l.suites,
    flatRises,
    checkedEdges,
    seams,
    routes,
    columns,
    outOfRange: fronts.filter((f) => f.from < 0 || f.to > 1),
    worstFront: fronts.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0],
    visit: tours[0].stops.map((x) => x.id),
    ways: tours.find((x) => x.id === 'ways')?.stops.map((x) => x.id),
  }
}
console.log(
  JSON.stringify(
    templates.map((_, i) => measure(i)),
    null,
    2,
  ),
)
