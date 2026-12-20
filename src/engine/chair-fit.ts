import { Vector3 } from 'three'
import type { Project } from '../model/project'
import { seatTable } from './artwork'
import { chairProfile, seatWidthScale, type ChairPart, type ChairSolid, type SeatStyle } from './chair'
import { cornerFlight, takes, type CornerFlight } from './corner-flight'
import { intervals, seatId, type Layout, type Row, type Span, type Deck } from './layout'
import { atDistance, lerp, sample, subdivisions, type Plan } from './plan'

export type FitInput = Pick<Layout, 'plan' | 'decks'> & { seating: Pick<Project['seating'], 'style' | 'direction'> }
export type FitIssue = {
  id: string
  kind: 'overlap' | 'support' | 'boundary'
  part: ChairPart | 'pivot'
  other?: string
  otherPart?: ChairPart
}
export const fitTolerance = 0.001
type Point = { x: number; z: number }

// Clip the same piecewise linear edges as Sweep.band. Re-sampling the curve
// at a seat or aisle would move the concrete out from under the footprint.
function tread(plan: Plan, d: Deck, r: Row, flight?: CornerFlight) {
  const n = subdivisions(plan, d.part)
  return intervals(r).map(([u, v]) => {
    const own = takes(flight, r),
      start = own && flight!.end === 0 ? Math.max(flight!.inner, u) : u,
      end = own && flight!.end === 1 ? Math.min(flight!.inner, v) : v
    const knots: { t: number; a: Point; b: Point }[] = []
    for (let t = start, i = Math.floor(t * n + 0.000001) + 1; ; i++) {
      knots.push({ t, a: sample(plan, d.part, t, r.front), b: sample(plan, d.part, t, r.back) })
      if (t >= end - 1e-9) break
      t = Math.min(end, i / n)
    }
    function polygon(lo = start, hi = end) {
      const a: Point[] = [],
        b: Point[] = []
      for (let i = 1; i < knots.length; i++) {
        const p = knots[i - 1],
          q = knots[i]
        if (q.t <= lo || p.t >= hi) continue
        for (const t of a.length ? [Math.min(hi, q.t)] : [Math.max(lo, p.t), Math.min(hi, q.t)]) {
          const k = (t - p.t) / (q.t - p.t)
          a.push({ x: lerp(p.a.x, q.a.x, k), z: lerp(p.a.z, q.a.z, k) })
          b.push({ x: lerp(p.b.x, q.b.x, k), z: lerp(p.b.z, q.b.z, k) })
        }
      }
      return a.concat(b.reverse())
    }
    return { start, end, full: polygon(), polygon }
  })
}

// Exact horizontal and vertical projections of the prism. Inclination is
// retained for the final 3D test, including the rounded-off top of the back.
function footprint(s: ChairSolid, w: number) {
  const { center, across, up, depth } = s
  return {
    part: s.part,
    x: center.x * w,
    y: center.y,
    z: center.z,
    hx: (Math.abs(across.x) * w) / 2,
    hy: (Math.abs(up.y) + Math.abs(depth.y)) / 2,
    hz: (Math.abs(up.z) + Math.abs(depth.z)) / 2,
    up,
    depth,
    tilted: !!(up.y && up.z),
  }
}
type Footprint = ReturnType<typeof footprint>
function profile(style: SeatStyle, w: number) {
  const parts = chairProfile(style).solids.map((s) => footprint(s, w))
  const hx = Math.max(...parts.map((p) => Math.abs(p.x) + p.hx)),
    hz = Math.max(...parts.map((p) => Math.abs(p.z) + p.hz))
  const height = Math.max(...parts.map((p) => p.y + p.hy))
  const foot = parts.find((p) => p.part === 'foot')
  if (!foot) throw new Error('Missing chair foot')
  return { parts, hx, hz, height, foot, radius: Math.hypot(hx, hz) }
}
type Place = {
  x: number
  y: number
  z: number
  c: number
  s: number
  model: ReturnType<typeof profile>
  deck: string
  row: Row
  span: Span
  number: number
}
const id = (a: Place) => seatId(a.deck, a.span.section, a.row.index, a.number)

