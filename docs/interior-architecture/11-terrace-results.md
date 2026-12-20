# Terrace implementation and verification

The [initial audit](01-current-state-audit.md) records the generator at `3b8da41`. Each comparison below uses its own immediate predecessor and the same fixed camera on both sides. Row and tier indices start at zero. These are procedural models.

## IA-01 · One level per shared row break

**A01.** At Port Union, `15 / 26 * 26` is just below 15 in JavaScript. Rounding down selected the level of row 14 a second time. Row 15 met a 6.80 m stand tread at 6.43 m. The following riser absorbed the whole missed rise. This affected seats, adjacent half-steps and the sloping shell.

[Hudson §§6.2.2–3 and the FIFA section](research-sections.md) both build the profile from successive eye positions. That ordered sequence already exists in the stand solver. In [layout.ts](../../src/engine/layout.ts), `makeDeck` now passes integer boundary numbers to `profileAt`. Equal counts use the actual row. For a longer profile, divide the integer product by the corner count to choose the row and use the remainder for depth within the tread. At the final boundary take the last back edge. Shared breaks stay exact without an arbitrary tolerance. This preserves the existing manual and sightline profiles, spacing, seat order and section cuts.

![Before on the left, after on the right. Port Union stair, Monument Field joint, Rose Bowl benches, Capital Ground aerial.](ia-01.jpg)

**Read down, before on the left.** At Port Union the two stair halves now climb together. At Monument Field the local double riser is gone. The Rose Bowl benches now meet their stand at the same level. The Capital Ground aerial checks the enclosing frame and roof. Views of the open bowl include changed seat pixels. The material, exposure, camera and model quality stayed fixed.

| Preset | Corrected corner rows | Seats on those rows | Largest endpoint correction |
|---|---:|---:|---:|
| Port Union | 8 | 864 | 550 mm |
| Monument Field | 4 | 832 | 615 mm |
| Capital Ground | 4 | 1,168 | 615 mm |
| The Foundry | 4 | 208 | 350 mm |
| Rose Bowl | 20 | 1,616 | 250 mm |
| Total | 40 | 4,688 | 615 mm |

The original no-hole probe counted 36 flat steps. Each Rose Bowl corner had two consecutive wrong levels at rows 39 and 40. The second still rose above its neighbour, so a flat-step check missed it. The full count compares endpoint heights by row. All 25 preset capacities, ordered seat IDs and horizontal placement hashes matched across 1,154,515 seats. Only elevation was intentionally changed. The Fine roof and façade vertex attributes and index buffers matched byte for byte across the 25 presets. Harbor Park, Arrowhead, Hard Rock, Tottenham and SoFi produced identical control sheets.

All seven new [regression tests](../../src/tests/terraces.test.ts) failed first. They cover both world-space endpoints at the five reproduced cases after JSON reopen, all 1–100 equal counts with different rakes and an offset landing, and a 26/39 pair. Retaining fractional depth on longer sides does not resolve the topology of unmatched risers. That remains IA-03b. At this checkpoint the Rose Bowl had 304 sampled underside mismatches, up from 288 because restoring the intended levels also exposed unequal rises. The next patch isolates that independent A02 error.

## IA-02 · Share the underside across adjacent rows

**A02.** The previous builder derived the leading underside from the new row, subtracting the first endpoint's rise at both ends. A 0.54 m discrepancy was possible at the far end even when the near end met perfectly. It also subtracted a landing depth already included in a corner boundary. The [Lausanne and Luxembourg sections](research-sections.md) show why the support surface below seating must be treated separately from the finished ceiling. The correction belongs in the deck shell.

In [bowl.ts](../../src/geometry/bowl.ts), `bowl` sets the leading underside of the first row from the front minus the slab thickness. Every following strip and end reveal uses the preceding strip's actual trailing underside. This shares both endpoint depths and heights and counts the lower landing offset once. Existing `intervals` still cut the mesh at portals, team entrances and measured rims. Nothing was added to cover a hole. The change needs no new mesh, material or cache key.

![Before on the left, after on the right. The gaps in two upper decks close while the seating and roof stay in place.](ia-02.jpg)

