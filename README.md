# Webblox

An experimental browser-hosted Roblox WebClient launcher. This repository starts with a reproducible vendor downloader and a cross-origin-isolated player shell.

## Requirements

- Node.js 20+ (for built-in `fetch`)
- npm
- A modern Chromium-based browser
- A top-level origin that can send COOP/COEP headers (not an iframe embed)

## Install and retrieve the official WebClient vendor

```bash
npm install
npm run fetch:vendor:core
```

The core-only command downloads the engine bootstrap files and pins the matching metadata and application flags. To download every content file listed in Roblox's metadata:

```bash
npm run fetch:vendor
```

The full vendor set is large. The downloader skips existing files and can be rerun to retry failed downloads. It writes the resolved version to `public/vendor/webblox/engine/version.json` and the matching flags to `PinnedFlags.json`.

## Run locally

```bash
npm run dev
```

Open the printed localhost URL in a top-level tab. Do not iframe the player. COOP and COEP response headers are configured in `vite.config.js`; the player needs cross-origin isolation for shared WebAssembly memory and pthreads.

Enter a Roblox game URL or place ID on the launcher. The player shell loads `WasmPlayer.js` with `window.__wasmLoaderContext` initialized first.

## Current status / important limitations

- Vendor retrieval and a minimal player shell are the first milestone.
- The launcher currently accepts a place ID or `/games/<placeId>` URL. Search UI and game metadata lookup are not wired yet.
- A successful game join requires a Roblox-authenticated session and Roblox's supported networking path. This starter intentionally does **not** scrape `.ROBLOSECURITY` cookies from another browser, read another app's IndexedDB, or persist session tokens. Do not paste session cookies into the app.
- The Wisp transport, service-worker request bridge, join-response parsing, and WebTransport game connection are not implemented yet. The browser shell alone does not make game joining functional.
- Roblox can change or restrict its WebClient endpoints at any time. Use only accounts and content you are authorized to access, and review Roblox's terms before distributing a client.

## Layout

- `scripts/fetch-webclient.mjs` — resolves the current WebClientApp build, downloads metadata and matching flags, and retrieves core/all vendor files.
- `public/vendor/webblox/engine/` — downloaded official vendor files (not committed by default).
- `player.html` — top-level player document with required host DOM IDs.
- `src/player.js` — sets the loader context and loads `WasmPlayer.js`.
- `vite.config.js` — serves COOP/COEP headers in dev and preview.

## Next milestones

1. Validate the current WebClient build and core file startup.
2. Add Roblox game search and place details.
3. Implement a documented, user-consented authentication flow.
4. Design a secure networking bridge and test it against Roblox's current requirements.
5. Add join flow, server selection, loading/error states, and input/audio polish.
