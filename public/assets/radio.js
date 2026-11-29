import {
  parsePath, guessRoute, lostFrequency, ghostOffset, nextGhost, nearestSignal, signalStrength,
  clampToBand, formatKhz, BAND, HOME_FREQ, GHOST_FREQS, ROUTES,
} from "/assets/core.js";
import { TEXT, ROUTE_NAMES, ROUTE_NOTES, VOICES } from "/assets/strings.js";

const HOLD_MS = 3000;
const DECAY_MS = 700;
const SPEAK_MS = 6000;
const MAX_MISSED = 5;
const STORE_LANG = "klst.lang";
const STORE_HEARD = "klst.heard";
const STORE_LOST = "klst.lost";

const $ = (id) => document.getElementById(id);
const root = document.body;
const dial = $("dial");
const holdButton = $("hold");
const lost = parsePath(location.pathname);
const guess = guessRoute(lost.words);
const target = lostFrequency(location.pathname);
const voiceStart = ghostOffset(location.pathname);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasHistory = history.length > 1 && sameSiteReferrer();
const SIGNALS = [
  { kind: "lost", freq: target },
  ...GHOST_FREQS.map((freq) => ({ kind: "voice", freq })),
  { kind: "secret", freq: HOME_FREQ },
];

let lang = pickLang();
const heard = loadHeard();
const missed = rememberLost();
let freq = startFrequency();
let tuned = null;
let locked = null;
let lastLocked = null;
let foundLost = false;
let nextVoice = null;
let extra = null;
let statusKey = "";
let holding = false;
let progress = 0;
let holdStart = 0;
let lastFrame = 0;
let frame = 0;
let keyHoldEnded = 0;
let keyTuning = false;
let captionKey = "";
let sound = null;
let soundOn = false;
let speakingUntil = 0;

function sameSiteReferrer() {
  try { return new URL(document.referrer).origin === location.origin; } catch { return false; }
}

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private mode: the radio works without saving */ }
}

function pickLang() {
  const saved = read(STORE_LANG);
  if (saved && TEXT[saved]) return saved;
  const nav = (navigator.languages || [navigator.language || "en"]).map((l) => l.slice(0, 2).toLowerCase());
  return nav.find((l) => TEXT[l]) || "en";
}

function loadHeard() {
  try {
    const list = JSON.parse(read(STORE_HEARD) || "[]");
    return new Set(list.filter((f) => GHOST_FREQS.includes(f) || f === HOME_FREQ));
  } catch {
    return new Set();
  }
}

// Earlier lost addresses, kept on this device only, come back as missed calls.
function rememberLost() {
  let list = [];
  try { list = JSON.parse(read(STORE_LOST) || "[]").filter((p) => typeof p === "string").slice(0, MAX_MISSED); } catch { list = []; }
  const here = location.pathname.slice(0, 120);
  write(STORE_LOST, JSON.stringify([here, ...list.filter((p) => p !== here)].slice(0, MAX_MISSED)));
  return list.filter((p) => p !== here);
}

// Start well away from the lost page and off any voice, so there is something to tune.
function startFrequency() {
  let f = clampToBand(target + (target < (BAND.min + BAND.max) / 2 ? 315 : -315));
  while (nearestSignal(f, SIGNALS)) f = clampToBand(f + BAND.step);
  return f;
}

function t(key, vars = {}) {
  const s = TEXT[lang][key] ?? TEXT.en[key];
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}
const khz = (f) => formatKhz(f, lang);
const routeName = (route) => ROUTE_NAMES[lang][route.path];

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

// Fills a sentence that has one {slot}, putting a node where the slot is.
function withNode(key, slot, node, vars = {}) {
  const [before, after = ""] = t(key, { ...vars, [slot]: "\u0000" }).split("\u0000");
  return [before, node, after];
}

/* ---------- sound: off until the visitor turns it on, all generated here ---------- */

