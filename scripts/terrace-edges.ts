// Inspect the indexed mesh, including its winding. Adjacent panels duplicate their
// vertices for flat shading, so identify an edge by its emitted float32 positions.
import type { BufferGeometry } from 'three'
import type { Deck } from '../src/engine/layout'
import { sample, shifted, subdivisions, type Plan } from '../src/engine/plan'
import { intervals } from '../src/engine/layout'

export function inspectSoffit(plan: Plan, deck: Deck, mesh: BufferGeometry) {
  const n = subdivisions(plan, deck.part)
  const runs = deck.rows.map((r) => intervals(r))
  const edges = new Map<string, { row: number; knot: number; forward: number; reverse: number }>()
  const starts = new Set<string>()
  for (let row = 1; row < deck.rows.length; row++) {
    const back = shifted(deck.rows[row - 1].back, 0, -deck.config.thickness)
    const point = (t: number) => {
      const { x, y, z } = sample(plan, deck.part, t, back)
      return [x, y, z].map(Math.fround).join(',')
    }
    for (let knot = 0; knot < n; knot++) {
      // Partial cells at a portal or rim are exposed cuts, not shared mesh edges.
      const a = knot / n,
        b = (knot + 1) / n
      const intact = (j: number) => runs[j].some(([u, v]) => u <= a && b <= v)
      if (!intact(row - 1) || !intact(row)) continue
      const p = point(a),
        q = point(b)
      starts.add(p)
      starts.add(q)
      edges.set(p + '/' + q, { row, knot, forward: 0, reverse: 0 })
    }
  }
  const position = mesh.getAttribute('position')
  const vertices = Array.from({ length: position.count }, (_, i) =>
    [position.getX(i), position.getY(i), position.getZ(i)].join(','),
  )
  const indices = mesh.getIndex()!.array
  for (let i = 0; i < indices.length; i++) {
    const a = vertices[indices[i]]
    if (!starts.has(a)) continue
    const b = vertices[indices[i % 3 === 2 ? i - 2 : i + 1]]
    const forward = edges.get(a + '/' + b)
    if (forward) forward.forward++
    const reverse = edges.get(b + '/' + a)
    if (reverse) reverse.reverse++
  }
  const failures = [...edges.values()].filter((e) => e.forward !== 1 || e.reverse !== 1)
  return { checked: edges.size, failures }
}
