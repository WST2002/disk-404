// The Bloody Mary 404 page. A short scene happens to the visitor: dark, a candle, the legend, her name three
// times, and then she is in the mirror behind them, holding the first letter of the page they asked for.
import { parsePath, guessRoute, normaliseKey, storyFor, rememberLost, maskPath, ROUTES, STORY_COUNT, SECRET_KEY } from "/assets/core.js";
import { TEXT, ROOMS, STORIES, STORY_PATHS } from "/assets/strings.js";
import { createSound } from "/assets/sound.js";

const STORE_LANG = "mirror.lang";
const STORE_SEEN = "mirror.seen";
const STORE_SECRET = "mirror.secret";
const STORE_LOST = "mirror.lost";
const STORE_GENTLE = "mirror.gentle";
const STORE_REAL = "mirror.real";
// After this long without any input, the mirror notices the visitor is still here. ?idle=ms shortens it for tests.
const IDLE_MS = Number(new URLSearchParams(location.search).get("idle")) || 25000;

const $ = (id) => document.getElementById(id);

// Reloading the masked address (/_bout-us) still means the page the visitor first asked for.
try {
  const real = JSON.parse(sessionStorage.getItem(STORE_REAL) || "{}")[location.pathname];
  if (real) history.replaceState(history.state, "", real + location.search + location.hash);
} catch { /* no session storage: the masked address is simply read as typed */ }

const page = parsePath(location.pathname);
const guess = guessRoute(page.words);
const homeDoor = ROUTES.indexOf(guess.route);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Gentle mode: on whenever the system asks for reduced motion, or when the visitor turned it on themselves.
let gentle = reduced || read(STORE_GENTLE) === "1";
const realUrl = location.pathname + location.search + location.hash;
const maskedPath = maskPath(location.pathname, page.firstChar);
const maskedUrl = maskedPath && maskedPath + location.search + location.hash;
const digitName = /[0-9]/.test(page.firstChar);
const hasHistory = history.length > 1 && sameSiteReferrer();
const scene = $("scene");

let lang = pickLang();
let phase = "intro";
let solved = false;
let wrongTries = 0;
let said = { kind: "narrate", key: "beat1" };
let seen = loadSeen();
let secretFound = read(STORE_SECRET) === "1";
let timers = [];
let creep = 0;
let lit = 1;
let whispered = false;
let idleTimer = 0;
let titleTimer = 0;
const candle = { x: 0.5, y: 0.5 };
const sound = createSound(showCaption);
const lost = remember();

function sameSiteReferrer() {
  try { return new URL(document.referrer).origin === location.origin; } catch { return false; }
}
function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private mode: keep going without saving */ }
}
function pickLang() {
  const saved = read(STORE_LANG);
  if (saved && TEXT[saved]) return saved;
  const nav = (navigator.languages || [navigator.language || "en"]).map((l) => l.slice(0, 2).toLowerCase());
  return nav.find((l) => TEXT[l]) || "en";
}
function loadSeen() {
  try {
    const list = JSON.parse(read(STORE_SEEN) || "[]");
    return new Set(list.filter((n) => Number.isInteger(n) && n >= 0 && n < STORY_COUNT));
  } catch {
    return new Set();
  }
}
function remember() {
  let list = [];
  try { list = JSON.parse(read(STORE_LOST) || "[]"); } catch { list = []; }
  const { stored, earlier } = rememberLost(list, location.pathname);
  write(STORE_LOST, JSON.stringify(stored));
  return earlier;
}

function t(key, vars = {}) {
  const s = TEXT[lang][key] ?? TEXT.en[key];
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}
const room = (i) => ROOMS[lang][ROUTES[i].id];
const lowerMasked = () => (maskedPath || "/" + page.masked).toLowerCase();

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}
const svg = (tag, attrs) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

/* ---------- text ---------- */

function setTitle(key) {
  const path = solved || !maskedPath ? page.path : maskedPath;
  document.title = key ? t(key) : t("docTitle", { path });
}

