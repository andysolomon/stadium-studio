# IA-05 · Chair fit with fixed seat addresses

16 December 2026 · Comparison with [IA-04](13-suite-results.md)

Open **Project details → Chair fit** to see overlapping pairs, chairs extending outside their assigned spans and mounts outside their tread. **Download chair conflicts (CSV)** lists both seat IDs and the first intersecting components for each pair. Match either ID to the existing seat schedule. An individual chair can contribute to several counts. Never subtract a pair count from capacity.

The previous dialog showed no layout warnings at Tottenham. The new report identifies conflicts at the same 60,633 positions. The generator keeps the chosen pitch, direction, tier styles, artwork, seating capacity and saved camera addresses. The geometry still contains the reported clashes. Automatically moving or removing seats requires a separate decision.

![Tottenham Project details before at left and after at right](ia-05-details.png)

## Geometry and evidence

[Audit A05](01-current-state-audit.md#a05--p1--physical-seat-overlap--confirmed-for-detailed-pans) measured consecutive Fine pans within a single span. A centreline pitch can fit the row while turned pans overlap. [Component study C1](research-components.md#c1--seating-benches-and-terrace-construction) distinguishes module width, depth in use and mounting face. The Ferco elevations and Daplast width variants motivate separate component tests. The dimensions come from the generator’s existing chairs. This work makes no product or as-built claim.

* **Physical components.** The pan, stem, base plate, inclined back, cap, posts and arms use the same local prism vectors for rendering and checking. The check uses the Fine assembly at every display quality. Each placement takes its pivot and yaw from the instance table and shares the renderer's local width factor. The narrower Standard representation can conceal intersections.
* **Neighbours.** A grid sized to the largest chair diameter spans all stands and levels. Each pair is tested once. Vertical intervals and the four horizontal separating axes reject clear pairs. Inclined components receive a full oriented-box test, including the edge cross products. The 1 mm diagnostic tolerance follows the original probe. The CSV records the first witness, testing pan against pan first.
* **Bearing.** The check rebuilds the plan outline of the retained tread from the same opening intervals, corner stair limits and facet stations as the bowl. It interpolates on each straight mesh edge. A pivot or plate projecting outside this outline triggers a support flag. A separate check clips the tread to the assigned span and tests all parts. For example, a chair can project over a wheelchair reservation with its mount still on concrete. The intersection test also catches a recess through an edge when all four corners lie inside.
* **Scope.** Project details starts a worker from the serializable project, solves the same rows without room planning and returns counts and a CSV blob. Closing the dialog terminates the check. No extra pass runs during editing, target fitting, rendering or export. The existing layout status remains a separate check. No saved fields, dependencies, material changes or rendering stages were added.

## Results

[All 25 presets and six direction controls](chair-results.json) account for 1,154,515 positions. Of those, 1,063,583 individual chairs were checked and 90,932 bench or terrace positions were excluded. Bench plank joints and terrace bars have different contact rules. The six presets with intersecting pairs were all survey-based.

| Default Blend | Consecutive pan pairs | All overlapping pairs | Outside span | Mount flags |
|---|---:|---:|---:|---:|
| Harbor Park | 0 | 0 | 24 | 0 |
| Arrowhead | 0 | 484 | 35 | 1 |
| Hard Rock | 388 | 10,274 | 246 | 0 |
| Tottenham | 1,910 | 25,136 | 4,890 | 407 |
| SoFi | 0 | 1,788 | 64 | 0 |
| Mercedes-Benz | 0 | 1,412 | 84 | 0 |
| Crypto.com Arena | 0 | 572 | 48 | 0 |
| All presets | 2,298 | 39,666 | 7,579 | 408 |

Both original pan counts and worst-pair IDs were reproduced. Tottenham had 432 additional pairs across rows. Of its 407 support flags, 314 had the pivot outside the tread. An independent point-in-triangle check against the emitted concrete mesh found a plate corner outside its own row for all 407. These are plan checks. They cannot certify vertical contact across a sloped plate, fastener placement, occupant space, aisle clearance or structural adequacy.

Changing only the direction to Normal left 12 consecutive pan conflicts at Hard Rock and 1,153 at Tottenham. Center produced 9,348 and 7,550 respectively. Rotation alone cannot clear the surveyed layouts. The diagnostic keeps all three settings intact.

## Matched views

![Before and after in columns. Hard Rock pan, Tottenham mounts and seat camera, then Rose Bowl exterior.](ia-05.jpg)

The 17 paired sheets contain 72 fixed views per revision. Every JPEG matched byte for byte. Fine reveals armrests and footplates that Standard simplifies. The camera from Tottenham seat `sw:0:1:0:28` retains its view of the field and rail. The Rose Bowl keeps its continuous bench appearance. A further eight views inspect four flagged Tottenham locations. Concrete occludes the east example in both captures. The triangle test supplies the evidence there. The images confirm that the reported conflicts remain visible wherever the camera can see them.

## Performance

[Measurements, worker samples and schedule hashes](chair-performance.json) cover two browser runs per revision, reversing the order for the second pair. Chromium used the same Intel GPU and DPR 1. Counts for draws, triangles, geometry, textures and programs matched. Idle redraws stayed at zero.

| Metric | IA-04 | IA-05 |
|---|---:|---:|
| Main orbit, fps | 60 / 60 | 60 / 60 |
| Full crowd, fps | 35.15 / 35.44 | 32.94 / 35.44 |
| Full crowd, p95 frame interval in ms | 150 / 150 | 183.4 / 166.7 |
| Initial generation in ms | 609 / 737 | 699 / 577 |
| Row edit through next frame in ms | 514 / 479 | 490 / 543 |
| Four solves and seat tables, median ms | 80.83 | 78.68 |

The CPU comparison alternated the two implementations for 15 measured rounds after five warm-ups across 0, 19, 20 and 22. Browser timings vary considerably. Full-crowd tail latency worsened in both samples and merits IA-10 profiling. The fit worker was inactive during orbit measurements. There is no sustained speedup claim.

The new worker asset is 307 kB minified. Six fresh worker starts per project in Chromium gave median response times of 279 ms at Harbor Park, 304 ms at Hard Rock, 340 ms at Tottenham, 54 ms at the Rose Bowl and 589 ms for the 300,108-seat stress case. This includes worker startup, the layout solve, contact testing and CSV preparation. It excludes the button click and the file write.

## Verification and implementation files

* The build passed with the existing bundle-size warning. All 842 unit tests in 17 files passed, including 15 new checks. All 11 distinct targeted Chromium tests passed across two runs. They cover the report and CSV, mobile width, switching to benches, editable save and reload, seat views, tours, GLB validation, OBJ and existing seat exports. The earlier unrelated mobile WebKit timeout remains open.
* The six chair styles at all three detail levels retained identical mesh attributes and indices. The 25-preset comparison matched seat IDs, plan coordinates, yaw, row elevations, exterior roof and façade hashes, shell edges and suite audit results. Browser-exported seat schedules for presets 0, 19, 20 and 22 matched byte for byte.
* Shared geometry lives in [chair.ts](../../src/engine/chair.ts), [chair-fit.ts](../../src/engine/chair-fit.ts), [artwork.ts](../../src/engine/artwork.ts), [layout.ts](../../src/engine/layout.ts), [corner-flight.ts](../../src/engine/corner-flight.ts), [seats.ts](../../src/geometry/seats.ts), [bowl.ts](../../src/geometry/bowl.ts) and [structure.ts](../../src/geometry/structure.ts).
* The report uses [chair-fit.worker.ts](../../src/workers/chair-fit.worker.ts), [Details.tsx](../../src/ui/Details.tsx) and [dialogs.css](../../src/ui/dialogs.css). Verification uses [unit tests](../../src/tests/chair-fit.test.ts), [Chromium tests](../../e2e/chair-fit.spec.ts), [chair audit](../../scripts/chair-audit.ts), [terrace edge audit](../../scripts/terrace-edges.ts) and [camera replay](../../scripts/interior-baseline.mjs).

## Reproduction

Run from the project root with the [baseline setup](08-validation-and-testing.md). Use the same camera manifests for both builds. The local archive is `.source/ia/seat-comparisons.zip`.

```sh
bun run test --maxWorkers=1
bun run build
bun run test:e2e --project=chromium e2e/chair-fit.spec.ts e2e/exports.spec.ts
bun scripts/chair-audit.ts > .source/chairs.json
cmp .source/chairs.json docs/interior-architecture/chair-results.json
bun scripts/terrace-audit.ts > .source/terraces.json
# With the QA Vite instance on 5189
for group in Blend-1 Blend-2 Center-1 Center-2 Normal-1 Normal-2 support-2
do
  ids='19 20'
  case "$group" in
    Blend-*) ids='0 19 20 22' ;;
    support-2) ids='20' ;;
  esac
  REPLAY=docs/interior-architecture/seat-views/$group OUT=.source/replay/$group node scripts/interior-baseline.mjs $ids
done
node scripts/benchmark.mjs 1
```

## Next decision

The [IA-06 envelope](07-implementation-roadmap.md) spans concourse floors, ceilings, stairs, structure and route clearance. Review that change before replacing their existing geometric assumptions. Keep seat redistribution and capacity changes separate. Investigate survey clipping and the usable depth at the flagged mounts before proposing a new placement rule.
