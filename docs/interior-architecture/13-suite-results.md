# IA-04 · Suite frontages, structure and guards

16 December 2026 · The comparison starts from [IA-03b and the GLB correction](12-corner-flights.md). All measurements describe the generator. This is a spatial coordination check, not structural design or a safety certification.

## What changed

**A03 · Columns crossing occupied space.** The [original audit](01-current-state-audit.md#a03--p0--occupied-suite-volume-and-rail-conflicts--confirmed) found a column across the view from Port Union’s first north suite. The stand builder had considered tunnels and some concourse rooms but extended a support straight from its raker to grade without consulting the intermediate hospitality floor.

The [Metropolitano sections](research-sections.md) show why the horizontal floors and raked profiles need distinct datums. [Munich’s corner transfers](03-reference-stadiums.md) provide a precedent for separating bearing and column positions. The generator now uses a shared local section for the glazed front, balcony, back wall, slab and ceiling. At each potentially obstructed frame it samples the actual front and rear, projects the square post footprint in the direction of the room depth and checks the remaining space.

A post that crosses the band now runs to a transfer below the slab, continues behind the back wall and returns above the ceiling to its original raker bearing. The two braces meet the remaining upper post. The lower endpoint, raker, tunnel station and exterior column line stay in place. A 100 mm stand-off behind the rear wall is a modelling allowance. Choosing the rear wall keeps the support out of both the furniture and the partition edges. No published beam sizes or load ratings are inferred.

**A03 · Rails inside counters.** The existing rear rail was 760 mm behind the glass while the counter occupied 715–1,285 mm. [Component study C2](research-components.md#c2--balcony-edges-glazing-and-room-boundaries) distinguishes a supported balcony edge from a glazed enclosure. Where the continuous wall or balcony covers the landing, that assembly owns the edge. The separate rear rail remains on exposed tiers and returns when the stand’s hospitality level is switched off. The front rail, balcony glazing, cap, portal guards and rim cuts retain their existing rules.

**A04 · Frontage and room cuts.** Capacity now uses the arc at the actual suite glass, with the existing one-metre allowance. Previously it used the outermost tier. The room planner converts metre distances to stations using that arc, including media rooms and the camera deck. The room drawing uses the same distance map for intermediate positions. Partitions reach the corresponding station on the rear wall. The suite camera and balcony tour share the glazing datum. The changes do not move saved cameras or alter the project schema. A custom proposal whose outer tier overestimated the available frontage can now report fewer fitted suites. The requested count and width remain stored.

## Matched views

![IA-03b at left, IA-04 at right. Port Union interior, Monument Field front, Tottenham counter, SoFi structural frame and Port Union aerial.](ia-04.jpg)

Read from the top with the earlier model on the left. Port Union’s view opens across the counter. Monument Field’s front shows the post clear of the glazed room. Tottenham shows where the rail had crossed the counter. The isolated SoFi frame shows the return above the room and the post behind it. The final pair checks the Port Union exterior.

Inspected **84 camera pairs** across Harbor Park, Port Union, Monument Field, Summit Park, Tottenham, SoFi and Crypto.com Arena. Each has six views at Standard and Fine detail. The manifests match on camera, clipping, projection, isolation, lighting, seed and quality. The roof and façade hashes matched across all 25 presets. Interiors can still change pixels visible through open roofs or glazing. No exterior regression was visible in the aerials.

## Geometric checks

| Witness | Before | After |
|---|---:|---:|
| Suites with original eye-height ray hits | 53 | 0 |
| Suites with frame triangles entering the central box | 132 | 0 |
| Nominal counter boxes intersected by rails | 432 | 0 |
| Largest absolute suite width error | 664.02 mm | Below 0.001 mm |
| Fitted suites, all presets | 432 | 432 |
| Seat addresses and plan positions, all presets | 1,154,515 | 1,154,515 |

The original three rays found 19 affected suites at Port Union, 15 at Monument Field and 19 at SoFi. The wider [triangle audit](../../scripts/suite-audit.ts) checks the middle 80% of the bay width, 100 mm inside the front and back, from 50 mm above the floor to 10 mm below the ceiling slab. It found additional contacts in six presets. A separate box tests the nominal counter at the glazing station. Both boxes use the outward direction of the solved edge. Local furniture can be turned relative to that direction on surveyed curves. These are reproducible clearance probes, not a complete collision model of individual furnishings.

The worst width error at Summit Park fell from 377 mm to floating-point precision. The Tottenham north bay that previously measured 6.664 m now measures 6 m. All suite totals, seat hashes, tour stop IDs and the previous checks on 174,746 underside segments were preserved. No new dependencies, schema changes or rendering passes were introduced.

## Files and reproduction

* [Shared section and transfer path](../../src/engine/suite-section.ts), [capacity](../../src/engine/layout.ts) and [room placement](../../src/engine/circulation.ts).
* [Frames, suites and press cabin](../../src/geometry/structure.ts), [guard ownership](../../src/geometry/bowl.ts) and [metre-based room coordinates](../../src/geometry/interiors.ts).
* [Cache inputs](../../src/render/model.ts), [camera](../../src/render/cameras.ts) and [tour](../../src/render/tour.ts).
* [Section tests](../../src/tests/suite-section.test.ts), [exposed corner guard tests](../../src/tests/corner-flight.test.ts), [edit and rebuild tests](../../src/tests/streaming.test.ts) and [camera manifests](suite-views/5.json).

Use the [capture harness](08-validation-and-testing.md) on port 5189. Save the outputs in different directories for each revision. Compare the raw [measurements](suite-results.json) against the same inputs.

```sh
bun run build
bun run test --maxWorkers=1
bun scripts/suite-audit.ts > .source/suites.json
bun scripts/interior-audit.ts > .source/interior-mesh.json
bun scripts/terrace-audit.ts > .source/terraces.json
REPLAY=docs/interior-architecture/suite-views OUT=.source/suites/fine node scripts/interior-baseline.mjs 0 5 6 10 20 21 24
REPLAY=docs/interior-architecture/suite-views/standard OUT=.source/suites/standard node scripts/interior-baseline.mjs 0 5 6 10 20 21 24
node scripts/benchmark.mjs 1
bun run test:e2e --project=chromium e2e/exports.spec.ts e2e/tour.spec.ts e2e/workspace.spec.ts -g 'export and reimport|Khronos|Fine GLB|school venue OBJ|edit and undo a stand|every stop opens its own part|visitor can follow|local projects|the route follows the design'
```

## Tests and performance

The first 14 regression cases failed on the previous version. The production build passed with the existing large-chunk warning. All 827 unit cases passed serially, including 21 new tests. Checks cover the three original obstructions, arc distances, physical intermediate positions, fitting on a smaller host tier, guard restoration, a wall too close for a bypass, post endpoints, the five emitted support members and cache replacement against a fresh model. The earlier Hard Rock landing test now checks the original landing and tests the independent guard on the exposed configuration. All nine targeted Chromium workflows passed, including project import and reopening, seat schedule, drawings, GLB and OBJ, undo, camera preservation and tours.

| Measurement | Before | After | After, repeat |
|---|---:|---:|---:|
| Browser generation (ms) | 776.2 | 715.9 | 742.1 |
| Row edit through frame callback (ms) | 601.9 | 469.9 | 474.5 |
| Seattle fps | 59.15 | 54.55 | 59.57 |
| Seattle p95 frame interval (ms) | 16.8 | 33.3 | 16.8 |
| Full attendance fps | 32.69 | 29.47 | 31.70 |
| Full attendance p95 (ms) | 166.7 | 233.2 | 166.6 |
| Full attendance pixel ratio | 1 | 0.75 | 0.75 |

Five fresh Bun processes alternated the old and new builders on pre-solved north stands from the seven comparison venues. Each discarded seven warmup pairs and measured 17 pairs of Fine builds for the supporting frame, suite geometry and host bowl. Median combined time was **55.19 ms before and 53.84 ms after**. The geometry changed from 168,037 to 166,701 triangles and stayed at 67 batches. The extra transfers and removed internal rails have different costs by venue. These measurements do not establish a general speedup.

The first Seattle and crowd runs crossed the [review limits](09-performance-budgets.md). Both p95 values recovered in the repeat, but the full crowd remained at reduced resolution. This is an open performance concern. The six browser scenes kept their draw counts. No idle renders or net increase in geometry, texture or program counts were observed.

### GLB selections

The [GLB validation harness](../../scripts/interior-glb.mjs) ran on presets 5, 6 and 21 with the structure, suites, stands and corners selected at Fine detail. Seats, crowd and site were off. A second pair reversed build order. All twelve files passed the Khronos validator with zero errors. The pre-existing zero emissive factor warnings remained at five per file for Port Union and Monument Field, nine for SoFi. File sizes changed by less than 0.2%.

| Venue | Before (ms), runs 1 and 2 | After (ms), runs 1 and 2 |
|---|---:|---:|
| Port Union | 1,334 / 2,219 | 1,640 / 1,362 |
| Monument Field | 1,971 / 2,289 | 2,620 / 2,437 |
| SoFi | 2,984 / 2,786 | 2,725 / 2,752 |

Monument Field exceeded the 10% timing limit in the first pair and was about 6.5% slower in the second. Keep this under review. These timings include constructing the complete export model and writing the selection. They do not isolate the changed geometry. The local archive at `.source/ia/suite-comparisons.zip` contains the matched sheets, manifests, measurements, and the exact selection script, which runs from `.source/ia/04/check.mjs` in the checkout.

## Remaining limits and next work

The section assumes the current continuous single hospitality level. The pier is rerouted only where the back wall, exterior frame or open concourse limit and vertical space allow it. A custom section with no transfer space retains the original post and may still have a conflict. No member capacities or connection forces were calculated. The checks do not cover every possible custom shape, every chair, the full partition thickness or all paths behind the room. The separate concourse bay mapping remains part of IA-06. The original mobile WebKit timeout was not retested.

**Next milestone is IA-05.** Start by exposing unfit chair footprints at locked orientation on the existing seat grid. Automatic changes to layout, capacity or saved seat references require review.
