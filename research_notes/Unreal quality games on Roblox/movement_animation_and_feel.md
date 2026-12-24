# Movement, animation and feel on Roblox

As of 2026-12-23. Status words: `LIVE`, `OPT-IN`, `STUDIO BETA` (works only in the editor, cannot be published), `EARLY ACCESS` (by application), `ROADMAP`, `ABSENT`. Tags: [official] is Roblox or Epic about its own product, then [developer], [press], [data], [inference].

**In short.** A responsive, readable, well-mixed game can be published today. The step that would look most like Unreal, High-Fidelity Motion, arrived on 2026-12-08 and cannot be published yet. The impact techniques with the best evidence (a brief freeze on contact, matching sound, deliberate camera) are not engine features, so you write them yourself.

| System | Status | Date and source |
|---|---|---|
| Character Controller Library, base moves | `OPT-IN` | [2026-04-08](https://devforum.roblox.com/t/4565267) |
| Its sprint, crouch, turn and custom abilities | `STUDIO BETA` | [2026-09-10](https://devforum.roblox.com/t/4863739) |
| Its grab, throw and use abilities | `STUDIO BETA` | [2026-12-10](https://devforum.roblox.com/t/5026502) |
| High-Fidelity Motion | `STUDIO BETA` | [2026-12-08](https://devforum.roblox.com/t/5023799) |
| Motion matching for your own clips | `ROADMAP`, early 2027 | [2026-09-18](https://devforum.roblox.com/t/4880208) |
| Root motion for your own clips | `ROADMAP`, mid 2027 | [2026-09-18](https://devforum.roblox.com/t/4880208) |
| Animation Graphs | `LIVE` | [2026-07-15](https://devforum.roblox.com/t/4739840) |
| State machines inside them | `LIVE` | [2026-11-19](https://devforum.roblox.com/t/4997058) |
| Adaptive Animation (one clip, many skeletons) | `LIVE` | [2026-04-29](https://devforum.roblox.com/t/4605672) |
| Avatar Joint Upgrade | `LIVE`, no opt-out from 2027-02-18 | [2026-12-01](https://devforum.roblox.com/t/5011479) |
| Input Action System | `LIVE` | [2026-06-11](https://devforum.roblox.com/t/4678416) |
| Aim assist module | `LIVE` | [2025-11-19](https://devforum.roblox.com/t/4082644) |
| Gyro and tilt input | `EARLY ACCESS` | [2026-12-08](https://devforum.roblox.com/t/5023613) |
| Acoustic Simulation, new audio objects | `OPT-IN` | [2026-09-22](https://devforum.roblox.com/t/4307121) |
| Acoustic Simulation, classic `Sound` | `STUDIO BETA` | [2026-11-24](https://devforum.roblox.com/t/5003368) |
| Haptics | `LIVE` | [2025-09-16](https://devforum.roblox.com/t/3660577) |
| Improved Navigation | `EARLY ACCESS` | [2026-12-16](https://devforum.roblox.com/t/5035446) |
| Freeze-on-hit, camera shake | `ABSENT` | No API in a local copy of the docs and class reference, searched 2026-12-23 |

## What are the options for character movement?

### Takeaway
The base Character Controller Library is the best starting point you can publish. High-Fidelity Motion moves most like an Unreal character, but it is editor-only, and Roblox itself advises against it for precise platforming.

### Cited Findings
- `Humanoid`, the built-in character class, is `LIVE`. Roblox calls it a "black box" of C++ [official] ([source](https://devforum.roblox.com/t/4403904)). Its animation script loops "a handful of clips, which is why characters snap between poses and moonwalk when strafing" [official] ([source](https://devforum.roblox.com/t/5023799)).
- `ControllerManager` is `LIVE` since 2023-09-29. It splits the Humanoid's forces into ground, air, climb and swim controllers with adjustable friction and force limits, and works without a Humanoid [official] ([source](https://devforum.roblox.com/t/2623426)). Its air controller ignores the setting for which way is up, which breaks custom gravity [developer] ([source](https://devforum.roblox.com/t/4863739)).
- The Character Controller Library (CCL) rewrites movement as readable, forkable Luau (Roblox's typed Lua) on top of `ControllerManager`. The base covers walking, running, jumping, swimming, climbing and sitting. Roblox intends it "to become the new default" [official] ([source](https://devforum.roblox.com/t/4565267)).
- CCL speed against Humanoid: equal to 2x faster, April 2026 [official] ([source](https://devforum.roblox.com/t/4565267)); 10% to 25% faster in active play, September 2026 [official] ([source](https://devforum.roblox.com/t/4863739)).
- CCL keeps momentum and uses real friction, so characters slide on ice. For the old sticky feel, set `FrictionWeight` to 100 and `Friction` to 2 [official] ([source](https://devforum.roblox.com/t/4565267)).
- Turning CCL on disables shift-lock, the usual way to strafe while facing the camera [official] ([source](https://devforum.roblox.com/t/4565267)). The turning ability that replaces it is still `STUDIO BETA` [official] ([source](https://devforum.roblox.com/t/4863739)).
- Replies to the April release: "this is nice but it's really raw" (24 likes), "bhopping without scripting is possible" (gaining speed by chaining jumps, 30 likes), and six-part avatars under server authority (the server simulates, clients predict) are "not playable at all" (16 likes) [developer] ([source](https://devforum.roblox.com/t/4565267)).
- The beta abilities add sprint (1.5x speed), crouch (0.5x), turning and a Custom Abilities API. Roblox does not yet recommend CCL alongside Tools (equippable items), inventory or health systems [official] ([source](https://devforum.roblox.com/t/4863739)).
- High-Fidelity Motion combines motion matching (each frame, pick the best-fitting pose from an animation database), root motion (the animation moves the body) and more than 150 clips. It has no climbing, swimming, custom clips or authoring tools, and suits default speeds only. "stops and turns aren't instant, so this motion style isn't ideal for precision platformers" [official] ([source](https://devforum.roblox.com/t/5023799)).
- Replies range from "reminds me of Red Dead Redemption 2!" to "150+ animations for a single character? yeah no not happening" (18 likes) [developer] ([source](https://devforum.roblox.com/t/5023799)).
- Fully custom: Chickynoid, an open-source server-authoritative controller, was last updated 2024-05-27 [data] ([source](https://github.com/easy-games/chickynoid)).
- Code to copy: Boneheads, Roblox's open-source co-op sample, uses CCL abilities, server authority and the new audio, 2026-10-30 [official] ([source](https://create.roblox.com/docs/videos/roblox-made-a-friendslop-template)).

### Inferences
- Start from base CCL, tune `ControllerManager`, and keep your own moves in separate modules so High-Fidelity Motion can be tried later without a rewrite.
- Choose by genre: instant movement for platformers and fast shooters, weighty movement for third-person adventure.
- A fully custom controller is now worth it mainly for unusual movement such as custom gravity.

### Gaps
- No processor or memory cost is published for High-Fidelity Motion. A developer asked and had no answer on the first page.
- The docs still say CCL "is currently in beta" ([source](https://create.roblox.com/docs/characters/character-controller-library)); the release post allows live games. I followed the post.

## What can the animation system do, and where do good clips come from?

### Takeaway
Blending and state logic are live and good enough for polished custom characters. Motion matching and root motion for your own clips are promised for early and mid 2027.

### Cited Findings
- Animation Graphs, a visual editor that blends clips by speed, direction or state, run in published games [official] ([source](https://devforum.roblox.com/t/4739840)). A graph holds up to 256 nodes and a state machine 64 states [official] ([source](https://create.roblox.com/docs/animation/graph-editor)).
- Graphs have no inverse-kinematics nodes. Inverse kinematics (IK) bends a limb so a hand or foot reaches a target. A reply asking for them has 64 likes [developer] ([source](https://devforum.roblox.com/t/4739840)).
- IK is `LIVE` separately through `IKControl` [official] ([source](https://create.roblox.com/docs/animation/inverse-kinematics)). Adding your own joint offsets on top "interferes with IKControls" (84 likes) [developer] ([source](https://devforum.roblox.com/t/5011479)).
- Adaptive Animation plays one clip on 6-part (R6), 15-part (R15) and custom skeletons. Replies report arms bending wrongly (54 likes) and a live game's first-person equipment breaking [developer] ([source](https://devforum.roblox.com/t/4605672)).
- Avatar Joint Upgrade swaps rigid animated joints for ones physics can drive, which hit reactions and ragdolls (limp, simulated bodies) need. It became the default on 2026-05-27 [official] ([source](https://devforum.roblox.com/t/4656414)). "Ragdoll behavior must still be implemented by the game" [official]; one reply says new games get ragdolls by default [developer] ([source](https://devforum.roblox.com/t/5011479)).
- Known fault: "choppy physics replication on other characters" [official] ([source](https://devforum.roblox.com/t/4298561)). An objection with 119 likes says it is "breaking games that rely on Motor6Ds" (the old joints) for the sake of realism [developer] ([source](https://devforum.roblox.com/t/4656414)).
- Clip sources:
  - Blender or motion capture: FBX and glTF import, `LIVE` since 2026-03-31 [official] ([source](https://devforum.roblox.com/t/4260501)).
  - Your own video, in beta: one person, under 15 s, body only. Faces by webcam, up to 60 s [official] ([source](https://create.roblox.com/docs/animation/capture)).
  - Text prompt, `STUDIO BETA` since 2026-11-05: R15 clips up to 10 s, no fingers or faces. The result saves as an ordinary animation asset [official] ([source](https://devforum.roblox.com/t/4977709)).
  - Marketplace packs, since 2026-09-09: 7 movement states that players wear on their avatars, rather than game content [official] ([source](https://devforum.roblox.com/t/4861803)).
  - Epic's free library of 500+ clips is not an option: it is "only licensed for use with Unreal Engine" [press] ([source](https://www.cgchannel.com/2024/06/get-500-free-game-ready-animations-for-use-in-unreal-engine)).

### Inferences
- Until 2027, dedicated start, stop, strafe and turn-in-place clips inside a state machine are the closest substitute for motion matching.
- One fixed character is easier to make look good than players' own avatars, because clips then fit a single body.

### Gaps
- Whether the reported joint-offset bugs are fixed. No per-character animation cost is published.

## How do camera and input work across touch, gamepad and keyboard?

### Takeaway
One control scheme can serve all three today. Anything beyond the stock follow camera is your own script.

### Cited Findings
- The stock camera is third person and zooms into first person, with a 70-degree field of view (range 1 to 120). Over-the-shoulder or scoped views need `CameraType.Scriptable` and your own code. Locked first person hides every body part except held Tools [official] ([source](https://create.roblox.com/docs/workspace/camera)).
- The Input Action System binds one action to a key, a gamepad button and a touch button, in switchable contexts [official] ([source](https://create.roblox.com/docs/input/input-action-system)). Roblox's own control scripts move onto it by default in early 2027 and permanently in mid 2027. Player key remapping is only being investigated [official] ([source](https://devforum.roblox.com/t/4678416)).
- A table editor flags actions missing a binding for a device, `LIVE` since 2026-10-29 [official] ([source](https://devforum.roblox.com/t/4965021)).
- Aim assist is a free module with friction, tracking and centering. Roblox's shooter templates turn it on for gamepad and touch [official] ([source](https://devforum.roblox.com/t/4082644)).
- Motion sensors cover phones, PC, Mac and PlayStation. Xbox controllers have no gyro [official] ([source](https://devforum.roblox.com/t/5023613)).
- People who play on several device types spend "over two and a half times more per hour", 2025 [official] ([source](https://www.youtube.com/watch?v=R1gecdxghwE&t=306s)).
- For 43 experienced Counter-Strike players, even small delay cuts below 125 ms improved accuracy and score, 2021 [data] ([source](https://web.cs.wpi.edu/~claypool/papers/csgo-lag-21/)). Local delay hurt about twice as much as equal network delay [data] ([source](https://web.cs.wpi.edu/~claypool/papers/csgo-net-local-21/)).
- On Roblox at 200 ms ping, movement that waits for the server takes about half a second, 2025 [official] ([source](https://www.youtube.com/watch?v=V7MKrGggOOA&t=979s)).

### Inferences
- React on the player's device in the same frame as the press, and let the server confirm afterwards.

### Gaps
- No measured press-to-screen delay for Roblox found.

## What does good sound involve?

### Takeaway
Acoustic Simulation can be published now and makes a space sound real with little work. Recordings, timing and mix still decide the quality.

### Cited Findings
- `AudioPlayer`, `AudioEmitter` and `AudioListener`, joined by wires, form a signal graph with equaliser, compressor and reverb [official] ([source](https://create.roblox.com/docs/audio/objects)). Playback can be scheduled to the exact sample [official] ([source](https://create.roblox.com/docs/reference/engine/classes/AudioPlayer)).
- Acoustic Simulation muffles sound through walls, bends it round corners and builds reverb from real geometry. It is off by default, and lowers its accuracy or switches off to protect frame rate [official] ([source](https://devforum.roblox.com/t/4307121)).
- Every part blocks sound by default, including invisible walls. Set `AudioCanCollide = false` where something is wrongly muffled [official] ([source](https://devforum.roblox.com/t/5003368)).
- Sources conflict on classic `Sound`. The docs call it "discouraged" ([source](https://create.roblox.com/docs/audio/objects)). The audio team said on 2026-11-24 that it had stopped pushing people off it ([source](https://devforum.roblox.com/t/5003368)).
- Licensing: the store has more than 100,000 free effects and tracks [official] ([source](https://create.roblox.com/docs/audio)). The Too Lost catalogue, added 2026-07-27, comes from "verified, rights-cleared sources" [official] ([source](https://devforum.roblox.com/t/4760221)). Uploads need your own rights and are capped at 20 MB, 7 minutes and, if ID-verified, 2,000 per 30 days [official] ([source](https://create.roblox.com/docs/audio/assets)).
- Roblox's horror sample shows the craft: a constant ambient bed, rain that changes per surface, and lesser sounds ducking under key ones, because it is hard "to focus on more than 2 things at once" [official] ([source](https://create.roblox.com/docs/resources/the-mystery-of-duvall-drive/design-dark-soundscapes)).
- Footsteps can fire from markers placed in the animation [official] ([source](https://create.roblox.com/docs/animation/events)).

### Inferences
- Build with the new audio objects, since classic `Sound` cannot use Acoustic Simulation in a published game yet.

### Gaps
- No processor cost published for Acoustic Simulation, beyond "a bunch of physics queries" ([source](https://devforum.roblox.com/t/4307121)).

## Which impact effects do players notice?

### Takeaway
The evidence favours a few clear, well-timed signals over many. Freeze briefly on contact, play the matching sound with it, and move the camera on purpose.

### Cited Findings
- Hitstop means freezing the animation at the moment of contact. Among 16 action games picked from the top and bottom of a ranking by player reviews, those lacking hitstop, coherent sound or camera control sat at the bottom for impact, 2022 [data] ([source](https://arxiv.org/pdf/2208.06155)). This is correlation, and the authors warn of a small sample and Chinese-only reviews.
- 3,018 players tried four versions of one action game: both no effects and extreme effects cut play time, motivation and performance against medium and high, 2020 [data] ([source](https://doi.org/10.1016/j.entcom.2020.100359)).
- With 1,699 players, feedback tied to success raised curiosity and the sense of competence. Simply amplifying feedback lowered competence, possibly because swing effects hid the hits, 2024 [data] ([source](https://publikationen.bibliothek.kit.edu/1000171104/152952099)).
- With 38 players, any vibration beat none, and strong beat light on only one measure, 2021 [data] ([source](https://uwaterloo.ca/haptic-experience-lab/projects/juicy-haptic-design-vibrotactile-embellishments-can-improve)).
- Hitstop lengths: a Roblox sample uses 0.03 s for a plain hit and 0.11 s for a perfect one, up to 0.2 s, pausing character and effects together, 2026-12-01 [official] ([source](https://create.roblox.com/docs/learn/more/2-5d)). Guilty Gear Xrd freezes 7 frames for light attacks and about 10 for heavy [data] ([source](https://arxiv.org/pdf/2208.06155)).
- Camera shake: Roblox's own sample uses a community script [official] ([source](https://create.roblox.com/docs/resources/the-mystery-of-duvall-drive/foundational-gameplay-systems)). A common one was last updated 2023-07-06 [data] ([source](https://github.com/Sleitnick/RbxCameraShaker)). Microsoft's accessibility guidelines say to avoid shake or let players turn it off ([source](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117)).
- Haptics offer presets and custom waveforms. They reach most iPhone, Pixel and Galaxy phones [official] ([source](https://create.roblox.com/docs/input/mobile)) and PlayStation, Xbox and Quest controllers [official] ([source](https://create.roblox.com/docs/input/gamepad)). Strength below 0.1 may do nothing, and controllers on macOS 15+ were unsupported in May 2025 [official] ([source](https://devforum.roblox.com/t/3660577)).
- Richer particles (second texture, distortion, dissolve) are `STUDIO BETA` since 2026-12-04 [official] ([source](https://devforum.roblox.com/t/5016333)).
- A Bungie co-founder making a Roblox shooter names "the gun feel" as what matters most. Recoil, muzzle flashes, tracers and casings took "like five weeks" against 18 months elsewhere, but Roblox "doesn't have a complete weapon stack", 2026-09-30 [developer] ([source](https://www.youtube.com/watch?v=Zn9u4sTNTag&t=933s)).

### Inferences
Where I would spend effort, in order:
1. Instant response on the player's device.
2. Hit confirmation: freeze, sound and flash on the same frame.
3. Movement without sliding feet.
4. Camera framing, with light shake scaled to the hit and an off switch that follows `GuiService.ReducedMotionEnabled` ([source](https://create.roblox.com/docs/production/publishing/accessibility)).
5. Light haptics.
6. More particles, last.

### Gaps
- No study of Roblox players found; all of the above are other games.

## How good are non-player characters, and how many can move at once?

### Takeaway
Plan for dozens of full characters, or hundreds of light ones drawn on each player's device. I found no official limit.

### Cited Findings
- `PathfindingService` is `LIVE`, limited to 3,000 studs (840 m at 0.28 m per stud) and 20,000 search nodes [official] ([source](https://create.roblox.com/docs/characters/pathfinding)).
- Improved Navigation keeps a separate walkable map per character size. Editor beta is due early 2027 [official] ([source](https://devforum.roblox.com/t/5035446)); the roadmap says late 2027 for the upgraded API [official] ([source](https://devforum.roblox.com/t/4880208)).
- Roblox advises playing distant or crowd animation on the client, only near players, and replacing Humanoid with `AnimationController` on static characters [official] ([source](https://create.roblox.com/docs/performance-optimization/improve)).
- Distant and unseen characters animate less often, always on since 2026-04-29. This cuts animation processor cost 25-30% in crowds [official], but can make scripted joint offsets pile up [developer] ([source](https://devforum.roblox.com/t/4568218)).
- Developer counts, single tests on unknown hardware:
  - 50 Humanoids cost about 2 ms of server time per frame, April 2026 ([source](https://devforum.roblox.com/t/4598686)).
  - 400 custom characters without Humanoids ran at 40-50 fps, and 1,000 at half that, August 2026 ([source](https://devforum.roblox.com/t/4780557)).
  - One developer called the gain from removing Humanoids "massive", August 2026 ([source](https://devforum.roblox.com/t/4804990)).
- SLIM, Roblox's cloud-made light models, cut a 200-avatar scene from 2.64 million to 173,000 triangles. It covers player avatars only [official] ([source](https://devforum.roblox.com/t/4632702)). Non-player support is `ROADMAP`, early 2027 [official] ([source](https://devforum.roblox.com/t/4880208)).
- The official guard sample is a hand-written Luau state machine [official] ([source](https://create.roblox.com/docs/videos/how-to-make-guard-npcs-using-a-state-machine)).

### Inferences
- Let the server own position and decisions, and let clients draw and animate.

### Gaps
- No built-in behaviour-tree editor found in the docs.

## How does this compare with Unreal?

### Takeaway
Unreal has had production-ready motion matching since April 2024; Roblox's version for your own clips is due early 2027. On movement the gap is smaller than expected, because Epic's newest system is also unfinished.

### Cited Findings

| Need | Roblox, December 2026 | Unreal 5.9, December 2026 |
|---|---|---|
| Movement | CCL, `OPT-IN` | Character Movement Component is supported. Mover, its successor, is still "Experimental" ([source](https://dev.epicgames.com/documentation/en-us/unreal-engine/mover-in-unreal-engine)) |
| Motion matching | Roblox's clips only, `STUDIO BETA` | Production-ready since 5.4, 2024-04-23 ([source](https://forums.unrealengine.com/t/unreal-engine-5-4-released/1817064)) |
| Rigging and IK | `IKControl` plus script | Control Rig, with physics blended into keyframes in 5.8 ([source](https://forums.unrealengine.com/t/unreal-engine-5-8-released/2729274)) |
| People | Marketplace bodies: 10,742 triangles at most, summing the part limits ([source](https://create.roblox.com/docs/avatar/character-bodies/specifications)) | MetaHuman; single-camera body capture is in beta, Windows only ([source](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-5-9-release-notes)) |
| Sound | Audio graph plus Acoustic Simulation | MetaSounds, for procedural sound such as footsteps and weapon fire ([source](https://dev.epicgames.com/documentation/en-us/unreal-engine/metasounds-in-unreal-engine)) |
| Input | Input Action System | Enhanced Input, on by default, with runtime remapping ([source](https://dev.epicgames.com/documentation/en-us/unreal-engine/enhanced-input-in-unreal-engine)) |
| Crowds | SLIM, player avatars only | Mass Characters, "Experimental" in 5.9 ([source](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-5-9-release-notes)) |

- Epic staff said on 2026-08-25 that Mover "intended to hit beta for 5.8 but weren't quite ready" ([source](https://forums.unrealengine.com/t/any-roadmap-updates-on-mover/2833898)).
- MetaHumans have been licensed for other engines since June 2025 [press] ([source](https://www.cgchannel.com/2025/06/you-can-now-sell-metahumans-or-use-them-in-unity-or-godot/)).

### Inferences
- Input and response can match Unreal. Animation depth and lifelike people cannot yet.

### Gaps
- I compared documented features, not the two engines side by side.

## Could not verify
- Any cost figure for High-Fidelity Motion or Acoustic Simulation.
- An official count of animated characters, or a measured input delay, on Roblox.
- The 2020 juiciness paper beyond its abstract.
- Later forum replies: I read only the first page of each thread.

## What surprised me
- More effects can make a game feel worse, in two large studies.
- Epic's next movement system is also not ready to ship.
- State machines shipped on 2026-11-19, though the September roadmap said mid 2027.
- Turning on the recommended controller removes shift-lock before its replacement can be published.