function renderStatic() {
  document.documentElement.lang = lang;
  setTitle();
  document.querySelectorAll("[data-t]").forEach((n) => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll("[data-tl]").forEach((n) => { n.setAttribute("aria-label", t(n.dataset.tl)); });
  document.querySelectorAll("[data-ta]").forEach((n) => { n.setAttribute("alt", t(n.dataset.ta)); });
  $("sound-state").textContent = t(sound.on ? "on" : "off");
  $("explain").textContent = t("explain", { path: page.path });
  $("prompt").textContent = t("prompt", { masked: page.masked });
  document.querySelectorAll("#rooms a").forEach((a, i) => { a.textContent = room(i).plate; });
  const top = $("guess");
  if (guess.confident) top.replaceChildren(withLink(t("guessTop", { room: "|L|" }), room(homeDoor).plate, guess.route.path));
  renderName();
  renderHint();
  renderSaid(false);
  renderBook();
  renderWall();
  renderCamera();
}

function withLink(text, label, href) {
  const [before, after = ""] = text.split("|L|");
  return el("span", {}, before, el("a", { href }, label), after);
}

function renderName() {
  const node = $("ghost-name");
  if (solved) node.replaceChildren(el("span", { class: "slot found" }, page.firstChar), page.name.slice(1));
  else node.replaceChildren(el("span", { class: "slot" }, "_"), page.name.slice(1));
  const fog = $("fogname");
  fog.textContent = solved ? page.name : page.masked;
  fog.classList.toggle("true", solved);
}

function renderHint() {
  const hint = $("hint");
  hint.hidden = solved || wrongTries < 2;
  hint.textContent = t(page.fallback ? "hintFallback" : "hint");
}

function renderSaid(announce = true) {
  const voice = document.querySelector(".voice");
  if (!announce) voice.removeAttribute("aria-live");
  const s = said;
  const story = $("story");
  story.hidden = true;
  $("cta").hidden = !solved;
  if (solved) {
    $("cta-link").href = guess.route.path;
    $("cta-link").textContent = `${t("cta", { room: room(homeDoor).plate })} →`;
  }
  const speaker = $("speaker");
  const line = $("line");
  if (s.kind === "narrate") {
    speaker.textContent = t("narrator");
    line.textContent = t(s.key, { n: s.n });
  }
  if (s.kind === "her") {
    speaker.textContent = t("herSpeaker");
    const herLine = t("herLine", { lower: lowerMasked() });
    line.textContent = herLine;
  }
  if (s.kind === "found") {
    speaker.textContent = t("narrator");
    line.textContent = `${t("found", { name: page.name })} ${t("foundGo", { room: room(homeDoor).in })}`;
  }
  if (s.kind === "wrong" || s.kind === "empty") {
    speaker.textContent = t("herSpeaker");
    line.textContent = t(s.kind === "wrong" ? "wrong" : "wrongEmpty", { guess: s.guess });
  }
  if (s.kind === "wrong") {
    story.hidden = false;
    $("story-speaker").textContent = t("storyBy", { path: STORY_PATHS[s.story] });
    $("story-line").textContent = STORIES[lang][s.story];
  }
  if (s.kind === "secret") {
    speaker.textContent = t("secretBy");
    line.textContent = t("secret");
  }
  if (!announce) voice.setAttribute("aria-live", "polite");
}

function renderBook() {
  $("book-count").textContent = seen.size >= STORY_COUNT && secretFound ? t("allFound") : t("bookCount", { count: seen.size });
  const list = [...seen].sort((a, b) => a - b).map((k) => el("li", {}, el("strong", {}, STORY_PATHS[k]), " ", STORIES[lang][k]));
  if (secretFound) list.push(el("li", { class: "secret" }, el("strong", {}, "/?"), " ", t("secret")));
  $("book-list").replaceChildren(...list);
  $("book-list").hidden = !list.length;
  if (!list.length) $("book-count").textContent = t("bookNone");
  $("book-secret").hidden = secretFound;
}

function renderWall() {
  if (!lost.length) return;
  $("wall").hidden = false;
  $("wall-list").replaceChildren(...lost.map((p) => el("li", {}, el("a", { href: p }, p))));
}

let captionTimer = 0;
function showCaption(key) {
  const node = $("sfx");
  node.textContent = t(key);
  node.classList.add("show");
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => node.classList.remove("show"), 3200);
}

function say(text) {
  const node = $("sr-say");
  node.textContent = "";
  setTimeout(() => { node.textContent = text; }, 50);
}

/* ---------- the scene, beat by beat ---------- */

function narrate(key, vars = {}) {
  said = { kind: "narrate", key, ...vars };
  renderSaid();
}

function setStage(name) {
  scene.dataset.stage = name;
}

