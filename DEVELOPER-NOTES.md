# IrchelGO developer notes

## Project overview

IrchelGO is a Vite + React + TypeScript mobile AR experience for the University of Zurich's Irchel campus. It prefers WebXR plane detection, with 8th Wall world tracking as a fallback.

## Runtime architecture

- `src/main.tsx` bootstraps the React app and mounts `App`.
- `src/App.tsx` coordinates AR sessions, encounter history, and the full-screen layout. `src/hooks/useTerritoryTracking.ts` loads the territory map and watches GPS; Help, diagnostics, and WebXR overlay UI live in focused components under `src/components/`.
- WebXR uses React Three Fiber's `Canvas`, `@react-three/xr`, and `src/components/AnimalEncounter.tsx` for horizontal-plane hit testing and placement.
- `src/components/RedWalls.tsx` visualizes wall planes detected through WebXR.
- `src/utils/eightWall.ts` lazily loads the 8th Wall runtime and runs its separate Three.js camera/tracking pipeline. Do not run WebXR and 8th Wall camera pipelines concurrently; stop 8th Wall when leaving that mode.
- Browser camera, motion sensor, and geolocation integrations belong in `src/utils/*`, not in React components.

### WebXR and 8th Wall

`src/App.tsx` creates one module-level XR store with plane detection and hit testing enabled. `enterAR()` must remain behind an explicit user gesture; automatic session offer is disabled.

Animal placement targets 3 m horizontally from the camera's ground projection along the hit direction. WebXR checks the detected plane polygon and uses the far edge when the 3 m target falls outside it. If plane bounds are unavailable, it uses 3 m only when the hit supports it, otherwise retaining that hit. 8th Wall estimates available extent from same-plane hit samples; feature-point plane estimates use their support points, so these fallback extents are approximate. A pulsing beacon with a wider ground ring marks the animal's location for 8 seconds after placement in both AR modes. A camera-facing arrow points toward the animal while its position is outside the camera frame; this uses frustum visibility and does not detect occlusion by real-world objects.

The welcome screen is rendered immediately. The app waits two seconds before requesting camera access and starting GPS area matching. Permission failures stay on the welcome screen and are reported in Help; do not restore a separate permission-denied page.

The WebXR scene provides ambient and directional lights for the final GLB models' PBR materials. Keep scene lighting enabled when changing the Canvas/XR setup; without lights, standard glTF materials render nearly black.

The 8th Wall runtime comes from `@8thwall/engine-binary`. The Vite plugin in `vite.config.ts` serves it during development and emits the runtime files into `dist/xr-runtime/` for production. Keep the runtime lazy-loaded rather than bundling its large binaries with the main app. Preserve the distributed `LICENSE` file and visible attribution in 8th Wall mode.

Changes to camera, tracking, plane detection, or placement should be validated on physical devices. A successful build cannot verify permissions, world tracking, or real surface detection.

## Canton and animal data

`public/data/map.geojson` is the only territory dataset used by the app. Each feature has an `area`, a unique `fid`, and a `source` identifying Irchel, Bülach, Switzerland, or Germany. Runtime map selection flags are no longer used.

