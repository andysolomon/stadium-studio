# Interior assemblies and paths

These are proposed assembly rules with completed work recorded below. See [the geometry contract](04-geometry-specification.md) and [audit](01-current-state-audit.md).

See the [implemented suite section and remaining limits](13-suite-results.md) for the current single-level hospitality layout.

[IA-06](15-walk-results.md) coordinates the minimum aisle, room frames, landing cuts, ceiling, rakers and passage endpoints. `Walkway.omitted` reports an incomplete vertical connection. `lowLanding` records insufficient clearance in a ground pavilion. The 2.3 m test is a model diagnostic. The [IA-07 path audit](16-tour-results.md) checks the actual visit and specialist cameras and separately evaluates the withheld approaches. The original survey measurements below predate this change.

[IA-08](17-fitout-results.md) separates programme guests, requested fixed seats in fitted suites, geometric fit and illustrated seats. Hospitality reports the last three quantities. Use a rigid local frame for furniture and every support that moves with it. Reserve complete dining and lounge groups against room edges and obstacles. Finish levels are 10 mm for the substrate, 14 mm with the floor skin and a further 12 mm on rugs or team runners.

## Surveyed open bowls

The original README describes two visits as too tight. The present code makes the decision before measuring a route. Both have an alternate tunnel stop. To separate lack of volume from camera policy, the [probe](../../scripts/interior-audit.ts) sampled the centre of each lowest straight-stand walkway at t = 0.01 through 0.99. These are model dimensions in metres.

| Preset / side | Floor above field | Measured edge separation used by solver | Route width | Apron offset | Portal intervals |
|---|---:|---:|---:|---:|---:|
| Harbor Park north | 4.950 | 8.000 | 3.800 | 0 | 4 |
| Arrowhead north | 3.304 | 2.624 | 3.000 | −4.576 | 5 |
| Arrowhead east | 4.720 | 0.624 | 3.000 | −6.576 | 3 |
| Rose Bowl north | 3.950 | 6.096 | 1.896 | 0 | 9 |
| Rose Bowl east | 3.980 | 1.535 | 3.000 | −5.665 | 7 |

All 12 routes across these three designs report hosts and accessible true. No upward ray from the route floor intersected its own first deck's Stepped deck or that stand's frame between 0.02 and 2.3 m. This is a limited negative result. It excludes furnishings, ceiling systems, glazing, adjacent decks, other stands, roof, terrain and width of the camera body. The floor itself was assumed at the solved route level. The North route probes in the board show a broad sightline at Arrowhead and a tighter corridor at the Rose Bowl. The independent ways tour shows actual portals. No conclusion about real venue accessibility follows.

The nominal depth gate is in `engine/circulation.ts:171–176`. The physical width uses the smallest of three samples. The fallback at 188–199 moves the aisle under the rake using a negative apron. Floor slabs in `geometry/concourse.ts:200–218` use shifted nominal depths, while `render/cameras.ts:78–82` moves by true metres. That distinction matters most on a compressed ring. Test the slab footprint first, then overhead clearance, path curvature and side clearances. A grade correction or changed survey is not warranted by this evidence.

## Placement contract

| Assembly | Resolution and acceptance |
|---|---|
| Terrace, portal and team exit | Use row-specific cuts and the same passage endpoints for slab, retaining walls, trim, section numbers and floor. Retain `passages` and `walkoutOf` as distinct operations. Check head at every slope break against the lower of soffit and structural limit. If the available height is too small, report it before drawing a forced minimum. A team exit must retain its field datum and uninterrupted path to the room. |
| Bowl steps and guard | Use local heights on both edges, break a rail at a real landing or opening, and seat each post on an exposed tread. At Tottenham sw:2 rows 11–12, endpoint rises differ by 0.43667 m. The current half-step convention at the far end leaves approximately 0.482 m then 0.046 m before overlays. Recheck with a common transition strip. Preserve the independent `stairPlan` and switchback routines for vertical circulation. |
| Public and club route | Resolve a clear strip between actual bay faces and reconcile adjoining levels at joints. Reserve shaft footprints and stair wells before floor tiling. Resolve hangers, signage, beams, duct and light zones from the lowest clear ceiling. Where the stand is open to sky, retain daylight and guard exposed edges. A generated ground pavilion does not automatically admit a camera under its seats. |
| Suites, lounges and media | Use the glazed arc for capacity and room cuts. Share floor, ceiling and return boundaries with structure. Rear guards stop at a protected wall and resume at exposed edges. Place supports in partitions where feasible. If exposed, reserve their footprint in fit-out and view checks. Keep the commentary view and open camera platform distinct. Validate a two-row brief against illustrated balcony depth. Report illustrated chairs separately from guest demand. |
| Furniture and finishes | First allocate true usable polygons after structural and circulation exclusions. Seat and counter bases meet the slab. Counter, buffet, door swings, overhead fixtures and partition openings must fit without occupying the clear route. Vary grouping from the venue's existing look and a stable bay key. Use the same clipping and footprint checks for dressing stalls, press tables, museum cases, first aid, toilets and shops. |
| Tours | Generate candidate poses from the actual resolved room or route. Check eye and near plane, forward view, floor support, stay inside a swept clear path and traverse joined shots. Inspect start, hold, end and intermediate points on both wide and narrow curves. Keep failures as named diagnostics. Do not restore skipped visits or relocate cameras to mask geometry without evidence. |

## Current tour inventory

`render/tour.ts` selects entry, approach, tunnel, end, balcony, farthest seat, floor and aerial as available. `render/tours.ts` groups food and bars, circulation, hospitality and team rooms. Some destinations require at least two stops. The suite view uses a hospitality bay on the balcony, or the room side of the glazing when there is no balcony. Keep the independent room shot for checking the fit-out. The seven surveyed looks supply different material and programme evidence. A generated dressing or press room can be fitted as a shop-sized slot. The stored role needs to remain distinguishable from a literal shop in exclusions and QA.

[IA-11](20-hospitality-study.md) derives possible floors only when the Section study is enabled. Read the solved suite module count and retain existing placements. Compare candidate envelopes against the adjacent tiers, walks, stair shaft and measured wall. Keep modelled and hypothetical totals distinct. Do not assign a surveyed floor from a programme total.

Preserve the present one-level suite option for old projects. Multiple suite or intermediate floor levels are a later extension only after the single-level case is spatially valid. A new editable floor system would require a separate migration and UI decision.