function buildBlood() {
  const box = $("blood");
  const marks = [[300, 70, -4, 50], [330, 200, 3, 44], [290, 320, -2, 40]];
  box.replaceChildren(...marks.map(([x, y, a, s], i) => {
    const g = svg("g", { class: `mark m${i + 1}`, transform: `rotate(${a} ${x} ${y})` });
    const text = svg("text", { x, y, "font-size": s, "text-anchor": "middle" });
    text.textContent = "BLOODY MARY";
    g.append(text);
    for (let k = 0; k < 6; k++) {
      const dx = x - s * 2.6 + Math.random() * s * 5.2;
      const len = 14 + Math.random() * 46;
      g.append(svg("path", { class: "drip", d: `M${dx.toFixed(1)} ${y + 6} v${len.toFixed(1)}`, "stroke-width": (2 + Math.random() * 3).toFixed(1), style: `--len:${len.toFixed(0)};--d:${(Math.random() * 0.6).toFixed(2)}s` }));
    }
    return g;
  }));
}

function chant(n) {
  $("blood").classList.add(`on${n}`);
  const node = $("chant");
  node.textContent = t("chantN", { n });
  node.classList.remove("show");
  void node.offsetWidth;
  node.classList.add("show");
  say(t("chantN", { n }));
  scene.classList.remove("gutter");
  void scene.offsetWidth;
  scene.classList.add("gutter");
  sound.play("chant");
}

/* ---------- waiting for the visitor: the control to use glows, with a short order in blood-red handwriting ---------- */

// After this long without action, the story moves on by itself, so it never gets stuck.
const AUTO_MS = 6000;
let awaiting = null;
let waitTimer = 0;

function awaitAction(kind) {
  clearTimeout(waitTimer);
  awaiting = kind;
  document.querySelectorAll(".await").forEach((n) => n.classList.remove("await"));
  document.querySelectorAll(".prompt-hand").forEach((n) => { n.hidden = true; });
  scene.classList.toggle("waiting", Boolean(kind));
  $("act-wrap").hidden = kind !== "strike" && kind !== "say";
  $("mic-meter").hidden = !(kind === "say" && mic);
  if (!kind) return;
  let target = $("act");
  let prompt = $("act-prompt");
  let text = "";
  if (kind === "strike") {
    $("act").textContent = t("strikeBtn");
    text = t("promptStrike");
  }
  if (kind === "say") {
    $("act").textContent = t("sayBtn");
    text = t(mic ? "promptSayVoice" : "promptSay", { n: chants + 1 });
    if (mic) listen();
  }
  if (kind === "type") {
    target = $("keys");
    prompt = $("type-prompt");
    text = t("promptType");
  }
  if (kind === "go") {
    target = $("cta-link");
    prompt = $("go-prompt");
    text = t("promptGo", { room: room(homeDoor).plate });
  }
  target.classList.add("await");
  prompt.textContent = text;
  prompt.hidden = false;
  say(text);
  const tag = document.activeElement?.tagName;
  if (tag !== "SELECT" && tag !== "INPUT") (kind === "type" ? $("keys").querySelector("button[tabindex='0']") : target).focus({ preventScroll: true });
  if (kind === "strike" || (kind === "say" && !mic)) waitTimer = setTimeout(act, AUTO_MS);
  if (kind === "say" && mic) waitTimer = setTimeout(() => { $("act-prompt").textContent = t("louder"); }, LOUDER_MS);
}

// The one action button: strike the match, then say her name, once per press.
function act() {
  if (awaiting === "strike") strike();
  else if (awaiting === "say") callHer();
}

function strike() {
  awaitAction(null);
  setStage("candle");
  sound.play("match");
  narrate("struck");
  at(1600, () => narrate("legend"));
  at(3800, () => { narrate("origin"); $("portrait").classList.add("noticed"); });
  at(6000, () => { narrate("sayThree"); awaitAction("say"); });
}

let chants = 0;
function callHer() {
  chants++;
  chant(chants);
  if (chants < 3) {
    awaitAction("say");
    return;
  }
  micOff();
  awaitAction(null);
  at(900, () => {
    setStage("silence");
    narrate("silence");
    sound.hush(1.1);
  });
  at(1900, arrive);
}

function at(ms, fn) {
  timers.push(setTimeout(fn, ms));
}
function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function playIntro() {
  setStage("black");
  narrate("beat1");
  sound.play("drip");
  // Gentle mode: no build-up, straight to her, fading in slowly.
  if (gentle) return skipIntro();
  at(3000, () => { setStage("room"); narrate("beat2"); });
  at(5600, () => { setStage("buzz"); narrate("beat3"); sound.play("buzz"); });
  at(6900, () => { setStage("dark"); awaitAction("strike"); });
}

