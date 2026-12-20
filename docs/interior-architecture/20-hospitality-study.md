# IA-11 · Derived hospitality sections

17 December 2026 · [All presets, stair stops and timings](hospitality-study.json) · [Progress](10-progress.md)

Open **Section → Suite study**. Select a stand to inspect the gap between its tiers. On small screens the toggle uses the layers icon. The solid boxes show existing suite bands. Dashed boxes with a plus sign show possible additional rooms on a floor. The dashed line at the rear projects an existing stair shaft into the section. Dots identify possible stops. Hover over a band for its depth and height, or the projected stair for the stop elevations.

The first line below the drawing counts rooms across the whole project. The second describes the selected stand, including proposed elevations in the selected units. The count inside a box is for its entire stand frontage. The section shows the vertical envelope, without assigning individual bay locations. Switch off the study or leave Section to return to the ordinary drawing. The project, undo history, saved cameras, 3D model, programme fit, seat counts and exported drawings retain the original single-band design.

## What the study found

Four of the 25 presets have both unmet suite demand and additional space that passes these preliminary section checks. They account for **166 possible additional rooms** across ten stand floors. No project received any new rooms. The six presets below are the ones with unmet demand.

| Preset | Brief | Modelled | Possible extra | Still unplaced | Modelled height of proposed floor above event datum |
|---|---:|---:|---:|---:|---|
| Arrowhead | 91 | 36 | 0 | 55 | Lower gap conflicts with a concourse, upper gap lacks height |
| Hard Rock | 195 | 32 | 36 | 127 | 11.24 m on two stands |
| Tottenham | 70 | 36 | 0 | 34 | Concourse and headroom limits |
| SoFi | 260 | 34 | 46 | 180 | 31.93 m on two stands |
| Mercedes-Benz | 180 | 32 | 42 | 106 | 22.19 m on two stands |
| Crypto.com Arena | 162 | 20 | 42 | 100 | 14.81 m on four stands |

**Actual floor elevations remain unknown.** All six are surveyed envelopes with inferred internal sections. The study reads the solved section and the suite line of the project brief. It never imports the reference dataset, infers storeys from a product name or moves the roof, grade or a seating tier.

## Before and after

Left is the IA-10 section. Right is the IA-11 study with the same project, selected stand, scale and view box. Top to bottom are a single raised stand, SoFi north and Crypto.com east. The first project is a test fixture built from Harbor Park. Its upper north tier elevation input is 15 m and only the north stand has suites enabled.

![Raised north stand, SoFi and Crypto.com sections before and with the study enabled](ia-11-sections.jpg)

