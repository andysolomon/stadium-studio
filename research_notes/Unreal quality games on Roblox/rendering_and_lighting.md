# Rendering and lighting: how close Roblox gets to Unreal Engine 5

State on 2026-12-23. "Unreal" means Unreal Engine 5.9, released 2026-12-10 ([Epic](https://forums.unrealengine.com/t/unreal-engine-5-9-released/2880274)). 1 stud = 28 cm ([docs](https://create.roblox.com/docs/physics/units)).

**Status words.** LIVE. OPT-IN: live, but off by default. STUDIO BETA: works in the editor, cannot be published. EARLY ACCESS: by application or selection. ROADMAP: announced with a date. ABSENT: not available and no announcement found. Every ABSENT is dated 2026-12-23 and rests on a text search of the full Roblox docs, 151 forum topics, 18 talk transcripts and 960 announcement titles since May 2024 [data].

**Short answer [inference].** On a gaming PC, Roblox can look like a well-made web 3D scene: metal/rough materials, 4K textures, shadow maps, ambient occlusion and bloom. You cannot write shaders or bake lightmaps, and light does not bounce. It looks best in interiors, night scenes and haze. This is a judgement from features and documents; I did not run any scenes.

## 1. What lighting system does Roblox have now, and which settings matter most?

### Takeaway
There is one system, Unified Lighting, with two switches. For realism, change `LightingStyle` from the default `Soft` to `Realistic`, turn on `PrioritizeLightingQuality`, and set both environment scales to 1.

### Cited Findings
- **Unified Lighting: LIVE 2025-07-23.** It replaced the old Future, ShadowMap and Voxel setting. `PrioritizeLightingQuality` decides whether light quality or view distance drops first. Scripts cannot change either switch. [official] [Source](https://devforum.roblox.com/t/3401512)
- Old names now map to: Future = `Realistic` + on. ShadowMap = `Soft` + on. Voxel = `Soft` + off. [official] [Source](https://devforum.roblox.com/t/3401512)
- **`Realistic`: OPT-IN, 2026-12-23.** "Studio begins every game with Soft lighting." [official] [Source](https://create.roblox.com/docs/tutorials/use-case-tutorials/lighting/enhance-outdoor-environments)
- **Light range: 120 studs (34 m), LIVE 2025-09-23**, up from 60. Higher limits are being researched with "no timeline". [official] [Source](https://devforum.roblox.com/t/3954367)
- **Light count:** no limit is published. "Scenes can use many lights", but the engine "falls back to a lower-cost lighting path in complex scenes". [official] [Source](https://create.roblox.com/docs/onboarding/developers)
- `Realistic` "doesn't use baked shadows or baked ambient occlusion". Thin details "might not cast reliable self-shadows", so Roblox says to paint those into the colour texture. [official] [Source](https://create.roblox.com/docs/onboarding/artists)
- Outdoor light leaks into rooms. Surround them with `Part` blocks at least 1 stud (28 cm) thick. [official] [Source](https://create.roblox.com/docs/tutorials/use-case-tutorials/lighting/enhance-indoor-environments)
- "New voxel light grid", a planned rewrite of the cheap lighting path, was due "Mid or Late 2025". [official] [Source](https://devforum.roblox.com/t/3624895) It is in none of the four roadmap posts since 2025-09-26. A developer noticed it had been removed on 2025-12-16 (38 likes). [developer] [Source](https://devforum.roblox.com/t/4156739)

**Values Roblox recommends** [official]. A dash means that tutorial does not set it.

| Setting | [Indoor tutorial](https://create.roblox.com/docs/tutorials/use-case-tutorials/lighting/enhance-indoor-environments) | [Outdoor tutorial](https://create.roblox.com/docs/tutorials/use-case-tutorials/lighting/enhance-outdoor-environments) | [Environment art course](https://create.roblox.com/docs/tutorials/curriculums/environmental-art/construct-your-world) |
|---|---|---|---|
| Environment diffuse and specular scale | 1 and 1 | 1 and 1 | – |
| ClockTime | 15.6 | 17 | – |
| Ambient | 83, 70, 57 | 156, 136, 176 | 26, 34, 36 |
| OutdoorAmbient | – | 156, 136, 176 | 26, 34, 36 |
| Atmosphere density / haze | 0.5 / – | 0.272 / 1 | 0.285 / 2 |
| Other | Exposure +0.5, contrast 0.05, saturation 0.1, sun rays 0.023 | Campfire light: brightness 2, colour 255, 179, 73 | Shadow softness 0.15, bloom 1.5 at size 56, depth of field 0.05 |

- **Official sources disagree on ambient light.** The API reference says the most realistic reflections need both scales at 1 and both ambient colours at 0, 0, 0. The tutorials use tinted ambient. [official] [Source](https://create.roblox.com/docs/reference/engine/classes/SurfaceAppearance)
- Raise `ExposureCompensation` instead of `Brightness`, which washes out shadows. [official] [Source](https://create.roblox.com/docs/tutorials/use-case-tutorials/lighting/enhance-indoor-environments)
- Artist Nikii13 uses `Realistic` for detailed games and `Soft` for simulators [00:09:03], and paints shadows and highlights into textures [00:49:54]. [developer] [Source](https://www.youtube.com/watch?v=nh-wfkm3W_U)

### Inferences
- Tinted ambient stands in for bounced light. The indoor tutorial also adds a second, green light to imitate light leaking from a lamp's hood.

### Gaps
- No published shadow distance or limit on shadow-casting lights.
- Better light falloff was promised on 2025-09-23 for "the next couple of months" ([Source](https://devforum.roblox.com/t/3954367)). I found no release.

## 2. Which Unreal features exist on Roblox?

### Takeaway
None of Unreal's headline rendering features has a full equivalent. Layered materials have a date (mid 2027). Bounced light, baked light, ray tracing and lit fog have none. Roblox is pursuing photorealism mainly through a cloud AI video model.

### Cited Findings

| Feature | Unreal Engine 5.9 | Roblox status | What Roblox has instead |
|---|---|---|---|
| **Global illumination** (light bouncing between surfaces) | Lumen: "infinite bounces", on in new projects ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-global-illumination-and-reflections-in-unreal-engine)); targets 60 FPS on consoles ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-technical-details-in-unreal-engine)) | ABSENT | Extra lights placed by hand. Developers script fake bounces ([2026-03-12](https://devforum.roblox.com/t/4513694), [2026-09-26](https://devforum.roblox.com/t/4894935)) |
| **Baked lightmaps** (light stored in textures) | GPU Lightmass, Beta ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/gpu-lightmass-global-illumination-in-unreal-engine)) | ABSENT | Shading painted into the colour texture. Meshes get only one UV set ([docs](https://create.roblox.com/docs/art/modeling/texture-specifications)) |
| **Ray tracing** | Used by Lumen and by MegaLights (many shadowed lights at once); path tracer for final renders ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/path-tracer-in-unreal-engine)) | ABSENT | Nothing |
| **Reflections** | Lumen Reflections replace screen-space reflections ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-global-illumination-and-reflections-in-unreal-engine)) | Indoor probes LIVE 2021-07-21. Screen-space reflections ABSENT | Outdoors, skybox only ([docs](https://create.roblox.com/docs/onboarding/artists)). In 2021 Roblox said the screen-space kind "can only run smoothly on high end devices" ([post](https://devforum.roblox.com/t/1365721)) |
| **Ambient occlusion** (dark creases) | Lumen replaces the older distance-field kind ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-global-illumination-and-reflections-in-unreal-engine)) | Screen-space version LIVE. Occlusion maps EARLY ACCESS 2026-12-11 ([post](https://devforum.roblox.com/t/5027583)) | Faint in `Realistic`, where it only affects indirect light (Roblox engineer, [2024-10-09](https://devforum.roblox.com/t/3147481)) |
| **Volumetric fog, god rays** | Lit by "any number of lights"; 1 ms on a PlayStation 4 at High ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-fog-in-unreal-engine)) | ABSENT | `Atmosphere` haze and `SunRaysEffect`, LIVE. Roblox's showcase used beams for "volumetric lighting" ([docs](https://create.roblox.com/docs/resources/the-mystery-of-duvall-drive/develop-a-moving-world)) |
| **Custom shaders, material graph** | Node-based Material Editor ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-materials)) | ABSENT, but promised by the CEO without a date (below) | Fixed materials, Neon, ForceField ([docs](https://create.roblox.com/docs/onboarding/developers)) |
| **Nanite** (huge triangle counts, automatic detail levels) | Up to 16 million instances per scene ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-virtualized-geometry-in-unreal-engine)) | ABSENT. Mesh Streaming with cloud-made detail levels: OPT-IN 2026-04-27 ([post](https://devforum.roblox.com/t/4601232)) | 20,000 triangles maximum per mesh ([docs](https://create.roblox.com/docs/onboarding/artists)) |
| **Virtual shadow maps** | 16k × 16k virtual resolution ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/virtual-shadow-maps-in-unreal-engine)) | ABSENT | Ordinary shadow maps LIVE, off below quality level 4 ([docs](https://create.roblox.com/docs/performance-optimization/microprofiler/tag-table)) |
| **Layered materials** (Substrate) | On in new projects ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-substrate-materials-in-unreal-engine)) | ROADMAP Mid 2027 ([post](https://devforum.roblox.com/t/4880208)). Coat EARLY ACCESS 2026-12-11 | One material per mesh ([docs](https://create.roblox.com/docs/art/modeling/texture-specifications)) |
| **Decals** | Box-projected decals ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/decal-actors-in-unreal-engine)) | Flat decals LIVE. Projected decals EARLY ACCESS 2026-12-02, for terrain; ROADMAP Mid 2027 ([post](https://devforum.roblox.com/t/5012799)) | Flat decals take normal, roughness and metalness maps ([docs](https://create.roblox.com/docs/reference/engine/classes/Decal)) |
| **Upscaling** | Temporal Super Resolution (TSR) built in: near-4K from 1080p ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/temporal-super-resolution-in-unreal-engine)); DLSS 4.5 by plugin ([NVIDIA](https://developer.nvidia.com/rtx/dlss)) | ABSENT as a documented feature | The engine quietly lowers render resolution ([docs](https://create.roblox.com/docs/videos/hardware-testing-guide)) |

- **Shaders.** Asked "Will shaders ever be supported on Roblox?", CEO David Baszucki said: "Yes… no date on that, but when we do it, it will be build once with high performance and high quality on all devices." Published 2026-11-09. [official] [Source](https://about.roblox.com/newsroom/2026/11/david-baszucki-sits-down-with-bloxy-news)
- **Roblox Reality: EARLY ACCESS 2026-12-16** (a "limited early research preview"). A 17-billion-parameter video model in the cloud repaints each engine frame and streams it to the player. It is open to selected Roblox Plus subscribers in the US aged 13 and over, in "several of Roblox's high-traffic games". Known faults: lag, and artifacts in text and small distant objects. [official] [Source](https://about.roblox.com/newsroom/2026/12/inside-roblox-realitys-first-player-preview)
- Its stated goal is 4K at 60 Hz. [official, 2026-06-03] [Source](https://about.roblox.com/newsroom/2026/06/pioneering-ai-founders-join-to-accelerate-roblox-reality-vision)
- "To get photo realism, we're going to need video world models that can upscale" [00:37:11]. [official, RDC 2026-09-11] [Source](https://www.youtube.com/watch?v=3a2RbLOAl4A)
- **Unreal's features are not for phones either.** Unreal's Mobile Renderer "doesn't support Lumen", though some Android devices can use the desktop renderer ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-technical-details-in-unreal-engine)). MegaLights does "not support mobile" ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/megalights-in-unreal-engine)). [official]

### Inferences
- The gap is widest in daylight exteriors, wet or mirror-like surfaces, skin, car paint and light shafts. It is narrowest indoors and at night, where Roblox has reflection probes and nearby shadowed lights.
- Press picks for best-looking Roblox games include Hellreaver Arena, Frontlines and Roblox's own Beyond the Dark. [press, 2026-10-21] [Source](https://www.pocketgamer.com/roblox/best-looking-games/)

### Gaps
- The Reality post gives no resolution, frame rate, creator cost or creator opt-in.

## 3. What do materials support?

### Takeaway
Standard metal/rough materials, like a basic glTF material, with textures up to 4K. Coat and occlusion maps exist but cannot be published yet.

### Cited Findings
- **Maps: LIVE.** `SurfaceAppearance` (for one mesh) and `MaterialVariant` (for tiling surfaces) take colour, normal, roughness, metalness and emissive maps. Normal maps must be OpenGL style. [official] [Source](https://create.roblox.com/docs/art/modeling/texture-specifications)
- Roblox admits its shading model "still falls short when it comes to things like skin, car paint, and fabrics" [01:11:08]. [official, 2026-09-11] [Source](https://www.youtube.com/watch?v=53dj7AG3foA)
- **Emissive masks: LIVE 2026-02-12.** Parts of a texture glow, but the glow "does not currently act as a dynamic light source". [official] [Source](https://devforum.roblox.com/t/4357705)
- **Alpha modes on `SurfaceAppearance`:** Overlay, Transparency and TintMask are LIVE; Opaque is still marked beta. For foliage keep the part's transparency at 0; for soft glass use at least 0.02. [official, 2026-12-23] [Source](https://create.roblox.com/docs/art/modeling/surface-appearance)
- **Alpha modes on `MaterialVariant`: STUDIO BETA 2026-02-18.** [official] [Source](https://devforum.roblox.com/t/4406303)
- **4K textures: LIVE 2026-01-30** (4096 × 4096). The engine loads that detail only when needed and when the device can hold it. [official] [Source](https://devforum.roblox.com/t/4316229)
- **Texture Streaming: LIVE, rolled out from 2025-12-12**, automatic. In Roblox's Modern City test, time to a usable picture fell from 20.6 s to 3.0 s and texture memory from 280 MB to 155 MB. On 2026-03-23, 4K was off on Android phones under 3.5 GB of memory. [official] [Source](https://devforum.roblox.com/t/4144855)
- **Coat, occlusion and new sliders: EARLY ACCESS 2026-12-11**, by application, no publishing. Coat renders on Windows and Mac at higher quality. Occlusion renders on desktop from medium quality, not on mobile. `SurfaceAppearance` only. The importer reads glTF clearcoat strength and roughness, but not clearcoat textures. [official] [Source](https://devforum.roblox.com/t/5027583)
- **Material layering and material response: ROADMAP Mid 2027.** Layering blends texture sets through custom masks. Response adds specular controls and better light scattering in skin. [official] [Source](https://devforum.roblox.com/t/4865880)

### Inferences
- One docs page says both that 4096 × 4096 is supported and that 1024 × 1024 is the maximum ([Source](https://create.roblox.com/docs/art/modeling/texture-specifications)). The 4K figure matches the newer announcement.

### Gaps
- Normal, roughness and metalness maps on decals have no launch post that I found. Developers dated them to about February 2026 ([Source](https://devforum.roblox.com/t/4525335)).

## 4. What do particles, atmosphere and post effects support?

### Takeaway
There is enough for smoke, fire, haze and mood, but every effect is flat or global. Nothing fills a volume with lit fog.

### Cited Findings
- **Particles: LIVE.** They are 2D images, at most 400 per second per emitter and 100 on mobile, lasting up to 20 seconds. Animated "flipbooks" run at up to 30 frames per second. [official] [Source](https://create.roblox.com/docs/effects/particle-emitters)
- **Second texture, warp and alpha erosion for particles: STUDIO BETA 2026-12-04.** These help with fire, liquid and dissolving smoke. [official] [Source](https://devforum.roblox.com/t/5016333)
- **Beams: LIVE.** Textured ribbons along a curve. [official] [Source](https://create.roblox.com/docs/effects/beams)
- **Atmosphere: LIVE.** One global haze layer. `StartDistance`, added 2026-12-09, keeps nearby scenery clear at no performance cost. [official] [Source](https://devforum.roblox.com/t/5025106)
- **Clouds: LIVE.** One global layer with cover, density and colour. [official] [Source](https://create.roblox.com/docs/environment/clouds) Unreal's clouds are ray-marched and driven by custom materials. [official] [Source](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine)
- **Post effects: LIVE.** Exactly six: bloom, blur, colour correction, depth of field, sun rays and colour grading. Colour grading only picks between a Default and a Retro tone curve. [official] [Source](https://create.roblox.com/docs/environment/post-processing-effects)
- Unreal also has automatic exposure, motion blur, lens flares and film grain. [official] [Source](https://dev.epicgames.com/documentation/en-us/unreal-engine/post-process-effects-in-unreal-engine) On Roblox these built-in effects are ABSENT.

### Gaps
- One developer mentioned "soon-to-be LUTs" (custom colour-grading tables) on 2026-12-09 ([Source](https://devforum.roblox.com/t/5025106)). Roblox has not confirmed them.

## 5. What does a low-end phone show compared with a gaming PC?

### Takeaway
On the lowest automatic quality levels, a phone loses shadows, depth of field and precise lighting. Creators can give hints but cannot control features one by one.

### Cited Findings

| What the player sees | Low-end phone | Gaming PC |
|---|---|---|
| View distance ([post, 2026-11-05](https://devforum.roblox.com/t/4977292)) | At least 500 studs (140 m), up from 200 | 1,600 studs (448 m) already at player level 2 |
| Shadows ([docs](https://create.roblox.com/docs/onboarding/developers)) | Off below level 4 | On |
| Lighting ([docs](https://create.roblox.com/docs/onboarding/artists)) | Falls back to the cheaper Soft path | Full `Realistic` |
| Depth of field ([docs](https://create.roblox.com/docs/resources/modules/selfie-mode)) | Never | Only at quality 8 or higher |
| Bending of light through glass ([docs](https://create.roblox.com/docs/parts/materials)) | Never on mobile | Yes |
| Sun rays ([docs](https://create.roblox.com/docs/reference/engine/classes/SunRaysEffect)) | "May not render" | Yes |
| Avatar textures ([post, 2026-02-12](https://devforum.roblox.com/t/4358444)) | 1K under 3.5 GB of memory | Up to 2K |

- Players get a 1–10 slider, automatic by default; the engine uses 21 internal levels. Roblox warns creators not to design around exact numbers. [official] [Source](https://devforum.roblox.com/t/4977292)
- In Roblox's own test, an iPhone 13 mini rendered at 1218 × 562, "a little more than a quarter of its display resolution". As quality dropped, the scene got "brighter and less atmospheric". Phones with 2 to 4 GB of memory are "the bread and butter of the Roblox user base". [official] [Source](https://create.roblox.com/docs/videos/hardware-testing-guide)
- **Creator controls: LIVE.** `LightingStyle` and `PrioritizeLightingQuality` ([Source](https://create.roblox.com/docs/environment/lighting)), plus shadow switches on parts and lights ([Source](https://create.roblox.com/docs/performance-optimization/improve)). Roblox is "looking into" more lighting hints, with no dates. [official, 2026-11-05] [Source](https://devforum.roblox.com/t/4977292)
- **Performance Simulator: LIVE 2026-11-06.** Studio previews each device's usual quality level and memory, but not its speed. [official] [Source](https://devforum.roblox.com/t/4979313)
- **Cloud Play: EARLY ACCESS 2026-12-10.** A small test streams the game from the cloud to certain Android phones in North America. It "may not be released in its current form or at all". [official] [Source](https://devforum.roblox.com/t/5026467)

### Inferences
- Do not put gameplay in the dark: low levels brighten the scene. Check the look at level 1 as well as level 10.

### Gaps
- The docs do not say whether shadow cut-off "level 4" is on the 1–10 or the 1–21 scale.

## 6. What do developers complain about most?

### Takeaway
The loudest complaint is the single quality slider. Next come shadows and light that stop too close, no lit fog or smoke, and no shaders.

### Cited Findings
- **One slider for everything.** A 2023 request for separate graphics options has 3,029 likes. [developer] [Source](https://devforum.roblox.com/t/2239284) It was repeated on 2026-01-30 (55 likes, [Source](https://devforum.roblox.com/t/4316229)) and 2026-11-05 (35 and 27 likes, [Source](https://devforum.roblox.com/t/4977292)).
- **Sky, haze and light change in visible steps** (167 likes, 2026-02-13). [developer] [Source](https://devforum.roblox.com/t/4368559)
- **No volumetric smoke or lighting** (79 likes, 2026-12-11). I saw no staff answer on the first page. [developer] [Source](https://devforum.roblox.com/t/5027583)
- **No blending of meshes into terrain "like in UE5"** (70 likes, 2026-12-03). [developer] [Source](https://devforum.roblox.com/t/5012799)
- **Weak ambient occlusion in `Realistic`** (43 likes, 2025-01-21). [developer] [Source](https://devforum.roblox.com/t/3401512)
- **Shadows and lights stop too close** (35 likes, 2026-11-05). [developer] [Source](https://devforum.roblox.com/t/4977292) Small meshes cast no sun shadow, so "everything stays flat no matter how good the material is" (2026-09-11). [developer] [Source](https://devforum.roblox.com/t/4865880)
- **No shaders** (115 likes, 2025-10-08). [developer] [Source](https://devforum.roblox.com/t/3985196)

### Gaps
- I read only the first page of replies in each topic. Likes show strength of feeling, not a survey.

## Could not verify
- **Emissive maps on decals.** The API reference lists them (2026-12-23), but on 2026-07-20 a reply that reads as staff said there was "no concrete release date yet" ([Source](https://devforum.roblox.com/t/4743835)). I found no launch post.
- **MegaLights status.** Epic called it "Production-Ready" in 5.8 on 2026-06-17 ([Source](https://forums.unrealengine.com/t/unreal-engine-5-8-released/2729274)), but its 5.9 page is still tagged "experimental".
- **Roblox's live roadmap page** would not load as text. I used the roadmap forum posts, the latest from 2026-09-18.
- **Texture Streaming by platform.** The status icons were lost in the text copy.

## What surprised me
- New Roblox games start with the flatter `Soft` lighting. Realism is a setting you must turn on.
- The common belief that Roblox will never allow shaders is out of date. The CEO said yes on 2026-11-09, without a date.
- Roblox's photorealism plan is an AI video model streamed from the cloud. It reached selected players on 2026-12-16. The September 2026 roadmap update added material features but nothing for bounced light, shadows or fog ([Source](https://devforum.roblox.com/t/4880208)).
- The only lighting-engine rewrite on the roadmap disappeared during 2025.
- Unreal's lit fog took 1 ms on a PlayStation 4, so its absence on Roblox is not simply a matter of needing modern hardware [inference].
