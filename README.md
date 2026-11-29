# The Lantern House

**A 404 page for the haX.baby 404 Hackathon (world: Haunted, "The Last Transmission").**

Live site: https://lantern-house-404.vercel.app · Try a missing page: https://lantern-house-404.vercel.app/about-us

![The ghost of /about-us remembers its name and floats into the Study](docs/right-door.png)

## The problem

A broken link is a dead end. Most 404 pages say "not found", show a joke, and leave you to guess where to go next. You lose the page and you lose your place, and it feels like your mistake.

## The idea

The Lantern House is a crooked old house at the end of the internet, where web addresses go when they stop working. Night, fog, moonlight through a tall window, and a hallway of four doors. Each door is a real room of this site.

When you open an address that does not exist, it turns into a small, sad ghost **made of the letters of that address**. The ghost of `/about-us` is built from A, B, O, U, T, -, U, S. But it has forgotten the **first letter of its own name**: it whispers `_BOUT-US`, and without that letter it cannot find its room.

1. **You type the missing letter.** On a keyboard, just press it; on a phone, tap it on the letter pad. Your keystroke is the fix.
2. **The right letter** flies in out of the dark and lands on the ghost. It becomes whole, glows, smiles, and floats down the hallway to the room it most likely belonged to (guessed from the words in your address: `/about-us` → Study, `/projetcs` → Workshop, `/blgo` → Letter Room). That door creaks open with warm light, the ghost's letters spell the room's name above it, and a big **Go to the Study →** link appears.
3. **A wrong letter** wakes a *different* lost ghost behind one of the doors. Twelve of them live in the house, each with a tiny story: a shopping cart still keeping one red sock warm, a grandmother's dal recipe, a sea webcam that still hears the waves. They are collected in the Ghost book. One more ghost is hidden; its name starts with a question mark.
4. **Your lantern** follows the mouse, a finger or the arrow keys. The letter ghost drifts after its light.
5. Come back after getting lost again, and your earlier lost addresses are **scratched on the wall** above the doors (kept only in your own browser).

The plain way out is always on top: "Error 404: there is no page at this address", with **Go to the home page** (works in a fresh tab with no history) and **Go back** (only shown when you came from this site). When the address looks like a real page, the top bar asks "Looking for Study?" before you play at all.

| First view | A wrong letter wakes another ghost |
|---|---|
| ![The ghost of /about-us in the hallway, missing its first letter](docs/first-view.png) | ![MBOUT-US? A wrong letter wakes the ghost of /grandmas-dal](docs/wrong-letter.png) |

## What the lost destination represents

Every missing page is someone who forgot one small thing about themselves. Getting lost is not your mistake. You only need to remember one letter, and the house walks the ghost home.

## Features

- Real **HTTP 404** for every missing route, shallow, nested or with a trailing slash (also `/404`). Only `/404.html`, the page file itself, answers 200.
- 3D hallway built from code with three.js: procedural textures, fog, moonbeam, dust, crooked doors with brass name plates, a lantern light and the letter ghost. No model files.
- The HTML layer works on its own: text, Home/Back, the letter pad and the doors are real links and buttons, readable by screen readers, usable by keyboard (letter pad is one Tab stop with arrow keys, Home and End; keys 1–4 open the rooms).
- No GPU or no WebGL: a flat hallway with the same ghost drawn in HTML and the same choices.
- English, Hindi and Spanish for every line, including all twelve stories; picked from your browser language, switchable at any time.
- Sound is **off** until you press Sound: wind, a far-away music box, creaking doors, chimes and a ghostly hum, all made with the Web Audio API (no audio files). Every sound has a caption on screen.
- `prefers-reduced-motion`: no fade from black, no camera drift, no flicker, the ghost and doors move without animation.
- Works offline: after one visit, a missing address still shows the house (three.js included in the cache).
- No trackers, no cookies, no third-party requests.

## How it is built

Plain HTML, CSS and JavaScript modules served as static files. No framework.

