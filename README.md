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

## Check it

```sh
bun run check      # types
bun run test       # layout, capacity, editing and site tests
bunx playwright install chromium webkit
bun run build && bun run test:e2e
```

Browser tests use the GPU on macOS, and on Linux when `/dev/dri/renderD128` exists. `SOFTWARE_GL=1` forces software rendering, which is much slower. On a machine shared with other Playwright projects, install browsers with `PLAYWRIGHT_SKIP_BROWSER_GC=1` so their versions are kept.

The browser tests run against the production build. `scripts/benchmark.mjs`, `screens.mjs` and `thumbnails.mjs` need the dev server on port 5189: `bunx vite --port 5189 --strictPort`.

## How it fits together

| Folder | Role |
|---|---|
| `src/model` | Project schema, limits, presets and seeded variation |
| `src/engine` | Plan curves, tiers, seats, capacity fitting, circulation. No React or Three.js |
| `src/geometry` | Builds meshes from a solved layout |
| `src/render` | Scene, materials, lighting, cameras, picking |
| `src/site` | City extracts, generic settings and GeoJSON import |
| `src/app` | Editor state, undo history, shortcuts |
| `src/storage`, `src/export` | Local projects, JSON, GLB, OBJ, SVG, CSV and PNG |
| `src/ui` | Interface |

Change the project through `edit()`, `editStand()` or `editTier()` in `src/app/store.ts`. They validate the result, respect locks and linked stands, and record undo.

## Design background

`docs/brief.txt` is the original product brief. `docs/studies/six-directions.html` holds the six interactive design studies; open it in a browser. The app combines Model Table and Workbench.

`.source/` holds the raw city downloads behind `public/context`. It is ignored by git. `scripts/city_data.py` rebuilds the extracts.

## Limits

- Sightlines, structure, clearances and accessible spaces are concept estimates. They do not certify code compliance.
- Projects are saved in this browser profile. Export JSON to keep or share a copy.
- City buildings come from OpenStreetMap and Overture Maps. Missing heights are estimated and counted in the site panel. Credits are in `public/context/NOTICE.txt`.
- WebGL 2 is required for the 3D views. Plan, Section and Mosaic still work without it.