**Read down, IA-01 on the left and IA-02 on the right.** Hard Rock northeast tier 2 row 2, Tottenham southwest tier 2 row 12, a second angle under Tottenham, then the Hard Rock aerial. The exposed lines at the back of the treads disappear. The Rose Bowl landing is visually ambiguous from below. Its verification depends on the mesh.

| Preset | Shared segments checked | Missing or mismatched before | After |
|---|---:|---:|---:|
| Arrowhead | 18,659 | 10,498 | 0 |
| Hard Rock | 14,384 | 1,748 | 0 |
| Tottenham | 11,254 | 2,048 | 0 |
| SoFi | 17,912 | 2,558 | 0 |
| Rose Bowl | 18,678 | 9,728 | 0 |
| Remaining 20 presets | 93,859 | 0 | 0 |
| **All 25** | **174,746** | **26,580** | **0** |

The original A02 probe predicted endpoint deltas per row pair. The updated [interior audit](../../scripts/interior-audit.ts) counts actual edges in indexed Standard meshes. [inspectSoffit](../../scripts/terrace-edges.ts) locates each expected shared segment by its float32 world positions and counts directed triangle edges, requiring one in each direction. A single bad row can affect many segments. The figures exclude partial cells at cuts and do not certify that the entire shell is watertight. Five Fine mesh fixtures failed before and passed after. Additional ray tests through a portal and the adjacent solid landing pass at Draft, Standard and Fine.

Across the 25 Standard bowls, 716,940 upward-facing triangles in the stepped deck batches (normal Y at least 0.5) retained identical ordered position buffers. The complete IA-01 and IA-02 seat and exterior reports also matched exactly. This patch deliberately leaves the previous upper tread depth, cross-aisle fit and row addresses unchanged. Resolving different landing positions across the two sides of a corner is a separate top-surface decision.

## IA-03a · Centre the existing intermediate steps

**A07.** The [Tottenham section probe](research-sections.md) showed a shared problem in asymmetric corners. The end nearest one neighbour can rise a different amount from the other end. The aisle builder applied half the first rise to the entire row. At the far end of southwest tier 2 between rows 11 and 12, that gave approximately 482 mm followed by just 46 mm before markings. The two steps now split that local 528 mm rise into about 264 mm each. At Hard Rock northeast tier 2 between rows 1 and 2 the 540 mm local rise had been consumed by the first step. It now divides into 270 mm each. These are geometric corrections to a conceptual model. They are not design recommendations for stair dimensions.

[The section rules](04-geometry-specification.md) call for a step to land at both ends. In [bowl.ts](../../src/geometry/bowl.ts), `aisle` now evaluates the midpoint between consecutive front edges once per row. It uses both resulting heights along the intermediate tread and its existing painted nosing. This preserves the number and eligibility of intermediate steps, enabled detail levels, aisle widths, rails, opening skips and cross-aisle skips. No new surfaces were required.

![Before and after aisle detail at Tottenham and Hard Rock, including the remaining unmatched joint.](ia-03a.jpg)

**Read down, IA-02 on the left.** The two halves of Tottenham's far aisle now agree. Isolating that corner shows where the missing second rise was recovered. The third pair looks across Hard Rock's joint. The fourth records the remaining mismatch at Tottenham's opposite end. The 26/24-row transition still makes two stand risers meet one corner row. Moving the midpoint alone cannot change that topology.

All six new fixtures failed first. They now check emitted vertices at both sides of every aisle in the selected rows at Standard and Fine, including opposite row-count directions. Fine paint follows the tread wherever the surveyed wall leaves width for the marking. In the Rose Bowl the outer wall collapses the last strip at one end of row 75 to zero width. The test still checks the step there. Harbor Park, Courtside and Ridge High produced byte-identical six-view control sheets. All seat and exterior hashes and the full underside audit were unchanged from IA-02.

### Review boundary at IA-03a

[IA-03b results](12-corner-flights.md) now cover the seat-free transition and rear landing. The following records the decision at the end of IA-03a.

Stop before remeshing corners. IA-03b must resolve the full set of row breaks from each side, terminate unmatched risers and adapt adjoining cuts, stair counts and guards. At present the trigger for adding an intermediate step still uses the first endpoint, so a larger rise at the other end does not create a new step on its own. The large upstream rises and asymmetric landings require a policy for occupied spans and seat identity. The proposed next experiment is a geometry-only join outside the occupied spans with measured changes in tread support, seat addresses and capacity. The separate IA-04 suite and support work remains pending.

