# KLST 1404 AM · The Last Transmission

**A 404 page for the haX.baby 404 Hackathon (world: Haunted).**

Live site: https://radio-404.vercel.app · Try a missing page: https://radio-404.vercel.app/deep/lost/page

![Holding the signal on the lost page's frequency: the static clears and the voice's words appear](docs/hold.jpg)

## The problem

A broken link is a dead end. Most 404 pages say "not found", show a joke and leave you to guess where to go next. You lose the page, and you lose your place.

## The idea

KLST 1404 AM is a small radio station in Hollowmere Valley. The valley was flooded for a reservoir in 1979. The tower still stands above the water, and the last operator never switched the transmitter off, "in case someone comes looking for a place that isn't there any more".

On this website, **every missing page is a dead frequency**, and a voice on it is still trying to say where the page went.

1. Open any address that does not exist. An old tabletop radio appears in a dark room, softly hissing. The plain answer is on top: "Error 404: there is no page at this address", with a **Go to the home page** button.
2. The broken sentence is already captioned: *"…if you're looking for "about us", it's—"* and the signal breaks up.
3. Your lost page has its own frequency, worked out from the address (`/about-us` is always 1,107 kHz). It is marked on the dial glass. **Turn the dial** to it: drag the needle, use the arrow keys, or press − and +. Let go close to a signal and the needle is pulled onto it, like the automatic frequency control on old sets.
4. **Hold the Listen button for 3 seconds.** The static clears, the signal meter rises and the sentence finishes word by word: *"…it moved to About the station. Follow the light."* A big link takes you there. Let go too early and the voice slips back into static.
5. Then a second, fainter voice cuts in on another frequency. Twelve voices are still on the air in the valley (a ferryman calling out times for a ferry that is gone, a choir singing only the parts they remember, a lost cat who believes the radio is warm). The station's own frequency hides one more.

Come back after getting lost again and your earlier lost addresses are waiting under **Missed calls**, with their frequencies.

When the address looks like a real page (`/about`, `/projetcs`, `/blgo`), the top bar also asks "Looking for About the station?" before you touch the radio at all.

| First view on a phone | Signal locked on a phone |
|---|---|
| ![The radio on a 360 px phone](docs/phone-first.jpg) | ![The voice says where the page moved](docs/phone-locked.jpg) |

## What the lost destination represents

A missing page is a place that went under the water, not a mistake you made. Somebody stayed behind to tell you where it moved. You only need to stay with the signal for three seconds.

## Features

- Real **HTTP 404** for every missing route, shallow, nested or with a trailing slash (also for `/404`). Only `/404.html`, the page file itself, answers 200.
- The dial is a real slider (`input type=range`, 9 kHz steps across the AM band) with a spoken value, so it works with a mouse, touch, keyboard and screen readers.
- Hold by pointer, touch, or Space/Enter. A screen reader or switch "click" listens at once. With `prefers-reduced-motion`, the hold becomes a single press and the static, flicker and beacon stop moving.
- Nearest-page guess from the broken address (typo-tolerant, a swapped pair of letters counts as one mistake).
- 12 collectable voices plus one secret, remembered only in your own browser, with a "Voices found" counter and a list to tune back to any of them.
- Sound is **off** until you press the Sound button. Static, mains hum, the tuning whistle, a murmuring voice and the lock chime are all made with the Web Audio API; no audio files. Everything the radio says is also written in the caption, so muted play is complete.
- English, Hindi and Spanish, picked from your browser language, switchable at any time.
- Works offline: after one visit, a missing address still shows the radio without a network.
- No trackers, no cookies, no third-party requests. Fonts are self-hosted.

## How it is built

Plain HTML, CSS and JavaScript modules. No framework and no build step. The radio, the tower and the water are drawn with CSS and inline SVG.

```
public/
  index.html, about/, programs/, letters/   the station's own site (HTTP 200)
  404.html                                  the radio page, served for every missing route
  assets/core.js                            address → frequency, signal capture, route guessing (pure, unit-tested)
  assets/strings.js                         all text and the voices in three languages
  assets/radio.js                           tuning, holding, captions, sound, keyboard, offline registration
  assets/radio.css, assets/site.css         the radio and the station pages
  assets/fonts/                             Fraunces and Courier Prime (woff2) with their licences
  sw.js                                     offline copy of the 404 page (network first)
serve.mjs                                   local server that behaves like the live host
vercel.json                                 static hosting settings
```

### 404 routing

The site is static on Vercel. A `404.html` at the output root is served for every path that has no file, **with status 404**. Clean URLs are off, so `/404` is a missing page too instead of an alias for `404.html`, and there is no trailing-slash redirect, so `/ghost/` answers 404 directly. All asset links are root-relative (`/assets/...`), so nested missing paths like `/a/b/c` load styles and scripts correctly.

The page reads `location.pathname` in the browser, so the same static file can name the lost page, pick its frequency and guess where it moved.

The service worker only answers with its cached copy when the network fails. Online, the real server response (and its 404 status) is passed through unchanged.

## Run it locally

Needs Node.js 18 or newer. No install step.

```bash
npm start          # http://localhost:4040  (PORT=4042 npm start for another port)
npm test           # unit tests for the frequency, signal and route logic
```

Check the status codes:

```bash
curl -I http://localhost:4040/ghost             # HTTP/1.1 404 Not Found
curl -I http://localhost:4040/deep/lost/page    # HTTP/1.1 404 Not Found
curl -I http://localhost:4040/                  # HTTP/1.1 200 OK
```

Browser checks (status, tuning by keyboard and touch, holding, letting go early, voices, missed calls, languages, reduced motion, offline, screen sizes from 320 to 1920 px) are in `e2e/` and use Playwright:

```bash
npm i -D playwright && npx playwright install chromium
node e2e/check.cjs http://localhost:4040
node e2e/offline.cjs http://localhost:4040
node e2e/responsive.cjs http://localhost:4040
```

## Checked

- `curl -I` on the live host: `/ghost`, `/ghost/`, `/deep/lost/page`, `/404` → 404; `/`, `/about`, `/programs`, `/letters` → 200.
- `e2e/check.cjs`: 59 checks pass on a 1366 px laptop and a 360 px touch phone, plus reduced motion.
- `e2e/responsive.cjs`: 11 screen sizes × 3 languages × the 404 and home pages, no sideways scroll, nothing sticking out.
- axe-core: 0 violations on the 404 page (before and after locking, English and Hindi) and on all four station pages, at 1366 px and 360 px.
- Lighthouse (on the same page served with status 200, since Lighthouse refuses 404 documents): Performance 99 on mobile and 100 on desktop, Accessibility 100, Best Practices 100, SEO 100, layout shift 0.
- No console errors besides the browser's own note that the document returned 404.
- With JavaScript turned off, the page still explains the 404 and lists the working pages; controls that need JavaScript are hidden.

## Credits

- Fonts: [Fraunces](https://github.com/undercasetype/Fraunces) by Undercase Type and [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) by Quote-Unquote Apps, both SIL Open Font License 1.1 (`public/assets/fonts/OFL-*.txt`), files from Fontsource.
- Sounds are generated in the browser; no audio files are used. The radio, tower and static texture are drawn for this project.

## AI disclosure

AI_DISCLOSURE_PLACEHOLDER

## License

MIT

---

Made by **Wageesha Tripathi** · [LinkedIn](https://www.linkedin.com/in/wst2002/) · [Email](mailto:tripathiwageesha2002@gmail.com) · [GitHub](https://github.com/WST2002)
