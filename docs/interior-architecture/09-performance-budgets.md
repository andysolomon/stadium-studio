# Performance baseline and proposed review limits

For the implementation measurements see the [matched runs and review flags](11-terrace-results.md#performance-and-compatibility) and [IA-03b cost on affected decks](12-corner-flights.md#performance). The [IA-04 comparison](13-suite-results.md#tests-and-performance) includes fixed views and two browser readings. [IA-05 performance](14-chair-results.md#performance) separates rendering from the cost of checking the chairs when Project details opens.

[IA-06](15-walk-results.md#performance) adds three matched pairs. Review the full-crowd p95 increase from 150 to 166.6 ms at the same median DPR and the higher sampled layout cost. No rendering settings changed.

[IA-07](16-tour-results.md#performance) compares complete tour planning and camera evaluation, affected mesh generation and browser orbits. The full triangle sweep runs only in the audit. Across three pairs the median full-attendance p95 remained 150 ms at a median pixel ratio of 0.75. The primary work surface held 60 FPS.

[IA-08](17-fitout-results.md#performance) measures the added cost of fitting balcony seats to slab facets and checking loose furniture. Track the suite build separately from the larger concourse build. The same batches handle the extra supports.

[IA-09](18-lighting-results.md#performance) measures finite wall tests in the existing vertex bake. Keep the initial generation, full attendance and row edit review separate from orbit medians. The fixture list and visibility calculations remain local to geometry generation.

[IA-10](19-streaming-results.md#performance) separates model updates, worker generation, buffer transfer, draw submission and frame intervals. Check the cold generation follow-up alongside the three full browser runs. The dense crowd remains above the interval budget.

[IA-11 measurements](20-hospitality-study.md#performance) separate the on-demand section calculation from ordinary model generation. The standard benchmark does not open the study. Inspect full-crowd tail latency and initial generation alongside the alternating follow-up.

Measured locally on 15 December 2026. Baseline `3b8da41`, Intel Core i7-1355U, 15 GiB system RAM, Linux, Playwright 1.62 Chromium, ANGLE on Mesa Intel Iris Xe (RPL-U) OpenGL ES 3.2. Vite dev server, 1500 × 940 viewport, initial WebGL drawing buffer 932 × 848, requested DPR 1, app Auto quality. No concurrent project browser tests during the reference runs. The browser may change DPR in motion. No production benchmark claims.

[Machine-readable measurements](performance.json) include the existing benchmark and a supplemental editor session. Repeat commands in [08](08-validation-and-testing.md). Keep the machine, power mode, window, site, detail, browser and competition comparable. This is a timing sample, not a distribution across machines.

## Orbit benchmark

`scripts/performance.html` samples 157 frames per motion, dropping the first 16 for timing. Draws and triangles are renderer counters at sampling time. They include visible instances and active passes. Each scenario follows the script's prior workspace changes, including entering Site preview for Seattle.

| Scenario | Bowl seats | fps | p95 interval (ms) | Draws | Triangles | DPR |
|---|---:|---:|---:|---:|---:|---:|
| Harbor Park | 64,884 | 60.00 | 16.7 | 490 | 661,478 | 1 |
| Model table | 64,884 | 60.00 | 16.8 | 186 | 476,002 | 1 |
| Seattle | 64,884 | 58.74 | 16.7 | 499 | 721,880 | 1 |
| Monument Field | 71,008 | 60.00 | 16.7 | 695 | 791,028 | 1 |
| Capital Ground | 97,006 | 60.00 | 16.7 | 590 | 1,034,420 | 1 |
| Edited Harbor Park, full crowd | 82,140 | 35.30 | 166.6 | 524 | 4,698,072 | 0.75 |

Baseline full attendance already stutters, even after resolution drops. Keep this stress case separate from the empty bowl. The first run, while WebKit was also active, measured 36.21 fps for Harbor Park and 18.46 for full attendance. The isolated run is the reference. Comparing the two is evidence of timing sensitivity, not a change in code.

Initial generation reported 698.2 ms. Zero idle redraws in 500 ms. After a warm-up cycle and five more cycles of material modes, a row edit and undo, renderer counts remained at 478 geometries, 23 textures and 22 programs. Stable counts do not prove constant VRAM or absence of JS leaks.

| Edit, median of seven | Synchronous change (ms) | Through next frame callback (ms) | Rebuilt slots |
|---|---:|---:|---:|
| Rows | 6.5 | 504.4 | 63 |
| Seat colour | 0.6 | 40.5 | 0 |
| Exposure | 0.7 | 28.9 | 0 |
| Skin spacing | 0.5 | 45.3 | 8 |

The row edit is the most consequential measured edit. The callback interval includes scheduling and renderer work, and does not measure GPU completion. Inspect which signatures change before adding broad invalidations.

## Tour, generation and exports

* `scripts/interior-metrics.mjs` observed the first available render stats at 2,422 ms from navigation, including module loads and test setup, and 717.7 ms generation. This is an upper bound on first render, not a paint timing API. Initial scene had 490 calls, 1,050,782 triangles, 28 distinct material references on model items, 474 renderer geometries and 20 textures.
* The default concourse stop played for five seconds. After one second of warm-up, 239 animation frame intervals had median and p95 16.7 ms. Final reading was 244 calls, 666,408 triangles, 28 materials, 446 geometries and 20 textures. The browser's approximate used JS heap read 131,000,000 bytes both times. This does not include all browser or GPU resources. Texture byte residency, dedicated GPU memory and peak browser process memory remain unknown.
* Full Standard export with seats, no context or crowd, no expansion option. Harbor Park instanced GLB was 91,006,408 bytes in 1,630 ms. Ridge High OBJ ZIP was 3,496,364 bytes in 420 ms. Production e2e separately checked model contents. These different venue sizes do not compare format efficiency.
* Capture harness load times include the solver, full unstreamed model and environment setup. For 8 the solve took 10 ms and combined load 1,831 ms, with 1,822,544 non-instanced indexed triangles. For the 300,000 target the figures were 28 ms, 3,583 ms and 2,404,292 triangles. These cold/warm mixed observations overlapped other work. Do not subtract them to infer pure meshing time or use them as interactive budgets. A still image does not establish a 300,108-seat frame rate. Auto would use draft above 300,000, whereas this diagnostic forced Standard.

## Review gates for future changes

These are provisional engineering review triggers, not current tests or product guarantees. Repeat three matched runs and inspect medians, full-crowd p95 and DPR together. Retain raw values before and after.

1. Preserve zero idle frames and zero net geometry, texture and program growth after the same warmed cycle. Investigate any seat colour or exposure edit rebuilding geometry.
2. For unchanged exteriors and ordinary orbits, flag a greater than 10% increase in calls or triangles, a DPR reduction or a p95 exceeding 20 ms on this setup. For the crowd case already missing that mark, flag a further 10% loss against its own interval and fps. Prioritise reducing its long frames.
3. Review increases above 10% in isolated generation, row-change paint time or matched export bytes and times. A modest increase may be justified by verified geometry. Measure it explicitly. Add separate finer checks for worker time and CPU mesh build when implementing.
4. Preserve instancing, shared texture ownership, slot caching and the 40/9/6 pixels-per-metre near/load/keep thresholds in `render/model.ts` as the comparison control. Keep distant public-room outlines, restore full detail near the camera, and limit Fine chairs to their near range. The draw range drops small faces beyond a lens-adjusted distance. Orthographic and export paths need independent tests. Do not assume a lower draw count reduces instance cost.