function makeSound() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);

  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const loop = () => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start();
    return src;
  };

  const hiss = ctx.createBiquadFilter();
  hiss.type = "bandpass";
  hiss.frequency.value = 2400;
  hiss.Q.value = 0.5;
  const staticGain = ctx.createGain();
  staticGain.gain.value = 0;
  loop().connect(hiss).connect(staticGain).connect(master);

  const hum = ctx.createOscillator();
  const humGain = ctx.createGain();
  hum.frequency.value = 50;
  humGain.gain.value = 0.02;
  hum.connect(humGain).connect(master);
  hum.start();

  const whistle = ctx.createOscillator();
  const whistleGain = ctx.createGain();
  whistle.type = "sine";
  whistleGain.gain.value = 0;
  whistle.connect(whistleGain).connect(master);
  whistle.start();

  // A murmur shaped like speech: noise through two moving formants, pulsed into syllables.
  const voiceGain = ctx.createGain();
  voiceGain.gain.value = 0;
  const syllables = ctx.createGain();
  syllables.gain.value = 0.5;
  for (const [f, q] of [[620, 7], [1450, 9]]) {
    const formant = ctx.createBiquadFilter();
    formant.type = "bandpass";
    formant.frequency.value = f;
    formant.Q.value = q;
    const drift = ctx.createOscillator();
    const driftDepth = ctx.createGain();
    drift.frequency.value = 0.7 + f / 2000;
    driftDepth.gain.value = f * 0.25;
    drift.connect(driftDepth).connect(formant.frequency);
    drift.start();
    loop().connect(formant).connect(syllables);
  }
  const pulse = ctx.createOscillator();
  const pulseDepth = ctx.createGain();
  pulse.frequency.value = 4.2;
  pulseDepth.gain.value = 0.5;
  pulse.connect(pulseDepth).connect(syllables.gain);
  pulse.start();
  syllables.connect(voiceGain).connect(master);

  return { ctx, staticGain, whistle, whistleGain, voiceGain, master };
}

function mixSound(distance, staticLevel) {
  if (!soundOn || !sound) return;
  const now = sound.ctx.currentTime;
  const speaking = locked !== null && performance.now() < speakingUntil;
  const clarity = speaking ? 1 : tuned ? progress : 0;
  sound.staticGain.gain.setTargetAtTime(0.09 * staticLevel, now, 0.06);
  const whistleOn = distance > 0 && distance <= 54;
  if (whistleOn) sound.whistle.frequency.setTargetAtTime(240 + distance * 32, now, 0.05);
  sound.whistleGain.gain.setTargetAtTime(whistleOn ? 0.02 * signalStrength(distance) : 0, now, 0.08);
  sound.voiceGain.gain.setTargetAtTime(0.7 * clarity, now, 0.1);
}

function chime() {
  if (!soundOn || !sound) return;
  const { ctx, master } = sound;
  [523.25, 783.99, 1046.5].forEach((f, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = f;
    const at = ctx.currentTime + i * 0.14;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.06, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + 1.5);
  });
}

function toggleSound() {
  soundOn = !soundOn;
  if (soundOn && !sound) sound = makeSound();
  if (sound) {
    if (soundOn) sound.ctx.resume();
    else sound.ctx.suspend();
  }
  $("sound").setAttribute("aria-pressed", String(soundOn));
  $("sound-state").textContent = t(soundOn ? "on" : "off");
  update();
}

/* ---------- tuning ---------- */

function minDistance(f) {
  return Math.min(...SIGNALS.map((s) => Math.abs(f - s.freq)));
}

function setFreq(f) {
  const next = clampToBand(f);
  if (next !== freq && holding) endHold();
  freq = next;
  dial.value = String(freq);
  update();
}

// Like automatic frequency control: let go near a signal and the needle is pulled onto it.
function pullIn() {
  const near = nearestSignal(freq, SIGNALS);
  if (!near || near.distance === 0) return;
  if (reducedMotion) { setFreq(near.freq); return; }
  const step = () => {
    if (freq === near.freq) return;
    setFreq(freq + Math.sign(near.freq - freq) * BAND.step);
    setTimeout(step, 70);
  };
  step();
}

