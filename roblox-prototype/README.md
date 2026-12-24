# Arena ball prototype

A 3-against-3 ball game in an enclosed grey arena, for Roblox, written for Server Authority (the server runs the simulation; each device predicts its own result and corrects itself). It is the code for the three-week grey-block prototype plan.

**Status: not yet run in Roblox Studio.** The code passes a type check against Roblox's current API, its game rules pass 13 logic tests outside Roblox, and it builds into a place file. Studio does not run on Linux, so nobody has pressed Play. Expect to fix things on the first run; the likely places are listed under "Check on the first run".

## Get it into Studio

Studio needs Windows or macOS. Pick one of these.

1. **Open the built place.** Copy `build/arena-ball-prototype.rbxl` to the Studio machine and open it. This is the quickest way to a first run.
2. **Live sync with Rojo.** On the machine holding this folder, run `rojo serve --address 0.0.0.0`. In Studio, install the Rojo plugin, open an empty place, and connect to that machine's address on port 34872. Edits to these files then appear in Studio as you save.
3. **By hand.** Create the scripts in Studio at the locations in the file table below and paste the contents. Then use Script Sync to keep them as files.

To rebuild the place file after changing code: `rojo build -o build/arena-ball-prototype.rbxl`.

## Settings to confirm in Studio

Select `Workspace` in the Explorer and check these in the Properties panel. The built place file sets the first two, but confirm them, because scripts cannot.

| Property | Value |
|---|---|
| `AuthorityMode` | `Server` |
| `PhysicsSteppingMethod` | `Fixed` |
| `NextGenerationPhysicsSolver` | Off (leave at its default) |

`Gravity` is set from `Config.Gravity` when the server starts. If `AuthorityMode` is wrong, the server script stops at once with a message saying so.

## Controls

| Device | Move and jump | Kick |
|---|---|---|
| Keyboard and mouse | Roblox defaults | `F` or left mouse button |
| Gamepad | Roblox defaults | `X` or right trigger |
| Touch | Roblox defaults | On-screen KICK button |

Tap to pass. Hold up to 0.6 seconds to shoot harder and higher; a bar shows the charge. The ball goes the way your character faces, and must be within 5 studs and not behind you.

## Files

| File | Runs on | Location in Studio | Purpose |
|---|---|---|---|
| `src/shared/Config.luau` | Both | `ReplicatedStorage.Shared.Config` | Every tunable number |
| `src/shared/Simulation.luau` | Both | `ReplicatedStorage.Shared.Simulation` | Kicks, ball damping, goals, match flow, wall test |
| `src/server/Main.server.luau` | Server | `ServerScriptService.Server.Main` | Settings check, teams, kick input for each player, start |
| `src/server/ArenaBuilder.luau` | Server | `ServerScriptService.Server.ArenaBuilder` | Builds the arena, spawn pads and ball from `Config` |
| `src/client/Main.client.luau` | Device | `StarterPlayer.StarterPlayerScripts.Client.Main` | Forces ball prediction, registers the local player, camera push on kick |
| `src/client/BallView.luau` | Device | `StarterPlayer.StarterPlayerScripts.Client.BallView` | The visible ball, which smooths out server corrections |
| `src/client/Hud.luau` | Device | `StarterPlayer.StarterPlayerScripts.Client.Hud` | Score, clock, charge bar, touch button, statistics |
| `tests/simulation.test.luau` | Your computer | Not in the place | Logic tests for `Simulation` |
| `default.project.json` | Your computer | Not in the place | Rojo project: file-to-Studio mapping and Workspace settings |

The place needs no hand-built content. The arena, ball, teams and inputs are all created by the server script when it starts, so changing `Config.Arena` and pressing Play rebuilds the arena.

## How it works

