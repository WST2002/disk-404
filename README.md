# The Museum of Deleted Futures

**A 404 page for the haX.baby 404 Hackathon (world: Old computer).**

Live site: https://museum-404.vercel.app · Try a missing page: https://museum-404.vercel.app/deep/lost/page

![Dot the archivist, the pink floppy ?BOUTUS.HTM and the letter keys](docs/first.png)

## The problem

A broken link is a dead end. Most 404 pages say "not found", show a joke, and leave you to guess where to go next. You lose the page and you lose your place.

## The idea

Old computers never really erased a file. DOS only replaced the **first letter** of its name with a `?`, and the `UNDELETE` program asked you to type that letter back.

The Museum of Deleted Futures is a tiny 1991 computer archive where every lost page on this site is kept, labelled and put in a drawer. When you open an address that does not exist:

1. The address becomes an old file name on a floppy disk exhibit. `/about-us` turns into `ABOUTUS.HTM`, and you watch its first letter glitch away: `?BOUTUS.HTM`. Then the same letter disappears from your real address bar (`/about-us` becomes `/_bout-us`) and from the tab title. The right letter puts both back.
2. Dot, the night archivist (pixel art drawn in code), explains what happened in plain words and asks for the lost letter.
3. **The right letter** puts the name back together, one character at a time, and stamps the disk "Restored". The page is empty except for one line: it moved, with the nearest real page guessed from the words in your address (`/about-us` → README, `/projetcs` → PROGRAMS, `/blgo` → LETTERS) and a big **Go there** button.
4. **A wrong letter** brings back somebody else's lost file instead: a shopping list, half a birthday card, a poem about rain. Each one goes on the collection shelf. There are 27 to find, including one hidden file.
5. `Abort, Retry, Fail?` is the way out after a recovery: **A** goes home, **R** tries again, **F** goes back. **Esc** always starts over, and keys **1–4** jump straight to a working gallery at any time.

Come back after getting lost twice and the archive lists your earlier lost addresses under "Your earlier visits", so you can return to them.

The plain way out is always on top: "Error 404: there is no page at this address" with a **Go to the home page** button that works in a fresh tab with no history. When the address looks like a real page (`/about`, `/projetcs`), the top bar also asks "Looking for README?" before you play at all.

| Right letter | Wrong letter on a phone |
|---|---|
| ![ABOUTUS.HTM restored, with a Go there button to README](docs/found.png) | ![A wrong letter recovers MBOUTUS.HTM on a 360 px phone](docs/phone-wrong.png) |

## What the lost destination represents

Every missing page is a future that was deleted but not destroyed: a page somebody meant to visit. Getting lost is not your mistake. You only need to remember one letter, and the archive does the rest.

## Features

- Real **HTTP 404** for every missing route, shallow, nested or with a trailing slash (also for `/404`). Only `/404.html`, the page file itself, answers 200.
- Undelete by keyboard (type the letter, or move through the on-screen keys with the arrow keys, Home and End) or by touch (44 px targets).
- Nearest-route guess from the broken address (typo-tolerant, swapped letters count as one mistake).
- 27 collectable lost files; progress is kept only in your own browser.
- English, Hindi and Spanish, picked from your browser language, switchable at any time.
- Sound is **off** until you press the Sound button (key clicks, a chime and a soft hiss made with the Web Audio API, no audio files).
- Works offline: after one visit, a missing address still shows the museum page without a network.
- `prefers-reduced-motion` turns off the letter glitch, the re-assembly, the confetti and Dot's blinking; everything appears at once.
- No trackers, no cookies, no third-party requests.

## How it is built

Plain HTML, CSS and JavaScript modules. No framework and no build step.

```
public/
  index.html, readme/, programs/, letters/   the working site (HTTP 200)
  404.html                                   the museum page, served for every missing route
  assets/core.js                             address → old file name, route guessing (pure, unit-tested)
  assets/strings.js                          all text in three languages
  assets/undelete.js                         page behaviour, sound, keyboard, shelf, offline registration
  assets/site.css, undelete.css              museum look (Dot and the floppy disk are drawn in SVG and CSS)
  sw.js                                      offline copy of the 404 page (network first)
serve.mjs                                    local server that behaves like the live host
vercel.json                                  static hosting settings
```

### 404 routing

The site is static on Vercel. A `404.html` at the output root is served for every path that has no file, **with status 404**. Clean URLs are off, so `/404` is a missing page too instead of an alias for `404.html`, and there is no trailing-slash redirect, so `/ghost/` answers 404 directly. All asset links are root-relative (`/assets/...`), so nested missing paths like `/a/b/c` load styles and scripts correctly.

The service worker only answers with its cached copy when the network fails. Online, the real server response (and its 404 status) is passed through unchanged.

## Run it locally

Needs Node.js 18 or newer. No install step.

```bash
npm start          # http://localhost:4040
npm test           # unit tests for the address and route logic
```

Check the status codes:

```bash
curl -I http://localhost:4040/this-route-does-not-exist   # HTTP/1.1 404 Not Found
curl -I http://localhost:4040/deep/lost/page              # HTTP/1.1 404 Not Found
curl -I http://localhost:4040/                            # HTTP/1.1 200 OK
```

Browser checks (status, keyboard, languages, phone width, reduced motion, offline) are in `e2e/` and use Playwright:

```bash
npm i -D playwright && npx playwright install chromium
node e2e/check.cjs http://localhost:4040
node e2e/offline.cjs http://localhost:4040
node e2e/responsive.cjs http://localhost:4040
```

## Checked

- `curl -I` on the live host: `/ghost`, `/ghost/`, `/deep/lost/page`, `/deep/lost/page/`, `/404`, `/readme/x`, `/.env` → 404; `/`, `/readme`, `/readme/`, `/programs`, `/letters` → 200.
- axe-core: 0 violations on the 404 page and the home pages, at 1366 px and 360 px.
- Lighthouse (on the same page served with status 200, since Lighthouse refuses 404 documents): Performance 99 (mobile) and 100 (desktop), Accessibility 100, Best Practices 100, SEO 100.
- No console errors besides the browser's own note that the document returned 404.
- With JavaScript turned off, the page still explains the 404 and shows the home link; controls that need JavaScript are hidden.

## Credits

- Font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) by CodeMan38, SIL Open Font License 1.1 (`public/assets/OFL-PressStart2P.txt`), for headings.
- Font: [VT323](https://fonts.google.com/specimen/VT323) by Peter Hull, SIL Open Font License 1.1 (`public/assets/OFL-VT323.txt`), for file names.
- Both fonts are self-hosted; the page makes no third-party requests.
- Dot the archivist, the floppy disk and the icon are original pixel art made in SVG and CSS for this project.
- Sounds are generated in the browser; no audio files are used.

## AI disclosure

AI tools: Claude Code (Anthropic) was used as a helping tool for parts of the code, text and tests.

## License

MIT

---

Made by **Wageesha Tripathi** · [LinkedIn](https://www.linkedin.com/in/wst2002/) · [Email](mailto:tripathiwageesha2002@gmail.com) · [GitHub](https://github.com/WST2002)
