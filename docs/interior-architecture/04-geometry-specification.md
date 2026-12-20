# Proposed shared geometry

**Geometry contract.** Extend the pure solver at the existing Deck and Walkway boundaries. Keep Layout as the product consumed by the editor, workers and exporters. The current plan, section, seat spans, programme and frame abstractions already do most of the work. A second stadium model would duplicate them. The [implementation record](11-terrace-results.md) distinguishes the implemented changes from future proposals. The existing schema is unchanged.

## Implemented passage and frontage boundaries

[IA-07](16-tour-results.md) uses `passageAxes` for the actual centre of each pair of door and mouth jambs at the opening floor. The lining and both tours use these endpoints. The wall cut is the intersection of each vertical panel with successive splayed lining sections. Bound it in height by the floor and soffit at each crossing. Only the opaque wall is cut. Its cap, separate glazing and surrounding panels stay in place. Frontage panes and sills join their own jamb stations by chords at the fitted depth. Never reuse the nominal arc width as the length of a recessed pane.

[IA-08](17-fitout-results.md) clips both edges of the actual faceted balcony to each room span. The seating frame follows the rear chord. The nearest guard and farthest glazing projections limit the usable depth. Each row fits its complete seat and back between the two end cuts. The guard section shares its panel top and cap underside at 0.92 m above the slab.

## Coordinates and ownership

Use metres in the field-centred right-handed world, +Y up. Keep C in millimetres only at the project and readout boundaries. Depth d increases outward from the plan origin curve, not necessarily by one physical metre on survey-fit returns. Along a segment t increases from 0 to 1. The same t on two offset curves can represent different lengths. A station must name its host edge. A point on a measured contour must identify whether wall clipping applies.

These are proposed value types, carried beside the existing records. They are smaller than a mesh and contain no Three.js objects, methods or closures.

```ts
type Station = { edgeId: string; metres: number; t: number }
type Boundary = { id: string; part: Segment; edge: Edge; path: Arc; knots: number[] }
type Run = { from: Station; to: Station }
type ShellStrip = {
  deck: string; row: number
  leading: string; tread: string; back: string
  underFront: string; underBack: string
  spans: Run[]; openings: string[]
}
type Opening = {
  id: string; host: string; kind: 'portal' | 'players' | 'well'
  cuts: { boundary: string; run: Run }[]
  sill: number; crown: number; landing: string
}
type SectionSample = { t: number; depth: number; floorY: number; limitY: number; source: string }
type Envelope = {
  host: string; front: Run; floor: string; section: SectionSample[]
  exclusions: string[]; exposedEdges: Run[]
}
type Conflict = { a: string; b: string; point: [number,number,number]; reason: string }
```

The boundary registry is per solve. Reuse Layout's Arc and Edge references where they already exist. Use plain IDs such as deck key, row index, boundary role and opening section. Keep lookup and sampling functions outside data. Reuse the current worker clone strategy for survey functions. Avoid transferring a vertex or object per seat.

## Resolution order

1. **Profiles.** Preserve side input modes, datum, gap and forward eye model. In `profiles`, D in the code is the rear eye distance. With front distance d, eye elevation R, next rise N and horizontal interval T including any landing, C = d(R+N)/(d+T) − R. Invert with N = (C+R)(d+T)/d − R. Example in metres, d=10, R=2, T=0.9 and C=0.09 give N=0.2781. Recover 90 mm before clamping. Test a cap, a landing and manual override. Record achieved C separately from target. An occluded first row is possible without a preceding eye.
2. **Corner correspondence.** Equal counts use integer row boundaries directly. Distinguish the back of row j from the front of row j+1, especially at a landing. For different counts, merge the two sorted sets of rational row breaks by integer comparison. Use the union for an edge strip at each tie-in, preserving neighbour heights exactly. Keep seating indices on existing rows. Where two risers meet one across the transition, explicitly terminate the extra riser in a support or aisle zone and flag any affected seats. Do not silently generate a tilted seating ramp, renumber rows or fill a designed opening. Verify on built-in asymmetric cases before applying beyond diagnostics.
3. **Deck shell.** Give each row one horizontal tread in section, a riser to the preceding level, an optional level landing and a positive-depth slab. The trailing underside is back minus thickness. Its successor starts from that identical edge across both endpoints. For an intact join with a changed thickness use a declared vertical return. Share tangent and position at rounded joins where intended. Retain a hard crease at square and diagonal joints. Sample through the same plan knots across each neighbouring patch. Cut a union of sorted openings, split at all host and rim breaks and close exposed ends only. Test directed edge incidence on the isolated shell, accounting for deliberate open boundaries. Validate bounds, winding and area after triangulation, including at coincident clamped survey points.
4. **Openings and steps.** Convert each row's cut from metres on that row's arc to a station. Carry both side traces down the opening, not a single fraction borrowed from the first or last row. Tie portal walls, header, passage, signs, handrails and exclusion runs to those traces. A reserved accessible or disabled span retains slab. Each aisle samples both edges of successive rows, splits rise using the chosen scenario's stair assumptions and lands exactly at both ends. Handle zero rise, level landings and the transition between two step counts explicitly. Anchor guard feet only to exposed supporting runs.
5. **Envelopes.** Resolve each candidate floor against the actual underside strip, raker, vertical shafts, walls and adjacent tiers. Use the tighter of all overhead limits at each station. Include all breaks, both faces and extrema, then adaptively subdivide where the boundary departs from the chord. Where no reliable bound exists report unresolved fit. Keep usable width distinct from nominal depth. Reserve the route, portal and landing before placing fit-out. A minimum headroom constant is a feasibility test, never permission to extend a ceiling through a host. [Assembly rules](05-interior-specification.md) govern conflicts.
6. **Seats.** Map each solved pivot into the retained tread polygon. Test pan, armrest, base and back footprints in local coordinates transformed by the same width and yaw as seatTable. Use adjacent spans plus a spatial index at row ends and cross-row joins. Broad phase uses row bounds, narrow phase uses oriented polygon overlap and vertical intervals. Keep Bench and Terrace separate. Report a conflict before proposing adjustments. A change to an explicit orientation, seat count, spacing or address must be reviewed with capacity, CSV, saved seat views and mosaic fixtures.
7. **Consumers.** Pass resolved values to bowl, frame, suites, tunnels and drawing. Derive camera paths from the same anchors. Keep stage explosion and camera visibility out of the solver. Full export and streaming must agree on boundaries even when detail differs. Do not include the detailed room pass in the repeated capacity search.

