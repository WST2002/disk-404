import { parsePath, guessRoute, normaliseKey, fakeSize, maskPath, ROUTES } from "/assets/core.js";
import { TEXT, ROUTE_NAMES, LOST_FILES } from "/assets/strings.js";

const ALL_KEYS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "?"];
const STORE_LANG = "museum404.lang";
const STORE_FOUND = "museum404.found";
const STORE_LOST = "museum404.lost";
const MAX_LOST = 5;
const SHELF_COLOURS = ["#ffd23f", "#ff9fbf", "#8fd6cc", "#c9b6ff", "#ffb07a"];
const CONFETTI = ["#ffd23f", "#ff5c93", "#1f9e8f", "#5b3fa8"];

const $ = (id) => document.getElementById(id);
const file = parsePath(location.pathname);
const guess = guessRoute(file.words);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasHistory = history.length > 1 && sameSiteReferrer();
const digitName = /[0-9]/.test(file.firstChar);
const originalUrl = location.pathname + location.search + location.hash;
const maskedPath = maskPath(location.pathname, file.firstChar);
const maskedUrl = maskedPath && maskedPath + location.search + location.hash;

function sameSiteReferrer() {
  try { return new URL(document.referrer).origin === location.origin; } catch { return false; }
}

let lang = pickLang();
let wrongTries = 0;
let lastResult = null;
const found = loadFound();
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

// Splits a translated sentence around one placeholder and puts a node there.
function textWith(key, varName, node, vars = {}) {
  const [before, after = ""] = t(key, { ...vars, [varName]: "|SLOT|" }).split("|SLOT|");
  return el("span", {}, before, node, after);
}

function restart(node, className) {
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}

/* ---------- the address bar loses the letter too ---------- */

function setAddress(restored) {
  if (!maskedUrl) return;
  try { history.replaceState(history.state, "", restored ? originalUrl : maskedUrl); } catch { /* some embeds block it; the page still works */ }
}

function renderTitle() {
  document.title = t("docTitle", { name: lastResult?.kind === "found" ? file.fileName : file.masked });
}

/* ---------- sound (silent until the visitor turns it on) ---------- */