function local(poly: Point[], a: Place) {
  return poly.map((p) => {
    const x = p.x - a.x,
      z = p.z - a.z
    return { x: x * a.c - z * a.s, z: x * a.s + z * a.c }
  })
}
function inside(poly: Point[], x: number, z: number) {
  let odd = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j]
    if (a.z > z !== b.z > z && x < a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z)) odd = !odd
  }
  return odd
}
/** The centre must be inside and no polygon edge may cut the rectangle's
 * interior. This also catches a re-entrant corner between two corners of one plate. */
export function containsFootprint(poly: Point[], { x, z, hx, hz }: Pick<Footprint, 'x' | 'z' | 'hx' | 'hz'>) {
  if (!inside(poly, x, z)) return false
  const w = hx - fitTolerance,
    h = hz - fitTolerance
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j],
      b = poly[i],
      dx = b.x - a.x,
      dz = b.z - a.z
    const cx = (a.x + b.x) / 2 - x,
      cz = (a.z + b.z) / 2 - z
    if (
      Math.abs(cx) < w + Math.abs(dx) / 2 &&
      Math.abs(cz) < h + Math.abs(dz) / 2 &&
      Math.abs(cx * dz - cz * dx) < w * Math.abs(dz) + h * Math.abs(dx)
    )
      return false
  }
  return true
}

function axes(a: Place, p: Footprint) {
  const { c, s } = a
  return [
    new Vector3(c * p.hx, 0, -s * p.hx),
    new Vector3(s * p.up.z, p.up.y, c * p.up.z).multiplyScalar(0.5),
    new Vector3(s * p.depth.z, p.depth.y, c * p.depth.z).multiplyScalar(0.5),
  ]
}
function inclined(a: Place, p: Footprint, b: Place, q: Footprint, x: number, y: number, z: number) {
  const A = axes(a, p),
    B = axes(b, q),
    axis = new Vector3()
  function separate(v: Vector3) {
    const length = v.length()
    if (length < 1e-12) return false
    const radius = (u: Vector3[]) => Math.abs(v.dot(u[0])) + Math.abs(v.dot(u[1])) + Math.abs(v.dot(u[2]))
    return radius(A) + radius(B) - Math.abs(x * v.x + y * v.y + z * v.z) <= fitTolerance * length
  }
  for (const v of A) if (separate(v)) return false
  for (const v of B) if (separate(v)) return false
  for (const v of A) for (const u of B) if (separate(axis.crossVectors(v, u))) return false
  return true
}
type Rect = { hx: number; hz: number }
function intersects(a: Place, p: Rect, b: Place, q: Rect, x: number, z: number, c: number, s: number) {
  return (
    Math.abs(x * a.c - z * a.s) < p.hx + c * q.hx + s * q.hz - fitTolerance &&
    Math.abs(x * a.s + z * a.c) < p.hz + s * q.hx + c * q.hz - fitTolerance &&
    Math.abs(x * b.c - z * b.s) < q.hx + c * p.hx + s * p.hz - fitTolerance &&
    Math.abs(x * b.s + z * b.c) < q.hz + s * p.hx + c * p.hz - fitTolerance
  )
}
function clash(a: Place, b: Place) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z
  if (
    y >= a.model.height - fitTolerance ||
    -y >= b.model.height - fitTolerance ||
    x * x + z * z > (a.model.radius + b.model.radius) ** 2
  )
    return
  const c = Math.abs(a.c * b.c + a.s * b.s),
    s = Math.abs(a.c * b.s - a.s * b.c)
  if (!intersects(a, a.model, b, b.model, x, z, c, s)) return
  // Both lists start with the pan. Report that witness first for the A05 comparison.
  for (const p of a.model.parts)
    for (const q of b.model.parts) {
      const dy = y + q.y - p.y
      if (Math.abs(dy) >= p.hy + q.hy - fitTolerance) continue
      const dx = x + b.c * q.x + b.s * q.z - a.c * p.x - a.s * p.z,
        dz = z - b.s * q.x + b.c * q.z + a.s * p.x - a.c * p.z
      if (!intersects(a, p, b, q, dx, dz, c, s)) continue
      if ((p.tilted || q.tilted) && !inclined(a, p, b, q, dx, dy, dz)) continue
      return { part: p.part, otherPart: q.part }
    }
}