### Implemented junction rule

[IA-03b](12-corner-flights.md) consumes the two existing grids in solved depth order. This includes gaps at their actual depths. A constant station inside every row’s clear end half aisle separates the shared flight from the seated terrace. The strip follows the longer stand and returns vertically to the shorter row grid. The landing and guard share the same station and last stand level. The rear slab closes to the existing support edge. The flight stops at the first measured cut, players' route or portal: at the corner row in front of an opening in the strip, or at the corner row holding the start of a stand row opened at the joint ([obstructed joints](25-obstructed-joints.md)). Rows behind keep their own profile. No new row or saved boundary record is needed.

### Implemented suite section

[IA-05](14-chair-results.md) uses the same local prisms, seat scale and instance poses as the Fine chair. A whole-bowl grid admits neighbours across rows and decks. Each plate must fit the retained tread in plan. The complete chair must also stay within the assigned span. The two checks distinguish an overhang into a reserved strip from an unsupported foot over a physical opening. The check reports the original IDs without changing placement.

[IA-04](13-suite-results.md) shares the suite floor and rear edge between room placement, supports and guards. The plan uses the arc of the host glazing to convert metres to stations. Width, wall endpoints, local room offsets and camera placement now use that datum. A support that can pass behind the occupied band keeps the original base and upper bearing. The horizontal members clear the underside of the suite slab and the top of the room. The open concourse edge or outer frame limits the transfer. An exposed landing retains its own guard.

[IA-12](21-band-review.md#adopted-transfers) checks the same transfer path in the temporary Plan and Section studies. Only a floor with transferred supports uses the 2.25 m corridor. The rear strip must accommodate the corridor and the projected post footprint must leave a 1.2 m route. Otherwise the floor retains the post-line alternative. Stair and lift links keep the 1.8 m landing width.

[IA-13](22-fixed-posts.md) treats a fixed post in the ordinary corridor separately. Subtract the projected post footprints across the occupied frontage and all exit bays. Use the first common strip that leaves at least the project route minimum while reserving the shaft band and landing. Check its measured separation and the approaches before accepting a wider floor. The corridor boundary, walking centreline and post faces are distinct.

[IA-14](23-transfer-walks.md#rule) applies the same route rules to transferred floors. The lane runs from the deepest transferred post face to the corridor wall and must be at least the route minimum. Walks follow its centre, include the full corridor crossing and end at the centre of the clear link. Door approaches are 1.2 m wide. On every floor, with or without a lane, a walk includes the full corridor crossing.

## Caching and tests

Extend `geometryKey` and affected slot signatures only with the boundary inputs they use. Include both endpoint heights and depths, opening traces, landing ownership and fit revisions. A changed suite guard invalidates its adjacent bowl trim and suite slot. A colour-only edit should not invalidate seat geometry. A support relocation affects both adjoining envelope and structure. Retain worker revision checks and geometry disposal. Compare changed-slot output with a fresh model and the same project reloaded. The proposed IDs do not alter saved project IDs.

The first two milestones now test profile alignment and actual emitted edge incidence in separate changes. Preserve existing seat counts where the fix only alters underside geometry. A capacity difference from a correction to top surfaces requires a before/after address diff. Do not adopt new sightline targets, new automatic fit defaults, a different plan family or a new renderer as part of either patch.

## Implemented concourse section

[IA-06](15-walk-results.md) stores a transient arc and sample stations on each solved walkway. Along a segment, measure frontage on its outer arc. Across it, take physical offsets from the two unclipped edges at the solved floor elevation. The inner room front lies at the signed apron offset, the outer front at minus the outer band depth. Use the smaller normal projection of the separation. At an opening split the structural slab at both edges of the void and the back of the top landing. The cut is local to the shaft depth. Floor finishes do not count as structural support.

A single band depth still applies throughout a segment. Wedge east illustrates why this can reject a locally feasible shaft. The audit and the solver expose unresolved fits. Further work on variable room bands should preserve shaft alignment and repeat the passage, landing and route checks.
