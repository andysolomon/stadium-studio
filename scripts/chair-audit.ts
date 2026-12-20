// bun scripts/chair-audit.ts > .source/chairs.json
import { checkChairs } from '../src/engine/chair-fit'
import { solve } from '../src/engine/layout'
import { makePreset, templates } from '../src/model/presets'
import type { Project } from '../src/model/project'

function audit(i: number, direction?: Project['seating']['direction']) {
  const p = makePreset(i)
  if (direction) p.seating.direction = direction
  const { plan, decks, total } = solve(p)
  const firstContacts: Record<string, number> = {}
  const counts = checkChairs({ plan, decks, seating: p.seating }, ({ kind, part, otherPart }) => {
    const key = [kind, part, otherPart].filter(Boolean).join('/')
    firstContacts[key] = (firstContacts[key] ?? 0) + 1
  })
  if (counts.chairs + counts.excluded !== total) throw new Error(p.name)
  return { i, name: p.name, direction: p.seating.direction, total, ...counts, firstContacts }
}
console.log(
  JSON.stringify(
    {
      presets: templates.map((_, i) => audit(i)),
      directions: [0, 19, 20].flatMap((i) => [audit(i, 'Normal'), audit(i, 'Center')]),
    },
    null,
    2,
  ),
)
