# IA-03b · Corner stairs at obstructed joints

20 December 2026 · [Progress](10-progress.md) · [IA-03b on clear joints](12-corner-flights.md) · Compared with `b54c5c2`. Row, tier and preset numbers are zero-based.

**The corner aisle now follows the longer stand up to the first opening.** [IA-03b](12-corner-flights.md) joined the two stairs only where nothing touched the joint. Any rim cut, portal or players' route in the corner's half aisle, or at the stand's end, left the whole corner on its own row profile. Its half of the aisle then stepped at different depths from the stand's half beside it. That was the usual case once rows were edited: in a sweep of row counts at Arrowhead and Hard Rock, 132 of 176 unequal joints were obstructed. All four drawn starters had obstructed joints at every corner.

## Rule

The flight runs from the front row up to the last corner row before the first opening. Two things stop it:

* **An opening in the corner.** If a corner row is open nowhere in the half aisle, the flight ends at the row in front of it.
* **An opening at the stand's end.** If a stand row has an opening at the joint, the flight ends at the corner row that holds the start of that stand row's tread. The stair reaches the opening and goes no further.

Rows behind the flight keep their own profile, full width and their own end aisle steps. The vertical return closes at the back of the last row the flight takes. The rear landing is extended only when the flight takes every row, as before. Nothing is drawn across an opening.

Aisle steps in every stand and corner now skip all three kinds of opening. Before, they skipped rim cuts but drew a step across a portal or the players' route. No preset has such an opening on an aisle, so this changes edited projects only.

Seats, row grids, tread addresses, saved data and joints with no opening are unchanged. Every preset builds byte for byte as before.

## Fixed-camera comparison

![Before at left and after at right. Arrowhead with 54 rows on tier 2 north: aisle, treads, rim and return at the northeast and northwest joints, then the aerial and section.](ia-03b-cuts.jpg)

At Arrowhead the stair now runs in line with the east and west stands up to row 24 of 53, where the rim cut begins. The return becomes a stepped wall that ends at that row. Behind it, the corner rows keep their own aisle.

![Before at left and after at right. The Sweep starter: the same four views at each corner, then the aerial and section.](ia-03b-drawn.jpg)

The Sweep starter shows all four corners. Before, every corner aisle sawtoothed against the stand beside it.

Captured 112 matched views on eight sheets: Arrowhead and Hard Rock with edited rows, and the four drawn starters on Harbor Park. Positions, targets, projection, isolation, lighting and seeds were held fixed. The aerials and sections showed no other visible change.

## Measurements

A downward ray at 25% and 75% of each longer-stand tread, and on its landing, compares the two emitted Fine meshes. The stand sample is 80 mm from its end, the corner sample 0.0005 of the curve from the joint. Points where an opening takes the tread on either side are skipped. Tolerance is 1 mm. No rays missed.

| Set | Joints | Pairs | Over 1 mm before | Over 1 mm after | Largest before |
|---|---:|---:|---:|---:|---:|
| Arrowhead north or east 54 rows, Hard Rock east 34 or north 44 rows, tier 2 | 8 | 496 | 418 | 0 | 827.1 mm |
| Sweep, Saddle, Wedge and Ring starters, tier 1 | 16 | 523 | 451 | 0 | 1,101.7 mm |
| Row sweep, obstructed joints | 132 | 7,492 | 6,268 | 0 | 2,685.0 mm |
| Row sweep, joints that already had a flight | 44 | 2,800 | 0 | 0 | 0 |

The row sweep sets tier 2 on each side of Arrowhead to 10 row counts from 5 to 62, and of Hard Rock to 12 counts from 14 to 50: 88 projects in all.

Where the flight stops short, it takes these rows of each corner:

| Project | Corner rows taken |
|---|---|
| Arrowhead, 54 rows north | 25 of 54 at `ne:2` and `nw:2` |
| Hard Rock, 34 rows east | 12 of 30 at `ne:2` and `se:2` |
| Sweep | 20 of 22 at `ne:1`, 19 of 20 at `se:1`, 14 of 18 at `sw:1`, 13 of 18 at `nw:1` |
| Saddle | 10 of 16 at every corner |
| Wedge | 1 of 5 at `ne:1` and `se:1`, 9 of 11 at `sw:1` and `nw:1` |
| Ring | 7 of 16 at every corner |

## Exports and cost

Eight Fine GLBs, the four edited projects and four starters, validate with zero errors before and after. Each keeps its 4, 5 or 13 warnings about emissive strength on materials with a zero emissive factor. Files grew by 0.06–0.40%.

Building the eight affected corner tiers and their frames took a median 108 ms before and 114 ms after, with 2.3% more triangles and the same 56 batches. The spread between runs was larger than the difference. The 14 preset corners with a flight built in 99 and 95 ms with identical triangles.

## Verification

* [Corner flight tests](../../src/tests/corner-flight.test.ts) run the stair up to the first rim cut on Arrowhead, Hard Rock and every starter, and compare every pair in front of it. Three more put a players' route, a portal and a rim cut on row 3 of the corner, then of the stand. Each checks where the flight stops, that nothing remains where the stair crossed the opening, and that every step up to it meets the stand. Two check that a stand's end aisle draws no step across a players' route or portal.
* The 25 presets at all three detail levels build byte-identical bowls and frames.
* Type check, build, all 1,004 unit tests and the six Chromium export and chair-fit cases pass. Under background load on the development machine, up to four slow unit tests hit the 5 s limit on both `b54c5c2` and this change. Each passes when run alone.

Reproduce the views on the development harness:

```sh
for set in north east; do REPLAY=docs/interior-architecture/corner-views/$set OUT=.source/corner/$set node scripts/interior-baseline.mjs 18 19; done
for set in sweep saddle wedge ring; do REPLAY=docs/interior-architecture/corner-views/$set OUT=.source/corner/$set node scripts/interior-baseline.mjs 0; done
```

[The capture script](../../scripts/interior-baseline.mjs) now replays a starter or a row edit saved with the views.

## Limits

The flight stops at the first opening and does not resume behind it. That would only matter if a tier end opened again further back, and no generated design does:

* Portals and the players' route are centred in a section, so they never reach an end aisle. Only a rim cut does.
* A rim cut grows with depth. Once it takes the end of a row, it takes that end on every row behind.
* Across 880 projects, every preset with each tier moved 6 and 2 rows down and 3 and 9 up plus the four starters, 1,224 of 31,064 tier ends were reached by an opening. None was open again in any row behind. In the presets, the row sweep above and the starters, every unequal joint also keeps a flight from its front row.

A [corner flight test](../../src/tests/corner-flight.test.ts) checks the same on the 120 cut ends of the presets, two edited presets and the starters. If a change ever lets a tier end reopen behind a cut, that test fails, and the flight should then resume behind the opening.

The tests establish local geometry, not accessibility of the whole route or structural adequacy.
