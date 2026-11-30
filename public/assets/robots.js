// The Little Robot Helpers: three robots blame each other, Pip rolls to the curtain, the curtain opens on the Home door.
import { TEXT, ROUTE_NAMES } from "./strings.js";
import { pathWords, shortPath, guessRoute } from "./core.js";

const $ = (id) => document.getElementById(id);
const STORE_LANG = "robots404.lang";
const STEP = 1000;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasHistory = history.length > 1 && sameSiteReferrer();

// [highlight, body, shade, antenna light, eye glow]
const BOTS = {
  bolt: { name: "Bolt", colors: ["#fff1e6", "#ffb98f", "#e07f58", "#fff3a6", "#8ff7e2"] },
  nib: { name: "Nib", colors: ["#eefff7", "#94e6c7", "#4dae8c", "#ffd1e8", "#a9f0ff"] },
  cog: { name: "Cog", colors: ["#f7efff", "#c9adff", "#8a68d4", "#fff09a", "#ffe9a8"] },
  pip: { name: "Pip", colors: ["#ffe2da", "#ff8c7b", "#d9503f", "#ffd65a", "#fff6c2"] },
};
const CONFETTI = ["#ff8c7b", "#94e6c7", "#c9adff", "#ffe27a", "#ffb98f"];

const guess = guessRoute(pathWords(location.pathname));
const path = shortPath(location.pathname);
const scene = $("scene");
const world = $("world");
let lang = pickLang();
let phase = "bicker";
let current = { who: "bolt", key: "bolt" };
let lastSilly = -1;
let timers = [];
let sound = false;
let voice = null;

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

function t(key, vars = {}) {
  const s = TEXT[lang][key] ?? TEXT.en[key];
  return typeof s === "string" ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "") : s;
}

function routeName() {
  return ROUTE_NAMES[lang][guess.route.path];
}

function robotSvg(id, [light, body, shade, bulb, eye]) {
  const g = `grad-${id}`;
  return `<span class="fx" aria-hidden="true"></span><span class="dust" aria-hidden="true"></span><svg class="bot-art" viewBox="0 0 120 150" aria-hidden="true" focusable="false">
<defs><radialGradient id="${g}" cx="34%" cy="26%" r="82%"><stop offset="0" stop-color="${light}"/><stop offset=".5" stop-color="${body}"/><stop offset="1" stop-color="${shade}"/></radialGradient></defs>
<ellipse cx="60" cy="145" rx="36" ry="5" fill="#5a3b4a" opacity=".28" filter="url(#soft)"/>
<g class="rig">
<ellipse class="foot foot-l" cx="42" cy="137" rx="11" ry="8" fill="url(#tyre)"/><ellipse class="foot foot-r" cx="78" cy="137" rx="11" ry="8" fill="url(#tyre)"/>
<rect class="arm arm-l" x="13" y="92" width="16" height="30" rx="8" fill="url(#${g})"/>
<rect class="arm arm-r" x="91" y="92" width="16" height="30" rx="8" fill="url(#${g})"/>
<rect x="26" y="82" width="68" height="56" rx="25" fill="url(#${g})"/>
<circle cx="60" cy="111" r="8" fill="${bulb}" filter="url(#glow)"/>
<ellipse cx="44" cy="93" rx="12" ry="5" fill="#fff" opacity=".5"/>
<g class="antenna"><path d="M60 26 V10" stroke="${shade}" stroke-width="3.5" stroke-linecap="round"/>
<circle class="halo" cx="60" cy="8" r="11" fill="${bulb}" opacity=".45" filter="url(#soft)"/>
<circle cx="60" cy="8" r="6" fill="${bulb}"/><circle cx="58" cy="6" r="2" fill="#fff" opacity=".9"/></g>
<circle cx="13" cy="56" r="7" fill="${shade}"/><circle cx="107" cy="56" r="7" fill="${shade}"/>
<rect x="13" y="22" width="94" height="68" rx="32" fill="url(#${g})"/>
<rect x="25" y="35" width="70" height="43" rx="19" fill="url(#screen)"/>
<g class="eyes eyes-normal" fill="${eye}" filter="url(#glow)"><rect x="40" y="46" width="11" height="15" rx="5.5"/><rect x="69" y="46" width="11" height="15" rx="5.5"/></g>
<g class="eyes eyes-angry" fill="none" stroke="${eye}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"><path d="M39 47 L50 54 L39 61"/><path d="M81 47 L70 54 L81 61"/></g>
<g class="eyes eyes-happy" fill="none" stroke="${eye}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"><path d="M39 58 L45 49 L51 58"/><path d="M69 58 L75 49 L81 58"/></g>
<ellipse class="cheek" cx="35" cy="69" rx="5.5" ry="3" fill="#ff9fb5"/><ellipse class="cheek" cx="85" cy="69" rx="5.5" ry="3" fill="#ff9fb5"/>
<path d="M53 68 q7 6 14 0" fill="none" stroke="${eye}" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="40" cy="31" rx="17" ry="6" fill="#fff" opacity=".6" transform="rotate(-14 40 31)"/>
</g></svg>`;
}

