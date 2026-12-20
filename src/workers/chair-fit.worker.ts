import type { Project } from '../model/project'
import { solve } from '../engine/layout'
import { checkChairs, type FitCounts } from '../engine/chair-fit'

export type ChairReport = { counts: FitCounts; file: Blob; example?: string }
self.onmessage = ({ data }: { data: Project }) => {
  // Surveyed and drawn plans have functions. Recreate the geometry from cloneable project data.
  const { plan, decks } = solve(data, false)
  // Keep detailed witnesses off the UI thread. IDs match the seat schedule.
  const rows = ['issue,seat_id,part,other_seat_id,other_part\r\n']
  let example: string | undefined
  const counts = checkChairs({ plan, decks, seating: data.seating }, ({ kind, id, part, other, otherPart }) => {
    if (!example && kind === 'overlap') example = id + ' and ' + other + ' (' + part + ' / ' + otherPart + ')'
    rows.push([kind, id, part, other, otherPart].join(',') + '\r\n')
  })
  const file = new Blob([rows.join('')], { type: 'text/csv;charset=utf-8' })
  self.postMessage({ counts, file, example } satisfies ChairReport)
}
