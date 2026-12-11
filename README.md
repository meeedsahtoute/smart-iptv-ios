# SmartIPTV

Production-ready iOS IPTV player built with **React**, **Vite**, **TypeScript**, **Tailwind CSS**, **HLS.js**, and **Capacitor** (`com.assahtout.smartiptv`), configured to compile into an unsigned `.ipa` via GitHub Actions for sideloading with **LiveContainer** or **SideStore**.

## Features

- **Native iOS CORS Bypass (`CapacitorHttp`):** All Xtream (`player_api.php`), Active Code, and M3U playlist requests run through Capacitor's native HTTP layer on iOS.
- **iOS ATS & Background Audio:** `NSAllowsArbitraryLoads = true` for `http://` IPTV streams and `UIBackgroundModes` (`audio`) configured in `Info.plist` and enforced in CI.
- **3 Login & Activation Modes (with Multi-Profile `localStorage` Persistence):**
  1. **Active Code (Smart+ / Smart X2 Mode):** Resolves `{ code, mac, device_id }` against a customizable activation endpoint or built-in local code-to-credentials mappings.
  2. **Xtream Codes API:** Authenticates via `player_api.php`, displays account status & expiration, and loads Live TV, Movies (VOD), and Series (with Season/Episode browser).
  3. **M3U / M3U8 Playlist:** Remote URL fetch or raw `#EXTM3U` paste with a fast client-side `#EXTINF` parser.
- **Hybrid iOS Video Player (`VideoPlayer.tsx`):**
  - Native iOS `<video>` HLS playback (`canPlayType('application/vnd.apple.mpegurl')`) + `hls.js` MSE fallback with `playsInline`.
  - `.m3u8` vs `.ts` stream format switcher for Xtream Live streams.
  - Auto-retry + manual retry error recovery and an in-player quick channel switcher drawer.

## Local Development

```bash
npm install
npm run dev
```

Verify TypeScript & production bundle:

```bash
npm run build
```

## Automated Unsigned `.ipa` Build (GitHub Actions)

Push to `main` or manually trigger **Build Unsigned iOS IPA** (`workflow_dispatch`) in GitHub Actions (`.github/workflows/build-ipa.yml`). Download the `SmartIPTV-unsigned-ipa` artifact containing `SmartIPTV-unsigned.ipa` and install via SideStore or LiveContainer.