function drawBots() {
  for (const [id, bot] of Object.entries(BOTS)) {
    world.querySelector(`[data-bot="${id}"]`).innerHTML = robotSvg(id, bot.colors);
  }
}

function botCentre(who) {
  const ids = who === "both" ? ["bolt", "nib"] : [who];
  const left = world.getBoundingClientRect().left;
  // Layout position, not the drawn one: Pip is still rolling in when it starts to talk.
  const xs = ids.map((id) => {
    const bot = world.querySelector(`[data-bot="${id}"]`);
    return left + bot.offsetLeft + bot.offsetWidth / 2;
  });
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function say(who, key, index) {
  current = { who, key, index };
  const text = key === "silly" ? t("silly")[index] : t(key, { path, route: routeName() });
  $("speaker").textContent = who === "both" ? t("both") : BOTS[who].name;
  $("line").textContent = text;
  const bubble = $("bubble").getBoundingClientRect();
  const x = bubble.width ? ((botCentre(who) - bubble.left) / bubble.width) * 100 : 50;
  $("bubble").style.setProperty("--tail", `${Math.min(94, Math.max(6, x))}%`);
  const talkers = who === "both" ? ["bolt", "nib"] : [who];
  for (const b of world.querySelectorAll(".bot")) {
    const on = talkers.includes(b.dataset.bot);
    b.classList.toggle("talking", on);
    if (on) {
      b.classList.remove("hop");
      void b.offsetWidth;
      b.classList.add("hop");
    }
  }
  const mood = key === "pip" ? "calm" : phase === "bicker" && key !== "silly" ? "angry" : "happy";
  sfx("speak", who, text, mood);
  if (mood === "angry") {
    sfx("puff");
    caption("robotsBicker");
  }
}

function later(ms, fn) {
  timers.push(setTimeout(fn, ms));
}

function play() {
  if (reduceMotion) return settle();
  say("bolt", "bolt");
  later(STEP, () => say("nib", "nib"));
  later(STEP * 2, () => say("cog", "cog"));
  later(STEP * 3, () => say("both", "bothLine"));
  later(STEP * 4, pipArrives);
  later(STEP * 5, ready);
}

function pipArrives() {
  const pip = world.querySelector(".pip");
  scene.classList.remove("bicker");
  scene.classList.add("pip-in");
  say("pip", "pip");
  if (scene.classList.contains("still")) return pip.classList.remove("walking");
  pip.classList.add("walking");
  later(300, () => sfx("aww"));
  [0, 140, 280, 420].forEach((ms) => later(ms, () => sfx("step")));
  [540, 700, 860].forEach((ms) => later(ms, () => sfx("hop")));
  later(920, () => {
    pip.classList.remove("walking");
    pip.classList.add("land");
  });
}

function ready() {
  phase = "ready";
  scene.classList.add("ready");
  $("pull").classList.add("ready");
  $("skip").hidden = true;
}

// Jump to the end of the opening: Pip already at the curtain, no movement.
function settle() {
  timers.forEach(clearTimeout);
  timers = [];
  scene.classList.add("still");
  pipArrives();
  ready();
}

function throwConfetti() {
  if (reduceMotion) return;
  const box = $("confetti");
  box.replaceChildren(...Array.from({ length: 22 }, (_, i) => {
    const s = document.createElement("i");
    s.style.setProperty("--x", `${(Math.random() * 2 - 1) * 26}cqw`);
    s.style.setProperty("--y", `${-10 - Math.random() * 30}cqh`);
    s.style.setProperty("--r", `${Math.round(Math.random() * 720 - 360)}deg`);
    s.style.setProperty("--d", `${Math.round(Math.random() * 200)}ms`);
    s.style.background = CONFETTI[i % CONFETTI.length];
    return s;
  }));
}

function pull() {
  if (phase === "open") return;
  if (phase !== "ready") settle();
  phase = "open";
  scene.classList.add("open");
  $("door").inert = false;
  say("pip", guess.confident ? "found" : "foundHome");
  $("pull").hidden = true;
  $("go").hidden = false;
  $("maybe").hidden = !guess.confident;
  throwConfetti();
  sfx("whoosh");
  caption("curtainCaption");
  later(900, () => sfx("cheer"));
  $("go").focus({ preventScroll: true });
}

// Walk into the doorway: the door swings open, the camera flies in, light floods out, then the real link is followed.
function zoomThrough(e) {
  if (reduceMotion || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const href = e.currentTarget.href;
  if (phase !== "open") pull();
  document.body.classList.add("zoom");
  sfx("creak");
  caption("doorCaption");
  setTimeout(() => sfx("chord"), 350);
  setTimeout(() => { location.href = href; }, 1150);
}

// Sound lives in its own module, loaded only when the visitor turns sound on.
function sfx(name, ...args) {
  if (!sound || !voice || typeof voice[name] !== "function") return;
  try { voice[name](...args); } catch { /* a missing sound never breaks the page */ }
}

function caption(key) {
  if (sound) $("sfx-caption").textContent = t(key);
}

async function setSound(on) {
  sound = on;
  $("sound").setAttribute("aria-pressed", String(on));
  $("sound-state").textContent = t(on ? "on" : "off");
  if (on && !voice) {
    try { voice = await import("./robo-sound.js"); } catch { voice = null; }
  }
  if (!voice) return;
  try {
    if (sound) {
      voice.enable();
      voice.blip();
    } else voice.disable();
  } catch { /* keep the page working without sound */ }
}

function applyLang() {
  document.documentElement.lang = lang;
  document.title = t("docTitle");
  for (const n of document.querySelectorAll("[data-t]")) n.textContent = t(n.dataset.t);
  for (const n of document.querySelectorAll("[data-tl]")) n.setAttribute("aria-label", t(n.dataset.tl));
  for (const n of world.querySelectorAll("button.bot")) n.setAttribute("aria-label", t("robotLabel", { name: BOTS[n.dataset.bot].name }));
  $("door").setAttribute("aria-label", t("doorLabel"));
  $("sound-state").textContent = t(sound ? "on" : "off");
  $("maybe-link").textContent = routeName();
  say(current.who, current.key, current.index);
}

function wire() {
  $("maybe-link").href = guess.route.path;
  for (const id of ["door", "go", "maybe-link"]) $(id).addEventListener("click", zoomThrough);
  $("back").addEventListener("click", () => {
    if (hasHistory) history.back();
    else location.href = "/";
  });
  $("skip").addEventListener("click", () => {
    settle();
    $("pull").focus({ preventScroll: true });
  });
  $("pull").addEventListener("click", pull);
  document.addEventListener("keydown", (e) => {
    if (phase === "open" || (e.key !== "Enter" && e.key !== " ")) return;
    if (e.target.closest("a, button, select, input, textarea")) return;
    e.preventDefault();
    pull();
  });
  for (const b of world.querySelectorAll("button.bot")) {
    b.addEventListener("click", () => {
      let i;
      do i = Math.floor(Math.random() * t("silly").length); while (i === lastSilly);
      lastSilly = i;
      say(b.dataset.bot, "silly", i);
    });
  }
  $("sound").addEventListener("click", () => {
    setSound(!sound);
  });
  const select = $("lang");
  select.value = lang;
  select.addEventListener("change", () => {
    lang = select.value;
    write(STORE_LANG, lang);
    applyLang();
  });
  // Coming back with the browser's Back button after the zoom: show the page again, not the white flash.
  addEventListener("pageshow", (e) => { if (e.persisted) document.body.classList.remove("zoom"); });
}

drawBots();
wire();
scene.classList.add("bicker");
applyLang();
play();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => { /* offline copy is optional */ });
}