## Review archive

The local `.source/ia/terrace-comparisons.zip` contains 46 contact sheets with 336 rendered views and their camera manifests, measurements, comparison boards and this report. The folders `base`, `01`, `02` and `03` identify the original, IA-01, IA-02 and IA-03a states. Compare the `steps` subfolders in `02` and `03` for the last change. The archive is ignored by Git. The smaller comparisons, positions, tests and performance data are in the documentation and source tree.

## Changed files

* [Solver](../../src/engine/layout.ts) and [deck builder](../../src/geometry/bowl.ts) contain all production edits. The project schema, renderer, worker interfaces and export writers are unchanged.
* [Terrace tests](../../src/tests/terraces.test.ts) add 21 numerical and mesh checks. [Edge inspection](../../scripts/terrace-edges.ts), [interior audit](../../scripts/interior-audit.ts) and [seat and exterior audit](../../scripts/terrace-audit.ts) provide the measurements.
* The [terrace cameras](terrace-views/5.json) and [aisle cameras](aisle-views/20.json) use the original [capture harness](../../scripts/interior-baseline.mjs). The [progress tracker](10-progress.md), [roadmap](07-implementation-roadmap.md) and [specification](04-geometry-specification.md) distinguish completed changes from remaining work.

## Reproduction

Start the development server as in [08](08-validation-and-testing.md). Each [camera file](terrace-views/5.json) contains eight views at Fine detail, 512 × 320 per tile. The [aisle files](aisle-views/20.json) have six views at the same size. Keep each run in a different output folder. Reuse the same diagnostics with the source revision being measured. Keep browser benchmarks separate from captures and other test runs.

```sh
out=.source/terrace-check
mkdir -p "$out"
REPLAY=docs/interior-architecture/terrace-views OUT="$out" node scripts/interior-baseline.mjs 0 5 6 8 11 18 19 20 21 22
REPLAY=docs/interior-architecture/aisle-views OUT="$out/steps" node scripts/interior-baseline.mjs 0 13 16 18 19 20 21 22
bun scripts/terrace-audit.ts > "$out/terraces.json"
bun scripts/interior-audit.ts > "$out/audit.json"
for run in 1 2 3; do node scripts/benchmark.mjs 1 > "$out/bench$run.json"; done
bun run test --maxWorkers=1
bun run build
bun run test:e2e --project=chromium e2e/exports.spec.ts
bun run test:e2e --project=chromium e2e/workspace.spec.ts e2e/tour.spec.ts -g 'edit and undo a stand|every stop opens its own part|visitor can follow|local projects'
```

[terrace-audit.ts](../../scripts/terrace-audit.ts) hashes ordered seat IDs and separately hashes X, Z and yaw rounded to 10⁻⁷ m or radians. Compare row heights and counts independently of those hashes. The exterior hash covers every geometry attribute and index emitted by the roof and façade builders for enabled zones with decks. It excludes context and the field. The JPEGs record what is visible with normal lighting or the stated isolation flags. Neither check alone proves every possible edit is correct.

## Performance and compatibility

[Three browser runs at requested DPR 1 per revision](terrace-performance.json), same Intel GPU, [benchmark protocol](09-performance-budgets.md). Values are medians. The original runs here were repeated for this comparison. Renderer resolution can adapt while orbiting. The IA-02 run that overlapped a test is retained separately in the archive and excluded here.

| Check | Original | IA-01 | IA-02 | IA-03a |
|---|---:|---:|---:|---:|
| Harbor Park fps / p95 interval (ms) | 60 / 16.8 | 60 / 16.8 | 60 / 16.8 | 59.58 / 16.8 |
| Model table fps / p95 (ms) | 60 / 16.8 | 60 / 16.7 | 60 / 16.7 | 60 / 16.8 |
| Seattle site fps / p95 (ms) | 58.34 / 16.8 | 52.50 / 33.4 | 56.76 / 33.2 | 54.55 / 33.3 |
| Monument Field fps / p95 (ms) | 57.54 / 16.8 | 58.34 / 16.8 | 60 / 16.7 | 59.16 / 16.8 |
| Capital Ground fps / p95 (ms) | 60 / 16.8 | 60 / 16.8 | 60 / 16.8 | 46.16 / 33.4 |
| Full crowd fps / p95 (ms) / DPR | 33.60 / 166.7 / 0.75 | 33.20 / 150 / 1 | 32.81 / 150.1 / 0.75 | 28.87 / 216.6 / 1 |
| Initial generation (ms) | 636.6 | 869.8 | 737.1 | 900.8 |
| Row edit through frame callback (ms) | 495.6 | 518.6 | 495.8 | 557.3 |

