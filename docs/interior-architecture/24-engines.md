# IA-15 · The same layout on every JavaScript engine

19 December 2026 · [Progress](10-progress.md) · [Fitout, where the issue was found](17-fitout-results.md) · [Floor measurements](band-review.json)

**Chrome and Safari now lay out every preset the same way.** Before this fix, 8 of the 25 presets had concourse rooms in different places depending on the browser. Over those 8 presets, 25 concourse levels and 5 rows of structural frames differed. Hard Rock's press room was on one stand in Safari and on the other in Chrome. Now all 25 presets match in Chromium and WebKit, and in Node and Bun. The price is that some mirrored layouts in Chrome now take the side Safari already used: 18 presets move rooms, and 4 move their main stand from south to north.

## Cause

Chrome and Node run V8. Safari and Bun run JavaScriptCore. The two engines can return different last bits from `Math.sin`, `cos` and similar functions. A stand and its mirror image are built from mirrored angles, so their lengths and gap positions differ by about 1e-14 m. Each engine is internally consistent, but which of the two is larger depends on the engine.

Five comparisons in the layout treated that noise as a real difference:

| Where | Choice | Effect of the noise |
|---|---|---|
| `slot` in [circulation](../../src/engine/circulation.ts) | which of two equally near gaps takes a room | Rooms in mirror-image slots, e.g. SoFi `south:2`, Rose Bowl, Crypto.com corner bars |
| `pick` sort | which of two equally long stands takes the shop, kitchen and first aid | Main programme on east in one engine and west in the other, at Hard Rock and Summit Park |
| team rooms sort | which equally long stand takes the press room when the first is full | Hard Rock press room on opposite stands |
| main stand sort (`spare`) | which touchline gets press, commentary and the main camera | The same in both engines today, but decided by noise of 1e-14 m |
| `nearest` and run ends in [frames](../../src/geometry/structure.ts) | where a frame stands when two places are equally near | SoFi `south:3` frames 0.4269 against 0.4362 along the stand |

The last two did not differ between the engines tested. A one-bit change in any trigonometric result flipped them, so they were fixed as well.

## Fix

Lengths within a micrometre now count as equal, and the first in order wins. That is the gap earlier along the stand, the stand earlier in the list, north before south, and the upper end of a gap for a frame. This gives the result an exact comparison already gave when the values matched exactly. The change is 10 lines in the two files.

No single rule reproduces V8's previous choices. "First wins" changes 18 presets in Chrome; "last wins" changed all 25. V8's earlier choices were themselves arbitrary: they depended on which mirrored value came out a bit larger.

## What changes in the app

| | Presets | Detail |
|---|---:|---|
| Concourse rooms in a different place | 18 | Mostly mirror flips. Six presets move their kitchen and first aid from the west stand to the east: Summit Park, Hard Rock, SoFi, Rose Bowl, Mercedes-Benz and Crypto.com. All but SoFi move a shop with them. |
| Main stand south → north | 4 | Summit Park, Hard Rock, SoFi and Crypto.com. Press, commentary and the main camera move with it. |
| Programme modules | 11 | Net 9 fewer out of 4,441. The largest changes are 2 cellars at Harbor Park and The Lantern, and 4 food stands at Hard Rock. |
| Frame rows | 10 | Frames follow rooms and the tie rule, e.g. Hard Rock `north:2` and SoFi `south:3`. |

The derived suite floors and their reviews are unchanged in every headline figure. Suite counts, clear suites, transfers, passages, lanes and longest walks are the same. At SoFi south, one fewer corridor box touches a solid (12 against 13), and at Hard Rock north some per-suite walks shift without changing the longest. The [floor data](band-review.json) is updated. The section study's results are identical, so its data is unchanged.

The Hard Rock press room is now on the east stand in every engine. The four supplemental west-side press cameras recorded in [IA-08](17-fitout-results.md) were added for Chromium's old placement.

## Verification