Irchel and Bülach encounters use the animal assignment configured for their `area`. Germany and Switzerland use a random animal from the active roster for every encounter. The active roster is final animals by default and the simple roster with `?simple=1`. For Switzerland only, `?simple=1` instead uses the existing per-canton simple assignments keyed by English canton name. The Swiss canton boundaries included in `public/data/map.geojson` originate from the geoBoundaries `gbOpen CHE ADM1 2022` dataset sourced from swisstopo; attribution refers to [swisstopo's geodata terms](https://www.swisstopo.admin.ch/en/home/meta/conditions/geodata/ogd.html).

Irchel area assignments used by the main game:

| Area | Simple Animals | Final Animals |
|---|---|---|
| park | Fox, Hedgehog | Hedgehog, Badger |
| lake | Fish, Duck | Serpentine, Dragonfly |
| tram-path | Lizard, Cat | Semi |
| mensa | Lion, Bear | Rodent, Boar |
| geo | Butterfly, Crystal | Panda, Otter |
| goats | Ibex, Mink | Stag |
| bar | Monkey, Cow | Dormouse |
| hilltop | Crow, Eagle | Fox |
| building | Dwarf, Mouse | Bird |

Animal definitions live in `src/animals/`; the registry and encounter selection live in `src/utils/animals.ts`. `CreatureModel.tsx` supplies the shared stylized geometry for every species, including fox. Each species module defines two animal variants with unique IDs, names, and color palettes.

The main game uses the **Final Animals** column by default for Irchel and Bülach areas. Add `?simple=1` to use the procedural **Simple Animals** assignments instead. Swiss simple-mode encounters use the previous canton-specific species assignments. The standalone `?animal=1` gallery retains its Simple/Final selector.

To add or replace an encounter variant:

1. Define a unique ID, display name, model, and palette in the relevant species module.
2. Register the definition in `src/utils/animals.ts`.
3. Add the ID to the appropriate runtime assignment in `src/utils/territories.ts` (or it may be selected randomly for a canton).
4. Confirm the ID resolves through `getAnimalDefinition()` and the model renders in both WebXR and 8th Wall.

All variants of a species share the procedural geometry in `src/animals/CreatureModel.tsx`; colorways and names are defined in the species module. Keep species-defining anatomy visible at the gallery's viewing scale, and extend `tests/utils/animals.test.ts` when adding or redesigning a model. These tests check generated Three.js geometry, not rendered visual fidelity or biological accuracy, so inspect significant shape changes in the `?animal=1` gallery as well.

Final animal GLBs are stored directly in `public/models/` and use Meshopt geometry compression, 1K WebP textures, and a 50% mesh simplification target. This lossy profile reduced the 13 models from about 1,300 MiB to about 103 MiB (92% smaller); inspect animals visually before publishing. All models are static meshes with no skins. The hedgehog is a static bake of its default pose. The app loads models through Three.js's Meshopt decoder. GLB models are uniformly scaled so their longest bounding-box dimension is 1.4 m; Dragonfly is the exception, with its width normalized to 1.8 m. Models are centered horizontally and grounded using their measured mesh bounds before placement. Definitions are registered in `src/animals/finalAnimals.ts` and render in both WebXR and 8th Wall; add their IDs to the relevant area assignments in `src/utils/territories.ts` to make them eligible in gameplay.

Reference pages consulted for the current model shapes:

- [Lizard](https://en.wikipedia.org/wiki/Lizard) — elongated body, four jointed limbs, and tapering tail.
- [Hedgehog](https://en.wikipedia.org/wiki/Hedgehog) — compact body, pointed snout, and dense spines.
- [Marmot](https://en.wikipedia.org/wiki/Marmot) — stocky rodent proportions, short limbs, and rounded head.

These are stylized low-poly interpretations. No reference images or third-party model assets are copied into the project.

Area entry and GPS movement select randomly from the feature's animal pool. The default move-on distance is 10 m; `?outside=1` changes only that distance to 25 m. A camera turn of at least 90 degrees can trigger a new encounter with a 30% chance, subject to a 15-second cooldown.

## Development and validation

Run commands from the repository root:

- `npm install`
- `npm run dev -- --host` — Vite dev server accessible on the local network.
- `npx localtunnel --port 5173` — optional HTTPS tunnel for browser/device permission testing.
- `npm run build` — TypeScript compilation followed by the Vite production build.
- `npm test` — run all Vitest unit and component tests in `tests/` (`npm.cmd test` in PowerShell if `npm` is blocked by the execution policy).
- `npm run preview` — preview the production build.

When testing diagnostics, append `?debug=1` to the URL. The default view hides developer-only diagnostics. Session lifecycle and throttled hit-test samples are written to the browser console and retained in a copyable log; consecutive no-hit samples are condensed into a timestamp range. DOM overlay support is device/browser dependent.

Use `?force8thwall=1` to make the Start button launch 8th Wall directly instead of selecting WebXR. `?outside=1` changes the movement distance, and `?simple=1` opts gameplay into the procedural animal roster. `?animal=1` opens a standalone animal gallery; it skips XR support checks and animal-area loading/GPS access. Query flags can be combined, but the gallery takes precedence when `animal=1`. Camera and location permission prompts start two seconds after the welcome page appears. If access is denied, the welcome page remains visible; the Help panel reports the access status.

For localtunnel testing, run the dev server and tunnel in separate terminals. Vite is configured to allow generated `.loca.lt` subdomains and to fail rather than switch away from port 5173. This is a local-development workaround for browser APIs that need a secure context; it is not part of deployment.

Android USB debugging notes:

1. Connect the device, enable **File transfer**, and confirm authorization with `adb devices`.
2. Run `adb reverse tcp:5173 tcp:5173`.
3. Use Firefox `about:debugging#/setup` to inspect Android remote debugging.

The test suite covers animal registry, generated anatomy cues, and encounter logic; GeoJSON location matching; AR path selection; and debug-log summaries. It cannot verify visual fidelity, real camera/GPS permission prompts, WebXR plane tracking, or 8th Wall world tracking; inspect model changes in the gallery and validate AR behavior on supported physical devices. There is no separate lint script configured.

## Deployment

GitHub Pages is configured for a project site at `/IrchelGO/` by `.github/workflows/deploy-pages.yml`. The workflow builds and publishes `dist`. Keep the app's base-path-aware data, welcome-art, and runtime URLs intact.

Deploy the complete `dist` output, including `data/map.geojson` and `xr-runtime` files. Device camera, geolocation, and AR APIs require a secure context on deployed sites. Preserve the 8th Wall license and attribution.

## Code conventions

- TypeScript with semicolons and double-quoted strings.
- Prefer small utility functions for browser/device logic.
- Keep WebXR scene code near the React Three Fiber/XR components and isolate alternate SDK integrations in their own utilities.
- This is a real-time mobile/AR app; validate behavior with browser permissions and device capabilities in mind.
- Use the existing `App.tsx`, `components/`, `animals/`, and `utils/` boundaries unless a new subsystem warrants a distinct structure.

## Dependencies and project checks

The app uses React 19, `@react-three/fiber`, `@react-three/drei`, `@react-three/xr`, `three`, and `@8thwall/engine-binary`. The primary build target is a browser app.
