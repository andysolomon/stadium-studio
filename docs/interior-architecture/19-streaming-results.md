# IA-10 · Concourse streaming and geometry cost

17 December 2026 · Compared with the IA-09 working tree. [Measurements and camera records](streaming-results.json) · [Progress](10-progress.md)

**A late worker reply could empty a room around a returning visitor.** The camera moved away long enough to request an outline, then came back while that outline was still being built. The project and room signatures still matched. The old code replaced the occupied room until the next update could rebuild it. The reverse trip installed full detail after departure.

## Which room should be visible

The [mesh ownership audit](01-current-state-audit.md#mesh-and-display-ownership) describes the worker, matching design signatures, room slots and distance-dependent drawing. [Component research D5](research-components.md#d5--cost-streaming-and-export) calls for the same silhouette and attachments, preserving the existing detail thresholds and ownership of shared resources. The [roadmap](07-implementation-roadmap.md) asks for verification during threshold crossings and jumps.

Each stream pass now updates the demand for each pending reply, including when there is no work left to schedule. It uses the same jobs as immediate generation and local drafts. A reply can replace geometry only when the design signature, requested detail and latest camera demand agree. An obsolete reply releases the worker slot and wakes the scheduler without unpacking buffers, disposing the live mesh or rebuilding the scene. If the visitor changes direction twice before delivery, the original request remains usable. There are still at most two requests in flight.

A perspective view uses projected pixels per metre at the nearest sampled route, including the existing allowance for the width of the concourse. A flat projection uses zoom and screen coverage. At 9 px/m the room loads. A fitted room stays until it falls below 6 px/m. A jump at 40 px/m or above still draws the immediate room synchronously. Export uses the fully fitted model.

## Geometry and cost

In the linked north upper-tier edit between 32 and 33 rows, 15 of 16 outline buffer sets changed. Redistribution affects other room bays. Narrowing invalidation to the edited stand would reuse stale geometry. A new regression compares the edited outlines with a fresh model.

The [IA-09 checks](18-lighting-results.md) protect the opaque wall and opening relationships. The local bake still tests the same vertices, partitions and lights. A trial that cached light rays at repeated points did not give a consistent browser benefit and was discarded.

* Reuse panel spans for both the 0.20 m by 1.20 m coarse face test and lighting subdivision. Reuse the three prism lengths to find the two largest dimensions, crossed strips and thin end caps. Keep the original axis order.
* For the distant draw range, compare the squared longest edge with 0.60 m squared and the squared cross product with the squared 0.12 m altitude times the squared longest edge. Use the former Heron calculation close to either boundary to preserve rounding. Write broad triangles from the front and fine triangles from the back directly into the final 16- or 32-bit index buffer.
* Measure the box on the final packed Float32 vertices. Reuse its centre for the farthest-point sphere. This saves one pass over every static surface. It leaves instance and animated bounds to their existing owners.

## Matched cameras

Before on the left, after on the right. Each pair captures the first inspection after the real worker reply, before the next stream pass. From top to bottom the venues are Harbor Park, Monument Field, Arrowhead Stadium and Tottenham Hotspur Stadium.

![North concourse after a late outline reply in four venues](ia-10-stream.jpg)

On return, the sampled room measured 266.28 px/m in all four venues. Each old reply switched the model to outline detail. The revised reply left the fitted view intact. Excluding the caption, all four corrected images matched their own pre-departure image exactly. The inspection shows the lost bench base and strip lights at Harbor Park, guardrails and circular lights at Monument Field, rails and services at Arrowhead, and door and wall detail at Tottenham.

The other 36 streamed PNG pairs were byte-identical. At 8.9, 9.1, 6.1 and 5.9 px/m the successive states were outline, fitted, fitted and outline. The north and south jump frames showed the occupied passage immediately. This is an isolated concourse check. The threshold views omit the façade to expose the change of detail.

The [IA-09 camera manifests](lighting-views) were replayed at both qualities across ten presets. The 20 JPEG sheets covering 492 views were byte-identical, including all 60 exterior views. The comparison checks the camera serialisation, lighting, seed, counts and quality as well as the images. Visual inspection covered all changed frames, the threshold and jump sequences, and sampled interior and aerial pairs from every sheet.

Across all 25 presets and both qualities the comparison covered 740 hosted deck and quality combinations in both outline and fitted form and 124 suite side and quality combinations. All 18,282 batches and 30,210,024 triangles retained the same position, normal, UV, colour and index bytes, broad ranges, names, finishes, boxes and spheres. These totals span multiple representations of the same buildings. Independent terrace, lighting, fitout and suite audit outputs matched IA-09 exactly, including roof and façade hashes, seat IDs and plan placement.

## Performance

Same machine, GPU, 1500 × 940 viewport, 1× starting scale and Auto setting as the [performance controls](09-performance-budgets.md). Times are milliseconds. The direct generation comparison alternated IA-09 and IA-10 in one Bun process. Each sample built the south lower room set of presets 0, 6, 13, 18, 19, 21 and 23 from solved layouts. The first five pairs warmed the code. The next fifteen supplied each median. These runs exclude sign and skin providers, rendering and scheduling.

| Seven builds | IA-09 | IA-10 | Change | Batches | Triangles |
|---|---:|---:|---:|---:|---:|
| Standard outline | 25.05 | 23.79 | −5.0% | 80 | 34,540 |
| Standard fitted | 91.78 | 83.20 | −9.3% | 81 | 203,572 |
| Fine outline | 23.70 | 20.65 | −12.9% | 80 | 34,540 |
| Fine fitted | 110.51 | 98.63 | −10.8% | 81 | 239,574 |

**Browser profile.** One separate instrumented run per version measured seven warm row edits. Model update fell from 245.3 to 232.1 ms, including a reduction for walk slots from 114.8 to 103.5 ms. Surface finalisation across all slots fell from 27.4 to 18.6 ms, with sorting down from 1.8 to 0.3 ms. The lighting bake measured 46.2 and 46.9 ms. The renderer call measured 219.6 and 226.2 ms. These timings overlap and include JavaScript submission and possible driver waits. They cannot be added or interpreted as GPU execution time.

The worker generation function ran inline on a Standard south lower concourse with signs and skin markers. Seven warm outline builds took a median 8.8 → 8.0 ms and fitted builds 25.4 → 26.5 ms. Structured transfer and unpack measured 0.4 ms for 363,112 bytes and 0.3 ms for 2,364,044 bytes on both versions. Both emitted 14 parts. This excludes queue latency. The reversal test separately exercises the browser worker.

With 82,140 spectators and 4,696,686 submitted triangles, the 140 instrumented intervals per version each had median streaming and level-of-detail costs of 0.1 ms apiece. The longest intervals measured 283.3 and 250.0 ms. On both, combined streaming and detail selection stayed under 0.3 ms. These observations do not identify the cause of all stalls or establish GPU headroom.

**Whole browser.** Medians of three uninstrumented runs per version follow. The logged DPR is the sampled renderer ratio and can vary during motion.

| Scene | FPS before → after | p95 ms before → after | DPR before → after | Draws both |
|---|---:|---:|---:|---:|
| Work surface | 60 → 60 | 16.7 → 16.7 | 1 → 1 | 490 |
| Model table | 60 → 60 | 16.8 → 16.8 | 1 → 1 | 186 |
| Seattle | 58.33 → 58.34 | 16.8 → 16.8 | 1 → 1 | 499 |
| Monument Field | 59.58 → 59.58 | 16.8 → 16.8 | 1 → 1 | 692 |
| Capital Ground | 60 → 60 | 16.7 → 16.8 | 1 → 1 | 590 |
| Full attendance | 34.29 → 32.81 | 150 → 150 | 0.75 → 1 | 524 |

Row edit through the next frame was essentially unchanged at 505.4 → 507.7 ms for 63 rebuilt slots. Seat colour and exposure rebuilt zero slots and measured 41.0 → 41.2 and 30.7 → 28.7 ms. Skin spacing took 51.8 → 59.0 ms for eight slots. Every run returned to 478 geometries, 23 textures and 22 programs, with zero idle redraws. These are object counts. GPU memory consumption was not measured.

**Start-up needs further measurement.** In the three complete browser runs median initial generation rose from 624.2 to 796.0 ms (+27.5%), above the 10% review trigger. In a follow-up, six pairs of fresh Chromium launches alternated which version ran first. The medians reversed, from 813.3 to 725.9 ms (−10.7%), with the same 490 calls and 1,048,186 triangles each time. The two protocols disagree on direction. Keep both readings and avoid claiming a start-up gain. The lower isolated generation costs did not translate into faster whole-frame row edits. Full attendance still stutters, and the sampled resolution was higher after the change.

## Tests and exports

The two initial failures showed that a late reply loaded two rooms after departure and replaced a fitted room after return. The quick-return reuse case already passed. After the fix all three cases passed. The production build and type check passed with the existing large-chunk warning. All 942 serial unit tests across 22 files and 11 selected Chromium cases passed, including reopening saved projects, edit and undo, tours, chair reports, instanced and expanded GLB, OBJ, camera and drawing export. A second run of the real-worker camera script reproduced all 40 PNGs and four manifests byte for byte.

Three matched pairs of Fine Harbor Park concourse selection exports retained the same geometry hashes and sizes. The GLB hash covers indices, positions, normals and UVs. The OBJ hash excludes material-use lines, with a separate check that every referenced material resolves in the archive.

| Format | Bytes both | Median before | Median after | Checks |
|---|---:|---:|---:|---|
| GLB | 71,742,812 | 2,030.9 ms | 1,821.4 ms | 222 coloured primitives, zero validator errors and the same two zero-emissive-strength warnings per file |
| OBJ ZIP | 41,621,324 | 6,154.5 ms | 5,791.6 ms | All material references resolved |

## Reproduction

Run from the repository root. Use the existing development server on loopback port 5189 for the browser scripts. Run the timing commands with other tests idle. Repeat the ordinary benchmark three times per version. Set `RECORD_BASELINE=1` only when capturing the known failing return on IA-09. The current capture fails if the room disappears.

```sh
bun run build
bun run test --maxWorkers=1
node scripts/benchmark.mjs 1
node scripts/stream-profile.mjs
OUT=.source/stream node scripts/stream-views.mjs
for quality in standard fine
do
  REPLAY=docs/interior-architecture/lighting-views/$quality OUT=.source/stream/$quality \
    node scripts/interior-baseline.mjs 0 6 13 18 19 20 21 22 23 24
done
bun scripts/terrace-audit.ts
bun scripts/lighting-audit.ts
bun scripts/suite-audit.ts
bun scripts/fitout-audit.ts
```

The local evidence archive includes the comparison scripts, raw logs, full sheets and individual room frames. For the paired Bun checks, place the scripts in `.source/ia/10` with a frozen IA-09 `src` under `old`. Run `bun .source/ia/10/mesh.ts` and `bun .source/ia/10/verify.ts`. The browser profile instruments private methods in the test page only. Its reported worker time includes packing. Transfer time includes structured cloning with a transfer list and unpacking.

## Files and scope

* `src/render/model.ts` owns pending requests. `src/geometry/surface.ts` owns static bounds, face selection, subdivision and the final index.
* `src/tests/streaming.test.ts` and `src/tests/surface.test.ts` cover reversals, edit parity, rounded bounds, coarse thresholds, wire orientation, index widths and the original triangle order.
* `scripts/walk.html` exposes the existing test model to `scripts/stream-views.mjs`. `scripts/stream-profile.mjs` instruments the benchmark page.
* The project and architecture READMEs, rendering specification, roadmap, validation guide, performance budgets and progress log link to the results, data and fixed comparison above.

Outstanding work includes dense crowd stalls and input-to-frame latency. The tests do not bound all timing or arbitrary camera paths. No render pass, device resolution policy, shader, dependency, project field or export option changed. The existing WebKit mobile navigation timeout was outside this Chromium run.

The next decision is IA-11. Review whether intermediate hospitality levels follow the programme or become editable saved levels. Start with a derived section for review, keeping unknown survey heights explicit. A change to the project format or the shared level model needs approval.
