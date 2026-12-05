# Irchel Go

Irchel Go is a location-based augmented-reality experience for exploring the University of Zurich's Irchel campus and other mapped territories. As you move through a mapped area, animal encounters appear in your camera view.

## How to play

1. Open the experience on a compatible mobile device and allow camera and location access when prompted.
2. Tap **Start Game!**
3. Keep your camera pointed at a well-lit surface while the AR view starts.
4. Explore the mapped areas to encounter animals. Moving to a new area or exploring further can lead to another encounter.
5. Tap **Help** for location and AR status, or **Stop AR** to return to the welcome screen. After closing an AR session, use **Take Survey** to open the survey in a new tab; its link records the AR mode, areas where animals appeared, total placed encounters, and distinct animal types.

The experience uses WebXR when available and can use 8th Wall as a fallback. Camera, location, and AR availability depend on the device, browser, permissions, and network context.

Animals appear about 3 m away when the detected surface allows it, or at the furthest supported point on shorter surfaces. A pulsing locator marks each animal's position for the first 8 seconds of an encounter. When the animal is outside the camera frame, an on-screen arrow points toward it.

## Mapped areas

The experience includes mapped territories for Irchel, Bülach, Swiss cantons, and Germany. Irchel and Bülach encounters are associated with their named areas. Encounters in Germany and, by default, Switzerland draw from the active animal roster. In the optional simple-animal mode (`?simple=1`), Swiss encounters follow the configured canton assignments.

Animal encounters are exploratory and designed to connect movement through geographic areas with discovery in AR; they are not a navigation or wildlife-identification tool.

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
