import type { Project } from '../model/project'

export type SeatStyle = Project['seating']['style']
export const seatWidthScale = (spacing: number) => Math.min(1.4, spacing / 0.5)
export type ChairPart = 'pan' | 'stem' | 'foot' | 'back' | 'cap' | 'post' | 'arm'
type Axis = { x: number; y: number; z: number }
export type ChairSolid = { part: ChairPart; center: Axis; across: Axis; up: Axis; depth: Axis }

/** Full prism vectors in the chair's own frame. The tread pivot is at zero and +Z faces the field. */
export function chairProfile(style: SeatStyle) {
  const club = style === 'Club',
    premium = club || style === 'Padded',
    fold = style === 'Folding',
    bench = style === 'Bench'
  const w = bench ? 0.249 : premium ? 0.224 : 0.218,
    h = club ? 1.04 : premium ? 0.96 : fold ? 0.87 : 0.84,
    pan = 0.445,
    front = bench ? 0.13 : fold ? 0.157 : 0.208
  const solids: ChairSolid[] = []
  function box(part: ChairPart, x: number, y: number, z: number, width: number, height: number, length: number) {
    solids.push({
      part,
      center: { x, y, z },
      across: { x: width, y: 0, z: 0 },
      up: { x: 0, y: height, z: 0 },
      depth: { x: 0, y: 0, z: length },
    })
  }
  // Match the winding of Surface.beam for the inclined back and the upright arm posts.
  function beam(
    part: ChairPart,
    x: number,
    y: number,
    z: number,
    endY: number,
    endZ: number,
    width: number,
    thickness: number,
  ) {
    const dy = endY - y,
      dz = endZ - z,
      sign = dz > 0 ? 1 : -1,
      k = (sign * thickness) / Math.hypot(dy, dz)
    solids.push({
      part,
      center: { x, y: (y + endY) / 2, z: (z + endZ) / 2 },
      across: { x: sign * width, y: 0, z: 0 },
      up: { x: 0, y: dz * k, z: -dy * k },
      depth: { x: 0, y: dy, z: dz },
    })
  }
  if (style !== 'Terrace') {
    box('pan', 0, pan - 0.045, (front - 0.17) / 2, w * 2, 0.09, front + 0.17)
    box('stem', 0, 0.2, -0.11, 0.07, 0.4, 0.08)
    box('foot', 0, 0.03, -0.11, 0.16, 0.06, 0.2)
    if (!bench) {
      beam('back', 0, pan, -0.15, h - 0.055, -0.235, w * 2, premium ? 0.11 : 0.06)
      beam('cap', 0, h - 0.05, -0.235, h, -0.23, w * 1.78, 0.07)
      if (premium || fold)
        for (const x of [-w, w]) {
          beam('post', x, 0.42, -0.12, 0.65, -0.12, 0.022, 0.048)
          box('arm', x, 0.65, 0.015, 0.036, 0.045, 0.32)
        }
    }
  }
  return { w, h, pan, front, bench, solids }
}
