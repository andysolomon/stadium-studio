# Surveyed venues

The seven "Famous venues" presets are built from measurements, not from construction drawings. No full construction set for any of them was found in public. Airborne laser scans, OpenStreetMap outlines and published dimensions are public, and those are what `src/survey` holds.

## Sources

| Venue | Geometry | Scan project |
|---|---|---|
| Arrowhead | Laser scan of the bowl, ramps and press tower | USGS 3DEP `MO_FEMANRCS_2020_D20` |
| Rose Bowl | Laser scan, and the National Register nomination for the 1922 bowl | USGS 3DEP `CA_LosAngeles_B23` |
| SoFi Stadium | Laser scan of the canopy | USGS 3DEP `CA_LosAngeles_B23` |
| Crypto.com Arena | Laser scan of the roof and podium | USGS 3DEP `CA_LosAngeles_B23` |
| Mercedes-Benz Stadium | Laser scan of the roof and walls | USGS 3DEP `GA_Statewide_2018_B18_DRRA` |
| Hard Rock Stadium | Laser scan of the canopy, masts, street-level decks and ramps | USGS 3DEP `FL_MiamiDade_D23` |
| Tottenham Hotspur Stadium | OpenStreetMap outline and published dimensions. **No scan.** | None |

Scans are from the [USGS 3D Elevation Program](https://www.usgs.gov/3d-elevation-program), in the public domain. Outlines, pitch centres and orientations are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The Rose Bowl nomination is [on the National Park Service site](https://npgallery.nps.gov/NRHP/GetAsset/NHLS/87000755_text).

The Environment Agency publishes a [1 m surface model](https://www.data.gov.uk/dataset/cf3f1137-c12b-44a1-a835-e80fe4a60b92/lidar-composite-digital-surface-model-dsm-1m) that should cover Tottenham. Its service refused every request when these were made, so it is the first thing to try if that preset is revised.

## Method

1. Crop the scan around the building, and turn it so +Z runs along the pitch and the pitch centre is the origin. Heights are above the playing surface.
2. Choose a base just inside the front row: an ellipse, or a rectangle with round corners where the front row runs along a rink. Cast a ray outward from it at each degree, along its normal.
3. Read four distances along each ray: front row, back row, outer wall, and the height of that wall. `src/survey/rings.ts` stores them.
4. `src/engine/plan.ts` maps row depth to those rings. Rows past the measured back row are dropped, which is what opens the corners at Hard Rock and lowers the ends at Arrowhead.
5. Roofs, masts, ramp towers and press boxes belong to no stand. `src/geometry/landmarks.ts` draws them from planes and curves fitted to the scan.

## What is measured and what is not

A scan from the air sees the top surface only. Seating under a roof is worked out from the published capacity, the outer wall and the sightlines.

| Venue | Measured | Estimated |
|---|---|---|
| Arrowhead | Both decks, rim, four ramp towers, press tower, field 13 m below the street | Row split, suites, façade detail |
| Rose Bowl | Rim, bowl, pavilion, light masts | Exact tree positions |
| SoFi | Canopy outline, and its surface to 0.6 m | Tiers, field depth, columns, where clear film meets metal |
| Crypto.com | Roof radius 71.2 m to 0.13 m, blade, podium. Section plan, court direction, suite floors and levels from published plans and photographs | Rakes, aisle widths, the size and order of the rooms on the event level |
| Mercedes-Benz | Eight roof planes to about 5 cm, walls, 94 m dome | All seating, field depth, which end is glazed |
| Hard Rock | 248 × 274 m canopy to 0.25 m, 82 × 136 m opening, 108 m masts, decks, ramp drums | Seating above the lowest rows, cable positions, video board positions |
| Tottenham | Outline only: 717 m round, against a published 720 m ring | Everything else follows published figures: front rows 7.97 m and 4.985 m from the pitch, a 34.1 m South Stand at 34°, 48 m overall height, 35–65 m roof spans |

The scan of Hard Rock was flown while the tennis court was set up inside, so its football front rows are inferred. The long building beside its near sideline is left out.

Seat colours and façade tones are by eye. These presets are concept models and are not endorsed by the venues.

## Crypto.com Arena, inside

The scan gives the roof and the podium. Everything inside them was set out from the published seating plan, the venue's own figures and photographs of games. `src/survey/crypto.ts` holds the numbers that several parts of the drawing share.

**The bowl.** The front row follows the boards of a 61 × 26 m rink, with round corners. Three levels stand behind it: the 100s, the 200s and premier sections straight behind them, and the 300s over the suites. Each section has the number the building gives it, and `sectionNames` lists them. The published plan skips 325 to 328, which is where the City View Terrace is, so that end of the upper level has no seats and its concourse is open to the floor. The model seats 18,968 with the floor, against a published 18,997 for basketball.

**Suites.** Floor A has 56 and floor B has 61 of 62, and both stop at the +Z end for a club two storeys tall. Floor C has 44 and runs all the way round.

**The floor.** The court has the team's apron, lanes and lettering. Courtside chairs stand on all four sides, the scorers' table and the benches on the -X side, and risers behind the chairs at the ends. Four flights of steps at the corners lead up to the first row.

**Over the floor.** One truss 20 m wide runs the length of the round roof, with lesser ones across it, catwalks with their lights, and two lines of ducts. A board with pictures all round hangs under it. Two screens and the championship banners hang at the -Z end, and the hockey team's at the other.

**The event level.** `src/engine/undercroft.ts` lays out a floor under the main concourse, and `src/geometry/undercroft.ts` and `src/geometry/room-kit.ts` draw it: a passage in from each corner, a corridor all the way round, and 45 rooms on its two sides. These things are published: the corridor, twelve dressing and locker rooms, a marshalling hall of 15,000 sq ft, a club, four suites on the corridor the players use, and the corner each basketball team's room is near. **The size of every room, and the order of the rest, are estimates.** So are the number of truck doors and the height of the ceiling. No drawing of this level is public.

Sponsors' names are left off rooms, which are called after what they are for.

`concourse.undercroft` in a project file switches this layout on. It needs a bowl with a round-cornered base, so it does nothing in the other presets.