function update() {
  const distance = minDistance(freq);
  const strength = signalStrength(distance);
  tuned = SIGNALS.find((s) => s.freq === freq) || null;
  if (locked !== null && locked !== freq) locked = null;

  const isLocked = locked !== null;
  const staticLevel = isLocked ? 0.04 : (1 - strength * 0.55) * (1 - progress);
  root.style.setProperty("--signal", (isLocked ? 1 : Math.max(strength * 0.85, progress)).toFixed(3));
  root.style.setProperty("--static", staticLevel.toFixed(3));
  root.style.setProperty("--hold", (isLocked ? 0 : progress).toFixed(3));

  $("readout").textContent = khz(freq);
  dial.setAttribute("aria-valuetext", t(tuned ? "valueSignal" : "valueStatic", { freq: khz(freq) }));
  holdButton.classList.toggle("ready", Boolean(tuned) && !isLocked && !holding);

  let key;
  if (isLocked) key = "statusLocked";
  else if (holding) key = "statusHolding";
  else if (tuned) key = reducedMotion ? "statusReadyQuick" : "statusReady";
  else if (distance <= 27) key = "statusNear";
  else key = "statusStatic";
  if (!(statusKey === "statusSlipped" && key === "statusReady")) setStatus(key);

  renderCaption();
  mixSound(distance, staticLevel);
}

function setStatus(key) {
  if (key === statusKey) return;
  statusKey = key;
  const node = $("status");
  node.textContent = t(key, { freq: khz(key === "statusLocked" ? freq : target) });
  node.classList.toggle("good", key === "statusReady" || key === "statusReadyQuick" || key === "statusLocked");
}

/* ---------- holding the signal ---------- */

function startHold() {
  if (holding || (locked !== null && locked === freq)) return;
  if (!tuned) {
    statusKey = "";
    setStatus("statusStatic");
    return;
  }
  if (reducedMotion) { lock(); return; }
  holding = true;
  holdButton.classList.add("pressed");
  holdStart = performance.now() - progress * HOLD_MS;
  update();
  tick(performance.now());
}

function endHold() {
  holdButton.classList.remove("pressed");
  if (!holding) return;
  holding = false;
  if (progress < 1) {
    statusKey = "";
    setStatus("statusSlipped");
  }
  lastFrame = performance.now();
  tick(lastFrame);
}

function tick(now) {
  cancelAnimationFrame(frame);
  if (holding) {
    progress = Math.min(1, (now - holdStart) / HOLD_MS);
    if (progress >= 1) { lock(); return; }
  } else {
    progress = Math.max(0, progress - (now - lastFrame) / DECAY_MS);
    lastFrame = now;
  }
  update();
  if (holding || progress > 0) frame = requestAnimationFrame(tick);
}

function lock() {
  cancelAnimationFrame(frame);
  holding = false;
  holdButton.classList.remove("pressed");
  progress = 0;
  locked = freq;
  lastLocked = tuned;
  speakingUntil = performance.now() + SPEAK_MS;
  const signal = tuned;

  if (signal.kind === "lost") {
    const first = !foundLost;
    foundLost = true;
    if (first) nextVoice = nextGhost(heard, voiceStart);
    extra = nextVoice ? { key: "secondVoice", freq: nextVoice } : null;
    renderAnswer();
  } else {
    heard.add(signal.freq);
    write(STORE_HEARD, JSON.stringify([...heard]));
    if (signal.kind === "voice" && (foundLost || nextVoice !== null)) {
      nextVoice = nextGhost(heard, voiceStart);
      extra = nextVoice ? { key: "nextVoice", freq: nextVoice } : { key: "allVoices" };
    }
    renderVoices();
  }
  captionKey = "";
  update();
  $("caption-text").textContent = sentenceFor(signal);
  renderExtra();
  renderMarks();
  chime();
  $("caption").closest(".transmission").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
}

/* ---------- the caption: every sound on this page is also written here ---------- */

function leadFor() {
  return lost.spoken ? t("leadName", { name: lost.spoken }) : t("leadNoName");
}

function restFor() {
  return t(guess.confident ? "restFound" : "restGone", { route: "\u0000" });
}

function sentenceFor(signal) {
  if (signal.kind === "lost") return `${leadFor()} ${restFor().replace("\u0000", routeName(guess.route))}`;
  return VOICES[lang][signal.freq];
}

function words(text, cls = "w") {
  return text.split(/\s+/).filter(Boolean).map((w) => el("span", { class: cls }, w));
}

function spaced(nodes) {
  return nodes.flatMap((n, i) => (i ? [" ", n] : [n]));
}

