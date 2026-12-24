# Three-week grey-block prototype: arena ball sport on Roblox

This plan builds a 3-a-side ball game in an enclosed grey arena and uses it to answer three questions before any money goes on art:

1. **Feel.** Does kicking a physics ball feel instant and fair when the server decides everything, at the 100 to 300 ms of latency most players have?
2. **Phones.** Does a full match hold its frame rate on an Android phone with 2 to 4 GB of memory?
3. **Fun.** Do people ask for another match when everything is grey?

The plan ends on day 15 with a decision: continue, change the design, change the networking, or stop.

It is written for the state of Roblox on 23 December 2026. Settings and API names were checked against Roblox's documentation of that date. Nothing here has been run in Studio, so treat the code as a sketch. Numbers marked *(target)* are thresholds I chose for this plan; Roblox publishes none.

## The game, fixed for three weeks

| Element | Decision | Why |
|---|---|---|
| Players | 3 against 3, one server per match | Published games on this networking mode stop at about 12 players per server; 6 leaves room |
| Arena | Enclosed box, about 110 × 64 studs (31 × 18 m), walls 24 studs high, with a ceiling | The ball never leaves play, so there are no throw-in rules to write |
| Goals | 11 studs wide, 7 high (3 × 2 m) | Futsal proportions |
| Characters | Standard Roblox characters, unchanged | Their movement is predicted automatically, with no code |
| Ball | One plain sphere part, 2 studs across | Parts under 1 stud lose collision accuracy; mesh balls cost more than plain parts |
| Actions | Move, jump, kick (tap to pass, hold to shoot) | One mechanic to tune |
| Match | First to 5 goals or 3 minutes | Short enough to play several in a session |

A stud is Roblox's length unit, 28 cm. Everything is built from untextured grey blocks.

**Not in the prototype:** art, textures, lighting work, menus, shop, progression, saved data, matchmaking, bots, more than one arena, anti-cheat beyond the networking mode itself.

## Before day 1

- **A Windows or Mac machine for Roblox Studio.** Studio, Roblox's free editor, does not run on Linux.
- **A Roblox account that can publish.** It needs an age check, and it must be at least 2 days old before a game can go to players aged 16 and over. Start this first because of the wait.
- **One Android phone with 2 to 4 GB of memory.** By Roblox's rough figures, about two in five players are on such a phone. Borrowed or second-hand is fine.
- **Five people for two playtests in week 3.** Roblox lets you invite up to 10 friends as early testers before a game is public; for an adult creator they must be 16 or older.
- **Source control.** Turn on Script Sync, which keeps scripts as files on disk, and commit them to Git. Put `--!strict` at the top of every script for type checking.
- **Optional: an AI coding agent.** Roblox's Studio MCP server lets an agent edit, run and screenshot the game. Point it at a test copy only.

## Settings to fix on day 3

All of these are properties of `Workspace`, set in Studio. Scripts cannot change the first two.

| Setting | Value | Note |
|---|---|---|
| `AuthorityMode` | `Server` | Turns on Server Authority: the server runs the simulation, each device predicts its own result and corrects itself. It also switches on five companion settings, including `UseFixedSimulation` and `StreamingEnabled` |
| `PhysicsSteppingMethod` | `Fixed` | Always 240 physics steps a second. The default drops to 60, where a hard shot can pass through a thin wall |
| `Gravity` | Start at 35 | The realistic value. The default, 196.2, is 5.6 times real |
| `NextGenerationPhysicsSolver` | Leave off | It cannot be published yet |

Two build rules follow from the physics:

- **Walls, floor and goal backs at least 4 studs thick,** and kick speed capped at 150 studs a second (42 m/s). Roblox checks collisions only at each step, so thin walls and very fast balls leak.
- **Give the ball its own density, bounce and friction.** Default plastic is slippery and far too heavy for a ball. Start near density 0.08, bounce 0.7 and friction 0.5 *(starting values to tune)*.

## How the code is laid out

Server Authority needs the gameplay code to run identically on the server and on every device, because a device re-runs it when the server corrects a prediction. Roblox's pattern is one shared module with two one-line loaders.

- `ReplicatedStorage/Simulation` (ModuleScript): all gameplay, inside `RunService:BindToSimulation`, which calls it 60 times a second.
- `Simulation/ServerLoader` (Script) and `Simulation/ClientLoader` (LocalScript): each calls `Simulation.Initialize()`.
- `ReplicatedStorage/Config` (ModuleScript): every tunable number in one place.
- `ReplicatedStorage/Inputs` (folder holding an `InputContext` with a `Kick` action): a server script clones it under each player.
- A client render script: draws the visible ball and plays sounds, outside the simulation.

