# IA-13 · Routes behind fixed corridor posts

19 December 2026 · [Progress](10-progress.md) · [Floor measurements](band-review.json) · [Earlier transfer decision](21-band-review.md#adopted-transfers)

**All 36 proposed suites in the raised stand now reach a stair and a lift.** In **Plan → Suite study → Reviewed floor**, the darker green strip shows the 1.8 m clear route behind the existing posts. The original building, supports, room boundaries, doors and shafts stay in place. The study remains temporary.

![Raised north stand at 18.34, 23.20 and 28.06 m from top to bottom. Each row shows the original corridor on the left and the continuous lane on the right.](ia-13-fixed-posts.jpg)

## Finding and evidence

The [IA-12 review](21-band-review.md#the-other-proposed-floors) found eleven posts in the 1.8 m corridor on each of three proposed floors. The test measured the better side of each post, but the floor layout never looked for a continuous strip behind them. The clear space on the better side was only 0.5432 m. Each floor had five reachable stairs and two lifts, yet seven suites could reach no stair and ten could reach no lift.

[Audit A03](01-current-state-audit.md#a03--p0--occupied-suite-volume-and-rail-conflicts--confirmed) calls for coordination of structure with occupied space. [A04](01-current-state-audit.md#a04--p1--unequal-frontages--confirmed) identifies the risk of relying on nominal bay widths. The [Lausanne and Beijing sections](02-architectural-research.md#most-useful-comparisons) support checking each occupied level under the rake and cutting through actual supports. The [club route specification](05-interior-specification.md#placement-contract) and [IA-06 concourse measurements](15-walk-results.md) supply the clear-strip and shaft-reservation method. The widths here come from the generator’s landing and route settings.

## Geometry

1. A post centre lies 0.9032 m behind the room wall. Projecting its 0.72 m square footprint puts the outer face at 1.2632 m. The 2.25 m transfer corridor would leave only 0.9868 m behind this fixed post.
2. Across the suites and exit bays, subtract all intervening post depth intervals from the available rear strip. Reserve the outer shaft band and the 1.8 m landing first. This fixture provides 16.88 m before the reserved shaft band. The first clear strip begins at 1.2632 m. It fits the full 1.8 m lane. Total corridor depth is **3.0632 m**, with its walking centreline **2.1632 m** from the back wall. The added floor area is about 114 m² per 90 m frontage.
3. Test the physical separation on the sampled plan, including survey breaks and the individual projected post faces. Prefer the standard lane width within the first usable gap. A constrained gap must still provide 1.2 m. Keep the original obstruction report when there is insufficient room, a well or low raker crosses the extension, or a door or exit link fails.
4. Measure from the door to the new lane, along it to the centre of the clear exit link and out to the landing. The radial segments include the full corridor crossing. Increasing the corridor depth cannot create a fictitious reduction in travel distance. The shortest remaining link is 12.3168 m.
5. The [transfer rule](21-band-review.md#adopted-transfers) still governs floors with moved supports. The new pass applies to fixed posts in an ordinary corridor. It leaves a clear 1.8 m corridor alone.

| Per floor at 18.34, 23.20 and 28.06 m | Before | After |
|---|---:|---:|
| Suites proposed | 12 | 12 |
| Posts in gross corridor | 11 | 11 |
| Passage at tightest post | 0.5432 m | 1.8 m |
| Obstructions below 1.2 m | 11 | 0 |
| Suites reaching stairs | 5 | 12 |
| Suites reaching lifts | 2 | 12 |
| Suites with only one stair direction | 5 | 2 |

The longest walks are 28.34 m to a stair landing and 39.20 m to a lift landing. Earlier maxima excluded unreachable suites. Two end suites on each floor retain one stair direction. The study still places 36 of 40 additional requested suites. All ten preset reviews match IA-12, including the 2.25 m transfer corridors. Across all 13 reviewed floors, 202 of 202 proposed suites pass the current plan checks, up from 181.

## Verification

The Fine triangle audit still finds columns in eleven broad corridor boxes per floor. For each floor it separately tests 45 adjoining lane volumes, twelve 1.2 m door approaches and seven 1.8 m links through the landings. **All 192 volumes passed** at 2.3 m walking height with 1 mm of tolerance at contact faces. A second test sweeps a single full-frontage box across the straight stand and confirms the old centreline hits columns while the new lane clears them. Tests vary the room depth and frame width, remove the columns, constrain the landing to the route threshold and 10 mm below it, and inject an unserved escalator shaft.

The type check and production build passed with the existing chunk-size warning. All 970 unit tests in 24 files passed in isolation. The first run overlapped the camera replays and one streaming test exceeded its five-second timeout. No timeouts were changed. All 15 selected Chromium cases passed, including imports, study toggles, floor selection, exports, tours and workspace history. The raised-stand plan restored byte for byte when switched off. The downloaded drawing was identical with the study enabled. Node and Bun agreed on all 13 clearance counts.

Camera replays covered the three raised plans, ten preset plans, ten section cuts and 327 Standard and Fine 3D views. The 3D sheets matched byte for byte, including 39 aerial frames and 27 Fine views of the raised fixture. Unchanged drawing comparisons varied by at most two colour levels out of 255. The terrace, suite, lighting and fitout control audits matched IA-12. Section proposals and stair stops across the 25 presets and fixture matched exactly.

Two Node runs alternated the previous and current implementations on identical solved layouts, each with 20 warm-up pairs and 50 timed pairs. Pooled medians in milliseconds follow. The overhead for the three raised plans together was about 0.04 ms. The section code is unchanged and the spread between runs exceeded the small differences between versions.

| Work | Before | After |
|---|---:|---:|
| Three raised plan reviews | 1.665 | 1.703 |
| Ten preset plan reviews | 9.776 | 10.013 |
| Section fit across 25 presets | 4.921 | 5.138 |

Run the commands below from the project root. The capture command needs the development server on port 5189. The local archive `.source/ia/fixed-post-comparisons.zip` contains paired captures, manifests, audits, timings and logs.

```sh
bun run test src/tests/band-review.test.ts --maxWorkers=1
bun build scripts/band-review-audit.ts --target=node --outfile=.source/band-audit.mjs
node .source/band-audit.mjs --table > .source/bands.json
CASES='[["stack","north"]]' OUT=.source/raised-plan node scripts/band-plan.mjs
bun run build
bun run test:e2e --project=chromium e2e/suite-study.spec.ts
```

## Files and limits

* [Plan review](../../src/geometry/band-review.ts), [overlay and summary](../../src/ui/SuiteStudy.tsx), [lane styling](../../src/ui/drawings.css).
* [Unit tests](../../src/tests/band-review.test.ts), [Chromium tests](../../e2e/suite-study.spec.ts), [solid audit](../../scripts/band-review-audit.ts), [capture script](../../scripts/band-plan.mjs).
* [Index](README.md), [geometry specification](04-geometry-specification.md), [roadmap](07-implementation-roadmap.md), [validation](08-validation-and-testing.md), [progress](10-progress.md), [prior review](21-band-review.md), this record, [data](band-review.json) and [captures](ia-13-fixed-posts.jpg).

This is a geometric proposal. It does not establish structural capacity, fire or access compliance, turning space, or lift throughput. A floor requiring a winding detour can still report a conflict. Mixed fixed and transferred supports keep the existing transfer rule. [IA-14](23-transfer-walks.md) has since measured the transferred floors the same way, including each approach to a shifted door.
