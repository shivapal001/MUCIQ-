# MUSIQ — Official Website

A cinematic, scroll-driven product site for MUSIQ. Built with vanilla ES modules, Vite and Three.js. No framework, no backend, no third-party runtime services.

## Run locally

```bash
cd website
npm install
npm run dev
```

Open the URL printed by Vite. To view the intro again, add `?intro=1`; otherwise it plays once per browser session.

## Production build

```bash
npm run build
npm run preview
```

The deployable site is `website/dist/`. Upload that directory to any static host (Cloudflare Pages, Netlify, Vercel, GitHub Pages, S3, nginx). There is no server-side component and no build-time secret.

For a subdirectory deployment, the Vite `base` is already `./`, so relative assets and the APK link keep working. Serve `.apk` files as `application/vnd.android.package-archive` when your host lets you set MIME types; browsers will still download them without it.

## Content and assets

| What | Where |
| --- | --- |
| APK (production) | `public/assets/downloads/musiq-v1.1.0.apk` |
| APK (previous 1.0.0, debug-signed, not linked) | `public/assets/downloads/musiq-v1.0.0.apk` |
| In-app update manifest | `public/assets/downloads/update.json` |
| Real app screenshot | `public/assets/musiq-home.png` |
| Brand / social image | `public/assets/musiq-feature-graphic.png` |
| Icon | `public/assets/musiq-icon.png` |
| Support QR | `public/assets/qr/musiq-upi-qr.png` |
| Intro film (landscape) | `public/assets/video/musiq-intro-desktop.mp4` (1280×720, 10.2 MB) |
| Intro film (portrait) | `public/assets/video/musiq-intro-mobile.mp4` (720×1280, 5.0 MB) |

### Intro films

The first screen plays the promo film for the visitor's orientation: the landscape cut on wide screens, the portrait cut when the window is taller than it is wide. Both are 9.04 s and are chosen before playback in `src/main.js`:

```js
promoVideo: {
  desktop: './assets/video/musiq-intro-desktop.mp4',
  mobile: './assets/video/musiq-intro-mobile.mp4'
},
```

To re-cut a film, replace the file with the same name (H.264/AAC, ideally under 15 MB) or point `promoVideo` somewhere else. Keep the two cuts the same length so both orientations feel the same.

The film plays with its own soundtrack on, for both cuts, and there is no mute control: the intro is always presented as sound-on. Browsers only allow audible autoplay once the visitor has interacted with the page, so the intro tries an unmuted start first; if that is refused it begins muted and silently turns the sound on at the first tap or key press. The film starts when the loading screen ends so its music never plays over it. It has custom play/pause, a progress bar and Skip intro. If a file is missing, unreadable or playback is refused even muted, the built-in animated MUSIQ intro takes over.

### Updating the APK

Add the new signed APK to `public/assets/downloads/` and update the visible version, size and release notes in `index.html` plus `apkUrl` / `apkVersion` / `apkSize` in `src/config.js`, and the matching `update.json`. The download button points to the local file — never to a third-party mirror.

### In-app update manifest

`public/assets/downloads/update.json` is what installed MUSIQ builds poll to discover new releases. It lists the latest `versionCode` / `versionName`, the APK location, its byte size, its SHA-256, release notes, and whether the release is mandatory. Publish a new release by uploading `musiq-vX.Y.Z.apk` next to the manifest and editing that one JSON file — see `../UPDATE_RELEASE_GUIDE.md` for the full checklist. `_headers` keeps the manifest uncached so a release goes live immediately, while APKs stay cacheable.

The included production APK is the 1.1.0 release build (`8,107,009 bytes`, about 7.7 MB), signed with MUSIQ's permanent release key (certificate SHA-256 `79ef398bee3470e8cd58fa7ae7298b84e16c19fc1e9b426f1017d98d66c4597b`). The older `musiq-v1.0.0.apk` is kept for reference only: it is debug-signed and nothing on the site links to it. Remove it once no historical build is needed.

### Other platforms

The download section also shows **Windows & macOS** and **iOS** cards marked “In development”. They are informational only — no download link, no fake file. When a desktop or iOS build exists, replace the matching `platform-card` in `index.html` with a real download button and add its file to `public/assets/downloads/`.

## Deploy on Vercel

The repository is a monorepo; the site lives in `website/`, so create the Vercel project with the repository root and set:

| Setting | Value |
| --- | --- |
| Root Directory | `website` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm install` (default) |
| Node.js Version | 20.19 or newer (Vite 7 requirement) |

`vercel.json` in this directory repeats those settings and adds the response headers that matter for the in-app updater:

- `/assets/downloads/update.json` → `Cache-Control: no-store` and `application/json`, so a fresh release is visible immediately.
- `/assets/downloads/*.apk` → `application/vnd.android.package-archive`, cacheable for a day.

`public/_headers` does the same job on hosts that support that syntax (Cloudflare Pages, Netlify). Vercel ignores it, so keep both files in sync when the header rules change. Vite copies `public/` into `dist/`, which is how the APKs, videos and the update manifest reach the deployment.

The current production APK is tracked in git even though `*.apk` is ignored elsewhere in the repository (see the exception in the root `.gitignore`), because the deployed site must serve it. When you publish a new version, update that exception to the new file name and keep older APKs out of git: the old debug-signed 1.0.0 build is intentionally untracked and `vercel.json` also redirects its URL away, so it can never be downloaded from the deployment.

## Motion and fallbacks

- `prefers-reduced-motion` disables the intro auto-advance, scroll camera motion, particles and marquee movement, and renders the sound field as a still frame.
- Three.js is imported only when the 3D hero starts, and rendering pauses when the hero or tab is offscreen.
- The 3D phone is replaced by a CSS device with the real screenshot when WebGL is unavailable or the scene fails to initialise.
- The sound section uses a lightweight 2D canvas field and only animates while visible.
- The intro video is never required for the site to work.

## Responsive check

Start the preview server in one terminal:

```bash
npm run preview -- --host 127.0.0.1 --port 4173
```

Then run the browser check in another:

```bash
npm run test:ui
```

It checks desktop, tablet and mobile widths for horizontal overflow, console errors, scene initialisation, the real APK response and support/privacy links, and writes screenshots plus `report.json` to `website/.artifacts/`.
