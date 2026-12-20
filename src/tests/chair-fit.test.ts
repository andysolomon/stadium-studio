import { describe, expect, it } from 'vitest'
import { Matrix4, Triangle, Vector3 } from 'three'
import { makePreset } from '../model/presets'
import { readProject, seatStyles } from '../model/project'
import { getSeat, solve, type Deck } from '../engine/layout'
import { seatTable } from '../engine/artwork'
import { checkChairs, containsFootprint, type FitIssue } from '../engine/chair-fit'
import { chairProfile, seatWidthScale } from '../engine/chair'
import { chair } from '../geometry/seats'
import { bowl } from '../geometry/bowl'
import { shade } from '../geometry/surface'

describe('chair fit', () => {
  it.each(seatStyles)('keeps the emitted %s vertices on their named Fine prisms', (style) => {
    const g = chair(style, 2),
      v = g.getAttribute('position'),
      solids = chairProfile(style).solids
    if (style === 'Terrace') {
      expect(solids).toHaveLength(0)
      g.dispose()
      return
    }
    const corners = new Set<string>()
    const key = (x: number, y: number, z: number) => [x, y, z].map((n) => Math.round(n * 1e6)).join(',')
    for (const { center, across, up, depth } of solids)
      for (const a of [-0.5, 0.5])
        for (const b of [-0.5, 0.5])
          for (const c of [-0.5, 0.5]) {
            const t = new Vector3()
              .copy(center)
              .addScaledVector(across, a)
              .addScaledVector(up, b)
              .addScaledVector(depth, c)
            corners.add(key(t.x, t.y, t.z))
          }
    const mesh = new Set(Array.from({ length: v.count }, (_, i) => key(v.getX(i), v.getY(i), v.getZ(i))))
    expect(mesh).toEqual(corners)
    g.dispose()
  })
  it.each([
    [19, 388, 'ne:0:0:0:12', 'ne:0:0:0:13'],
    [20, 1910, 'sw:0:1:0:28', 'sw:0:1:0:29'],
  ] as const)('reproduces the A05 same-span pan count and witness on preset %i', (i, n, id, other) => {
    const p = readProject(JSON.parse(JSON.stringify(makePreset(i)))),
      l = solve(p),
      input = { ...l, seating: p.seating }
    const before = JSON.stringify(p),
      pose = getSeat(p, l, { part: 'north', level: 0, row: 0, index: 0 })
    let found = false
    const c = checkChairs(input, (a) => {
      if (a.id === id && a.other === other && a.part === 'pan' && a.otherPart === 'pan') found = true
    })
    expect(found).toBe(true)
    expect(c.adjacentPans).toBe(n)
    expect(c.pairs).toBeGreaterThan(n)
    expect(c.chairs).toBe(l.total)
    expect(getSeat(p, l, { part: 'north', level: 0, row: 0, index: 0 })).toEqual(pose)
    expect(JSON.stringify(p)).toBe(before)
  })
  it.each([
    ['Normal', 1153],
    ['Center', 7550],
  ] as const)('respects explicit %s direction', (direction, n) => {
    const p = makePreset(20)
    p.seating.direction = direction
    const l = solve(p),
      d = l.decks[0],
      before = seatTable(p, l, d)
    expect(checkChairs({ ...l, seating: p.seating }).adjacentPans).toBe(n)
    expect(seatTable(p, l, d).matrices).toEqual(before.matrices)
    expect(p.seating.direction).toBe(direction)
  })
  it('checks actual base corners against the emitted tread triangles, including a sloped corner', () => {
    const p = makePreset(20),
      l = solve(p),
      flags: FitIssue[] = []
    const c = checkChairs({ ...l, seating: p.seating }, (a) => {
      if (a.kind === 'support') flags.push(a)
    })
    expect(c.support).toBe(407)
    expect(c.acrossRows).toBe(432)
    let verified = 0
    for (const d of l.decks) {
      const flagged = flags.filter((f) => f.id.startsWith(d.key + ':'))
      if (!flagged.length) continue
      const parts = bowl({ p, l, q: 2, image: () => undefined }, d)
      const g = parts.find((o) => o.name === 'Stepped deck')!.geometry,
        m = seatTable(p, l, d).matrices
      const idx = g.index!.array,
        col = g.getAttribute('color'),
        pos = g.getAttribute('position')
      const point = (k: number) => new Vector3(pos.getX(k), 0, pos.getZ(k))
      const top = shade(p.structure.concrete, 0.31)
      for (const { id, part } of flagged) {
        const [, , , r, s] = id.split(':'),
          row = d.rows[+r],
          matrix = new Matrix4().fromArray(m, 16 * (row.first + +s))
        // Isolate this row by its existing shading in the generated concrete mesh.
        const rgb = shade(top, 1 - 0.56 * Math.pow(row.index / d.config.rows, 3)),
          triangles: Triangle[] = []
        for (let i = 0; i < idx.length; i += 3) {
          const j = idx[i]
          if (
            col.getX(j) === Math.fround(rgb.r) &&
            col.getY(j) === Math.fround(rgb.g) &&
            col.getZ(j) === Math.fround(rgb.b)
          )
            triangles.push(new Triangle(point(j), point(idx[i + 1]), point(idx[i + 2])))
        }
        expect(triangles.length).toBeGreaterThan(0)
        const miss = (x: number, z: number) => {
          const v = new Vector3(x, 0, z).applyMatrix4(matrix)
          v.y = 0
          return !triangles.some((t) => t.containsPoint(v))
        }
        if (part === 'pivot') expect(miss(0, 0)).toBe(true)
        if ([-0.08, 0.08].some((x) => [-0.21, -0.01].some((z) => miss(x, z)))) verified++
      }
      for (const part of parts) part.geometry.dispose()
    }
    expect(verified).toBe(flags.length)
  })
  it('rejects a notch through the footprint even when every corner is on concrete', () => {
    const outline = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [0.4, 1],
      [0.3, 0.1],
      [0.2, 1],
      [-1, 1],
    ].map(([x, z]) => ({ x, z }))
    expect(containsFootprint(outline, { x: 0, z: 0, hx: 0.5, hz: 0.5 })).toBe(false)
    expect(containsFootprint(outline, { x: 0, z: 0, hx: 0.5, hz: 0.1005 })).toBe(true)
  })
  it('distinguishes a reserved strip from a void through the deck', () => {
    const p = makePreset(0),
      l = solve(p),
      d = structuredClone(l.decks[0]),
      r = d.rows[0]
    d.rows = [r]
    d.count = r.count = 1
    r.spans = [{ start: 3, end: 4, section: 0, first: 0, seatOffset: 3.04, count: 1 }]
    const input = { plan: l.plan, decks: [d], seating: { direction: 'Normal', style: 'Bucket' } as const }
    r.holes = [{ kind: 'accessible', start: 2, end: 3, section: 0 }]
    expect(checkChairs(input)).toMatchObject({ support: 0, boundary: 1 })
    for (const kind of ['cut', 'players', 'portal'] as const) {
      r.holes[0].kind = kind
      expect(checkChairs(input)).toMatchObject({ support: 1, boundary: 1 })
    }
  })
  it('keeps the 1 mm overlap threshold independent of row pitch', () => {
    const p = makePreset(0),
      l = solve(p),
      d = structuredClone(l.decks[0]),
      r = d.rows[0]
    d.rows = [r]
    d.count = r.count = 2
    d.config.spacing = 0.5
    r.spans = [
      { start: 0, end: 1, section: 0, first: 0, seatOffset: 0.5, count: 1 },
      { start: 1, end: 2, section: 1, first: 1, seatOffset: 0.9355, count: 1 },
    ]
    const input = { plan: l.plan, decks: [d], seating: { direction: 'Normal', style: 'Bucket' } as const }
    expect(checkChairs(input).pairs).toBe(0)
    r.spans[1].seatOffset = 0.934
    expect(checkChairs(input).pairs).toBe(1)
  })
  it('finds contacts across spans and tiers, separates heights and honours tier overrides', () => {
    const p = makePreset(0),
      l = solve(p),
      d = structuredClone(l.decks[0]),
      r = d.rows[0]
    d.rows = [r]
    r.holes = []
    d.count = r.count = 2
    d.config.spacing = 0.5
    const a = { start: 0, end: 1, section: 0, first: 0, seatOffset: 0.5, count: 1 }
    r.spans = [a, { ...a, start: 1, end: 2, first: 1, section: 1, seatOffset: 0.9 }]
    const fit = (decks: Deck[]) =>
      checkChairs({ plan: l.plan, decks, seating: { direction: 'Normal', style: 'Padded' } })
    expect(fit([d]).acrossSpans).toBe(1)
    r.spans[1].seatOffset = 1
    expect(fit([d]).pairs).toBe(0)
    const second = structuredClone(d)
    second.key = 'north:1'
    second.level = 1
    expect(fit([d, second]).acrossDecks).toBe(2)
    second.rows[0].mid.y0 += 2
    second.rows[0].mid.y1 += 2
    expect(fit([d, second]).acrossDecks).toBe(0)
    d.config.seatStyle = 'Bench'
    second.config.seatStyle = 'Terrace'
    expect(fit([d, second])).toMatchObject({ chairs: 0, excluded: 4, pairs: 0 })
    expect(seatWidthScale(0.8)).toBe(1.4)
  })
})
