# IA-09 · Partition lighting and suite finishes

17 December 2026 · Compared with the IA-08 checkout. [Measurements and timings](lighting-results.json) · [Replay cameras](lighting-views) · [Progress](10-progress.md)

**A closed room now receives ambient fill alone from the test setup.** Opening the door restores the original direct illumination at the centre of the opening. The change uses the existing CPU vertex-colour bake. Suite interiors also follow the project's lounge finish while preserving the exterior faces of the slab.

## Finding and intervention

[Audit A07](01-current-state-audit.md#a07--p1p2--secondary-details-and-rendering) identified two separate problems. The local lamp calculation accepted a surface through a solid wall. Suite counters, doors and upholstery repeated the same colours across venue styles.

**Visibility.** [D1](research-components.md#d1--preserve-the-lighting-model-where-it-is-intentional) distinguishes baked interior materials from scene-lit surfaces. [D3](research-components.md#d3--occlusion-shadows-and-reflections) recommends testing the path from the source to a vertex before changing the ambient or shadow model. The original absolute normal dot product gave both directions of a panel access to every nearby lamp. It still serves double-sided faces when the path is clear.

The room frame registers opaque spans with the same local stations, height and segmentation used for the built wall. Rear walls, side returns, solid service fronts, screens, entrance jambs, fascia panels, headers and the wall above a bay now participate. The frame leaves gaps for open doors and glass. This is a finite barrier on the centre line of each wall. A lamp behind a doorway cannot shine through the lintel.

The 5 m source grid supplies nearby candidates. Before the first bake, each wall keeps only lamps whose sphere reaches its vertical rectangle. For each candidate, the solver stores the plane and coordinates along the wall relative to that lamp. A ray is blocked only when it crosses the finite span between the source and receiver. Adding another wall or lamp invalidates the prepared lists. Ambient fill, visible lamp colour and reach, emission, grain, the 4,096-vertex bake chunks and material passes remain unchanged. The same geometry code runs for immediate, worker, distant and export builds.

**Suite finish.** [D2](research-components.md#d2--concrete-metals-and-edge-highlights) and [C4](research-components.md#c4--hospitality-and-wayfinding) distinguish substrate, finish and furniture. The floor top, ceiling underside, returns, timber, worktop and seats use the lounge palette. Each face keeps its existing position, UVs and normal. The slab edges, balcony concrete, glazing and lamp surfaces retain their original treatment. The model cache checks the lounge style and accent when rebuilding a suite after an edit.

The first colour trial applied the lounge colours directly. In the Night comparison, Classic wall panels and seating nearly disappeared against the dark rear wall. Suites remain scene-lit. A 50% linear mix with the existing light base on broad surfaces and timber, and 70% upholstery colour on the existing seat base, kept the surfaces distinguishable. The counter top and ceiling underside use the palette directly. These are shared visual choices across all styles. No exposure, glass opacity, shader, shadow, post-processing or project schema change was needed.

## Single-lamp control

Before is on the left, after on the right. The top pair has a sealed 3 m high partition. The lower pair has a 2 m opening with a 2.2 m head. The overhead diagnostic omits the lintel from the image so the floor remains visible. The lintel still blocks light. The source lies 1 m to the left of the wall at a height of 1.6 m. This fine 125 mm diagnostic grid makes the transition visible. Live panels retain their existing grain.

![Single lamp at a solid partition and at an open doorway](ia-09-light.png)

The probe values are linear RGB multipliers before applying the floor colour. They are dimensionless. The floor sampling point is 1 m beyond the partition, opposite the lamp.

| Probe | Before | After |
|---|---|---|
| Floor in sealed room | 0.872, 0.528, 0.285 | 0.188, 0.188, 0.195 |
| Same floor through opening | 0.872, 0.528, 0.285 | 0.872, 0.528, 0.285 |
| Ray crossing above door head | 0.881, 0.532, 0.287 | 0.188, 0.188, 0.195 |
| Floor directly under source | 1.120, 0.627, 0.275 | 1.120, 0.627, 0.275 |

The [room audit](../../scripts/lighting-audit.ts) draws the real bays, substitutes one known source for the ordinary fixtures and removes ambient light. Source reach deliberately covers the room. It tests a local point, the rear, both returns, and the fronts of selected closed rooms, glazed bays and team rooms. It measures transmission independently of where production fixtures happen to sit. Of 25 presets, 22 supplied qualifying roofed rooms. Ridge High, Willow Track and Rose Bowl supplied none. Each quality tested 1,937 rooms.

| Measurement per quality | Before | After |
|---|---:|---:|
| Direct light crossing opaque spans | 6,453 / 6,453 | 0 / 6,453 |
| Clear or glazed paths blocked | 0 / 2,181 | 0 / 2,181 |

## Camera and geometry checks

Each of the 20 saved sheets uses the same camera positions, targets, field of view, seed, display quality, light presets, selected layers and image size before and after. The 492 matched pairs include 246 Standard and 246 Fine views in Daylight, Golden hour and Night. The ten presets cover four lounge palettes, surveyed and procedural plans, curved rooms and a control with no covered bays.

![Coastal, Classic, Loft and Modern suite comparisons](ia-09-suites.jpg)

Fine views from Harbor Park, Arrowhead, Tottenham and Mercedes-Benz. The worktop and side panels use separate colour assignments within the existing batch. The Classic and Loft interiors are still darker at night than the light Coastal scheme.

![Screened entrance, press room, market and glazed club](ia-09-rooms.jpg)

The four pairs show the Harbor Park washroom screen, Courtside press entry, Harbor Park market at Golden hour and Hard Rock's glazed club at Night. A light directly above a serving opening remains visible from the route. Full scene lighting and exterior exposure remain unchanged.

* The IA-08 terrace, suite and furniture controls matched byte for byte, including roof and facade geometry hashes, seating IDs and plan positions for 25 presets. The 60 aerial pairs include visible interiors. The largest mean absolute decoded JPEG difference was 0.394 on a 0–255 scale at Monument Field, Fine, Night.
* Direct comparison covered 370 hosted concourses at Standard, Fine and distant Standard, and 62 fitted suite sides at Standard and Fine. The 13,823 batches held 28,469,448 triangles. Index, position, normal and UV buffers matched. Batch names, finish types, distant index boundaries, lamp, glass and metal colours were unchanged. The comparison used no sign atlas. The camera sheets include the actual graphics.
* The distinct Fine Harbor Park suite selection kept the same geometry hash within each export format. The GLB remained 1,659,128 bytes, with 25 coloured primitives, four materials, zero validation errors and the same two emissive-strength warnings. The OBJ archive grew from 331,243 to 331,400 bytes. Every face material resolved, with 39 diffuse entries after and 36 before. OBJ retains its existing diffuse approximation. These single exports ran alongside other checks and their elapsed times are diagnostic only.

## Performance

Matched assembly measurements used Bun with five warmups and 15 timed rounds, alternating the order of the IA-08 and IA-09 generators. Each round builds the first fitted suite side where present and separately the south ground concourses in presets 0, 6, 13, 18, 19, 21 and 23. Measurements include geometry disposal.

| Median build time in ms | Before | After | Change | Batches | Triangles |
|---|---:|---:|---:|---:|---:|
| Standard suites | 11.738 | 13.249 | +12.9% | 21 | 28,186 |
| Fine suites | 8.674 | 8.314 | −4.2% | 22 | 33,290 |
| Standard concourses | 119.135 | 132.727 | +11.4% | 81 | 203,572 |
| Fine concourses | 120.055 | 127.249 | +6.0% | 81 | 239,574 |

The Standard builds exceeded the [10% review trigger](09-performance-budgets.md). The new visibility test adds CPU work for each relevant lamp and vertex. Two separate experiments tried caching the last active lamp cell and using a smaller grid. Neither improved both qualities consistently. Both were discarded. Batch and triangle totals stayed fixed in all four comparisons.

Three independent Chromium runs on each version used the same 1× display scale, 1500 × 940 window and adaptive resolution policy. The following values are medians. Initial generation rose from 634.8 to 762.0 ms (+20.0%). Median paint after a row edit rose from 425.7 to 523.3 ms (+22.9%). Both exceed the review trigger. The resource counters returned to their starting values in every run and idle renders stayed at zero.

| Scene | FPS before → after | p95 ms before → after | Render DPR before → after | Draws before → after |
|---|---:|---:|---:|---:|
| Work surface | 60.00 → 60.00 | 16.7 → 16.7 | 1 → 1 | 490 → 490 |
| Model table | 60.00 → 60.00 | 16.8 → 16.7 | 1 → 1 | 186 → 186 |
| Seattle | 58.74 → 59.58 | 16.7 → 16.8 | 1 → 1 | 499 → 499 |
| Monument Field | 60.00 → 60.00 | 16.8 → 16.7 | 1 → 1 | 692 → 692 |
| Capital Ground | 60.00 → 60.00 | 16.8 → 16.8 | 1 → 1 | 590 → 590 |
| Full attendance | 34.15 → 34.71 | 150.1 → 166.6 | 1 → 0.75 | 524 → 524 |

The full-attendance renderer lowered its pixel ratio in at least two of the final runs. The frame rates therefore reflect different pixel workloads. Full attendance and initial generation need profiling. These end-to-end timings include other work and do not isolate the direct cost of the visibility checks.

## Reproduction

With Vite on 127.0.0.1 port 5189, run the following in a second shell. Use the same scripts and camera inputs against each version with separate output directories. The fixture driver also accepts the original implementation that lacked partition registration.

```sh
out=.source/lighting
mkdir -p "$out"
OUT=$out node scripts/lighting-fixture.mjs
bun scripts/lighting-audit.ts > "$out/audit.json"
for view in standard fine; do
  REPLAY=docs/interior-architecture/lighting-views/$view OUT=$out/$view \
    node scripts/interior-baseline.mjs 0 6 13 18 19 20 21 22 23 24
done
bun scripts/terrace-audit.ts > "$out/terraces.json"
bun scripts/suite-audit.ts > "$out/suites.json"
bun scripts/fitout-audit.ts > "$out/fitout.json"
bun run build
bun run test --maxWorkers=1
for i in 1 2 3; do node scripts/benchmark.mjs 1 > "$out/browser$i.json"; done
```

The build including type checking passed. The 931 unit tests in 21 files passed. The 20 new tests cover lamp and wall registration order, clear openings, height, reversed diagonal rays, negative cells, bake chunk continuity, drawn bay probes, all four lounge palettes and cache refresh after an edit. All 11 targeted Chromium checks passed, including saved project reopening, tours, drawings, CSV, GLB validation and OBJ reload. Vite still warns about chunk sizes. WebKit was outside this run.

## Files and limits

* [Light visibility and face colours](../../src/geometry/surface.ts), [room frames](../../src/geometry/interiors.ts), [concourse](../../src/geometry/concourse.ts), [food rooms](../../src/geometry/food.ts), [team entrances](../../src/geometry/players.ts), [suite finishes](../../src/geometry/structure.ts) and [cache dependencies](../../src/render/model.ts).
* [Single-lamp driver](../../scripts/lighting-fixture.mjs), [room audit](../../scripts/lighting-audit.ts), [geometry tests](../../src/tests/lighting-fit.test.ts) and [edit and reload comparison](../../src/tests/streaming.test.ts).
* [Project README](../../README.md), [index](README.md), [rendering specification](06-rendering-specification.md), [roadmap](07-implementation-roadmap.md), [validation](08-validation-and-testing.md), [budgets](09-performance-budgets.md), [tracker](10-progress.md), this chapter, three boards, camera inputs and results.

The solver treats registered vertical wall spans as opaque. It does not trace furniture, structural posts, arbitrary meshes or bounced light. Short chords approximate curved walls and shading interpolates across the existing panels, particularly at distance. Suite colour differences are vertex colours on the original scene-lit material. The geometry does not simulate separate surface roughness for each finish. The earlier structural and cross-runtime room placement limitations remain.

IA-10 should profile generation and row edits, full-crowd long frames and room streaming before increasing detail. Retain the fixed visibility and geometry tests when changing the cost of the bake.
