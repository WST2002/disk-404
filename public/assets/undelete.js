import { parsePath, guessRoute, normaliseKey, fakeSize, ROUTES } from "/assets/core.js";
import { TEXT, ROUTE_NAMES, LOST_FILES } from "/assets/strings.js";

const ALL_KEYS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "?"];
const STORE_LANG = "disk404.lang";
const STORE_FOUND = "disk404.found";
const STORE_LOST = "disk404.lost";
const MAX_LOST = 5;

const $ = (id) => document.getElementById(id);
const file = parsePath(location.pathname);
const guess = guessRoute(file.words);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasHistory = history.length > 1 && sameSiteReferrer();
const digitName = /[0-9]/.test(file.firstChar);

function sameSiteReferrer() {
  try { return new URL(document.referrer).origin === location.origin; } catch { return false; }
}

let lang = pickLang();
let wrongTries = 0;
let lastResult = null;
let found = loadFound();
const earlierLost = rememberLost();
let audio = null;
let soundOn = false;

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

function loadFound() {
  const raw = read(STORE_FOUND) || "";
  return new Set([...raw].filter((c) => ALL_KEYS.includes(c)));
}

// Keeps the last few missing addresses on this device only, so a return visit can offer them back.
function rememberLost() {
  let list = [];
  try { list = JSON.parse(read(STORE_LOST) || "[]").filter((p) => typeof p === "string").slice(0, MAX_LOST); } catch { list = []; }
  const here = location.pathname.slice(0, 120);
  write(STORE_LOST, JSON.stringify([here, ...list.filter((p) => p !== here)].slice(0, MAX_LOST)));
  return list.filter((p) => p !== here);
}

function renderChkdsk() {
  const box = $("chkdsk");
  if (!earlierLost.length) return;
  box.hidden = false;
  $("chkdsk-title").textContent = t("chkdsk", { count: earlierLost.length });
  $("chkdsk-list").replaceChildren(...earlierLost.map((path, i) => {
    const num = String(i + 1).padStart(4, "0");
    const [before, after = ""] = t("chkdskItem", { num, path: "|LINK|" }).split("|LINK|");
    return el("li", {}, before, el("a", { href: path }, path), after);
  }));
}

function t(key, vars = {}) {
  const s = TEXT[lang][key] ?? TEXT.en[key];
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) node.append(c);
  return node;
}

/* ---------- sound (silent until the visitor turns it on) ---------- */

function tone(freq, start, dur, type = "square", gain = 0.04) {
  const ctx = audio;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + dur + 0.02);
}

function seek(count = 5) {
  const ctx = audio;
  for (let i = 0; i < count; i++) {
    const len = Math.floor(ctx.sampleRate * 0.03);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let j = 0; j < len; j++) data[j] = (Math.random() * 2 - 1) * (1 - j / len) ** 3;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = 0.25;
    src.buffer = buf;
    src.connect(g).connect(ctx.destination);
    src.start(ctx.currentTime + i * 0.09);
  }
}

function play(kind) {
  if (!soundOn || !audio) return;
  if (kind === "seek") seek();
  if (kind === "wrong") { seek(3); tone(220, 0.3, 0.18); }
  if (kind === "found") { seek(4); tone(523, 0.4, 0.12); tone(659, 0.52, 0.12); tone(784, 0.64, 0.25); }
  if (kind === "secret") { tone(784, 0, 0.1, "triangle"); tone(1047, 0.12, 0.3, "triangle"); }
}

function toggleSound() {
  soundOn = !soundOn;
  if (soundOn && !audio) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audio = new Ctx();
  }
  if (soundOn && audio && audio.state === "suspended") audio.resume();
  $("sound").setAttribute("aria-pressed", String(soundOn));
  $("sound-state").textContent = t(soundOn ? "on" : "off");
  $("sound-state").dataset.t = soundOn ? "on" : "off";
  if (soundOn) play("seek");
}

/* ---------- cluster map ---------- */

