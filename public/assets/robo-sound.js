// Robo sound: tiny synthesised robot voices and effects (WebAudio only, no files).
// Sound is OFF until enable() is called from a user gesture.

let ctx = null;
let master = null;
let on = false;
let noiseBuf = null;
const live = new Set();

const VOICES = {
  bolt: { lo: 600, hi: 900, wave: 'square', q: 6, formant: 1.6, tempo: 85, len: 0.07, gain: 0.9, bounce: true },
  nib: { lo: 250, hi: 400, wave: 'square', q: 4, formant: 2.2, tempo: 110, len: 0.09, gain: 1, growl: true },
  cog: { lo: 900, hi: 1300, wave: 'triangle', q: 8, formant: 1.4, tempo: 62, len: 0.05, gain: 0.85 },
  pip: { lo: 400, hi: 550, wave: 'triangle', q: 3, formant: 1.8, tempo: 130, len: 0.11, gain: 0.9, glide: true },
};

const MOODS = {
  angry: { tempo: 0.75, gain: 1.25, jump: 1.12 },
  calm: { tempo: 1.3, gain: 0.7, jump: 1 },
  happy: { tempo: 1, gain: 1, jump: 1 },
};

const MAX_LINE_MS = 2000;

function ready() {
  return on && ctx && master && ctx.state !== 'closed';
}

function track(node, stopAt) {
  live.add(node);
  node.onended = () => live.delete(node);
  node.start(stopAt[0]);
  node.stop(stopAt[1]);
}

function env(start, peak, attack, decay) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  g.connect(master);
  return g;
}

function tone(freq, start, dur, opts = {}) {
  const { wave = 'sine', peak = 0.5, attack = 0.008, toFreq, filter } = opts;
  const g = env(start, peak, attack, Math.max(dur - attack, 0.01));
  const o = ctx.createOscillator();
  o.type = wave;
  o.frequency.setValueAtTime(freq, start);
  if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, start + dur);
  if (filter) {
    o.connect(filter);
    filter.connect(g);
  } else {
    o.connect(g);
  }
  track(o, [start, start + dur + 0.05]);
  return o;
}

function noise(start, dur, opts = {}) {
  const { type = 'bandpass', from = 800, to = 3000, q = 1, peak = 0.4, attack = 0.02 } = opts;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, start);
  f.frequency.exponentialRampToValueAtTime(to, start + dur);
  const g = env(start, peak, attack, Math.max(dur - attack, 0.01));
  src.connect(f);
  f.connect(g);
  track(src, [start, start + dur + 0.05]);
}

function safe(fn) {
  return (...args) => {
    if (!ready()) return 0;
    try {
      return fn(...args) || 0;
    } catch {
      return 0;
    }
  };
}

function pick(lo, hi, steps = 5) {
  const i = Math.floor(Math.random() * steps);
  return lo * Math.pow(hi / lo, i / (steps - 1));
}

function syllables(text) {
  const out = [];
  let run = 0;
  for (const ch of String(text || '')) {
    if (/[\p{L}\p{N}]/u.test(ch)) {
      run++;
      if (run >= 2 + Math.floor(Math.random() * 2)) {
        out.push('s');
        run = 0;
      }
    } else {
      if (run > 0) out.push('s');
      run = 0;
      if (/[.,!?;:…-]/.test(ch)) out.push('p');
      else if (out.length && out[out.length - 1] !== 'p') out.push('_');
    }
  }
  if (run > 0) out.push('s');
  return out;
}

function voiceLine(v, units, m, mood, t0) {
  const beat = (v.tempo * m.tempo) / 1000;
  const maxEnd = t0 + MAX_LINE_MS / 1000;
  const sylCount = units.filter((u) => u === 's').length;
  let t = t0;
  let n = 0;
  let prev = pick(v.lo, v.hi);
  for (const u of units) {
    if (t >= maxEnd - v.len) break;
    if (u === 'p') { t += beat * 1.6; continue; }
    if (u === '_') { t += beat * 0.5; continue; }
    n++;
    let f = pick(v.lo, v.hi);
    if (mood === 'angry') f = Math.min(v.hi * 1.3, Math.max(f, prev) * m.jump);
    if (mood === 'happy' && n >= sylCount - 2) f = v.hi * (1 + 0.12 * (n - sylCount + 3));
    if (v.bounce && n % 2 === 0) f *= 1.15;
    prev = f;
    const len = v.len * (mood === 'calm' ? 1.25 : 1);
    const peak = 0.32 * v.gain * m.gain;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f * v.formant;
    bp.Q.value = v.q;
    const glideTo = v.glide ? f * (Math.random() < 0.5 ? 0.92 : 1.08) : mood === 'happy' && n === sylCount ? f * 1.3 : undefined;
    tone(f, t, len, { wave: v.wave, peak, attack: 0.006, toFreq: glideTo, filter: bp });
    if (v.growl) {
      const bp2 = ctx.createBiquadFilter();
      bp2.type = 'bandpass';
      bp2.frequency.value = f * v.formant;
      bp2.Q.value = v.q;
      tone(f * 1.018 * 0.5, t, len, { wave: 'sawtooth', peak: peak * 0.35, attack: 0.006, filter: bp2 });
    }
    t += beat;
  }
  return Math.min(t - t0, MAX_LINE_MS / 1000);
}

