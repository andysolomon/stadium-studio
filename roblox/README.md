# Stadium Studio for Roblox

The stadiums from Stadium Studio as a Roblox game, at true size. Pick any of the 25 venues, walk in through the gates and concourses, sit in the stands, and go down to the pitch and kick a ball that flies the way a real one does. Change the stadium from inside the game and it is rebuilt around you, for every player in the server.

![The bowl from the air](docs/aerial.jpg)

| | |
|---|---|
| ![On the pitch](docs/pitch.jpg) | ![From the lower tier](docs/stand.jpg) |
| ![A concourse](docs/concourse.jpg) | ![A club, furnished](docs/club.jpg) |
| ![Outside](docs/outside.jpg) | ![At night](docs/night.jpg) |

## Build and play

You need [Bun](https://bun.sh), [mise](https://mise.jdx.dev) and Roblox Studio.

```sh
bun install                 # in the repository root
cd roblox && mise install   # Rojo, the Luau command line and the formatter
cd .. && bun run roblox:build
```

That writes `roblox/stadium-studio.rbxl`. Open it in Roblox Studio and press Play.

To work on the game with Studio open, run `mise exec -- rojo serve` in `roblox/` and connect with the Rojo plugin. After a change to the app's engine in `src/`, run `bun roblox/compile/build.ts` again.

### Publishing

Publish from Studio (File › Publish to Roblox). Then, in Experience Settings › Security, turn on **Allow Mesh / Image APIs**. The stadium is drawn on each player's device with those APIs. Without the setting, players see plain concrete blocks and a message saying what to turn on.

Three venues carry the names of real stadiums and teams' homes (Arrowhead, SoFi and so on). Check whether you want those names in a public game.

## Controls

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move, jump, look | Roblox's own | Roblox's own | Roblox's own |
| Run | Hold Shift | Press the left stick | Run button |
| Kick | Hold F, let go | Hold X, let go | Kick button |
| Curl the kick | Hold Q or E while kicking | | |
| Venues, Design, Go to | V, B, G | On-screen buttons | On-screen buttons |
| Fold the map away, bring it back | M, or click it | | Tap it |

The longer the kick is held, the harder and higher it goes. It goes where the camera looks. A ball through the goal scores; in American football it must go between the uprights above the bar.

**Design** changes the time of day, sport, shape, roof, facade, tiers, rows, seats, colours, scoreboard design and size, and crowd. **Go to** moves you to the pitch, a tier, the entrance hall, a concourse, the players' tunnel, outside, or into a club or the shop, by name. The map shows where you are and which way you look, with north at the top, and names the room you are in.

## Your own stadium

In the web app, export a project as JSON and put the file in `roblox/designs/`. Build again and it appears at the end of the venue list. A file that breaks the app's rules is left out, and the server log says why. `designs/riverside.json` is an example.

## How it works

One stud is 0.28 m, so a player is about the height of a person and a 105 m pitch is 375 studs long. Gravity is set to match.

- **The engine is the app's own.** `compile/build.ts` compiles the TypeScript that lays out and draws a stadium (`src/engine`, `src/geometry`, `src/model`) to Luau, into `src/studio/` (generated, not committed). The game does not reimplement it.
- **The server** holds the one design everybody is in, checks every change with the app's rules, builds what can be stood on as invisible blocks, and runs the ball. The blocks come from the drawing itself (`src/shared/Solid.luau`): the building in outline, and every concourse as it is seen close up, so the stairs, ramps and escalators can be walked, a floor is open where a stair comes up through it, and the walls of the rooms and the guards of the stairs stop people. People arrive on the street outside (`src/shared/Arrival.luau`), which at a venue sunk into the ground is well above the pitch.
- **Nobody gets into the frame of the building.** Walls, floors and ceilings all stop a player, the ends of stands and the backs of the rows are closed, and a jump is 0.42 m. The camera stays on the player's side of the walls (`src/client/Sight.luau`): Roblox's own looks past anything unseen, and the solid blocks are unseen. `bun scripts/exposure-audit.ts [--jump]` looks for ways in at all 25 venues, and for edges with no rail. Roofs are solid too. `bun scripts/solid-audit.ts` looks for anything drawn that can be walked through and anything solid that is not drawn.
- **Materials** are Roblox's own, chosen from the name of the app's finish (`src/client/Finish.luau`): brick, concrete, timber boards, ceramic tile, terrazzo, plaster, metal.
- **Lifts and escalators** are where the app has them, read from the layout by the app's own code (`src/shared/Transit.luau`). The steps of an escalator carry whoever stands on them at 0.5 m/s; in each bank the first machine runs up and the next down. At a lift door a prompt offers the floor above and the floor below: R and C on a keyboard, up and down on a gamepad's pad, a tap on a phone. The doors slide open for whoever comes near, and the car can be walked into. It is not shown moving: a player in the car is in it on the other floor, and one at the door is set down in front of the same door there, facing out.
- **Doors** open for everybody who comes to them (`src/shared/Doors.luau`, `src/client/Swing.luau`). Each device swings the ones near it, and a door is never solid.
- **The teams' rooms** are on the level of the pitch. Players get to them by walking in from the field or with **Go to**, never from a concourse.
- **Each player's device** draws the stadium from the design: all of it in outline first, nearest pieces first, then each piece in full as the camera comes near. Nothing is uploaded to Roblox, so any design works without assets.
- **Clubs and shops** are furnished when a player comes near one on the same floor: tables laid, pictures and signs hung, lamps warmed, as in the web app's own visit. When the player leaves they go back to the plain drawing, because a whole furnished venue is up to 1.4 million triangles. The furniture that is only there close up can be walked through. Signs and pictures are painted on the device; the lettering on them is live text (`Signs.letter`).
- **The ball** is a Roblox part with real weight, drag and spin lift applied every step (`src/shared/Flight.luau`). A 30 m/s kick at 45° lands about 50 m away, not the 92 m it would without air, and sidespin bends a free kick by several metres.
- **The pitch** is painted on the device from the app's own drawing of the markings (`src/shared/Canvas.luau`).

```
roblox/
  compile/     turns the app's engine into Luau
  designs/     projects exported from the web app
  src/shared/  scale, the venue as pieces, flight, edits, solid ground, doors, lifts and escalators, the pitch painter
  src/server/  the game: design, ground, lifts, ball, goals, trees
  src/client/  drawing, sky, lights, sound, signs, menus, map, controls
  tests/       checks that run from the command line
```

## Checks

```sh
bun run roblox:test           # the outlines, and walks in five venues
bun run roblox:test --full    # also compares the close-up drawing and walks every venue
```

These run the compiled engine in the Luau command line and hold it against the app:

- all 25 venues solve to the same layout, number for number;
- all 25 draw the same parts with the same area, position, facing and colour;
- every seat of every venue comes out the same colour;
- the ball's flight, the edits a player may make, and the blocks players stand on;
- a visitor on foot gets round the game's blocks: `scripts/roam-audit.ts`, which walks the app's drawing, is sent
  along every concourse, up and down every stair, ramp and escalator, out to the seats through every entrance, and
  at the walls, guards and balustrades, in from the street, across the joints between stands and through the players'
  tunnels, in five venues, or all 25 and the Riverside example with `--full`;
- in all 25 venues the furnished clubs and shops match the app's, nothing outside the rooms changes, every sign has
  something on it, and "Go to" puts people on a floor and clear of anything solid;
- in all 25 venues the lifts stop and the escalators run where the app's do, every step of every escalator moves the
  way its machine runs, and nothing else moves.

Venues are checked several at a time; `TEST_WORKERS=2` runs fewer. They need the tools from `mise install`, so they are not part of `bun run test`.

## Known gaps

- Lettering is not painted: yard numbers and end-zone names. The scoreboard, the stadium name, the directions along a concourse and the signs of a furnished club or shop are real text.
- Suites are not furnished. Ridge High and Willow Track have no club or shop that can be walked to, so "Go to" lists none there.
- Night is lit by a raised moon and sky, not by the floodlights themselves. Roblox lights reach 17 m at most.
- Every player in a server can change the stadium. There are no saved designs between sessions.
- A large venue is 80,000 to 145,000 invisible blocks on the server, made in two or three seconds. Roblox streams in only the ones near each player.
- A lift has no car to see and its doors do not open: a player who asks is at the other floor at once. The steps of an escalator carry people but are not drawn moving.
- Nobody climbs: a character treats a handrail as the rung of a ladder and goes over it, so climbing is switched off.
- Phone and tablet layouts were checked in Studio's device simulator only. Not yet tried on a real phone or in a published game, where a device's memory for drawing may be tighter than Studio's.