// She is in the glass, behind the visitor's shoulder. Only now is the first letter asked for.
function arrive(asStory = false) {
  if (phase !== "intro") return;
  clearTimers();
  phase = "ask";
  setStage("her");
  $("blood").classList.add("on1", "on2", "on3");
  micOff();
  awaitAction(null);
  $("intro-controls").hidden = true;
  $("ask").hidden = false;
  sound.play("whisper");
  if (!asStory) jolt();
  said = { kind: "her" };
  renderSaid();
  awaitAction("type");
  resetIdle();
}

function skipIntro() {
  if (phase !== "intro") return;
  arrive(true);
}

/* ---------- her: she only moves while the candle is away from her ---------- */

/* ---------- the camera: a slow push-in toward the glass, depth layers that follow your hand, a jolt when she comes ---------- */

// How close the camera has pushed in at each beat.
const DOLLY = { black: 1, room: 1.01, buzz: 1.015, dark: 1.02, candle: 1.035, silence: 1.045, her: 1.06, free: 1.01 };
const cam = { x: 0, y: 0, tx: 0, ty: 0, dolly: 1, shake: 0 };
const shown = { x: "", y: "", d: "", sx: "", sy: "" };

function aim(fx, fy) {
  cam.tx = (fx - 0.5) * 2;
  cam.ty = (fy - 0.5) * 2;
}

function jolt() {
  if (gentle) return;
  cam.shake = 0.6;
  scene.classList.remove("jolt");
  void scene.offsetWidth;
  scene.classList.add("jolt");
}

function put(key, name, value) {
  if (shown[key] === value) return;
  shown[key] = value;
  scene.style.setProperty(name, value);
}

function tick() {
  requestAnimationFrame(tick);
  if (!gentle) {
    cam.x += (cam.tx - cam.x) * 0.06;
    cam.y += (cam.ty - cam.y) * 0.06;
    cam.dolly += ((DOLLY[scene.dataset.stage] || 1) - cam.dolly) * 0.008;
    cam.shake = Math.max(0, cam.shake - 1 / 60);
    put("x", "--px", cam.x.toFixed(3));
    put("y", "--py", cam.y.toFixed(3));
    put("d", "--dolly", cam.dolly.toFixed(4));
    put("sx", "--sx", cam.shake ? `${((Math.random() - 0.5) * cam.shake * 14).toFixed(1)}px` : "0px");
    put("sy", "--sy", cam.shake ? `${((Math.random() - 0.5) * cam.shake * 10).toFixed(1)}px` : "0px");
  }
  if (phase !== "ask" || solved) return;
  // Her place on screen, from the same numbers the stylesheet uses, so nothing has to be measured.
  const herX = 0.66 - creep * 0.12;
  const target = 1 - Math.min(1, Math.max(0, (Math.abs(herX - candle.x) - 0.08) / 0.16));
  lit += (target - lit) * 0.12;
  put("lit", "--her-lit", lit.toFixed(2));
}

setInterval(() => {
  if (phase !== "ask" || solved || document.hidden) return;
  if (lit < 0.35) step(gentle ? 0.03 : 0.08);
  if (creep >= 0.9 && lit > 0.6 && !whispered) {
    whispered = true;
    const node = $("whisper");
    node.textContent = t("whisper");
    node.classList.remove("show");
    void node.offsetWidth;
    node.classList.add("show");
    say(t("whisper"));
    sound.play("mary");
  }
}, 700);

function step(amount) {
  creep = Math.min(gentle ? 0.5 : 1, creep + amount);
  scene.style.setProperty("--creep", creep.toFixed(3));
  sound.setCloseness(creep);
}

/* ---------- the guess ---------- */

