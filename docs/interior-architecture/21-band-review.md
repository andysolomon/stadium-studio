# IA-12 · Plan review of one derived suite floor

19 December 2026 · [All 13 proposed floors](band-review.json) · [Section study](20-hospitality-study.md) · [Progress](10-progress.md)

**Decision recorded.** Extra suite floors stay derived from the solved section and the programme. They are not saved, edited or written to the project. This milestone reviews one derived floor in plan, as IA-11 required before any floor is committed. The reviewed floor is **SoFi north, tier 3 gap, 31.93 m above the event floor, 23 proposed suites**. It has the largest proposal, sits on a surveyed envelope and shows both kinds of conflict the review looks for.

**Adopted 19 December 2026.** Plan and Section now use [transfers with a 2.25 m corridor](#adopted-transfers) on derived floors where supports cross the occupied band. The comparisons below preserve the earlier centred layout, the [post-line alternative](#walls-on-the-post-lines) and the [2.2 m trial](#transfers-with-a-22-m-corridor-at-sofi).

Open **Plan → Suite study**. The plan zooms to one proposed floor and fades the seats, which the next tier overhangs. **Reviewed floor** picks among all 13 proposed floors. It defaults to the selected stand. Dashed boxes are suites with nothing in the way. Red boxes are suites with a post or well inside, a blocked door or no way to a stair. Small squares are the posts that carry the tiers above, red where they land in a suite or pinch the corridor. The green strip behind the suites is normally 1.8 m deep. Transfers use 2.25 m. A darker strip marks the walking lane behind the posts: behind [fixed posts](22-fixed-posts.md) where the corridor extends, and behind [transferred posts](23-transfer-walks.md). The green bars run out to each stair or lift, ending in its landing. Hover over any part for its measurements. Switch the study off to return to the whole plan. The project, history, 3D model and exported drawings are unchanged.

## Adopted transfers

[Audit A03](01-current-state-audit.md#a03--p0--occupied-suite-volume-and-rail-conflicts--confirmed) identified supports crossing occupied rooms. The [Metropolitano sections](research-sections.md) distinguish horizontal room floors from the raked structure above. [Munich’s transfers](03-reference-stadiums.md) show how a post can move while its bearing stays in place. The derived floor reuses the [IA-04 support path](13-suite-results.md). The 2.25 m dimension is a project decision informed by the [clearance trial](#transfers-with-a-22-m-corridor-at-sofi).

The plan and section use the same centred modules. For each post crossing a suite, partition or balcony, `suiteSupport` checks the slab, ceiling, raker bearing and corridor edge. The post steps outward below the slab and returns above the ceiling. Its inner face clears the back wall by 100 mm. The passage beside it equals the corridor depth less that gap and the square post’s projected width. The door can shift within its own room. Stair and lift links still require a clear 1.8 m lane.

Only occupied spans with actual transfers widen. The post-line alternative remains available if the rear strip is shallow, a crank cannot fit or a moved post would leave less than the project’s 1.2 m route. A forced trial can still expose a pinch. With a custom heavy frame at SoFi north, forcing transfers leaves 0.857 m and cuts off ten suites. The default keeps the post-line layout there. For partial floors, equal distances to the centre are compared to the nearest nanometre before breaking ties by slot index. This keeps a rounding difference from selecting a different post.

| Derived stand | Clear suites before → after | Posts moved | Doors shifted | Least passage | Longest walk to stair / lift |
|---|---:|---:|---:|---:|---:|
| SoFi north | 15 → 23 | 12 | 7 | 1.264 m | 14.5 / 31.3 m |
| SoFi south | 15 → 23 | 12 | 6 | 1.264 m | 16.1 / 31.3 m |
| Hard Rock north | 13 → 18 | 12 | 5 | 1.281 m | 42.6 / 88.9 m |
| Hard Rock south | 12 → 18 | 12 | 6 | 1.281 m | 42.6 / 88.9 m |

The walks in this table follow the corridor centreline and leave out the corridor crossing. [IA-14](23-transfer-walks.md#results) measures them along the strip behind the posts: 16.8 / 33.6 m at SoFi north, 18.6 / 33.6 m at SoFi south and 45.9 / 91.3 m on both Hard Rock stands.

![Matched Plan captures of SoFi north above Hard Rock north. The left column shows walls on post lines and the right shows the adopted transfers.](ia-12-adoption.jpg)

The four stands each use 0.45 m more depth behind the rooms. SoFi’s margin rises from 14 to 64 mm compared with the trial. No door is blocked. Each SoFi stand retains seven stairs and two lifts. Each Hard Rock stand retains five stairs and one lift, with five suites having only one direction to a stair, previously four. Across 25 presets, proposed rooms rise from 139 to 166 and unplaced demand falls from 629 to 602. The nine other floor reviews, including the three raised-stand test floors, are unchanged. Their existing corridor posts stay visible as conflicts.

### Adoption checks

The [floor data](band-review.json) covers all ten preset floors and three fixture floors. The Fine solid audit runs the frame builder with the proposed path only at each transferred station, retaining the remaining supports, braces and rakers. The central 80% of every room was tested to its ceiling. All 202 boxes were free of structural hits. At this stage the route checks flagged seven of twelve suites on each fixture floor. [IA-13](22-fixed-posts.md) resolved the eleven pinches on each floor by fitting a lane behind the fixed posts. Both JavaScript engines agree on the adopted counts and pinches. Since [IA-15](24-engines.md) they also agree on every frame position.

A production build passed with the existing bundle-size warning. All 967 serial unit tests and 14 Chromium cases passed. The two study cases also passed on the final build. Downloaded Plan and Section SVGs matched with the study on and off. Saved projects reopened with the same proposals, and the stair stops and envelope values matched IA-11 within 0.000001 m.

**Camera checks.** Eleven plan views and twelve section cuts used matched framing before and after. Both changed venues restored their original drawings exactly when switched off. With concurrent checks finished, all 24 section restores and 21 of 22 plan restores matched byte for byte. Crypto.com north differed by one colour level on 80 of 883,560 pixels. All unchanged drawing comparisons stayed within two colour levels. The 300 Standard and Fine 3D captures on presets 0, 6, 18, 20, 21 and 24 matched byte for byte, including 36 aerial views. Terrace, suite, fitout and lighting audits matched the prior controls. The local evidence archive is `.source/ia/transfer-adoption.zip`.

**Timing.** Node 26.15.0 tested the previous and current implementations on the same solved layouts. Two runs each alternated 20 warm-up pairs and 50 timed pairs. Values below are pooled medians for each operation with the study on. The plan review now reuses the glazing arc and post list found while fitting the floor. The section fit now tests the proposed support paths.

| Work per sample | Before | After |
|---|---:|---:|
| Section fit, all 25 presets | 5.37 ms | 5.51 ms |
| SoFi north plan review | 1.81 ms | 1.32 ms |
| All ten preset plan reviews | 14.74 ms | 10.88 ms |

**Reproduction.** Run the [audit commands](#verification) for the current default. The transfer trial reports the previous layout and all four corridor widths. Pass preset 19 for Hard Rock or 21 for SoFi. The width sweep explicitly retains the post-line layout for historical comparisons.

### Changed files

* [Floor fit and review](../../src/geometry/band-review.ts), [frame builder](../../src/geometry/structure.ts) and [study readout](../../src/ui/SuiteStudy.tsx).
* [Geometry tests](../../src/tests/band-review.test.ts) and [export and browser tests](../../e2e/suite-study.spec.ts).
* [Solid audit](../../scripts/band-review-audit.ts), [width sweep](../../scripts/suite-width-sweep.ts), [transfer trial](../../scripts/transfer-trial.ts) and [plan capture](../../scripts/transfer-plan.mjs).
* [Index](README.md), [geometry rules](04-geometry-specification.md), [roadmap](07-implementation-roadmap.md), [validation](08-validation-and-testing.md), [tracker](10-progress.md), [section study](20-hospitality-study.md), this review, [floor data](band-review.json) and [matched captures](ia-12-adoption.jpg).

## What the review found at SoFi north, centred set-out

| Check | Result |
|---|---|
| Suites clear | **11 of 23.** Each of the other 12 suites has one tier 4 post inside it. |
| Posts | 12 posts land inside suites. None is centred in a partition. Spacing varies from 3.35 to 11.77 m because the frames step around the upper tiers' vomitories. Suites are 4.2 m wide. |
| Partitions on frame lines | 17 suites fit with every post inside a wall, 6 fewer than proposed. |
| Rakers | The tier 4 rakers are at least 7.34 m above the floor over the suites, clear of the 3.2 m suite height. None reaches the corridor. |
| Wells | No stair, lift, escalator or ramp passes through the suites or corridor. Every shaft stands behind them. |
| Doors | All 23 doors open onto a clear corridor. No post stands within the 0.9 m door width. |
| Landings and links | 7 stairs and 2 lifts in continuous shafts can stop at 31.93 m. Each has a clear 1.8 m landing and a link at least 1.8 m wide from the corridor, 5.1 m to a stair landing and 6.1 m to a lift landing. |
| Escape | Every suite can reach a stair. 21 can go in two directions. The 2 end suites have one direction, and their longest walk from the door to a stair landing is 15.7 m. |
| Step-free route | All 23 suites reach a lift. The longest walk is 31.7 m. |

**The floor is reachable but structurally unresolved.** The posts are the one blocking finding. Two set-outs could resolve it:

* **Partitions on the frame lines.** This fits 17 suites without moving any structure, or 15 measured between post faces, as applied. The irregular frame spacing wastes the rest of the frontage.
* **Transfers like the modelled band's.** `suiteSupport` moves each post 0.1 m behind the suite's back wall. At SoFi north that would leave 0.81–0.97 m of a 1.8 m corridor, under the project's 1.2 m minimum route. Transfers therefore need 0.39 m more corridor: about 2.2 m wide, or suites that much shallower.

The first option was applied initially. The transfer trial later led to the adopted rule above.

![SoFi section study beside the plan review of the same floor, then Hard Rock and the raised-stand fixture](ia-12-plan.jpg)

This board shows the centred set-out. Top left is the IA-11 SoFi north section, with +23 marked at 31.93 m. Top right is the same floor in plan. Below are Hard Rock north at 11.24 m and the raised-stand fixture's first extra floor at 18.34 m, at the same capture size.

## Walls on the post lines

| SoFi north, 31.93 m | Centred | Walls on post lines |
|---|---:|---:|
| Suites | 23 | **15** |
| Clear | 11 | **15** |
| Posts in suites · in party walls | 12 · 0 | 0 · **10** |
| Suite widths, clear of posts | 4.20 m | 4.45–7.79 m |
| Stairs · one way · longest walk | 7 · 2 · 15.7 m | 7 · 2 · 15.9 m |
| Lifts · longest walk | 2 · 31.7 m | 2 · 31.4 m |

![Plan review before and after: SoFi north on top, Hard Rock north below; centred set-out on the left, walls on the post lines on the right](ia-12-walls.jpg)

The left column is the centred set-out and the right column the applied one, for SoFi north at 31.93 m (top) and Hard Rock north at 11.24 m (bottom). Every post now stands in a party wall between two dashed suites.

**The rule.** The derivation first divides the glazing arc into equal suites, as before. If any post that reaches the suite depth lands more than 0.14 m from a partition, the floor is set out again around the posts instead. The frontage, 0.5 m in from each end, less each post's footprint leaves a row of clear bays. Each bay holds `floor(bay ÷ module width)` suites, widened equally to fill it, so every suite has at least the module width clear of the posts. A bay narrower than one module stays empty, as one does on each SoFi stand and at Hard Rock south. When the remaining demand is smaller than the floor can hold, the suites nearest the middle of the stand are kept. The section study counts the same suites, so **+15** now marks both of SoFi's 31.93 m floors in Section → Suite study.

**A first version measured from post centres.** It put 17 and 18 suites on SoFi, with partitions on the post centres. The posts are 0.72 m square, rotated to the stand, so each is 0.74–0.88 m thick along the frontage and takes 0.37–0.44 m out of the suite on either side. A 4.29 m SoFi suite between two posts kept only about 3.5 m clear, under its 4.2 m module. The generated solids did not reveal this at SoFi's widths, because the posts stayed outside each suite's central 80%. The [Hard Rock width trial](#narrower-suites-at-hard-rock) did reveal it: at 3.5 m, posts entered 7 suites the review had passed. Measuring between post faces fixed both. SoFi now has 15 suites on each stand. Hard Rock keeps 13 and 12, narrower by the post widths.

**What it costs.** SoFi has 30 possible rooms instead of 46 and Hard Rock 25 instead of 36. Across the four presets with a proposal, the section study now finds **139 possible additional rooms** on the same ten floors, down from 166. 629 of the 1,200 requested rooms remain unplaced, up from 602. The lost rooms are not hidden: they appear as remaining demand. Suites become wider rather than more numerous. SoFi's widest is 8.35 m clear. At Hard Rock, posts every 7 m and a 5 m module leave one suite per bay, so most suites are 5.5–7 m clear and the widest is 8.64 m.

**What stays the same.** Mercedes-Benz, Crypto.com and the fixture have no post inside a suite, so they keep the centred set-out exactly. Every floor still has the same stairs, lifts and links, because the set-out changes only the partitions. At Hard Rock the wall posts reach up to 0.09 m into the corridor, leaving at least 1.71 m, above the 1.2 m minimum route. This was the baseline for the transfer trial.

**The earlier post-line counts differ on SoFi south.** [IA-15](24-engines.md) has since removed this difference; the paragraph records the state at the time. Bun runs on JavaScriptCore. The unit tests (Node), the app and the browser tests (Chromium) all run on V8. The two engines place two concourse rooms on `south:2` in mirror-image slots. This is the cross-runtime room selection left open since [IA-08](17-fitout-results.md). The swap moves two tier 4 frames 0.4 and 1.0 m along the stand. On V8, SoFi south has 15 suites, 4.42–8.35 m wide. On JavaScriptCore it has 14, 4.53–8.35 m wide. All are clear and on post lines in both. The longest walk to a stair is 15.71 m on V8 and 15.92 m on JavaScriptCore; to a lift, 30.65 m and 31.20 m. Every other floor matches on both engines. The figures in this historical comparison use V8, as does the current floor data. The audits are bundled for Node to get them, as shown under [Verification](#verification).

## Narrower suites at Hard Rock

Hard Rock's suite module is 5 m, for 8 balcony seats each. The suite standards behind the brief give a 16-guest suite with 12 fixed seats 3.65 m of frontage, and 3 m for up to 10 guests. Widths from 5 m down to 3 m were tried on a copy of the preset with `scripts/suite-width-sweep.ts`. The width is one project setting. It sizes the 32 modelled suites as well as the derived floors, so the trial reports both. The preset is unchanged.

| Module width | Derived suites, north + south | Modelled suites | Balcony seats in modelled suites |
|---|---:|---:|---:|
| **5.0 m (preset)** | **13 + 12 = 25** | 32 | **256 of 256** |
| 4.5 m | 13 + 12 = 25 | 32 | 224 |
| 4.2–3.65 m | 13 + 13 = 26 | 32 | 224–192 |
| 3.5 m | 13 + 14 = 27 | 32 | 192 |
| 3.4–3.2 m | 14 + 15 = 29 | 32 | 169–160 |
| 3.1 m | 21 + 21 = 42 | 32 | 160 |
| 3.0 m | 25 + 24 = 49 | 32 | 160 |

**Narrower suites barely help until they are as narrow as allowed.** The posts set the limit, not the module. Hard Rock's bays are 5.5–7.0 m clear between post faces, most of them over 6.2 m. A bay takes a second suite only when the module is half its width or less: a few at 3.5–3.4 m, most at 3.1 m, nearly all at 3 m. Down to 3.2 m the two floors gain at most 4 suites.

**The modelled suites lose seats at every narrower width.** Hard Rock's 2 m balcony is too shallow for the second row of seats, which needs two 1.07 m treads. All 8 seats a suite asks for stand in one row, and only 5 fit across a 3–3.2 m suite. At 3 m the two derived floors gain 24 suites, but the 32 modelled suites lose 96 of their 256 balcony seats.

**Every width passed the structural checks.** No generated solid enters any modelled or derived suite at any width. The escape and lift walks grow by under 2 m.

**Keep 5 m.** Narrowing the module gains almost nothing at Hard Rock unless every suite becomes a 3 m, five-seat box. The remaining Hard Rock demand, 138 rooms, needs a different lever. Transfers would free the bays between posts, or the brief could ask for fewer suites.

## Transfers with a 2.2 m corridor at SoFi

The alternative to walls on the post lines keeps SoFi's 23 centred suites and moves the posts instead. Each post that would stand in a suite or its balcony is cranked as the modelled band's posts are by `suiteSupport`. Below the suite slab it steps out to 0.1 m behind the back wall, rises through the corridor, and steps back to its raker above the suite ceiling. The moved post then stands in the corridor, so the corridor is widened to pass it. This was tried with `bandReview(…, {transfers:true, corridor})` and `scripts/transfer-trial.ts`, without changing the derivation or the app.

| SoFi north, 31.93 m | Walls on post lines | Transfers, 1.8 m | Transfers, 2.0 m | **Transfers, 2.2 m** |
|---|---:|---:|---:|---:|
| Suites clear / proposed | 15 / 15 | 13 / 23 | 13 / 23 | **23 / 23** |
| Suite widths | 4.45–7.79 m | 4.2 m | 4.2 m | **4.2 m** |
| Posts moved into the corridor | 0 | 12 | 12 | **12** |
| Least passage beside a post | — | 0.81 m | 1.01 m | **1.21 m** |
| Suites cut off from every stair | 0 | 10 | 10 | **0** |
| Suites reaching a lift | 15 | 5 | 5 | **23** |
| Longest walk to a stair · to a lift | 15.9 · 31.4 m | — | — | **14.6 · 31.4 m** |

![SoFi north in plan: walls on the post lines, then transfers into a 1.8 m corridor, then into a 2.2 m corridor](ia-12-transfers.jpg)

From top: walls on the post lines, transfers into a 1.8 m corridor, and transfers into a 2.2 m corridor. At 1.8 m every moved post pinches the corridor, shown in red, and cuts suites off. At 2.2 m the posts stand in the corridor behind 23 unbroken suites. The two transfer pictures were drawn by the app's own overlay over the app's plan, swapped in by `scripts/transfer-plan.mjs`.

**At 2.2 m every SoFi suite is clear.** On both stands, 23 suites of 4.2 m are clear and every post in the suite depth is transferred. The corridor keeps at least 1.214 m beside each moved post, against the 1.2 m minimum route. All 7 stairs and 2 lifts keep their links, at least 4.7 m long instead of 5.1 m. Every suite reaches two stairs except the two end suites, as before. The longest walks are 14.6 m to a stair and 31.4 m to a lift on the north stand, and 16.2 m and 31.4 m on the south.

**What it costs:**

* **Structure.** Each stand needs 12 cranked posts. Each has two horizontal arms 1.79–1.87 m long, one under the slab and one over the suite ceiling. No arm passes over a concourse: the host tier's concourse lies 2.4 m behind the corridor. The upper arms stay under the tier 4 rakers, which are at least 7.3 m above the floor.
* **Corridor.** The corridor is 0.4 m deeper, about 40 m² more floor per stand. There are 17.3 m clear behind the suites, so it fits.
* **Doors.** 13 of the 46 doors move off centre, by up to 0.9 m, to clear a post in the corridor. None is blocked. Without moving, 13 doors would open onto a post.
* **Margin.** The passage clears the minimum by only 14 mm. A post rotated a little more, or a thicker finish, would pinch the corridor. A 2.25 m corridor gives 64 mm.

**What it gains.** SoFi has 46 possible rooms instead of 30, and its remaining demand falls from 196 to 180. These are the counts the centred section first proposed, now checked in plan.

**Checks.** Each moved post was rebuilt with the generator's own `suiteSupport`, on a section made for this floor with the corridor's far side as its limit. All 24 posts land exactly where the review put them, and none was refused. With the posts set aside, no other solid enters any of the 46 suites: rakers, beams, bracing and the next tier. Chromium shows the same counts and distances as Node for SoFi north.

**Hard Rock, the other floor with posts in its suites,** gives the same answer. At 2.2 m it keeps 18 clear suites of 5 m on each stand, against 13 and 12 on post lines. The passage is at least 1.23 m and the arms are 0.81–0.87 m. Every suite still reaches the single lift, up to 89.0 m away.

The trial established the extra depth needed at SoFi. The adopted width adds 50 mm to the tested 2.2 m.

## The other proposed floors

This historical table compares walls on post lines with the original centred layout in brackets. The [current floor data](band-review.json) uses the adopted transfers.

| Floor | Suites clear / proposed | Suite widths, clear of posts | Posts in suites · walls | Corridor pinches | Stairs · one way · longest | Lifts · longest |
|---|---:|---|---:|---:|---|---|
| SoFi north, 31.93 m | 15 / 15 (11 / 23) | 4.45–7.79 m | 0 · 10 (12 · 0) | 0 | 7 · 2 · 15.9 m | 2 · 31.4 m |
| SoFi south, 31.93 m | 15 / 15 (11 / 23) | 4.42–8.35 m | 0 · 10 (12 · 0) | 0 | 7 · 2 · 15.7 m | 2 · 30.7 m |
| Hard Rock north, 11.24 m | 13 / 13 (6 / 18) | 5.51–6.96 m | 0 · 12 (12 · 0) | 0 | 5 · 4 · 42.3 m | 1 · 88.5 m |
| Hard Rock south, 11.24 m | 12 / 12 (6 / 18) | 5.51–8.64 m | 0 · 10 (12 · 0) | 0 | 5 · 4 · 42.3 m | 1 · 88.5 m |
| Mercedes-Benz north and south, 22.19 m | 21 / 21 | 4.2 m | 0 | 0 | 7 · 2 · 25.5 m | 1 · 68.0 m |
| Crypto.com north and south, 14.81 m | 9 / 9 | 5.0 m | 0 | 0 | 3 · 2 · 13.7 m | 1 · 30.6 m |
| Crypto.com east, 14.81 m | 12 / 12 | 4.7–5.2 m | 0 | 0 | 4 · 2 · 18.6 m | 1 · 40.3 m |
| Crypto.com west, 14.81 m | 12 / 12 | 4.7–5.2 m | 0 | 0 | 3 · 5 · 19.9 m | 1 · 48.5 m |
| Raised-stand fixture, each of 3 floors | 5 / 12 | 7.5 m | 0 | 11 | 5 · 5 · 15.7 m, 7 cut off | 2 · 14.9 m, 2 reached |

The walks in this table leave out the corridor crossing. [IA-14](23-transfer-walks.md#plain-corridors) adds it, which lengthens every Mercedes-Benz and Crypto.com walk by 1.8 m.

* **Hard Rock** has posts every 7 m and 5 m suites. Centred, the posts landed in 12 of 18 suites. On post lines every suite is clear, with 5 fewer suites on the north stand and 6 fewer on the south. Its single lift is up to 88.5 m from a suite door, the longest step-free walk of any floor.
* **Mercedes-Benz and Crypto.com** pass every check. Their posts stand clear of the suite depth, so their set-out is unchanged.
* **The fixture** has no post in a suite, but 11 posts stand in the corridor and leave 0.54 m beside them. That splits the corridor so that 7 suites reach no stair and only 2 reach a lift. Walls on post lines cannot fix this, because the posts are in the corridor, not the suites. A floor that looked complete in section is unusable in plan.
* IA-11 described each floor through one projected stair. In plan, each floor is served by 3–7 stairs and 1–2 lifts through continuous shafts.

## How the review works

The review lives in `src/geometry/band-review.ts`. It reads the layout and the section study and builds nothing. Each rule uses a position the generator already computes:

1. **Suites.** `suiteSlots()` centres the modules on the glazing arc, tests the [adopted transfer path](#adopted-transfers) and retains the post-line fallback. `planFit()` passes the same count to `hospitalityStudy()`. Use `{transfers:false}` for the historical layout.
2. **Posts.** Every frame of every higher tier comes from `frames()`, at the column fraction `columnAt()` of its raker. A post counts only if it reaches above the floor. Posts are square in world axes. Their depth and width use the projected half section, as `suiteSupport` does. A post centred within 0.14 m of a partition, or standing between two suites, is in the wall. Otherwise it stands in the suite. A post that reaches the corridor records the wider passage beside it.
3. **Rakers.** The underside of the next tier's raker and its rear return follow the same depth formula as `frames()` and `raker()`. The review reports the least clearance over the suites and corridor.
4. **Wells.** Every stair, lift, escalator and ramp bay is tested against the suite, corridor and link depths across its own frontage.
5. **Exits.** Stairs and lifts come from the same continuity test the section study uses, now shared as `served()` and `chained()`. Each link needs one 1.8 m lane across its bay, clear of posts and wells. Each landing must be clear.
6. **Routes.** Walks use the corridor centreline. Where posts stand in the corridor, walks instead follow the centre of the clear lane behind them: the [fixed-post bypass](22-fixed-posts.md) or the [strip behind transferred posts](23-transfer-walks.md). Every walk includes the full corridor crossing and ends at the centre of the clear link. A post leaving less than the 1.2 m minimum route cuts the corridor at that point. A suite has two directions when stairs are reachable on both sides of it.

**Independent check against the generated solids.** For all 13 floors, the audit builds the actual `frame()` and next-tier geometry at Fine detail. It then intersects each suite's central 80% box, up to its ceiling, with those triangles, using the IA-08 suite-audit method. Each box uses that suite's own width. With walls on the post lines, no solid enters any of the 175 suites, and the review agrees on all of them. Corridor boxes hit solids behind 11 suites on each fixture floor, matching its 11 pinches. Under the centred set-out the solid hits agreed on all 202 suites, with 48 suites hit. The first comparison found two disagreements at Hard Rock. A loose partition tolerance had counted two off-centre posts as walls. The tolerance was corrected before any result above was recorded.

## Verification

The following records the earlier 2.2 m trial. See [adoption checks](#adoption-checks) for the current results.

* **Build and tests.** The type check and production build passed, with the existing large-chunk warning. All 962 serial unit tests across 24 files passed. Fourteen Chromium cases passed: the 13 from IA-11 and the plan case.
* **Unit tests.** 10 new tests cover the following. SoFi transfers pinch the corridor at 1.8 and 2.0 m and keep 23 clear suites at 2.2 m, with each moved post where `suiteSupport` puts it and 7 doors moved clear of posts. SoFi is set out around the posts: 15 suites, every post in a party wall and clear of every suite, every suite at least the module width, and agreement with the generated solids. Hard Rock at a 3.5 m module keeps every suite clear of the generated posts, the case the first version missed. Every SoFi suite reaches 7 stairs and 2 lifts. The section study counts 15 SoFi suites on each stand with the plan fit, 23 each without it, and leaves Mercedes-Benz and Crypto.com unchanged. Corridor pinches cut suites off in the fixture. An injected escalator is detected as a well. Removing the lifts removes step-free access. Mercedes-Benz and Crypto.com stay clear. The review is read-only and repeats after reopening.
* **Browser.** The Chromium case imports SoFi, opens the plan study and checks 15 clear suites on post lines with no conflict, the review text and the floor menu. It confirms that the downloaded plan SVG is byte-identical with the study on and off and that switching off restores the plan framing. A veil inside the study group fades the seats, so no existing plan element changes. The exporter writes the whole plan even while the screen frames one floor.
* **Captures.** For SoFi, Hard Rock, Crypto.com east and the fixture, each plan was captured off, on and off again. The restored captures matched the originals byte for byte, and the project JSON was unchanged. The section study's results were unchanged after `served()` and `studyEdges()` were shared. After the set-out change, both stands of SoFi and Hard Rock were captured again the same way, with the same result. Their review text in Chromium matches the V8 audit figures.
* **Trial baseline.** Before adoption, the optional transfer study left the default post-line review unchanged on all 13 floors.
* **Runtimes.** The review of all 13 floors was run on V8 (Node and Chromium) and on JavaScriptCore (Bun). Only SoFi south differs, as described [above](#walls-on-the-post-lines). The width trial gave the same Hard Rock results on both. After [IA-15](24-engines.md) all 13 floors agree on both engines within 1e-7.
* **Controls.** All 300 fixed 3D frames on presets 0, 6, 18, 20, 21 and 24 at Standard and Fine matched IA-11 byte for byte, including 36 aerial views. The terrace, suite, lighting and fitout audits matched IA-11 exactly. The only structure change is that `girth` is now exported. The set-out change touches only the two studies, their audits and tests, so these controls were not repeated.
* **Cost.** Both studies run only while their toggle is on. With the plan fit, the section study takes a median 1.3 ms for SoFi and 4.4–4.6 ms for all 25 presets, against 1.2 ms without the fit. The SoFi north plan review takes 1.5–1.6 ms, up from 0.59 ms, because it now finds the posts before setting out the suites. Medians are over 50 runs on Node's V8, twice, on an idle machine. The earlier 0.59 ms was measured in Bun while unit tests were running.

```sh
# The audits are bundled for Node, so their figures come from V8 as in the app.
bun build scripts/band-review-audit.ts --target=node --outfile=.source/band-review-audit.mjs
node .source/band-review-audit.mjs --table > .source/band-review.json
bun build scripts/suite-width-sweep.ts --target=node --outfile=.source/suite-width-sweep.mjs
node .source/suite-width-sweep.mjs 19 5 4.5 4.2 4 3.8 3.65 3.5 3.4 3.2 3.1 3 > .source/suite-width.json
bun build scripts/transfer-trial.ts --target=node --outfile=.source/transfer-trial.mjs
node .source/transfer-trial.mjs 21 > .source/transfer-trial.json
OUT=.source/transfer-plan CORRIDORS='[1.8,2.2,2.25]' node scripts/transfer-plan.mjs
bun run test src/tests/band-review.test.ts
OUT=.source/band-plan node scripts/band-plan.mjs
bun run test:e2e --project=chromium e2e/suite-study.spec.ts
```

`scripts/band-plan.mjs` and `scripts/transfer-plan.mjs` need the development server on port 5189. The local archive `.source/ia/band-review-comparisons.zip` holds the plan captures, 3D replays, control audits and logs. `.source/ia/walls-comparisons.zip` holds the post-line captures, the width and transfer trials, both engines' audits and the logs.

## Limits and next decision

The review checks posts, raker undersides, shafts, doors, landings, links and walking distances against the structure and shafts the generator builds. It does not cover the following:

* Tie beams under the host tier's landing.
* Bracing.
* Services, fire separation and smoke control.
* Lift handling capacity.
* The floor slab's own structure.

The distances are measurements, not compliance results. The cited research dataset sets limits for seated spectators: 30 m to an exit system in the Green Guide, and a 9.1, 15.2 or 22.9 m common path under IBC 1030.8. It sets no travel limit for a floor of rooms. Those limits need the applicable building code and a fire engineer. Floor elevations at SoFi and Hard Rock remain unknown, because both are surveyed envelopes.

The [fixed-post review](22-fixed-posts.md) found room for a continuous lane across all three raised floors. No supports moved. The separate cross-runtime concourse allocation issue was [fixed in IA-15](24-engines.md).