function buildClusters() {
  const box = $("clusters");
  let seed = 0;
  for (const ch of file.fileName) seed = (seed * 33 + ch.charCodeAt(0)) % 2147483647;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = 18 + Math.floor(rand() * 20);
  for (let i = 0; i < 64; i++) {
    const cell = el("i");
    if (i >= start && i < start + 6) cell.className = "lost";
    else if (rand() < 0.45) cell.className = "used";
    box.append(cell);
  }
}

function markClusters(state) {
  document.querySelectorAll("#clusters i.lost, #clusters i.found, #clusters i.other").forEach((cell, i) => {
    const apply = () => { cell.className = state === "reset" ? "lost" : state === "found" ? "lost found" : "lost other"; };
    if (reducedMotion || state === "reset") apply();
    else setTimeout(apply, 90 * i);
  });
}

/* ---------- rendering ---------- */

function routeLink(route) {
  return el("a", { href: route.path }, `${route.dos}  (${ROUTE_NAMES[lang][route.path]})`);
}

function renderStatic() {
  document.documentElement.lang = lang;
  document.title = t("docTitle", { masked: file.masked });
  document.querySelectorAll("[data-t]").forEach((node) => { node.textContent = t(node.dataset.t); });
  document.querySelectorAll("[data-tl]").forEach((node) => { node.setAttribute("aria-label", t(node.dataset.tl)); });
  $("cmd-cd").textContent = t("cd", { path: file.fullPath });
  $("cmd-undelete").textContent = t("undeleteCmd", { dir: file.directory });
  renderFileName();
  $("file-size").textContent = fakeSize(file.fileName);
  const [before, after = ""] = t("prompt", { masked: "|NAME|" }).split("|NAME|.HTM");
  $("prompt-label").replaceChildren(before, el("span", { class: "nowrap" }, `${file.masked}.HTM`), after);
  $("hint").textContent = t(file.fallback ? "hintFallback" : "hint");

  const top = $("guess");
  top.hidden = !guess.confident;
  if (guess.confident) top.replaceChildren(textWithLink("guessTop", guess.route));

  const jumps = $("jumps");
  jumps.replaceChildren(...ROUTES.map((r) => el("li", {}, routeLink(r))));
  renderCollected();
  renderChkdsk();
  if (lastResult) renderResult(lastResult, false);
}

function renderFileName() {
  const cell = $("file-masked");
  const kind = lastResult?.kind;
  if (kind === "found" || kind === "other") {
    const letter = el("span", { class: kind === "found" ? "ok" : "other-letter" }, lastResult.char);
    cell.replaceChildren(letter, (lastResult.char + file.fileName.slice(1)).slice(1, 8));
  } else {
    cell.textContent = file.masked;
  }
}

function driveLight() {
  const led = $("led");
  led.classList.remove("reading");
  void led.offsetWidth;
  led.classList.add("reading");
}

function renderCollected() {
  const node = $("collected");
  node.textContent = found.size >= ALL_KEYS.length ? t("allFound") : t("collected", { count: found.size });
  document.querySelectorAll("#keys button").forEach((b) => b.classList.toggle("seen", found.has(b.dataset.key)));
}

function renderResult(result, announce = true) {
  const out = $("out");
  const box = el("div", { class: result.kind === "found" ? "file found" : "file" });

  if (result.kind === "found") {
    box.append(
      el("p", { class: "ok" }, t("restored", { name: file.fileName })),
      el("p", {}, t("yourFile")),
      el("p", { class: "moved" }, guess.confident
        ? textWithLink("movedTo", guess.route)
        : textWithLink("movedHome", guess.route)),
      el("p", { class: "dim" }, t("afterWin")),
    );
  } else if (result.kind === "secret") {
    box.append(el("p", { class: "ok" }, t("secretTitle")), el("p", {}, t("secret")));
  } else {
    const name = (result.char + file.fileName.slice(1)).slice(0, 8);
    const key = /[A-Z]/.test(result.char) ? result.char : "#";
    box.append(
      el("p", {}, t("notYours", { name })),
      el("p", { class: "dim" }, `TYPE ${name}.HTM`),
      el("p", {}, LOST_FILES[lang][key]),
      el("p", {}, t("tryAgain")),
    );
  }

  if (!announce) out.removeAttribute("aria-live");
  out.replaceChildren(box);
  if (!announce) out.setAttribute("aria-live", "polite");
}