// One impact point, off to one side of the glass. Every wrong letter adds longer, thinner, uneven fractures
// from it, and a sliver of glass that sits a little out of line, like real broken mirror.
const impact = { x: 140 + Math.random() * 90 + (Math.random() < 0.5 ? 0 : 230), y: 90 + Math.random() * 140 };
function crack() {
  const box = $("cracks");
  const reach = 0.6 + wrongTries * 0.35;
  const arms = 3 + Math.floor(Math.random() * 3);
  const start = Math.random() * Math.PI * 2;
  const ends = [];
  for (let a = 0; a < arms; a++) {
    let x = impact.x;
    let y = impact.y;
    let dir = start + (a / arms) * Math.PI * 2 + (Math.random() - 0.5) * 1.1;
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const steps = Math.round((4 + Math.random() * 6) * reach);
    for (let s = 0; s < steps; s++) {
      dir += (Math.random() - 0.5) * 0.5;
      const len = (6 + Math.random() * 22) * (s < 2 ? 0.6 : 1);
      x += Math.cos(dir) * len;
      y += Math.sin(dir) * len * 0.8;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      if (Math.random() < 0.25) {
        const bx = x + Math.cos(dir + 1.2) * (8 + Math.random() * 16);
        const by = y + Math.sin(dir + 1.2) * (6 + Math.random() * 12);
        box.append(svg("path", { d: `M${x.toFixed(1)} ${y.toFixed(1)} L${bx.toFixed(1)} ${by.toFixed(1)}`, style: `opacity:${(0.2 + Math.random() * 0.3).toFixed(2)}` }));
      }
    }
    ends.push([x, y]);
    box.append(svg("path", { d, style: `opacity:${(0.35 + Math.random() * 0.35).toFixed(2)}` }));
  }
  if (ends.length >= 2) {
    const [a, b] = ends;
    box.append(svg("polygon", { class: "shard", points: `${impact.x.toFixed(1)},${impact.y.toFixed(1)} ${a[0].toFixed(1)},${a[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}` }));
  }
}

function attempt(raw) {
  const char = normaliseKey(raw);
  if (!char) return;
  if (phase === "intro") {
    skipIntro();
    return;
  }
  if (/[0-9]/.test(char) && !digitName) return;
  document.querySelectorAll("#keys button").forEach((b) => b.classList.toggle("tried", b.classList.contains("tried") || b.dataset.key === char));

  if (char === SECRET_KEY) {
    secretFound = true;
    write(STORE_SECRET, "1");
    said = { kind: "secret" };
    sound.play("bell");
  } else if (char === page.firstChar && !solved) {
    solve();
  } else if (solved) {
    // She is gone; other letters change nothing. Only the way out matters now.
    said = { kind: "found", after: true };
  } else {
    if (!solved) wrongTries++;
    const k = storyFor(char, seen);
    const shown = char + page.name.slice(1);
    if (!solved) {
      crack();
      jolt();
      // She reaches out: a scratch across the reflection at face height, and four fingertips pressed on the glass.
      for (const id of ["scratch", "press"]) {
        const node = $(id);
        node.classList.remove("show");
        void node.offsetWidth;
        node.classList.add("show");
      }
      $("press").style.left = `${20 + Math.random() * 50}%`;
      sound.play("crack");
      step(gentle ? 0.12 : 0.34);
      const portrait = $("portrait");
      portrait.style.setProperty("--wrongs", String(wrongTries));
      portrait.classList.toggle("odd", wrongTries % 2 === 1);
    }
    if (k >= 0) {
      seen.add(k);
      write(STORE_SEEN, JSON.stringify([...seen]));
      said = { kind: "wrong", guess: shown, story: k };
    } else {
      said = { kind: "empty", guess: shown };
    }
  }
  renderHint();
  renderSaid();
  renderBook();
  if (solved && said.kind === "found" && !said.after) awaitAction("go");
}

function solve() {
  solved = true;
  said = { kind: "found" };
  phase = "done";
  setStage("free");
  sound.play("scream");
  setTimeout(() => sound.play("chimes"), 900);
  sound.calm();
  sound.setCloseness(0);
  cameraOff();
  $("ask").hidden = true;
  $("reveal-name").textContent = room(homeDoor).plate;
  $("reveal-path").textContent = guess.route.path;
  renderName();
  maskAddress();
  setTitle();
  clearTimeout(idleTimer);
  $("scrawl").classList.remove("show");
  $("hands").classList.remove("show");
  $("whisper").classList.remove("show");
}

/* ---------- keypad (one Tab stop, arrow keys inside) ---------- */

function buildKeys() {
  const box = $("keys");
  if (digitName) box.append(...[..."0123456789"].map((c) => el("button", { type: "button", "data-key": c }, c)));
  const buttons = [...box.querySelectorAll("button")];
  buttons.forEach((b, i) => {
    b.tabIndex = i === 0 ? 0 : -1;
    b.addEventListener("click", () => attempt(b.dataset.key));
  });
  box.addEventListener("keydown", (e) => {
    const i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    const perRow = Math.max(1, Math.round(box.clientWidth / buttons[0].offsetWidth));
    const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perRow, ArrowUp: -perRow };
    let next = null;
    if (e.key in moves) next = Math.min(buttons.length - 1, Math.max(0, i + moves[e.key]));
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = buttons.length - 1;
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    buttons[i].tabIndex = -1;
    buttons[next].tabIndex = 0;
    buttons[next].focus();
  });
}

