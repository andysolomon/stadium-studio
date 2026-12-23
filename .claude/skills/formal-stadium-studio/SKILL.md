---
name: formal-stadium-studio
description: Checks Stadium Studio's formal claims against the real code. Today one claim, locks-kept, that no edit changes a locked stand or tier, capacity fitting included, with property tests over random projects and random series of edits. Use after a change to editStand, editTier, resetSelection or history in src/app/store.ts, to fitCapacity, freeGroups or linkGroup, to runCapacity, to setShape, setTierCount, vary or setSport, to installPattern, to applyForm, sculptRoof, readyStands, fitRows or followRows, or to any control that edits stands; when a claim is stale; or before promising that a lock keeps a stand as it is. Saving is checked by verify-saving, not here.
---

# Formal claims of Stadium Studio

Run from the repository root.

```bash
bun install
F=.claude/skills/formal-stadium-studio/scripts/formal.mjs
node $F verify           # check, run and every deliberate break: 10 to 25 minutes
node $F run locks-kept   # the property tests alone: about 2 minutes
```

It needs only Node and the project's packages: fast-check runs inside vitest. No tool to set up.

| Claim | Promise | Checked with |
|---|---|---|
| `locks-kept` | While a stand or a tier is locked, no edit changes it, fitting capacity included, until someone unlocks it. | Property tests (fast-check, seed 7) in `verification/locks/locks.test.ts`, on the real store, engine and capacity worker. Testing, not proof |

The four properties:

| Property | What runs |
|---|---|
| `edits_keep_locks` | Stand and tier edits, linked or not, sections, duplicating and removing tiers, removing and restoring stands, copying a stand's layout, reset of any part, linking, shape, sport, variation, seat mosaics, tier count, lock, unlock, undo and redo |
| `fit_keeps_locks` | The real `runCapacity` and capacity worker, with its reply held back while other edits may come first. Each reply's `fitCapacity` result is also compared with the project it was given |
| `drawn_shape_edits_keep_locks` | Moving and removing points, mirroring and raising the roof on a stadium that is already drawn |
| `shape_edits_keep_locks` | All of those, and Start from and Sculpt the roof, on a stadium that is not drawn yet. Surveyed venues come in after a variation or a new shape takes them off Surveyed, the one way the shape editor reaches them |

`node $F show locks-kept` prints what the claim assumes and leaves out. Read it before you repeat the promise to anyone.

## Bugs it found, now fixed

Two bugs broke the promise when a bowl became a drawn one. `verify` puts each back as a break, and must catch it.

- **Canopy.** Start from, Sculpt the roof and the first point moved in the shape editor put a canopy on every stand, locked or not. `readyStands` in `src/engine/form.ts` set `roof` before it checked the lock, and both buttons set it on all four stands. The buttons now call `sculptRoof` in `src/engine/reshape.ts`, which skips locked stands.
- **Facade.** A surveyed venue taken off Surveyed by a variation or a new shape keeps its survey, and the first shape edit then turned on every stand's facade in `applyForm`, locked or not. It now skips locked stands.

A new bug that you report and do not fix becomes a finding in `claim.json`: the property it breaks, and what happens in plain words. `verify` then prints its shortest case each time and still exits 0.

## After a change

```bash
node $F check                  # needs no tools: is the claim stale?
node $F verify locks-kept
```

- `differ`: a property failed. It prints the project (template, links, tweaks, locks) and the numbered steps, then each change to a locked part as `part field: before -> after`. Replay the steps in the app or in a test before you decide whether the code or the test is wrong. Never filter the generator to make it pass.
- `not caught: <break>`: the test no longer reaches that mistake. Find out whether the generator stopped making the input or the line can no longer be reached, as `breaks` describes.
- `STALE`: read the diff it names. If the change adds a new way to edit stands, add a step to `act` in `locks.test.ts`, and a break for its lock guard. Then `verify`, and `node $F sync locks-kept`. Sync only what you confirmed.

A break's `find` text must be in the code once. When the code around it changes, write the break again so that it makes the same mistake.

`LOCKS_RUNS` (600 for edits, half of that for fitting, a quarter for each shape property) and `LOCKS_SEED` (7) change the size and the seed; `LOCKS_ONLY=fit_keeps_locks` runs one property. Run more with another seed before a release.

## Limits

- The test repeats the one-line handlers that live inside the interface files, such as the shape editor's commit and the variation dialog's apply. A change to those lines makes the claim stale but is not run.
- Every control that changes a stand or tier checks the lock in code, not only by `disabled` in the page. Keep it that way: a new control goes through `editStand`, `editTier` or a store function the test can call, with a break for its lock check.
- Seat colours in `seating.overrides` and hidden parts are outside the promise. A tier's own `paint` is inside it.
