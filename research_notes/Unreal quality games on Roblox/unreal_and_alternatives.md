# Roblox compared with Unreal Engine, Fortnite's editor and other engines (state of 23 December 2026)

**Short answer** `[inference]`: no option gives the look, open physics and easy multiplayer together. Standalone Unreal has the first two, but you build and pay for everything online. UEFN (Unreal Editor for Fortnite, which publishes "islands" played inside Fortnite) has most of the look plus free hosting, but only restricted beta physics. Roblox has the easiest multiplayer and the most usable networked physics, with the lowest visual ceiling.

**Labels.** Epic's "Production-Ready" = `LIVE`; a UEFN "Beta" you switch on = `OPT-IN`; a UEFN "Experimental" feature, which blocks publishing = `STUDIO BETA`.

## 1. Which Unreal Engine is current, what gives it its look, what hardware does that need, and what is known about Unreal Engine 6?

### Takeaway
Unreal Engine 5.9 (10 December 2026) is current. Its best lighting needs a ray-tracing graphics card or a current console, and phones mostly go without it. Unreal Engine 6 is a `ROADMAP` item for the end of 2027 that drops Blueprints and Actors, the basis of UE5 gameplay code.

### Cited Findings
- UE 5.9 shipped on 10 December 2026 — [Epic](https://forums.unrealengine.com/t/unreal-engine-5-9-released/2880274). It is described as the last major release before UE6 `[press]` — [80.lv](https://80.lv/articles/unreal-engine-5-9-is-here-with-ai-tools-browser-builds-new-license/).

| Feature | In plain words | Hardware or limit `[official]` |
|---|---|---|
| Nanite | Draws film-density models and picks the detail level itself | DirectX 12 with Shader Model 6.6, Vulkan with 64-bit atomics (features of recent graphics cards), or Apple M2+ in beta — [specs](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine). Solid and cut-out materials only, no glass — [docs](https://dev.epicgames.com/documentation/unreal-engine/nanite-virtualized-geometry-in-unreal-engine) |
| Virtual shadow maps | Very sharp shadows, loaded in tiles | Same as Nanite — [docs](https://dev.epicgames.com/documentation/unreal-engine/virtual-shadow-maps-in-unreal-engine) |
| Lumen | Bounced light and reflections, computed live | Ray-traced version: RTX 2000, RX 6000 or Intel Arc and newer; not Macs — [specs](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine). Lighter version: GTX 1070 up. Not on PS4, Xbox One, VR or Unreal's standard phone renderer. The top setting costs about 8 ms per frame on current consoles — [docs](https://dev.epicgames.com/documentation/unreal-engine/lumen-technical-details-in-unreal-engine) |
| MegaLights | Many lights that all cast shadows. `LIVE` since 5.8, June 2026 — [Epic](https://forums.unrealengine.com/t/unreal-engine-5-8-released/2729274) | Needs hardware ray tracing. "Do not support mobile, Switch, or previous-generation consoles" — [docs](https://dev.epicgames.com/documentation/unreal-engine/megalights-in-unreal-engine) |
| Substrate | Layered materials (oil on metal). `LIVE` since 5.7, November 2025 — [Epic](https://forums.unrealengine.com/t/unreal-engine-5-7-released/2673913) | Full version on PS5, Xbox Series and Shader Model 6 computers; simplified elsewhere — [docs](https://dev.epicgames.com/documentation/unreal-engine/overview-of-substrate-materials-in-unreal-engine) |
| World Partition | Loads a big world in grid cells | Can slow down small maps — [docs](https://dev.epicgames.com/documentation/unreal-engine/world-partition-in-unreal-engine) |
| PCG (procedural content generation) | Node graphs that place scenery. `LIVE` since 5.7 — [Epic](https://forums.unrealengine.com/t/unreal-engine-5-7-released/2673913) | None stated |
| Niagara | Particles and effects | Each effect runs on the processor or the graphics card — [docs](https://dev.epicgames.com/documentation/unreal-engine/overview-of-niagara-effects-for-unreal-engine) |
| Chaos | Rigid bodies, destruction, cloth, ragdolls, vehicles — [docs](https://dev.epicgames.com/documentation/unreal-engine/physics-in-unreal-engine) | Networked physics with custom player input must be "implemented manually through C++" — [docs](https://dev.epicgames.com/documentation/unreal-engine/networked-physics-overview) |
| Motion Matching | Picks the best pose from an animation library | More animation data gives better results — [docs](https://dev.epicgames.com/documentation/unreal-engine/motion-matching-in-unreal-engine) |
| MetaHuman | Realistic people | PC: strand hair, 8K textures. Phones: flat hair cards, 2K textures, reduced detail — [docs](https://dev.epicgames.com/documentation/metahuman/platform-support-and-lod-specifications-for-metahumans) |

- To develop: Epic recommends 32 GB RAM and 8 GB+ graphics memory, and 12–16 cores as a baseline for compiling the engine — [specs](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine).
- Browser: 5.9 adds an experimental web target without Nanite, virtual shadow maps or hardware ray tracing, capped at 4 GB of memory — [release notes](https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-9-release-notes).
- Against: early replies call 5.9 "completely bugged down" and its ray tracing "a lil slower than 5.8" `[developer]` — [Epic forum](https://forums.unrealengine.com/t/unreal-engine-5-9-released/2880274).
- UE6 timing: `ROADMAP`. Early Access is targeted for the end of 2027 — [PocketGamer.biz](https://www.pocketgamer.biz/epic-games-outlines-its-vision-for-unreal-engine-6/). Full release follows 12–18 months later — [Lowyat](https://www.lowyat.net/2026/396170/unreal-engine-6-early-access-release-end-2027-full-release-by-mid-2029/).
- UE6 content: in November 2026 Epic withdrew its June promise to carry over Blueprints (visual scripting) and Actors (the gameplay object system). Gameplay moves to Epic's new Verse language and Scene Graph object model — [Game Developer](https://www.gamedeveloper.com/programming/unreal-engine-6-to-remove-blueprints-and-actor-gameplay-framework-from-the-beginning). Its AI conversion of 20,000+ Fortnite Blueprints is still being checked for speed and memory — [80.lv](https://80.lv/articles/unreal-engine-6-will-not-include-blueprints-gameplay-framework). UE5 keeps receiving fixes — [Digital Production](https://digitalproduction.com/2026/12/02/unreal-engine-6-blueprints-verse-scene-graph/).

### Inferences
- The Unreal look is a PC and current-console look. 83% of Roblox's daily players in 2025 were on phones or tablets ([2025 report, PDF p. 103](https://s27.q4cdn.com/984876518/files/doc_financials/2025/ar/Roblox-2025-Annual-Report-and-2026-Proxy-Statement_Bookmarked.pdf)), where Unreal itself normally loses Lumen and MegaLights.
- C++, rendering and art skills should survive UE6. Blueprint and Actor code will not. Verse and Scene Graph learned in UEFN will.

### Gaps
- Epic publishes no player-side minimum for World Partition, PCG, Niagara, Chaos or Motion Matching.

## 2. UEFN in December 2026: features, limits, physics, audience, pay and publishing

### Takeaway
UEFN is the quickest route to Unreal's rendering with free servers and a ready audience. The price is a 300 MiB memory budget, islands that must run on every Fortnite device, beta physics, and payout rules Epic can change.

### Cited Findings
**Graphics**
- Epic's sample island "Shadows of the Abbey" shows about 38.3 million triangles through Nanite in a 172 MB download, and Epic says it ran smoothly on phones. It needed hand-made low-detail models for devices without Nanite and a second lighting set-up for Low and Medium settings `[official]` — [Epic, 19 Nov 2026](https://dev.epicgames.com/documentation/fortnite/shadows-of-the-abbey-island-in-fortnite).
- Lumen works only at High and Epic settings. Weaker devices "do not get dynamic Global Illumination" (bounced light) — [Epic](https://dev.epicgames.com/documentation/fortnite/lighting-and-lumen-quick-start-guide-in-unreal-editor-for-fortnite).
- `LIVE`: PCG since 1 November 2026 — [43.00 notes](https://dev.epicgames.com/documentation/fortnite/43-00-fortnite-ecosystem-updates-and-release-notes), though "editor only" — [Epic](https://dev.epicgames.com/documentation/fortnite/procedural-content-generation-overview-for-uefn); custom player characters since 5 December 2026 — [44.00 notes](https://dev.epicgames.com/documentation/fortnite/44-00-fortnite-ecosystem-updates-and-release-notes).
- Also available: World Partition — [Epic](https://dev.epicgames.com/documentation/fortnite/memory-management-in-unreal-editor-for-fortnite), Niagara — [Epic](https://dev.epicgames.com/documentation/fortnite/shadows-of-the-abbey-island-in-fortnite), MetaHuman — [Epic](https://dev.epicgames.com/documentation/fortnite/metahuman-overview-in-unreal-editor-for-fortnite).

**Code and limits**
- No Blueprint gameplay scripting — [Epic](https://dev.epicgames.com/documentation/fortnite/uefn-vs-ue-in-unreal-editor-for-fortnite). Scene Graph is in Beta: "use caution when shipping with it" — [Epic](https://dev.epicgames.com/documentation/fortnite/scene-graph-in-unreal-editor-for-fortnite).
- Verse ran only on the server until 17 December 2026 — [44.10 notes](https://dev.epicgames.com/documentation/fortnite/44-10-fortnite-ecosystem-updates-and-release-notes). The new `<predicts>` marker runs code on the player's device first, so input feels immediate — [Epic](https://dev.epicgames.com/documentation/fortnite/execute-clientside-verse-with-predicts-in-fortnite).
- 300 MiB memory budget to publish — [Epic](https://dev.epicgames.com/documentation/fortnite/memory-management-in-unreal-editor-for-fortnite). 400 MB download limit — [Epic](https://dev.epicgames.com/documentation/fortnite/shadows-of-the-abbey-island-in-fortnite). 1–100 players per island, 16 by default — [Epic](https://dev.epicgames.com/documentation/fortnite/island-settings-in-unreal-editor-for-fortnite).
- Rules: stay above 30 frames per second (FPS), be playable on every Fortnite platform, do not target children under 13, no realistic violence — [rules 1.14 and 1.15](https://legal.epicgames.com/fortnite/developer-rules).
- Island code may not contact outside servers — [UEFN terms](https://legal.epicgames.com/epicgames/uefn). Roblox game servers can — [Roblox](https://create.roblox.com/docs/cloud-services/http-service).

**Physics**
- `OPT-IN` Beta, publishable. "Vehicles are not supported, and create instability on your island." More than 50 simulated simple shapes "could affect the island performance". Mantling, sliding and ziplines stop working — [Epic, 20 Aug 2026](https://dev.epicgames.com/documentation/fortnite/getting-started-with-physics).
- Turning physics on switches `<predicts>` off. With physics off, you may write your own movement maths there — [Epic](https://dev.epicgames.com/documentation/fortnite/execute-clientside-verse-with-predicts-in-fortnite). A vehicle template is `ROADMAP`, slipped to Q1 2027 — [44.00 notes](https://dev.epicgames.com/documentation/fortnite/44-00-fortnite-ecosystem-updates-and-release-notes).

**Audience**
- Creator islands took 47% of Fortnite player hours in May 2026, up from 38% a year earlier. Fortnite has 75M+ monthly users `[official]` — [PocketGamer.biz](https://www.pocketgamer.biz/unreal-engine-for-fortnite-creator-payouts-surpass-1bn/). Battle royale is still the most popular mode — [80.lv](https://80.lv/articles/epic-games-has-paid-out-over-usd1-billion-to-indie-creators-through-unreal-editor-for-fortnite/).
- One hit island, Steal the Brainrot, peaked at 406,979 players at once on 19 December 2026 and 113,278 on 22 December `[data]` — [Epic's public API](https://api.fortnite.com/ecosystem/v1/islands/3225-0366-8885/metrics/day?from=2026-12-17T00:00:00.000Z&to=2026-12-23T00:00:00.000Z).
- Against: Epic cut about 20% of staff (1,000+) in March 2026, citing a "downturn in Fortnite engagement that started in 2025" — [Naavik](https://naavik.co/digest/epics-strategic-shake-up/).

**Pay**
- Engagement pool: 40% of eligible net revenue, shared by an engagement formula, plus 75% of what a new or returning player adds to the pool for six months. Paid monthly, 18+ only — [Epic](https://dev.epicgames.com/documentation/fortnite/engagement-payout-in-fortnite-creative).
- In-island purchases: `LIVE` since 9 January 2026. You keep 100% of V-Bucks value (about 74% of retail) until 31 January 2027, then 50% (about 37%) — [Epic](https://dev.epicgames.com/documentation/fortnite/in-island-transactions-overview-in-fortnite).
- Totals: over $1 billion since 2023, as of June 2026 — [PocketGamer.biz](https://www.pocketgamer.biz/unreal-engine-for-fortnite-creator-payouts-surpass-1bn/). $352M in 2024 and an estimated $350–390M in 2025. Of about 70,000 creators in 2024, 1,728 earned $10,000+ and 58 earned $1M+ — [Naavik](https://naavik.co/deep-dives/the-state-of-ugc-games-2026/).
- New rule: islands that replace players' own outfits get no engagement payout, though sales income is unaffected. Islands published before 2 December 2026 are exempt until 31 March 2027 — [Epic, 18 Dec 2026](https://dev.epicgames.com/documentation/fortnite/player-outfit-disclosure-for-engagement-payouts-in-fortnite).

**Publishing and devices**
- You must be 18+, fill in an age-rating form and pass moderation — [Epic](https://dev.epicgames.com/documentation/fortnite/publishing-projects-in-unreal-editor-for-fortnite).
- Fortnite Creative runs on PC, PlayStation 4 and 5, Xbox One and Series X, Switch, iOS and Android. The UEFN editor "runs on PCs only" (Windows; 32 GB RAM recommended) — [Epic](https://dev.epicgames.com/documentation/fortnite/install-and-launch-fortnite-creative-and-unreal-editor-for-fortnite).

### Inferences
- In 2024 Fortnite paid creators about $0.067 per player-hour ($352M over 5.23 billion hours, [Naavik](https://naavik.co/deep-dives/the-state-of-ugc-games-2026/)). Roblox paid about $0.013 ($923M over 73.5 billion hours, [2024 report, PDF pp. 199 and 267](https://s27.q4cdn.com/984876518/files/doc_financials/2024/ar/Roblox-2025-Proxy_2024-AR-1-1.pdf)). Fortnite pays about five times more per hour; Roblox has 14 times the hours.

### Gaps
- I found no Epic page saying whether islands can use MegaLights, virtual shadow maps, Substrate or custom Motion Matching.

## 3. Standalone Unreal: what you must build, costs, time and sales odds

### Takeaway
You keep the most control and income, and take on servers, online services, moderation, store releases and finding players. The median Steam game released in 2026 had grossed $1,728 by September.

### Cited Findings

| Roblox includes it | In standalone Unreal |
|---|---|
| Free hosting, storage and payments — [Roblox](https://create.roblox.com/docs/platform) | A dedicated server needs an engine built from source and a C++ project — [Epic, 18 Dec 2026](https://dev.epicgames.com/documentation/unreal-engine/setting-up-dedicated-servers-in-unreal-engine). Rent: $79 a month for 4 virtual cores, or about $0.069 per core-hour plus $0.10/GB — [Edgegap](https://edgegap.com/pricing) |
| Multiplayer by default — [Roblox](https://create.roblox.com/docs/unreal) | "Not entirely automated": you choose what is copied to whom. Adding it late means rewriting "large sections" — [Epic](https://dev.epicgames.com/documentation/unreal-engine/networking-overview-for-unreal-engine) |
| Matchmaking — [Roblox](https://create.roblox.com/docs/matchmaking) | Login, friends, matchmaking, voice and basic anti-cheat are free through Epic Online Services, on any store. You do the integration — [Epic](https://onlineservices.epicgames.com/llms.txt) |
| Chat with filtering and moderation — [Roblox](https://create.roblox.com/docs/chat/in-experience-text-chat) | Epic offers "voice reporting, and moderation tooling" — [Epic](https://onlineservices.epicgames.com/llms.txt). Staffing it is your job `[inference]` |
| Personalised recommendations — [Roblox](https://create.roblox.com/docs/discovery) | You find your own players. Listing a game on Steam costs $100, returned after $1,000 in revenue — [Valve](https://partner.steamgames.com/doc/gettingstarted/appfee) |

- Royalty (licence of 10 December 2026): 5% after a product's first $1M lifetime gross, or 3.5% for eligible "Launch Everywhere with Epic" games. Paid seats start at $10M company revenue — [GamingOnLinux](https://www.gamingonlinux.com/2026/12/epic-games-get-more-generous-with-the-new-unreal-engine-5-9-eula/).
- Stores: Valve takes 30% — [Steam Page Analyzer](https://www.steampageanalyzer.com/blog/median-steam-game-2026). Epic's store takes nothing on the first $1M per game per year, then 12% — [Epic](https://forums.unrealengine.com/t/epic-games-store-updates-revenue-share-keep-100-of-the-first-1m-per-product-per-year/2539084).
- Hosting at scale: Amazon's example shooter with 15,000 average players costs $111,567 a month, about $0.01 per player-hour — [AWS](https://aws.amazon.com/gamelift/servers/pricing/).
- Steam odds: the $1,728 median covers games up to eight months old. Across all games, 60.7% earn under $10,000 and 14.4% pass $100,000 — [GameWorldObserver, 1 Sept 2026](https://gameworldobserver.com/2026/09/01/the-median-revenue-of-games-on-steam-has-been-declining-for-12-consecutive-years). About 1.5% of 2025 releases passed $1M. Another tracker puts the 2025 median at only $249–318 — [Steam Page Analyzer](https://www.steampageanalyzer.com/blog/median-steam-game-2026).
- Time: at best, a solo developer built an online puzzle game in 7 days with Blueprints and retro art — [Epic showcase, Sept 2026](https://forums.unrealengine.com/t/how-a-solo-dev-made-a-blueprint-online-multiplayer-game-with-ue-in-7-days-inside-unreal/2754140). A fuller 2017 account reports 13–16 months; multiplayer "makes everything take 5 times as long" and probably added 3–4 months `[developer]` — [Game Developer](https://www.gamedeveloper.com/design/valuable-but-not-profitable-garden-wars-postmortem). Epic disagrees: planned from the start, it "will not consume much more time" — [Epic](https://dev.epicgames.com/documentation/unreal-engine/networking-overview-for-unreal-engine).

### Inferences
- Server rent is small; engineering and marketing are the real cost.
- On Steam you keep about 70% of gross, and about 65% beyond $1M.

### Gaps
- No reliable average for solo Unreal timelines. Console approval steps were not researched.

## 4. Unity, s&box and Godot: status, fees, and when each is better

### Takeaway
None beats Unreal on looks or Roblox on ready players `[inference]`. Pick Unity for phones and C#, Godot for free and open, s&box for a PC-only sandbox audience.

### Cited Findings
- **Unity** (C#): free under $200,000 yearly revenue or funding; Pro from $2,310 a year per seat — [Unity](https://unity.com/products). Unity 7 is in preview, due "early 2027" — [Unity](https://unity.com/releases/unity-7), with live bounced light shown as a "first look" — [Unity](https://unity.com/blog/unite-seoul-keynote-2026-recap).
- **s&box** (C#, Windows and Linux PCs, from the makers of Garry's Mod): free to play since 15 December 2026; Steam reviews 62% positive — [GamingOnLinux](https://www.gamingonlinux.com/2026/12/s-box-from-facepunch-studios-goes-free-to-play-on-december-15/). It had 4,940 players at 01:05 UTC on 24 December `[data]` — [Steam API](https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=590830). Selling a game outside it is in preview and needs approval from Valve and a licence from Facepunch, but no engine royalty — [s&box](https://sbox.game/dev/doc/exporting.md).
- **Godot 4.8** (December 2026 — [80.lv](https://80.lv/articles/godot-4-8-is-officially-out); GDScript or C#): adds texture streaming and built-in trails — [Godot](https://godotengine.org/releases/4.8/). Free under the MIT licence — [Godot](https://godotengine.org/license/).

### Inferences
- With Unity and Godot you still build or rent the online side; s&box's own platform is a partial exception.

### Gaps
- I did not compare their physics engines or measure their visuals.

## 5. Side by side, and the case for not using Roblox

### Takeaway
Roblox wins on speed, reach and networked physics. It loses on looks, income share, audience age and ownership.

### Cited Findings

| Question | Roblox | UEFN | Standalone Unreal | Unity / s&box / Godot |
|---|---|---|---|---|
| Visual ceiling | Lowest. Even showcase shooter FRONTLINES has "a way to go" to match big-budget games — [Naavik](https://naavik.co/deep-dives/the-state-of-ugc-games-2026/). Roblox Reality, AI that repaints frames photorealistically: `EARLY ACCESS` since 16 Dec 2026 for some US players — [Roblox](https://about.roblox.com/newsroom/2026/12/inside-roblox-realitys-first-player-preview) | High on PC and console; hand-tuned fallback on weak devices | Highest | Below Unreal `[inference]` |
| Physics | Built into every part — [docs](https://create.roblox.com/docs/unreal). Server Authority (server decides, device predicts and corrects): `OPT-IN` since 9 July 2026 — [Roblox](https://devforum.roblox.com/t/4727993) | `OPT-IN` Beta, no vehicles | Everything; networked version needs C++ | Yours to choose |
| Multiplayer effort `[inference]` | Lowest | Low; Epic hosts | Highest | High; s&box lower |
| Audience | 138M daily in Q3 2026, down 9% on the year. Age-checked users: 34% under 13, 37% 13–17, 29% 18+ — [Roblox](https://s27.q4cdn.com/984876518/files/content_files/Q3-2026-Earnings-Shareholder-Letter.pdf) | 75M+ monthly; historically competitive males aged 13–25 — [Naavik](https://naavik.co/deep-dives/the-state-of-ugc-games-2026/) | None until you find it | None; s&box has thousands |
| Income kept | 24% of player spending in Q3 2026 — [Roblox](https://s27.q4cdn.com/984876518/files/content_files/Q3-2026-Earnings-Shareholder-Letter.pdf). $0.0038 per Robux, or $0.0054 from US adults — [docs](https://create.roblox.com/docs/production/monetization/developer-exchange) | About 74%, falling to 37% on 1 Feb 2027, plus the pool | About 65–70% on Steam | About 70% on Steam |
| Solo feasibility `[inference]` | Good | Good | Hard online, fair offline | Fair |
| Languages | Luau; TypeScript through the community compiler [roblox-ts](https://github.com/roblox-ts/roblox-ts) | Verse | C++ and Blueprints; Verse in UE6 | C# / C# / GDScript or C# |
| Editor runs on | Windows, Mac — [docs](https://create.roblox.com/docs/studio/setup) | Windows | Windows, Mac, Linux | Not checked |
| First playable multiplayer build | One day in one test (section 7) | Over a day in the same test | 7 days at best; months in the 2017 account (section 3) | No evidence found |
| Devices | Phone, PC, console, VR. Chrome: public beta rolling out since 1 Dec 2026 — [Roblox](https://devforum.roblox.com/t/5011667) | All Fortnite devices, required | What you port; web is experimental | Broad / PC only / broad |
| Lock-in | High. Even the planned standalone apps are "100% Roblox" inside — [keynote, 01:52:08](https://www.youtube.com/watch?v=3a2RbLOAl4A) | Medium: you own your content, not Epic's assets — [terms](https://legal.epicgames.com/epicgames/uefn) | Low, but UE6 breaks UE5 gameplay code | Low / medium / none |
- Realistic shooters can find an audience on Roblox, but looks alone do not bring one. At 01:16–01:18 UTC on 24 December 2026 `[data]`: TTK (realistic) had 2,818 players and 97.9M visits since April; FRONTLINES 219 and 214M visits since 2020; the simple sniper arena One Tap 19,493 and 776M visits since December 2025 — [Roblox API](https://games.roblox.com/v1/games?universeIds=10746828442,2132866904,10090256806,9294074907).
- Drifters, an early-access shooter from a Bungie co-founder's studio, had 4 players and 69,407 visits since August (same source; studio — [WN Hub](https://wnhub.io/news/other/item-52452)). That is one snapshot: a warning, not a verdict.
- Roblox expects Q4 2026 bookings (player spending) to fall 10–15% on the year — [Roblox](https://s27.q4cdn.com/984876518/files/content_files/Q3-2026-Earnings-Shareholder-Letter.pdf).

### Inferences
- **Do not use Roblox if** the photoreal environment is the point, the players are adults on PC or console, you want to own and sell the game, or a quarter of spending is too little. Use standalone Unreal, starting with a single-player or small co-op game.
- **Use Roblox if** the point is a physics game people play together within weeks, on phones too, with no server bill.
- **Use UEFN if** you want the look and the audience, have a Windows PC, and need little physics.

### Gaps
- No measured study of time to a first multiplayer build; those cells rest on single accounts.

## 6. Which skills and assets carry over between Roblox and Unreal?

### Takeaway
Models, textures and design knowledge move in both directions. Gameplay code does not.

### Cited Findings
- GLB and OBJ import into Roblox Studio — [docs](https://create.roblox.com/docs/studio/importer) and UEFN — [Epic](https://dev.epicgames.com/documentation/fortnite/importing-assets-in-unreal-editor-for-fortnite). Unreal imports GLB — [Epic](https://dev.epicgames.com/documentation/unreal-engine/importing-assets-using-interchange-in-unreal-engine).
- Out of Roblox: glTF export, in beta since 28 August 2025, covers assets you own, not Creator Store items — [Roblox](https://devforum.roblox.com/t/3905928). A rebuilt OBJ exporter is `STUDIO BETA` (15 December 2026); early replies report wrong colours and a stalled export — [Roblox](https://devforum.roblox.com/t/5033771).
- Unreal to UEFN: a migration tool copies assets, never to an older version. Some types are unsupported, and meshes should stay under 20,000 vertices — [Epic](https://dev.epicgames.com/documentation/fortnite/migrating-assets-from-unreal-engine-to-unreal-editor-for-fortnite).
- Roblox's guide for Unreal users: Luau instead of C++, no built-in visual scripting, "studs" instead of metres, and packages in place of Blueprint classes — [Roblox](https://create.roblox.com/docs/unreal).
- `ROADMAP`: Roblox Everywhere will publish Roblox games as standalone apps, starting with selected top games in the first half of 2027. The Universal Player aims to import existing console, PC and mobile games into Roblox with AI; no date — [Roblox letter](https://s27.q4cdn.com/984876518/files/content_files/Q3-2026-Earnings-Shareholder-Letter.pdf).
- AI coding assistants can control all three editors through an official MCP server — [Roblox](https://create.roblox.com/docs/studio/mcp), [UEFN](https://dev.epicgames.com/documentation/fortnite/43-00-fortnite-ecosystem-updates-and-release-notes), [Unreal, experimental](https://forums.unrealengine.com/t/unreal-engine-5-9-released/2880274).

### Inferences
- **Carries over:** Blender work, server-versus-client thinking, prediction, level design, working to a budget.
- **Does not:** Luau scripts, physics tuning, saved data, shop set-up, and (into UE6) Blueprints.
- Roblox first is the cheaper way to learn multiplayer design. Moving art down from Unreal means rebuilding detail levels and lighting.

### Gaps
- I found no published account of one game ported from Roblox to Unreal or back.

## 7. What do developers who used both say?

### Takeaway
They agree on the trade: Unreal and UEFN look better, Roblox lets you change and test faster.

### Cited Findings
- Wertandrew spent one day in each, with tools new to him and AI help. Roblox gave a working card-shop game with "minimal art"; UEFN gave no prototype. Yet "I just want to build stuff in UEFN cause it looks so much nicer", and he found accurate level design hard in Roblox `[developer]` — [Epic forum, 25 May 2026](https://forums.unrealengine.com/t/roblox-vs-uefn-tools-a-gamejam-study/2724355).
- Alex Seropian, Bungie co-founder, on coming from Unreal: iteration is "like instant here", but teamwork tools need work `[developer]` — [RDC 2026, 00:28:36](https://www.youtube.com/watch?v=vumAuOqSmNA). A core team of five took Drifters to early access in about five months — [WN Hub](https://wnhub.io/news/other/item-52452).
- A second studio head on that panel: four years on an Unreal game, under nine months on Roblox from "what the hell is Roblox Studio" to live — [same talk, 00:29:36](https://www.youtube.com/watch?v=vumAuOqSmNA).
- UEFN complaint: "editing a single number results in a 15- to 20-minute push" `[developer]` — [Epic forum, 6 Mar 2026](https://forums.unrealengine.com/t/user-experience-flaws-in-uefn/2704223).
- UEFN physics is "nothing like UE", says one developer; another finds it "smooth enough", but only with cubes and spheres in single-player — [Epic forum, Sept 2025](https://forums.unrealengine.com/t/why-is-uefn-physics-so-poor-compared-to-ue-physics/2659818).

### Inferences
- Every account that mentions speed favours Roblox, but the sample is tiny and Roblox invited two of the speakers.

### Gaps
- No developer compared Roblox's and Unreal's physics in detail.

## Could not verify
- Which newer rendering features islands may use (section 2).
- Fortnite's normal daily player count. I found only monthly users and event peaks.
- Steam medians: trackers disagree by 7 to 11 times — [Steam Page Analyzer](https://www.steampageanalyzer.com/blog/median-steam-game-2026).
- Whether Roblox Everywhere keeps its date: Roblox said "Late 2026" in [September](https://devforum.roblox.com/t/4865880), then the first half of 2027 in its [Q3 letter](https://s27.q4cdn.com/984876518/files/content_files/Q3-2026-Earnings-Shareholder-Letter.pdf).

## What surprised me
- For networked physics, Roblox is ahead of Epic's own creator platform. Roblox offers prediction and rollback to every game; UEFN turns its new prediction off when physics is on.
- Epic will drop Blueprints from UE6 five months after promising they would carry over.
- Roblox's daily users fell year on year for the first time — [GGRecon](https://www.ggrecon.com/articles/roblox-daily-players-fall-q3-2026/), though they rose 12% on the previous quarter.
