# A visit to Port Union

**Implementation update, 26 December 2026.** The self-guided visit is now available in the local web app under **Explore → Visit stadium**. See the [visitor guide](../../docs/stadium-visit.md). The comparison and standalone study below describe the original checkout.

Local examples from the integrated app include the [48-second walkthrough](../../.source/stadium-visit.mp4), [seated and standing views](../../.source/Port-Union-sightlines.png) and a [balcony and bowl seat comparison](../../.source/Port-Union-seats.png). The recording uses controlled frame timing with a mix of the app's two ambient loops. These examples live in the ignored `.source` directory in this workspace.

**Hamido wins the first impression. Stadium Studio is the stronger base for a visitor product.** At Old Trafford you can tell where to go and why in a few seconds. The hotel makes a room legible before you enter it. Our advantage is that when someone moves a tier, changes the roof or removes a suite, the model, the seats and the available visits can change together.

I would give **Explore** a short, self-directed visit and keep the guided tours for people who want depth. The payoff should be a question visitors can answer for themselves. *What can I actually see from that chair?*

This is a research study of the web app at `09ff7a411004`, 25 December 2026. Its separate Port Union viewer uses the project's renderer and solver. No changes to the editor, file format, published site or Roblox game are needed to run it.

## Try the study

[Open the offline viewer](../../.source/port-union-study.html) in a WebGL 2 browser or [watch the 20-second recording](../../.source/port-union-tour.mp4). I generated both locally in the ignored `.source` folder. The viewer can also be built from the files here.

1. Select **Overview**, then **Gates**. Look for the people under the sign and the lettering in the stands. **Fly to pitch** takes you over the roof. **Skip flight** and Escape go directly to the landing.
2. Select **Walk here**. Drag to look and use WASD, the arrow keys or the four on-screen buttons to move. **End walk** returns to the starting view.
3. Open **Cargo Club**. Find the buffet and the bar from above. Change **Accent lights**, select **Inside** and walk up to them. The lighting choice follows you.
4. Open **Balcony**. Select an upholstered chair by touch, mouse or the chair controls. Alternate **Seated** and **Stand**. The ring marks field center. The camera changes height at the same horizontal coordinates.

Port Union is a fictional soccer preset with red seats, a glazed entrance, a club and suites. Its stock layout solves to 43,190 bowl seats. Old Trafford appears in the [interior reference data](../../src/interiors/survey.ts), outside the [preset library](../../src/model/presets.ts). Using Port Union lets us test the interaction without claiming a faithful reconstruction of Old Trafford. The [Tottenham preset](../../docs/surveys.md) provides a second, differently shaped English ground for the camera test.

## What the recordings establish

I inspected both public 1920 × 1080 videos, including the transitions and audio streams. Each contains 596 video frames at 30 fps. The posts credit GPT 6.3 Astra. I found no linked runnable build or source that would let me verify the rendering engine, asset pipeline, input handling or frame rate of a live application. The observations below are about the recordings. Cuts and changing labels are reasons to test the underlying behavior separately.

