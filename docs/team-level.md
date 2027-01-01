# Team level and tunnels

The first step is built: 18 of the 25 venues have the teams, the officials and the press on the level of the field. The other steps are a plan. It moves the teams, the officials and the press to the level of the field, and gives each venue its own kind of tunnel. Lengths are in metres unless marked.

## What was wrong

- `walkoutOf` in `src/geometry/walkout.ts` draws every team tunnel. It starts at a door in the public concourse, goes down steps and runs out under the seats.
- `teamRooms` in `src/interiors/character.ts` puts the dressing room and the press room on level 0, which is the public concourse. `planInteriors` places them among the shops.
- `open` in `walkout.ts` has three field entrances, chosen by sport: padded chute (American football), striped cover (other field sports), short pad (arenas).
- `mannerOf` has four finishes for the passage.

Measured on the 25 presets:

| Finding | Venues |
|---|---|
| Have a team tunnel | 22 |
| Tunnel comes down steps from the concourse (6 to 40 steps) | 20 |
| Tunnel is at field level, but the dressing room is on the concourse 9 to 11 m above it | 2 (SoFi, Mercedes-Benz) |
| Same striped cover at the field | 9 (eight soccer grounds and Summit Park) |
| No team tunnel | 3 (Cedar Green, Ridge High, Willow Track) |

## Does a field level fit?

Clear height is the concourse floor less 0.35 m of slab. Free area is behind the main stand, from where the seats are 2.7 m up to the back of the street lobby.

| Group | Venues | Clear height | Free area |
|---|---|---|---|
| Fits now | 18 | 2.6 to 11.1 | 419 to 8,742 m² |
| Fits if the concourse is raised | Alton Field, The Foundry, Glacier Arena, Crypto.com | 0.6 to 1.6 now, about 3.1 after | 1,006 to 2,078 m² |
| No storey under the seats | Cedar Green, Ridge High, Willow Track | none | none |

- Tottenham has the least height of the 18, at 2.6 m. Courtside has the least area.
- Raising a concourse means moving the spectator tunnels up to a later row (`portalRow`). Tested with `solve`:

| Venue | Row now | Row after | Concourse floor | Change in seats |
|---|---|---|---|---|
| Alton Field | 10 | 14 | 2.0 to 3.5 | 0 |
| The Foundry | 12 | 16 | 2.0 to 3.4 | 0 |
| Glacier Arena | 10 | 16 | 1.3 to 3.4 | 0 |
| Crypto.com | 10 | 18 | 0.9 to 3.5 | -12 |

No new warnings came up. Headroom on the raised concourse is tightest at Crypto.com, at 2.5 m. Crypto.com is a surveyed venue, so check its concourse level against a source before moving it.

## Rules for the layout

1. The tunnel floor is level with the field from the locker rooms to the grass. No steps.
2. No door leads from a public concourse to the team level. A solid wall separates it from the street lobby.
3. Home and away rooms stand on opposite sides of the tunnel. Officials have a room of their own.
4. A service corridor crosses behind the locker rooms, from the team bus door to the tunnel.
5. The mixed zone lies between the locker rooms and the bus door. The press conference room and press workroom open off it.
6. Rooms stop where the seats leave less than 2.7 m, and keep clear of raker columns.

### Room sizes

| Room | Soccer and general | American football |
|---|---|---|
| Player changing, each team | 55 m² | 390 m² home, 310 m² away |
| Team staff | 20 m² | with the coaches' rooms |
| Treatment | 15 m² | 230 m² |
| Officials | 20 m² | 20 m² or more |
| Medical | 25 m² | 25 m² or more |
| Press conference | 50 seats | 190 m² |
| Mixed zone | 50 people | 50 people |
| Service corridor | 3 m | 4.9 m |

Sources: UEFA Stadium Infrastructure Regulations 2025, articles 11, 37 and 38 (changing, staff, treatment, officials, press conference, mixed zone); FIFA stadium guidelines 6.1 (medical, rooms either side of the tunnel); the 2002 Minnesota joint-use stadium programme (4,500 sq ft home locker room, 2,500 sq ft training room, 2,000 sq ft interview room, 16 ft service tunnel). The away locker room, the 3 m corridor and every American football figure marked "or more" are our own working sizes.

A small venue combines changing, staff and treatment in one 60 m² room, as UEFA recommends for categories 1 and 2.

## Which venues get what

| Type | When | Result |
|---|---|---|
| Field level | A concourse at least 3 m over the field, or one that can be raised to it | The full layout above |
| Field house | Bleachers and small school grounds, with no storey under the seats | A separate building beside the field, with a gate. Public access is fine here |

## Variety

Three choices, each with an Automatic setting and each open to edit.

| Choice | Options |
|---|---|
| Position | Centre, corner, behind the goal or end zone, two tunnels (home and away) |
| Field entrance | Flush arch, cloth cover, clear cover, glass sides, padded chute, inflatable arch, field gate, arena curtain |
| Passage finish | The four of today, plus raw concrete, mosaic, screens, and glass onto a tunnel club |

