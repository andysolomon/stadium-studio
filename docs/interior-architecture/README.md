# Stadium Studio · Interior architecture investigation

[Implementation results and fixed-camera comparisons](11-terrace-results.md) · [Unequal corner stairs](12-corner-flights.md) · [Suite and support results](13-suite-results.md) · [Chair fit and conflict CSV](14-chair-results.md) · [Concourse geometry](15-walk-results.md) · [Tour clearance](16-tour-results.md) · [Balcony seating and furniture](17-fitout-results.md) · [Lighting and suite finishes](18-lighting-results.md) · [Room streaming](19-streaming-results.md) · [Derived hospitality sections](20-hospitality-study.md) · [Plan review of one suite floor](21-band-review.md) · [Current status](10-progress.md)

## Initial investigation

15 December 2026 · baseline `3b8da41` · initial assignment, phases 0–4 and initial planning for phase 12.

**Fix the interfaces between existing assemblies first.** Stadium Studio already solves physical row spans and generates stepped decks, passages, full concourses and tourable rooms. The highest-impact errors occur when two consumers derive different positions for what should be one edge, or place a support and furniture in the same volume. The investigation preserved the original implementation. The results chapter records subsequent changes.

![Baseline of the bowl, suites, isolated undersides and routes](baseline.jpg)

Read across each row. The first shows the default bowl, concourse and club. The second shows the rear guard at Harbor Park, a column blocking Port Union's suite and an offset support at SoFi. The third shows two isolated upper decks with exposed seams and the Rose Bowl benches. The last shows two routes omitted from the main visit and the Rose Bowl's specialist tunnel stop. These are original renders of the procedural models. They make no claim about defects at real venues.

## Decisions

1. Preserve the straight profile calculation, editable manual rake, plan sampling, survey constraints, seat IDs, room programme, streaming, material pools and export ownership.
2. Start with equal-count row correspondence and shared underside boundaries. Five surveyed presets exhibit mismatched sampled edges. The largest observed vertical difference is 540 mm at Hard Rock. The Rose Bowl has a separate 1.1 m landing discrepancy.
3. Make the glazed front, occupied suite, frame and rear guard consume the same boundaries. Use actual chair footprints for clearance. Tests found 1,910 overlapping neighbouring padded pans in Tottenham and 388 in Hard Rock at Fine detail.
4. Measure the route through the actual generated volume before reconsidering the two skipped visits. Both models contain tunnels. The sample does not certify a whole walk.
5. Keep the exterior as a control. Measure any additional rendering cost against the present full-crowd stutter and expensive row edits. Defer visual finish changes until the geometry holds up.

## Reading guide

| Document | Contents |
|---|---|
| [01 · Current state](01-current-state-audit.md) | Dependency map, owners, evidence, risk and complexity |
| [02 · Research](02-architectural-research.md) | Methods and conclusions with [section drawings and computational references](research-sections.md) and [component and rendering research](research-components.md) |
| [03 · Reference stadiums](03-reference-stadiums.md) | 39 venues, 86 sources, seven survey crosswalks and [structured records](reference-stadiums.json) |
| [04 · Geometry](04-geometry-specification.md) | Proposed solver contracts, units, corner and opening algorithms |
| [05 · Interiors](05-interior-specification.md) | Envelopes, programme, frame coordination and camera checks |
| [06 · Rendering](06-rendering-specification.md) | Lighting paths, finishes and testable experiments |
| [07 · Roadmap](07-implementation-roadmap.md) | Priorities, implementation status and regression checks |
| [08 · Validation](08-validation-and-testing.md) | Commands, every sheet, fixed-camera replay and known gaps |
| [09 · Performance](09-performance-budgets.md) | Hardware, benchmark, tour and export results with [raw numbers](performance.json) |
| [10 · Progress](10-progress.md) | Status, test exceptions, limitations and open decisions |
| [11 · Terrace results](11-terrace-results.md) | Row alignment, deck shell and aisle comparisons with [performance data](terrace-performance.json) |
| [12 · Unequal corner stairs](12-corner-flights.md) | Matched stairs, rear landing and guard, [measurements](corner-flight-results.json) |
| [13 · Suite results](13-suite-results.md) | Glazed frontage, support transfers and guard ownership with [measurements](suite-results.json) |
| [14 · Chair fit](14-chair-results.md) | Fixed seat addresses, physical conflicts and CSV |
| [15 · Concourse sections](15-walk-results.md) | Floor support, wells, clearance, revised fit and [measurements](walk-results.json) |
| [16 · Tour clearance](16-tour-results.md) | Shared passages, joined moves, [camera manifests](tour-views), withheld visits and [measurements](tour-results.json) |
| [17 · Balcony and furniture](17-fitout-results.md) | Guard contact, seat support and room fit |
| [18 · Lighting](18-lighting-results.md) | Partition visibility and suite finishes |
| [19 · Room streaming](19-streaming-results.md) | Camera reversals, bounds, mesh generation and [measurements](streaming-results.json) |
| [20 · Derived hospitality](20-hospitality-study.md) | Section-only capacity and projected stair stops with [all 25 presets](hospitality-study.json) |
| [21 · Suite floor in plan](21-band-review.md) | SoFi north reviewed for posts, rakers, wells, doors, landings, escape and step-free routes, with [all 13 proposed floors](band-review.json). [Transferred posts use a 2.25 m corridor](21-band-review.md#adopted-transfers) |
| [22 · Fixed corridor posts](22-fixed-posts.md) | Three raised floors retain all eleven supports apiece and gain a continuous 1.8 m walking lane. [Matched plan captures](ia-13-fixed-posts.jpg) |
| [23 · Walks on transferred floors](23-transfer-walks.md) | SoFi and Hard Rock walks measured along the strip behind the transferred posts, door to link, and checked against the generated solids. [Plan captures](ia-14-transfer-walks.jpg) |
| [24 · Same layout on every engine](24-engines.md) | Chrome and Safari place every concourse room, frame and main stand the same way. A one-bit test guards it |

The full-size JPEG sheets, pose manifests, audit JSON and logs are local in `.source/interior/`. They can be rebuilt with the commands in 08. The compact comparisons and replay positions are in version control. The original board above is the pre-implementation reference. This is a conceptual modelling study, not construction or regulatory documentation.