* [Ford Field](https://www.fordfield.com/about-ford-field) provides the one-sided stacked arrangement in the [reference catalogue](reference-stadiums.json). The test fixture retains ten rooms at 13.48 m. A 93 m glass line, 1 m allowance and 7.5 m module permit 12 rooms on each of three additional floors at 18.34, 23.20 and 28.06 m. The 50-room brief retains four unplaced rooms. There is no additional floor on the east cut. This fixture tests the arrangement without claiming to reconstruct the warehouse.
* The [SoFi and Crypto.com comparisons](03-reference-stadiums.md#why-programme-counts-do-not-define-geometry) separate hospitality products, private concourses and physical suite floors. SoFi's lower overlook stays free. Its additional envelope occurs above the modelled suite band in another tier gap. Crypto.com yields nine additional rooms per north or south side and twelve per east or west side, from their different glazing arcs. The event floor remains the vertical datum, including for excavated bowls.
* Harbor Park already meets the brief. The Rose Bowl has suites disabled. Their unchanged counts and ordinary sections are controls.

## Architectural rules

The [source audit](01-current-state-audit.md#authoritative-inputs-and-representations) distinguishes programme, fit and generated rooms. [A03 and A04](13-suite-results.md) documented support conflicts and the error from sizing a level on another tier's frontage. The [Lausanne sections](research-sections.md) distinguish a horizontal occupied volume from overhead seating and the public route. The [concourse study](15-walk-results.md) identifies the need to preserve supported landings and continuous shafts.

1. Read the requested **module count** from the solved suite programme line. Guest units and the project's one-band count have different meanings. Preserve the existing placements, including media rooms and lounges. Consider positive unmet demand only, on enabled straight or curved side stands. Exclude corners and the space above the last tier.
2. For a separate gap use the shared rear datum 20 mm above the last row. Keep the balcony nose at or behind the back of the last tread by pushing proposed glazing out only as far as necessary. A stack starts above the previous ceiling with a 360 mm slab. Use the configured height and depth, without shrinking a room to force a fit. Count whole widths on the local glazing arc after the same 1 m allowance used by the live layout.
3. Use the front underside of the rising tier less the existing 150 mm clearance as a conservative horizontal cap. Reject a cut host or reduced depth at a sampled plan station. Check the wall heights at the shared frontage stations. Preserve the lower concourse soffit and the 280 mm slab under the upper walk. This conservative rule can miss opportunities under the higher rear portion of a rake.
4. Check a real outer stair bay and its matching lower segments by location, dimensions, band and storey rise. Reserve at least 1.8 m of projected space behind the rooms before the outer bay band. Split the shaft at the proposed stops using the existing switchback planner and project stair rules. Stay within its available run. Preserve the existing suite stop in a stack. Only the chosen prefix of floors receives stops, so a partly filled stack connects directly to the next walk.
5. Offer the first candidate in each eligible gap in deterministic layout order before a second pass up any stack. Reduce the remaining demand once per allocation. This is a repeatable first fit. The study makes no attempt to optimise the distribution commercially.

## Matched views

Ten north and east cuts were captured on Harbor Park, SoFi, the Rose Bowl, Crypto.com and the raised-stand fixture. Each was captured with the study off, on and off again. Every cut kept the IA-10 view box. With the study off, the only change from IA-10 is the new **Suite study** toolbar button. Outside the button, at most 11 of 883,560 pixels differ, each by one of 255 levels. Switching the study off restored each drawing byte for byte. The project JSON was the same before and after every toggle. A second capture of all 30 PNGs matched the first apart from the same rasteriser noise. The worst image differed by 11 pixels at up to two levels, with study-off drawings affected as well. Desktop, 390 px portrait and 844 px landscape layouts were checked, together with dark mode and feet.

The 300 fixed 3D frames on presets 0, 6, 18, 20, 21 and 24 at Standard and Fine matched IA-10 byte for byte, including all 36 aerial exterior views, with the same shots, triangles and seats. The terrace, suite, lighting and fitout audits matched their IA-10 JSON exactly.

## Performance

The study runs only while **Suite study** is on, inside the Section drawing. It does not run during solving, 3D generation, streaming or export. Same machine, Intel Iris Xe through ANGLE, 1500 × 940 viewport and the [performance controls](09-performance-budgets.md). Times are milliseconds.

**The study itself.** On an idle machine, deriving the study for all 25 presets plus the raised-stand fixture took a median 1.81 ms per pass across 50 timed passes after 10 warm-up passes. Individual passes ranged from 1.58 to 2.73 ms. The first audit ran while browser captures were in progress and measured 7.92 ms. Both readings are kept in the [data](hospitality-study.json).

**Whole browser.** The ordinary benchmark does not open the study, so any change here would come from shared code. Medians of three runs per version:

| Scene | FPS before → after | p95 ms before → after | DPR | Draws both |
|---|---:|---:|---:|---:|
| Work surface | 60 → 60 | 16.8 → 16.8 | 1 | 490 |
| Model table | 60 → 60 | 16.7 → 16.8 | 1 | 186 |
| Seattle | 59.16 → 60 | 16.8 → 16.8 | 1 | 499 |
| Monument Field | 60 → 59.58 | 16.7 → 16.8 | 1 | 692 |
| Capital Ground | 58.34 → 57.54 | 16.8 → 16.7 | 1 | 590 |
| Full attendance | 33.60 → 34.43 | 150.0 → 166.6 | 1 | 524 |

Row edits measured 488.1 → 487.2 ms through the next frame for 63 rebuilt slots. Seat colour took 41.3 → 42.8 ms, exposure 29.5 → 29.3 ms and skin spacing 56.1 → 51.1 ms. Every run ended at 478 geometries, 23 textures and 22 programs with zero idle redraws.

**Start-up and full attendance do not show a regression.** In those three runs, median initial generation rose from 752.4 to 921.8 ms. Individual runs varied from 578 to 1,110 ms within each version. Full-attendance p95 also rose by one 60 Hz frame. A follow-up alternated the two versions across eight fresh Chromium launches, with 82,140 spectators and 4,696,686 triangles each time. Median initial generation fell from 813.9 to 763.6 ms. Full-attendance p95 fell from 166.7 to 133.4 ms and FPS rose from 34.71 to 35.76. Each version sampled DPR 1 twice and 0.75 twice. The two protocols disagree on direction, as they did in IA-10. The study code is not on either path, so these readings show variation between runs, not an effect of IA-11. No start-up or crowd gain is claimed.

## Tests and exports

The production build and type check passed with the existing large-chunk warning. All 952 serial unit tests across 23 files passed. The ten new study tests cover the raised-stand stack and its split stair, and rejection for disconnected shafts, narrow landings, soffit conflicts and reserved concourses. They also check that requested guests are not read as rooms, that a partly filled stack uses only its occupied floors, both arena axes, the SoFi overlook and reopening all presets.

Thirteen Chromium cases passed. They cover saving, reopening, edit and undo, capacity fitting, tours, instanced and expanded GLB with the Khronos validator, OBJ reimport, and camera and drawing export. The new `e2e/suite-study.spec.ts` case confirms that the toggle starts off, shows the unknown-levels warning, draws the dashed proposals and projected stops, and leaves no overlay after it is switched off. It also confirms that the downloaded section SVG is byte-identical whether the study is shown or hidden. The live overlay is marked `data-study-only`, and `src/export/files.ts` removes it from the exported copy.

The audit checks every preset and the fixture. Each proposal must have a matching stair stop in rising order. Each proposed room must fit under its height limit and within its frontage. Possible and remaining rooms must add up to the unmet demand. Running the study must not modify the project or the fitted interiors. Reopening a saved project must reproduce the same study. A second clean run matched the first in every result.

## Reproduction

Run from the repository root with the development server on loopback port 5189 for the browser scripts. Run the timing commands with other tests idle.

```sh
bun run build
bun run test --maxWorkers=1
bun scripts/hospitality-audit.ts > .source/hospitality.json
OUT=.source/sections node scripts/section-study.mjs
bun run test:e2e --project=chromium e2e/suite-study.spec.ts
node scripts/benchmark.mjs 1
```

`scripts/section-study.mjs` captures each cut with the study off, on and off again. It fails if the framing or project changes. To capture the IA-10 baseline, serve a frozen IA-10 `src` from `.source/ia/11/old` and set `RECORD_BASELINE=1`. The local evidence archive, `.source/ia/hospitality-comparisons.zip`, holds both section sets, the replay, the fixed 3D sheets, the browser runs, the alternating recheck and the helper scripts.

## Files and scope

* `src/engine/hospitality-study.ts` derives possible floors, stair stops and remaining demand from the solved layout. It reuses the shared suite section, slab and clearance helpers in `src/engine/suite-section.ts`.
* `src/ui/SuiteStudy.tsx` draws the overlay and summary. `src/ui/Drawings.tsx` holds the temporary toggle and computes the study only while it is on. `src/export/files.ts` strips study-only nodes from the SVG.
* `src/tests/hospitality-study.test.ts`, `e2e/suite-study.spec.ts`, `scripts/hospitality-audit.ts` and `scripts/section-study.mjs` contain the checks above.

No project field, schema migration, saved level, 3D geometry, render pass, dependency or export option changed.

## Limits and review boundary

A projected shaft and enough sectional space do not establish an unobstructed three-dimensional route. The prototype does not rebuild stairs, add doorways or slabs, move rakers, reroute services, verify every column, check lift service, increase stair capacity or prove sightlines or code compliance. It tests envelopes at sampled stations. Survey depth can vary along the frontage. The drawing follows the existing nominal stand section, with the shaft projected from its own station. A partial floor is a capacity estimate without a detailed room schedule.

Before committing any derived floors to a model, review a single proposed band in plan against rakers, columns, doors, wells, level landings and a continuous accessible route. Agree on whether floors stay derived or become explicitly saved before changing the project schema or generation pipeline.

**Follow-up, 19 December 2026.** Floors stay derived. The [plan review of SoFi north](21-band-review.md) found clear rakers, wells, doors, landings and routes, but tier 4 posts in 12 of 23 suites. Each floor is served by 3–7 stairs and 1–2 lifts, not only the stair projected here.

**Set-out decision, 19 December 2026.** [Walls on post lines](21-band-review.md#walls-on-the-post-lines) reduced the preset proposals to 139. The [adopted transfers](21-band-review.md#adopted-transfers) restore the 166 proposed rooms and 602 unplaced recorded above. The shared plan fit now checks these modules against the support path and a 2.25 m corridor where posts move. SoFi has 23 per stand and Hard Rock 18 per stand. The study remains temporary.

