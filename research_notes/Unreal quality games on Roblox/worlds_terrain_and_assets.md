# Worlds, terrain and assets: building large, dense, high-quality environments on Roblox

State of things on 2026-12-23. A **stud** is Roblox's unit of length: 1 stud = 0.28 m ([units](https://create.roblox.com/docs/physics/units)). Tags: `[official]` is Roblox on its own product, `[developer]` is someone who builds with it, `[data]` was read from an API, `[inference]` is mine.

**Short answer.** Dense, modular, streamed environments can be built and published today with ordinary Blender-style work. The tools that would make open landscapes look like Unreal's (smooth terrain, ground decals, spline roads, scattered foliage) cannot be in a published game yet. Roblox's target for them is mid 2027.

| Tool | Status and date | What it does |
|---|---|---|
| Instance streaming | LIVE, on by default in new places | Loads only the world near the player ([docs](https://create.roblox.com/docs/workspace/streaming)) |
| Texture streaming | LIVE, 2025-12-12 | Loads texture detail as needed ([post](https://devforum.roblox.com/t/4144855)) |
| 4K textures | LIVE, 2026-01-30 | Rides on texture streaming ([post](https://devforum.roblox.com/t/4316229)) |
| SLIM | OPT-IN (beta since 2025-10-30, all platforms 2025-12-09) | Merged, cloud-made stand-ins for far models ([post](https://devforum.roblox.com/t/4034709)) |
| Mesh streaming | OPT-IN, 2026-04-27 | Loads simpler or fuller versions of a mesh (LODs) as needed ([post](https://devforum.roblox.com/t/4601232)) |
| Predictive streaming | OPT-IN, 2026-07-29 | Preloads likely respawn and return spots ([post](https://devforum.roblox.com/t/4764052)) |
| Frustum streaming | OPT-IN, 2026-09-29 | Loads what the camera looks at ([post](https://devforum.roblox.com/t/4904553)) |
| Custom terrain materials | OPT-IN, 2026-10-22 | Up to 62 paintable ground materials ([post](https://devforum.roblox.com/t/4950620)) |
| Smooth (SDF) terrain, virtual texturing, projected decals | EARLY ACCESS, 2026-12-02 | **Cannot be published** ([post](https://devforum.roblox.com/t/5012799)) |
| Path splines, object scattering | ROADMAP, mid 2027 | Early access aimed at early 2027 ([roadmap](https://devforum.roblox.com/t/4880208)) |
| Procedural models | LIVE, 2026-05-18 | Models rebuilt by your own code ([post](https://devforum.roblox.com/t/4642542)) |
| Scene generation | LIVE as a Studio tool, in beta, 2026-10-30 | Prompt or image to editable scene ([post](https://devforum.roblox.com/t/4966611)) |
| Mesh generation; 4K texture generation | LIVE as Studio tools, 2026-03-19; 2026-10-16 | ([mesh](https://devforum.roblox.com/t/4527258), [texture](https://devforum.roblox.com/t/4938282)) |
| 4D generation | LIVE (open beta), 2026-02-04 | Players generate objects during play ([post](https://devforum.roblox.com/t/4331818)) |

## What is the step-by-step pipeline from idea to finished environment?

### Takeaway
The steps match other engines: grey blockout, a modular kit on a fixed grid, shared trim sheets, assembly in Studio, lighting, then cuts. The Roblox part is designing the kit around import limits, streaming, and reuse of identical assets.

### Cited Findings
- `[official]` Roblox's course has five stages: (1) greybox with plain parts; (2) mood board, tiling textures, trim sheets (one texture shared by many pieces), modular kit, props; (3) import, set collision, save as Packages (linked copies that update together); (4) assemble, dress, light; (5) optimise — [course](https://create.roblox.com/docs/tutorials/curriculums/environmental-art)
- `[official]` Sizes: halls and doorways at least 10 studs wide, walls at least 10 tall — [greybox](https://create.roblox.com/docs/tutorials/curriculums/environmental-art/greybox-your-environment). Kit pieces run from 5×5 to 15×5 studs with matching pivots — [assets](https://create.roblox.com/docs/tutorials/curriculums/environmental-art/develop-polished-assets). The free Modern City kit uses multiples of 7.5 studs — [kit](https://create.roblox.com/docs/tutorials/use-case-tutorials/modeling/assemble-modular-environments)
- `[official]` Beyond the Dark, an older Roblox showcase you can open in Studio, used a 16-stud grid, a handful of trim sheets for 90% of its architecture, and over 1,000 copies of one wall package — [architecture](https://create.roblox.com/docs/resources/beyond-the-dark/building-architecture). Duvall Drive used placeholders so playtests began "within the first few days" — [house](https://create.roblox.com/docs/resources/the-mystery-of-duvall-drive/construct-the-house)
- `[official]` Polish order (2026-02-23): materials, colour coding, trim, windows and doors, sky and lights, finished props, story details, then outside buildings and fog — [video](https://create.roblox.com/docs/videos/how-to-polish-a-3-lane-fps-map-on-roblox)
- `[official]` Optimising: merging one tower cut 8 draw calls (separate render commands) to 1. The same mesh uploaded twice costs twice. Layered transparent leaves are expensive because pixels are drawn repeatedly — [optimise](https://create.roblox.com/docs/tutorials/curriculums/environmental-art/optimize-your-experience)
- `[developer]` Ahlvie, environment artist at Twin Atlas: mood board, greybox in Studio, terrain, colour and sky, then props in Blender, placed with brush plugins (2024-05-10) — [interview](https://devforum.roblox.com/t/2964648). Fluorlite also models in Blender and composes in Studio (2026-07-01) — [interview](https://about.roblox.com/newsroom/2026/07/roblox-studio-fidelity-creator-interviews-twin-atlas-fluorlite-maximillian-ecos)
- `[developer]` Two level designers (Inspire 2026): settle controls before levels, build a 3D style test before the art pass, and keep the art pass from changing gameplay geometry — [talk, 09:05, 17:36, 18:36](https://www.youtube.com/watch?v=2fUDLH3KZ2g)

### Inferences
- `[inference]` For a programmer, a small kit, a few trim sheets and a script that assembles them gives the most density for the least art.

### Gaps
- No published piece count for a finished commercial environment.

## What are the hard limits, and what happens to a large architectural import?

### Takeaway
Design around 20,000 triangles and 2,048 studs (573 m) per mesh. Studio does not reject bigger models. It simplifies or shrinks them, which spoils a large building unless you split it first.

### Cited Findings

| Limit | Value |
|---|---|
| Triangles per mesh | 20,000 (about 65,535 vertices). Studio "automatically decimates" anything over ([artists](https://create.roblox.com/docs/onboarding/artists)) |
| Size per mesh | 2,048 studs a side. Larger imports are scaled down to fit ([artists](https://create.roblox.com/docs/onboarding/artists)) |
| Textures | 4096×4096. The same page still says 1024×1024 lower down, which looks out of date. Suggested: 256 px for a 5-stud object, 512 for 10, 1024 for 20 ([docs](https://create.roblox.com/docs/art/modeling/texture-specifications)) |
| Files | FBX, glTF/GLB, OBJ. Only FBX and glTF keep hierarchy, PBR textures and rigs ([importer](https://create.roblox.com/docs/studio/importer)) |
| glTF structure | One object per primitive (a piece with one material), so extra materials mean extra objects ([importer](https://create.roblox.com/docs/studio/importer)) |
| Units | Default is Studs. "Meter" gives 25/7 = 3.57 studs per metre since 2026-06-16. Before that it gave 20, about 5.6× too large ([post](https://devforum.roblox.com/t/4644371)) |
| Upload by web API | One asset per call, 20 MB. Takes GLB, glTF and FBX models, not OBJ ([docs](https://create.roblox.com/docs/cloud/guides/usage-assets)) |
| Place file | 100 MB ([docs](https://create.roblox.com/docs/projects/place-files)) |
| Collision | Box, Hull, Default or Precise ([docs](https://create.roblox.com/docs/parts/meshes)); Tunable, with a precision slider, since 2026-09-17 ([post](https://devforum.roblox.com/t/4878198)) |
| Moderation | An asset must pass review before it can be published ([docs](https://create.roblox.com/docs/projects/assets/draft-status)) |

- `[official]` Since 2026-11-04 an AI agent connected to Studio through Roblox's MCP server can export a model from another tool, upload it, compare it with the source, and fix scale, lost textures and anchoring. "Uploads are permanent" — [post](https://devforum.roblox.com/t/4975849). Since 2026-12-16 plugins and web API scripts can create mesh, image and model assets from Luau (Roblox's language); running games cannot — [post](https://devforum.roblox.com/t/5035325)
- `[official]` Reimport is LIVE (2026-05-06, [post](https://devforum.roblox.com/t/4622567)). Reimport on file change is STUDIO BETA (2026-09-08). Every reimport makes new asset IDs — [post](https://devforum.roblox.com/t/4859863)
- `[developer]` Real case: Manhattan from OpenStreetMap, over 40,000 buildings, each its own FBX, 200 files per batch. It worked at 1:1 but took "a very long time" to render because every building had its own mesh ID. Advice given: group and simplify (2024-10-03) — [thread](https://devforum.roblox.com/t/3180329). Another developer could not import Google photogrammetry around an airport because of triangle and size limits (2024-12-12) — [thread](https://devforum.roblox.com/t/3302822)

### Inferences
- `[inference]` A GLB authored in metres and imported on default settings arrives at 28% of true size. Choose Meter.
- `[inference]` Do not export a generated building as one GLB. Export each repeated module once, under 20,000 triangles and centred on its own origin, plus a list of positions, and let a script place the copies. Copies then share one asset.

### Gaps
- The docs do not mention Draco, meshopt, KTX2 or any other glTF extension.

## Terrain: how it works now, and what is coming

### Takeaway
Published games can now have more ground materials and much smaller place files. Everything that makes the new terrain look modern is early access or later.

### Cited Findings
- `[official]` Terrain is a grid of cells 4×4×4 studs (1.1 m). An imported heightmap can be 4096×4096 px, best at one pixel per cell — [docs](https://create.roblox.com/docs/parts/terrain)
- `[official]` Why it looks dated: a cell stores only how full it is, so slopes come out stepped, and materials are stored per vertex, so distant ground blurs — [talk, 07:08-14:14](https://www.youtube.com/watch?v=BiIAmVN6r2M)
- `[official]` Custom materials need the Expanded Terrain setting, which also moves terrain out of the place file — [docs](https://create.roblox.com/docs/parts/custom-terrain-materials). Roblox's benchmark: place file 23 MB to 430 KB, memory 352 to 35 MB (2026-06-25) — [post](https://devforum.roblox.com/t/4703282)
- `[official]` **The player-side speed-up was rolled back after launch.** On 2026-12-15 Roblox was "aiming to roll these out in early January" — [post](https://devforum.roblox.com/t/4950620)
- `[official]` Early access covers SDF (a cell stores distance to the surface, so slopes are smooth), virtual texturing (blended ground is cached in tiles) and projected decals. "Publish/Save to Roblox is unavailable", no live co-editing, and speed and memory are "not representative of the final tech". Admissions resume in early January; "fully launched next year" — [post](https://devforum.roblox.com/t/5012799)
- `[official]` Scattering paints rule-based layers of meshes that need "far less resources than instanced meshes", and can make custom grass (2026-09-11) — [post](https://devforum.roblox.com/t/4865617)
- `[official]` How far to trust "mid 2027": Roblox says 79% of 130 roadmap items shipped on time in the past year, yet frustum streaming slipped from early to late 2026 — [roadmap](https://devforum.roblox.com/t/4880208)
- `[developer]` Testers' complaints: rock and basalt lost their chunky shape (32 likes; restored by 2026-12-10), and it "turned my game into cotton candy". Blending meshes into terrain "like in UE5" (70 likes) is ABSENT — [thread](https://devforum.roblox.com/t/5012799)

### Inferences
- `[inference]` A game shipping before mid 2027 should use mesh cliffs, mesh roads and classic terrain, and treat the new tools as a later upgrade.

### Gaps
- No final performance numbers for SDF terrain exist.

## How are foliage, grass, water, wind and weather made?

### Takeaway
Built in: grass blades, one water look, clouds, and wind for grass, clouds and particles. Swaying trees, real oceans and weather are your own code or open-source modules.

### Cited Findings
- `[official]` Animated blades grow only on the Grass terrain material, with one length setting. Terrain water has one colour, wave and transparency setting for the whole game — [docs](https://create.roblox.com/docs/parts/terrain)
- `[official]` Global wind moves terrain grass, clouds and particles; mesh trees are not listed — [docs](https://create.roblox.com/docs/environment/global-wind). Mesh leaves use cut-out textures — [docs](https://create.roblox.com/docs/art/modeling/surface-appearance)
- `[developer]` WindShake, an open-source module, sways foliage by script. Its author reported 77,750 leaf meshes above 220 FPS on his own PC (2021) — [thread](https://devforum.roblox.com/t/1039806). `[data]` Last code push 2026-07-12 — [repository](https://github.com/boatbomber/WindShake)
- `[developer]` Infinite Ocean v1.4.0 (2026-10-01, MIT licence): six-wave ocean with matching buoyancy — [thread](https://devforum.roblox.com/t/4906646). It relies on EditableMesh (a mesh scripts can change), which is off by default in published games and "currently expensive for memory usage" — [docs](https://create.roblox.com/docs/reference/engine/classes/EditableMesh)
- `[official]` I found no built-in weather. Roblox's own rain tutorial (2026-10-13) uses overlays, emitters and scripts, and you code roof detection because particles do not collide — [video](https://create.roblox.com/docs/videos/how-to-add-rain-to-roblox-games). One emitter gives at most 400 particles a second, 100 on mobile — [docs](https://create.roblox.com/docs/effects/particle-emitters)

### Inferences
- `[inference]` Script-swayed trees probably cannot use SLIM, which excludes models changed at runtime.

### Gaps
- No phone measurements found for WindShake or Infinite Ocean.

## How big can a world be, and how does streaming fit together?

### Takeaway
I found no published maximum. Close-up shaking can start about 1 km from the centre, and Roblox itself draws a line at 50,000 studs (14 km). Streaming protects memory first, and most of its newer layers must be switched on.

### Cited Findings
- `[official]` A key world setting is capped at ±50,000 studs because parts "do not simulate or render properly at a great distance from the origin due to floating point inaccuracies" — [docs](https://create.roblox.com/docs/reference/engine/classes/Workspace)
- `[official]` Roblox staff reproduced shaking about 3,900 studs (1.1 km) out, with the camera very close, and called it "to be expected" (2024-03-29) — [thread](https://devforum.roblox.com/t/2879723). `[developer]` Avatars distort noticeably at 30,000 studs (2026-08-09) — [thread](https://devforum.roblox.com/t/4796832)
- `[official]` Roblox's demonstrated workaround is a wrapping world: 16 tiles make an 8,192-stud (2.3 km) lake that repeats (2026-12-08) — [video](https://create.roblox.com/docs/videos/how-to-create-infinite-worlds-on-roblox)
- `[official]` How the layers work together:
  1. **Instance streaming** decides which objects exist on the device: target radius 1,024 studs (287 m) by default. Split giant container models — [docs](https://create.roblox.com/docs/workspace/streaming/techniques)
  2. **SLIM** fills the view beyond that radius. Static models present at edit time only; thousands of SLIM models "can hurt performance" — [docs](https://create.roblox.com/docs/workspace/streaming/slim)
  3. **Mesh and texture streaming** choose detail per asset. Test scene: 1.08 million to 403,000 triangles — [post](https://devforum.roblox.com/t/4601232). Modern City: 20.6 to 3.0 s to a usable picture, texture memory 280 to 155 MB — [post](https://devforum.roblox.com/t/4144855)
  4. **Predictive streaming** preloads places players will jump to. Following a player's path is still ROADMAP, late 2026 — [roadmap](https://devforum.roblox.com/t/4880208)
  5. **Frustum streaming** adds what the camera sees at distance, and raises memory use — [docs](https://create.roblox.com/docs/workspace/streaming/frustum)
- `[official]` Conflict: mesh streaming was to be the default "in ~July 2026" ([post](https://devforum.roblox.com/t/4601232)), but a September 2026 talk still says "opt-in phase" ([talk, 23:22](https://www.youtube.com/watch?v=OToDz3Ghpjo)).
- `[developer]` Creatures of Sonaria cut its map from 99 million to about 25 million terrain cells by carving away the underside, mainly for phones (2026-07-01) — [interview](https://about.roblox.com/newsroom/2026/07/roblox-studio-fidelity-creator-interviews-twin-atlas-fluorlite-maximillian-ecos). `[official]` With Expanded Terrain on, thinning below 16 cells "saves little or no memory" — [post](https://devforum.roblox.com/t/4950620)
- `[official]` The lowest-quality draw distance rose from 200 to 500 studs (140 m) on 2026-11-05 — [post](https://devforum.roblox.com/t/4977292)
- `[developer]` Critics: "Streaming optimizes for memory, not client performance" (35 likes) — [thread](https://devforum.roblox.com/t/4697943). Some meshes broke under mesh streaming — [thread](https://devforum.roblox.com/t/4601232). Editing very large places in Studio is "painful" (2026-12-16) — [thread](https://devforum.roblox.com/t/5035671)

### Inferences
- `[inference]` One big building or district fits easily. For close-up play, stay within roughly 4,000 studs of the centre. Beyond that, split into several places or move the world around the player.

### Gaps
- No official ceiling on object count or SLIM model count.

## What can procedural and AI generation really produce?

### Takeaway
Procedural models are a production tool and suit a programmer. Generated scenes and meshes are for prototypes, by Roblox's own description. 4D generation makes objects for players, not environments.

### Cited Findings
- `[official]` **Procedural models:** a code module rebuilds the model when its size or settings change, in Studio or in play, and costs nothing while unchanged — [docs](https://create.roblox.com/docs/parts/procedural-models). The AI assistant writes up to 50 per 24 hours — [docs](https://create.roblox.com/docs/assistant/guide). Limits: not usable as Packages at launch ([post](https://devforum.roblox.com/t/4642542)); cannot see their neighbours without a plugin; non-box outlines "not quite ready for production" on 2026-09-03 ([video](https://create.roblox.com/docs/videos/how-procedural-models-work-on-roblox)). `[developer]` Elttob wanted this "for level decoration for years" — [thread](https://devforum.roblox.com/t/4642542)
- `[official]` **Scenes:** 2-3 minutes from images and a prompt to editable models, textures and terrain, pitched as prototyping. `[developer]` "For production, you should ALWAYS use a polished map"; the most liked reply (77) asks for "actual good features" instead — [thread](https://devforum.roblox.com/t/4966611)
- `[official]` **Meshes:** text or image in, 10,000 triangles by default — [docs](https://create.roblox.com/docs/assistant/guide). A Roblox speaker said output is "probably missing a lot of detail" and promised a better model "later this year" — [talk, 28:26](https://www.youtube.com/watch?v=QhZpK2hdnjE). `[developer]` "more of a template/temporary solution" (20 likes) — [thread](https://devforum.roblox.com/t/4527258)
- `[official]` **Textures:** Quality mode gives 4K colour, roughness and metalness in about 2 minutes, but no normal map (surface bumps). `[developer]` The most liked reply asks for one; others fear moderation strikes — [thread](https://devforum.roblox.com/t/4938282)
- `[official]` **4D:** 20-40 seconds per object, starting at 10 requests a minute per game. Objects are lost between play sessions — [post](https://devforum.roblox.com/t/4331818)
- `[official]` Free daily quotas: "several dozen" meshes, 5 to 10 at once — [talk, 33:33](https://www.youtube.com/watch?v=QhZpK2hdnjE). Only 0.3% of users reach the daily limit (2026-04-30) — [video](https://create.roblox.com/docs/videos/next-gen-workflows-on-roblox-q-a)
- `[official]` **Rights:** Roblox claims no ownership of your outputs, but they "may not be unique", you are responsible for them, and your content licence lets Roblox train AI on it (effective 2026-11-01) — [terms](https://en.help.roblox.com/hc/en-us/articles/115004647846-Roblox-Terms-of-Use). Roblox says purely AI-made material is "not protectable", though your own arrangement of it is (2024-03-19) — [post](https://devforum.roblox.com/t/2881851)

### Inferences
- `[inference]` Use generation for blockouts, background props and texture drafts. Hand-make the kit players see up close. Output is ordinary Studio content, and I found no rule against publishing it.

### Gaps
- No launch post found for the better mesh model or for saving 4D objects.

## Is there real evidence on time and team size?

### Takeaway
No source gives hours or headcount for one high-quality environment. These examples are the closest.

### Cited Findings
- `[developer]` Making Fun: StarForge went from no Roblox knowledge to live in under 9 months, against 4 years for its Unreal game. A lead developer's tool rebuilt levels from existing assets in a weekend — [talk, 29:36](https://www.youtube.com/watch?v=vumAuOqSmNA)
- `[developer]` A Bungie co-founder's team of five began a shooter around March 2026 and was still building it in September — [talk, 09:24, 29:36](https://www.youtube.com/watch?v=vumAuOqSmNA)
- `[developer]` One artist and one programmer restyled the Kingdom Life 2 environment; a fellow developer says such work is "not something you'd be able to match in only a few months" (2024-05-10) — [interview and replies](https://devforum.roblox.com/t/2964648)
- `[developer]` One realistic practice scene took "roughly 3 hours" (2025-01-11) — [thread](https://devforum.roblox.com/t/3367800)

### Inferences
- `[inference]` Small teams measure this in months, and art skill is the slow part. The evidence is thin.

### Gaps
- Hours per environment: searched for, not found.

## Could not verify
- Hours, piece counts or team size for any finished Roblox environment. Two press articles that might help refused automated access.
- Whether mesh streaming is on by default yet.
- Compressed glTF support (Draco, meshopt, KTX2).
- An exact date for publishing the new terrain.

## What surprised me
- Studio shrinks and simplifies oversized imports instead of refusing them.
- Metre-scale models came in 5.6× too large until June 2026, so older guides are wrong.
- The big terrain launch lost its client speed-up to a rollback.
- Carving away unseen terrain, a proven trick, saves little with Expanded Terrain on.
- Automation for a programmer is strong: agent-driven import, plugin-made assets, code-driven models.