/* ---------- the candle, the mist and the glass ---------- */

function moveCandle(fx, fy) {
  candle.x = Math.min(0.72, Math.max(0.28, 0.5 + (fx - 0.5) * 0.6));
  candle.y = Math.min(0.62, Math.max(0.38, 0.5 + (fy - 0.5) * 0.3));
  scene.style.setProperty("--cx", `${(candle.x * 100).toFixed(1)}%`);
  scene.style.setProperty("--cy", `${(candle.y * 100).toFixed(1)}%`);
}

const mist = $("mist").getContext("2d");
function fogGlass() {
  mist.fillStyle = "rgba(215,224,238,0.85)";
  mist.fillRect(0, 0, 300, 200);
}
function wipe(clientX, clientY) {
  const r = $("glass").getBoundingClientRect();
  const x = ((clientX - r.left) / r.width) * 300;
  const y = ((clientY - r.top) / r.height) * 200;
  if (x < 0 || y < 0 || x > 300 || y > 200) return;
  const hole = mist.createRadialGradient(x, y, 0, x, y, 22);
  hole.addColorStop(0, "rgba(0,0,0,1)");
  hole.addColorStop(1, "rgba(0,0,0,0)");
  mist.globalCompositeOperation = "destination-out";
  mist.fillStyle = hole;
  mist.fillRect(x - 22, y - 22, 44, 44);
  mist.globalCompositeOperation = "source-over";
}
setInterval(() => {
  if (solved) {
    mist.clearRect(0, 0, 300, 200);
    return;
  }
  mist.fillStyle = "rgba(215,224,238,0.03)";
  mist.fillRect(0, 0, 300, 200);
}, 500);

/* ---------- camera and microphone: only after the visitor allows them on the card, and only on this device ---------- */

// How long without a voice before the visitor is told to say it louder or press.
const LOUDER_MS = 10000;
let stream = null;
let mic = null;
let awayTimer = 0;

// One request for both, explained by the strip on screen while the browser asks. A refusal, a closed prompt or no
// device: the story simply goes on with the photo mirror and the buttons. It is never asked again by itself.
async function askMedia() {
  if (stream || mic || !navigator.mediaDevices?.getUserMedia) return;
  $("consent").hidden = false;
  let both = null;
  try {
    both = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: true });
  } catch { /* refused or no device */ }
  $("consent").hidden = true;
  if (!both) return;
  const video = both.getVideoTracks();
  const audio = both.getAudioTracks();
  if (video.length) showCamera(new MediaStream(video));
  if (audio.length && phase !== "intro") audio.forEach((track) => track.stop());
  else if (audio.length) {
    mic = { stream: new MediaStream(audio) };
    $("mic-off").hidden = false;
    if (awaiting === "say") awaitAction("say");
  }
}

// Her name said out loud, counted on this device from the loudness alone: a stretch of voice at least 0.4 s long
// followed by 0.3 s of quiet is one call. No speech recognition, nothing leaves the browser.
function listen() {
  if (!mic || mic.ctx) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return micOff();
  const ctx = new Ctx();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(mic.stream).connect(analyser);
  const data = new Float32Array(analyser.fftSize);
  let floor = 0.01;
  let loudFor = 0;
  let quietFor = 0;
  mic.ctx = ctx;
  mic.timer = setInterval(() => {
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += v * v;
    const rms = Math.sqrt(sum / data.length);
    const threshold = Math.max(0.02, floor * 3);
    const loud = rms > threshold;
    if (!loud) floor = floor * 0.95 + rms * 0.05;
    scene.style.setProperty("--mic", Math.min(1, rms / (threshold * 3)).toFixed(2));
    $("mic-meter").style.setProperty("--mic", Math.min(1, rms / (threshold * 3)).toFixed(2));
    if (loud) {
      loudFor += 50;
      quietFor = 0;
    } else {
      quietFor += 50;
      if (loudFor >= 400 && quietFor >= 300) {
        loudFor = 0;
        if (awaiting === "say") callHer();
      }
      if (quietFor > 300) loudFor = 0;
    }
  }, 50);
}

