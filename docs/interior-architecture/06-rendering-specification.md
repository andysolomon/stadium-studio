# Rendering and visual checks

Proposed changes follow the deck, seat and envelope fixes. [Product data, rendering sources and reuse constraints](research-components.md) give the rationale for each material family and test.

The [GLB colour follow-up](12-corner-flights.md#glb-follow-up) bounds vertex colours in the private export model only. The live lighting and renderer remain unchanged.

## Implemented visibility and suite finishes

[IA-09](18-lighting-results.md) registers the bottom edge and height of opaque partitions with the existing per-concourse lamp grid. Test the finite source-to-vertex segment. A hit must be between the two endpoints and within both the height and width of the wall. Omit glass and door openings. Preserve the ambient term and visible two-sided falloff. Keep the same bake on the worker, immediate and distant paths.

Suite floors, ceiling undersides, returns, doors, counters and upholstery use the resolved lounge palette. Apply colours to the existing faces. Keep concrete on exposed slab edges, the balcony and the outside of the ceiling. Changes to lounge style or accent invalidate the suite batch. Verify all four palettes in daylight and at night, especially dark timber beside the rear wall.

## Camera demand and geometric bounds

[IA-10](19-streaming-results.md) applies current visibility and 40/9/6 px/m demand to pending worker replies. Retain an occupied room while a distant outline is in flight. Check the request again when the view changes and keep the current geometry if the answer is obsolete. Preserve the complete unstreamed export. The static surface box and sphere use final stored coordinates. Broad triangles retain their original order, with fine faces in reverse order after the draw cutoff.

## Keep the two existing lighting paths

* `src/render/lighting.ts:47–98` sets sRGB output, ACES filmic tone mapping, a PMREM room environment, hemisphere, fill and sun, optional event lights and a scene-sized PCF shadow. Shadow maps are 2048 square at Standard and 3072 at Fine. The contact sheet on the ground is a footprint approximation. It cannot show the seat foot meeting its tread.
* `src/geometry/concourse.ts:190–236,350–368` integrates local light into vertex colour for covered walks, with coarser panels at distance and chunks of 4,096 vertices. `surface.ts:Lights` bins sources spatially. `render/appearance.ts:61–96` uses unlit, untone-mapped basic materials for interior finishes, graphics and lamps. Metal and glass receive scene lighting. A luminaire mesh and a baked source have distinct jobs. Keep those separate.
* `src/geometry/skins.ts:11–19,97–111` generates fourteen finishes with seeded variation. Floor UVs use world scale. Walls use run distances in `Frame.clad`. `Materials` pools by mode, finish and texture. Overall palette choices, material ID, wireframe, white model, exploded table and transparent modes must keep functioning.

## Proposed finish rules

| Host | Change | Inspection |
|---|---|---|
| Precast riser, cast slab, painted edge | Differentiate tread, riser, reveal and soffit using existing concrete colour. Run joints between actual panel endpoints. Use a narrow bevel or edge strip at nearby nosings only. Keep sharp normals at riser edges. | Aisle and shell views at 0, 5 and 19, then unlit geometry to distinguish an inverted surface from a darker one. |
| Frame, rail, mullion and base shoe | Split coated steel, exposed metal and aluminium by finish. Keep repeated frames in batches. Recess the glass and resolve joint contact before adding highlights. | Check balcony top and feet against the slab and inspect both directions through glazing. Avoid coincident panes or changed exterior opacity. |
| Moulded chair, padded pan and bench | Retain instance colours and geometry sharing. Use softer highlights on upholstery, hard edges on brackets and a common footprint at all LODs. | Compare terrace at 0 and 20 with a Bench control at 22. Validate the selected seat, contact and mosaic after editing. |
| Floors, panel walls and ceilings | Reuse polished slab, tile, timber, acoustic panels and painted finishes. Use true metres around the bay. Add rubber or commercial finish only where a host specifies it. Close wall bases at the finished floor, coordinate lamp grid and panel joints. | Follow 0, 18 and 22 from route to room. Check texture direction on curved returns, no duplicate floor layers, no skylight through a closed ceiling. |
| Club and suite | Carry the existing Look through door, rear wall, counter, seating group and ceiling. Keep lights and furnishings supported. Split fittings by material only when required by appearance. | Compare the same suite inside views in the baseline. Validate recesses at Standard before adding Fine upholstery. |
| Signs and LED | Keep existing atlases and legibility. Derive destinations from the resolved route. Separate emitting surfaces from reflective housings. | Verify readability at the real stop, dark-to-field transition, exports and at narrow aspect. |

## Lighting experiment, after geometry

First capture an unmodified Daylight control, then repeat identical cameras under Golden hour and Night. Place a single test fixture in one closed room. Compare the wall-facing and back-facing vertices, adjacent room and open doorway. The current absolute dot product accepts both directions and the falloff does not test wall occlusion. If leakage is visible, gate baked contributions by sharing an envelope or a visible opening before increasing light count. Use contact falloff only at verified supports. Check bright exterior exposure at portal exit, shadow bias at the deck edge and depth sorting for adjacent panes. Avoid compensating with a global exposure shift.

Keep the current shadow update policy, shared maps, anti-aliasing and no extra full-screen pass as controls. Evaluate ambient occlusion or a local reflection probe only against an unresolved, measured defect and [performance limits](09-performance-budgets.md). Inspect both GLB and OBJ material fallbacks. A viewer that ignores unlit or transparency extensions may differ. Record that difference independently from model geometry.
