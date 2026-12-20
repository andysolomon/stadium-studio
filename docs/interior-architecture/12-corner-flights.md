# IA-03b · Joining unequal stairs

16 December 2026 · Compared with the [IA-03a generator](11-terrace-results.md). All values describe procedural models. The comparison uses zero-based preset, tier and row numbers.

## What changed

[A01 and A07](01-current-state-audit.md) meet at the end of a corner. Tottenham’s 24 corner rows sample the depths of a 26-row stand. Between shared breaks, one half of the stair could already be on the next tread while the other was still halfway up the preceding one. Subdividing the local rise in IA-03a corrected the opposite end. This change carries every break from the longer stand into the end half aisle.

* **Treads and risers.** The [Tottenham probe and FP McCann section references](research-sections.md) distinguish the stepped seating units, their supports and the walls at openings. The [joint rule](04-geometry-specification.md#implemented-junction-rule) uses the profiles already solved for each side. It walks the two lists of breaks in increasing depth, including actual cross aisles. The walking surface follows the longer stand. A vertical concrete return terminates the extra steps beside the seated terrace. The original underside stays in place. Fine detail keeps the nosing on the metal trim mesh. The step threshold and detail settings are shared with stand aisles.
* **Placement.** One station lies inside every row’s reserved half aisle. Section width and the narrowest available return constrain it. On a steep cross slope the strip narrows to retain at least half the nominal thickness above the local back underside. This is a modelling choice, not a specified usable width. Seats, tread addresses and contours stay on the existing grid. The algorithm uses neither stadium names nor camera coordinates.
* **Rear landing and guard.** [Munich’s corner transfers in Arup Journal, pp. 26–28](03-reference-stadiums.md) distinguish support of the floor and the raked deck. Here the floor continues at the adjoining stand’s last row level through the same strip. The slab closes to the prior bearing line, leaving the rakers in place. Both guard runs start on their respective surfaces. Survey-cut tiers keep the existing parapet and omit their rear slab and guard as before. No published dimensions were copied.
* **Edits.** A change to the longer stand can alter a step that the shorter row grid never samples. The bowl cache now tracks the neighbouring profile and the support cache tracks the landing split and height. An edit to a five-row stand next to a one-row corner tests this condition against a fresh model.

## Fixed-camera comparison

![Before at left and after at right. Tottenham and Hard Rock stair joints, rear landings, then the Tottenham exterior.](ia-03b.jpg)

Read down with IA-03a on the left. The first two pairs show the walking surface and nosing at Tottenham southwest tier 2 and Hard Rock northeast tier 2. A single stair now crosses each joint. The next two show the rear landings at Tottenham southwest tier 2 and Hard Rock southeast tier 1. The change in level ends on the seat side of the stair. Existing framing remains visible in the Hard Rock view. The final aerial is Tottenham.

Inspected 54 matched Fine views per version on nine sheets. Positions, targets, projection, clipping, isolation, lighting and seeds were held fixed. The six-view controls for Harbor Park, Courtside and Ridge High matched byte for byte. No visible exterior regression was found. The [exterior audit](../../scripts/terrace-audit.ts) matched all 25 roof and façade buffer hashes. The full [interior audit](../../scripts/interior-audit.ts) also matched, including 174,746 checked underside segments with no reported breaks.

## Measurements

A downward ray at 25% and 75% of each longer stand tread compares the two emitted meshes. The stand sample is 80 mm from the edge along its arc, the corner sample 0.0005 of the curve from the joint. The tolerance is 1 mm. Each result below counts a pair of hits. No rays missed.

| Fine detail | Joints | Pairs | Over 1 mm before | Over 1 mm after | Largest difference before |
|---|---:|---:|---:|---:|---:|
| Hard Rock, 36/30, 17/12 and 30/19 rows | 12 | 664 | 584 | 0 | 558.6 mm |
| Tottenham, 26/24 rows | 2 | 104 | 76 | 0 | 482.7 mm |
| Total | 14 | 768 | 660 | 0 | 558.6 mm |

At the middle of each of the ten intact rear strips, the measured drop from the final stand level was 304–479 mm. All ten are within 0.01 mm after correction. Four Hard Rock tiers have a rim cut and no rear landing. The existing 14 mm aisle finish remains separate from the structural level.

All 1,154,515 seat addresses and plan positions in the 25 presets retained their hashes and the solved corner profiles matched. Hard Rock retained 66,136 seats and Tottenham 60,633. Rays at 292 occupied pivots nearest the affected side found support every time. The largest change at a pivot was 0.327 mm or less, from tessellating a curved surface at the new station. This samples the seat base, leaving full chair footprints for IA-05.

## Performance

The [raw measurements](corner-flight-results.json) include the paired mesh builds, individual joints and browser runs. The normal browser benchmark uses other presets. Its timings are a control for general regressions.

| Fine builds on affected assemblies | Before | After |
|---|---:|---:|
| Median CPU time, 14 decks and six zone frames | 56.11 ms | 64.09 ms |
| Triangles for those assemblies | 139,164 | 144,990 |
| Geometry batches | 60 | 60 |
| Hard Rock whole model, non-instanced triangles | 1,486,066 | 1,491,120 |
| Tottenham whole model, non-instanced triangles | 1,302,250 | 1,303,022 |

**Review flag.** The affected builds took 7.98 ms longer, up 14.2%, above the [10% review threshold](09-performance-budgets.md). Each of five fresh Bun processes discarded seven warmup pairs and ran 17 measured pairs in alternating order. Both builders used identical solved layouts and disposed the geometry each time. The first implementation took 67.17 ms against 57.02 ms. Reusing sampled points reduced the observed overhead. All probe results and nine image sheets matched that first repair. The remaining cost buys actual risers, returns and slab ends. There are no extra draw batches or per-frame solves.

| Chromium control | IA-03a | IA-03b | IA-03b isolated repeat |
|---|---:|---:|---:|
| Initial generation (ms) | 982.9 | 756.2 | 532.5 |
| Row edit through frame callback (ms) | 570.3 | 467.2 | 389.2 |
| Monument Field fps | 60.01 | 56 | 60 |
| Monument Field p95 (ms) | 16.7 | 33.3 | 16.8 |
| Full attendance fps | 33.60 | 35.75 | 36.21 |
| Full attendance DPR | 0.75 | 1 | 1 |

The Monument Field p95 exceeded 20 ms once. It recovered on the isolated repeat. The extra recheck in the raw file overlapped the end of the unit run and showed slow startup and editing. All six scenes retained draw and triangle counts. Idle renders stayed at zero and resource counts returned to their initial values. Resolution changed at full attendance. These samples do not establish a browser speedup.

## Verification and files

* Production changes are the [flight rule](../../src/engine/corner-flight.ts), [joint mesh](../../src/geometry/corner-flight.ts), [bowl and guards](../../src/geometry/bowl.ts), [landing](../../src/geometry/structure.ts), [slab with separate bearing edges](../../src/geometry/surface.ts) and [cache inputs](../../src/render/model.ts).
* The first four [joint fixtures](../../src/tests/corner-flight.test.ts) failed against IA-03a. Coverage now includes all 14 built-in joints after project reopening at all three detail levels, both orientations, cross aisles, trimmed rounded, square and diagonal plans, closed sections, a steep slope, openings, landings and guards. [Terrace tests](../../src/tests/terraces.test.ts) retain the midpoint rule on every other aisle. [Streaming tests](../../src/tests/streaming.test.ts) verify the regenerated stair and landing buffers.
* The production build passed with the existing large-chunk warning. All 806 unit cases passed serially. Three Chromium export workflows and four tour, editing, seat-view and saved-project cases passed. The [baseline mobile WebKit timeout](10-progress.md) remains open.
* Separate Fine GLB exports of all corner parts and structure with seats, crowd and site off grew from 47,589,992 to 48,037,956 bytes for Hard Rock and from 35,792,760 to 35,859,944 for Tottenham. A validator run capped at 2,000 messages reported identical out-of-range vertex colours before and after. This prompted a separate export check below. No project or renderer change was needed.

Run the development harness on port 5189 as described in [validation](08-validation-and-testing.md). Repeat the three captures into a fresh output directory for each revision. The local comparison archive includes the original and final sheets and manifests.

```sh
bun run build
bun run test --maxWorkers=1
bun run test:e2e --project=chromium e2e/exports.spec.ts
bun run test:e2e --project=chromium e2e/workspace.spec.ts e2e/tour.spec.ts -g 'edit and undo a stand|every stop opens its own part|visitor can follow|local projects'
bun scripts/interior-audit.ts > .source/interior-mesh.json
bun scripts/terrace-audit.ts > .source/terraces.json
REPLAY=docs/interior-architecture/aisle-views OUT=.source/joints node scripts/interior-baseline.mjs 19 20 13 16 0
REPLAY=docs/interior-architecture/terrace-views OUT=.source/joints/soffit node scripts/interior-baseline.mjs 19 20
REPLAY=docs/interior-architecture/landing-views OUT=.source/joints/rear node scripts/interior-baseline.mjs 19 20
node scripts/benchmark.mjs 1
```

## Limits and next milestone

The repair covers unequal counts with an uninterrupted tie-in. An opening touching the proposed strip or a cut reaching the stand end leaves that junction on its existing profile. No bridge is drawn across it. [Obstructed joints](25-obstructed-joints.md) since run the flight up to the first opening. Equal counts, tunnels, the occupied row grid and the stand step policy remain unchanged. The tests establish local geometry, not chair clearance, whole-route accessibility, structural adequacy or an as-built section.

**IA-04 requires review.** Suite supports, counters and guard exclusions share the same space. Moving supports would change load paths. Agree on the permitted support and guard changes before rerouting them.

## GLB follow-up

The [export audit](01-current-state-audit.md) traces a separate full model through the GLB writer. [D5 in the component study](research-components.md) calls for checking exported colours and UVs independently of the live renderer. On these two models the [baked concourse lighting](06-rendering-specification.md) can exceed white on public walkways and signs. The validator identified those exact meshes. The ordinary Harbor Park export test missed this case.

[The GLB writer](../../src/export/model.ts) now bounds floating point vertex colour channels to 0–1 on each private export geometry once, after any instance expansion. This can clip overbright exported highlights. The editor’s lighting, project colours, OBJ writer and stored projects are unchanged. No surface, seat or camera moved.

| Matched Fine selection | Errors before | Errors after | GLB bytes before → after | Export time before → after |
|---|---:|---:|---:|---:|
| Hard Rock | 3,876 | 0 | 48,037,956 → 48,037,144 | 1,579 → 1,516 ms |
| Tottenham | 778 | 0 | 35,859,944 → 35,859,640 | 1,331 → 1,060 ms |

These are uncapped Khronos validation counts on the same selections after IA-03b. Both files retain five warnings about emissive strength on materials with a zero emissive factor. Geometry hashes over indices, positions, normals and UVs matched. The [new Chromium case](../../e2e/exports.spec.ts) failed first on the downloaded Fine GLB from a reopened Tottenham project. All four Chromium export cases passed after correction. The two single export timings include model construction. They do not establish a speedup. Revalidation while running unit tests was slower.

Inspected three matching interior views and an aerial at each venue. Both live camera sheets matched byte for byte. The views check the running editor. The GLB checks measure the serialized data. Reproduce with [the validator script](../../scripts/interior-glb.mjs) and the [saved views](export-views/20.json) on the same development harness.

```sh
node scripts/interior-glb.mjs
REPLAY=docs/interior-architecture/export-views OUT=.source/joints/export node scripts/interior-baseline.mjs 19 20
```
