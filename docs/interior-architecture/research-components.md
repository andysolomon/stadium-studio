# Components and real-time rendering

Research tracks C and D • 15 December 2026 • code at `3b8da41`

**Start by correcting support and clearance.** A solid seat pan can intersect its neighbour even when seat centres lie exactly one module apart along the row. A continuous handrail can float clear of its glass. Both conditions occur in generated geometry. Changing the lighting would leave them in the model and in exports.

This note separates measurements from the repository, published product dimensions and proposed checks. All project coordinates below are in metres. The catalogue dimensions apply only to the identified product and configuration. No site dimensions were obtained by scaling photographs. No construction or regulatory conclusions follow from these comparisons.

## Measurements on the current generator

### Adjacent pans

I evaluated all 25 unchanged presets with Bun, using the same `seatTable` matrices as the renderer. At detail 2 the first cuboid in `chair` is the pan. Its 24 vertices define an exact local box. I transformed the box axes and centre, tested the four horizontal separating axes of each pair, and checked vertical overlap separately. This works here because the matrices leave Y upright, apply yaw and scale only across the seat. The test counts consecutive pairs **within one span** with more than 1 mm of overlap along every tested axis. The threshold filters numerical noise at touching joints for this diagnostic only.

| Preset | Style | Qualifying pairs / tested | Largest minimum horizontal overlap | Worst pair by deck, zero-based row, section and deck instance IDs |
| --- | --- | ---: | ---: | --- |
| Harbor Park, 0 | Folding | 0 / 61,938 | 0 | Control |
| Ridge High, 16 | Bench | 1,848 / 2,385 | 19.42 mm | north:0, 0, 4, 178–179 |
| Willow Track, 17 | Bench | 806 / 1,190 | 13.72 mm | north:0, 0, 4, 193–194 |
| Hard Rock Stadium, 19 | Padded | 388 / 62,770 | 16.67 mm | ne:0, 0, 0, 12–13 |
| Tottenham Hotspur Stadium, 20 | Padded | 1,910 / 57,512 | 24.55 mm | sw:0, 0, 1, 28–29 |
| Rose Bowl, 22 | Bench | 35,473 / 83,182 | 11.06 mm | ne:0, 0, 2, 40–41 |

The other 19 presets had zero detected pairs. A pair count alone cannot establish any reduction in capacity. For benches, adjacent segments may intentionally represent a single plank. The intersections of separate padded seat solids are unambiguous. The test cannot clear armrests, backrests, neighbouring rows, adjacent spans, corner joints, supports, aisles or openings. The results describe the Fine mesh, regardless of whether automatic detail would select it at a given camera.

**Why this happens.** `src/engine/layout.ts:132–134,309–317` packs by distance along the path and allows seats to face toward the centre. `src/engine/artwork.ts:106–116` scales local width by `min(1.4, spacing / 0.5)`. `src/geometry/seats.ts:9–30` retains the full pan depth. At the worst Tottenham pair the pitch is 0.475, the scaled width is 0.4256 and the depth is 0.378. Projecting the separation onto the chairs' rotated axes leaves less room than comparing pitch and width suggests. Repeating the test with only `p.seating.direction` changed to `Normal` still yields 1,153 Tottenham pairs. `Center` yields 7,550 there and 4,238 at Harbor Park.

**Decision.** Preserve seat IDs, paint, counts, orientation controls and surveyed paths during the investigation. Resolve local footprints and support faces alongside the seat poses. Diagnose collisions before changing any capacity rule. For individual chairs, evaluate feasible shell widths and setbacks using the same oriented footprints. Flag incompatible manual settings explicitly if a credible shell cannot fit. For continuous benches, test a plank swept by span with joints at openings, retaining individually addressable positions for counting, picking and colour.

<details>
<summary>Reproduce the pan test from the repository root</summary>

The vertex selection relies on the current order of `Surface.box` faces. A future regression test should consume a named footprint from the seat definition and separately check the rendered vertices.

