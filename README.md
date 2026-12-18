# FrameForge Mobile — Android cinematic studio starter

A mobile-first procedural 3D scene studio designed conservatively for a Samsung Galaxy M35 with 4 GB RAM.

## Included
- Responsive browser dashboard / installable PWA shell
- Three.js procedural 3D scene with animated escape pod, planet, stars, lighting, fog and camera motion
- Scene controls and atmosphere presets
- Audio file upload and playback controls
- Optional Gemini scene-direction request using a key supplied by the user
- Short WebM canvas recording (3–30 seconds)
- Project settings export/import as JSON

## Important limitations
This is a **starter prototype**, not a finished automatic film generator.
- The current export records the viewport to WebM; it does not mux narration/music into the rendered video.
- It does not yet include a character modelling/rigging system, automatic lip-sync, AI asset generation, full timeline editor, MP4 encoding or cloud render queue.
- Browser GPU rendering on a 4 GB phone is limited. Use short 720p previews first. 1080p is best attempted only for short simple scenes; Android may kill the tab due to memory pressure or heat.
- The browser needs internet to load Three.js from jsDelivr and to call Gemini. The app shell can be cached, but the 3D library is not bundled locally in this starter.
- Gemini API keys entered in this browser are visible to the device/browser. Do not host this app publicly with a shared key. The Gemini API has quotas and availability limits.
- Android browsers may pause recording when the screen sleeps. Keep the screen on and the app foregrounded.

## Run on Android

The app must be served from HTTPS or localhost for module imports, service workers and PWA installation.

### Easiest free option: GitHub Pages
1. Create a GitHub account if you do not have one.
2. Create a new **public** repository, e.g. `frameforge-mobile`.
3. Upload all files in this folder to the repository root.
4. In repository Settings → Pages, select deploy from branch `main`, folder `/ (root)`.
5. Open the generated HTTPS Pages URL in Chrome on the Galaxy M35.
6. Chrome menu → **Add to Home screen** or **Install app**.

GitHub Pages hosts static files at no charge for public repositories, subject to its terms and limits. It does not provide a GPU server; rendering occurs on your phone.

### Local testing
If you have a computer later, run a static server from this folder:
`python -m http.server 8080`
Then open `http://<computer-lan-ip>:8080` on the phone while both devices share Wi-Fi. Service worker/PWA features require HTTPS or localhost, so use GitHub Pages for installation.

## Recommended M35 settings
- Preview: 1280×720, 24 fps, 3–8 seconds, simple scene.
- Final: 1920×1080, 24 fps, 3–5 seconds initially.
- Keep browser zoom at 100%; close other tabs/apps.
- Avoid many 4K textures, high-poly meshes, real-time global illumination, dense particles and multiple shadow-casting lights.
- Let the phone cool between renders.

## Gemini
Get a key at https://aistudio.google.com/app/apikey.
The prototype sends a text prompt to Gemini 2.0 Flash. Model identifiers and free quotas may change; if the request fails, check current AI Studio model availability and quota. Never commit an API key into the repository.

## Project files
- `index.html` — dashboard
- `styles.css` — mobile UI
- `app.js` — Three.js scene, controls, recording, Gemini request
- `manifest.webmanifest` — PWA metadata
- `sw.js` — service worker cache
