# Stairs, lifts, escalators and ramps

How people move between levels: what the generator draws, what each built venue is given, and how the result is checked. The code is `src/engine/circulation.ts` (where shafts go), `src/geometry/stairs.ts` (how they are drawn), `src/engine/spirals.ts` and `src/geometry/spirals.ts` (ramp towers), and `src/interiors/routes.ts` (the routes of the built venues).

## What is drawn

| Element | Rule |
|---|---|
| Stair | A switchback in a shaft against the outer wall: flights that turn at 1.8 m landings, in the same shaft on every raised level of the stand. Width comes from the egress code of the brief. |
| Lift | A shaft 2.9 m deep with 2.6 m of wall for each car, the same shaft on every level it serves. |
| Escalator | A 30° machine with flat steps and a 2.5 m landing at each end. Machines of a bank stand side by side, 1.6 m each, and the machines of consecutive storeys board at the same end. |
| Ramp | A switchback ramp in a shaft, or a spiral tower outside the wall where the venue has one. |

## Where parts of the building meet

The stands are laid out side by side, but people cross from one to the next. `planWalks` settles these joints before it places rooms, and `src/engine/access.ts` holds their dimensions.

| Joint | Rule |
|---|---|
| Neighbouring concourses | A stand or corner with no tunnels of its own takes the floor height of the stands either side, so the ring runs level. |
| A real change of level | A straight stair in the outer band joins the two floors, with a 1.8 m landing at each end. Arrowhead, Hard Rock and Tottenham have them. |
| No room, or more than 9 m apart | Both ends are guarded, and a warning says so. A taller stair would take the wall the stand's own stairs and lifts need. |
| Street to a raised concourse | A double-height lobby at street level, with the stairs and lifts at its back and a guarded overlook above. |
| Street to a floor less than a storey up or down | A stair of its own behind each gate. |
| A low rear landing | The pavilion moves out on the paving until the way past it has full headroom. Ridge High and Willow Track have one. |
| A bevelled corner | Rooms stop short of the turn by the depth they would project into the next aisle. |
| A drawn stand that narrows | A stair or lift stands where the stand is wide enough, and the suites stop where the wall turns in. |

Rules that keep them buildable:

- **A straight machine on a curved stand.** An escalator stands on the chord of the wall over its own length, set back by the bulge of the curve. Its landings follow the wall. A stand too curved to hold the chord in its outer band gets fewer machines, or none.
- **One well for the whole bank.** The floor is cut as a rectangle square to the machine, not along the curve of the walkway.
- **Headroom under a machine.** A machine is left out of a storey lower than 3.25 m when another machine stands over it, because the upper truss would leave less than 2.3 m.
- **Sunken bowls.** Where the field lies below the street, stairs, ramps and escalators stop at the street or at the lowest concourse. Only a lift goes on down to the field.
- **Corners.** A shaft keeps clear of the end of a stand where the next stand's concourse is at another level and reaches across it.
- **Ground.** A shaft that lands where there is no concourse floor gets a slab of its own. Where shafts land at street height inside the wall of a sunken venue, the street runs in under the lowest concourse to meet them.
- **Kept clear.** Ceiling posts stay off the foot of a shaft that comes down from the level above. Floodlight masts stand on the pavement outside the wall, beside a way in and not in it. A scoreboard at a stand under a whole roof hangs behind the front of it, one at an open canopy is fixed to the canopy's front edge and rises above it, and one at an open stand stands on posts behind the wall, clear of the ways in. A surveyed tower is opened where a concourse runs through its walls.
- **Structure.** The perimeter frame has no tie beam or brace across a shaft. A leaning façade stands plumb beside the occupied floors and leans only above them.
- **Signs.** A hung sign moves aside from the stairs and lifts of its own level and of the level above.

## The built venues

`venueRoutes` in `src/interiors/routes.ts` locates each bank once around the perimeter and names the levels it serves. The generator then fits it to the building. Changing **Connections** in the app replaces the venue's routes with the generic layout.