function tone(freq, start, dur, type = "triangle", gain = 0.05) {
  const osc = audio.createOscillator();
  const g = audio.createGain();
  const at = audio.currentTime + start;
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(audio.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

// A soft, warm hiss: filtered noise, never a buzzer.
function hiss(start, dur) {
  const len = Math.floor(audio.sampleRate * dur);
  const buf = audio.createBuffer(1, len, audio.sampleRate);
  const data = buf.getChannelData(0);
  for (let j = 0; j < len; j++) data[j] = (Math.random() * 2 - 1) * Math.sin((Math.PI * j) / len);
  const src = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const g = audio.createGain();
  filter.type = "lowpass";
  filter.frequency.value = 1400;
  g.gain.value = 0.12;
  src.buffer = buf;
  src.connect(filter).connect(g).connect(audio.destination);
  src.start(audio.currentTime + start);
}

function keyClicks(count) {
  for (let i = 0; i < count; i++) tone(1800 + (i % 3) * 120, i * 0.09, 0.025, "square", 0.025);
}

function play(kind, count = 0) {
  if (!soundOn || !audio) return;
  if (kind === "on") { tone(523, 0, 0.1); tone(784, 0.1, 0.16); }
  if (kind === "wrong") { keyClicks(count); hiss(count * 0.09, 0.35); tone(392, count * 0.09 + 0.2, 0.25); }
  if (kind === "found") {
    keyClicks(count);
    [523, 659, 784, 1047].forEach((f, i) => tone(f, count * 0.09 + 0.1 + i * 0.11, 0.3));
  }
  if (kind === "secret") { tone(784, 0, 0.12); tone(1047, 0.14, 0.18); tone(1319, 0.3, 0.4); }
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
  play("on");
}

/* ---------- rendering ---------- */

function routeLink(route) {
  return el("a", { href: route.path }, ROUTE_NAMES[lang][route.path]);
}

function shownName() {
  const kind = lastResult?.kind;
  if (kind === "found" || kind === "other") return (lastResult.char + file.fileName.slice(1)).slice(0, 8);
  return file.masked;
}

function renderFileName(animate = false) {
  const kind = lastResult?.kind === "found" || lastResult?.kind === "other" ? lastResult.kind : "lost";
  $("file-masked").replaceChildren(...[...shownName()].map((ch, i) => {
    const span = el("span", { class: i === 0 ? `ch first ${kind}` : "ch" }, ch);
    if (animate && !reducedMotion) {
      span.style.setProperty("--i", String(i));
      span.classList.add("assemble");
    }
    return span;
  }));
}

// On arrival the real first letter is shown for a moment, then glitches away and leaves "?".
function eraseFirstLetter() {
  if (reducedMotion) return;
  const first = document.querySelector("#file-masked .first");
  first.dataset.ghost = file.firstChar;
  first.classList.add("erasing");
  first.addEventListener("animationend", () => first.classList.remove("erasing"), { once: true });
}

// After the on-page glitch the same letter disappears from the real address. Instant under reduced motion.
function maskAddressBar() {
  setTimeout(() => { if (lastResult?.kind !== "found") setAddress(false); }, reducedMotion ? 0 : 450);
}

function renderShelf(newKey = null) {
  $("collected").textContent = found.size >= ALL_KEYS.length ? t("allFound") : t("collected", { count: found.size });
  $("shelf-list").replaceChildren(...ALL_KEYS.map((k, i) => {
    const li = el("li", {}, k);
    if (found.has(k)) {
      li.classList.add("got");
      li.style.setProperty("--c", SHELF_COLOURS[i % SHELF_COLOURS.length]);
      if (k === newKey && !reducedMotion) li.classList.add("new");
    }
    return li;
  }));
  document.querySelectorAll("#keys button").forEach((b) => b.classList.toggle("seen", found.has(b.dataset.key)));
}

function renderVisits() {
  if (!earlierLost.length) return;
  $("chkdsk").hidden = false;
  $("chkdsk-title").textContent = t("chkdsk", { count: earlierLost.length });
  $("chkdsk-list").replaceChildren(...earlierLost.map((path, i) =>
    el("li", {}, textWith("chkdskItem", "path", el("a", { href: path }, path), { num: String(i + 1).padStart(3, "0") }))));
}

function renderSay() {
  const kind = lastResult?.kind;
  const key = kind === "found" ? "reactFound" : kind === "secret" ? "reactSecret" : kind === "other" ? "reactWrong" : "explain";
  $("say").textContent = found.size >= ALL_KEYS.length && kind ? t("allFound") : t(key);
  $("say-bar").hidden = !maskedUrl || Boolean(kind);
}

function renderStatic() {
  document.documentElement.lang = lang;
  renderTitle();
  document.querySelectorAll("[data-t]").forEach((node) => { node.textContent = t(node.dataset.t); });
  document.querySelectorAll("[data-tl]").forEach((node) => { node.setAttribute("aria-label", t(node.dataset.tl)); });
  $("file-dir").textContent = file.directory;
  $("file-size").textContent = fakeSize(file.fileName);
  const [before, after = ""] = t("prompt", { masked: "|NAME|" }).split("|NAME|.HTM");
  $("prompt-label").replaceChildren(before, el("span", { class: "nowrap" }, `${file.masked}.HTM`), after);
  $("hint").textContent = t(file.fallback ? "hintFallback" : "hint");

  const top = $("guess");
  top.hidden = !guess.confident;
  if (guess.confident) top.replaceChildren(textWith("guessTop", "route", routeLink(guess.route)));

  $("jumps").replaceChildren(...ROUTES.map((r) => el("li", {}, routeLink(r))));
  renderSay();
  renderShelf();
  renderVisits();
  if (lastResult) renderResult(lastResult, false);
}

function confetti() {
  const box = el("div", { class: "confetti", "aria-hidden": "true" });
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const dist = 120 + (i % 3) * 60;
    const bit = el("i");
    bit.style.setProperty("--x", `${Math.round(Math.cos(angle) * dist)}px`);
    bit.style.setProperty("--y", `${Math.round(Math.sin(angle) * dist * 0.6)}px`);
    bit.style.setProperty("--c", CONFETTI[i % CONFETTI.length]);
    box.append(bit);
  }
  return box;
}

function renderResult(result, announce = true) {
  const out = $("out");
  let box;

  if (result.kind === "found") {
    const name = el("strong", {}, ROUTE_NAMES[lang][guess.route.path]);
    box = el("div", { class: "file found" },
      el("p", { class: "title" }, t("restored", { name: file.fileName })),
      el("p", {}, t("yourFile")),
      el("div", { class: "moved" },
        el("p", {}, textWith(guess.confident ? "movedTo" : "movedHome", "route", name)),
        el("a", { class: "btn go", id: "go-there", href: guess.route.path }, `${t("goThere")} →`)),
      el("p", { class: "muted" }, t("afterWin")),
    );
    if (announce && !reducedMotion) box.append(confetti());
  } else if (result.kind === "secret") {
    box = el("div", { class: "file secret" },
      el("p", { class: "title" }, t("secretTitle")),
      el("p", { class: "story" }, t("secret")),
    );
  } else {
    const name = (result.char + file.fileName.slice(1)).slice(0, 8);
    const key = /[A-Z]/.test(result.char) ? result.char : "#";
    box = el("div", { class: "file" },
      el("p", { class: "title" }, t("notYours", { name })),
      el("span", { class: "tag", "aria-hidden": "true" }, `${name}.HTM`),
      el("p", { class: "story" }, LOST_FILES[lang][key]),
      el("p", { class: "muted" }, t("tryAgain")),
    );
  }

  if (!announce) out.removeAttribute("aria-live");
  out.replaceChildren(box);
  if (!announce) out.setAttribute("aria-live", "polite");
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

  const isNew = ALL_KEYS.includes(char) && !found.has(char);
  if (ALL_KEYS.includes(char)) {
    found.add(char);
    write(STORE_FOUND, [...found].join(""));
  }

  if (kind === "other") wrongTries++;
  $("hint").hidden = wrongTries < 2 || kind === "found";

  lastResult = { kind, char };
  renderResult(lastResult);
  renderShelf(isNew ? char : null);
  renderFileName(kind !== "secret");
  renderSay();
  renderTitle();
  setAddress(kind === "found");
  if (!reducedMotion) restart($("dot"), kind === "other" ? "tilt" : "hop");
  play(kind, kind === "secret" ? 0 : shownName().length);

  $("menu").classList.toggle("armed", kind === "found");
  $("floppy").classList.toggle("restored", kind === "found");
  if (kind === "found") {
    $("go-there").focus({ preventScroll: true });
  }
  $("out").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
}

function retry() {
  lastResult = null;
  wrongTries = 0;
  $("out").replaceChildren();
  $("hint").hidden = true;
  $("undelete").classList.remove("used");
  $("menu").classList.remove("armed");
  $("floppy").classList.remove("restored");
  renderFileName();
  renderSay();
  renderTitle();
  setAddress(false);
  $("first-char").focus();
}

function goBack() {
  if (hasHistory) history.back();
  else location.href = "/";
}

// The keypad is one Tab stop; arrow keys, Home and End move inside it (roving tabindex).
function buildKeys() {
  const box = $("keys");
  const buttons = [...box.querySelectorAll("button")].filter((b) => digitName || !b.classList.contains("digit"));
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

buildKeys();
buildLangPicker();
wire();
renderStatic();
renderFileName();
eraseFirstLetter();
maskAddressBar();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => { /* offline copy is optional */ });
}