/** One witness per intersecting chair pair and per failed support or span.
 * The grid spans the whole bowl, including tier joins and disjoint row ends. */
export function checkChairs(input: FitInput, report?: (issue: FitIssue) => void) {
  const { seating, decks, plan } = input
  const counts = {
    chairs: 0,
    excluded: 0,
    pairs: 0,
    adjacentPans: 0,
    acrossSpans: 0,
    acrossRows: 0,
    acrossDecks: 0,
    support: 0,
    boundary: 0,
  }
  const grid = new Map<number, Place[]>()
  const models = decks.map((d) => {
    const style = d.config.seatStyle ?? seating.style
    if (style !== 'Bench' && style !== 'Terrace') return profile(style, seatWidthScale(d.config.spacing))
  })
  const cell = 2 * Math.max(0.01, ...models.map((m) => m?.radius ?? 0))
  // Integer bins in metres, with a stride wider than the full model bounds.
  const key = (x: number, z: number) => x * 1048576 + z
  for (const [i, d] of decks.entries()) {
    const model = models[i]
    if (!model) {
      counts.excluded += d.count
      continue
    }
    const { matrices: m } = seatTable({ seating }, { plan }, d),
      flight = cornerFlight(input, d)
    for (const row of d.rows) {
      const runs = tread(plan, d, row, flight)
      for (const span of row.spans) {
        if (!span.count) continue
        const lo = atDistance(row.path, span.start),
          hi = atDistance(row.path, span.end)
        const run = runs.find((r) => r.start < (lo + hi) / 2 && r.end > (lo + hi) / 2)
        const strip = run?.polygon(lo, hi) ?? []
        for (let j = 0; j < span.count; j++) {
          const number = span.first + j,
            k = 16 * (row.first + number)
          const a: Place = {
            x: m[k + 12],
            y: m[k + 13],
            z: m[k + 14],
            c: m[k + 10],
            s: m[k + 8],
            model,
            deck: d.key,
            row,
            span,
            number,
          }
          counts.chairs++
          const bay = local(strip, a)
          const failed = model.parts.find((p) => !containsFootprint(bay, p))
          if (failed || !inside(bay, 0, 0)) {
            counts.boundary++
            report?.({ kind: 'boundary', id: id(a), part: failed?.part ?? 'pivot' })
            const concrete = local(run?.full ?? [], a)
            const support = !inside(concrete, 0, 0)
              ? 'pivot'
              : !containsFootprint(concrete, model.foot)
                ? 'foot'
                : undefined
            if (support) {
              counts.support++
              report?.({ kind: 'support', id: id(a), part: support })
            }
          }
          const x = Math.floor(a.x / cell),
            z = Math.floor(a.z / cell)
          for (let u = x - 1; u <= x + 1; u++)
            for (let v = z - 1; v <= z + 1; v++) {
              const bucket = grid.get(key(u, v))
              if (!bucket) continue
              for (const b of bucket) {
                const hit = clash(b, a)
                if (!hit) continue
                counts.pairs++
                if (b.deck !== a.deck) counts.acrossDecks++
                else if (b.row !== row) counts.acrossRows++
                else if (b.span !== span) counts.acrossSpans++
                else if (number === b.number + 1 && hit.part === 'pan' && hit.otherPart === 'pan')
                  counts.adjacentPans++
                report?.({ kind: 'overlap', id: id(b), other: id(a), ...hit })
              }
            }
          const bin = key(x, z),
            bucket = grid.get(bin)
          if (bucket) bucket.push(a)
          else grid.set(bin, [a])
        }
      }
    }
  }
  return counts
}
export type FitCounts = ReturnType<typeof checkChairs>