| Venue | Routes given | Placed of brief |
|---|---|---|
| Arrowhead Stadium | Four corner spiral ramps. Two escalators at each of the north and south gates, to the club level only. Six lift banks. No public stairs. | Ramps 4/4, escalators 4/4, lifts 12/12 |
| Hard Rock Stadium | Twin spiral ramps at each corner. Corner escalators to the upper decks, lobby escalators on the long sides. Two stairs a long side. One lift a side. | Ramps 8/8, stairs 4/4, lifts 4/4, escalators 16/24 |
| Tottenham Hotspur Stadium | Two stair cores and two lift banks on each of three stands, open stairs on the fourth. An escalator bank on each long side. | Stairs 8/8, lifts 14/14, escalators 8/12 |
| SoFi Stadium | Stairs and escalators on every side, one ramp at the southeast end, lifts at the sides and corners. | Stairs 12/12, lifts 23/23, ramp 1/1, escalators 38/50 |
| Rose Bowl | 28 tunnels, seven to a side, and no vertical circulation but one lift to the field. | Lift 1/1 |
| Mercedes-Benz Stadium | One ramp on the north side, a lift lobby at each corner, two stairs a side, escalator banks that each serve a different pair of levels. | Ramp 1/1, stairs 8/8, lifts 8/8, escalators 18/20 |
| Crypto.com Arena | One storey of 15.9 m from the main concourse to the upper one. Two stairs on every side and one at two corners. Lifts at the two ends and three corners. A long escalator behind the glass on each long side and at the two corners by the plazas. | Stairs 10/10, lifts 10/10, escalators 4/11 |

Why some escalators are missing:

- **Hard Rock, Mercedes-Benz, Crypto.com.** A corner or a round end is too curved for two machines side by side on a chord inside the outer band. Hard Rock's four corner banks and Mercedes-Benz's Sky Bridge bank hold one machine a storey in place of two. Crypto.com has one storey to climb where the building has landings at its suite floors, so one machine 46 m long stands for several short ones, and four fill what wall there is.
- **Tottenham.** The storey from the street to the podium is 3.0 m. The banks start at the podium.
- **SoFi.** The table also names the storey from the field to the lowest concourse. Only lifts go there, so twelve machines are not placed. Every bank that is placed holds its pair.

## Sources and their limits

- **Counts.** Only SoFi (23 lifts, 50 escalators) and Crypto.com (10 lifts, 11 escalators) have published counts, held in `src/interiors/survey.ts`. `builtBrief` in `src/model/presets.ts` puts them in the venue's brief. Tottenham's published five lifts are not used, because they cover only part of the building. Every other count in the table above is what the banks of the route table add up to. Arrowhead's four escalators are its two gate pairs.
- **Which routes a venue has** (spirals, ramps, which gate has escalators, which levels a bank serves) follows each venue's public visitor and accessibility information and photographs. It was not taken from drawings. No links were kept with this work, so check a line against the venue's current guide before relying on it.
- **Positions** along each stand, bank sizes and widths are design estimates. So are the levels a bank serves where the venue does not publish them.
- **Spiral towers** stand outside the corner bays the route table names. Their radii are design estimates: 17.6 m at Arrowhead, 16 to 17 m at Hard Rock. The number of turns follows from the storey heights of the model, 4.25 m a turn, so a tower has fewer turns than the real one where the model has fewer levels.
- **The Rose Bowl** has 28 numbered tunnels. The preset has seven on each side.

## Checks

```
bun scripts/circulation-audit.ts 18 19 20 21 22 23 24 > routes.json
```

The audit walks every tread, step, landing and ramp of each preset and casts rays against the triangles the generator emits: the other levels of the same shaft, floors, ceilings, the frame, the façade and the venue's own structures. A point is **blocked** if anything is less than 2.3 m over it, and **unsupported** if no surface lies within 55 mm under it.

All 25 presets have no blocked and no unsupported point, and none raises a warning. `src/tests/walk-section.test.ts` and `src/tests/fitout.test.ts` cover the placement rules.

```
bun scripts/roam-audit.ts > roam.json
```

The roam audit builds each preset as the app draws it and sends a visitor through it on foot, moved by the Walk tool's own rules (`src/render/walker.ts`): along every concourse, down and up every stair, ramp and escalator, out to the seats and back through every entrance, and to every lift door. It also pushes the visitor at the guards of the stairs, the balustrades of the escalators and the outer wall of each concourse, which have to hold. A trip fails where the visitor is stopped, and the result names the part that stopped them. `--before` runs the same trips by the Walk tool's old rules. All 25 presets pass every trip. `src/tests/roam.test.ts` keeps five of them passing and `src/tests/walker.test.ts` and `src/tests/navigation.test.ts` cover the rules, the lifts and the escalators.