- The cloth cover can be plain, banded or have a single stripe. Plain is the default.
- "Corner" means the last block of a side stand, or the gap where a venue has an open corner. Corner decks stay uncut.
- A new or varied design chooses from its seed, sport, size and facade, so the same file always gives the same tunnel.

### First assignment for the designed venues

| Venue | Position | Field entrance | Passage finish |
|---|---|---|---|
| Harbor Park | Centre | Clear cover | Lit |
| Cedar Green | Field house | Field gate | none |
| Alton Field | Corner | Flush brick arch | Heritage |
| Westbridge | End zone | Inflatable arch | Painted |
| Crown Lane | Centre | Plain cloth cover | Heritage, glazed tile |
| Port Union | Corner | Flush steel arch | Painted, street art |
| Monument Field | Two tunnels | Flush stone arch | Panelled |
| Liberty Bowl | End zone, at the open end | Field gate with a wide ramp | Raw concrete |
| Capital Ground | Centre | Glass sides | Tunnel club |
| The Lantern | Centre | Flush lit arch | Screens |
| Summit Park | Corner | Field gate | Painted mural |
| The Foundry | Corner | Arena curtain | Painted, steel |
| Glacier Arena | Two tunnels | Arena curtain | Lit |
| Courtside | Behind the baseline | Flush timber arch | Panelled |
| Exchange Hall | Behind the stage | Arena curtain | Raw concrete |
| Atelier | Centre | Flush concrete arch | Mosaic |
| Ridge High | Field house | Inflatable arch | none |
| Willow Track | Field house | Field gate | none |

The seven real venues need research before they are assigned. The research files have nothing on the team tunnel at Arrowhead. Tottenham has a tunnel club behind glass.

## Code

| Part | Change |
|---|---|
| `src/engine/team-level.ts` (new) | Decides the type, fits the rooms, returns the tunnel line, rooms, corridor and doors |
| `src/engine/layout.ts` | `teamStand` and `teamsOut` take position and width; allow two openings |
| `src/engine/circulation.ts` | Drop the team's door from walkways; stop placing dressing and press rooms on level 0 |
| `src/geometry/team-level.ts` (new) | Draws the corridor, walls and rooms, reusing `dressing` and `press` from `players.ts` |
| `src/geometry/walkout.ts` | Flat passage; remove the public door and steps; move field entrances to `src/geometry/mouths.ts` (new) |
| `src/model/project.ts` | Optional `concourse.teams`: position, entrance, cloth, finish. Left out means Automatic, so old files still load. `concourse.players: false` still turns it off |
| `src/ui/Systems.ts` | A "Team areas" group |
| `src/render/tours.ts`, `cameras.ts` | Locker room, tunnel and press stops at field level |
| `roblox/` | Compile the new modules; add Locker room and Press room to "Go to". Visitors can also walk in from the field |

## Order of work

1. **Move the teams down.** Built. Team level and flat tunnel for the 18 venues that fit now (`src/geometry/team-level.ts`, `src/geometry/team-draw.ts`).
2. **Variety.** Positions, field entrances, finishes, editor controls and the assignment above.
3. **The other seven.** Raise four concourses; add field houses to three grounds.
4. **Arrival.** Team bus door, loading dock and tunnel clubs, and the researched real venues.

## Doors

Every door opens and has something behind it. `doorsOf` in `src/geometry/doors.ts` lists them, and the app and the Roblox game hang their leaves from that list. The drawing only leaves the opening.

- **Doors on hinges** give way from either side and close again. A door of more than 1.3 m is a pair.
- **Rooms off the concourse** are furnished: kitchens, beer cellars, stores, first aid, accessible toilets and Changing Places (`src/geometry/backrooms.ts`). The cubicles of a washroom are real too.
- **Counters** have a door at one end, where the staff go in.
- **Lift doors** slide, and a car stands behind them for whoever comes.
- **No painted doors.** The ones that were on long walls and at the ends of tunnels are gone.

`src/tests/doors-1.test.ts` to `doors-4.test.ts` walk through every door of the 25 venues and open it all the way.

## Checks

- No steps between a locker room and the field, in every venue of the field-level type.
- No walking route from a public concourse or the street lobby into the team level. Extend `scripts/access-audit.ts` and `scripts/exposure-audit.ts`.
- Every room has its clear height, and no column or raker stands in a room or the tunnel.
- No two of the designed venues share the same position, entrance and finish.
- A project saved before this change opens, and a locked stand keeps its seats.
- `bun run check`, `bun run test`, `bun run verify:saving`, `bun run roblox:test --full`, and screenshots of each type.

## Not settled

- **Sunken venues.** Arrowhead, SoFi and others sit 7 to 30 m below the street. The plan draws a closed loading door and no ramp up to the street.
- **Crossing the street lobby.** The bus door has to pass the public lobby. The plan closes one gate bay for it, which still has to be tested against the exit counts.
- **Second way out.** The service corridor gives one. This remains a conceptual model, not a code review.
