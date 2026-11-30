import { parsePath, guessRoute, normaliseKey, storyFor, rememberLost, ghostShape, ghostLetters, maskPath, heartGap, ROUTES, STORY_COUNT, SECRET_KEY } from "/assets/core.js";
import { TEXT, ROOMS, STORIES, STORY_PATHS } from "/assets/strings.js";
import { createSound } from "/assets/sound.js";

const STORE_LANG = "lantern.lang";
const STORE_SEEN = "lantern.seen";
const STORE_SECRET = "lantern.secret";
const STORE_LOST = "lantern.lost";
const STORE_GENTLE = "lantern.gentle";
// After this long without any input, the house starts to notice that the visitor is still here.
const IDLE_MS = Number(new URLSearchParams(location.search).get("idle")) || 25000;
const FONT = '"IM Fell English", Georgia, serif';
// Laptops and desktops (a mouse) get the 3D hallway right after load. Touch devices, usually phones with
// slower processors, get it on the first touch or scroll, or after a quiet moment, so their first screen stays fast.
const hasMouse = matchMedia("(pointer: fine)").matches;
const START_DELAY = hasMouse ? 800 : 5500;

const $ = (id) => document.getElementById(id);
const STORE_REAL = "lantern.real";
// Reloading the masked address (/_bout-us) still means the page the visitor first asked for.
try {
  const real = JSON.parse(sessionStorage.getItem(STORE_REAL) || "{}")[location.pathname];
  if (real) history.replaceState(history.state, "", real + location.search + location.hash);
} catch { /* no session storage: the masked address is simply read as typed */ }
const page = parsePath(location.pathname);
const guess = guessRoute(page.words);
const homeDoor = ROUTES.indexOf(guess.route);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Gentle mode: no shaking, no sudden appearances, slower and softer scares. On by default for reduced motion.
let gentle = (read(STORE_GENTLE) ?? (reduced ? "1" : "0")) === "1";
const realUrl = location.pathname + location.search + location.hash;
const maskedPath = maskPath(location.pathname, page.firstChar);
const maskedUrl = maskedPath && maskedPath + location.search + location.hash;
const digitName = /[0-9]/.test(page.firstChar);
const hasHistory = history.length > 1 && sameSiteReferrer();
const stage = $("stage");
let doorLinks = [...document.querySelectorAll("#doors .door")];

let lang = pickLang();
let solved = false;
let wrongTries = 0;
// The ritual: say her name three times before she comes. Gentle mode and reduced motion skip it.
let ritual = gentle ? 3 : 0;
let chanting = false;
let said = { kind: ritual >= 3 ? "intro" : "ritual" };
let seen = loadSeen();
let secretFound = read(STORE_SECRET) === "1";
let world = null;
let mode = "loading";
let starting = false;
let titleTimer = 0;
let idleTimer = 0;
const gouged = [];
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

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

/* ---------- text ---------- */

function renderStatic() {
  document.documentElement.lang = lang;
  setTitle();
  document.querySelectorAll("[data-t]").forEach((n) => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll("[data-tl]").forEach((n) => { n.setAttribute("aria-label", t(n.dataset.tl)); });
  $("sound-state").textContent = t(sound.on ? "on" : "off");
  $("explain").textContent = t("explain", { path: page.path });
  $("prompt").textContent = t("prompt", { masked: page.masked });
  doorLinks.forEach((a, i) => { a.querySelector(".plate").textContent = room(i).plate; });
  world?.setPlates?.(ROUTES.map((_, i) => room(i).plate));
  document.querySelectorAll("#rooms a").forEach((a, i) => { a.textContent = room(i).plate; });

  const top = $("guess");
  if (guess.confident) top.replaceChildren(withLink(t("guessTop", { room: "|L|" }), room(homeDoor).plate, guess.route.path));

  renderName();
  renderHint();
  renderSaid(false);
  renderBook();
  renderWall();
}

/* ---------- the page knows it is being watched ---------- */

function setTitle(key) {
  const path = solved || !maskedPath ? page.path : maskedPath;
  document.title = key ? t(key) : t("docTitle", { path });
}

// The lost letter goes missing from the address bar too, and comes back with the right answer.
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
    if (document.hidden) {
      if (!solved) setTitle("leaveTitle");
      return;
    }
    if (solved) return setTitle();
    setTitle("backTitle");
    titleTimer = setTimeout(() => setTitle(), 3000);
  });
}

