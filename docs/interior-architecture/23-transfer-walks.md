# IA-14 · Walks on the transferred floors

19 December 2026 · [Progress](10-progress.md) · [Floor measurements](band-review.json) · [Transfer decision](21-band-review.md#adopted-transfers) · [Fixed-post lanes](22-fixed-posts.md)

**Every suite on the four transferred floors still reaches a stair and a lift.** The walks are now measured where people can actually walk: along the strip behind the transferred posts, from each door to the centre of each clear link. The longest walks grow by about 2.3 m at SoFi and 3.3 m at Hard Rock. In **Plan → Suite study**, the darker green strip behind the posts now also appears on transferred floors. The suite count, the posts, the corridor and the exports are unchanged.

![SoFi north at 31.93 m (left) and Hard Rock north at 11.24 m (right). The darker strip behind the transferred posts is the measured walking lane.](ia-14-transfer-walks.jpg)

## Finding

[IA-12](21-band-review.md#adopted-transfers) moves each post that crosses a suite 100 mm behind the back wall, into a 2.25 m corridor. The review then measured every walk along the corridor's centreline, 1.125 m from the back wall. Three things did not match what is built:

1. **The centreline runs beside the posts, not clear of them.** The deepest faces of the transferred posts reach 0.986 m at SoFi and 0.969 m at Hard Rock, so the centreline passes only 0.14 m and 0.16 m from them. A 1.2 m route centred on it would run into every transferred post, by up to 0.46 m. The solid check confirms this at SoFi north.
2. **The walk from the door across the corridor was missing.** A walk began at the corridor centreline level with the door and ended at the far side of the corridor. It left out the 2.25 m across the corridor: out of the door, past the posts, and across to the link.
3. **Door approaches were only checked for the door's width.** A door slid clear of the posts by its own 0.9 m width. Nothing checked a 1.2 m route from the door to the walking strip.

## Rule

The [IA-13 lane](22-fixed-posts.md#geometry) already handled all three on floors with fixed posts. Transferred floors now use the same route rules:

1. Over the occupied frontage and every exit bay, subtract the projected depth of each post, at its transferred position, from the corridor. The widest strip left is the walking lane, provided it is at least the 1.2 m route. It runs from the deepest post face to the corridor wall: 0.986–2.25 m at SoFi (1.264 m wide) and 0.969–2.25 m at Hard Rock (1.281 m wide). Its width equals the least passage reported since IA-12.
2. Walks follow the lane's centreline, at 1.618 m and 1.610 m from the back wall. Each walk adds the full 2.25 m corridor crossing and ends at the centre of the exit's clear 1.8 m link, not at the middle of its bay.
3. A door needs a 1.2 m approach clear of corridor posts, the same as on an IA-13 floor. A door that would be too close slides along its own room's back wall in 50 mm steps, as before.

The corridor, the transfers and the post-line fallback are unchanged. Floors with a fixed-post bypass keep their IA-13 lane. A floor whose transferred posts left less than 1.2 m would get no lane. It would keep the centreline and report the pinch, as before.

## Results

| Derived stand | Clear suites | Lane | Doors shifted | Largest door shift | Longest walk to stair | Longest walk to lift |
|---|---:|---:|---:|---:|---:|---:|
| SoFi north | 23 → 23 | 0.986–2.25 m | 7 → 8 | 0.89 → 1.04 m | 14.5 → 16.8 m | 31.3 → 33.6 m |
| SoFi south | 23 → 23 | 0.986–2.25 m | 6 → 7 | 0.89 → 1.04 m | 16.1 → 18.6 m | 31.3 → 33.6 m |
| Hard Rock north | 18 → 18 | 0.969–2.25 m | 5 → 7 | 0.89 → 1.04 m | 42.6 → 45.9 m | 88.9 → 91.3 m |
| Hard Rock south | 18 → 18 | 0.969–2.25 m | 6 → 8 | 0.89 → 1.04 m | 42.6 → 45.9 m | 88.9 → 91.3 m |

At SoFi, every suite's walk grows by 2.12–2.43 m to a stair and 2.13–2.44 m to a lift. That is the 2.25 m crossing, plus or minus the change in arc length on the deeper line. At Hard Rock the stair walks change by 1.09–3.46 m and the lift walks by 2.20–2.55 m. In four of the six exit bays on Hard Rock north, and five on the south, posts of the tiers above stand in part of the link. Ending at the centre of the clear link, rather than the middle of the bay, moves those destinations by up to about a metre. No door is blocked. Stair access, one-way suites and lift access are unchanged: 7 stairs, 2 lifts and 2 one-way suites per SoFi stand, and 5 stairs, 1 lift and 5 one-way suites per Hard Rock stand. The other nine floor reviews are unchanged, including the three IA-13 floors.

The walks are measurements, not compliance results. See the [limits in IA-12](21-band-review.md#limits-and-next-decision).

## Plain corridors

Added the same day. Floors with an ordinary 1.8 m corridor and no posts in it, at Mercedes-Benz and Crypto.com, also left out the crossing. Their walks now include it too. A walk goes out of the door to the corridor centreline, along it, and across the remaining 0.9 m to the link. Every walk on every floor now includes the full corridor depth, so all 13 reviews can be compared. Each walk ends at the centre of the clear link. On these floors that is already the middle of the bay, so only the crossing changes.

| Floor | Longest walk to stair | Longest walk to lift | Longest one-way walk |
|---|---:|---:|---:|
| Mercedes-Benz north and south, 22.19 m | 25.5 → 27.3 m | 68.0 → 69.8 m | 13.7 → 15.5 m |
| Crypto.com north and south, 14.81 m | 13.7 → 15.5 m | 30.6 → 32.4 m | 4.0 → 5.8 m |
| Crypto.com east, 14.81 m | 18.6 → 20.4 m | 40.3 → 42.1 m | 4.3 → 6.1 m |
| Crypto.com west, 14.81 m | 19.9 → 21.7 m | 48.5 → 50.3 m | 19.9 → 21.7 m |

Every walk on these six floors grows by exactly 1.8 m. Suites, doors, exits, links, stair directions and lift access are unchanged. The seven floors with a lane already included the crossing and are unchanged. In the [floor data](band-review.json), only the walk distances differ. A unit test now checks every Mercedes-Benz and Crypto.com walk the same way as the transferred ones. The solid audit, the type check, the build, all 971 unit tests and the three suite-study Chromium cases passed. Two full runs were needed again: the first failed one test that was not recorded, and the rerun passed all 971. Plan captures of Crypto.com east and Mercedes-Benz north show the same figures as the audit, and the plan restored when the study was switched off.

## Verification

**Generated solids.** The [Fine solid audit](../../scripts/band-review-audit.ts) now checks every floor with a lane, not just bypass floors. It builds `frame()` with the transferred post paths and the next tier's `bowl()`. Then it tests separate boxes up to the 2.3 m walking height, with 1 mm of tolerance at contact faces:

* the lane, in 0.5 m lengths across the suites and exit bays;
* a 1.2 m approach from each door to the lane;
* a 1.8 m strip through each link to its landing.

All 888 volumes on the four transferred floors passed. So did all 597 on the three fixture floors, which now use the same 0.5 m lengths. The fixture used 2 m lengths in IA-13, on a straight stand. At the curved ends of SoFi and Hard Rock, a straight 2 m box cuts across the curve into the transferred posts. With 1 m boxes this produced four false hits. With 0.5 m and 0.1 m boxes there were none on any floor. The room boxes agree with the review on all 202 suites, as before.

**Tests.** A new unit test checks both stands at SoFi and Hard Rock:

* the lane starts at the deepest post face, ends at the corridor wall and equals the least passage;
* the walking line is the lane's centre;
* every stair and lift walk equals the distance along the lane, plus the 2.25 m crossing, plus the link distance.

At SoFi north the same test checks the lane, door approaches and links against the generated frame. It also confirms that a route-wide strip on the old centreline runs into transferred posts. The SoFi door count and longest walk were updated. The type check and production build passed, with the existing chunk-size warning. All 971 unit tests in 24 files passed. Two earlier full runs overlapped other test processes, and one test in `shape` or `tour-clearance` exceeded its 5 s timeout each time. Neither file touches the review, both passed on their own, and no timeouts were changed. The three suite-study Chromium cases passed. The SoFi case now also checks the lane's text, its title and the 16.8 m longest walk.

**Captures and controls.** Plan captures of SoFi north and Hard Rock north were taken off, on and off again. The summary text in Chromium matches the V8 audit figures. The change touches only `band-review.ts`, the study overlay, the audit and the tests. No 3D, export or concourse code imports the review, so the 3D replays and control audits were not repeated. The existing Chromium case confirms the plan export is the same with the study on and off.

**Timing.** Two Node runs alternated the previous and current reviews on the same solved layouts, with 20 warm-up and 50 timed pairs each. The median for all ten preset plan reviews rose from 8.388 to 8.440 ms and from 8.049 to 8.092 ms.

```sh
bun build scripts/band-review-audit.ts --target=node --outfile=.source/band-audit.mjs
node .source/band-audit.mjs --table > .source/bands.json
bun run test src/tests/band-review.test.ts --maxWorkers=1
bun run build
bun run test:e2e --project=chromium e2e/suite-study.spec.ts
CASES='[[21,"north"],[19,"north"]]' OUT=.source/transfer-walks node scripts/band-plan.mjs
```

The capture command needs the development server on port 5189. The local folder `.source/ia/14w` holds the floor data before and after, the audit table and the plan captures.

## Files and limits

* [Plan review](../../src/geometry/band-review.ts), [overlay and summary](../../src/ui/SuiteStudy.tsx), [solid audit](../../scripts/band-review-audit.ts).
* [Unit tests](../../src/tests/band-review.test.ts), [Chromium tests](../../e2e/suite-study.spec.ts).
* [Index](README.md), [geometry specification](04-geometry-specification.md), [validation](08-validation-and-testing.md), [progress](10-progress.md), [transfer review](21-band-review.md), [fixed posts](22-fixed-posts.md), this record, [data](band-review.json) and [captures](ia-14-transfer-walks.jpg).

Walks on [plain corridors](#plain-corridors) now include the crossing too. The long Hard Rock walks are mostly the 25.8 m links out to stairs and lifts behind the seating. They predate the transfers.