IA-01 restored 324 visible triangles at Monument Field and Capital Ground and 1,224 in the edited full crowd case. IA-02 did not increase the measured triangle counts. Draw calls stayed fixed. No idle draws or net growth in geometry, texture or program counts. Full crowd DPR varied so the fps values are not a fixed-resolution comparison.

**IA-01 review flags.** Startup and Seattle p95 crossed the provisional limits. The unchanged Harbor Park camera sheet, unchanged Seattle draws and triangle totals, and absence of per-frame solver work argue against attributing both to this patch. To isolate the changed code, 13 alternating pairs of all 25 presets with `solve(p,false)` after five warmup pairs took median 68.69 ms before and 62.30 ms after. That timing includes allocation and garbage collection. It does not demonstrate a reliable speedup or rule out end-to-end variability. Keep both browser metrics visible.

For IA-01 the production build passed with its existing warning about large chunks. All 764 tests passed serially. The three Chromium export cases passed, including editable project reimport, seat CSV, drawings, GLB validation and OBJ reload. This targeted browser run leaves the original mobile WebKit timeout unverified.

For IA-02, a first isolated Fine build of the five affected decks took median 17.21 ms before and 19.13 ms after. This exceeded the 10% review threshold so the same alternating comparison was repeated in four fresh Bun processes. Across all 85 pairs the medians were 18.63 ms and 18.82 ms. Each pair used the same solved layouts and disposed geometry after construction. Browser startup and Seattle p95 remained above the original reference. The build, 772 serial tests and the same three export workflows passed.

IA-03a adds no draws. The final three runs showed slower generation and row edits, longer p95 frame times at Seattle and Capital Ground, and more stutter at full attendance. Resolution differed across crowd runs. The Capital Ground control has equal side rises, so the midpoint heights there do not change with IA-03a. The medians describe observed browser behaviour. They do not isolate a cause.

Across 85 alternating pairs of Fine builds for the five selected decks, the IA-03a medians were 14.53 ms both before and after. Each of five fresh processes discarded seven warmup pairs. The Arrowhead case used the southeast corner where an intermediate step is present. Compare these results within this experiment only. The production build and all 778 unit tests passed, including 21 new terrace cases. All three Chromium export cases passed again. Four additional Chromium checks passed for tours, opening individual stops in Design, editing and seat views, and duplicating and reopening local projects. The earlier mobile WebKit timeout remains unresolved.

### Follow-up on browser timing

On 16 December, the original source and final source ran back to back on the same machine. Both loaded the local fonts, used the same 932 × 848 initial drawing buffer and reported the same GPU. A preliminary pair with blocked font requests on the original copy was discarded. The two replacement readings are separate from the earlier medians and stored under `followup` in the raw data.

| Measure | Original | Final |
|---|---:|---:|
| Harbor Park fps | 60 | 60 |
| Seattle site fps | 60 | 59.58 |
| Monument Field fps | 60.01 | 60 |
| Capital Ground fps | 60 | 60 |
| Full crowd fps at DPR 0.75 | 32.69 | 33.20 |
| Full crowd p95 interval (ms) | 150.1 | 150.1 |
| Initial generation (ms) | 576.7 | 770.7 |
| Row edit through frame callback (ms) | 396.9 | 492.4 |

The orbit losses did not repeat in this pair. Generation and row edit time still exceeded the original by about 34% and 24%. Keep these as open performance findings. The paired CPU tests cover only the solver and selected deck meshes. They do not explain the extra time in the complete browser workflow. Profile initial model construction, slot replacement and the next frame before increasing geometric detail.