* **Real browsers.** With the development server, every preset was solved in Chromium and WebKit through Playwright. Concourse rooms (kind, band and both ends), frame stations and the main stand were compared within 1e-6 of a stand. Old code: 8 presets, 25 levels and 5 frame rows differed. Fixed code: none.
* **Node and Bun.** The same dump showed 6 presets differing before and none after. The fitout audit had 67 differences between the engines before, including Hard Rock's press room, and none after. The interior, suite and terrace audits and the band review all agree within 1e-7. The terrace audit's hashes still differ, because they hash raw `Float32` buffers where last-bit noise can round either way. The values agree.
* **Unit test.** [engines.test.ts](../../src/tests/engines.test.ts) stands in for the other engine by nudging every `Math.sin`, `cos`, `tan`, `atan2`, `pow`, `hypot` and similar result by one unit in the last place, up and then down. It requires the same rooms, frames and main stand for all 25 presets. On the old code 6 presets failed it. On the fixed code all 25 pass, in 1.1 s.
* **Suites.** The type check and build passed. 996 unit tests passed apart from the known `shape` seat-target timeout under load. That test passed on a rerun with the new test. All 34 Chromium end-to-end cases passed.

```sh
bun run test src/tests/engines.test.ts
bun build scripts/band-review-audit.ts --target=node --outfile=.source/band-audit.mjs
node .source/band-audit.mjs > .source/band-node.json && bun scripts/band-review-audit.ts > .source/band-bun.json
bun run build && bun run test:e2e --project=chromium
node scripts/engine-compare.mjs   # needs the development server on port 5189
```

## 3D captures

![Before and after at fixed cameras, old code on the left in each pair](ia-15-rooms.jpg)

Every saved camera set that covers one of the 18 changed presets was rendered in Chromium with the old code and with the fixed code: 150 sheets and 1,890 shots. This covers the original reference captures and their fine details, and the 104 sheets of fixed cameras that earlier chapters keep beside their results (aisle, export, fitout, landing, lighting, seat, suite, terrace, tour and walk views). The app's own cameras for the changed presets were also captured at Standard, plus Fine for Harbor Park, Port Union, Hard Rock, SoFi and the Rose Bowl. Fixed cameras kept the same position, target, field of view, seed, detail and lighting before and after. Rendering is repeatable: capturing the fixed code again matched byte for byte on 12 of 13 sheets, and the last differed by no visible pixel.

275 shots in 13 presets changed by more than 200 pixels, counting a pixel that moved more than 24 of 255 in any channel. 213 are fixed cameras and 62 are the app's own. The other five changed presets differ only out of view. The 275 pairs were laid out side by side, and every change over 20,000 pixels was inspected with a sample of the rest. None shows a clash, a gap in a wall or floor, or a broken view. Each change is one of three kinds:

* **A different room at a fixed camera.** A camera placed in a room before now looks into the room that took its place. Hard Rock's east press camera sees press seats where Chromium used to draw a buffet, and the four west press cameras added in IA-08 now see the buffet. Alton Field's tour pose that was in a buffet is now in a bar, and a Rose Bowl corridor passes an accessible toilet where a stand was.
* **Rooms shifted along a stand.** Summit Park's suites now begin 31 m further along the same stand, so its fixed suite cameras face plain tiers. The Crypto.com Arena suite camera now sees a party wall. The app's own suite cameras follow the suites and still look into one.
* **Small shifts.** Frames, doors and room ends that moved a little appear as slivers in field, aisle, deck and aerial views.

Fixed cameras in earlier chapters are kept as they were. Each chapter compares two versions from one pose, so a camera that now faces another room still records what it showed then. New studies of these presets should take their poses from the current layout.

```sh
bash .source/ia/server.sh bash .source/ia/15e/views.sh new   # and `old` with the previous two files
python3 .source/ia/15e/compare.py && python3 .source/ia/15e/pairs.py && python3 .source/ia/15e/figure.py
```

The local folder `.source/ia/15e` holds the band review and section study data from both engines, the end-to-end log, both sets of captures, the per-shot comparison and 35 pages of pairs.

## Files and limits

* [Circulation](../../src/engine/circulation.ts), [frames](../../src/geometry/structure.ts), [engine test](../../src/tests/engines.test.ts), [browser comparison](../../scripts/engine-compare.mjs).
* [Index](README.md), [validation](08-validation-and-testing.md), [progress](10-progress.md), [fitout](17-fitout-results.md), [suite floor in plan](21-band-review.md), this record and [data](band-review.json).

The tolerance covers the choices found by the browser comparison and the one-bit test. Another comparison could still depend on the last bit. The engine test would catch it for the 25 presets, but not for an edited project. Iterative searches such as `locate()` still differ by about 1e-8 between engines, which is far below anything drawn.