function renderCaption() {
  const view = holding || progress > 0 || (locked !== null && tuned)
    ? { signal: tuned, mode: "reveal" }
    : tuned
      ? { signal: tuned, mode: "waiting" }
      : lastLocked
        ? { signal: lastLocked, mode: "dim" }
        : { signal: SIGNALS[0], mode: "waiting" };
  const { signal, mode } = view;
  const key = `${signal.freq}|${mode}|${lang}`;
  const box = $("caption");

  if (key !== captionKey) {
    captionKey = key;
    const speakerKey = signal.kind === "lost" ? "speakerLost" : signal.kind === "secret" ? "speakerSecret" : "speakerVoice";
    $("speaker").textContent = mode === "dim"
      ? t("speakerStatic", { freq: khz(freq) })
      : t(speakerKey, { freq: khz(signal.freq), n: GHOST_FREQS.indexOf(signal.freq) + 1 });

    let nodes;
    if (signal.kind === "lost" && mode === "waiting") {
      nodes = [...words(leadFor(), "w on"), el("span", { class: "w on cut" }, t("cutOff")), el("span", { class: "breakup" }, t("breakup"))];
    } else if (signal.kind === "lost" && !guess.confident) {
      nodes = [...words(leadFor(), "w on"), ...words(restFor())];
    } else if (signal.kind === "lost") {
      const [before, after] = restFor().split("\u0000");
      const [, glue, rest] = after.match(/^(\S*)\s*([\s\S]*)$/);
      const route = el("span", { class: "w" }, el("strong", {}, routeName(guess.route)), glue);
      nodes = [...words(leadFor(), "w on"), ...words(before), route, ...words(rest)];
    } else {
      nodes = words(VOICES[lang][signal.freq]);
    }
    box.replaceChildren(...spaced(nodes));
    $("caption").closest(".transmission").classList.toggle("dim", mode === "dim");
    if (mode !== "reveal") $("caption-text").textContent = mode === "waiting" && signal.kind === "lost" ? box.textContent : "";
  }

  const all = [...box.querySelectorAll(".w:not(.cut)")];
  const fixed = signal.kind === "lost" ? leadFor().split(/\s+/).filter(Boolean).length : 0;
  const shown = locked !== null || mode === "dim" ? all.length : fixed + Math.floor(progress * (all.length - fixed + 1));
  all.forEach((w, i) => w.classList.toggle("on", i < shown));
}

function renderExtra() {
  const node = $("extra");
  node.hidden = !extra;
  if (extra) node.textContent = t(extra.key, { freq: khz(extra.freq) });
}

function renderAnswer() {
  const node = $("answer");
  node.hidden = !foundLost;
  if (!foundLost) return;
  const label = `${t("goTo", { route: routeName(guess.route) })} →`;
  node.replaceChildren(el("a", { href: guess.route.path }, label));
}

/* ---------- markers on the dial glass ---------- */

function position(f) {
  return ((f - BAND.min) / (BAND.max - BAND.min)).toFixed(4);
}

function mark(f, kind, label) {
  const p = Number(position(f));
  const edge = p < 0.08 ? " edge-left" : p > 0.92 ? " edge-right" : "";
  const node = el("span", { class: `mark ${kind}${edge}`, style: `--p:${p}` });
  if (label) node.append(el("span", {}, label));
  return node;
}

function renderMarks() {
  const marks = [mark(target, "lost", t("lostMark"))];
  for (const f of heard) if (f !== HOME_FREQ) marks.push(mark(f, "heard"));
  if (nextVoice !== null && !heard.has(nextVoice)) marks.push(mark(nextVoice, "voice", t("voiceMark")));
  $("marks").replaceChildren(...marks);
}

/* ---------- panels ---------- */

function renderWays() {
  $("ways").replaceChildren(...ROUTES.map((route) => el("li", {},
    el("a", { href: route.path }, routeName(route), el("small", {}, ROUTE_NOTES[lang][route.path])))));
}

function renderVoices() {
  const found = GHOST_FREQS.filter((f) => heard.has(f));
  $("voices-count").textContent = found.length === GHOST_FREQS.length
    ? t("allVoices")
    : found.length ? t("voices", { count: found.length }) : t("voicesNone");
  const list = [...found, ...(heard.has(HOME_FREQ) ? [HOME_FREQ] : [])];
  $("voices").replaceChildren(...list.map((f) => {
    const preview = VOICES[lang][f].split(/\s+/).slice(0, 7).join(" ") + "…";
    const button = el("button", { type: "button", "aria-label": `${t("tuneTo", { freq: khz(f) })}: ${preview}` },
      el("b", {}, khz(f)), preview);
    button.addEventListener("click", () => {
      setFreq(f);
      dial.focus({ preventScroll: true });
      $("radio").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    });
    return el("li", {}, button);
  }));
}

