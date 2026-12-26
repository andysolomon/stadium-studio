// Run from the repository root with bun reports/stadium-visit/check.ts
// Compare one line from each fitted suite chair to the model origin.
// Isolate the opaque rail cap, leaving glazing, seats and people out of this test.
import {strict as assert} from 'node:assert'
import {DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three'
import {balconyGuard, balconyReport, balconyRows} from '../../src/engine/balcony'
import {solve} from '../../src/engine/layout'
import {shifted} from '../../src/engine/plan'
import {suiteSection} from '../../src/engine/suite-section'
import {suites} from '../../src/geometry/structure'
import {Sweep} from '../../src/geometry/surface'
import {makePreset, templates} from '../../src/model/presets'
import {planTours} from '../../src/render/tours'

const material = new MeshBasicMaterial({side:DoubleSide})
const ray = new Raycaster()
const eyes = [1.10, 1.15, 1.20, 1.25, 1.68]
const venues = templates.map((_,i) => {
  const p = makePreset(i), l = solve(p)
  const routes = planTours(p,l)
  const visit = routes[0].stops.map(s=>s.id)
  const {requested, illustrated} = balconyReport(p,l)
  const hits = eyes.map(()=>0)
  let chairs = 0
  for (const zone of l.zones) {
    const section = suiteSection(p,zone)
    if (!zone.suites || !section?.balcony || !p.suites.detail) continue
    // Same cross-section and faceted perimeter as the trim emitted by geometry/structure.ts.
    const {top, cap} = balconyGuard
    const nose = shifted(section.floor,-section.balcony)
    const edge = new Sweep(l.plan,zone.part)
    edge.trim(shifted(nose,0,top-cap/2),cap,cap,'#9ea2a0')
    const rail = new Mesh(edge.finish(),material)
    // The second test uses the actual opaque mesh, including partitions, furniture
    // and slab. Compare first contacts close to the chair in both visitor poses.
    const batches = suites({p,l,q:2,image:()=>undefined},zone)
    const opaque = batches.find(b=>b.name==='Hospitality suites')
    assert.ok(opaque,p.name)
    const suite = new Mesh(opaque.geometry,material)
    for (const room of l.interiors?.rooms[zone.part] ?? []) {
      if (room.kind !== 'suite') continue
      const rows = balconyRows(l.plan,zone.part,section.floor,room,section.balcony,p.suites.seats)
      for (const {x,y,z} of rows.flat()) {
        chairs++
        eyes.forEach((height,index) => {
          const eye = new Vector3(x,y+height,z)
          ray.set(eye,eye.clone().negate().normalize())
          ray.far = eye.length()
          const onCap = ray.intersectObject(rail,false)[0]
          if (onCap) hits[index]++
          if (height===1.15 || height===1.68) {
            ray.far = 3
            const actual = ray.intersectObject(suite,false)[0]
            const where = `${p.name} · ${zone.part} · chair ${chairs} at ${height} m`
            assert.equal(!!actual,!!onCap,where)
            if (actual) assert.ok(actual.point.distanceTo(onCap.point)<.0001,where)
          }
        })
      }
    }
    rail.geometry.dispose()
    batches.forEach(b=>b.geometry.dispose())
  }
  assert.equal(chairs,illustrated,p.name)
  return {venue:p.name,sport:p.sport.kind,bowl:l.total,routes:routes.length,visit,rooms:routes.some(t=>t.id==='rooms'),
    clubs:routes.some(t=>t.stops.some(s=>s.id.startsWith('club-'))),
    suites:l.suites,requested,chairs,hits}
})
material.dispose()
const sum = (value:(v:typeof venues[number])=>number) => venues.reduce((n,v)=>n+value(v),0)
const stops = [...new Set(venues.flatMap(v=>v.visit))]
const totals = {
  venues:venues.length,allFiveRoutes:venues.filter(v=>v.routes===5).length,
  stops:Object.fromEntries(stops.map(id=>[id,venues.filter(v=>v.visit.includes(id)).length])),
  rooms:venues.filter(v=>v.rooms).length,clubs:venues.filter(v=>v.clubs).length,
  suites:sum(v=>v.suites),requested:sum(v=>v.requested),chairs:sum(v=>v.chairs),
  hits:eyes.map((_,i)=>sum(v=>v.hits[i])),
}
console.log(JSON.stringify({eyeMetres:eyes,totals,venues},null,2))