```sh
bun - <<'BUN'
import {makePreset,templates} from './src/model/presets'
import {solve} from './src/engine/layout'
import {seatTable} from './src/engine/artwork'
import {chair} from './src/geometry/seats'
import {Box3,Vector3,Matrix4} from 'three'

for (const [k] of templates.entries()) {
  const p=makePreset(k), l=solve(p)
  let pairs=0, hits=0, max=0, worst=''
  for (const d of l.decks) {
    const style=d.config.seatStyle ?? p.seating.style
    if (style==='Terrace') continue
    const g=chair(style,2), pos=g.getAttribute('position')
    const pan=new Box3().setFromPoints(Array.from({length:24},
      (_,i)=>new Vector3().fromBufferAttribute(pos,i)))
    const c=pan.getCenter(new Vector3()), half=pan.getSize(new Vector3()).multiplyScalar(.5)
    const m=seatTable(p,l,d).matrices
    function box(id) {
      const matrix=new Matrix4().fromArray(m,16*id)
      const x=new Vector3().setFromMatrixColumn(matrix,0).multiplyScalar(half.x)
      const z=new Vector3().setFromMatrixColumn(matrix,2).multiplyScalar(half.z)
      const radius=a=>Math.abs(a.dot(x))+Math.abs(a.dot(z))
      return {center:c.clone().applyMatrix4(matrix),radius,x,z}
    }
    for (const r of d.rows) for (const s of r.spans) for (let j=1;j<s.count;j++) {
      const id=r.first+s.first+j, A=box(id-1), B=box(id)
      const delta=A.center.sub(B.center)
      const depth=Math.min(...[A.x,A.z,B.x,B.z].map(edge=>{
        const axis=edge.clone().normalize()
        return A.radius(axis)+B.radius(axis)-Math.abs(delta.dot(axis))
      }))
      pairs++
      if (depth>.001 && Math.abs(delta.y)<2*half.y-.001) {
        hits++
        if (depth>max) {
          max=depth
          worst=[d.key,style,r.index,s.section,id-1,id].join('/')
        }
      }
    }
    g.dispose()
  }
  console.log(k,p.name,pairs,hits,(1000*max).toFixed(2),worst)
}
BUN
```

</details>

### Balcony and furniture contact

On Harbor Park's north stand, the balcony nose at parameter 0 is (−75.84, 13.48, 46.5). I sampled generated vertices within 51 mm in plan of this point. Relative to the balcony floor, the glazing spans 0 to 0.89, and the rail spans 0.92 to 1.00. There is a **30 mm air gap** and no intervening post. `src/geometry/structure.ts:173–178` sets the two heights independently. `Sweep.trim` in `src/geometry/surface.ts:280–282` takes the centre of the trim. The same gap appeared at the northeast balcony midpoint. The simple suite seats also start 10 mm above the floor at offsets 1.16 and 1.56 m behind the nose. `fitOut` at lines 188–204 centres a 0.50 m block at 0.26 and emits no foot. These are mesh measurements. Perceptibility varies with view.

```sh
bun - <<'BUN'
import {solve} from './src/engine/layout'
import {makePreset} from './src/model/presets'
import {suites} from './src/geometry/structure'
import {shifted,sample} from './src/engine/plan'
const p=makePreset(0),l=solve(p),z=l.zones[0],a=p.suites,d=z.decks[a.location]
const floor=shifted(d.back,Math.max(.1,d.config.rear-.76),.02)
const v=sample(l.plan,z.part,0,shifted(floor,-a.balcony))
for (const part of suites({p,l,q:2,image:()=>undefined},z)) {
  const pos=part.geometry.getAttribute('position'),edge=new Set(),seats=new Set()
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i)-v.x,z=pos.getZ(i)-v.z,y=pos.getY(i)-v.y
    if (Math.hypot(x,z)<.051) edge.add(y.toFixed(3))
    const back=x*v.nx+z*v.nz
    if (back>1.15&&back<1.57&&y<.1) seats.add([back,y].map(x=>x.toFixed(3)).join(' '))
  }
  console.log(part.name,[...edge],[...seats])
}
BUN
```

There are three separate questions for the suite renderer.

1. **What does a brief assume?** `src/interiors/standards.ts:224–225` uses 12 seats and 4 stools. `modules.ts:87–90` assumes two rows and an apron of twice 42 inches, or 2.1336 m. `program.ts:43–46` budgets guests accordingly.
2. **What fits the edited geometry?** `src/engine/circulation.ts:453–529` places rooms and uses the editable seat count for suite units. The default balcony depth is 2 m and requested seats per suite are eight. These are separate quantities from the programme assumptions.
3. **What is drawn?** `structure.ts:188–204` draws one line of chairs if detail is enabled and balcony depth exceeds 0.89. It caps count by width divided by 0.57 and spaces chairs 0.55 apart. A single resolved balcony arrangement should report requested and illustrated seats separately from programme guests. Define the edge, panel top, cap, support and seating setback together. An unfit second row is a reason to report limited fit.

