# IA-07 · Interior tour clearance

17 December 2026 · Compared with the [IA-06 working tree](15-walk-results.md). [Measurements](tour-results.json) · [Saved camera manifests](tour-views) · [Progress](10-progress.md).

The upper tunnel in the Arrowhead model ran through an opaque press tower wall. At 21% of the specialist move, that wall filled the image. The corrected wall has a passage opening at the original camera position. In the Courtside and Hard Rock models, glazing that extended across the door now ends at the jamb.

![Original cameras, before on the left and after on the right. Arrowhead upper tunnel, Courtside club and Hard Rock club.](ia-07.jpg)

## Findings and construction

* [A06](01-current-state-audit.md#a06--p1--tour-gate-is-categorical--confirmed-behaviour-cause-of-historical-omission-unresolved) identified a categorical gate. The [Rose Bowl record, Lausanne sections and Beijing study](02-architectural-research.md#most-useful-comparisons) support checking several sections and proving a floor exists along each path. The public visit still omits the approach and tunnel on survey-fit plans with no roof. The audit evaluates the actual withheld candidates without altering roof settings. No conclusion about the cause of the historical omission follows from today's model.
* **Door, mouth and aisle.** The former cameras reused a single fraction on different edges. Both tours now use the line between the midpoints of the fitted jambs, lifted 1.66 m above the opening floor. Extend it back into the aisle and share the last approach shot with the first tunnel shot. Only an axis accepted by the passage builder is eligible. Precast lintels recess into the lining where their 130 mm depth would consume the existing 1.9 m opening height. Jamb bearings remain fixed.
* **Opaque hosts.** Following the [IFC boundary and interference distinction](02-architectural-research.md#most-useful-comparisons), the cut belongs to the actual intersected panel. Intersect consecutive splayed passage strips in plan, then remove only the interval between the local floor and head at each crossing. The 40 mm overlap seats the opening inside the lining. The top slab and other walls remain. Rebuild affected landmark batches when their passage inputs change. The tower stays present in views and exports.
* **Room fronts.** [A04](01-current-state-audit.md#a04--p1--unequal-frontages--confirmed) and [C2](research-components.md#c2--balcony-edges-glazing-and-room-boundaries) distinguish the setting-out arc from the actual frontage. A centred box of nominal width crossed the opening on compressed fronts. Join the endpoints of each pane and sill at their physical depth, with intermediate chords on curves. Keep the glass, frame and existing doorway stations.
* **Occupied space.** [A07](01-current-state-audit.md#a07--p1p2--secondary-details-and-rendering) and [C2–C4](research-components.md#c2--balcony-edges-glazing-and-room-boundaries) call for testing fitted objects at their actual elevations. The carvery approach ends at least 400 mm short of the island top in the local frame. Narrow approaches respect the available station before a stand joint. The suite view uses the nearest suite bay where available, inside the guard and away from the broadcast platform. Without a balcony it stands 620 mm inside the glazing. The players’ descent uses the same flights and landings as the treads, interpolating height through tread centres. These distances are camera allowances in the generator.

![At the same tour times, before on the left and replanned on the right. Alton Field buffet, Arrowhead descent and Tottenham hospitality.](ia-07-paths.jpg)

The first comparison holds the cameras fixed. The second changes the path at the same stop and time. The counter, stairs and broadcast facilities remain in the model. The corrected hospitality view includes the seats below the rail. The upper tunnel and shopfront repairs are visible even with the original cameras.

## Measurement and acceptance

All 25 presets retain the same 613 offered stop IDs in the same order within each tour. Ridge High and Willow Track have no eligible interior stop. The sweep covers 465 offered interior stop occurrences and four withheld candidates. Two aspect ratios, 0.46 and 1.6, produce 938 paths at each detail level. A suite visited by two tours counts twice. The following counts are **paths with at least one flag**. Categories overlap.

| Check | Standard before | Standard after | Fine before | Fine after |
|---|---:|---:|---:|---:|
| Conservative eye and near-plane envelope | 14 | 0 | 14 | 0 |
| Measured near-plane contact | 7 | 0 | 7 | 0 |
| Forward ray blocked within 0.5 m | 10 | 0 | 10 | 0 |
| Missing support at expected eye height | 60 | 0 | 60 | 0 |
| Discontinuous joins out of 40 | 0 | 0 | 0 | 0 |
| Poses evaluated | 309,607 | 316,001 | 309,607 | 316,001 |

The original contacts comprised two Alton Field buffet paths, four Courtside club and shop paths, and the wide Hard Rock club path. Arrowhead's upper wall blocked the sampled forward ray on both screens. A fast crossing can fall between sampled near rectangles. The lower precast passages triggered only the conservative test. The original support flags comprised 38 team walkouts, 20 suite paths across two tours and two narrow stand approaches.

The audit uses the production easing, pose selection, field of view and 48 mm near distance. It includes every shot boundary, hold and endpoint. Within each cubic span the two trisection positions recover the Bézier control hull. Subdivide until the eye can move at most 50 mm from the start, with a maximum eased interval of 0.04. For stepped descents use the horizontal hull and maximum flight slope. A sphere with radius equal to the eye-to-corner distance plus the displacement bound encloses the near rectangle through any turn. A positive result warrants inspection. The separate rectangle test transforms triangles into camera coordinates at sampled times. At joins, eye and target must agree within one micrometre and field of view must match.

The mesh check includes world and instance transforms, glass, fixtures and neighbouring assemblies. At each sample a downward ray checks for a nearly horizontal surface 1.66 ± 0.10 m below the eye. A 0.1 mm horizontal tolerance at shared triangle edges handles round-off. This check accepts a surface regardless of its structural role. The forward and support checks are sampled. They do not guarantee continuous physical pedestrian clearance, code compliance, sightlines beyond half a metre, crowd clearance, other screen ratios or arbitrary edited and drawn forms. No run-time collision system was added.

## Images and exterior

Inspected 266 fixed-camera pairs and 266 newly planned views in Fine daylight across 12 presets. The manifests contain 132 wide frames including eight aerials, 62 portrait frames, 36 room and upper tunnel frames and 36 suite and walkout frames. Seed, quality, light, dimensions, camera, seat count, seat direction and stop lists matched for every fixed pair. Six aerial pairs were pixel-identical. The mean absolute RGB channel difference on a 0–255 scale was 0.022 at Arrowhead and 0.006 at the Rose Bowl. The small patches fall within the stadium silhouettes. Roof and façade geometry hashes, seat IDs, counts, plan positions, corner rows and suite audit outputs matched IA-06 across all 25 presets.

![Arrowhead and the Rose Bowl. Left to right, before, after and absolute RGB difference amplified twenty times.](ia-07-exterior.png)

## Performance

The offline sweep adds no per-frame mesh queries. Alternating before and after on the same solved layouts gave the following medians over 15 measured passes, with seven warm-ups for cameras and five for geometry.

| Work per pass | Before | After |
|---|---:|---:|
| Plan 613 stops across 25 presets | 60.702 ms | 60.868 ms |
| Evaluate 21 times at two aspects for each stop, 25,746 poses | 10.623 ms | 11.187 ms |
| Build five Fine assembly selections | 196.173 ms | 186.457 ms |
| Assembly triangles | 447,028 | 447,142 |
| Assembly batches | 121 | 121 |

The assembly sample builds each landmark plus one lower concourse and its tunnels in 13, 18, 19, 20 and 22. It uses the south-east corner of Courtside and the east side in the surveyed models. This is a CPU sample without rendering. All 40 surveyed landmark batch bounds matched. Only the Arrowhead structure changed vertex positions, gaining 30 triangles at the tower openings. The other 84 additional triangles in the sample come from the ends and undersides of the fitted panels.

Three Chromium pairs on the same Intel Iris Xe, with a 1500 × 940 viewport and initial 932 × 848 buffer, give these medians. Pairs ran in alternating order. The [raw measurements](tour-results.json) include individual readings and edit timings.

| Orbit | FPS before | FPS after | p95 ms before | p95 ms after | DPR before | DPR after |
|---|---:|---:|---:|---:|---:|---:|
| Work surface | 60 | 60 | 16.8 | 16.8 | 1 | 1 |
| Model table | 60 | 60 | 16.7 | 16.7 | 1 | 1 |
| Seattle | 59.58 | 59.16 | 16.8 | 16.8 | 1 | 1 |
| Monument Field | 60 | 59.16 | 16.7 | 16.8 | 1 | 1 |
| Capital Ground | 57.93 | 60 | 16.8 | 16.8 | 1 | 1 |
| Full attendance | 33.47 | 33.74 | 150 | 150 | 0.75 | 0.75 |

Median draws and triangle counts matched in all six browser scenes. The row edit took 493.2 → 493.6 ms to paint, rebuilding 63 slots on both sides. Seat colour and exposure rebuilt none. Every run had zero idle renders and ended its warmed cycles at 478 geometries, 23 textures and 22 programs, with no growth. Full attendance still showed long frames and reduced resolution in two of three runs on each side. Median p95 stayed at 150 ms, with individual post-change values ranging from 133.4 to 166.7 ms. The small timing differences do not establish a sustained speed change.

## Reproduction

Use the existing Vite QA server on port 5189. Keep output outside the baseline manifests. The audit JSON records the tour, stop, aspect, sample count, first and last flagged time and hit assembly where available.

```sh
mkdir -p .source/tours
bun scripts/tour-views.ts
node scripts/tour-audit.mjs > .source/tours/fine.json
STANDARD=1 node scripts/tour-audit.mjs > .source/tours/standard.json
for view in wide narrow rooms levels
do
  folder=docs/interior-architecture/tour-views/$view
  ids=$(for path in "$folder"/*.json
        do
          basename "$path" .json
        done)
  REPLAY=$folder OUT=.source/tours/fixed/$view node scripts/interior-baseline.mjs $ids
  REPLAY=.source/tours/replanned/$view OUT=.source/tours/current/$view node scripts/interior-baseline.mjs $ids
done
bun scripts/terrace-audit.ts > .source/tours/terraces.json
bun scripts/suite-audit.ts > .source/tours/suites.json
bun run build
bun run test --maxWorkers=1
node scripts/benchmark.mjs 1 > .source/tours/browser.json
```

The production build and 889 serial unit tests passed. The 12 new tests include a near-plane corner missed by the centre ray, a between-frame risk, a sloped floor, two openings in an oblique crossing, joined poses, gate retention, actual tunnel, shop, club and buffet meshes, a balcony-free suite and the players’ descent. A separate run of 11 Chromium cases passed, covering tour and editor controls, saving and reopening, project import, drawings, camera image, seat schedule, GLB validation and OBJ reload. The existing Vite chunk-size warning remains. WebKit was outside this targeted rerun.

## Files and decision

* Geometry in [tunnels](../../src/geometry/tunnels.ts), [passage walls](../../src/geometry/passage-wall.ts), [landmarks](../../src/geometry/landmarks.ts), [surface](../../src/geometry/surface.ts), [interiors](../../src/geometry/interiors.ts), [food](../../src/geometry/food.ts) and [walkout](../../src/geometry/walkout.ts).
* Runtime in [cameras](../../src/render/cameras.ts), [visit](../../src/render/tour.ts), [specialist tours](../../src/render/tours.ts), [navigation](../../src/render/navigation.ts) and [model cache](../../src/render/model.ts).
* Verification in [walk harness](../../scripts/walk.html), [audit driver](../../scripts/tour-audit.mjs), [view replanner](../../scripts/tour-views.ts), [sweep](../../scripts/tour-sweep.ts), [geometry tests](../../src/tests/tour-clearance.test.ts) and [tour tests](../../src/tests/tour.test.ts).
* Documentation in the [project README](../../README.md), [index](README.md), [geometry](04-geometry-specification.md), [interiors](05-interior-specification.md), [roadmap](07-implementation-roadmap.md), [validation](08-validation-and-testing.md), [budgets](09-performance-budgets.md) and [tracker](10-progress.md), together with this chapter, its images, inputs and measurements.

Keep the public omissions pending an explicit decision. The next independent milestone is IA-08, starting with the balcony glass, rail and seat bearing contacts. This patch leaves project data, dependencies, export formats and rendering settings unchanged.