| Moment | What is visible or audible | What I would take from it |
|---|---|---|
| [Old Trafford](https://x.com/HamidoAI1/status/2136013271920722119) · 0–5 s | An elevated model, named destinations and a close approach to the club frontage. People, statues, brick, glass and a sign establish scale. | Frame the entrance people would recognize. Use the venue's actual names and a few scale figures. |
| [Old Trafford](https://x.com/HamidoAI1/status/2136013271920722119) · 5–10 s | The camera passes roof steel, reveals the bowl and comes down with the corner flag in front of the sunlit field. | The roof briefly hides the destination. That reveal, a foreground landmark and the pause at eye level do much of the work. |
| [Old Trafford](https://x.com/HamidoAI1/status/2136013271920722119) · 10–14 s | Walk is selected. Around 11.1 s the pitch dissolves into an entrance. A darker passage opens to the stands. The header returns to 3D View while walking hints remain. | Preserve orientation during handoffs. A deliberate cut works for distant places. There is no demonstrated continuous walk from pitch to lounge. |
| [Old Trafford](https://x.com/HamidoAI1/status/2136013271920722119) · 14–20 s | One chair outlines on hover. A click opens a photo and information card. The pointer closes it. | Give the seat one obvious action. A view from the chair would answer more than the card. The next action, pricing, inventory and booking are unverified. |
| [Hotel](https://x.com/HamidoAI1/status/2132739224537383337) · 0–5 s | A furnished cutaway shows the whole suite. Accent lighting visibly changes around 2.7 s. Selecting Walk leads to a dissolve into the corridor around 4.4 s. | Make the relationship between a switch and a physical feature visible at both scales. |
| [Hotel](https://x.com/HamidoAI1/status/2132739224537383337) · 5–15 s | The view moves into a warmly lit room. A map and direction cone turn. Controls briefly recede. A transition leads into the bedroom. | Give the room a recognizable landmark. Show a small location cue when the larger model is out of sight. |
| [Hotel](https://x.com/HamidoAI1/status/2132739224537383337) · 15–20 s | The kitchenette, place settings, pendant lights and wood finishes stay in view. The highlighted destination changes. | Spend detail where the camera stops. Let room controls stay local to their room. |

**Evidence limits.** The [stadium video](https://video.twimg.com/amplify_video/2136013152668024832/vid/avc1/1920x1080/VF9m4CojWOm7RbUb.mp4?tag=29) has no audio stream. The caption mentions a roar. The [hotel video](https://video.twimg.com/amplify_video/2132739076021170176/vid/avc1/1920x1080/E_t9cC9hosBJw2A9.mp4?tag=29) includes clicks, a transition sound, ambience and footstep-like sounds. Those could have been edited in. The hotel shows a lighting change, but I could not confirm the TV, curtains, minibar, door or Plan behavior. The stadium repeats a VIP label. The hotel briefly shows Bedroom twice. These details make a single source for labels, selection and camera state especially valuable. They do not establish how either clip was produced.

## How to get those effects with our renderer

These are mechanisms I tried in [the Port Union viewer](study.ts). Hamido's implementation is unknown.

1. **Reveal the pitch in a controlled order.** The [flight](flight.ts) supplies seven pairs of camera positions and look targets to [`tourPose`](../../src/render/tour.ts). It smooths those two paths separately with Catmull–Rom curves. This lets the camera look down at the field while its body is still passing over the roof. The flag becomes a stable landmark as the shot ends. A fixed video would lose that relationship when someone reshapes the roof.
2. **Hand the same camera to the visitor.** [Walk here](walk.ts) keeps the horizontal coordinates, yaw, pitch and lens. It sets the eyes 1.68 m above a known floor, then passes movement to the existing collision system. The direction marker uses the camera's position and heading. Ending the walk restores the arrival shot. A destination across the stadium gets an explicit jump.
3. **Show the same room twice.** Find the lounge in the solved south concourse, use its bay to locate the walls and clip against six planes. An elevated camera sees the resulting cutaway. For Inside, remove the planes and use the existing club tour camera. The light switch lives on the visit, so its state survives both changes. A production room with a curved wall would need that wall's actual boundary.
4. **Make a chair addressable.** The [chair model](chairs.ts) shares one geometry across the row and places it at each fitted position. A pointer ray returns an instance number. Draw a slightly expanded back face to outline the chosen chair. A click moves the eye to that instance's coordinates. The same index drives the arrow buttons and the height comparison. In the editor, rebuild the index from a stable room and seat address after edits.

## Where each wins

| Decision | Better choice today | Reason |
|---|---|---|
| Show one stadium to a first-time fan | Old Trafford clip | The sequence, façade detail, shadows and identity communicate the destination immediately. |
| Explain a room and its controls | Hotel clip | The cutaway establishes relationships. Warm indirect light, texture variation and small objects make the interior more convincing. |
| Edit the building, then visit it | Stadium Studio | The [layout](../../src/engine/layout.ts) generates tier geometry, seats and circulation for the same design used in plan, section and export. |
| Evaluate the actual view from a bowl seat | Stadium Studio | [Seat selection](../../src/render/picking.ts) resolves the deck and seat instance. [Seat view](../../src/render/cameras.ts) uses its position. [Explore](../../src/ui/Visit.ts) offers section, row, chair and eye-height controls. |
| Discover a hospitality chair from inside the building | Old Trafford clip | The hover response makes the next action obvious. Our production viewer lacks an individual balcony target. |
| Walk, change levels and repeat across designs | Stadium Studio checkout | [Walker](../../src/render/walker.ts) checks floors and obstacles against solid triangles. [Navigation](../../src/render/navigation.ts) handles escalators, lifts and taking control during a tour. The clips cannot establish comparable coverage. |
| Compare load time, FPS, collision fidelity or cost across products | Undetermined | A recorded output frame rate gives no timing or memory measurements for the reference applications. |

The [public site](https://stadium-studio.andrewsolomon-edu.workers.dev/) served an [older JavaScript build](https://stadium-studio.andrewsolomon-edu.workers.dev/assets/index-cPseo3dm.js) during this review. Its tour and club labels were present. Its walking help described nearby floors and steps, and the new lift controls were absent from the entry bundle. The walking and test results here refer to the local checkout. The [Roblox game](../../roblox/README.md) already has movement, venue changes, destinations and play. I would reuse destination names, landing choices and chair identity there after the web study. I did not run a Roblox session.

## How much is already built

The [preset check](check.ts) calls the actual solver, tour planners and balcony fitter. These numbers describe unedited presets. A route existing says nothing about whether a continuous walk links all its stops.

| Available today | Presets |
|---|---:|
| Main visit, including arrival, field or floor, seat and aerial views | 25 / 25 |
| All five tour families | 21 / 25 |
| Clubs and suites route | 23 / 25 |
| At least one club stop | 22 / 25 |
| Main visit with a tunnel | 18 / 25 |
| Main visit with a suite and fitted balcony chairs | 19 / 25 |

The distinction matters. A hospitality route can include a shop and a lounge without a suite. Ridge High and Willow Track get an arrival view instead of invented gates. Present only destinations the current design can support.

[The visit](../../src/render/tour.ts) already plans an entrance, concourse, tunnel, end seat, suite, farthest seat, field and aerial stop when available. [Specialist tours](../../src/render/tours.ts) add clubs, food, circulation and team rooms. [The player](../../src/ui/Tour.ts) already has a stop rail, map, look-around, movement pad, collapsible facts and a link back to Design. [Tour state](../../src/app/tour.ts) can change lighting and crowd without altering the project. The missing connection is getting directly from a particular room or view to the next useful action without learning several tools.

## Three experiments that changed the recommendation

### 1. Fly above the building before descending

I tested the [study camera](flight.ts) against generated Fine geometry with the project's [camera sweep](../../scripts/tour-sweep.ts). It tests camera clearance between sampled positions as well as near-plane contacts and close obstructions. Each of the nine soccer presets was checked at 16:9 and at a portrait width-to-height ratio of 0.46. Each preset and aspect ratio counts as one case.

| Path | Cases with no contact, risk or close obstruction | Observation |
|---|---:|---|
| Direct gate-to-corner interpolation | 0 / 18 | Crossed structure, decks or seats. This was an experimental straight route. |
| Raised arc, wide landing | 16 / 18 | Tottenham caught a railing close to the final frame in both shapes. |
| Raised arc, tighter landing | 18 / 18 | 97,544 sampled camera positions in total. All three checks were clear. |

The study starts from the existing gate stop. It rises outside, passes above the rim, descends through the opening and lands 1.5 m past the touchline and 1.9 m past the goal line, with the camera 2.2 m above the field. The flight lasts 6.7 seconds. The camera lowers to the walking eye height when the visitor takes control. In the viewer, choosing Pitch from Gates respects reduced motion. The explicit flight button remains available.

This is a useful path for the tested family. It does not certify custom outlines, altered roofs, scoreboards, site buildings or a concert floor. Generate candidates using the actual opening, check them when the geometry changes, and cache the result. On a closed roof, an unsafe route or reduced motion, take the visitor directly to a verified field or tunnel pose. The existing [stage transition](../../src/render/stage.ts) and [clearance study](../../docs/interior-architecture/16-tour-results.md) cover much of that work.

### 2. A real chair is more useful than an information card

On the current main app, a seat click starts by finding a stepped deck and then resolves an instanced bowl chair. [Input handling](../../src/render/inputs.ts) skips picking during Tour and ordinary free movement. [Suite geometry](../../src/geometry/structure.ts) merges balcony furniture into a hospitality mesh. A generic seat ray cannot give those chairs a bowl address.

Across 432 fitted suites, the presets requested 3,456 chairs. The [balcony fitter](../../src/engine/balcony.ts) placed 3,354. These are separate from bowl capacity and hospitality guest counts. The study replaces the two-box furniture in one eight-chair row with [one instanced padded chair model](chairs.ts), highlights the actual upholstery and resolves the hit instance. It keeps the original coordinates. A keyboard or touch control reaches every chair in the row.

I cast one ray from each fitted chair to the model origin at field or floor level. The [test](check.ts) isolates the opaque cap of the chair's own balcony guard. For both the seated and standing views, it also checks the first three metres against the actual opaque suite mesh, including furniture, partitions and slab. The two methods agreed on every hit and miss across 6,708 comparisons. Contact points agreed within 0.1 mm in model coordinates.

| Eye above balcony | Rays intersecting the cap, out of 3,354 |
|---|---:|
| 1.10 m | 336 |
| 1.15 m, current seated default | 1,166 |
| 1.20 m | 1,816 |
| 1.25 m | 1,256 |
| 1.68 m, current standing default | 0 |

A lower eye can look through the glass **below** the cap. Moving up a little can bring the cap into view before moving above it. At 1.15 m the ray meets the cap in 12 presets, including 224 of 224 fitted chairs at Port Union and 112 of 224 at Harbor Park. It would be misleading to advertise the view from an elevated camera as the seated view.

This is a single-point geometric check. It does not measure how much of the field is visible or account for people, posts, glass transmission or event equipment. Standing raises the eye at the same horizontal point. The check makes no claim about safety, accessibility or code compliance.

### 3. A club and a balcony need honest navigation

Cargo Club is in Port Union's **south** lower concourse. The study's fitted suite row is in the **north** stand. A cutaway of the actual club is useful. Pretending that the buffet opens onto this balcony would teach the visitor the wrong layout.

The [suite section](../../src/engine/suite-section.ts) and the [glazing builder](../../src/geometry/structure.ts) use a continuous glazed front. A direct probe from inside a sample suite toward the balcony encountered glazing roughly 1.5 m ahead in Harbor Park, Port Union and Tottenham. That probe does not exclude another route. The study uses an explicit destination jump. A continuous walk would require a real opening, supporting floor, unobstructed landing and a collision-tested route. Until those exist, show where the view moved.

## How to bring it into Stadium Studio

| Order | Product change | Reuse and acceptance test |
|---|---|---|
| 1 | Put a compact visitor view in Explore. Offer Overview, Entrance, Pitch, the actual club name and a signature seat, with **All tours** for deeper visits. | Derive the list from [planned stops](../../src/render/tours.ts). Keep the existing 3D canvas. Restore the previous tool, camera, selection, panels and project on exit. Stock and edited venues should never show a dead destination. |
| 2 | Make the roof reveal optional. Add **Walk here** at valid floor poses and keep the position marker visible. | Reuse [tour pose interpolation](../../src/render/tour.ts), [tour look-around](../../src/app/tour.ts) and [the map](../../src/ui/Tour.ts). Standalone Walk currently starts at Field in [changeTool](../../src/app/store.ts). Use the current footprint for this handoff. Preserve heading, cancel on input and avoid an automatic move for reduced motion. |
| 3 | Let a visitor select a premium chair and choose **Sit**, **Stand**, **Compare** or **Return**. | Emit pickable instances from the fitted rows. Keep a distinct suite address with stand, bay, row and index. Re-resolve it after edits, fall back to the suite if removed, preserve existing exports and never add balcony chairs to the bowl count. Require a visible, unoccluded hit. Use tap, keyboard and a drag threshold as well as hover. |
| 4 | Let a club or suite open in cutaway, at the door or inside. Show only controls whose effects can be seen there. | Use [bay frames](../../src/geometry/interiors.ts), the room's own floor and its partitions. Keep lighting and screens in temporary visit state. In the full product, use a per-room light mask. Derive the map, location label and active destination from the same camera and room state. |
| 5 | Concentrate art work at the entrance, corner, buffet and selected chair. Test optional sound after the visual path works. | Reuse [seat mosaics](../../src/engine/artwork.ts), [street figures](../../src/site/streets.ts), [lighting](../../src/render/lighting.ts) and [room streaming](../../src/render/model.ts). Improve contact shadows, floor texture, weathering, cup holders and signs near the camera. Preload the next visible room. Keep sound off until enabled. Tie an indoor crowd bed or field swell to location and actual attendance. Stop audio on exit. |

**What to build first.** Pilot the first three together for one soccer venue in Explore. Keep the flight optional. Give one chair a genuine seated view, standing comparison and return path. A first-time visitor should be able to find the field and compare both eye heights without opening an inspector. Then test a school ground with no suites, Tottenham, a closed arena and an edited project with a missing bay. Verify the project JSON, undo history, camera restoration, keyboard, touch, reduced motion and idle rendering.

**What stays experimental.** The [study](study.ts) uses a fixed straight club bay, a schematic plan, one detailed row and two walking starts. It clips the room in world space. Its accent switch changes the fixture visibility and the color of prelit finishes on the host concourse. It does not simulate new light transport. The study has no audio, inventory, booking, room-service integration or automatic path through glazing. The cutaway, extra upholstery and route are study code. The renderer, general seating, gates, room contents and [walking collision checks](../../src/render/walker.ts) come from Stadium Studio.

## Reproduce the checks

Run from the repository root. The flight check runs a local test server and Chromium and closes both. The viewer check opens the packed file with networking disabled.

```sh
bun install --frozen-lockfile
bun reports/stadium-visit/pack.mjs
bun reports/stadium-visit/check.ts
node reports/stadium-visit/check-flight.mjs
node reports/stadium-visit/check-viewer.mjs
```

The project production build passed. All 167 tests in the tour, tour clearance, walker, navigation and furniture-contact specs passed, along with the eight Chromium tour cases. The separate study passed a strict TypeScript check and offline Chromium checks at 1440 × 810, 390 × 844 and 320 × 620. I checked button fit, walking, turning, return, lighting, cutaway, direct chair selection, all eight chair positions, standing and seated views. The phone sizes were emulated. Physical devices and headset performance remain untested. The silent recording uses controlled frame timing and shows the interaction sequence. It is not a real-time performance benchmark.