Five rules keep predictions correct:

1. **State lives in attributes, not variables.** Attributes on predicted objects are rolled back and replayed; plain Luau variables are not.
2. **Read input only through `InputAction:GetState()`,** never through `UserInputService` events.
3. **Use `time()` for all timing.** It is synchronised and rewinds during a replay.
4. **Never call `Destroy()` or use Roblox's built-in Tools inside the simulation.** Neither is supported there.
5. **Decide goals on the server only,** and tell devices with a remote event. A device then never shows a goal that is later withdrawn.

A sketch of the kick, following the pattern in Roblox's documentation:

```lua
--!strict
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Config = require(game.ReplicatedStorage.Config)

local Simulation = {}

function Simulation.Initialize()
	local ball = workspace.Ball :: BasePart

	RunService:BindToSimulation(function(deltaTime: number)
		for _, player in Players:GetPlayers() do
			local character = player.Character
			if not character then continue end
			local root = (character :: any).HumanoidRootPart :: BasePart
			local kick = (player :: any).Inputs.Play.Kick :: InputAction

			local now = time()
			local readyAt = root:GetAttribute("KickReadyAt") or 0
			if kick:GetState() and now >= readyAt then
				local reach = (ball.Position - root.Position).Magnitude
				if reach <= Config.KickReach then
					local aim = (root.CFrame.LookVector + Vector3.new(0, Config.KickLift, 0)).Unit
					ball.AssemblyLinearVelocity = aim * Config.KickSpeed
				end
				root:SetAttribute("KickReadyAt", now + Config.KickCooldown)
			end
		end
	end)
end

return Simulation
```

Two additions make the ball look right:

- **Force the ball to be predicted.** On each device call `RunService:SetPredictionMode(ball, Enum.PredictionMode.On)`. Otherwise it is predicted only while it is near that player.
- **Draw a copy.** Make the simulated ball invisible and render a second, non-colliding ball that follows it. Roblox's own soccer template smooths the copy only after the simulated ball jumps a long way, so there is no visual delay in normal play.

## The schedule

### Week 1: baseline, then the kick alone

| Day | Work | Done when |
|---|---|---|
| 1 | Set up Studio, Script Sync, Git and the phone. Open Roblox's Soccer Server Authority Template and play it | You have played a match against yourself with two test clients |
| 2 | Run the unmodified template through the test routine below and write the numbers down | You have a baseline for latency feel and phone frame rate |
| 3 | New empty place. Apply the settings. Build the grey arena, the ball and the three-script skeleton | A ball drops and bounces in an empty arena |
| 4 | Add the `Kick` input action, the kick code and an on-screen kick button for touch | You can dribble and shoot alone on PC and phone |
| 5 | Tuning day. Change only `Config`: gravity with jump height, ball size, density, bounce, friction, kick speed and lift | One set of values you would defend, committed |

Day 2 is the cheapest test in the plan. If Roblox's own template feels bad on your phone, your game will too, and you learn it before writing code.

For tuning, try gravity and jump height as pairs: 35 with a jump of 2.5 studs, 70 with 4, and the default 196.2 with 7.2 *(starting pairs)*. Lower gravity gives slower, more readable ball arcs.

### Week 2: networked and fair

| Day | Work | Done when |
|---|---|---|
| 6 | Force ball prediction on. Add the invisible simulated ball and the smoothed visible copy | Your own kicks show with no delay at 200 ms of added latency |
| 7 | Goals, score, kick-off reset and match clock, decided on the server, with match state in attributes | A full match runs start to finish |
| 8 | Contested ball. Add a short wind-up before the kick lands (100 to 150 ms), with the wind-up stored in an attribute | Two clients fighting for the ball see the same outcome |
| 9 | Latency day. Run the test routine with 6 local clients at 100, 200 and 300 ms | Numbers recorded for each latency |
| 10 | Publish privately and repeat the routine on a real Roblox server with the phone | Numbers recorded; mid-point check below |

Day 8 targets the known weak point. A device cannot predict another player's kick, so the ball snaps when an opponent shoots. A wind-up gives other devices warning. Whether that hides the snap at 200 ms is not known in advance; it is what the day measures.

Day 10 matters because developers report that real servers feel worse than Studio at the same latency.

**Mid-point check, end of day 10.** If the server cannot hold its step rate with 6 players, or the phone is under 30 frames a second in an empty grey arena, stop adding features and spend week 3 on that problem alone.

### Week 3: real phone, real people