```
public/
  index.html, study/, workshop/, letters/   the four rooms (HTTP 200)
  404.html                                  the Lantern House, served for every missing route
  assets/core.js                            address → ghost name, route guessing, story order (pure, unit-tested)
  assets/strings.js                         all text in three languages
  assets/house.js                           page behaviour, letter pad, flat fallback, 3D loading
  assets/world.js                           the three.js hallway, ghost and animations
  assets/sound.js                           Web Audio sounds with captions
  assets/vendor/three.min.js                three.js subset (only the classes the hallway uses)
  sw.js                                     offline copy of the 404 page (network first)
scripts/vendor-three.mjs                    rebuilds the three.js subset (npm run vendor)
serve.mjs                                   local server that behaves like the live host
vercel.json                                 static hosting settings
```

### 404 routing

The site is static on Vercel. A `404.html` at the output root is served for every path that has no file, **with status 404**. Clean URLs are off, so `/404` is a missing page too instead of an alias for `404.html`, and there is no trailing-slash redirect, so `/ghost/` answers 404 directly. All asset links are root-relative (`/assets/...`), so nested missing paths like `/a/b/c` load styles and scripts correctly.

The service worker only answers with its cached copy when the network fails. Online, the real server response (and its 404 status) is passed through unchanged.

### Performance

The text, letter pad and an HTML ghost paint first. On laptops and desktops the 3D hallway (three.js subset, about 125 KB gzipped) starts as soon as the page is idle after loading; on touch devices it starts at the first touch or scroll, or after 5.5 s, so a phone's first screen stays fast. The scene is built in small steps, shaders compile in the background, rendering pauses when the tab is hidden, the pixel ratio is capped at 1.5, and devices that would render WebGL in software keep the flat hallway.

## Run it locally

Needs Node.js 18 or newer. No install step to run the site.

```bash
npm start          # http://localhost:4040 (set PORT to change it)
npm test           # unit tests for the address, route and story logic
```

Check the status codes:

```bash
curl -I http://localhost:4040/this-route-does-not-exist   # HTTP/1.1 404 Not Found
curl -I http://localhost:4040/deep/lost/page              # HTTP/1.1 404 Not Found
curl -I http://localhost:4040/                            # HTTP/1.1 200 OK
```

Browser checks (status, the letter puzzle, keyboard, sound captions, three languages, phone width, reduced motion, no-WebGL fallback, offline, 15 screen sizes) are in `e2e/` and use Playwright:

```bash
npm i -D playwright && npx playwright install chromium
node e2e/check.cjs http://localhost:4040
node e2e/offline.cjs http://localhost:4040
node e2e/responsive.cjs http://localhost:4040
```

The checks expect the 3D hallway; on a machine without a GPU the page correctly falls back to the flat hallway, so run them with `ALLOW_FLAT=1`.

To rebuild the three.js subset after changing which classes `world.js` uses: `npm install && npm run vendor`.

## Checked

- `curl -I`: `/ghost`, `/ghost/`, `/deep/lost/page`, `/404` → 404; `/`, `/study`, `/workshop`, `/letters` → 200.
- Browser check: 64 checks pass (laptop 1366 px, phone 360 px, a fresh tab, reduced motion and a no-WebGL run), with no console errors besides the browser's own note that the document returned 404.
- 15 screen sizes from 320 × 640 to 2560 × 1440 (portrait and landscape phones, tablets) × English, Hindi, Spanish: no sideways scroll, nothing cut off, every door at least 44 px wide.
- axe-core: 0 violations on the 404 page (start, wrong letter, found; three languages; 1366 px and 360 px) and on the four rooms.
- Lighthouse (on the same page served with status 200, since Lighthouse refuses 404 documents): Performance 99–100 on mobile and 76–93 on desktop (the 3D hallway starts right after load on desktop, and a fresh browser's first WebGL context counts as blocking time). Accessibility 100, Best Practices 100, SEO 100, layout shift under 0.01.

## Credits

- 3D: [three.js](https://threejs.org) r169, MIT License (`public/assets/vendor/LICENSE-three.txt`).
- Font: [IM Fell English](https://fonts.google.com/specimen/IM+Fell+English) by Igino Marini, SIL Open Font License 1.1 (`public/assets/OFL-IMFellEnglish.txt`).
- Sounds are generated in the browser; no audio files are used. All textures are drawn in code.

## AI disclosure

AI_DISCLOSURE_PLACEHOLDER

## License

MIT

---

Made by **Wageesha Tripathi** · [LinkedIn](https://www.linkedin.com/in/wst2002/) · [Email](mailto:tripathiwageesha2002@gmail.com) · [GitHub](https://github.com/WST2002)
