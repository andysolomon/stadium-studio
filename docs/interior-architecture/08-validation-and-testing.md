# Baseline and reproduction

Use the checked-out source at `3b8da41` plus the diagnostic files in this investigation. No runtime module or package changed. The original project scripts remain available. Generated files go into the already ignored `.source/interior/`. The [compact board](baseline.jpg) and [performance readings](performance.json) are the small permanent samples.

## Implementation checks

For comparisons after the baseline, use the [terrace replay and audit commands](11-terrace-results.md#reproduction) with a new output directory. The current interior audit reads actual mesh edges and reports the checked count, failures by deck and first failing knot. The saved baseline endpoint deltas in 01 and the original QA archive are historical. A predicted difference at one end of a row is not the same unit as an unmatched triangle edge.

Use the [chair fit replay](14-chair-results.md#reproduction) for exact directions, seat IDs, support tests and bench controls. Keep the Fine solid check active at every display quality.

Use the [concourse audit and replay](15-walk-results.md#reproduction) for concrete support, clearance and stair openings. Run uniform, knot and distant checks separately. The walk audit counts triangles by vertical intersection with each probe, with one hit at most per batch and probe. Compare the same poses even when a bay has moved.

[IA-11 section review](20-hospitality-study.md#reproduction) exercises both axes, a raised single stand, rejected gaps and partially filled stacks. Compare saved and reopened counts, check the stair stop sequence and require the same downloaded SVG whether the overlay is shown or hidden. [IA-12 plan review](21-band-review.md#verification) checks one derived floor against the generated `frame()` solids suite by suite. The [transfer checks](21-band-review.md#adoption-checks) rebuild only the affected post paths, compare both stands and test partial floors, insufficient depth and heavy frames. The study requires the whole plan SVG on export while the screen frames one floor. [IA-13](22-fixed-posts.md#verification) verifies separate volumes for the walking lane, door approaches and exit links on every raised floor. The broad corridor box should still intersect the eleven existing supports. [IA-14](23-transfer-walks.md#verification) runs the same lane, approach and link volumes on the four transferred floors, in 0.5 m lengths so that straight boxes follow curved stands. [Obstructed joints](25-obstructed-joints.md#verification) compare the stair with the stand up to the first opening and check that nothing crosses it. [IA-15](24-engines.md#verification) compares the solved layout in Chromium and WebKit, and `src/tests/engines.test.ts` nudges every trigonometric result by one unit in the last place, requiring the same rooms, frames and main stand for every preset.

[IA-10 replay and profiling](19-streaming-results.md#reproduction) checks both directions of the detail transition. Capture immediately after the worker returns and before another stream call. A final settled image alone can hide the transient loss. Compare sorted indices, bounds and colours as well as the exterior controls.

Use the [partition audit and lighting replay](18-lighting-results.md#reproduction) to distinguish direct spill from ambient fill. Inspect the closed wall, opening, lintel and both sides of the panel. Capture each venue under Daylight, Golden hour and Night at both qualities. Compare buffers and material bindings separately.

Use the [fit-out audit and replay](17-fitout-results.md#reproduction) for guard contacts, slab support and floor checks. Replay the four deep balconies separately to exercise the second row. Count loose furniture bodies separately from programme guests and bowl seats.

Use the [tour sweep and replay](16-tour-results.md#reproduction) to test the entire near-plane envelope at two aspects. Compare the saved world cameras separately from newly planned moves. Report conservative flags, sampled contacts, blocked forward rays and missing floor samples independently.

## Reproduce

From the repository root install with `bun install --frozen-lockfile`. The installed Playwright builds were already available here. On a new machine use `PLAYWRIGHT_SKIP_BROWSER_GC=1 bunx playwright install chromium webkit` if needed. Java or mise is needed for the saving check.

```sh
bun run check
bun run test
bun run build
bun run test:e2e
bun run verify:saving
bunx vite --host 127.0.0.1 --port 5189 --strictPort
```

With Vite running, use another terminal. Run performance tests separately from other browser work.

```sh
mkdir -p .source/interior
node scripts/interior-baseline.mjs
DETAIL=1 node scripts/interior-baseline.mjs 0 5 6 18 19 20 21 22
node scripts/interior-board.mjs
bun scripts/interior-audit.ts > .source/interior/audit.json
node scripts/benchmark.mjs 1 > .source/interior/benchmark.json
node scripts/interior-metrics.mjs > .source/interior/metrics.json
```

The first capture command covers every current preset and the maximum target. Pass individual indices or `target` to restrict the run. Use `OUT` to keep a separate set. The board command expects a complete set with the Fine images in its details subfolder. It only writes to the chosen output directory. Review before replacing the permanent sample. The seat pan and contact probes in [components](research-components.md) run directly with Bun.

For subsequent milestones retain both the original positions and new application positions. For example, to compare just the default and the two excavated bowls after a code change use the following commands.

```sh
OUT=.source/after-fixed REPLAY=.source/interior node scripts/interior-baseline.mjs 0 18 22
OUT=.source/after-current node scripts/interior-baseline.mjs 0 18 22
OUT=.source/after-fine REPLAY=.source/interior/details node scripts/interior-baseline.mjs 5 19 20
```

Replay uses the saved camera, focal angle, isolation, image size and quality on the current recipe. Check the revision, seed, recipe and totals before attributing a difference to rendering. Standard views use all fully built walks in the existing walk harness. A re-solved tour may legitimately select another destination. Never move the original view to lose an obstruction.

## Conditions and coverage

26 Standard contact sheets with 613 tiles and eight supplemental Fine sheets with 60 tiles were generated and visually inspected. Each JPEG has a JSON sibling with name, seed, bowl count, solve and build counters, camera arrays, FOV, projection, tour stops, row addresses where relevant and clip/isolation flags. Four columns of 400 × 250 pixels, browser viewport 1440 × 900, DPR 1, Realistic, Daylight, near 0.048 m, far 6000 m. Default manual framing uses 68° vertical FOV, while app poses preserve their own FOV. Keep the presets’ project settings and seed 7431. No extra site or tour crowd. The capture fixes mood even on stops normally presented at sunset. It does not simulate navigation performance.

Cameras cover field centre toward north, east and their corner, lower front/middle/rear and highest front/rear occupied rows, aisle, tread, corner joint, upper-deck lip, concourse or diagnostic route, portal, stairs, suite exterior/interior and balcony, club, food, dressing, walkout and press, clipped orthographic section, orthographic top and exterior aerial. Missing destinations are omitted. In open layouts a fixed field direction can show an empty end. Section uses the existing Section pose and a Z ≤ 0 clipping plane with no artificial caps. Fine captures add underside, isolated deck and guard probes. They may show a supporting member, the opposite face of an opening or a blank soffit. Treat a blocked diagnostic as evidence to investigate, not proof of a hole.

### Review log

All IDs are zero-based preset indices. The counts below are permanent bowl seats. Visual observations are separate from the numerical findings in [01](01-current-state-audit.md).

| ID | Venue | Seats | Review observation or comparison |
|---|---|---:|---|
| 0 | Harbor Park | 64,884 | Rounded two-tier control. Clear main concourse, framed tunnel and warm club. Compare rear guard against suite counter. |
| 1 | Cedar Green | 4,942 | Separated low stands. Public rooms present without a suite ring. |
| 2 | Alton Field | 12,064 | Independent straight stands, brick circulation and arched passage. |
| 3 | Westbridge | 34,296 | Empty end visible. An upright dominates the suite image, identify its owner before calling a collision. |
| 4 | Crown Lane | 33,494 | Stand canopies and open joints. Rear rails visible against glazing. |
| 5 | Port Union | 43,190 | North suite column blocks the interior view. Red seat close-ups in both detail levels. |
| 6 | Monument Field | 71,008 | Three tiers, club rhythm interrupted by supports. Verify selected supports against actual bays. |
| 7 | Liberty Bowl | 86,028 | Horseshoe, open end and board. Corner transitions stop at the opening. |
| 8 | Capital Ground | 97,006 | Largest preset, oval around track, deep upper view and support visible inside suite. |
| 9 | The Lantern | 64,884 | Retractable roof control. Compare upper front rail and darker lower bowl with 0. |
| 10 | Summit Park | 76,695 | Ellipse, long curved club. Contrast glazed-arc error with straight 0. |
| 11 | The Foundry | 17,884 | Enclosed basketball. Roof and centre display visible, dark purple seating. |
| 12 | Glacier Arena | 18,176 | Ice surface and boards. Front-row foreground substantially occupied by barrier. |
| 13 | Courtside | 8,400 | Angular corners, close roof and tennis court. Column prominent in club and press views. |
| 14 | Exchange Hall | 22,634 | Stage and open side. Fixed field angle differs from a performance spectator's target. |
| 15 | Atelier | 49,324 | Orange bowl, upright through centre of suite view. No same-frame hit in the three sampled depth planes. |
| 16 | Ridge High | 2,450 | Asymmetric benches, first-row reserved marking. Low pavilion route partly obstructed. |
| 17 | Willow Track | 1,220 | Single stand, no premium level. Diagnostic route faces a solid surface. It is not a Visit stop. |
| 18 | Arrowhead | 71,897 | Variable rim. Rear upper seat view heavily obscured. North probe and specialist tunnel are visible. |
| 19 | Hard Rock | 66,136 | Cut upper deck. Isolated ne:2 r2 shows an opening along the underside. |
| 20 | Tottenham | 60,633 | Asymmetric end, contrasting upper levels. Inspect sw:2 r12 and turned padded seats. |
| 21 | SoFi | 72,574 | Four tiers, open overlook and enclosed upper tunnel. Structure visible on right of suite. |
| 22 | Rose Bowl | 87,262 | Bench bowl, cross-aisle, narrow route and lit tunnel. Fine shell shot is inconclusive, use numeric landing delta. |
| 23 | Mercedes-Benz | 68,263 | Overlook toward field, low foreground rail in upper seat view, dark illuminated tunnel. |
| 24 | Crypto.com | 19,171 | Compact enclosure. Glazing and rail behind suite counter. Club stop absent on sheet. |
| target | Harbor Park fitted | 300,108 | Max target 300,000, fitted 94/88 rows each side. Much taller two-tier bowl. Standard still stress case only. |

The target is the maximum editable capacity goal. It is not an absolute geometric limit on combinations of all controls. A one-hundred-row, four-tier bowl on every possible custom floor was not attempted.

### Inspect a defect

* `5.json`, Suite inside / north, eye (−76.34,12.12,40.45), focus (−70.64,11.72,42.25), FOV 68°. Compare `details/5.json` and `audit.json` columns. A visual obstruction alone cannot identify a structural member.
* `18.json`, Route probe / north:0, eye (−107.702,4.964,10.925), focus (−107.872,4.704,−0.398), FOV 68°. The probe samples a generated route even when the main visit has no stop there.
* `details/19.json` Shell / ne:2 r2 and `details/20.json` Shell / sw:2 r12 isolate the named tier through existing visibility rules. The audit compares the end at t = 1, while the camera looks near it at t = 0.85. `details/22.json` Shell / ne:0 r28 is a geometry probe, not a photometric defect measurement.
* Recheck front obstacles using actual seat addresses in the JSON. A broad rail in a still is not evidence that a specific focal point is hidden. Check a segment from the eye to the required target. For the stadium tours use `scripts/walk.mjs` with multiple shares and preserve the stop ID. `screens.mjs` captures the editor, `look.mjs` the scene and `thumbnails.mjs` writes public thumbnails. The latter was deliberately not run.

## Test coverage and gaps

Vitest includes geometry in model, shape, event, survey, fitout, rooms, character and streaming suites alongside programme, editor, library, site and tour coverage. Tests already check fitted gaps, stair/lift access, portal rays, finite mesh bounds, streamed replacement and saved looks. The release browser suite covers workflows, mobile layouts, accessibility, tours and export parsing including GLB validation, expanded components and OBJ archive readback. The saving check combines bounded TLA+ and replay against storage. [Run outcomes](10-progress.md) retain initial failures and retries separately.

Next add emitted-geometry tests for edge incidence, zero-area triangles, finite indexed vertices, normal length, consistent winding, intentional joints and positive thickness. Exercise every built-in and survey plus seeded edits at schema boundaries, intermediate shapes, different tier counts and saved/reloaded variants. Add seat polygon support and collision checks, both sides of aisle landings, portal headers and supporting-edge rail feet. Test whole-room containment with fixture footprints and joined-camera swept volumes. Compare fresh model, worker output and incremental update. The probes here are targeted witnesses. They do not establish watertightness, collision freedom or accessibility.
