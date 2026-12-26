# Stadium Studio

Design a stadium in the browser, from a 1,220-seat school track to a 97,000-seat bowl. The 3D model, plan, section, seat count and exports all come from one editable project file. There is no server.

![Workspace](docs/workspace.png)

## Run it

```sh
bun install
bun run dev        # http://localhost:5173
bun run build      # static site in dist/
bun run preview    # serve the build
```

`dist/` can be hosted on any static host. It must be served over HTTP, not opened as a file.

## Roblox

The same stadiums as a Roblox game you can walk round and play in: see [roblox/README.md](roblox/README.md).

```sh
bun run roblox:build   # writes roblox/stadium-studio.rbxl, to open in Roblox Studio
bun run roblox:test    # holds the game's engine against the app's
```

## Deploy

Live at https://stadium-studio.andrewsolomon-edu.workers.dev, public, with no sign-in.

```sh
bun run plan       # show what would change
bun run deploy     # build and deploy to production
```

`alchemy.run.ts` deploys `dist/` to Cloudflare as static files, with no server code. It uses the `default` Alchemy profile and the shared state store described in [platform](https://github.com/andysolomon/platform). Deploys are run by hand; nothing deploys on push.

- **Address:** visitors' saved projects belong to the site's address. Renaming the Worker or moving to another domain leaves them behind, unless people export and reimport them.
- **Headers:** `public/_headers` sets the caching and security headers. `bunx alchemy dev alchemy.run.ts` serves the build locally with them applied, and `BASE_URL=<address> bun run test:e2e` tests any running copy.

## Check it

The [interior architecture investigation](docs/interior-architecture/README.md) includes the rendered baseline, defect measurements and reference drawings. See [terrace corrections](docs/interior-architecture/11-terrace-results.md), [unequal corner stairs](docs/interior-architecture/12-corner-flights.md), [suite coordination](docs/interior-architecture/13-suite-results.md), [chair fit](docs/interior-architecture/14-chair-results.md), [concourse floors and wells](docs/interior-architecture/15-walk-results.md), [tour paths](docs/interior-architecture/16-tour-results.md), [balcony seating and furniture](docs/interior-architecture/17-fitout-results.md), [partition lighting and suite finishes](docs/interior-architecture/18-lighting-results.md), [room streaming](docs/interior-architecture/19-streaming-results.md) and [the derived suite study](docs/interior-architecture/20-hospitality-study.md) for the before-and-after comparisons and camera replay commands.

```sh
bun run check      # types
bun run test       # layout, capacity, editing, site and tour tests
bunx playwright install chromium webkit
bun run build && bun run test:e2e
bun run verify:saving   # no edit is lost when saving or switching projects
```

Every pull request and push to `main` runs the type check, build, unit tests and the Chromium and WebKit browser tests on GitHub Actions ([`.github/workflows/checks.yml`](.github/workflows/checks.yml)). WebKit covers the accessibility and responsive cases.

Browser tests use the GPU on macOS, and on Linux when `/dev/dri/renderD128` exists. `SOFTWARE_GL=1` forces software rendering, which is much slower. On a machine shared with other Playwright projects, install browsers with `PLAYWRIGHT_SKIP_BROWSER_GC=1` so their versions are kept.

On SwiftShader the Chromium tour tests use the editor's Draft quality setting. A playing tour redraws the bowl continuously, which can hold up clicks on a CPU runner. The tests still use the full viewport and exercise real playback, replay, fades and controls. Run them with a GPU for the default Auto quality.

The browser tests run against the production build. `scripts/benchmark.mjs`, `screens.mjs` and `thumbnails.mjs` need the dev server on port 5189: `bunx vite --port 5189 --strictPort`.

`verify:saving` checks a TLA+ model in `verification/saving` and drives the real storage code through the same steps. It needs Java 11 or later, or mise. Run it when you change how projects are saved or opened. `.claude/skills/verify-saving/SKILL.md` explains the results and the five repairs that the check guards.

## Visit a stadium

Choose **Explore → Visit stadium** for a self-guided visit. Start at the gate, walk on the field, see inside a club or suite and try the view from a chair. **Choose a seat** lifts the roof for picking. **Compare heights** shows the same seat twice. Pin a different chair to compare them at the same eye height. **Save PNG** keeps both views and their measurements together. The [visitor guide](docs/stadium-visit.md) covers controls, availability and what the sightline check measures.

## Stadium tour

Choose **Explore**, then **Tour**. `src/render/tour.ts` plans up to eight stops from the current design and leaves out parts the design does not have. `src/render/tours.ts` adds shorter tours of one part of the building, each planned from the rooms the design has: food and drink, tunnels and stairs, clubs and suites, and the team's rooms and the players' tunnel out to the field. A tour changes the light and the crowd on screen only, never in the project. Clubs, suites and shops on a tour have the same furnishings as on a visit. The main visit skips the concourse and tunnel on survey-fit plans without a roof, including Arrowhead and the Rose Bowl. The specialist tour still visits their tunnels. The [camera clearance study](docs/interior-architecture/16-tour-results.md) checks both routes independently of this policy.

## Look around on your own

In **Explore**, **Walk**, **Fly** and **Seat** show a map with your position and heading. Clubs and shops are furnished as you come near. A design lit by **Studio** or **Gallery** shows a daylight sky from inside, because those backdrops are made for looking at the model from outside. The project keeps its own light. Both can be switched off under **From inside** in the properties panel, and choosing **Studio** or **Gallery** from the lighting menu while inside shows that backdrop. `node scripts/close-up-audit.mjs` checks every tour stop, club and shop across the presets. Add two preset numbers, such as `0 8`, to check part of the library.

To see many interiors at once, run `bunx vite --port 5189 --strictPort` and then `node scripts/walk.mjs <folder> '<json list of jobs>'`, which saves contact sheets of any tour or room. The top of the script lists what a job can ask for.

## How it fits together

The app is written in TypeScript with [Effect](https://effect.website) 4. The interface uses Effect UI, the `effect/ui` part of the same package, which is still marked experimental: pin the version and read its changes before you update it.

| Folder | Role |
|---|---|
| `src/model` | Project schema, limits, presets and seeded variation |
| `src/engine` | Plan curves, drawn outlines, tiers, seats, capacity fitting, circulation. Plain functions, no Effect UI or Three.js |
| `src/survey` | Measured outlines of real venues. Sources and limits are in `docs/surveys.md` |
| `src/geometry` | Builds meshes from a solved layout |
| `src/render` | Scene, materials, lighting, cameras, picking |
| `src/site` | City extracts, generic settings and GeoJSON import |
| `src/app` | The root of the interface, editor state, undo history, shortcuts, workers and the Effect runtime |
| `src/storage`, `src/export` | Local projects, JSON, GLB, OBJ, SVG, CSV and PNG |
| `src/ui` | Interface: Effect UI components and the functions they are made of |

Change the project through `edit()`, `editStand()` or `editTier()` in `src/app/store.ts`. They validate the result, respect locks and linked stands, and record undo.

A control never calls such a function itself. It sends an action, which is plain data that names the function and its arguments:

- `actions('part',{…})` in `src/app/actions.ts` turns a set of functions into actions. `act` holds the ones that many parts use. A component handles them with `update:acting`.
- Shared state lives in the stores that `store()` in `src/app/registry.ts` makes. A component names what it needs under `reads`, and the renderer reads and writes the same stores outside the interface.
- Work that waits, such as storage, workers and exports, is an Effect. `launch()` in `src/app/runtime.ts` starts work that goes on after the control that asked for it is gone.
- Functions that can fail in a way a person should read about fail with a `Problem`, from `src/model/problem.ts`.
- Give siblings that come and go a `.key()`. Without one, elements match by position, and the canvas could be replaced along with the whole 3D model.

## Design background

`docs/brief.txt` is the original product brief. `docs/studies/six-directions.html` holds the six interactive design studies; open it in a browser. The app combines Model Table and Workbench.

`.source/` holds the raw city downloads behind `public/context`. It is ignored by git. `scripts/city_data.py` rebuilds the extracts.

## Limits

- Sightlines, structure, clearances and accessible spaces are concept estimates. They do not certify code compliance.
- Projects are saved in this browser profile. Export JSON to keep or share a copy.
- City buildings come from OpenStreetMap and Overture Maps. Missing heights are estimated and counted in the site panel. Credits are in `public/context/NOTICE.txt`.
- The famous venues come from public laser scans and published dimensions, not construction drawings. `docs/surveys.md` says what is measured and what is estimated.
- WebGL 2 is required for the 3D views. Plan, Section and Mosaic still work without it, and Shape keeps its plan.
