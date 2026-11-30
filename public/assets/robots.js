// The Little Robot Helpers: three robots blame each other, Pip rolls to the curtain, the curtain opens on the Home door.
import { TEXT, ROUTE_NAMES } from "./strings.js";
import { pathWords, shortPath, guessRoute } from "./core.js";
import { BOTS, robotSvg, addDefs } from "./bots.js";

const $ = (id) => document.getElementById(id);
const STORE_LANG = "robots404.lang";
const STEP = 1000;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasHistory = history.length > 1 && sameSiteReferrer();

const CONFETTI = ["#ff8c7b", "#94e6c7", "#c9adff", "#ffe27a", "#ffb98f"];

const guess = guessRoute(pathWords(location.pathname));
const path = shortPath(location.pathname);
const scene = $("scene");
const world = $("world");
let lang = pickLang();
let phase = "bicker";
let current = { who: "bolt", key: "bolt" };
let lastSilly = -1;
let leaving = false;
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
  const bubbleEl = $("bubble");
  bubbleEl.dataset.who = who;
  bubbleEl.classList.remove("pop");
  void bubbleEl.offsetWidth;
  bubbleEl.classList.add("pop");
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

function lineTime(key) {
  if (!sound) return STEP;
  return Math.max(STEP, t(key, { path, route: routeName() }).length * 52 + 300);
}

function play() {
  if (reduceMotion) return settle();
  let at = 0;
  for (const [who, key] of [["bolt", "bolt"], ["nib", "nib"], ["cog", "cog"], ["both", "bothLine"]]) {
    later(at, () => say(who, key));
    at += lineTime(key);
  }
  later(at, pipArrives);
  later(at + STEP, ready);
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
  document.body.classList.add("is-open");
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
  if (leaving) {
    location.href = href;
    return;
  }
  leaving = true;
  if (phase !== "open") pull();
  // The door swings open, the robots march in one by one, Pip last, then the camera flies through.
  document.body.classList.add("marching");
  for (const b of world.querySelectorAll(".bot")) b.classList.add("walking");
  say("pip", "comeOn");
  sfx("creak");
  caption("doorCaption");
  [0, 180, 360, 540].forEach((ms) => setTimeout(() => sfx("hop"), ms + 450));
  setTimeout(() => document.body.classList.add("zoom"), 1250);
  setTimeout(() => sfx("chord"), 1500);
  setTimeout(() => { location.href = href; }, 2350);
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
      if (phase === "bicker" && !reduceMotion) {
        timers.forEach(clearTimeout);
        timers.length = 0;
        play();
      }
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
  scene.querySelector(".stage").addEventListener("click", (e) => {
    if (phase !== "open" && !e.target.closest("a")) pull();
  });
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
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    leaving = false;
    document.body.classList.remove("zoom", "marching");
    for (const b of world.querySelectorAll(".bot")) b.classList.remove("walking");
  });
}

addDefs();
drawBots();
wire();
scene.classList.add("bicker");
applyLang();
play();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => { /* offline copy is optional */ });
}