function say(text) {
  const node = $("sr-say");
  node.textContent = "";
  setTimeout(() => { node.textContent = text; }, 50);
}

// The ghost's whisper when it has crept right up to the visitor.
function whisper() {
  if (solved) return;
  const node = $("whisper");
  node.textContent = t("whisper");
  node.classList.remove("show");
  void node.offsetWidth;
  node.classList.add("show");
  say(t("whisper"));
  sound.play("whisper");
}

/* ---------- idle: the house notices you are still here ---------- */

const HAND = '<svg viewBox="0 0 100 130" aria-hidden="true" focusable="false"><g fill="currentColor"><ellipse cx="50" cy="88" rx="30" ry="34"/><rect x="17" y="16" width="13" height="58" rx="6.5" transform="rotate(-14 23 70)"/><rect x="33" y="4" width="13" height="66" rx="6.5" transform="rotate(-4 39 70)"/><rect x="50" y="2" width="13" height="68" rx="6.5" transform="rotate(4 56 70)"/><rect x="66" y="12" width="12" height="58" rx="6" transform="rotate(12 72 70)"/><rect x="78" y="58" width="12" height="40" rx="6" transform="rotate(48 84 90)"/><rect x="47" y="118" width="4" height="12" rx="2"/><rect x="30" y="112" width="3" height="16" rx="1.5"/></g></svg>';

// While the page is still lost, she taps on the glass now and then (only heard with sound on; always captioned then).
setInterval(() => {
  if (!solved && !document.hidden) sound.play("knock");
}, 14000);

function resetIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(haunt, IDLE_MS);
}

