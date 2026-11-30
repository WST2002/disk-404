# BLOODY MARY · Mirror 404

**A 404 page for the haX.baby 404 Hackathon (world: Haunted, "The Last Transmission").**

Live: https://mirror-404.vercel.app · Try a missing page: https://mirror-404.vercel.app/about-us

![She stands behind your shoulder in the mirror, holding the first letter of the page you asked for](docs/her.png)

## The problem

A broken link is a dead end. Most 404 pages say "not found", show a joke, and leave you to guess where to go next. You lose the page, you lose your place, and it feels like your mistake.

## The idea

You followed a link that doesn't exist, and now you are somewhere you shouldn't be: the washroom of the Larkspur Dance Studio, alone in front of an old, stained mirror that fills the screen. The page plays out as a short story that happens to you, in the second person, and waits for you whenever you have to act.

1. **The dark.** A black screen, and blood dripping from the tap. A card asks, before anything else, for two optional things: your **microphone** (you will say her name out loud) and your **camera** (it becomes the mirror). Both stay on your device. Or play without them.
2. **The washroom fades in.** The mirror, and you in it: your own camera picture, or a dark silhouette lit by the candle.
3. **The lights buzz and die.** *Strike the match*: a candle lights. Your pointer, finger or the arrow keys move it.
4. **The legend.** "They say if you say her name three times in the dark, she comes." The name is older than the story: Mary I of England, whose portrait hangs on the wall.
5. **Say her name**, out loud, three times (or press the button). A red level meter answers your voice. Each time BLOODY MARY is written on the glass in blood and the candle gutters.
6. **Silence.** She is in the glass, behind your shoulder: a mass of wet black hair, one pale eye, her fingers on your shoulder. You never see her in the room, only in the mirror.
7. **She speaks:** "You came looking for /_bout-us. I took its first letter. Say it right… or stay." The address bar and the tab title lose that letter too.
8. **Type the missing letter.**
   - **Right letter:** she screams without a sound and comes apart, the lights come back on, the mirror shows the real page, and a big **Go to Study** button takes you there. The page is guessed from the words in your address: `/about-us` → Study, `/projetcs` → Workshop, `/blgo` → Letter Room.
   - **Wrong letter:** the glass cracks, she comes closer to your shoulder, the portrait tilts and darkens, and someone who once said her name wrong tells you what happened to them. There are twelve of them, plus one secret behind a question mark.

At every moment you have to act, the control glows and a short order is written next to it in blood-red handwriting: *Strike the match*, *Say her name*, *Type the missing letter*, *Go to Study*. If you do nothing for a few seconds, the story moves on by itself. **Skip the story** is always there, and typing any letter skips straight to the question.

She only moves while your candle is off her. Look away, and she is closer when you look back. Leave her alone for a while and the time is written in the fog on the glass ("11:34. Still looking?"), with handprints pressed against it from the other side. Switch tabs, and the title says "She's behind you…".

The plain way out is always on top: "Error 404: there is no page at this address", with **Go to the home page** (works in a fresh tab with no history) and **Go back** (only shown when you came from this site). When the address looks like a real page, the top bar asks "Looking for Study?" before the story even starts.

| The candle and the legend | She arrives | The right letter |
|---|---|---|
| ![Say her name, highlighted, with the candle lit](docs/say-her-name.png) | ![She is behind your shoulder in the glass](docs/her.png) | ![The mirror shows the Study](docs/found.png) |

## Features

- Real **HTTP 404** for every missing route, shallow, nested or with a trailing slash (also `/404`). Only `/404.html`, the page file itself, answers 200.
- A layered scene in HTML, CSS and SVG over graded photographs, with depth: the layers move with your pointer, the camera pushes in slowly toward the glass and jolts when she appears. Film grain, candle flicker and a vignette. No framework, no WebGL.
- Every control is a real link or button: keyboard play (the letter pad is one Tab stop with arrow keys, Home and End), focus moves to the control the story is waiting for, and every beat and prompt is announced to screen readers.
- English, Hindi and Spanish for every line, including all twelve stories; picked from your browser language, switchable at any time.
- Sound is **off** until you press the glowing "Turn on sound" button: a sub drone, blood dripping from the tap, the lights buzzing out, a match, breathing beside one ear, a whispered "Bloody Mary" on every call, a heartbeat that speeds up as she comes closer, a sudden hush before she moves, the glass cracking, her scream and a warm chord when she lets go. All made with the Web Audio API (no audio files), and every sound has a caption.
- **Gentle mode** (and `prefers-reduced-motion`): the story is told as text, she fades in slowly, nothing shakes, flashes or appears suddenly. The lights die in a few slow flickers, never more than three a second.
- Works offline: after one visit, a missing address still shows the mirror.
- **Camera and microphone are strictly opt-in.** A card at the start says what they are for; nothing is requested until you press "Allow camera and microphone, and begin". Your camera becomes the mirror (she stands behind you in it), and the microphone only hears you say her name: it is counted from loudness alone on your device, with no speech recognition. Nothing is recorded, stored or sent. The microphone stops after the third call, the camera on the right letter, on Camera off, when you leave, or after 30 s in another tab. Refuse either one and the page uses the photo mirror and buttons instead.
- No trackers, no cookies, no third-party requests.