export function enable() {
  try {
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = 0.18;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    on = true;
    return true;
  } catch {
    on = false;
    return false;
  }
}

export function disable() {
  on = false;
  try {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    for (const n of live) {
      try { n.stop(); } catch { /* already stopped */ }
    }
    live.clear();
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  } catch { /* never throw */ }
}

export function isOn() {
  return ready() ? true : false;
}

const TALK = {
  bolt: { pitch: 1.6, rate: 1.2 },
  nib: { pitch: 0.8, rate: 1.15 },
  cog: { pitch: 1.8, rate: 1.25 },
  pip: { pitch: 1.25, rate: 1.05 },
  both: { pitch: 1.4, rate: 1.2 },
};

function talk(robot, text, mood) {
  if (!('speechSynthesis' in window)) return 0;
  const v = TALK[robot] || TALK.pip;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.split('/').join(' '));
  u.lang = document.documentElement.lang || 'en';
  u.pitch = v.pitch;
  u.rate = v.rate * (mood === 'angry' ? 1.15 : 1);
  u.volume = 0.9;
  speechSynthesis.speak(u);
  return Math.round((text.length * 60) / u.rate);
}

export const speak = safe((robot, text, mood = 'happy') => {
  const said = talk(robot, text, mood);
  if (said) return said;
  const m = MOODS[mood] || MOODS.happy;
  const units = syllables(text);
  if (!units.includes('s')) return 0;
  const t0 = ctx.currentTime + 0.02;
  const who = robot === 'both' ? ['bolt', 'nib'] : [robot];
  let dur = 0;
  for (const r of who) {
    const v = VOICES[r];
    if (v) dur = Math.max(dur, voiceLine(v, units, m, mood, t0));
  }
  return Math.max(Math.round(dur * 1000), said);
});

export const step = safe(() => {
  const t = ctx.currentTime;
  tone(1800 + Math.random() * 400, t, 0.025, { wave: 'square', peak: 0.12, attack: 0.002 });
  return 30;
});

export const hop = safe(() => {
  const t = ctx.currentTime;
  tone(260, t, 0.16, { wave: 'triangle', peak: 0.45, toFreq: 620 });
  tone(620, t + 0.12, 0.1, { wave: 'sine', peak: 0.2, toFreq: 480 });
  return 230;
});

export const puff = safe(() => {
  const t = ctx.currentTime;
  noise(t, 0.28, { type: 'highpass', from: 1500, to: 5000, q: 0.7, peak: 0.35, attack: 0.01 });
  tone(180, t, 0.12, { wave: 'sawtooth', peak: 0.12, toFreq: 120 });
  return 300;
});

export const aww = safe(() => {
  const t = ctx.currentTime;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 2;
  tone(620, t, 0.55, { wave: 'triangle', peak: 0.4, attack: 0.05, toFreq: 380, filter: bp });
  [1568, 2093, 2637].forEach((f, i) => tone(f, t + 0.45 + i * 0.08, 0.35, { wave: 'sine', peak: 0.15, attack: 0.004 }));
  return 1050;
});

export const whoosh = safe(() => {
  const t = ctx.currentTime;
  noise(t, 0.6, { type: 'bandpass', from: 400, to: 3500, q: 1.2, peak: 0.45, attack: 0.15 });
  return 620;
});

export const creak = safe(() => {
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 700;
  bp.Q.value = 5;
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(140, t);
  o.frequency.linearRampToValueAtTime(210, t + 0.5);
  lfo.frequency.value = 28;
  depth.gain.value = 25;
  lfo.connect(depth);
  depth.connect(o.frequency);
  const g = env(t, 0.3, 0.05, 0.5);
  o.connect(bp);
  bp.connect(g);
  track(o, [t, t + 0.6]);
  track(lfo, [t, t + 0.6]);
  return 600;
});

export const chord = safe(() => {
  const t = ctx.currentTime;
  [261.63, 329.63, 392, 523.25].forEach((f, i) => {
    tone(f, t + i * 0.03, 1.4, { wave: 'triangle', peak: 0.22, attack: 0.08 });
    tone(f * 1.004, t + i * 0.03, 1.4, { wave: 'sine', peak: 0.12, attack: 0.08 });
  });
  return 1500;
});

export const cheer = safe(() => {
  const t = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
    tone(f, t + i * 0.09, 0.22, { wave: 'square', peak: 0.16, attack: 0.005 }),
  );
  tone(1568, t + 0.48, 0.4, { wave: 'triangle', peak: 0.2, attack: 0.005 });
  return 900;
});

export const blip = safe(() => {
  const t = ctx.currentTime;
  tone(880, t, 0.06, { wave: 'square', peak: 0.18, attack: 0.003, toFreq: 1320 });
  return 60;
});

// Wiring:
//   import * as sfx from './assets/robo-sound.js';
//   soundBtn.onclick = () => (sfx.isOn() ? sfx.disable() : (sfx.enable(), sfx.blip()));
//   const ms = sfx.speak('nib', 'It was Bolt!', 'angry'); setTimeout(hideBubble, ms);
//   sfx.whoosh(); setTimeout(() => { sfx.creak(); sfx.chord(); }, 600);