function micOff() {
  if (!mic) return;
  clearInterval(mic.timer);
  mic.ctx?.close();
  mic.stream.getTracks().forEach((track) => track.stop());
  mic = null;
  $("mic-off").hidden = true;
  $("mic-meter").hidden = true;
  scene.style.setProperty("--mic", "0");
  if (awaiting === "say") awaitAction("say");
}

function renderCamera() {
  const on = Boolean(stream);
  $("cam-toggle").setAttribute("aria-pressed", String(on));
  $("cam-text").textContent = t(on ? "camOff" : "camOn");
}

// The camera button in the top bar asks for the camera alone. Any refusal or error leaves the photo mirror as it was.
async function cameraOn() {
  if (stream || !navigator.mediaDevices?.getUserMedia) return;
  try {
    showCamera(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }));
  } catch { /* refused or no camera: the photo mirror stays */ }
}

function showCamera(next) {
  stream = next;
  if (solved) return cameraOff();
  const video = $("cam");
  video.srcObject = stream;
  video.hidden = false;
  video.play().catch(() => { /* a muted inline video normally plays; if not, the still frame stays */ });
  stream.getVideoTracks().forEach((track) => track.addEventListener("ended", cameraOff));
  scene.classList.add("camera");
  renderCamera();
}

function cameraOff() {
  clearTimeout(awayTimer);
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  const video = $("cam");
  video.srcObject = null;
  video.hidden = true;
  scene.classList.remove("camera");
  renderCamera();
}

/* ---------- the page knows it is being watched ---------- */

