# IA-08 · Balcony seating and furniture contact

17 December 2026 · The comparison starts with the completed IA-07 geometry in this checkout. The [measurements](fitout-results.json) cover 25 presets at Standard and Fine, four saved balcony edits at both qualities, and three browser runs per version.

**All 3,354 illustrated balcony seats now meet the slab.** All 2,157 sampled guard joints meet the cap. The original 432 fitted suites still request 3,456 seats. The Hospitality panel shows the shortfall and the effect of switching off furnishings. The brief, bowl seat IDs and saved settings retain their existing meanings.

## Geometry and evidence

[Audit A07](01-current-state-audit.md#a07--p1p2--secondary-details-and-rendering) measured a 30 mm opening between the panel and cap and a 10 mm lift below the seat. The [component measurements](research-components.md#balcony-and-furniture-contact) also found unsupported lounge seats and three different measures of suite capacity. [A04](01-current-state-audit.md#a04--p1--unequal-frontages--confirmed) explains why a nominal room width alone is insufficient on a curved stand.

* **Guard and slab.** [C2](research-components.md#c2--balcony-edges-glazing-and-room-boundaries) distinguishes the glazing, supports and trim in the Easy Glass assembly. Both the panel and cap follow the existing slab nose. The panel reaches the underside of the 80 mm cap at 920 mm. The top remains at 1 m. Each 490 × 400 × 500 mm chair base starts on the slab. The existing back connects to the base. The guard remains a schematic assembly with no engineered fixing detail.
* **Rows and capacity.** [C1](research-components.md#c1--seating-benches-and-terrace-construction) distinguishes the chair envelope from row pitch and support. Use the project's [suite allowances](../../src/interiors/standards.ts) of 22 inches per place and 42 inches per tread. Clip the slab facets to the glazed room stations, project the two edges into the bay frame and fit the pan and back between both end cuts. Preserve the single-row rule above 890 mm where the first centre at 640 mm leaves at least 50 mm to the nose. Only overflow can use a second row, and only with 2.1336 m of usable depth. The two rows share the slab elevation. The existing programme assumes 12 fixed seats and four stools per suite. It remains an estimate of guests. The readout counts fixed seats across fitted suites and shows zero illustrated when furnishing is disabled.
* **Floor and supports.** [C3](research-components.md#c3--ceiling-fixtures-finishes-and-shelving-edges) describes a floor finish bearing on a substrate. The bare top is 10 mm above the room datum and the finished top is 14 mm. Rugs and team runners add 12 mm. Dining chairs, press seats, sofas, tables, the treatment couch and tactics board bear on the appropriate surface. Standard uses simple inset bases. Fine retains its extra supports.
* **Placement.** [C4](research-components.md#c4--hospitality-and-wayfinding) uses Pedrali's dimensioned furniture and Populous's hospitality layouts to distinguish a furniture group from an occupancy estimate. A table and its feet now share one rigid tangent on a curved floor. Club and dining groups test oriented footprints against the faceted boundary, reserved counters, approach and other groups. Shallow rooms can retain two side chairs when end chairs would cross the counter. Press seats avoid the stage, entry and camera strip. The carvery counter, trays and their supports move together.

## Matched views

Before is on the left in every pair. Both versions use the same world positions, targets, fields of view, seeds, lighting, layer selections and image dimensions. The [camera inputs](fitout-views) cover 102 original views, four supplemental press views and 16 edited views per quality, or **244 pairs**. The difference at a guard is small. The mesh measurement resolves the gap more reliably than the distant image.

![Harbor Park guard and seat underside, then Alton Field press chairs at Standard](ia-08.jpg)

The first two rows show Harbor Park's guard and base. The bottom row shows the new press chair support in Alton Field. These are Standard views.

![Fine views of the Monument Field lounge, Courtside buffet and Harbor Park dressing room](ia-08-rooms.jpg)

The Fine views show a curved lounge, a carvery and a dressing room. The original Hard Rock press cameras see service fittings in both versions. Bun located the press room on the east side while Chromium solved it on the west. The original pairs are retained for diagnosis. Four supplemental west-side cameras per quality show the press seating in Chromium. A structural column remains near the press stage in both versions. The footprint checks cover room furnishings and reserved areas, with no relocation of independent structural columns. Cross-runtime room selection was [fixed in IA-15](24-engines.md). The press room is now on the east stand in every engine.

![Two rows on edited Harbor Park, Arrowhead and SoFi balconies](ia-08-rows.jpg)

With 20 fixed seats requested per suite and 2.6 m depth, Harbor Park and Summit Park each fit 13 plus seven per suite. The two surveyed examples retain shortfalls. Neither preset defaults nor the saved project schema changed.

| Edited balcony | Requested | Before | After | Bays using both rows |
|---|---:|---:|---:|---:|
| Harbor Park | 560 | 364 | 560 | 28 |
| Summit Park | 560 | 364 | 560 | 28 |
| Arrowhead | 720 | 252 | 484 | 36 |
| SoFi | 680 | 238 | 476 | 34 |

All four corners of every emitted chair base passed the slab test at both qualities on the edited models. For the unedited presets the three shortfalls remain Arrowhead 252 of 288, SoFi 238 of 272 and Mercedes-Benz 224 of 256.

## Verification

The audit reads generated guard and chair vertices within 0.1 mm tolerance and casts vertical rays through the base corners, excluding the chair bottom faces. The room diagnostic records oriented boxes during isolated bay generation. It matches support tops to selected seat bodies and tests corners of feet at the finish elevation against actual floor triangles. The dressing check samples the centres of the table and equipment supports against the runner. These are contact tests. They do not validate loads, sightlines, egress or accessibility.

| Check per quality | Before | After |
|---|---:|---:|
| Open guard samples | 2,157 / 2,157 | 0 / 2,157 |
| Raised fixed balcony bases | 3,354 / 3,354 | 0 / 3,354 |
| Balcony bases beyond slab | 0 | 0 |
| Standard loose seat bodies without support | 2,848 / 2,848 | 0 / 2,801 |
| Fine loose seat bodies without support | 498 / 4,288 | 0 / 4,205 |
| Rugs above finish | 166 / 166 | 0 / 165 |
| Dressing supports missing runner datum | 110 / 110 | 0 / 110 |

No checked floor foot extended beyond the finish in 2,306 Standard and 6,548 Fine samples. The audit counts selected chair and sofa bodies once each. The tighter layout draws 47 fewer such bodies at Standard and 83 fewer at Fine, and one fewer rug per quality. The nearby placement search is bounded. It cannot prove optimal packing or rule out every collision in a custom room. A steeply varying or degenerate slab can return zero places.

The terrace and suite audit files matched IA-07 byte for byte, including all 25 exterior geometry hashes, seat IDs, plan positions, suite widths and frame and counter controls. The 22 aerial pairs include the visible interiors. The largest mean absolute image difference was 0.017 on a 0–255 scale. Both [tour sweeps](16-tour-results.md) matched IA-07 exactly. Each sampled 316,001 poses across 938 paths with no clearance, obstruction or missing floor flags. Existing public tour omissions remain in force.

## Performance

The build comparison alternated old and new generators in Bun for five warmups and 15 measured rounds. Each sample builds the first fitted suite side where available and separately the south ground concourses of presets 0, 6, 13, 18, 19, 21 and 23. It includes geometry disposal. Times are medians in milliseconds.

| Assembly | Before | After | Change | Triangles before → after | Batches |
|---|---:|---:|---:|---:|---:|
| Standard suites | 10.264 | 11.850 | +15.5% | 28,186 → 28,186 | 21 |
| Fine suites | 9.445 | 10.373 | +9.8% | 33,290 → 33,290 | 22 |
| Standard concourses | 127.524 | 124.686 | −2.2% | 201,900 → 203,572 | 81 |
| Fine concourses | 119.977 | 112.671 | −6.1% | 239,592 → 239,574 | 81 |

The suite calculation costs up to 1.59 ms more across the sampled sides. Standard adds supports to existing batches. The concourse times include changes in furniture counts and ordinary run variation.

In three separate Chromium runs per version at DPR 1, median work surface performance stayed at 60 FPS with a 16.7 ms p95. The other four ordinary scenes reached 60 FPS with a 16.8 ms p95 after the change. Median draw counts were unchanged. Initial generation rose from 763.0 to 807.6 ms and row edit paint from 474.6 to 500.1 ms. All runs had zero idle renders and returned to 478 geometries, 23 textures and 22 programs.

**Two review flags remain.** Standard suite generation rose 15.5%. Full attendance fell from 34.29 to 33.33 FPS and its median p95 rose from 150 to 166.6 ms (+11.1%). Full-crowd intervals ranged from 150 to 166.7 ms across the runs. The median crosses the [review threshold](09-performance-budgets.md) even though draw counts matched and the visible triangle count fell by eight. These samples cannot establish the cause. Profile the long frames before adding detail.

## Reproduction

Start Vite on 127.0.0.1 port 5189. From a second shell run the following commands. Keep a separate output root for each revision and use the same diagnostics and input files on both.

```sh
out=.source/fitout
mkdir -p "$out"
bun scripts/fitout-audit.ts > "$out/fitout.json"
bun scripts/terrace-audit.ts > "$out/terraces.json"
bun scripts/suite-audit.ts > "$out/suites.json"
node scripts/tour-audit.mjs > "$out/tour-fine.json"
STANDARD=1 node scripts/tour-audit.mjs > "$out/tour-standard.json"
for view in standard fine deep-standard deep-fine press1 press2; do
  folder=docs/interior-architecture/fitout-views/$view
  ids=$(for path in "$folder"/*.json; do basename "$path" .json; done)
  REPLAY=$folder OUT=$out/$view node scripts/interior-baseline.mjs $ids
done
bun run check
bun run build
bun run test --maxWorkers=1
for i in 1 2 3; do node scripts/benchmark.mjs 1 > "$out/browser$i.json"; done
```

Type checking, the production build and 911 tests in 20 files passed. The 22 new cases cover actual mesh contacts at both qualities, the threshold between one and two rows, shortfalls, disabled furnishings, zero depth, zero demand, saved project round trips, curved floors, shallow dining and supported team and press furniture. All 11 targeted Chromium cases passed across chair reports, editor controls, tours, local save and reload, project import, drawings, camera image, CSV, GLB validation and OBJ reload. The existing Vite chunk-size warning remains. WebKit was outside this run.

## Files and next step

* Geometry and fit in [balcony](../../src/engine/balcony.ts), [suite structure](../../src/geometry/structure.ts), [frames](../../src/geometry/interiors.ts), [furniture](../../src/geometry/furniture.ts), [food and lounges](../../src/geometry/food.ts) and [team and press](../../src/geometry/players.ts).
* Capacity and readout in [modules](../../src/interiors/modules.ts) and [Hospitality](../../src/ui/Systems.tsx).
* Verification in [audit](../../scripts/fitout-audit.ts), [replay](../../scripts/interior-baseline.mjs) and [tests](../../src/tests/fitout-contact.test.ts).
* Updated the [project README](../../README.md), [index](README.md), [geometry](04-geometry-specification.md), [interior rules](05-interior-specification.md), [roadmap](07-implementation-roadmap.md), [validation](08-validation-and-testing.md), [performance budgets](09-performance-budgets.md) and [progress](10-progress.md). This chapter includes the three boards, measurements and 32 replay manifests.

IA-09 should start with an isolated light on one side of an opaque wall and a control on the other. Measure spill and material separation before considering any rendering pipeline changes.
