# Performance and device limits on Roblox

State on 2026-12-23. Status words: `LIVE` (published games can use it), `OPT-IN` (same, but you turn it on), `EARLY ACCESS` and `ROADMAP` (not usable yet). Tags say who is speaking: `[official]` is Roblox about itself, then `[developer]`, `[data]` and `[inference]` (mine).

Terms: the **client** is the player's device. An **instance** is any object in the scene tree, like an Object3D in Three.js. A **stud** is 28 cm. A **draw call** is one drawing command to the graphics chip (GPU). An **LOD** is a simpler copy of a model used at a distance. **Quality level** is the graphics setting: 1–10 for the player, 1–21 inside the engine. On Automatic, the engine lowers it to hold the frame rate.

## 1. What do players play on, and how weak are the common phones?

### Takeaway
Five of every six daily players are on a phone or tablet. Design first for an Android phone with 2 to 4 GB of memory. Computers and consoles decide how good the best version can look.

### Cited Findings
- Daily players in 2025: mobile 83%, desktop 14%, console 3%, of 127 million. In 2024: 80%, 17% and 3% of 82.9 million. "Mobile" includes tablets. [official, chart, filed 2026-02-11] — [2025 report, PDF p. 103](https://s27.q4cdn.com/984876518/files/doc_financials/2025/ar/Roblox-2025-Annual-Report-and-2026-Proxy-Statement_Bookmarked.pdf), [2024 report, PDF p. 199](https://s27.q4cdn.com/984876518/files/doc_financials/2024/ar/Roblox-2025-Proxy_2024-AR-1-1.pdf)
- Android is roughly 65% of a typical game's players. Of those, about 60% have 2–4 GB of memory, 35% have 4–8 GB and 5% have more. Roblox says these "aren't exact figures". [official, 2026-06-16] — [Hardware guide](https://create.roblox.com/docs/videos/hardware-testing-guide)
- Roblox suggests testing on phones like the Infinix Smart 9, Moto G05 and Oppo A18. [official, read 2026-12-23] — [Docs](https://create.roblox.com/docs/performance-optimization/test-on-hardware)
- Roblox's own high-fidelity showcase, Beyond the Dark, ran at 10–20 FPS at maximum settings on a Galaxy S8 (2017). A strong laptop held 60. Its developers "explicitly recommend against running it on mobile devices". [official, 2026-06-16] — [Hardware guide, from 3:29](https://www.youtube.com/watch?v=m6zSJpk6neU&t=209s)
- Phones can slow by up to 40% as they heat up. An iPhone 13 mini was drawing at 1218×562, about a quarter of its screen's pixels. [official, 2026-06-16] — [Hardware guide, from 5:53](https://www.youtube.com/watch?v=m6zSJpk6neU&t=353s)
- Apple's store carried 29% of 2025 revenue and Google's 15%. Phone players also pay elsewhere, so their full share is unknown. [official] — [2025 report](https://s27.q4cdn.com/984876518/files/doc_financials/2025/ar/Roblox-2025-Annual-Report-and-2026-Proxy-Statement_Bookmarked.pdf)
- **Contradiction:** GameAnalytics found 44% used both PC and mobile, 41% only PC and 12% only mobile, across 17,000+ games from August 2025 to July 2026. It counts every device used in the period, while Roblox counts daily players. [data, second-hand, 2026-09-25] — [Summary](https://gamedevreports.substack.com/p/gameanalytics-key-roblox-and-roblox)
- Newzoo counted 4.05 billion hours on PC, PlayStation and Xbox in the first half of 2026 (37 markets, without China and India). [data, second-hand, 2026-10-26] — [Summary](https://gamedevreports.substack.com/p/newzoo-and-geeiq-the-roblox-audience). Roblox's total was about 60 billion. — [Q1](https://s27.q4cdn.com/984876518/files/doc_financials/2026/q1/Q1-2026-Earnings-Shareholder-Letter.pdf), [Q2](https://s27.q4cdn.com/984876518/files/doc_financials/2026/q2/Roblox-Q2-2026-Earnings-Shareholder-Letter.pdf)

### Inferences
- About 39% of a typical game's players (65% × 60%) are on a 2–4 GB Android device.
- PC and console are about 7% of play hours, probably more, since many countries are left out.

### Gaps
- Not published: phone versus tablet, iOS versus Android across the platform, VR, web, and hours or spending by device.

## 2. What are the budgets?

### Takeaway
Roblox publishes no single budget sheet. To run on a 2 GB phone, the best-sourced limits are under 1.3 GB of memory, 500 draw calls, 500,000 triangles, 50 KB/s of incoming data and 16.7 ms per frame. Memory comes first, because running out closes the game.

### Cited Findings

| What | Number | Applies to | Source, date |
|---|---|---|---|
| Frame time | 16.7 ms for 60 FPS; client CPU under 16 ms | All. Capped at 60 by default, up to 240 on Windows | [official] [Docs](https://create.roblox.com/docs/performance-optimization/identify), 2026-12-23; [CPU chart](https://devforum.roblox.com/t/4737435), 2026-07-14 |
| Frame time in VR | At least 72 FPS (13.9 ms) | Meta Quest | [official] [Docs](https://create.roblox.com/docs/production/publishing/vr-guidelines), 2026-12-23 |
| Draw calls and triangles in view | 500 and 500,000 for 60 FPS at quality 10 | "90%+" of phones and tablets | [developer, later Roblox staff] [McNeill](https://devforum.roblox.com/t/3127146), 2024-08-20; today's docs still link to it |
| Same | Under 1,000 and 1,000,000 | An example device, not a rule | [official] [Docs](https://create.roblox.com/docs/performance-optimization/design), 2026-12-23 |
| Triangles in one mesh | 20,000, hard limit | All | [official] [Docs](https://create.roblox.com/docs/art/modeling/specifications), 2026-12-23 |
| Memory, whole app | Under 1.3 GB; crashes climb past 1.4 GB | 2 GB phones | [McNeill](https://devforum.roblox.com/t/3127146), 2024-08; [official] [RDC talk, 4:06](https://www.youtube.com/watch?v=rwLEnBtXr30&t=246s), 2025-09 |
| Memory, your content | About 600 MB | "Low-end devices" | [official] [Same talk, 16:16](https://www.youtube.com/watch?v=rwLEnBtXr30&t=976s), 2025-09 |
| Memory in a browser | 2 GB cap | Chrome | [official] [Staff reply](https://devforum.roblox.com/t/5011667/75), 2026-12-03 |
| Texture memory | 36 MB, up from 24 before texture streaming | One game on a 2 GB Amazon device | [official] [RDC talk, 15:15](https://www.youtube.com/watch?v=OToDz3Ghpjo&t=915s), 2026-09 |
| Texture size | 512×512 or less for most, under 256×256 for minor ones | All | [official] [Docs](https://create.roblox.com/docs/performance-optimization/improve), 2026-12-23 |
| Instances sent to the client | Up to 150,000 for a 15 s load, about 500 bytes each | Average connection | [official] [RDC talk, 6:04–21:15](https://www.youtube.com/watch?v=3gnK649VNbY&t=364s), 2026-09 |
| Parts | About 75,000 | Phones | [developer] [Guide](https://devforum.roblox.com/t/3358345), 2025-12-12 |
| Moving physics objects | 40–60 connected groups of parts, at 0.4–0.9 KB/s each | Each client | [McNeill](https://devforum.roblox.com/t/3127146), 2024-08 |
| Incoming network data | Under 50 KB/s; physics updates slow above 40 | Each client | [McNeill](https://devforum.roblox.com/t/3127146), 2024-08; [official] [repeated at RDC, 37:30](https://www.youtube.com/watch?v=rwLEnBtXr30&t=2250s), 2025-09 |
| Script messages (remote events) | About 500 per second, shared by type | Each client | [official] [Docs](https://create.roblox.com/docs/reference/engine/classes/RemoteEvent), 2026-12-23 |
| Shadows | Switched off below quality level 4 | Weak devices | [official] [Docs](https://create.roblox.com/docs/performance-optimization/improve), 2026-12-23 |
| Crash rate | Investigate above 2–3% | All | [official] [Docs](https://create.roblox.com/docs/performance-optimization/identify), 2026-12-23 |
| Server memory | 6.25 GiB + 100 MiB per player at peak; stay under half | Servers | [official] [Docs](https://create.roblox.com/docs/performance-optimization/identify), 2026-12-23 |
| Lights, awake physics parts, script time, transparency | **No number found** | | See Gaps |

- Draw-call limits are loosening. Roblox engineers called the community's numbers "a bit obsolete" and said "always choose memory first", because "running out of memory is fatal". [official, 2026-09] — [RDC talk, 27:24–28:25](https://www.youtube.com/watch?v=OToDz3Ghpjo&t=1644s)
- McNeill gave the map 300,000 triangles and 300 draw calls, and players and effects 200,000 and 200. Critics replied that terrain alone can exceed that. [developer, 2024-08] — [Post and replies](https://devforum.roblox.com/t/3127146)
- **Contradiction:** one developer guide allows 80 KB/s of network data, not 50. [developer, 2026-05-10] — [Guide](https://devforum.roblox.com/t/4629258)

### Inferences
- Start from 500 draw calls and 500,000 triangles. Loosen them only when a real phone shows room.
- A model exported as one large mesh breaks the 20,000-triangle limit. Export many small meshes that repeat the same shapes and materials.

### Gaps
- The docs say to set budgets "early" for lights, physics and script time, but give no numbers. — [Docs](https://create.roblox.com/docs/onboarding/developers)

## 3. Which tools find problems, and in what order?

### Takeaway
Write a budget, check it daily in the editor, measure on a cheap phone, then watch live players. The editor's simulator covers "graphics quality and memory only, not CPU or GPU speed", so it cannot replace the phone.

### Cited Findings
1. **Before building, write the budget.** Otherwise "the only way you can fix performance problems is by going back and redoing existing work". [developer, 2024-08] — [McNeill](https://devforum.roblox.com/t/3127146)
2. **Daily, in Studio (the editor).** Render stats (Shift+F2) show draw calls and triangles. — [Docs](https://create.roblox.com/docs/performance-optimization/design). Scene Analysis, `LIVE` 2026-07-10, shows what uses memory and triangles. — [Post](https://devforum.roblox.com/t/4620678). Performance Simulator, `LIVE` 2026-11-06: pick a 2 or 3 GB phone with High background load. Its memory test needs instance streaming on. — [Post](https://devforum.roblox.com/t/4979313) [official]
3. **Often, on a 2–4 GB Android phone,** for 10–15 minutes so it heats up. Fix the quality level by hand, or the automatic setting hides your gains. [official] — [Hardware guide](https://create.roblox.com/docs/videos/hardware-testing-guide)
4. **MicroProfiler, from that phone.** It records what each frame spent time on. Orange frames point to scripts, physics or animation, blue to rendering, red to waiting on the GPU. You can compare two recordings. [official, `LIVE`] — [Docs](https://create.roblox.com/docs/performance-optimization/microprofiler)
5. **After launch, the performance dashboard** (100+ daily players). Split crashes, memory and frame rate by device memory. — [Post](https://devforum.roblox.com/t/4115841). The client CPU chart, `LIVE` 2026-07-14, separates scripts, networking, physics, animation and other. — [Post](https://devforum.roblox.com/t/4737435) [official]
6. **Alerts,** `LIVE` 2026-07-30: up to 20 per game, with webhooks. [official] — [Post](https://devforum.roblox.com/t/4703283)
7. **Observability,** `LIVE` 2026-12-07: one player's session with device, frame rate, memory and logs. [official] — [Post](https://devforum.roblox.com/t/5022158)
8. **LibMP, the MicroProfiler API,** `LIVE` in all games since October 2026: record inside real sessions. It uses extra memory, so run it on a share of them. [official] — [Post](https://devforum.roblox.com/t/4703136). Recordings beside the session logs are `ROADMAP`, early 2027. — [Post](https://devforum.roblox.com/t/5022158)

- The order combines three Roblox talks: [2025, 29:26](https://www.youtube.com/watch?v=rwLEnBtXr30&t=1766s), [2026, 8:07](https://www.youtube.com/watch?v=3gnK649VNbY&t=487s) and [2026, 16:14](https://www.youtube.com/watch?v=bVU69VImiEc&t=974s).
- Trap: on 2025-12-04 Roblox switched off memory readings by category on most Android devices, so they return 0. I found no later status. Check `Stats.MemoryTrackingEnabled` first. [official] — [Post](https://devforum.roblox.com/t/3986299), [Docs](https://create.roblox.com/docs/reference/engine/classes/Stats)

### Inferences
- When the phone test fails, fix memory first. Then fix whichever is longer, script time or drawing time.

### Gaps
- I found no dashboard chart of GPU time from live players.

## 4. Which features save the most?

### Takeaway
Texture streaming and occlusion culling work without any effort. Instance streaming with SLIM gave the largest measured cut, but SLIM and mesh streaming are still opt-in and have open complaints.

### Cited Findings

| Feature | Status, date | Measured gain | Against |
|---|---|---|---|
| Instance streaming: sends only nearby objects | `LIVE`, [on by default](https://create.roblox.com/docs/workspace/streaming) in new places | With SLIM, one scene: 159,745 → 92,536 instances, 20M → 3.35M triangles, 2,402 → 1,454 draw calls. [Roblox, 2025-12-05](https://about.roblox.com/newsroom/2025/12/introducing-roblox-slim-scalable-lightweight-interactive-models) | No figure for streaming alone. Scripts must handle missing objects |
| SLIM: merged models with LODs, built in the cloud | `OPT-IN`, [client beta](https://devforum.roblox.com/t/4034709) since 2025-10-30 | Far crowd of avatars: 2.64M → 173,000 triangles, 59,318 → 4,300 instances. [Post, 2026-05-12](https://devforum.roblox.com/t/4632702) | World models must be static. Draw calls rose for some; staff say a fix shipped the week of 2026-12-15 and needs republishing. [Reply](https://devforum.roblox.com/t/4034709/193) |
| Texture streaming | `LIVE`, automatic, 2025-12-12 | One template: texture memory 280 → 155 MB, download 236 → 110 MB, final sharpness after 9.9 s, not 20.6. [Post](https://devforum.roblox.com/t/4144855) | No opt-out per texture |
| Mesh streaming and better LODs | `OPT-IN` since 2026-04-27. It was due to become the default in July 2026; the post still says opt-in | One template: 1.08M → 403,000 triangles. [Post](https://devforum.roblox.com/t/4601232). One scene on a Galaxy S20: GPU 12.5 → under 6 ms. [RDC, 22:20](https://www.youtube.com/watch?v=OToDz3Ghpjo&t=1340s) | No skinned (animated) meshes. Developers report stutter and meshes stuck at low detail |
| Occlusion culling: skips hidden objects | `LIVE`, automatic. Windows 2024-12-10, Android 2025-01-27, terrain 2025-06-23 | One game on Android: median frame time about 28% better. [Post](https://devforum.roblox.com/t/3300953) | Suits interiors and cities; "won't help much for arena scenes". Avatars and shadows are not culled |
| Instancing: copies of one mesh and material share a draw call | `LIVE`, automatic | 8 towers: 8 → 1 draw call. [Tutorial](https://create.roblox.com/docs/tutorials/curriculums/environmental-art/optimize-your-experience) | A different material breaks the group |
| 500-stud minimum view distance | `LIVE`, automatic, 2026-11-05 | 500 studs at the lowest quality, up from 200. [Post](https://devforum.roblox.com/t/4977292) | Better picture, not faster; Roblox says speed is unchanged |
| Native code generation: scripts compiled to machine code | `OPT-IN` per script. Servers, and clients [on Android only](https://create.roblox.com/docs/luau/native-code-gen) | None official. One developer test: 600 → 423 ms. [Post, 2026-01-11](https://devforum.roblox.com/t/4247690) | Costs memory and start-up time |
| Parallel Luau: scripts on several CPU cores | `LIVE` since [2022-06-16](https://devforum.roblox.com/t/1836187) | None official | Scripts [cannot change objects](https://create.roblox.com/docs/scripting/multithreading) while parallel |

- Two smaller items: animating distant characters less often cut animation CPU by 25–30% in crowds, `LIVE` 2026-04-29. — [Post](https://devforum.roblox.com/t/4568218). Terrain memory savings launched 2026-10-22 were rolled back; `ROADMAP`, early January 2027. — [Post](https://devforum.roblox.com/t/4950620) [official]

### Inferences
- Suggested order: reuse meshes and materials, turn on instance streaming, use SLIM for distant scenery, place walls that hide things, then test mesh streaming. Use native or parallel code only when a recording shows script time is the problem.

### Gaps
- No independent test of SLIM since the December fix.

## 5. Real before-and-after cases

### Takeaway
The biggest wins came from removing content nobody saw or needed, not from clever code.

### Cited Findings
- **Grow a Garden (2025):** crashes jumped from 3–4% to 45% ten hours before a record event. Extra data had been saved by accident on tens of thousands of parts. Testing on old devices exposed it. A coconut with 12,000 triangles, used hundreds of times, became a plain ball (about 432). [official] — [RDC talk, 16:16–18:18](https://www.youtube.com/watch?v=rwLEnBtXr30&t=976s)
- **Dead Rails (2025):** freezing zombies that were out of range cut server CPU "by about half". Another 400 parts never came to rest, because items were placed slightly inside tables. [official] — [Same talk, 9:10–12:12](https://www.youtube.com/watch?v=rwLEnBtXr30&t=550s)
- **A Sesame Street game (2026):** texture streaming cut texture memory from 100 to 45 MB and looked sharper. **Driving Empire (2026):** mesh streaming cut one scene to a third of its triangles at the lowest quality and a fifth at the highest. [official] — [RDC talk, 15:15 and 21:19](https://www.youtube.com/watch?v=OToDz3Ghpjo&t=915s)
- **A demo game (2026):** removing hidden zones from the client cut 31,000 instances to about 15,000. [official] — [RDC talk, 16:13](https://www.youtube.com/watch?v=3gnK649VNbY&t=973s)
- **MotoRush (2026):** after cutting players per server from 14 to 9, crashes dropped "significantly". The lag "didn't really show up in average frame rate stats". [developer, no exact figures] — [Thread](https://devforum.roblox.com/t/4514503)

### Inferences
- Averages hide weak phones. Always split charts by device memory.

### Gaps
- Roblox staff told most of these on stage, with one measurement each.

## 6. Does performance keep players or earn money?

### Takeaway
One strong measurement exists: texture streaming cut out-of-memory crashes by 11% and raised play time by 1.9% across Roblox. I found no published figure in money.

### Cited Findings
- "We were able to reduce out of memory crashes across the entire platform by 11%, and it increased overall play time by 1.9%", or over 6 million extra hours a day. [official, 2026-09] — [RDC keynote, 46:16](https://www.youtube.com/watch?v=3a2RbLOAl4A&t=2776s)
- Docs say fast games "often have higher user engagement, better user retention, and make more money". Roblox also said the potential gains in play time and "monetization" from saving memory are largest on Android. Neither gives numbers. [official] — [Docs](https://create.roblox.com/docs/performance-optimization), [Post, 2025-12-08](https://devforum.roblox.com/t/3986299)
- Roblox's talk on game discovery says ranking follows long-term retention and spending. It never mentions crashes or frame rate. [official, 2026-09] — [RDC talk](https://www.youtube.com/watch?v=bkRZeTZAvLw)
- **Evidence against:** Fashion Stars saw 10–15% crashes on Android, about 2% on iOS and almost none on PC and console. Cutting memory to 1.21 GB brought "no obvious drop". [developer, 2024-10-25] — [Thread](https://devforum.roblox.com/t/3227626)
- Roblox changed how it counts Android crashes on 2025-11-04, so older rates do not compare. [official] — [Post](https://devforum.roblox.com/t/4053071)

### Inferences
- Performance affects ranking indirectly, through how long people stay.

### Gaps
- No study links frame rate to retention or spending for a single game.

## 7. What do cloud, web, TV and console change?

### Takeaway
None of them raises the floor. The browser and TVs add weak targets that you cannot refuse, and Cloud Play is a small test.

### Cited Findings
- **Stated goal:** one game should run "at high performance on low-end 2 gigabyte Android" and also "blossom into high res on a PC or console". [official, CEO, 2026-02-05] — [Earnings call](https://s27.q4cdn.com/984876518/files/doc_financials/2025/q4/Roblox-Q4-and-Full-Year-2025-Financial-Results_Transcript.pdf)
- **Web Play:** `LIVE` as a public beta, rolling out since 2026-12-01, in Chrome on Windows, Mac and Android. No iOS and no opt-out. The weakest supported phones are around the Redmi A5 and Galaxy A15 5G. [official] One developer saw about 2 FPS on Automatic but 60–90 on the lowest manual setting. [developer] — [Post and replies](https://devforum.roblox.com/t/5011667)
- **Smart TVs:** `LIVE`, rolling out since May 2026, on 1080p sets with at least 1.5 GB of memory and 4K sets with at least 2 GB. No opt-out at launch. — [Post](https://devforum.roblox.com/t/4582709). Android TV has 100,000 daily players, and nearly 88% use only the remote. — [Docs](https://create.roblox.com/docs/creator-programs/android-tv-pilot) [official]
- **Cloud Play:** a small random test since 2026-12-10, for some paying North American subscribers on certain Android devices. It "may not be released in its current form or at all", and developers cannot join. [official] — [Post](https://devforum.roblox.com/t/5026467)
- **Roblox Reality,** an AI model in the cloud that repaints the picture: `EARLY ACCESS` since 2026-12-16 for some US subscribers. [official] — [Roblox](https://about.roblox.com/newsroom/2026/12/inside-roblox-realitys-first-player-preview)
- **Consoles:** Xbox has 8–16 GB, PS4 8 GB and PS5 16 GB, well above the phones. [official] — [Simulator tiers](https://devforum.roblox.com/t/4979313)

### Inferences
- The lowest device worth designing for is still a 2 GB Android phone. Some TVs have less, but few people play on them. The browser's 2 GB cap puts a similar limit on strong laptops.
- Do not count on cloud rendering to rescue a heavy game.

### Gaps
- No date for wider Cloud Play. Staff plan to raise the browser cap by device but gave no date.

## Could not verify
- Players on VR and web, and hours or spending by device.
- Official limits for lights, awake physics parts, script time and transparency.
- Any earnings figure tied to performance, or official speed gains for native and parallel code.
- Exact wording of talks: quotes come from automatic captions.

## What surprised me
- Roblox's own showcase of high-end graphics is not meant for phones, where 83% of daily players are.
- One developer cut crashes by allowing fewer players per server. Roblox staff's guess is that each extra player adds memory.
- Mesh streaming missed its July 2026 default and is still opt-in.
- Two sources give opposite pictures: 83% mobile by daily players, 12% mobile-only by devices used.