The same trips are walked in the Roblox game's solid ground, which is made of blocks worked out from the drawing (`roblox/src/shared/Solid.luau`) and is not the drawing itself. `bun run roblox:test` walks five venues and `bun run roblox:test --full` all 25. There a foot bridges a crack of up to 6 cm between two blocks. All 25 pass every trip. The game's lifts and escalators are the app's own (`src/render/transit.ts`, compiled to Luau), and the same run checks that every escalator step in all 25 venues is set moving the way its machine runs.

```
bun scripts/access-audit.ts --starters > access.json
bun scripts/access-audit.ts --roblox --starters > access-roblox.json
```

The access audit covers the 25 presets, the imported Riverside example and the four starter shapes. It adds the trips between parts of the building: in from the street, up from the lobby, across every joint between stands, along the players' tunnel and over the spiral ramps and bridges. It also fails a venue with a low landing, a closed joint, anything left between knee and eye height, or less than 1.8 m to stand in. All 30 pass, with 1.88 m at the lowest point. `src/tests/access.test.ts` covers the rules.

## On foot

The Walk tool, and looking around during a tour, move a visitor as a body and not as a point. They stand on the floor under their hips, climb a step of up to 0.62 m, will not step off a drop of more than 0.81 m, stop at anything between knee and head height across their shoulders, slide along a wall they meet at an angle, and stoop under anything lower than their eyes down to 1.3 m. An escalator carries whoever stands on it at 0.5 m/s, the first machine of a bank up and the next down. Lift doors slide open for whoever comes near, and the car behind them can be walked into. It is ridden with Page Up and Page Down, or the buttons shown at its door and in the car. Someone in the car stays in it, and someone in front of it is set down in front of the same door on the other floor.

## Closed off from the frame

Nobody should see or enter the space under the seats. Where a stand ends with nothing beside it, or beside a lower one, a wall closes it up to the underside of the seats (`src/geometry/ends.ts`). An end that faces open air is finished as poured concrete: shutter joints every 3.6 m, pour lines every 2.7 m, tie holes close up, a base course and a coping that follows the rake. A wall also closes the gap behind the last row of a tier with another above it, the slot over a suite roof, the end of a run of suites, and the open back of a small stand. The shafts of stairs, ramps and escalators are closed between one concourse's ceiling and the next floor. Where the rooms of two stands differ in depth, a return wall joins them. The lowest lift stop in a sunken bowl has a small landing of its own.

## Rails at every drop

| Where | Guard |
| --- | --- |
| Outer edge of a concourse, a spiral ramp, the open end of a stand | 1.25 m |
| Stairs and landings beside a void | 1.13 m |
| Front of an upper tier | 1.15 m, and 1.45 m at the foot of each aisle |
| Over a tunnel mouth or an entrance to the seats | 0.94 m across the back, with corner posts |
| Plinth and street edges more than 1 m above the ground beside them | 1.12 m parapet; a kerb where the drop is less |

On a surveyed outline the rails are beams from post to post, because a swept rail is squeezed flat where the outline's directions lean.

`bun scripts/exposure-audit.ts` walks the Roblox game's solid ground everywhere a visitor can get to. It reports each way into the frame and each edge someone can walk off. `--jump` adds jumps and falls. `bun scripts/solid-audit.ts` compares the drawing with the solid blocks: anything drawn that can be walked through, and anything solid with nothing drawn there. Both run for all 25 presets in `bun run roblox:test --full`.

## Known limits

- In the sunken venues the street is not a level of the model. Arrowhead's spirals reach it. At SoFi the stairs and escalators stop at the lowest concourse. At Crypto.com the lowest concourse is the street, and the level under it is the back of house, which has [a way in of its own](surveys.md#cryptocom-arena-inside). At Mercedes-Benz they stop on the street, which runs in under the lowest concourse, but the wall has no door drawn from there to the plaza.
- This is a conceptual model for a design tool and a game. Its members are sized to look and fit right. Nothing here is a structural calculation or a code review.
- A stand raised more than 9 m over its neighbour is not joined to it on the upper levels. People go down and round.
- The ground stairs behind the gates have no lift beside them. In those venues the way without steps is not modelled.
- A side stand at Mercedes-Benz has no lift of its own, because the four public lobbies are at the corners. The suite study therefore reports no step-free way to a suite floor added to a side stand there.
- The JSON results under `docs/interior-architecture` were recorded before these routes and the Rose Bowl's 28 tunnels. They have not been run again.
