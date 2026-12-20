# Existing generator and defect register

For corrections since this audit, see [terrace results](11-terrace-results.md).

Baseline commit `3b8da41d55a6d1e2dbc5df58d0a0cb7587d30090`. Line references below are to that revision, relative to `src/`. Model measurements refer to generated designs in metres. They say nothing about defects or clearances in the real buildings. Reproduce with [the capture and probe instructions](08-validation-and-testing.md). IDs link to [the work sequence](07-implementation-roadmap.md).

## Dependency map

```text
model/project + presets + optional stored brief and survey ID
    ↓ readProject ← storage/library ← JSON or IndexedDB
app/store.install ← edit / preview / history ← ui/TierEditor, Shape, Systems
    ↓ boundsKey changed                   ↘ unchanged → reuse Layout
engine/layout.solve ← engine/plan ← survey/rings or engine/form
    ├─ profiles → makeDeck → rows, spans, holes → seatAt → engine/artwork
    ├─ zones, roof coverage, warnings → engine/event.planEvent
    └─ planWalks ← interiors/brief, character, program, modules, standards, benchmarks
         → Walkway, Bay, rooms, gantry, fit
    ↓
render/model.StadiumModel.update ← geometry builders → Surface/Sweep → Parts
    ├─ workers/rooms → geometry/transfer → replacement walk slots
    ├─ render/stage → appearance, lighting, navigation → WebGL, picking, PNG
    ├─ render/tours → tourPose → navigation (also reads generated frames)
    └─ export/model → independent full model → GLB or OBJ
Layout also → ui/Drawings (SVG), Capacity, Mosaic, export/files.seatCsv
```

### Authoritative inputs and representations

* `model/project.ts:71–81,114,143+` validates one to four tiers, 1–100 rows each, 0.65–1.5 m tread, 0.4–0.8 m pitch and a 100–300,000 **target**. These are editor limits. `model/presets.ts:9–55,116–330` sets stand defaults, sport, optional floor, survey and per-venue overrides before validation. The default is preset 0. Project IDs vary, design seed is stable. `app/store.ts:143–218,227–250` validates selections and seat addresses, maintains undo, held previews and linked edits. `storage/library.ts` queues writes, reads settled projects and reopens through validation. No meshes or resolved rooms belong in persistence.
* `engine/layout.ts:221–289,357–359` owns the solved layout. `engine/capacity.ts:fitCapacity` searches linked unlocked tiers using the cheaper solve with details disabled, also used via `workers/capacity.worker.ts`. `engine/event.ts:338+` fits event configurations separately. A concert's floor seats and blocked seats are distinct from the permanent bowl. Site context in `site/data.ts`, `site/map.ts`, `site/illustrative.ts` and `render/stage.ts` surrounds the building and is an optional export.
* `engine/plan.ts:12–65,67–155` uses a floor including runoff, local (u,v) = (−Z,X), Y up. North faces from negative X, east from negative Z. Four sides alternate with four corners. `Edge` stores endpoint depths and heights. Straight sides, square turns, diagonals, quarter circles and ellipse normals have distinct evaluators. Trim is part of the plan. `arc` uses analytic lengths where possible and 64 sampled chords otherwise. `atDistance` binary-searches the cumulative table. `subdivisions` uses 1, 2, 24 or 32 segments for swept bands. A plan station, true distance and nominal offset are different quantities.
* `survey/rings.ts:91–140` expands knots into angular tables. `engine/form.ts:170–242` supplies drawn outlines, with `engine/reshape.ts` handling edits. `plan.survey` also exists on drawn forms. `surveyed` keeps row depth until bounded by the outer wall, then stretches the rear zone. `rowLimit` subtracts measured front from rim and `sample` can cap Y at the wall. `layout.makeDeck:87–97` clips at 96 intervals. `geometry/landmarks.ts` and `survey/sofi.ts` treat venue-specific features separately. See [survey provenance](../surveys.md) for overhead visibility and inferred seating.
* `layout.ts:22–59` accumulates front setback, preceding tier overlap, concourse or suite separation, slab and elevation. Manual uses the supplied rise. Sightline uses midpoint eye distances, target millimetres, a minimum rise and rake cap. The first row has no preceding eye. `makeDeck:81–169` divides each midline into sections, reserves aisle halves, clips survey gaps, subtracts openings, then centres whole seat modules in spans. Closed and accessible regions exclude seats but retain slab. `teamsOut` reserves a separate way to the field. Corners use the lesser row count and sample each neighbour at fractions of its profile. `seatAt:309–317` blends the inward normal and centre gaze. `engine/artwork.ts:106–116` writes yaw, width scale and translations into the same instance order used by picking and colour.
* `interiors/brief.ts:briefFor` and `character.ts:characterOf` resolve default programme and appearance separately. `interiors/program.ts` uses `modules.ts`, `standards.ts`, `benchmarks.ts` and normalised `survey.ts`. This dataset differs from the seven plan surveys. `engine/circulation.ts:18–48,149–246,246–535` constructs two bands, reserves shafts and passages, fits named places then distributed demand, returns shortfalls, suite fronts and press rooms. `walkway` uses the first portal's elevation or a fallback, sometimes the rear row for an overlook. Nominal depth determines eligibility, three measured widths inform fit, and negative apron moves the route under the seating. The brief, fitted units and geometry are separate. [Existing interior research](../interiors.md) already documents missing intermediate levels and inferred finishes.

