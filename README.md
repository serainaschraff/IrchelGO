# IrchelGO

IrchelGO is a mobile augmented-reality experience for exploring the University of Zurich's Irchel campus and the cantons of Switzerland. Depending on the player's GPS location, the app selects one of the animals assigned to that area and places it on a detected horizontal surface.

## Features

- WebXR plane detection is the preferred AR mode.
- 8th Wall world tracking is available as a fallback on supported devices.
- Swiss canton boundaries are stored in GeoJSON; animal assignments are generated at runtime.
- Each animal species has two named color variants. Mink replaces marmot as the non-ibex encounter in the goats area.
- Help and developer diagnostics are available in the app.

## Requirements

- Node.js and npm
- A modern browser
- For AR, a compatible phone or headset with camera, motion sensor, and location access

Camera, geolocation, and AR permissions generally require a secure context (`https://`). `http://localhost` is treated as secure by many browsers, but a plain-HTTP local-network address is not.

## Run locally

Install dependencies and start Vite:

```sh
npm install
npm run dev -- --host
```

For testing browser permissions from another device or a non-localhost origin, open a second terminal and run:

```sh
npx localtunnel --port 5173
```

Open the HTTPS URL printed by LocalTunnel. Keep the Vite server running in the first terminal. For USB-connected Android testing, ADB port forwarding is another option; see [DEVELOPER-NOTES.md](./DEVELOPER-NOTES.md).

## Build and preview

```sh
npm run build
npm test
npm run preview
```

The easiest way to run the test suite is `npm test` from the project root (or `npm.cmd test` in PowerShell if script execution blocks `npm`). It runs all Vitest tests under `tests/`. These cover deterministic application logic and selected UI; they do not simulate or validate real device camera access, GPS permissions, WebXR tracking, or 8th Wall world tracking.

The production build is written to `dist/`.

## Animal areas and variants

The app loads territories from [`public/data/map.geojson`](./public/data/map.geojson), which combines Irchel, Bülach, Swiss canton, and Germany features. Animal assignments are applied at runtime by [`src/utils/territories.ts`](./src/utils/territories.ts): Irchel and Bülach use area-based assignments; Germany and Switzerland choose randomly from the active roster, except Swiss simple mode, which retains the configured canton-specific assignments. The former `?ch=1` and `?buli=1` map-selection flags are no longer used.

Animal definitions and their shared procedural species models are in [`src/animals/`](./src/animals/). The registry and encounter selection are in [`src/utils/animals.ts`](./src/utils/animals.ts). Anatomy-focused model tests live in [`tests/utils/animals.test.ts`](./tests/utils/animals.test.ts). See [DEVELOPER-NOTES.md](./DEVELOPER-NOTES.md) for the Irchel territory pairs, model design notes, and steps for adding or changing variants.

## AR placement and troubleshooting

Encounters target a point 5 m horizontally from the user's ground projection, in the direction of the surface hit. WebXR uses the detected plane polygon to place at 5 m when that point is on the surface; otherwise it uses the furthest point along that direction within the same polygon. If plane bounds are unavailable, it uses the 5 m target only when the hit itself supports that distance, otherwise retaining the valid hit. 8th Wall samples hit points on the same horizontal surface and uses the furthest supported sample to determine whether 5 m is reachable; this edge estimate is approximate, and estimated planes use their supporting feature points. Device tracking and a headset's guardian or boundary may further restrict usable surfaces.

For devices without a usable WebXR path, the app can use the separate 8th Wall tracking pipeline. Keep its camera pipeline separate from WebXR.

Use the **Help** panel for user-facing status, including the active AR system and whether a confirmed or estimated plane was used. Append `?debug=1` to show developer diagnostics; the on-page log condenses consecutive no-hit samples into a timestamp range and can be copied after leaving AR. Add `?force8thwall=1` to start 8th Wall instead of WebXR. `?outside=1` changes the GPS move-on distance from 10 m to 25 m; it does not change the AR placement distance. `?animal=1` opens a standalone, tap-to-advance animal gallery; it uses no GPS or AR session. Flags can be combined, for example `?debug=1&force8thwall=1`.

The welcome screen appears before camera and location permission prompts, which begin after a two-second delay. If either permission is denied, the welcome page remains visible and the Help panel reports the access status.

AR behavior depends on the device, browser, permissions, lighting, and detected surfaces. A successful build does not verify camera access, tracking quality, or placement on a physical device.

## Deployment

GitHub Pages is configured through [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml). The project-site URL is `https://serainaschraff.github.io/IrchelGO/`; set the repository's Pages source to **GitHub Actions** and push to the configured branch to publish.

Deploy the complete `dist/` output, including `data/map.geojson` and the 8th Wall runtime files. Test the deployed HTTPS site on the target devices and preserve the 8th Wall license and attribution.

## More developer information

See [DEVELOPER-NOTES.md](./DEVELOPER-NOTES.md) for the architecture, development commands, device-debugging guidance, animal assignments, project conventions, and deployment details.