function textWithLink(key, route) {
  const span = el("span");
  const [before, after = ""] = t(key, { route: "|LINK|" }).split("|LINK|");
  span.append(before, routeLink(route), after);
  return span;
}

/* ---------- the undelete itself ---------- */

function attempt(rawKey) {
  const char = normaliseKey(rawKey);
  if (!char) return;
  $("undelete").classList.add("used");
  $("first-char").value = "";

  let kind;
  if (char === "?") kind = "secret";
  else if (char === file.firstChar) kind = "found";
  else kind = "other";

  if (ALL_KEYS.includes(char)) {
    found.add(char);
    write(STORE_FOUND, [...found].join(""));
  }

  if (kind === "other") wrongTries++;
  $("hint").hidden = wrongTries < 2 || kind === "found";

  lastResult = { kind, char };
  renderResult(lastResult);
  renderCollected();
  markClusters(kind === "found" ? "found" : kind === "secret" ? "reset" : "other");
  renderFileName();
  driveLight();
  play(kind === "found" ? "found" : kind === "secret" ? "secret" : "wrong");

  $("menu").classList.toggle("armed", kind === "found");
  if (kind === "found") {
    $("menu-title").setAttribute("tabindex", "-1");
    $("menu-title").focus({ preventScroll: reducedMotion });
    $("menu-title").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  }
}

function retry() {
  lastResult = null;
  wrongTries = 0;
  $("out").replaceChildren();
  $("hint").hidden = true;
  $("undelete").classList.remove("used");
  $("menu").classList.remove("armed");
  markClusters("reset");
  renderFileName();
  $("first-char").focus();
}

function goBack() {
  if (hasHistory) history.back();
  else location.href = "/";
}

// The keypad is one Tab stop; arrow keys, Home and End move inside it (roving tabindex).
function buildKeys() {
  const box = $("keys");
  if (digitName) for (const d of "0123456789") box.append(el("button", { type: "button", "data-key": d }, d));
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

function buildLangPicker() {
  const select = $("lang");
  select.value = lang;
  select.addEventListener("change", () => {
    lang = select.value;
    write(STORE_LANG, lang);
    renderStatic();
  });
}

function wire() {
  const input = $("first-char");
  input.addEventListener("input", () => attempt(input.value.slice(-1)));
  $("undelete").addEventListener("submit", (e) => e.preventDefault());
  $("sound").addEventListener("click", toggleSound);
  $("retry").addEventListener("click", retry);
  $("fail").addEventListener("click", goBack);
  const back = $("back");
  back.hidden = !hasHistory;
  back.addEventListener("click", goBack);

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    const k = e.key.toLowerCase();
    if (e.key === "Escape") { e.preventDefault(); retry(); return; }
    if (!digitName && /^[1-4]$/.test(k)) { location.href = ROUTES[Number(k) - 1].path; return; }
    if (lastResult?.kind === "found") {
      if (k === "a") location.href = "/";
      else if (k === "r") { e.preventDefault(); retry(); }
      else if (k === "f") goBack();
      return;
    }
    if (normaliseKey(e.key)) { e.preventDefault(); attempt(e.key); }
  });
}

function bootReveal() {
  if (reducedMotion) return;
  [...$("main").children].forEach((node, i) => {
    node.style.setProperty("--i", String(i));
    node.classList.add("boot");
  });
  driveLight();
}

bootReveal();
buildClusters();
buildKeys();
buildLangPicker();
wire();
renderStatic();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => { /* offline copy is optional */ });
}