### Mesh and display ownership

* `geometry/bowl.ts:8–18,33–90,91–167` cuts bands through stepped treads, vertical faces and a sloping soffit, closes ends, draws front trims, ribbons, parapets, aisle overlays, intermediate steps and guards. `geometry/surface.ts:64–285` writes indexed positions, flat normals, colours and UVs. `Sweep.band` shares plan knots. `slab` closes edges. `geometry/types.ts:Parts.emit` attaches layer, target, lift and finish. `geometry/structure.ts:14–157` places rakers, supports, landing slabs and transfers, accounting for tunnels and some concourse volumes.
* `geometry/concourse.ts:185–368` yields work between assemblies, cuts wells, lays slabs and assembles walls, signs, ceiling and fit-out. `interiors.ts:27–112,278–354` orients a Frame by wall tangent and dispatches drawBay/drawRoom. `food.ts` handles club, bar and stand, `players.ts` dressing and press, `stairs.ts:83–173` vertical circulation, `ceiling.ts` services and luminaires. `tunnels.ts:306–414` interpolates a sampled headroom line for each Passage. `walkout.ts:33+,235+` is a different route with its own flights. Suite slabs, glass and furniture are in `structure.ts:158–244`, media gantry at 246. This is already a substantial assembly system.
* `render/model.ts:44–63,93–150,161–236,237–388` keys slots by structural signatures, shares chairs, paints instances separately, removes unused slots and disposes unique buffers. Full walks are optional for interactive streaming. `workers/rooms.ts` packs typed arrays with texture markers via `geometry/transfer.ts`. Stale work is checked against current signatures, with local generation as fallback. Screen scale controls loading. Sorted small faces are skipped via draw range. `render/stage.ts` manages WebGL2, dirty frames, cuts, DPR and navigation. [Rendering analysis](06-rendering-specification.md) covers light and material ownership.
* `render/cameras.ts:17–97` supplies seat eye, framing and walk routes. `render/tour.ts:planTour,inside,tourPose` builds the main visit, `render/tours.ts:23–166` finds fitted bays and specialist stops, and `app/tour.ts` manages playback. `render/navigation.ts:54–64` maps poses into cameras. The app overrides lighting and crowd transiently. The baseline fixes light to isolate geometry.
* `export/model.ts:18–103` rebuilds a separate model with full walks, loads art and optional context, filters scope, then writes instanced or expanded GLB or calls `export/obj.ts:objFile`. Disposal is in finally. `export/files.ts:17–57+` covers project, image, SVG and seat data. `ui/Drawings.tsx:113,180` draws schematic plan and section from Layout. A clipped 3D image is a different diagnostic.

## Defect register

### A01 · P0 · Repeated and skipped corner levels · confirmed

`engine/layout.ts:55–59,83,104–112,160–166`. Multiplying a fraction by the row count can land just below an integer. Port Union (5), ne:0, zero-based row 15, has a zero rise at both ends. The following rise is doubled. The same signature occurs in 6, 8, 11 and 22. A steep reported maximum can therefore be a sampling artefact. For unlike profiles the shorter corner interpolates depths across more than one adjacent tread and stores only the left reference clearance. This last metric is a proxy, not measured local C. Preserve the straight profile and existing seat addresses, index equal counts exactly, then resolve nonmatching boundaries explicitly. Depends on profile and landing semantics. Medium effort, high effect on counts, picking and saved seats if depths move.

### A02 · P0 · Discontinuous soffit and repeated landing · confirmed

`geometry/bowl.ts:98–113` subtracts the rise at end 0 from both ends of the leading underside. At end 1 the mismatch is the difference of the two rises. The probe compares actual sampled world endpoints before float-buffer conversion, excluding row pairs with holes. Nonzero after rounding to 0.00001 m does not mean a visible crack of that size everywhere.

