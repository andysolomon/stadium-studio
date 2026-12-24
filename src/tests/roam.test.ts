import {describe,expect,it} from 'vitest'
import {roam} from '../../scripts/roam-audit'

// One venue for each thing that once stood in a visitor's way: floodlight masts in the stairs and escalators (Westbridge), ceiling
// posts at the foot of the corner stairs (The Lantern), a scoreboard's legs in an entrance (Courtside), a press tower and a low roof
// across the top concourse (Arrowhead), and stairs and lifts that came down to a street with no floor (Mercedes-Benz).
describe('a visitor walking a whole venue',()=>{
 it.each([[3,'Westbridge'],[9,'The Lantern'],[13,'Courtside'],[18,'Arrowhead Stadium'],[23,'Mercedes-Benz Stadium']] as const)('%i %s: gets along every concourse, stair, ramp, escalator and entrance, and to every lift door',(id,name)=>{
  const r=roam(id)
  expect(r.name).toBe(name)
  expect(r.trips).toBeGreaterThan(20)
  expect(r.failed).toEqual([])
  // Nothing was left between the knee and the eye of someone who had just been let through.
  expect(r.pokes).toBe(0)
 },120000)
})