`src/geometry/food.ts:306–319` also merits a contact test. In `seating` the rug ends at +0.028 while the sofa starts at +0.12 and lounge chairs at +0.14. The function emits no feet under them even in Fine. In `dining` chair supports only appear at detail 2. Preserve a visible supporting plinth or leg at spectator scale. Check the support against the local floor and rug in each group before adding upholstery detail.

## C • Product and project evidence

Unless marked otherwise these are primary manufacturer sources, high confidence for the named product. A product drawing establishes one feasible assembly. It does not identify the product installed at a surveyed venue. Undated entries had no reliable issue date in the consulted material. The linked drawings, product designs, photography and brand graphics remain with their respective rights holders. Only facts and design principles are used here.

### C1 • Seating, benches and terrace construction

- Ferco, [Sport Catalogue, ARC Lite, printed pp. 46–47](https://fercoseating.co.uk/files/brochure/hero_upload/Ferco%20Seating%20-%20Sport%20Catalogue_250801_14_Softcopy.pdf#page=24) and [ARC VIP, pp. 32–33](https://fercoseating.co.uk/files/brochure/hero_upload/Ferco%20Seating%20-%20Sport%20Catalogue_250801_14_Softcopy.pdf#page=17), file issue `250801_14`. I inspected both floor and riser mounting elevations. The Lite drawing shows a 500 mm module, 800 mm height and 220/545 mm folded/open depth dimensions. VIP shows 510–610 mm, 900 mm and 360/640 mm respectively. The side profiles change with seat state, and the support location depends on mounting type. These are full elevations, so comparing a pan depth alone to an open-chair depth would mislead. Separate pitch, pan, back, folded envelope and attachment face in `seats.ts`. Keep folded clearance as a distinct diagnostic. [Railseat, pp. 62–63](https://fercoseating.co.uk/files/brochure/hero_upload/Ferco%20Seating%20-%20Sport%20Catalogue_250801_14_Softcopy.pdf#page=32) illustrates integrated barrier and seat options. The current `Terrace` bar does not imply a particular rail-seat product.
- Daplast, [Sittem Premium, BIMobject entry, edition 1, 23 January 2024](https://www.bimobject.com/en/daplast/product/sittem-premium). The supplier lists 440 and 480 mm widths, a moulded polypropylene body and a spring mechanism. The listing alone leaves anchor coordinates, open projection and pitch uncertain. Use component-specific finish roles for seat shell, upholstery and metal supports. The tier-wide `plastic` tag in `src/render/model.ts:237–247` currently covers the entire shared chair.
- Belson Outdoors, [Compliant Bleachers specification sheet, p. 1](https://www.belson.com/instructions/compliant-bleachers-specifications.pdf#page=1), undated. The sheet specifies 8-inch rise, 24-inch row depth, 17-inch seat height, and a finished plank 1¾ by 9⅝ inches, approximately 44.5 by 244.5 mm. It distinguishes plank, runner, frame, crossbrace, posts, elbows and end caps. Use this as evidence for continuous bench construction and exposed ends. Its framed geometry does not establish a general stadium rake. Preserve the user’s `Bench` seating on concrete decks as a separate case.
- FP McCann, [Tottenham Hotspur Stadium, products supplied](https://fpmccann.co.uk/portfolio-items/fp-mccann-supplies-precast-concrete-units-to-tottenham-hotspur-stadium/), page timestamp 19 May 2026, and [NI/ROI Precast Product Portfolio, v1.0, p. 136](https://fpmccann.co.uk/wp-content/uploads/2026/04/NI-Precast-2026_LR.pdf#page=69). The supplied family includes curved and straight terrace units, separate intermediate step blocks, portal walls, landings and balcony units. No common slab thickness or support spacing is established. `src/geometry/bowl.ts:33–123` already generates steps, openings and soffits. Give the infill stairs and the portal wall ends the same row boundary samples as these surfaces. Use joint lines only at plausible component boundaries. Keep raker bearing lines in `structure.ts` aligned to the underside.

### C2 • Balcony edges, glazing and room boundaries

- Q-railing, [Easy Glass Max, base channels and specifications](https://q-railing.com/en/balustrades/systems/easy-glass-max/), undated. The supplier distinguishes two top-mounted and two fascia-mounted base profiles and an optional illuminated rail. A top channel consumes usable floor width. A face channel needs a slab return. In `structure.suites`, `concourse.guard` and `concourse.overlook`, choose a support face first, clip at openings, segment the glass along chords, and derive a cap from the panel top or explicit posts. The source supplies no universal rail height, panel length or permissible load for generated designs.
- Kawneer, [1620 / 1620 SSG Curtain Wall System, guide specification SPCD210EN, section 1.2.B, p. 1](https://www.kawneer.com/kawneer_files/products/4453%20-%201620-1620%20SSG%20Curtain%20Wall%20System/Specifications/SPCD210EN_1620%5Ef1620%20SSG%20Curtain%20Wall%20System%20-%20English/SPCD210EN.pdf#page=1), January 2024. A 50.8 mm visible face can have 152.4 or 190.5 mm depth. The specified pressure-plate and silicone options would read differently. Use that distinction when resolving suite mullions, recessed glass, sill and head. The current suite-centre profile is 80 by 150 mm, distinct from the 180 by 210 mm partition-end trim. Preserve that hierarchy without inferring glass thickness or a specific system from a photo.
- British Gypsum, [GypWall Single Frame A206138 MR2 (EN)](https://www.british-gypsum.com/Specification/White-Book-Specification-Selector/internal-partitions-walls/gypwall-single-frame/a206138-mr2-en), updated 23 October 2025. This specific assembly lists 97 mm overall, 12.5 mm board per side and a 3.6 m height limit. A **different** assembly, [deflection head CN-121-094, p. 1](https://www.british-gypsum.com/documents/construction-details-pdf/cn-121-094-gwsf-def-head-lf-en-30-minutes.pdf#page=1), October 2024, illustrates the wall head connecting to the soffit through a channel. Resolve the head against the host across both wall faces and distinguish full-height partitions from a kiosk lid. `Frame.run` in `src/geometry/interiors.ts:27–63` approximates bends with overlapping straight boxes, so adjoining walls need shared endpoints and trim ownership. These drawings cannot identify an applicable fire rating or a safe height for a modelled room.

### C3 • Ceiling, fixtures, finishes and shelving edges

- Armstrong, [Linear Lighting Integration, component list and steps 1–2](https://www.armstrongceilings.com/content/dam/armstrongceilings/commercial/north-america/installation-and-maintenance/linear-lighting-integration-suspension-system-layout-xal-lighting-installation-guide.pdf#page=1), ©2025, and [Linear T-BAR LED Lighting, zero-plenum detail, PDF p. 2](https://www.armstrongceilings.com/content/dam/armstrongceilings/commercial/north-america/data-sheets/linear-lighting-for-drywall-and-acoustibuilt-data-sheet.pdf#page=2). A reflected ceiling plan coordinates fixtures and tees. The drawing labels nominal 2 and 4 ft spans with rounded 60 and 120 cm equivalents. `src/geometry/ceiling.ts:22–47,92–127` already has a nominal 1.2 m grid and multiple fixture families. For finished ceilings, anchor lights to cells and trim the perimeter. For exposed ceilings retain the separate hanger model. Test fixture extents against signs and ducts at both ends of a slope. No photometry or universal plenum depth follows.
- Interface, [Carpet Tile Installation Guide, APAC 2023, section 08, p. 11](https://www.interface.com/content/dam/interfaceinc/interface/technical/apac/apac-shared-assets/installation/Carpet%20Tile%20Installation%20Instructions_APAC_2023.pdf#page=11). The diagrams distinguish 0.50 × 1 and 0.25 × 1 m planks with quarter-turn, herringbone or staggered layouts. A future carpet skin can encode course direction and stagger in a repeat without creating individual tiles. `src/geometry/skins.ts:11–16,95–110` and `Frame.lay` already support physical scale and world-aligned floors. Keep one continuous origin across a concourse. Use a room-local basis for directional finishes bounded by a threshold.
- Schluter, [DILEX-AHK, floor and wall cove detail](https://www.schluter.com/schluter-us/en_US/schluter-us/en_US/Profiles/Cove-shaped-Profiles/Schluter-DILEX-AHK/p/DILEX_AHK), undated. The illustrated aluminium profile uses a nominal 10 mm radius at inside tiled corners and at counters. This is useful for `food.room` and `interiors.toilets`. At 40 screen pixels per metre a 10 mm radius spans only 0.4 px. Represent it with a restrained texture or contact line until a close view justifies geometry. Never widen trim to cover a failed room joint.

### C4 • Hospitality and wayfinding

- Pedrali, [Malmö 232 / 236, dimensioned elevations, sheet 1 of 3](https://cdn-assets.pedrali.com/media/pedrali/media/assets/originals/documenti/st/st-malmo-232-236.pdf#page=1), issue 2023.0. Stool 232 spans 500 × 470 mm with 650 mm seat height. Model 236 spans 510 × 480 mm with 750 mm seat height. The frame and back define a footprint beyond the pan. Use the entire occupied furniture group as a placement constraint in `food.bar` and `clubBar`. Leave service and public circulation free. A catalogue stool does not determine required occupant clearance.
- Populous, [Tottenham Hotspur Stadium media kit](https://populous.com/uploads/2019/06/POPULOUS_THFC_Media-Kit_SMALL.pdf#page=9), 3 April 2019, pp. 9–11 and [p. 14](https://populous.com/uploads/2019/06/POPULOUS_THFC_Media-Kit_SMALL.pdf#page=14). High confidence for original design intent. Current operating counts may differ. The five-storey Market Place under the south stand, a 65 m bar, sky lounges at the back of the bowl and a glass boundary to the players’ route demonstrate distinct relationships to the building. Four 900 ft² super suites correspond to about 83.6 m² **each**. The same page separately describes Level 4 suites accommodating up to 21 people. Those facts do not define one area-per-guest ratio. In `circulation.planWalks` classify a bay by its actual view, headroom and adjacent route before selecting `drawRoom` or `food.club` furniture. A double-height room needs an explicit upper-floor opening.
- The p. 14 wayfinding photograph shows wall-mounted directions at a level change with different row and seat ranges. In `src/geometry/signage.ts:201–202` the two generic `ahead` messages alternate in `concourse.ts:334–349`. Derive destinations from the bays, gates and portal section IDs on either side of a sign. Check both approaches, reserve the sign’s mounting footprint in the ceiling, and keep the packed atlas. No club graphics or typefaces are needed.

### Asset decisions

Keep terraces, rails, glazing, ceiling systems, seating, furniture footprints, lighting fixtures, signage and repeated trim procedural. Their endpoints, widths, counts and cut-outs depend on the edited stadium. An original shared high-detail seat shell or loose chair could add useful silhouettes after contact and footprint validation. A separate mesh for each seat or tile would undermine current batching.

[BIMobject terms, sections 4.3, 4.4 and 4.7](https://business.bimobject.com/terms-of-service-eula/) distinguish permitted project use from incorporating the service into another product. I found no general grant to distribute supplier models through this editor and its downloadable GLB and OBJ files. The Daplast listing was used only as a dimensional reference. [Poly Haven’s asset licence](https://polyhaven.com/license) explicitly offers CC0 assets. Its [Concrete](https://polyhaven.com/a/concrete) sample separates surface colour, roughness, normals and occlusion. That makes the texture a candidate for a future downsampled comparison. The weathering, scale and grooves require review before use indoors. No external binary, screenshot, supplier geometry, logo, site preview or code was imported.

## D • Real-time rendering decisions

The app pins Three.js 0.185.1. Three.js documentation below is the rolling API and manual consulted on the research date. Local checks included the installed materials, renderer reset point and GLTFExporter. The engine package carries the MIT licence. Other papers and manuals are references only. Published costs in another engine or hardware generation are unsuitable as budgets here.

### D1 • Preserve the lighting model where it is intentional

[Three.js MeshBasicMaterial](https://threejs.org/docs/pages/MeshBasicMaterial.html) excludes scene lighting. [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html) uses per-fragment metallic/roughness shading. [Color Management](https://threejs.org/manual/pages/color-management.html) distinguishes colour data from numeric maps. These are high-confidence API contracts.

In `src/geometry/concourse.ts:226–227,357–366` roofed routes at positive quality bake lamp contributions into colours on the main geometry, ceiling, print and skin sheets. `src/render/appearance.ts:61–95` uses a non-tone-mapped basic material for `interior`, `lamp` and `graphic` in realistic mode. Metal and glass are still scene-lit standard materials. The suite shell is emitted as stone with separate basic lamp surfaces. Increasing the sun or changing material roughness cannot give a baked basic floor a specular highlight. Switching the whole concourse to standard materials while retaining prelit colours risks counting light twice.

Before adding finishes, retain base reflectance separately from the computed light factor in one test bay. Compare current baked colour, a bounded local fill and a lit variant at identical exposure. Keep the baked fallback for distant geometry. Preserve the colour controls and non-realistic modes. `src/geometry/textures.ts:10` marks the canvas as sRGB. New normal, occlusion and roughness data require non-colour handling. Pass compact semantic keys through `src/workers/rooms.ts` and `src/geometry/transfer.ts`, keeping texture creation on the main thread. Extend material cache keys if two surfaces share a colour map but need different response.

### D2 • Concrete, metals and edge highlights

Google Filament, [Materials, Lit model and roughness, figures 1–2](https://google.github.io/filament/main/materials.html), distinguishes conducting surfaces from dielectrics and the role of roughness in reflection spread. The [Blender 3.5 Bevel Node manual](https://docs.blender.org/manual/en/3.5/render/shader_nodes/input/bevel.html) illustrates how small rounded edges catch light. The latter is a Cycles shading technique, useful here only for the visual principle. Neither reference measures Stadium Studio’s materials.

- `src/geometry/skins.ts:81–90` already synthesizes tie holes, joints, speckle and slab mottling. Keep cast wall and precast tread treatments distinct. Place panel divisions on the resolved assembly. Seed slow colour drift by stable bay identity and preserve shared texture scale. Avoid baking a second set of directional shadows into albedo.
- Test a rough dielectric for cast concrete, upholstery, paint and plastic, a smoother dielectric for polished flooring, and a conductor for exposed aluminium. Painted metal should read primarily as the coating. The current common `metal` value of 0.42 and `glass` value of 0.28 are artistic settings. No reference establishes universal replacement roughness values.
- Keep hard normals at tread/riser and slab boundaries. Add one narrow chamfer only where a cap, nose or counter edge has visible projected width. A normal map alone cannot repair a missing surface, alter a silhouette or support a chair.

### D3 • Occlusion, shadows and reflections

Michael Bunnell, [Dynamic Ambient Occlusion and Indirect Lighting, GPU Gems 2, chapter 14](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-14-dynamic-ambient-occlusion-and), sections 14.2–14.3, figures 14-1 and 14-3 through 14-6, separates visibility of the ambient hemisphere from reflected light. [Three.js Shadows](https://threejs.org/manual/pages/shadows.html) explains the cost of repeating shadow passes and the effect of the light camera extent. [GTAOPass](https://threejs.org/docs/pages/GTAOPass.html) adds screen-space processing and denoising. High confidence for the mechanisms. The best technique on each target GPU remains unmeasured.

`src/geometry/surface.ts:33–62,200–210` bins lights into 5 m plan cells. Contribution uses distance falloff and the absolute normal dot product without checking for an opaque separator. That makes a lamp behind a thin wall eligible on both sides. The global contact texture in `src/render/lighting.ts` grounds the whole stadium. It cannot show the contact of an individual stool.

1. First check two touching rooms with one lamp on one side of a solid partition, then open a doorway. Test a room-aware visibility weight during the existing bake. Prevent opaque-wall spill while preserving useful light across actual openings. Keep the light search bounded to nearby cells.
2. Compare contact darkening at known supports and floor/wall junctions with and without the adjustment. Apply the weight to the ambient term. Avoid multiplying emissive signs or the whole final frame. Refine vertex sampling only near transitions. The current grain is 2.2 m for full baked meshes and 6 m for coarse meshes.
3. `Lighting.update` sets a shadow width of `2 × (1.47 × layout.radius + lift)` for the directional light. At Harbor Park's solved radius of 129.46 m and zero lift that is roughly 186 mm per texel at 2048 and 124 mm at 3072, before filtering. The normal bias is 0.186 world units. These calculations explain why a stadium-wide shadow alone is a poor tool for resolving a 30 mm rail gap. They do not prove any particular light leak. Inspect bias and attachment geometry independently. Consider a screen-space pass only after a controlled GPU comparison including exterior, cuts and transparent surfaces.
4. [Three.js PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html) prefilters environment radiance by roughness. [LightProbe](https://threejs.org/docs/pages/LightProbe.html) approximates diffuse irradiance. `Lighting.environment` already prepares a shared 128-size RoomEnvironment PMREM. It gives material highlights without encoding visibility of each suite. Use a local diffuse term for an enclosed bay before testing additional environment captures. Avoid cubemaps per room.

### D4 • Glazing and exposure

[Three.js Transparency](https://threejs.org/manual/pages/transparency.html) describes the limitations of object-level sorting. [MeshPhysicalMaterial, transmission](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) describes transmission and its additional cost. `Materials.get` currently applies double-sided, single-pass alpha with depth writes disabled for translucent surfaces. `structure.suites` batches the balustrade and the suite wall into a single glazed part. Their overlapping views are a sorting risk. Test from inside, outside, and obliquely while moving. Split only the overlapping layers into a bounded number of sortable groups if the defect reproduces. Physical transmission, if tested, takes opacity 1 and a separate performance comparison. A glazing upgrade should leave the exterior shell and the editor’s Transparent mode unchanged.

Epic, [Auto Exposure, Exposure Metering Mask and Speed Up / Speed Down](https://dev.epicgames.com/documentation/unreal-engine/auto-exposure-in-unreal-engine?lang=en-US), discusses how bright image regions and adaptation speed affect transitions. This is a cross-engine analogy. Studio already uses ACES filmic tone mapping and preset-adjusted exposure on scene-lit materials. Use fixed exposure on the baseline path through a tunnel into the bowl. First reconcile the baked/scene-lit boundary, then test a bounded local adjustment if needed. Do not apply automatic exposure during geometry comparisons or let a bright sign drive the entire frame.

### D5 • Cost, streaming and export

[InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html), [LOD](https://threejs.org/docs/pages/LOD.html), [WebGLRenderer.info](https://threejs.org/docs/pages/WebGLRenderer) and [How to dispose of Objects](https://threejs.org/manual/pages/how-to-dispose-of-objects.html) support shared geometry, detail selection and explicit resource ownership. These API references establish what can be measured. They do not promise throughput.

- I counted `chair('Folding',q).index.count / 3` at details 0, 1 and 2. The results are 4, 10 and 96 triangles. At 100,000 seats the arithmetic is 0.4, 1 and 9.6 million triangles if all were drawn at the same detail, excluding the crowd, building and shadow passes. This is a workload illustration. `StadiumModel.lod` changes whole deck batches, and `Stage` also adjusts pixel ratio while moving. Compare cuts at fixed resolution before considering finer spatial grouping. Additional batches trade draw calls for less submitted geometry.
- Keep `detailAt` thresholds of 40/9/6 px per metre for wait/load/keep as the control, plus the existing broad-face index ranges and worker cancellation by matching IDs. The current streaming system is for concourses. Suites are generated by zone in `src/render/model.ts:318`. Avoid multiplying full-detail furnishings by every suite. Preserve coarse envelope, glazing silhouette and attachments at every level.
- Check warm, repeated edit/undo cycles using `scripts/performance.html`. Record frame time, calls, triangles, programs, geometries and textures after worker settlement. Count unique materials separately. `renderer.info.memory` reports object counts. Measuring bytes requires separate instrumentation. In the installed `WebGLRenderer.js:1702–1708` automatic reset occurs before shadow rendering. If adding passes, collect totals across the whole frame and label any change to the counter boundaries.
- [Three.js GLTFExporter](https://threejs.org/docs/pages/GLTFExporter.html) supports GPU instancing and unlit materials. `src/export/model.ts:18–46` expands instances by copying position, normal, colour and indices only. Texturing the shared seats would require UV handling in that path. `src/export/obj.ts` also takes a separate textured branch before its manual instance loop. Validate a small exported fixture in instanced GLB, expanded GLB and zipped OBJ before spreading mapped materials to new instance families. Check transforms, seat count, UVs, colours and map files. OBJ’s existing diffuse material path cannot express the entire PBR response.

The experiments above are proposals. This investigation measured contacts, seat intersections and geometry cost. It did not modify shaders, install assets, simulate illuminance or benchmark any proposed effect.
