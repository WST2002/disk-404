# The Little Robot Helpers

A cute 404 page for the haX.baby 404 Hackathon.

Live site: https://cute-404.vercel.app · Try a missing page: https://cute-404.vercel.app/about-us

## The problem

A 404 page usually says "not found" and leaves you alone. You don't know if you mistyped, if the page moved, or where to go next.

## The idea

A cosy tiny workshop where four little robots live. When you land on a missing page:

1. Bolt, Nib and Cog are already blaming each other for the broken page, in speech bubbles that take turns. They bump, wobble and puff steam, with angry `> <` eyes. Cog says the exact address you asked for.
2. Pip, the coral robot with a lantern antenna, rolls in: "Stop fighting. Nobody broke it, the page just isn't here. I know where it went. Follow me!" The others calm down and little hearts float up. Pip rolls up the steps to the stage curtain.
3. You press "Pull the curtain" (or Enter / Space). The curtain opens on a glowing Home door, all four robots cheer with happy `^ ^` eyes, and confetti flies.
4. Click the door: it swings open, the camera flies into the doorway, warm light floods the screen and the home page fades in from the same light.
5. Pip also guesses the page you probably meant from the words in the address (`/about-us` → README, `/projetcs` → PROGRAMS) and offers it as "Or maybe".

Tap any robot to hear another silly line.

## Features

- Real HTTP 404 status for every missing address; real pages return 200.
- Home and Back are always visible at the top. Back with no history goes to the home page.
- The whole opening takes 5 seconds and has a Skip button. The curtain button works at any moment.
- Reduced motion: no movement at all; Pip is already at the curtain and the door is a plain link.
- Keyboard usable; the speech bubble is an `aria-live` region; text contrast meets WCAG AA.
- English, Hindi and Spanish, picked from the browser language or the selector.
- Optional sound (off by default): each robot has its own gibberish voice (angry, calm or happy), plus footsteps, hops, a curtain whoosh, a door creak and a cheer, all made in the browser with WebAudio. Sound captions go to screen readers.
- Robots walk properly: feet step in turn, the body bobs, the antenna lags and springs back, dust puffs at the feet, and Pip hops up the stage steps before leaning back to pull the curtain rope.
- Fits the first screen from 320 px phones to 1920 px desktops and landscape phones.
- Works offline after one visit (service worker, network first so status codes stay real).
- No trackers, no third-party requests, no build step.
- Candy-style buttons, a 404 sticker, a comic speech bubble and tap hints (a pointer, a glow on the curtain and on the Home door).
- On a Home-door click all four robots march through the door, Pip last, before the camera flies in.

## How it is built

Plain HTML, CSS and JavaScript.

```
public/
  404.html             the robot workshop, served for every missing route
  index.html, readme/, programs/, letters/   the real pages
  assets/robots.css    scene, robots, curtain, door and zoom transition
  assets/robots.js     the opening sequence, curtain, door, language and sound wiring
  assets/robo-sound.js robot voices and sound effects (WebAudio, no audio files)
  assets/core.js       pure logic: address words and the nearest real page
  assets/strings.js    all text in English, Hindi and Spanish
  sw.js                offline copy of the 404 page
vercel.json            static hosting; missing paths get 404.html with status 404
serve.mjs              local server that behaves the same way
```

The robots are drawn in SVG with radial-gradient shading, glossy highlights, soft shadows and glowing LED eyes, so they look like soft toys. The scene keeps the background's proportions and crops like "cover", so the robots always stand on the painted floor and the door sits exactly in the painted stage opening.

## Run it locally

```
PORT=4095 node serve.mjs
npm test                                   # unit tests for the route guesser
node e2e/check.cjs http://localhost:4095   # browser flow (Playwright)
node e2e/responsive.cjs http://localhost:4095
node e2e/offline.cjs http://localhost:4095
```

## Checked

- `/ghost` and `/deep/lost/page` return 404; `/`, `/readme`, `/programs`, `/letters` return 200.
- Browser flow: the opening sequence, Skip, curtain by click and by Enter, Home door and "Or maybe" links landing on 200 pages, Home and Back in a fresh tab, reduced motion, all three languages, no console errors.
- 7 screen sizes (320×640 to 1920×1080, plus 844×390 landscape) × 3 languages, curtain closed and open: no sideways scroll, no overlapping controls, scene and button on the first screen.

## Credits

- Robots, curtain and door are original SVG and CSS made for this project.
- Font: [Fredoka](https://fonts.google.com/specimen/Fredoka) by the Fredoka Project Authors, SIL Open Font License 1.1 (`public/assets/OFL-Fredoka.txt`), self-hosted, for headings and buttons.
- The real pages (home, README, Programs, Letters) are part of the same robot workshop story.
- Sounds are generated in the browser; no audio files are used.

## AI disclosure

AI tools: Claude Code (Anthropic) was used as a helping tool for parts of the code, text and tests.
Background image generated with Google Gemini.

## License

MIT

---

Made by **Wageesha Tripathi** · [LinkedIn](https://www.linkedin.com/in/wst2002/) · [Email](mailto:tripathiwageesha2002@gmail.com) · [GitHub](https://github.com/WST2002)
