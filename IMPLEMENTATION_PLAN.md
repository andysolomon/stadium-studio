# Stadium Studio

## Product direction

The selected workspace combines Model Table's architectural maquette and separated decks with Workbench's compact hierarchy, precise inspector and reversible edits. The same venue drives the section, capacity plan, mosaic editor and seat view. The original six interactive studies live in docs/studies/six-directions.html.

## Delivery sequence

1. Complete and verify all six studies in canvas-mcp and organize the Paper comparison. Done.
2. Create a static Vite + React + TypeScript application with a serializable, versioned project, reusable presets and validation. Done.
3. Build the independent plan and tier solver, actual seats and capacity, procedural building systems, materials and field geometry. First working build verified.
4. Connect model editing, explosion, sections, stand linking, seat artwork, target planning, saved cameras and immersive exploration. First pass complete.
5. Add local persistence, portable JSON, component and model exports, screenshots, and reproducible quality checks. First pass verified.
6. Refine Model Table, small-screen access, site placement, and responsive navigation. Measure rendering, review visual results and package the local app. Done, except a check on physical touch devices.
7. Rewrite the interface, state, storage and exports in Effect 4 and Effect UI, in place of React, Zustand and Zod, with the same look and behavior. Done.

## Acceptance checks

- Open a detailed, editable stadium immediately. Orbit it, inspect a component, change real geometry, compare the section and seat count and undo.
- Isolate or hide a part, switch views without losing work, inspect the same seat from inside, and return to the assembled venue.
- Preserve changes across reload and save portable project data. Check exported files with a parser and open real rendered views at desktop and compact sizes.
- Track verified coverage and remaining limits in progress.txt. Treat sightlines and structure as conceptual. Avoid certification claims.
- Host it as static files on Cloudflare Workers, deployed by hand with Alchemy (`alchemy.run.ts`). Public, on workers.dev.


## Accessibility and layout are foundational

Desktop remains the primary design surface with both panels docked. Landscape tablets keep a wide working view with one panel at a time. Portrait tablets and phones use temporary panels and a bottom sheet. Include touch gestures, large hit targets, labeled controls, a keyboard workflow, visible focus, status announcements, reduced motion and system/light/dark preferences. Preserve the model and the active selection across rotation and layout changes. Verify responsive layouts, keyboard paths, automated accessibility scans and WebKit alongside Chromium.

## Site Preview

Keep the original project and cameras intact while trying a small school ground, a generic intersection, a campus, a neighborhood or a downtown setting. Include Miami, New York, Atlanta, Los Angeles and Seattle as selectable examples, distinguish sourced layouts from illustrative surroundings, and support a custom area when possible. Keep core operation offline, adapt surroundings to the actual footprint, and exclude context from model export unless explicitly included.

Refine Site Preview with an interactive north-up footprint map, keyboard placement, matching city readouts and site-aware cameras. Check placement in small and large venues. Keep street furniture and atmosphere illustrative and distinguish them from the original mapped footprints.

## Self-guided stadium visits

Implemented in the web app under Explore → Visit stadium. The self-guided visit uses the current design and canvas alongside the guided tours. Destinations come from visible stands, routes, rooms and fitted seats. The visit leaves saved files, bowl capacity, selections and undo history intact and restores the previous camera and tool on exit.

- Check the arrival path against the model before offering a flight. Keep field access direct from the destination bar and support reduced motion.
- Allow walking from the current view and track location and heading. Show club and suite cutaways, doorway and interior views, per-room lighting, venue lettering and optional sound. Locate each suite on a framed plan and allow direct chair selection in the cutaway.
- Pick from the roofless bowl or a fitted balcony. Preview a chair, compare eye heights, pin an address to compare with another and identify the guard cap along the ray to field center. Save the two views with their addresses and measurements as a local PNG.
- Exercise the routes on stock and edited designs, without premium seating and on small screens. See the [visitor guide](docs/stadium-visit.md) and run `node scripts/visit-audit.mjs` for the catalog check.

Verified on 26 December 2026. The production build, type check, 1,078 unit tests, 55 browser cases and the 25-venue renderer audit passed. The browser checks used emulated phone screens.

## The visit's detail in tours, Walk, Fly and Seat

Give the other ways of looking around inside the room detail, lighting and map of the self-guided visit. The view changes and the project does not. Exports and the Roblox build stay as they were.

- Describe what someone is near once (`src/render/close-up.ts`) for visits, tours and the walking tools.
- Furnish the room at a tour stop behind the cut between stops. On foot, furnish the clubs and shops of nearby concourses in the background worker.
- Show a daylight sky in place of a studio backdrop from inside, and a location map, each with its own switch.
- Check every tour stop, club and shop with `node scripts/close-up-audit.mjs`.
- Not covered: furnishing suites on foot, and one shared look for the visit and tour controls.

## Furnished rooms and the map in the Roblox game

Bring the furnished clubs and shops and the location map to the Roblox game. The app is unchanged, and so is the ground players stand on.

- Furnish only the rooms of the floor a player is on, when they come near, and clear them when they leave. If a device runs out of memory, the plain room stays.
- Paint each sign and picture once per design from the app's own drawing, and hang the lettering as live text.
- Add the club and the shop to "Go to", and a map that folds away.
- Hold the furnished rooms of all 25 venues against the app's in `bun run roblox:test`.
- Not covered: furnishing suites, the small signs along a concourse, and a trial on a real phone.

## Connected interiors and physical access

Audit the 25 stadiums and Roblox's imported Riverside example as assembled buildings. Check the joints between concourses, the route from street to stand, the ground beneath the bowl, gallery edges, and the teams' underpasses. Use the rendered structure and Roblox's server solids as independent checks.

- Coordinate the levels of adjoining stands before allocating rooms and vertical circulation. Keep the occupied route clear of low rear landings and structural members.
- Resolve thresholds, guards, bearing points and finishes at player height. Keep the level changes, service spaces and wayfinding legible from inside.
- Preserve projects, surveyed outlines and seating. Verify using catalog measurements, fixed views, automated walks, design edits and a local Roblox place build. Record limitations and remaining conflicts. This is a game and conceptual model, without engineering certification or publication.
