# IA-06 · Concourse floors, wells and clearances

16 December 2026 · Compared with the [IA-05 working tree](14-chair-results.md). [Measurements by preset, fitted units and timing samples](walk-results.json).

The original concourse finish could follow a walkway several metres farther under the seats than the concrete below it. A shaft could remove part of the walking surface and leave concrete across the stair. Both errors occurred on measured outlines. The corrected slab carries the entire sampled aisle and each top landing while leaving each well open.

![Arrowhead east and Tottenham north floor triangles before and after](ia-06-plan.png)

These are orthographic projections of generated Standard **Public concourse** triangles lying within 0.5 mm of the floor datum. Light blue is concrete, dark blue is empty at this elevation, and orange traces the two room fronts. Read left to right at fixed scale and position. At Arrowhead east the old floor stops before reaching the route. At Tottenham north the old wells cross the aisle and a second strip leaves a slit. The new openings end at the outer room front. Thin lines within the blue are rasterised triangle edges. The wider strip towards the field at Tottenham follows the changed limiting section.

## Findings applied

* [A04](01-current-state-audit.md#a04--p1--unequal-frontages) identified bay widths reconstructed from a fraction of total length. The outer arc’s station in metres now locates the bay centre and ends, ceiling post and gate clearances, walls, stairs and top landing. Measure back from the end of each bay by the flight landing or half the spare width beside the escalator run. Cut only the bay’s depth. A shallow shaft leaves concrete behind it. The room and route frames use the same station with opposite depth directions. Frontage is measured on the setting-out arc. The inner and outer curves can have different lengths.
* [A06](01-current-state-audit.md#a06--p1--tour-gate-is-categorical--confirmed-behaviour-cause-of-historical-omission-unresolved) distinguished the omission of two visits from actual clearance. The [Beijing, Lausanne and Rose Bowl research](02-architectural-research.md#most-useful-comparisons) supports checking separate sections, distinguishing the raked structure from the ceiling and requiring physical floor support at grade. None of those sources supplies a dimension for these presets.
* The solver measures the minimum separation projected onto both edge normals across the segment, including survey interpolation breaks. Nominal offsets would compress in the space between the last row and the measured wall. Room depths and the aisle instead use physical offsets at a common elevation. For example, Arrowhead north’s limiting separation fell from 2.624 m to 1.262 m. Its 3 m route moved 1.363 m farther under the rake. Rose Bowl north now has a 3 m route where the former 1.896 m estimate relied on three samples.
* Check room reach against the underside between consecutive row backs with the existing thickness and allowance. Keep the outer shaft band aligned through narrow upper levels before fitting rooms. Limit beam drop at the lower end of each span and protect the overlook edge. Turn ground pavilion room fronts back to the rear landing edge. The Ridge High north raker can clear the floor without changing its bearings. Two other rear slabs are themselves too low.
* Support geometry, spectator and team door endpoints, room visits, camera elevation and the streaming proximity line use the solved route. Gate positions on the exterior, the field end of the players’ walkout and the existing public tour omissions stay fixed. The project format, seat distribution, exporter ownership, dependencies and rendering pipeline are unchanged.

## Mesh checks

The [audit](../../scripts/walk-audit.ts) checks the indexed triangles directly. Each of 370 hosting levels has 99 longitudinal stations and five transverse fractions from 5% to 95%. It ignores finish sheets and samples the floor datum. Low hits cover heights above 20 mm and below 2.3 m on the tested deck, frame and ceiling batches. Each well and its top landing receive nine samples apiece. Counts are sampled locations, not counts of separate defects.

| Check across 25 presets | IA-05 | IA-06 |
|---|---:|---:|
| Floor misses in 183,150 samples | 16,072 | 0 |
| Levels narrower than their reported aisle by over 1 mm | 115 | 0 |
| Concrete in 14,049 well samples | 335 | 0 |
| Unsupported points in 14,049 landing samples | 699 | 0 |
| Low ceiling hits | 460 | 0 |
| Low stepped-deck hits | 0 | 0 |
| Low frame hits on 367 public levels | 0 | 0 |
| Low frame hits on three ground pavilions | 1,005 | 990 |
| Room and circulation bays | 4,930 | 4,920 |

The additional 95,570 floor probes at section knots or straight midpoints found zero misses, including 95,555 public probes with no low deck, frame or ceiling hits. The distant model also passed all 183,150 floor and both sets of 14,049 opening and landing samples. Small faces can be omitted in the distant drawing. The floor top now survives that filter.

**Two unresolved ground pavilions.** Ridge High south has 1.460 m and Willow Track north has 1.795 m to the underside of the rear landing, before any projecting beam. Each accounts for 495 remaining frame hits. Both are outside the set of public routes. The solver records the low landing on the walkway and the audit reports it. Changing the tier, rear slab or site to create a full-height path needs its own decision. Neither preset gained a public route.

**Custom shape exception.** The Wedge starter omitted an east stair and lift in the previous generator. The limiting upper width is 3.19 m. Even the smaller 2.9 m shaft plus a 1.8 m aisle exceeds this. Each intended shaft centre has more local space, but a single continuous band must fit the whole stand. The model now warns about incomplete circulation. No shaft was removed from this starter. The [shape test](../../src/tests/shape.test.ts) checks both omissions, the narrow section and the precise warning.

All 1,154,515 seat addresses and plan positions, roof and facade buffer hashes and the suite audit matched. The 230 gates, 141 named place assignments, 1,356 stair bays, 40 ramp bays, 165 escalator bays and 363 lift bays were retained. Some anonymous rooms moved or changed size. Fitted programme units changed in presets 10 and 16–24. SoFi lounge provision, for example, fell from 19,078.40 to 17,859.37 units. See each preset’s `placedChanges` pairs in the measurements. The requested programme stays fixed.

## Fixed cameras

![Fine comparisons at identical poses, before on the left and after on the right](ia-06.jpg)

Inspected 96 matched pairs at Standard and Fine. Positions, targets, isolation, field of view, lighting, seed, detail and image sizes matched. Each Fine row above has the earlier view on the left. Arrowhead east still looks continuous because the finish had concealed the missing concrete. Tottenham’s stair and Rose Bowl’s east storefronts moved with their bays. SoFi retains the open overlook and existing columns. Willow Track shows the added floor in isolation and the beam still blocking the second view. The last row is Hard Rock’s aerial control. A camera aimed at a former bay may now face a different room. The checks retain the original pose.

## Performance

Three alternating pairs on the same Chromium benchmark at requested DPR 1. Values are medians. [Raw samples](walk-results.json) include each orbit’s draw counts, triangle counts and resolution.

| Measurement | Before | After |
|---|---:|---:|
| Initial generation (ms) | 714.1 | 753.0 |
| Row edit to paint (ms) | 490.1 | 531.2 |
| Work surface fps / p95 ms | 60 / 16.7 | 60 / 16.7 |
| Work surface draws / triangles | 490 / 657,894 | 490 / 658,890 |
| Full attendance fps / p95 ms | 34.15 / 150.0 | 34.29 / 166.6 |
| Full attendance DPR / draws | 0.75 / 524 | 0.75 / 524 |
| Eight layouts (ms) | 53.10 | 73.93 |
| Eight north concourses (ms) | 96.87 | 92.48 |
| Paired layout and mesh total (ms) | 151.88 | 164.81 |

**Review flag.** Full-crowd p95 rose 11.1%, above the [10% review threshold](09-performance-budgets.md#review-gates-for-future-changes). Each side had two 0.75 DPR runs and one at 1. The before intervals ranged from 150 to 183.3 ms. Three samples cannot isolate causation. All six runs had zero idle redraws and stable warmed geometry, texture and program counts. Ordinary orbit median p95 stayed at or below 16.8 ms.

The CPU check alternated old and new Bun implementations over the eight replay presets, discarded five warm-ups and computed medians over 15 measured iterations per side. It times solving each full project and generating its Standard north level 1, excluding disposal. The total rose 8.5%. Layout time alone rose 39.2%, about 2.6 ms per tested project. The new mesh set has 384,666 vertices in 93 batches versus 357,414 in 91. Profile repeated surveyed section evaluation and full-crowd stalls before adding detail. Medians of the two phases need not add to the median total.

## Automated verification

The production build and the independent audit type check passed. The serial unit suite passed 877 tests in 18 files, including 35 new section cases. All 11 selected Chromium workflows passed on the final build. These exercise chair reporting, editing, tours, saved project reload, reimport, Fine and instanced GLB validation, OBJ, drawings, images and seat schedules. The initial reload run overlapped a rebuild and recorded four font requests returning 404. All four fonts were present when the rebuild finished. The repeat used a fixed build. The existing Vite chunk warning and the [earlier mobile WebKit timeout](10-progress.md) remain open.

## Reproduction

Run the following from the project root. Use the [existing local capture harness](08-validation-and-testing.md#reproduce) on port 5189 for the last three commands. Keep browser timing separate from tests.

```sh
bun run test --maxWorkers=1 src/tests/walk-section.test.ts
bun scripts/walk-audit.ts > .source/walk.json
bun scripts/walk-audit.ts --knots > .source/walk-knots.json
bun scripts/walk-audit.ts --far > .source/walk-far.json
bun scripts/terrace-audit.ts > .source/walk-terraces.json
bun scripts/suite-audit.ts > .source/walk-suites.json
REPLAY=docs/interior-architecture/walk-views/standard OUT=.source/walk-standard node scripts/interior-baseline.mjs 0 17 18 19 20 21 22 24
REPLAY=docs/interior-architecture/walk-views OUT=.source/walk-fine node scripts/interior-baseline.mjs 0 17 18 19 20 21 22 24
node scripts/benchmark.mjs 1
```

## Files and limits

* Solver and placement use [walk-section](../../src/engine/walk-section.ts) and [circulation](../../src/engine/circulation.ts).
* Geometry uses [walk-floor](../../src/geometry/walk-floor.ts), [concourse](../../src/geometry/concourse.ts), [interiors](../../src/geometry/interiors.ts), [stairs](../../src/geometry/stairs.ts), [ceiling](../../src/geometry/ceiling.ts), [structure](../../src/geometry/structure.ts), [tunnels](../../src/geometry/tunnels.ts) and [walkout](../../src/geometry/walkout.ts).
* Camera and update consumers are [cameras](../../src/render/cameras.ts), [tours](../../src/render/tours.ts) and [model](../../src/render/model.ts). The tests cover [section and mesh regressions](../../src/tests/walk-section.test.ts), [gate positions](../../src/tests/character.test.ts) and [portal exclusions](../../src/tests/fitout.test.ts).

The checks sample finite sections of the preset geometry. They do not certify every custom shape, every wall solid, structural capacity, egress, furniture clearance, grade beneath all rooms or cross-segment transitions. The solver’s accessibility flag identifies the existing route class. It is not an accessibility certification. [IA-07](07-implementation-roadmap.md) should test the swept camera and near plane at transitions, holds and stops before changing tour policy.