## How it is built

```
public/
  index.html, study/, workshop/, letters/   the real pages (HTTP 200)
  404.html                                  the mirror, served for every missing route
  assets/core.js                            address → lost name, page guessing, story order (pure, unit-tested)
  assets/strings.js                         all text in three languages
  assets/mirror.js                          the story beats, the prompts, her, the letter pad
  assets/mirror.css                         the scene, the beats and the layouts
  assets/sound.js                           Web Audio sounds with captions
  assets/photo/                             the compressed photographs (WebP)
  sw.js                                     offline copy of the 404 page (network first)
serve.mjs                                   local server that behaves like the live host
vercel.json                                 static hosting settings
```

The site is static on Vercel. A `404.html` at the output root is served for every path that has no file, **with status 404**. Clean URLs are off, so `/404` is a missing page too, and there is no trailing-slash redirect, so `/ghost/` answers 404 directly. All asset links are root-relative, so nested missing paths like `/a/b/c` load correctly. The service worker only answers from its cache when the network fails.

## Run it locally

Needs Node.js 18 or newer. No install step to run the site.

```bash
npm start          # http://localhost:4040 (set PORT to change it)
npm test           # unit tests for the address, page guessing and story logic
```

Browser checks (`e2e/`, Playwright), each with the site's address as the argument: `check.cjs` (the whole story, keyboard, languages, gentle mode, reduced motion), `media.cjs` (camera and microphone with fake devices, refusals and missing devices), `responsive.cjs` (12 screen sizes × 3 languages × every beat: no overlapping text or controls, nothing off screen) and `offline.cjs`.

## Credits

- Portrait: Antonis Mor, *Mary I of England*, 1554, Museo del Prado. Public domain. https://commons.wikimedia.org/wiki/File:Maria_Tudor1.jpg
- Washroom wall and the room behind you: Greg Zaal, *Creepy Bathroom* (Poly Haven), CC0. https://commons.wikimedia.org/wiki/File:Creepy_bathroom_%E2%80%93_Panorama_(Greg_Zaal_via_Poly_Haven).jpg · https://polyhaven.com/a/creepy_bathroom
- Sink and tap: Tomwsulcer, *Faucet in a bathroom sink*, CC0 (tinted red). https://commons.wikimedia.org/wiki/File:Faucet_in_a_bathroom_sink.jpg
- Candle: *Burning candle on black background*, public domain. https://commons.wikimedia.org/wiki/File:Burning_candle_on_black_background.jpg
- Title font: a subset of [Creepster](https://fonts.google.com/specimen/Creepster) by Font Diner, SIL Open Font License 1.1 (`public/assets/OFL-Creepster.txt`), served as "BM Display".
- Font: [IM Fell English](https://fonts.google.com/specimen/IM+Fell+English) by Igino Marini, SIL Open Font License 1.1 (`public/assets/OFL-IMFellEnglish.txt`).
- Sounds: generated in the browser with the Web Audio API; no audio files.
- Her shape, the silhouette, the blood on the glass, the cracks and the handprints are drawn in SVG and CSS.
- Film grain: generated noise. Mirror smears: detail of *Pier glass* (Metropolitan Museum of Art), CC0. https://commons.wikimedia.org/wiki/File:Pier_glass_MET_83329.jpg
- Story drawn from the Bloody Mary / Mary Worth folklore (see Dundes 1998, *Western Folklore*; Langlois 1978, *Indiana Folklore*). Mirror 404 and the Larkspur Dance Studio are invented.

## AI disclosure

AI tools: Claude Code (Anthropic) was used as a helping tool for parts of the code, text and tests.

## License

MIT

---

Made by **Wageesha Tripathi** · [LinkedIn](https://www.linkedin.com/in/wst2002/) · [Email](mailto:tripathiwageesha2002@gmail.com) · [GitHub](https://github.com/WST2002)