| Day | Work | Done when |
|---|---|---|
| 11 | 15-minute phone session so the phone heats up. Record a MicroProfiler capture and fix the largest cost | Frame rate after 15 minutes is recorded |
| 12 | Touch controls and camera on the phone. Add kick sound and a small camera nudge on the kicking player's device only | A phone player can pass and shoot on purpose |
| 13 | Playtest 1 with five invited testers, at least one on a phone | Notes on every moment someone complained or laughed |
| 14 | Fix the top three complaints. Try one match at 5 against 5 to find the ceiling | Playtest 2 completed |
| 15 | Score the prototype against the gates and write the decision down | A one-page result with the numbers |

## The test routine

Run it on days 2, 9, 10 and 14 so the numbers can be compared.

| Check | How | Pass |
|---|---|---|
| Server keeps up | Server Authority visualizer (Ctrl+Shift+F6, or ⌘+Shift+F6 on Mac), line "RCC heartbeat FPS", with a full server | 59 or higher. Roblox says the game degrades below that |
| Inputs arrive on time | Same visualizer, "Input accept rate" | 95% or higher *(target)* |
| Predictions hold | Same visualizer, "Instance prediction success rate" | 90% or higher in open play at 100 ms *(target)* |
| Bad connection | Studio's Network Simulator at 300 ms latency with 100 ms jitter, Roblox's example of a poor connection | Still playable: your own kick shows at once, and the ball snaps visibly no more than a few times a match *(target)* |
| Phone frame rate | 2 to 4 GB Android phone, full match, after 15 minutes | 40 frames a second on average and never under 30 *(target)*. One live sports game averaged 25 on phones after adopting this mode, and its developer wanted to revert |
| Incoming data | Studio's network stats, per player | Under 50 KB/s *(target, from a widely used community budget)* |
| Tunnelling | Fire 100 maximum-power shots at each wall and goal back | No ball leaves the arena |

Two notes on the tools. The Network Simulator's latency setting is one-way and separate for each direction, so check what round trip you are actually testing. If the simulator is missing, enable the "New Device Simulator" beta feature in Studio.

## The decision on day 15

| Result | What to do |
|---|---|
| All checks pass, and at least four of six testers ask for another match *(target)* | Continue: add a first-session flow and sound, then release to players aged 16 and over, which is free |
| Feel and fun pass, phone fails | Cut to 2 against 2, lower the kick speed, shrink the arena, and retest before going on |
| Fun passes, latency feel fails even with the wind-up | Rebuild the ball on Roblox's default networking, where the nearest player's device owns the ball and the server checks the result. Roblox's engineers call that mode more responsive; it is also easier to cheat |
| Fun fails | Change the game, not the technology. Try one rule change per playtest (ball size, arena size, a dash move) for one more week, then stop |

## Risks known in advance

| Risk | Evidence | What the plan does |
|---|---|---|
| Phones run it slowly | A correction at 100 ms latency costs 6.25 times the normal simulation work, and everything predicted is re-run | One ball, six characters, phone tested from day 2 |
| Other players' kicks cannot be predicted | Roblox does not forward other players' inputs by default | Wind-up on day 8; smoothed ball copy |
| Fast shots pass through walls | Roblox has no continuous collision detection | Fixed stepping, thick walls, capped kick speed, 100-shot test |
| No official player limit | Roblox staff gave "20 or lower" for colliding cars, and nothing for ball games | Start at 6, probe 10 on day 14 |
| Documentation disagrees with itself | A July 2026 announcement says Tools are supported; today's documentation says they are not | The prototype uses no Tools |
| Studio flatters the result | Developers report real servers feel worse | Real-server test on day 10, not day 15 |

## Sources

- Roblox, [Server authority model](https://create.roblox.com/docs/projects/server-authority) and [Server authority techniques](https://create.roblox.com/docs/projects/server-authority/techniques): settings, code pattern, prediction, visualizer.
- Roblox, [Soccer Server Authority Template](https://www.roblox.com/games/110687099504272/Soccer-Server-Authority-Template).
- Roblox, [Adaptive timestepping](https://create.roblox.com/docs/physics/adaptive-timestepping) and [Units](https://create.roblox.com/docs/physics/units): stepping modes and gravity.
- Roblox, [Server Authority full release](https://devforum.roblox.com/t/4727993), [improvements of 16 December 2026](https://devforum.roblox.com/t/5035614) and the staff post on [correction cost](https://devforum.roblox.com/t/4624565).
- Roblox, [Publish games and places](https://create.roblox.com/docs/production/publishing/publish-games-and-places): early testers.
- Developer reports of [phone frame rate after adopting the mode](https://devforum.roblox.com/t/4728153/9) and of [real servers feeling worse than Studio](https://devforum.roblox.com/t/4727993/144).
- The community [performance budget](https://devforum.roblox.com/t/3127146) behind the 50 KB/s figure.
