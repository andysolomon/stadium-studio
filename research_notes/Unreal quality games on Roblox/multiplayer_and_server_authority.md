# Multiplayer and Server Authority

State of things on 2026-12-23, when all docs were read. LIVE means published games can use it now; OPT-IN means they must turn it on. Player counts tagged [data] come from Roblox's public API, read at 01:08 to 01:13 UTC on 2026-12-24.

## What are the networking approaches, and how do they compare?

### Takeaway
There are three: Roblox's default (network ownership), the new Server Authority mode, and prediction code you write yourself. The default feels instant but is easy to cheat. Server Authority is fair, but it costs CPU, bandwidth and a rewrite of custom gameplay.

### Cited Findings
- **Network ownership** (LIVE, the default): the engine hands each loose part to a nearby player's device, which simulates it with no delay and saves the server the work. A server script can reassign a part with `SetNetworkOwner`, for example a car to its driver. [official] [Docs](https://create.roblox.com/docs/physics/network-ownership)
- Under the default you see other players slightly in the past, so collisions "often involve lag and jitter". [official, 2026-05-08] [Staff post](https://devforum.roblox.com/t/4624565)
- Server ownership without prediction feels bad: at 200 ms ping, about half a second passes between key press and movement. [official, Sept 2025] [Talk, 00:16](https://www.youtube.com/watch?v=V7MKrGggOOA)
- **Server Authority** (OPT-IN, released 2026-07-09): the server runs the whole simulation. Each client predicts its own result at once and compares it with the server's. On a mismatch it returns to the server's state and re-simulates up to the present. [official] [Docs](https://create.roblox.com/docs/projects/server-authority)
- It allows something new: several players smoothly pushing one object "is not possible in legacy roblox". [official, 2026-07-10] [Staff reply](https://devforum.roblox.com/t/4727993/55)
- It is not a general upgrade. Staff say the default is "guaranteed to be more responsive", especially on weak connections and devices, and that Server Authority will not be forced on games. [official, 2026-06-11] [Staff reply](https://devforum.roblox.com/t/4606949/196)
- **Your own prediction code**: Chickynoid is the best-known library. Its author now says it "should not be used by anyone" because Roblox was building its own. [developer] [Thread](https://devforum.roblox.com/t/1660558) Its last commit was 2024-05-27 [data], and its characters cannot push, pull or ride physics parts. [GitHub](https://github.com/easy-games/chickynoid)
- Reports of the effort vary. One developer moved a custom character to Server Authority "in only a few days". [developer, 2026-07-04] [Reply](https://devforum.roblox.com/t/4712758/20) Another needed two attempts to port a sports game. [developer, 2026-08-05] [Reply](https://devforum.roblox.com/t/4728153/9)

### Inferences
- Effort, from least to most: the default (then endless anti-cheat work), Server Authority with standard characters (one setting), Server Authority with custom vehicles or combat (a rewrite), your own code (a rewrite that also gives up engine physics).
- The choice is made per place (one map with its own servers), not per object. A lobby can use the default while matches use Server Authority.

### Gaps
- I found no published side-by-side test of how the three feel.

## What is the exact state of Server Authority?

### Takeaway
It is released and usable, but young. The published evidence stops at about 12 players per server. Phones, high ping and larger servers are the risks, and Roblox gives no player limit.

### Cited Findings
**Status and rules**
- EARLY ACCESS [2025-10-07](https://devforum.roblox.com/t/3983188), STUDIO BETA [2025-12-09](https://devforum.roblox.com/t/4139157), publishable beta [2026-04-30](https://devforum.roblox.com/t/4606949), full release [2026-07-09](https://devforum.roblox.com/t/4727993), improved [2026-12-16](https://devforum.roblox.com/t/5035614). [official]
- Setting `Workspace.AuthorityMode` to `Server` also turns on five other systems, including a new replication system, a fixed simulation step, and streaming (clients load only the nearby world). [official] [Docs](https://create.roblox.com/docs/projects/server-authority)
- Gameplay code must run identically on both sides, inside `RunService:BindToSimulation` (60 Hz by default). State must live in input actions, synced properties or attributes (typed key-value pairs on an object). Plain Luau variables are not rolled back, though the `RunService.Rollback` event lets you rewind them yourself. [official] [Docs](https://create.roblox.com/docs/projects/server-authority), [API](https://create.roblox.com/docs/reference/engine/classes/RunService)
- Predicted automatically: your character, and whole connected assemblies within a radius that shrinks on slow devices. Other players are not predicted. You can override this per object. [official] [Docs](https://create.roblox.com/docs/projects/server-authority/techniques)

**Cost and delay**
- A correction at 100 ms latency costs 6.25 times the normal simulation work. [official, 2026-05-08] [Staff post](https://devforum.roblox.com/t/4624565) Everything predicted is re-simulated, not only the object that was wrong. [official, 2026-05-11] [Staff reply](https://devforum.roblox.com/t/4624565/50)
- One developer measured 15 to 31 ms per rollback on a Ryzen 9 5900X when a vehicle hit 30 characters. No staff had replied when read. [developer, 2026-10-22] [Bug report](https://devforum.roblox.com/t/4949968)
- Your own actions normally show at once. If a device cannot re-simulate fast enough, the engine delays its input instead. [official, 2026-12-16] [Announcement](https://devforum.roblox.com/t/5035614) Most players have 100 to 300 ms of latency. [official] [Docs](https://create.roblox.com/docs/projects/client-server)
- The December update (LIVE) corrected an estimate that had added too much input delay on maps with many parts. [official] [Staff reply](https://devforum.roblox.com/t/5035614/8) Roblox gave no percentages. One developer measured about 6 frames less prediction. [developer, 2026-12-17] [Reply](https://devforum.roblox.com/t/5035614/38)

**Limits**
- Players: "20 or lower" for colliding cars, "probably" more for characters alone. [official, 2026-04-30] [Staff reply](https://devforum.roblox.com/t/4606949/13) Developers asked for a current figure on 2026-12-17 and 12-21 and had no staff answer when read. [Thread](https://devforum.roblox.com/t/5035614/43)
- Synced attributes: 64 per object, with names and strings up to 50 characters. `Destroy()` is not allowed inside the simulation. VR hand gestures do not work. [official] [Docs](https://create.roblox.com/docs/projects/server-authority) Animations are capped at 8 active tracks per character. [official, 2026-07-09] [Announcement](https://devforum.roblox.com/t/4727993)
- Built-in server rewind for hit detection is ABSENT. Staff promised it "soon" in May 2026, without a date. [official] [Staff post](https://devforum.roblox.com/t/4624565)

**Published games**
- **[Global Anarchy](https://www.roblox.com/games/132640332499066)** (shooter, 12 per server): 44.0 million visits, 206 playing [data]. Roblox names it as an adopter. [official, 2026-09-17] [Keynote, 00:52](https://www.youtube.com/watch?v=53dj7AG3foA) Its developer said the conversion was still in progress. [developer, published 2026-10-12] [Talk, 00:20](https://www.youtube.com/watch?v=9IqNHhYXK0s)
- **[Total Football](https://www.roblox.com/games/72399795227216)** (1v1, 22 simulated footballers): built with it, "generally really good" with occasional one-second desyncs. [developer, 2026-06-01] [Reply](https://devforum.roblox.com/t/4606949/193) It has 7.7 million visits and 5 playing [data], after a recorded high of 1,700 in August. [Tracker](https://rowatcher.com/games/10124222703/total-football)
- **[Soccer Rivals 26](https://www.roblox.com/games/115207468758719)** (12 per server): 14,798 visits, 7 playing [data]. Playable at 180 ms "with some small delay and jitter"; adding 11 AI players cost too much. [developer, 2026-12-04] [Reply](https://devforum.roblox.com/t/4624565/167)

**Evidence against**
- A 12-player shooter reported hitches and missed shots with it on, and a much better test with it off. [developer, 2026-07-09] [Thread](https://devforum.roblox.com/t/4728153)
- A live sports game averaged 25 FPS on phones after porting, and its developer expected to revert. [developer, 2026-08-05] [Reply](https://devforum.roblox.com/t/4728153/9) It was still using the mode on [2026-09-19](https://devforum.roblox.com/t/4880775).
- In November 2026 a bug left some players cut off from server updates until their ping rose again. Staff fixed it within days. [official] [Thread](https://devforum.roblox.com/t/5004054)

### Inferences
- By the same arithmetic, 200 ms latency means about 12 times the work per correction, so keep the number of predicted parts small.

### Gaps
- No official player ceiling, minimum device or benchmark.

## What are the network budgets?

### Takeaway
The default sends physics at 15 Hz. Server Authority sends at 60 Hz and can use about four times the bandwidth. I would plan a physics-heavy game for 12 to 20 players.

### Cited Findings
- `ReplicationFrequency` can be set to 15, 30 or 60 Hz and `ReplicationThroughput` to 50, 100 or 200 KB/s per player. Both are OPT-IN and need the new replication system. [official, 2026-12-16] [Staff reply](https://devforum.roblox.com/t/5035614/6)
- The often-quoted 50 KB/s ceiling belonged to the old physics sender. [official, 2026-07-09] [Staff reply](https://devforum.roblox.com/t/4728153/6)
- Measured: a full 12-player shooter received about 100 KB/s per player, with spikes above 200. Turning Server Authority off removed nearly 100 KB/s. [developer, 2026-07-09] [Reply](https://devforum.roblox.com/t/4728153/5) Another developer measured 2 to 10 KB/s per character, against 0.5 to 2 before. [developer, 2026-09-25] [Reply](https://devforum.roblox.com/t/4728153/10)
- `RemoteEvent` (a message between client and server): about 500 per second per client, shared by all events of that type. [official] [Docs](https://create.roblox.com/docs/reference/engine/classes/RemoteEvent)
- `UnreliableRemoteEvent` (LIVE): no guaranteed order or delivery, the same rate limit, and anything over 1,000 bytes is dropped. [official] [Docs](https://create.roblox.com/docs/reference/engine/classes/UnreliableRemoteEvent)
- `buffer` (LIVE) is a fixed-size binary block, like a JavaScript `ArrayBuffer`, for packing such messages. [official] [Docs](https://create.roblox.com/docs/reference/engine/libraries/buffer)
- With the new replication system, a property change may arrive after a remote event that was sent later. [official] [Docs](https://create.roblox.com/docs/reference/engine/classes/Workspace)
- Improved default physics replication has been on since 2026-06-15. The opt-out is due to end on 11 January. [official] [Announcement](https://devforum.roblox.com/t/4675512)
- Server size: raised to 200 for everyone in [April 2023](https://devforum.roblox.com/t/2294621), while today's docs say ["up to 100"](https://create.roblox.com/docs/get-started/why-build-on-roblox). [official] Large live games set far less: [Volleyball Legends](https://www.roblox.com/games/73956553001240) 12, [Jailbreak](https://www.roblox.com/games/606849621) 30, [Phantom Forces](https://www.roblox.com/games/292439477) 32, [RIVALS](https://www.roblox.com/games/17625359962) 40. [data]

### Inferences
- 100 KB/s is 360 MB per hour, which matters to players on mobile data.

### Gaps
- The docs give no KB/s guideline. These figures come from forum replies.

## What server CPU and memory do you get, and what does more cost?

### Takeaway
Servers are free, and both CPU and memory grow with the number of players. The paid CPU upgrade is cheap, and most games do not need it.

### Cited Findings
- Memory is 6.25 GiB plus 100 MiB per player at peak, so 9.18 GiB for 30 players. Stay below half. Servers run at 60 FPS at most. [official] [Docs](https://create.roblox.com/docs/performance-optimization/identify)
- CPU has scaled with connected players since 2025-11-10 (LIVE). [official] [Announcement](https://devforum.roblox.com/t/4044040) Roblox will not publish the formula. [official, 2026-06-09] [Staff reply](https://devforum.roblox.com/t/4665165/89)
- **Extended Services for Compute** (OPT-IN, 2026-06-02) more than doubles CPU per player. The first 100,000 playtime hours a month are free, then $0.001 per hour, billed whether used or not. About 200 games hit the default limit. Server Authority does not require it. [official] [Announcement](https://devforum.roblox.com/t/4665165) Buyers must be ID-verified adults in a [supported country](https://create.roblox.com/docs/cloud-services/extended-services).
- By default a 20-player server may simulate no moving parts at all. With Server Authority it simulates every player. [official, 2026-04-30] [Staff reply](https://devforum.roblox.com/t/4606949/35)

### Inferences
- An average of 1,000 players online all month is 730,000 hours, or about $630 for the upgrade.

### Gaps
- Core counts and per-player CPU are not public.

## What can cheaters do, and what does Server Authority stop?

### Takeaway
Under the default, a cheater controls the physics of everything their device owns. Server Authority ends movement cheats. It does not stop aim or information cheats.

### Cited Findings
- Default: cheaters can teleport, fly, set any speed, pass through walls, fling other players and fake touch events. The server cannot verify physics a client owns. [official] [Docs](https://create.roblox.com/docs/scripting/security/network-ownership)
- With Server Authority the client sends only inputs, which stops speed, fly and teleport cheats. The Global Anarchy team says a 1,000-line anti-fly script in another of its games becomes redundant. [developer, 2026-10-12] [Talk, 00:03 and 00:21](https://www.youtube.com/watch?v=9IqNHhYXK0s)
- Still possible: aimbots and seeing through walls. [developer, July 2026] [Talk, 00:30](https://www.youtube.com/watch?v=v_yyUwr0p2Q) Out-of-range inputs still reach the server, so check them. [developer, 2026-12-17] [Reply](https://devforum.roblox.com/t/5035614/34)
- Attributes replicate to everyone, so a rival's ammo count is readable. [developer, acknowledged by staff 2025-12-10] [Staff reply](https://devforum.roblox.com/t/4139157/109)
- **Device Trust API** (OPT-IN, [2026-10-27](https://devforum.roblox.com/t/4961129)) reports whether a device has been tampered with. It checks Android, Chromebook and Quest, and always rates browsers untrusted. iOS, Windows and consoles are ROADMAP, promised within a year. [official] [Docs](https://create.roblox.com/docs/scripting/security/device-trust) In a trial with the game RIVALS, blocking low-trust devices cut Android cheating by 97%. [official, 2026-09-17] [Keynote, 00:53](https://www.youtube.com/watch?v=53dj7AG3foA)

### Inferences
- Server Authority replaces movement checks. You still need to validate every remote event.

### Gaps
- No independent measurement of cheating before and after a switch.

## How do you test under realistic conditions?

### Takeaway
Studio, the free editor, can fake bad networks and run up to eight local clients. It does not predict how a real server or a phone will feel.

### Cited Findings
- Network simulation (LIVE, 2026-06-02) sets latency, jitter and packet loss per client, with loss capped at 0.5%. Roblox's example of a poor connection is 300 ms latency with 100 ms jitter. [official] [Announcement](https://devforum.roblox.com/t/4665487)
- "Server & Clients" mode runs up to eight clients. Team Test adds real people. [official] [Docs](https://create.roblox.com/docs/studio/testing-modes)
- The Server Authority visualizer (Ctrl+Shift+F6) shows prediction success, late inputs and server frame rate. Below 59 means the server cannot keep up. [official] [Docs](https://create.roblox.com/docs/projects/server-authority/techniques) It has worked in the live client since [2026-12-16](https://devforum.roblox.com/t/5035614).
- Real servers can feel worse than Studio at the same latency. [developer, 2026-08-12] [Reply](https://devforum.roblox.com/t/4727993/144)

### Inferences
- A fair test is a published place, a full server, one cheap phone and one player at 200 ms.

### Gaps
- The network profiles do not simulate slow hardware.

## Which architecture suits which game?

### Takeaway
Use Server Authority for ball sports and small arenas, with care for racing, and keep the default for physics sandboxes.

### Cited Findings
- Racing: collisions feel good only if every car is predicted, and staff called that load the biggest limit. [official, 2025-12-10] [Staff reply](https://devforum.roblox.com/t/4139157/100) Other drivers' inputs should be copied into attributes so each client can predict their cars. [official] [Docs](https://create.roblox.com/docs/projects/server-authority/techniques) Staff admitted the official template had "regressed significantly". [official, 2026-10-02] [Staff reply](https://devforum.roblox.com/t/4727993/161)
- Ball sport: the official template decides goals only on the server, so a goal is never wrongly shown and withdrawn. [official, 2026-05-01] [Staff reply](https://devforum.roblox.com/t/4606949/61) It smooths the visible ball only after a large jump. [official] [Docs](https://create.roblox.com/docs/projects/server-authority/techniques)
- Shooter: the official Laser Tag template still uses a loose "was this shot possible" check on the server. [official, 2026-07-09] [Staff reply](https://devforum.roblox.com/t/4728153/8)
- Slower acceleration and wind-up before big effects hide corrections. [official] [Docs](https://create.roblox.com/docs/projects/server-authority/techniques)

### Inferences

| Game | Approach | Key decisions | Players |
|---|---|---|---|
| Ball sport | Server Authority | Force the ball to be predicted, draw a smoothed copy, score on the server | 6 to 12 |
| Shooter | Server Authority for movement | Write your own position history to check hits; send aim, not hits | Up to 12 |
| Racing with contact | Server Authority | Predict all cars, copy inputs, match players by region | 8 to 12, 20 at most |
| Racing without contact | Default | Driver owns the car; server checks speed and checkpoints | 20 to 30 |
| Physics sandbox | Default | Server owns only valuable objects; limit how much one player can claim | 10 to 30 |

### Gaps
- The player numbers are my planning estimates, not tested limits.

## How does this compare with Unreal?

### Takeaway
Unreal gives finer control and full source code, but you write C++ and pay for your own servers. Roblox gives you prediction and free hosting with fewer controls.

### Cited Findings
- Unreal 5.9 shipped on [2026-12-10](https://forums.unrealengine.com/t/2880274). Its physics has three replication modes that can be mixed per object: Default, Predictive Interpolation and Resimulation (roughly what Server Authority does). The component behind custom physics pawns must be implemented in C++. [official] [Docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/networked-physics-overview)
- Unreal 5.8 can cap re-simulated frames and fall back to interpolation. [official, June 2026] [Release notes](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-5-8-release-notes) Roblox re-simulates [everything predicted](https://devforum.roblox.com/t/4624565/50) and [delays input](https://devforum.roblox.com/t/5035614/8) at its limit.
- Iris, the newer replication system, is "production-ready for licensees" in the 5.8 notes, yet the [5.9 docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/introduction-to-iris-in-unreal-engine) still label it Experimental and opt-in. [official]
- Mover, the planned character movement system, is still [Experimental](https://dev.epicgames.com/documentation/en-us/unreal-engine/mover-in-unreal-engine). It missed its beta target for 5.8. [official, 2026-08-25] [Epic staff](https://forums.unrealengine.com/t/2833898)
- Epic's dedicated server guide requires a source build and a C++ project. [official] [Docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-dedicated-servers-in-unreal-engine)
- Amazon's example of a shooter with 50,000 peak players costs $111,567 a month for 10.95 million player hours. [official, read 2026-12-23] [Pricing](https://aws.amazon.com/gamelift/servers/pricing/)

### Inferences
- That is about $0.01 per player hour, ten times Roblox's paid upgrade. Roblox's default servers cost nothing.

### Gaps
- No like-for-like physics networking test between the two engines.

## Could not verify

- A current player limit for Server Authority, or how much the December update helped.
- Whether Global Anarchy and Total Football run in this mode today. The evidence is what their developers and Roblox said.
- The default bandwidth budget under the new replication system, and CPU per player.
- Today's true maximum server size (200 or 100).

## What surprised me

- Roblox's own engineers say the old, cheatable default is the more responsive option.
- Phone frame rate, not ping, was the reason one live sports game gave for wanting to revert.
- Roblox contradicts itself. The July announcement says Tools (held items) are "fully supported"; [today's docs](https://create.roblox.com/docs/projects/server-authority) say they are not. A [security page](https://create.roblox.com/docs/scripting/security/network-ownership) still calls Server Authority a beta.
- The three games I could name all have 12 or fewer people per match. I found no current top Roblox game confirmed to use the mode.