- **One shared simulation.** `Simulation.start` binds one function with `RunService:BindToSimulation`. The server and every device run it 60 times a second. A device re-runs it when the server corrects a prediction, so all game state lives in attributes, which Roblox rewinds, and none in Luau variables.
- **Kicks are booked on the ball.** Releasing the button writes the kick's velocity and landing time onto the ball as attributes. The ball moves `Config.Kick.WindUp` seconds later. Because the booking is on the ball, every device that predicts the ball can replay an opponent's kick on the right step once it hears of it.
- **The server alone decides the match.** Goals, the clock, resets and kick-offs run only where `RunService:IsServer()` is true. A device never shows a goal that the server did not award.
- **The visible ball is a copy.** The simulated ball is hidden on each device. `BallView` draws a second ball at the same place, and when a correction makes the simulated ball jump, the copy glides to it over about 70 ms.
- **Statistics on screen.** With `Config.Debug.ShowStats` on, the top-left corner shows average and worst frame rate over the last 10 seconds, ping, ball speed, kick count and escape count. This is how you read frame rate on a phone.

## Tuning

Change `src/shared/Config.luau` only. The values that matter most for feel:

| Value | Start | Effect |
|---|---|---|
| `Gravity` with `Character.JumpHeight` | 35 and 2.5 | Try 70 with 4, and 196.2 with 7.2. Lower gravity gives slower, more readable arcs |
| `Ball.Diameter` | 2 | Keep it at 1 or more; smaller parts lose collision accuracy |
| `Ball.Density` | 0.01 | How hard the ball is to push by running into it |
| `Ball.Elasticity`, `Arena.SurfaceElasticity` | 0.7, 0.6 | Bounce. Roblox averages the two surfaces |
| `Ball.LinearDamping` | 0.25 | Fraction of speed lost each second. Higher stops the ball sooner |
| `Kick.PassSpeed`, `Kick.ShotSpeed` | 45, 120 | Studs per second. 120 is 34 m/s, a hard football shot |
| `Kick.WindUp` | 0.1 | Delay before the ball leaves. Longer hides opponents' kicks better and feels slower to the kicker |
| `Ball.MaxSpeed` | 150 | Speed cap. Raise it only with the wall test |

One change from the plan: it suggested a ball density near 0.08. That is the density of a real football 0.79 studs across; at 2 studs across it makes a 7 kg ball. The code starts at 0.01.

## Tests

**Logic tests, outside Roblox.** With [Lune](https://github.com/lune-org/lune) installed, run this from this folder:

```
lune run tests/simulation.test.luau
```

They replace the engine with small fakes and check the rules: kick booking and wind-up, charge, reach, cooldown, contested balls, goals, match end, the clock, escapes, the speed cap, and that a device never decides a goal. They do not test physics or networking.

**Type check.** With [luau-lsp](https://github.com/JohnnyMorganz/luau-lsp) and its Roblox definitions file:

```
rojo sourcemap -o sourcemap.json
luau-lsp analyze --platform=roblox --definitions=globalTypes.d.luau --sourcemap=sourcemap.json src
```

**Wall test, inside Roblox.** Set `Config.Debug.WallTest = true` and press Play. The match is replaced by 400 maximum-speed shots from the centre in a spread of directions. The Output window prints a summary at the end, and the on-screen "escapes" count shows how many balls left the arena. It should stay at 0.

## Check on the first run

These are the parts most likely to need a fix, because they depend on engine behaviour that could not be tried here.

1. **Workspace settings in the built place.** Rojo accepted `AuthorityMode` and `PhysicsSteppingMethod` when building, but confirm in Studio that they arrived.
2. **The touch button.** `Hud` points an `InputBinding` at the on-screen button from the device (`touchBinding.UIButton = kickButton`). If kicks do not register on a phone, this is the first place to look.
3. **Left mouse button as kick.** It may also fire when clicking interface elements. Remove the `Mouse` binding in `Main.server.luau` if it gets in the way.
4. **Simulation Access errors.** Inside `BindToSimulation`, Roblox raises an error if code touches a member not marked "Simulation Access". Every member used there was checked against the API reference of 23 December 2026, but an error of that kind in the Output window means one was missed.
5. **Kick-off teleports.** The server moves each character to its kick-off spot from inside the simulation. Watch whether your own character snaps cleanly at kick-off.
6. **Kick-off positions.** `Simulation.kickoffCFrame` puts the character's root 3.5 studs above the floor, which suits standard avatars. Very tall or short avatars may start slightly in the air.

## Not included

Sound (no audio assets were chosen), art, menus, saved data, matchmaking, bots, and any anti-cheat beyond Server Authority itself.