| Preset | Mismatched pairs | Example, row zero-based | Vertical delta (m) | Plan delta (m) |
|---|---:|---|---:|---:|
| 18 Arrowhead | 274 | ne:0 r1 | +0.08837 | 0 |
| 19 Hard Rock | 44 | ne:2 r2 | −0.54000 | 0 |
| 20 Tottenham | 64 | sw:2 r12 | −0.43667 | 0 |
| 21 SoFi | 80 | ne:3 r20 | −0.00166 | 0 |
| 22 Rose Bowl | 288 | ne:0 r28 | +0.02813 | 1.1 |

For Rose Bowl, the preceding corner back already reaches the next profile front including a landing. The renderer subtracts the landing again. Four such plan discontinuities appear. Reuse the previous underside boundary on intact joins and assign each landing once. Depends on A01 for unequal rows. Medium effort, high risk around portal reveals, rim cuts and concourse clearance. Never weld intentional openings.

### A03 · P0 · Occupied suite volume and rail conflicts · confirmed

`geometry/structure.ts:43–65,114–157,158–225` avoids portals and selected concourse bays when placing supports. It has no equivalent suite occupancy constraint. The field view from the first north suite at Port Union is visually obstructed at both quality settings. A lateral ray through its central 80% at 1.6 m above floor, half depth, hits Columns and transfers at (−73.89, 12.12, 41.41703). Rays hit the frame in 19 suites in 5, 15 in 6 and 19 in 21. A column in a room is not intrinsically a defect. The missing coordination with circulation, furniture and sightlines is.

Independently, `bowl.ts:159–162` runs the rear guard at rear depth even behind suite glazing. On the default straight stand the glass is at rear − 0.76 and the counter spans 0.715–1.285 behind glass. The guard at 0.76 therefore passes through the counter volume. See 0 and 5, Suite inside. Reserve shared room and edge extents, integrate intentional supports into partitions, resolve guard ownership. High effort and regression risk to structure, explosion, near-room LOD and exports.

### A04 · P1 · Unequal frontages · confirmed

`layout.ts:247–253` fits counts on the zone back. `engine/circulation.ts:458–462,496–519` uses a different glazed edge and divides distances by total length. In Tottenham north room index 13 the nominal 6 m spans 6.66402 m on the solver's arc table. Summit Park's worst suite differs by 0.37699 m. `geometry/concourse.ts:225–236` also reconstructs frame width as parameter span times outer length despite `place:237` recording metres. `geometry/interiors.ts:27–60` interpolates parameter locally. Carry edge-specific arc stations through all three. Medium effort, high risk of changing fit and named-room locations. No out-of-range suite endpoints observed in this preset sample.

### A05 · P1 · Physical seat overlap · confirmed for detailed pans

`engine/layout.ts:128–135,309–315`, `engine/artwork.ts:106–116`, `geometry/seats.ts:9–30`. Arc pitch alone ignores the projected depth of turned chairs. See [component measurements](research-components.md) for same-span q2 pan tests in Tottenham and Hard Rock. Bench contacts require a different interpretation. Audit footprint and support before changing orientation. High effort, high risk to capacity, artwork, editing and exports. Do not override explicit direction settings.

### A06 · P1 · Tour gate is categorical · confirmed behaviour, cause of historical omission unresolved

`render/tour.ts:95–106,149–181` bypasses inside for every survey-fit plan without a roof, including drawn forms. `render/tours.ts:93–113,157–166` can still offer actual tunnels. The Rose Bowl and Arrowhead both show usable views at sampled points. See [route measurements](05-interior-specification.md). Preserve current tour behaviour pending a geometric path test. Medium effort, medium risk to supported stops, joined moves and existing tour assertions.

### A07 · P1/P2 · Secondary details and rendering

* `geometry/structure.ts:173–203`, `geometry/surface.ts:280–282`. Default balcony glass stops 30 mm below the top rail bottom, seats start 10 mm above slab. Verified vertex measurements in [component study](research-components.md). Reuse balcony anchors. Small effort, low risk except on compressed rings.
* `geometry/bowl.ts:63–89`. The optional intermediate step uses only end 0 rise and half the rise, and skips landings. The four-row rail uses one parameter for both ends. Asymmetric stairs can miss the opposite edge. At Tottenham sw:2 r12 the far edge gets approximately 482 mm followed by 46 mm before markings, as [the section probe](research-sections.md) shows. Resolve local heights after A01–02. Medium effort, medium risk.
* `geometry/surface.ts:48–60`, `render/appearance.ts:61–96`. Baked falloff uses the absolute normal dot product without wall visibility. Brightness through opaque partitions is a hypothesis requiring an isolated fixture test. Suite interiors visibly repeat the same plain counter and wall treatment across styles. Extend finish and light assignment after A03–04. Medium effort, risk to batching, exposure and export parity.
