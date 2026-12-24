# Physics simulation on Roblox (checked 23 December 2026)

Tags: `[official]` Roblox or Epic, `[developer]` a game maker's report, `[data]` something measured or read from source, `[inference]` my reasoning. "#77" means reply 77 in the linked thread. A **stud** is Roblox's length unit (28 cm). A **part** is a solid object. A **constraint** is a joint: hinge, spring, rope. The **solver** works out the forces at joints and contacts.

## How does the engine simulate, and what are its hard limits?

### Takeaway
Roblox simulates rigid bodies only, at up to 240 steps a second, but by default it drops easy objects to 60 or 120. Collisions are checked only at each step, so small fast objects can pass through walls.

### Cited Findings
- **Step rate.** `LIVE` [official] 240 Hz is about four steps ("worldsteps") per frame at 60 fps. Adaptive mode picks 60, 120 or 240 Hz per group of objects, "up to 2.5 times" faster. Roblox advises `Fixed` (always 240 Hz) for racing, destruction and complex machines such as tanks — [Adaptive timestepping](https://create.roblox.com/docs/physics/adaptive-timestepping)
- [official] Adaptive has been the default since 6 Jul 2023 — [announcement](https://devforum.roblox.com/t/2455212), [current reference](https://create.roblox.com/docs/reference/engine/enums/PhysicsSteppingMethod)
- **Fixed-rate scripts.** `LIVE` (29 Apr 2026) [official] `RunService:BindToSimulation` runs code at 1 to 60 Hz whatever the frame rate, so scripts still cannot run on the 240 Hz step — [announcement](https://devforum.roblox.com/t/4605516)
- **Assemblies.** [official] Welded parts simulate as one rigid body, an "assembly" — [Assemblies](https://create.roblox.com/docs/physics/assemblies)
- **Sleep.** [official] Objects stop being simulated below 0.33 studs/s of movement, 0.42 studs/s of rotation and 0.24 studs/s² of acceleration — [Sleep system](https://create.roblox.com/docs/physics/sleep-system)
- **Scale.** [official] One mass unit (RMU) is 21.952 kg; water is 1 RMU per cubic stud. Default gravity is 196.2 studs/s² (54.9 m/s²); realistic is 35 — [Units](https://create.roblox.com/docs/physics/units)
- **Materials.** [official] Density / friction / bounce: Plastic (the default) 0.7 / 0.3 / 0.5; Concrete 2.403 / 0.7 / 0.2; Rubber 1.3 / 1.5 / 0.95 — [Materials](https://create.roblox.com/docs/parts/materials). Touching parts use a weighted average — [PhysicalProperties](https://create.roblox.com/docs/reference/engine/datatypes/PhysicalProperties)
- **Size.** [official] 0.001 to 2,048 studs per axis; below 0.05 a part is simulated as 0.05 — [BasePart.Size](https://create.roblox.com/docs/reference/engine/classes/BasePart#Size)
- **Spin.** [official] Above 120 revolutions a second nothing can be simulated; the practical limit is 30 (3 Dec 2026, #77) — [solver thread](https://devforum.roblox.com/t/5012672)
- **Speed.** [official] Clipping is "a limitation of the discrete collision detection system"; a fix is in work, undated (8 Dec 2026, #104) — [solver thread](https://devforum.roblox.com/t/5012672)
- **Mass.** [official] Joined assemblies "with a large difference in mass may cause instabilities"; no ratio is given — [AssemblyMass](https://create.roblox.com/docs/reference/engine/classes/BasePart#AssemblyMass)
- **Collision shapes.** [official] Cheapest first: Box, Hull, Default, PreciseConvexDecomposition — [Improve performance](https://create.roblox.com/docs/performance-optimization/improve). `LIVE` (17 Sep 2026) `Tunable` adds a precision slider per mesh — [announcement](https://devforum.roblox.com/t/4878198)

### Inferences
- A 1-stud ball can skip a 1-stud wall above about 480 studs/s (134 m/s) at 240 Hz, but above 120 studs/s (34 m/s, a hard football shot) at 60 Hz.
- Default gravity is 5.6 times real, so objects built at true size fall like toys.

### Gaps
- No documented top speed, safe mass ratio or part limit.

## What does the Next Generation Physics Solver change, and when?

### Takeaway
It is a full replacement, Studio-only since 2 Dec 2026. It is steadier for stacks, ropes and stiff springs, slower for now, and does not stop objects passing through walls.

### Cited Findings
All from the [solver thread](https://devforum.roblox.com/t/5012672) unless another link is given.
- `STUDIO BETA` (2 Dec 2026) [official] Turn on the beta feature, then set `Workspace.NextGenerationPhysicsSolver` to `Enabled`. Publishing does not change the live game.
- [official] Better at: stacks and piles, heavy parts on light ones, long chains, stiff springs on light objects, large air or water forces. Parts and scripts stay the same; "some mechanisms may need retuning".
- [official] **Speed:** "expect it to run slower than the existing solver" for now. No figures, though developers asked (#36, #67). The target is faster "for the vast majority of use cases".
- [official] **Rollout**, "over multiple months", undated: (1) live games can opt in; (2) it becomes the default; (3) the old solver is removed. A game already published with `Enabled` switches by itself at phase 1. `ROADMAP`: Early 2027 — [18 Sep 2026 roadmap](https://devforum.roblox.com/t/4880208)
- [developer] **Good:** a rope bridge "actually stable now" (#86); "way less stuttering" (#95).
- [developer] **Bad:** the A-Chassis car kit "tends to implode" (#20; staff said fixed on 4 Dec, live "in a few weeks", #93). Motorised sliding joints flung parts (#28; staff expected a fix in the next release, #94). A 9-car train derailed and dropped frames where the old solver coped (#58, #61). Small parts sank into the floor under a large one (#85, #136). A custom vehicle kit was flung, and its team says it stayed broken after switching the solver off; staff called that unexpected (18 Dec, #137, #138, #143).
- [official] With Adaptive stepping, the new solver runs at low rates more often, which causes missed collisions. Staff advice: use `Fixed` (10 and 11 Dec, #119, #121).

Related work, with dates:
- **Breakable constraints** (joints that snap above a set force): `ROADMAP`, a preview with no date — [solver thread](https://devforum.roblox.com/t/5012672)
- **Collision summaries:** `LIVE` (6 Oct 2026) [official] each frame gives contact point, direction, relative speed and area, for impact sounds, sparks and damage. [developer] Touching terrain water crashed game clients (13 Oct, #54); staff said a fix was coming (19 Oct, #57) — [thread](https://devforum.roblox.com/t/4918568)
- **Shapecasts** (sweeping a shape instead of a thin ray): `LIVE` (28 Oct 2026) [official] up to 4.1 times faster in Roblox's 289-cast test — [announcement](https://devforum.roblox.com/t/4963119)
- **Efficient collision pipeline:** `ROADMAP`, Late 2027 — [roadmap](https://devforum.roblox.com/t/4880208)
- **Water forces** ("improvements to fluid dynamics"): `ROADMAP`, slipped from Early 2026 to Early 2027 — [roadmap](https://devforum.roblox.com/t/4880208). Staff promise news "early next year" (#32).

### Inferences
- Tune on the old solver with `Fixed`, try the new one only in a separate copy of the place, and publish with the property off.

### Gaps
- No phase dates. I found no benchmark, official or not.

## What are the proven ways to build each kind of physics gameplay?

### Takeaway
Let the engine simulate a few simple bodies. Use rays for anything fast. Add detail on each player's own machine.

### Cited Findings
**Cars**
- [official] SpringConstraint plus CylindricalConstraint is "ideal for building vehicle suspension" — [SpringConstraint](https://create.roblox.com/docs/reference/engine/classes/SpringConstraint)
- [data] A-Chassis is open and maintained (MPL-2.0, v1.7.2 of 19 Mar 2026, last commit 24 Dec 2026 UTC), and says thousands of games use it — [repo](https://github.com/lisphm/A-Chassis). It builds its suspension from SpringConstraints — [source](https://github.com/lisphm/A-Chassis/blob/HEAD/Scripts/Initialize.luau)
- [developer] Raycast suspension (one ray per wheel, forces from a script) is said to be lighter and avoids wheel collisions, but one line stands in for a whole wheel — [2022 comparison](https://devforum.roblox.com/t/1986455), [2025 tutorial](https://devforum.roblox.com/t/3915628)
- [developer] Its classic fault: spring code that ignores the time step gets stiffer as frame rate rises (#16); the author posted a stable formula (#17, 20 Nov 2025) — [tutorial](https://devforum.roblox.com/t/3915628)

**Boats**
- [official] In terrain water, a part floats or sinks by its material's density — [Materials](https://create.roblox.com/docs/parts/materials). Its waves are at most 1 stud high — [WaterWaveSize](https://create.roblox.com/docs/reference/engine/classes/Terrain#WaterWaveSize)
- [developer] Bigger seas need scripted waves and scripted buoyancy. Infinite Ocean (1 Oct 2026) is open source, but its buoyancy add-on comes only with a paid plugin (#7) — [thread](https://devforum.roblox.com/t/4906646)

**Aircraft**
- `OPT-IN` (Client Beta since 1 Oct 2024) [official] Lift, drag and torque from part shape, including wind — [announcement](https://devforum.roblox.com/t/3179108). The setting is still named `Experimental` — [FluidForces](https://create.roblox.com/docs/reference/engine/enums/FluidForces). Move control surfaces with constraints, not Motor6D (the older animation joint; 9 Nov 2023, #47) — [thread](https://devforum.roblox.com/t/2691594)

**Ropes and bridges**
- [official] RopeConstraint only limits the distance between two points; it can act as a winch — [Rope](https://create.roblox.com/docs/physics/constraints/rope). Bridges of linked parts are a case the new solver targets.

**Destruction**
- `LIVE` (7 Jul 2026) [official] `FragmentAsync` breaks a closed mesh (keep it under 20,000 triangles) into pieces while the game runs. Results are not saved between sessions; a developer was still asking for that on 22 Dec (#318) — [thread](https://devforum.roblox.com/t/4515374)
- [developer] Same thread: pieces "fly out of place" because their collision shapes are approximate (14 Sep 2026, #281); one person's destruction passed the 50 KB/s receive limit five times over (beta, 13 Mar, #35). Staff confirmed that parts cut on primitives can turn invisible (28 Oct, #308; patches in progress, no release confirmed by 22 Dec) and said 25 cuts a second is "not really one of our target use cases" (9 Oct, #286).
- [official] Staff's alternative to paying that cost in play: fracture in Studio and weld the pieces together (13 Mar 2026, #66). Your script then breaks the welds on impact [inference].
- [data] Box-cutting libraries: VoxBreaker (MIT, last commit 13 Dec 2025) — [repo](https://github.com/Bartokens/VoxBreaker); Shatterbox (release 8, 3 Feb 2026, no licence file) — [repo](https://github.com/azavier-a/Shatterbox)

**Ragdolls**
- `LIVE` (default since 27 May 2026) [official] Standard 15-part (R15) characters now use physics joints — [rollout](https://devforum.roblox.com/t/4656414). They start locked to the animation; set `IsKinematic` to false and weaken or disable the AnimationConstraints to go limp — [how-to](https://devforum.roblox.com/t/4298561)
- [data] RagdollService (MIT, v2.1 of 31 Jul 2026, last commit 10 Oct 2026) covers all rigs — [repo](https://github.com/Brawldude2/RagdollService)

**Projectiles**
- [data] Ray-based libraries: FastCast2 (v0.1.0 of 24 May 2026, last commit 20 Sep 2026) continues the abandoned FastCast — [repo](https://github.com/weenachuangkud/FastCast2). Vetra (MIT, v7.0.0, 22 Aug 2026) is newer — [repo](https://github.com/Vel136/Vetra). Secure-Cast was archived on 21 Oct 2024 — [repo](https://github.com/1Axen/Secure-Cast)

**Sports ball**
- [official] Roblox's Soccer template (server simulates, players' machines predict) smooths the ball only when a correction is large — [Techniques](https://create.roblox.com/docs/projects/server-authority/techniques)
- [data] BallPhysics (MIT, v1.0.0, 29 Mar 2026) adds curve and knuckleball flight — [repo](https://github.com/thaalish/ball-physics)

### Inferences
- **Good fit today:** arcade cars, simple machines, ragdolls, ray-cast guns, medium-size balls, single breakable props. **Avoid or fake:** tall heavy stacks and long part chains (until the new solver), tiny gears, simulated bullets, whole-building collapse, rough-sea sailing, cloth.
- **Starting settings:** `Fixed` stepping, your own density and friction on every moving part, Box or Hull shapes, scripted forces in `BindToSimulation` at 60 Hz.
- A real football is 0.79 studs wide with density 0.077. Default plastic makes it 9 times too heavy. Make it at least 1 stud wide, since smaller parts lose accuracy (#79 below).
- A rifle bullet (800 m/s) moves 12 studs per 240 Hz step, so cast rays rather than simulate it.
- A wheel of 1.2-stud radius reaches the 30-revolution limit near 222 studs/s (224 km/h). Above that, spin only the picture.
- Few cars that bump each other: springs. Dozens, or very fast: rays, run through `BindToSimulation` at 60 Hz.

### Gaps
- I found no measured cost of springs against rays, and no maintained stand-alone raycast car library; one candidate stopped on 10 Jul 2023 — [repo](https://github.com/ok-liam/raycastsuspensionwheel)

## How many moving parts can a game simulate before frame rate suffers?

### Takeaway
There is no official number. Touching pairs and shape detail matter more than part count, and an overloaded game usually goes into slow motion before it drops frames.

### Cited Findings

| Date | Device | Measured | Source |
|---|---|---|---|
| 12 Mar 2020 | iPhone X | 216 assemblies with 1,653 collisions: one worldstep took 25 ms, about 3 to 4 fps (a script was creating parts in a loop by mistake) | [data] [staff reading a profile, #4 to #7](https://devforum.roblox.com/t/481073) |
| Sep 2025 | Live *Dead Rails* servers | About 400 awake parts kept server CPU too high. Items had been placed overlapping, so they never slept | [official] [talk, 00:10 to 00:13](https://www.youtube.com/watch?v=rwLEnBtXr30) |
| 27 Aug 2022 | Not stated | About 100 mesh balls went into slow motion at 60 fps; another developer ran 2,500 plain balls without it. Switching from meshes to parts fixed it | [developer] [thread](https://devforum.roblox.com/t/1941737) |
| 14 Dec 2026 | i7-9700K, RTX 2070 Super, 32 GB | 100 to 400 loose Hull meshes: Adaptive gained at most 1 to 5 fps over `Fixed` | [developer] [#124](https://devforum.roblox.com/t/5012672) |
| 6 Jan 2026 | Not stated | About 50,000 contact pairs: heavy lag, closed "Won't fix" | [official] [thread](https://devforum.roblox.com/t/3981728) |
| 12 Dec 2025 | i5-3230M, GeForce 710M laptop | FastCast2 ray projectiles: 200 to 500 at 50 to 60 fps; 800 to 1,000 at 30 to 45 fps | [developer] [#32](https://devforum.roblox.com/t/4093890) |

- [official] When a worldstep passes 3 ms the engine normally skips physics for everything except characters (12 Mar 2020, #5) — [thread](https://devforum.roblox.com/t/481073). `GetPhysicsThrottling()` reports it — [Workspace](https://create.roblox.com/docs/reference/engine/classes/Workspace#GetPhysicsThrottling)
- [official] *Dead Rails* had already cut server CPU "by about half" by switching off physics and animation for distant zombies — [talk, 00:10](https://www.youtube.com/watch?v=rwLEnBtXr30)
- [developer] Large vehicles cost most in copying and drawing. One developer kept only the wheels on the server and attached the body on each client (13 Aug 2024, #5); another moved a 12,000-part ship with one weld (30 Sep 2024, #8, device not stated) — [thread](https://devforum.roblox.com/t/2219915)

### Inferences
- Four 3 ms steps are 12 ms of a 16.7 ms frame. Until you have profiled on real phones, plan for well under 200 awake, touching assemblies there and a few hundred on the server.

### Gaps
- None of these is a controlled test. No result was found for a recent phone or console.

## What does Roblox not have, and what do developers use instead?

### Takeaway
Cloth, soft bodies, simulated liquids and large-scale destruction are missing. Workarounds are scripts that move bones or mesh points.

### Cited Findings
- **Cloth:** `ABSENT`. [official] "There's no cloth simulation" — [For artists](https://create.roblox.com/docs/onboarding/artists). SmartBone 2 (MIT, v0.6.0-rc, 30 Aug 2026) swings mesh bones for capes and hair — [repo](https://github.com/smartbone-org/SmartBone-2)
- **Soft bodies:** `ABSENT`. [official] Staff are "exploring destruction and soft-body physics" (8 Dec 2026, #106) — [solver thread](https://devforum.roblox.com/t/5012672). [developer] A scripted slime built on EditableMesh was shown on 6 Jan 2026, closed source — [thread](https://devforum.roblox.com/t/4222642)
- **Deforming meshes:** `LIVE` for the picture only. [official] Collision does not change until you rebuild the mesh with `CreateMeshPartAsync` and `ApplyMesh` — [EditableMesh](https://create.roblox.com/docs/reference/engine/classes/EditableMesh)
- **Liquids:** `ABSENT`. [developer] Bottles and cloth faked in script, 15 Jun 2026 — [demo](https://devforum.roblox.com/t/4683644)

### Inferences
- Large-scale destruction is `ABSENT` as a system: I found no structural stress, grouped fracture or recorded playback. Stage it: pre-broken pieces, anchored until hit, debris only on clients.

### Gaps
- No measured cost for scripted cloth or soft bodies on phones.

## How does this compare with Chaos in Unreal Engine 5?

### Takeaway
Unreal 5.9 (10 Dec 2026) has the wider toolbox: destruction, cloth, soft bodies and fluids. Roblox gives physics on every part with no setup. Neither promises determinism.

### Cited Findings
Release date: [5.9 announcement](https://forums.unrealengine.com/t/unreal-engine-5-9-released/2880274). Epic text below is from the 5.9 documentation [official].

| Topic | Unreal 5.9 | Roblox |
|---|---|---|
| Setup | Switched on per component | Built into every part — [Roblox for Unreal developers](https://create.roblox.com/docs/unreal) |
| Destruction | Groups pieces into one body, breaks links by strain, and replays recorded large collapses — [Destruction](https://dev.epicgames.com/documentation/en-us/unreal-engine/destruction-overview) | Run-time fracture only |
| Cloth | "Accurate and performant cloth simulation for games and real-time experiences" — [Physics](https://dev.epicgames.com/documentation/unreal-engine/physics-in-unreal-engine) | `ABSENT` |
| Soft bodies | Low-resolution live, plus cached offline results — [Chaos Flesh](https://dev.epicgames.com/documentation/unreal-engine/chaos-flesh-overview) | `ABSENT` |
| Vehicles | Ready plugin with raycast suspension — [debug commands](https://dev.epicgames.com/documentation/unreal-engine/vehicle-debug-commands-in-unreal-engine); a modular version can be built and broken at run time — [Modular](https://dev.epicgames.com/documentation/en-us/unreal-engine/chaos-modular-vehicles-overview) | Build from constraints |
| Fluids | 2D and 3D in real time — [Physics](https://dev.epicgames.com/documentation/unreal-engine/physics-in-unreal-engine); boats float on spheres called pontoons — [Buoyancy](https://dev.epicgames.com/documentation/en-us/unreal-engine/water-buoyancy-component-in-unreal-engine) | Terrain water; air forces `OPT-IN` |
| Fast objects | Optional continuous collision detection — [Settings](https://dev.epicgames.com/documentation/unreal-engine/physics-settings-in-the-unreal-engine-project-settings) | `ABSENT`; fix undated |
| Physics thread | Separate thread with a fixed step, still marked "experimental" — [Settings](https://dev.epicgames.com/documentation/unreal-engine/physics-settings-in-the-unreal-engine-project-settings) | Solver split across threads since 2019 — [Roblox, 2020](https://about.roblox.com/newsroom/2020/08/improving-simulation-performance-advanced-physics-solver) |
| Determinism | That mode "improves the determinism" — [Physics](https://dev.epicgames.com/documentation/unreal-engine/physics-in-unreal-engine) | "Essentially the same" in both solvers (2 Dec 2026, #42) — [thread](https://devforum.roblox.com/t/5012672) |

### Inferences
- Roblox's fixed 240 Hz mode ships today, while Epic still labels its fixed-step thread experimental. That favours Roblox for machines. Unreal pulls ahead on spectacle.

### Gaps
- No like-for-like speed test found.

## Which mistakes most often make Roblox physics feel bad?

### Takeaway
Most bad feel comes from defaults: slippery plastic, heavy gravity, Adaptive stepping, over-detailed collision shapes, and the wrong machine simulating the object.

### Cited Findings
- **Unchanged defaults.** [official] New parts are Plastic (friction 0.3) in 196.2 studs/s² gravity, against a realistic 35 — [Materials](https://create.roblox.com/docs/parts/materials), [Units](https://create.roblox.com/docs/physics/units)
- **Joints that fight.** [official] Constraints that cannot all be satisfied cause "large forces and instabilities" — [solver thread](https://devforum.roblox.com/t/5012672). In one solver report staff also found a servo told to go outside its own limits (#94).
- **Wrong owner.** [official] If a passenger sits first, the passenger's machine simulates the car and the driver's input lags. Assign ownership to the driver — [Network ownership](https://create.roblox.com/docs/physics/network-ownership)
- **Parts placed overlapping.** [official] They never sleep; anchor anything far from players — [talk, 00:12](https://www.youtube.com/watch?v=rwLEnBtXr30)
- **Anchoring every part.** [official] One anchored part per rigid body is enough (9 Apr 2021, #10) — [thread](https://devforum.roblox.com/t/1145295)
- **Precise collision everywhere.** [official] Use Box or Hull, or build invisible simple shapes — [Improve performance](https://create.roblox.com/docs/performance-optimization/improve)
- **Tiny parts.** [developer] Below about 1 stud, collisions lose accuracy quickly (3 Dec 2026, #79) — [solver thread](https://devforum.roblox.com/t/5012672)
- **Massless hubs.** [developer] Joining a heavy part to a massless one can glitch (2022, #2) — [thread](https://devforum.roblox.com/t/1986455)

### Inferences
- Grip on asphalt works out at 1.44 for rubber and 0.42 for default plastic: a 3.5-fold difference from one setting.
- Lowering gravity towards real values also softens the springs you need, which makes them more stable.

### Gaps
- No survey ranks these mistakes. The order is mine.

## Could not verify
- The new solver's real speed or memory cost.
- Whether terrain water waves push floating parts, or only look like waves.
- Whether the AnimationConstraint rewrite reached its final phase, planned for 15 Sep 2026 — [thread](https://devforum.roblox.com/t/4700211)
- Whether the collision-summary water crash is fixed in live games.
- What 5.9 changed in Chaos: Epic's release notes returned no text. Other Epic pages were read through a text extractor.
- Solid-modeling docs still say beta where the July announcement says live — [docs](https://create.roblox.com/docs/parts/solid-modeling)

## What surprised me
- The new solver's extra stability makes tunnelling worse under the default stepping mode.
- Collision summaries shipped months ahead of the roadmap's "Early 2027", while water forces slid a year.
- Unreal's own cars use raycast suspension, and its fixed-step physics thread is still experimental.
- GitHub search is polluted. The most-starred "FastCast2" result (68 stars, created 22 Sep 2026, no licence) comes from a different account than the project announced on the forum (35 stars) [data]. I would not download it [inference].