function renderMissed() {
  if (!missed.length) return;
  $("missed").hidden = false;
  $("missed-list").replaceChildren(...missed.map((p) =>
    el("li", {}, el("a", { href: p }, `${p} · ${khz(lostFrequency(p))}`))));
}

function renderStatic() {
  document.documentElement.lang = lang;
  document.title = t("docTitle", { freq: khz(target) });
  document.querySelectorAll("[data-t]").forEach((node) => { node.textContent = t(node.dataset.t); });
  document.querySelectorAll("[data-tl]").forEach((node) => { node.setAttribute("aria-label", t(node.dataset.tl)); });
  $("sound-state").textContent = t(soundOn ? "on" : "off");
  $("hold-text").textContent = t(reducedMotion ? "holdQuick" : "hold");
  $("how").replaceChildren(...withNode(reducedMotion ? "howToQuick" : "howTo", "freq", el("strong", {}, khz(target))));

  const top = $("guess");
  top.hidden = !guess.confident;
  if (guess.confident) top.replaceChildren(...withNode("guessTop", "route", el("a", { href: guess.route.path }, routeName(guess.route))));

  const keep = statusKey;
  statusKey = "";
  setStatus(keep || "statusStatic");
  captionKey = "";
  renderWays();
  renderVoices();
  renderMissed();
  renderMarks();
  renderAnswer();
  renderExtra();
  update();
}

/* ---------- wiring ---------- */

function goBack() {
  if (hasHistory) history.back();
  else location.href = "/";
}

const isHoldKey = (e) => e.key === " " || e.key === "Enter";

function wire() {
  dial.addEventListener("input", () => setFreq(Number(dial.value)));
  dial.addEventListener("pointerdown", () => { keyTuning = false; });
  dial.addEventListener("keydown", (e) => { keyTuning = true; if (isHoldKey(e)) { e.preventDefault(); if (!e.repeat) startHold(); } });
  dial.addEventListener("keyup", (e) => { if (isHoldKey(e)) { e.preventDefault(); keyHoldEnded = performance.now(); endHold(); } });
  dial.addEventListener("change", () => { if (!keyTuning) pullIn(); });

  $("down").addEventListener("click", () => setFreq(freq - BAND.step));
  $("up").addEventListener("click", () => setFreq(freq + BAND.step));

  holdButton.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    holdButton.setPointerCapture(e.pointerId);
    startHold();
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) holdButton.addEventListener(type, endHold);
  holdButton.addEventListener("contextmenu", (e) => e.preventDefault());
  holdButton.addEventListener("keydown", (e) => { if (isHoldKey(e)) { e.preventDefault(); if (!e.repeat) startHold(); } });
  holdButton.addEventListener("keyup", (e) => { if (isHoldKey(e)) { e.preventDefault(); keyHoldEnded = performance.now(); endHold(); } });
  // Screen readers and switch access send a plain click with no press or key: listen at once.
  holdButton.addEventListener("click", (e) => {
    if (e.detail !== 0 || performance.now() - keyHoldEnded < 400) return;
    if (tuned) lock();
    else startHold();
  });

  $("sound").addEventListener("click", toggleSound);
  const back = $("back");
  back.hidden = !hasHistory;
  back.addEventListener("click", goBack);

  const select = $("lang");
  select.value = lang;
  select.addEventListener("change", () => {
    lang = select.value;
    write(STORE_LANG, lang);
    renderStatic();
  });

  // With nothing focused, the arrow keys still turn the dial and Space or Enter still holds.
  document.addEventListener("keydown", (e) => {
    if (e.target !== document.body || e.ctrlKey || e.metaKey || e.altKey) return;
    const moves = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    if (e.key in moves) { e.preventDefault(); setFreq(freq + moves[e.key] * BAND.step); }
    else if (isHoldKey(e)) { e.preventDefault(); if (!e.repeat) startHold(); }
  });
  document.addEventListener("keyup", (e) => {
    if (e.target === document.body && isHoldKey(e)) { keyHoldEnded = performance.now(); endHold(); }
  });
}

wire();
dial.value = String(freq);
renderStatic();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => { /* the offline copy is optional */ });
}