function haunt() {
  if (solved || document.hidden) return resetIdle();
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
    h.style.left = `${8 + Math.random() * 76}%`;
    h.style.top = `${12 + Math.random() * 55}%`;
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

function setGentle(on) {
  gentle = on;
  write(STORE_GENTLE, on ? "1" : "0");
  document.body.classList.toggle("gentle", on);
  $("gentle").setAttribute("aria-pressed", String(on));
  world?.setGentle?.(on);
  sound.setGentle(on);
  if (on && ritual < 3) finishRitual();
}

function withLink(text, label, href) {
  const [before, after = ""] = text.split("|L|");
  return el("span", {}, before, el("a", { href }, label), after);
}

function renderName() {
  const node = $("ghost-name");
  if (solved) node.replaceChildren(el("span", { class: "slot found" }, page.firstChar), page.name.slice(1));
  else node.replaceChildren(el("span", { class: "slot" }, "_"), page.name.slice(1));
}

function renderHint() {
  const hint = $("hint");
  hint.hidden = solved || wrongTries < 2;
  hint.textContent = t(page.fallback ? "hintFallback" : "hint");
}

function renderSaid(announce = true) {
  const voice = document.querySelector(".voice");
  if (!announce) voice.removeAttribute("aria-live");
  $("speaker").textContent = t("speaker", { path: page.path });
  const story = $("story");
  story.hidden = true;
  const cta = $("cta");
  cta.hidden = !solved;
  if (solved) {
    $("cta-link").href = guess.route.path;
    $("cta-link").textContent = `${t("cta", { room: room(homeDoor).plate })} →`;
  }
  const s = said;
  $("ritual").hidden = ritual >= 3;
  if (s.kind === "ritual") {
    $("speaker").textContent = t("ritualSpeaker");
    $("line").textContent = t("ritualLine");
  }
  if (s.kind === "intro") $("line").textContent = t("intro", { masked: page.masked });
  if (s.kind === "found") $("whisper").classList.remove("show");
  if (s.kind === "found") {
    $("speaker").textContent = t("speakerReal", { path: page.path });
    $("line").textContent = t("found", { name: page.name, room: room(homeDoor).in }) + (s.after ? " " + t("afterWin") : "");
  }
  if (s.kind === "wrong" || s.kind === "empty") {
    $("line").textContent = t(s.kind === "wrong" ? "wrong" : "wrongEmpty", { guess: s.guess });
  }
  if (s.kind === "wrong") {
    story.hidden = false;
    $("story-speaker").textContent = t("storyBy", { path: STORY_PATHS[s.story] });
    $("story-line").textContent = STORIES[lang][s.story];
  }
  if (s.kind === "secret") {
    $("line").textContent = t("secret");
    $("speaker").textContent = t("secretBy");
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

/* ---------- sound captions ---------- */

let captionTimer = 0;
function showCaption(key) {
  const node = $("sfx");
  node.textContent = t(key);
  node.classList.add("show");
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => node.classList.remove("show"), 3200);
}

/* ---------- the guess ---------- */

function storyDoor(k) {
  const others = ROUTES.map((_, i) => i).filter((i) => i !== homeDoor);
  return others[k % others.length];
}

/* ---------- the ritual ---------- */

function showChant(n) {
  const node = $("chant");
  node.textContent = t("chantN", { n });
  node.classList.remove("show");
  void node.offsetWidth;
  node.classList.add("show");
  say(t("chantN", { n }));
}

function startChant() {
  if (chanting || ritual >= 3) return;
  chanting = true;
  [1, 2, 3].forEach((n, i) => setTimeout(() => {
    if (ritual >= 3) return;
    ritual = n;
    showChant(n);
    world?.chant?.(n);
    sound.play("chant");
  }, i * 1000));
  setTimeout(finishRitual, 2900);
}

function finishRitual() {
  if (ritual >= 3 && said.kind !== "ritual") return;
  ritual = 3;
  world?.chant?.(3);
  world?.arrive?.();
  sound.play("whisper");
  said = { kind: "intro" };
  renderSaid();
  if (document.activeElement?.closest?.("#ritual") || document.activeElement === document.body) {
    document.querySelector("#keys button")?.focus({ preventScroll: true });
  }
}

function attempt(raw) {
  if (ritual < 3) {
    if (normaliseKey(raw)) startChant();
    return;
  }
  const char = normaliseKey(raw);
  if (!char) return;
  if (/[0-9]/.test(char) && !digitName) return;
  document.querySelectorAll("#keys button").forEach((b) => b.classList.toggle("tried", b.classList.contains("tried") || b.dataset.key === char));

  if (char === SECRET_KEY) {
    secretFound = true;
    write(STORE_SECRET, "1");
    said = { kind: "secret" };
    world?.secret(storyDoor(0));
    sound.play("bell");
  } else if (char === page.firstChar && !solved) {
    solved = true;
    said = { kind: "found" };
    world?.restore(char, homeDoor, room(homeDoor).plate);
    sound.play("chimes");
    sound.calm();
    document.body.classList.add("freed");
    renderName();
    maskAddress();
    setTitle();
    clearTimeout(idleTimer);
    $("scrawl").classList.remove("show");
    $("hands").classList.remove("show");
    if (!world) said.after = true;
  } else if (char === page.firstChar) {
    said = { kind: "found", after: true };
  } else {
    if (!solved) wrongTries++;
    const k = storyFor(char, seen);
    const shown = char + page.name.slice(1);
    if (k >= 0) {
      seen.add(k);
      write(STORE_SEEN, JSON.stringify([...seen]));
      said = { kind: "wrong", guess: shown, story: k };
      world?.wrong(char, storyDoor(k), (k * 0.083) % 1, STORY_PATHS[k].slice(1));
      gouged.push(STORY_PATHS[k].slice(1).toUpperCase());
      world?.setWallNames(lost, gouged);
      sound.play("crack");
      setTimeout(() => sound.play("creak"), 700);
      if (!solved) world?.approach?.(0.22);
    } else {
      said = { kind: "empty", guess: shown };
      world?.wrong(char, -1, 0);
    }
  }
  renderHint();
  renderSaid();
  renderBook();
  if (solved && said.kind === "found") $("cta-link").focus({ preventScroll: true });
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

/* ---------- the flat (no WebGL) hallway ---------- */

function createFlat() {
  const box = $("ghost2d");
  const shape = ghostShape(68).filter((p) => p.y < 0.95 && !(p.y > 0.5 && p.y < 0.88 && Math.abs(p.x) < 0.32));
  const chars = ghostLetters(page.name.slice(1) || page.name, shape.length);
  box.replaceChildren(
    ...shape.map((p, i) => {
      const s = el("span", { class: "gl" }, chars[i]);
      s.style.left = `${50 + p.x * 90}%`;
      s.style.top = `${(1 - p.y) * 82 + 4}%`;
      return s;
    }),
    el("span", { class: "face" }, el("i"), el("i"), el("b")),
  );
  let ghostAt = 0.5;
  const place = (fx) => {
    ghostAt = Math.min(0.85, Math.max(0.15, fx));
    box.style.setProperty("--gx", `${ghostAt * 100}%`);
  };
  place(0.5);
  const doorEl = (i) => doorLinks[i];
  const flash = (i, cls, ms) => {
    doorEl(i).classList.add("open", cls);
    setTimeout(() => doorEl(i).classList.remove("open", cls), ms);
  };
  return {
    flat: true,
    resize() {},
    start() {},
    stop() {},
    setWallNames() {},
    setPointer(x, y) {
      const r = stage.getBoundingClientRect();
      stage.style.setProperty("--lx", `${x}px`);
      stage.style.setProperty("--ly", `${y}px`);
      place(x / r.width);
    },
    nudge(dx) { place(ghostAt + dx * 0.06); stage.style.setProperty("--lx", `${ghostAt * 100}%`); },
    hitsGhost() { return false; },
    restore(_, i) {
      box.classList.add("whole");
      const d = doorEl(i).getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      setTimeout(() => {
        place((d.left + d.width / 2 - s.left) / s.width);
        doorEl(i).classList.add("open", "warm");
        sound.play("creak");
      }, gentle ? 0 : 900);
      setTimeout(() => { box.classList.add("home"); onCue("home"); }, gentle ? 0 : 2600);
    },
    wrong(_, i) {
      box.classList.remove("shake");
      void box.offsetWidth;
      box.classList.add("shake");
      if (i >= 0) flash(i, "cold", 2600);
    },
    secret(i) { flash(i, "warm", 2600); },
  };
}

/* ---------- 3D ---------- */

function onCue(name) {
  if (name === "door") sound.play("creak");
  if (name === "whole") sound.play("hum");
  if (name === "close") whisper();
  if (name === "slam") sound.play("slam");
  if (name === "dark") sound.hush(gentle ? 0.6 : 1.3);
  if (name === "home" && said.kind === "found") {
    said.after = true;
    renderSaid(false);
  }
}

// Measures the fixed top bar and (on wide screens) the talk panel over the hallway, so the doors sit between them.
function bands() {
  const overlay = getComputedStyle(document.body).getPropertyValue("--talk-overlay").trim() === "1";
  const bar = overlay ? document.querySelector(".bar").getBoundingClientRect().height : 0;
  const bottom = overlay ? $("talk").getBoundingClientRect().height : 0;
  const root = document.documentElement.style;
  root.setProperty("--bar-h", `${Math.round(bar)}px`);
  root.setProperty("--talk-h", `${Math.round(bottom)}px`);
  const title = document.querySelector(".title-card").getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
  return { top: Math.max(bar, title), bottom };
}

function sizeWorld(target = world) {
  const r = stage.getBoundingClientRect();
  const { top, bottom } = bands();
  target.resize(Math.round(r.width), Math.round(r.height), top, bottom);
}

const last = [];
function placeDoors(rects) {
  rects.forEach((r, i) => {
    const prev = last[i];
    if (prev && Math.abs(prev.x - r.x) < 0.5 && Math.abs(prev.y - r.y) < 0.5 && Math.abs(prev.w - r.w) < 0.5) return;
    last[i] = r;
    const a = doorLinks[i];
    a.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px)`;
    a.style.width = `${Math.max(44, r.w).toFixed(1)}px`;
    a.style.height = `${Math.max(44, r.h).toFixed(1)}px`;
  });
}

async function startWorld() {
  if (mode !== "loading" || starting) return;
  starting = true;
  if (!("WebGLRenderingContext" in window)) return useFlat();
  const timer = setTimeout(useFlat, 8000);
  try {
    const [{ createWorld }] = await Promise.all([
      import("/assets/world.js"),
      document.fonts?.load(`48px ${FONT}`).catch(() => null),
    ]);
    if (mode !== "loading") return;
    const next = await createWorld($("scene"), {
      name: page.name,
      masked: page.masked,
      font: FONT,
      reducedMotion: gentle,
      arrived: ritual >= 3,
      doors: ROUTES.map((_, i) => ({ warm: i === homeDoor, plate: room(i).plate })),
      onFrame: placeDoors,
      onCue,
      onCreep: (c) => sound.setCloseness(c),
    });
    sizeWorld(next);
    await next.prepare();
    if (mode !== "loading") return;
    clearTimeout(timer);
    world = next;
    mode = "three";
    swapDoors();
    document.body.classList.add("three");
    document.body.classList.remove("loading");
    sizeWorld();
    world.setWallNames(lost, gouged);
    if (solved) world.restore(page.firstChar, homeDoor, room(homeDoor).plate);
    if (!document.hidden) world.start();
  } catch {
    clearTimeout(timer);
    useFlat();
  }
}

// The 3D doors get fresh link elements, so moving them over the 3D doors never shifts the layout.
function swapDoors() {
  const nav = $("doors");
  const fresh = nav.cloneNode(true);
  nav.replaceWith(fresh);
  doorLinks = [...fresh.querySelectorAll(".door")];
}

function useFlat() {
  if (mode !== "loading") return;
  mode = "flat";
  document.body.classList.add("flat");
  document.body.classList.remove("loading");
}

// The 3D hallway loads after the text and the HTML ghost have painted: when the page is idle (see START_DELAY)
// or at the visitor's first move, key or scroll. Without WebGL on a hardware GPU the flat hallway stays.
function armWorld() {
  const events = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"];
  const useIdle = hasMouse && "requestIdleCallback" in window;
  let idle = 0;
  const go = () => {
    events.forEach((e) => removeEventListener(e, go, true));
    if (useIdle) cancelIdleCallback(idle);
    else clearTimeout(idle);
    startWorld();
  };
  events.forEach((e) => addEventListener(e, go, { capture: true, passive: true }));
  idle = useIdle ? requestIdleCallback(go, { timeout: START_DELAY }) : setTimeout(go, START_DELAY);
}

/* ---------- wiring ---------- */

function stageInView() {
  const r = stage.getBoundingClientRect();
  return r.bottom > 160;
}

function wire() {
  $("say-name").addEventListener("click", startChant);
  $("skip-ritual").addEventListener("click", finishRitual);
  $("sound").addEventListener("click", () => {
    const on = sound.toggle();
    $("sound").setAttribute("aria-pressed", String(on));
    $("sound-state").textContent = t(on ? "on" : "off");
    $("sfx").hidden = !on;
  });
  $("gentle").addEventListener("click", () => setGentle(!gentle));
  ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"].forEach((e) => addEventListener(e, resetIdle, { passive: true }));
  const back = $("back");
  back.hidden = !hasHistory;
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
  });

  const local = (e) => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  stage.addEventListener("pointermove", (e) => world?.setPointer(...local(e)));
  stage.addEventListener("pointerdown", (e) => {
    world?.setPointer(...local(e));
    if (world?.hitsGhost(...local(e))) sound.play("hum");
  });

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (e.key in arrows && world && stageInView()) {
      e.preventDefault();
      world.nudge(...arrows[e.key]);
      return;
    }
    if (!digitName && /^[1-4]$/.test(e.key)) {
      location.href = ROUTES[Number(e.key) - 1].path;
      return;
    }
    if (normaliseKey(e.key)) {
      e.preventDefault();
      attempt(e.key);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (!world) return;
    if (document.hidden) world.stop();
    else world.start();
  });
  let resizeRaf = 0;
  addEventListener("resize", () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      if (mode === "three") sizeWorld();
      else bands();
    });
  });
}

document.body.classList.add("loading");
document.body.classList.toggle("gentle", gentle);
world = createFlat();
buildKeys();
wire();
renderStatic();
bands();
setGentle(gentle);
maskAddress();
watchTab();
resetIdle();

if (document.readyState === "complete") armWorld();
else addEventListener("load", armWorld, { once: true });

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => { /* the offline copy is optional */ });
}