function maskAddress() {
  if (!maskedUrl) return;
  try {
    const map = JSON.parse(sessionStorage.getItem(STORE_REAL) || "{}");
    map[maskedPath] = realUrl.split(/[?#]/)[0];
    sessionStorage.setItem(STORE_REAL, JSON.stringify(map));
  } catch { /* nothing to remember without session storage */ }
  try { history.replaceState(history.state, "", solved ? realUrl : maskedUrl); } catch { /* some embeds block it; the page still works */ }
}

function watchTab() {
  document.addEventListener("visibilitychange", () => {
    clearTimeout(titleTimer);
    clearTimeout(awayTimer);
    if (document.hidden) {
      if (stream || mic) awayTimer = setTimeout(() => { cameraOff(); micOff(); }, 30000);
      if (!solved) setTitle("leaveTitle");
      return;
    }
    if (solved) return setTitle();
    setTitle("backTitle");
    titleTimer = setTimeout(() => setTitle(), 3000);
  });
}

const HAND = '<svg viewBox="0 0 100 130" aria-hidden="true" focusable="false"><g fill="currentColor"><ellipse cx="50" cy="88" rx="30" ry="34"/><rect x="17" y="16" width="13" height="58" rx="6.5" transform="rotate(-14 23 70)"/><rect x="33" y="4" width="13" height="66" rx="6.5" transform="rotate(-4 39 70)"/><rect x="50" y="2" width="13" height="68" rx="6.5" transform="rotate(4 56 70)"/><rect x="66" y="12" width="12" height="58" rx="6" transform="rotate(12 72 70)"/><rect x="78" y="58" width="12" height="40" rx="6" transform="rotate(48 84 90)"/><rect x="47" y="118" width="4" height="12" rx="2"/><rect x="30" y="112" width="3" height="16" rx="1.5"/></g></svg>';

function resetIdle() {
  clearTimeout(idleTimer);
  if (phase === "ask") idleTimer = setTimeout(haunt, IDLE_MS);
}

// Idle: the time is written in the fog on the glass, and handprints appear on it from the other side.
function haunt() {
  if (solved || document.hidden || phase !== "ask") return resetIdle();
  const time = new Date().toLocaleTimeString(lang === "hi" ? "hi-IN" : lang, { hour: "2-digit", minute: "2-digit" });
  const msg = t("idle", { time });
  const scrawl = $("scrawl");
  scrawl.textContent = msg;
  scrawl.classList.remove("show");
  void scrawl.offsetWidth;
  scrawl.classList.add("show");
  say(msg);
  const hands = $("hands");
  hands.replaceChildren();
  const count = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    const h = el("span", { class: "hand" });
    h.innerHTML = HAND;
    h.style.left = `${10 + Math.random() * 75}%`;
    h.style.top = `${15 + Math.random() * 55}%`;
    h.style.setProperty("--r", `${Math.round(Math.random() * 50 - 25)}deg`);
    h.style.setProperty("--d", `${i * 0.7}s`);
    h.style.setProperty("--s", i % 2 ? "-1" : "1");
    hands.append(h);
  }
  hands.classList.remove("show");
  void hands.offsetWidth;
  hands.classList.add("show");
  sound.play("mary");
  idleTimer = setTimeout(haunt, IDLE_MS * 1.6);
}

function setGentle(on, byVisitor = false) {
  gentle = on;
  if (byVisitor) write(STORE_GENTLE, on ? "1" : "0");
  document.body.classList.toggle("gentle", on);
  $("gentle").setAttribute("aria-pressed", String(on));
  sound.setGentle(on);
  if (on) {
    creep = Math.min(creep, 0.5);
    scene.style.setProperty("--creep", creep.toFixed(3));
    if (byVisitor) skipIntro();
  }
}

/* ---------- wiring ---------- */

function wire() {
  $("act").addEventListener("click", act);
  $("mic-off").addEventListener("click", micOff);
  $("cam-toggle").addEventListener("click", () => {
    if (stream || mic) {
      cameraOff();
      micOff();
    } else askMedia();
  });
  addEventListener("pagehide", () => { cameraOff(); micOff(); });
  $("skip-intro").addEventListener("click", skipIntro);
  $("gentle").addEventListener("click", () => setGentle(!gentle, true));
  $("sound").addEventListener("click", () => {
    const on = sound.toggle();
    $("sound").setAttribute("aria-pressed", String(on));
    $("sound-state").textContent = t(on ? "on" : "off");
    $("sfx").hidden = !on;
  });
  // Back is always there. With no earlier page on this site to return to, it goes to the home page.
  const back = $("back");
  back.hidden = false;
  if (!hasHistory) back.setAttribute("aria-label", t("backHome"));
  back.addEventListener("click", () => {
    if (hasHistory) history.back();
    else location.href = "/";
  });
  const select = $("lang");
  select.value = lang;
  select.addEventListener("change", () => {
    lang = select.value;
    write(STORE_LANG, lang);
    renderStatic();
    if (!hasHistory) $("back").setAttribute("aria-label", t("backHome"));
    if (solved) $("reveal-name").textContent = room(homeDoor).plate;
    if (awaiting) awaitAction(awaiting);
  });
  // "Skip to the letters" also skips the story, so the letters are there to land on.
  document.querySelector(".skip").addEventListener("click", (e) => {
    if (phase !== "intro") return;
    e.preventDefault();
    skipIntro();
  });
  $("consent-off").addEventListener("click", () => { $("consent").hidden = true; });

  scene.addEventListener("pointermove", (e) => {
    const r = scene.getBoundingClientRect();
    moveCandle((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    wipe(e.clientX, e.clientY);
  });
  scene.addEventListener("pointerdown", (e) => {
    const r = scene.getBoundingClientRect();
    moveCandle((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"].forEach((e) => addEventListener(e, resetIdle, { passive: true }));
  ["pointermove", "pointerdown", "keydown", "touchstart"].forEach((e) => addEventListener(e, () => document.body.classList.add("live"), { once: true, passive: true }));

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && e.target.closest?.("#keys") === null && phase === "ask") {
      e.preventDefault();
      moveCandle((candle.x - 0.5) / 0.6 + 0.5 + (e.key === "ArrowLeft" ? -0.15 : 0.15), 0.5);
      return;
    }
    if (normaliseKey(e.key)) {
      e.preventDefault();
      attempt(e.key);
    }
  });
}

// The fixed top bar on wide screens: the title sits just under it, whatever its height.
function fitBar() {
  scene.style.setProperty("--bar-h", `${document.querySelector(".bar").offsetHeight}px`);
}

function start() {
  document.body.classList.toggle("gentle", gentle);
  buildKeys();
  buildBlood();
  fogGlass();
  moveCandle(0.5, 0.5);
  $("ask").hidden = true;
  wire();
  renderStatic();
  maskAddress();
  watchTab();
  setGentle(gentle);
  playIntro();
  // Asked once, right after the first paint, so the explanation strip is already on screen when the browser asks.
  // Not if the visitor turned gentle mode on before. Never asked again by itself.
  if (read(STORE_GENTLE) !== "1") requestAnimationFrame(() => requestAnimationFrame(askMedia));
  requestAnimationFrame(tick);
  fitBar();
  addEventListener("resize", fitBar);
}

start();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => { /* the offline copy is optional */ });
}
