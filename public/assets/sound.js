// Every sound is made in the browser with the Web Audio API. Nothing plays until the visitor turns sound on.
// `caption(key)` is called for every sound so it can be shown as text on screen.
import { heartGap } from "/assets/core.js";

const MELODY = [880, 1046.5, 1318.5, 1174.7, 1046.5, 987.8, 880, 659.3];

export function createSound(caption) {
  let ctx = null;
  let master = null;
  let wind = null;
  let musicTimer = 0;
  let on = false;
  let drone = null;
  let closeness = 0;
  let calmed = false;
  let gentle = false;
  let heartTimer = 0;
  let heartCaptioned = false;
  let ambienceTimers = [];
  const said = new Set();
  // Captions for sounds that repeat are shown the first time, so the caption line does not flicker.
  const once = (key) => {
    if (said.has(key)) return;
    said.add(key);
    caption(key);
  };

  function noiseBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    return buf;
  }

  function startWind() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(4);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 500;
    filter.Q.value = 0.8;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain).connect(filter.frequency);
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 2.5);
    src.connect(filter).connect(gain).connect(master);
    src.start();
    lfo.start();
    wind = { src, lfo, gain };
    caption("sfxWind");
  }

  // A low, uneasy hum under everything: two deep tones a little out of tune with each other, so they throb.
  function startDrone() {
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 4);
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 220;
    low.connect(out).connect(master);
    const oscs = [36.7, 55, 58.3, 82.4].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? "sine" : i === 3 ? "triangle" : "sawtooth";
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.9 : i === 3 ? 0.25 : 0.5;
      o.connect(g).connect(low);
      o.start();
      return o;
    });
    drone = { out, oscs };
    caption("sfxDrone");
  }

  function thump(at, level) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(62, at);
    o.frequency.exponentialRampToValueAtTime(38, at + 0.16);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + 0.25);
  }

  // A heartbeat that only starts once the ghost has come closer, and beats faster the nearer it is.
  function heartbeat() {
    clearTimeout(heartTimer);
    const gap = heartGap(closeness);
    if (on && !calmed && closeness > 0.15) {
      const level = (gentle ? 0.12 : 0.22) + closeness * 0.25;
      const now = ctx.currentTime + 0.02;
      thump(now, level);
      thump(now + 0.22, level * 0.7);
      if (!heartCaptioned) {
        heartCaptioned = true;
        caption("sfxHeart");
      }
    }
    heartTimer = setTimeout(heartbeat, gap * 1000);
  }

  // Breathy noise shaped into whisper-like vowels, swelling in slowly and cut off short, like speech played backwards.
  function whisper() {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    const f1 = ctx.createBiquadFilter();
    f1.type = "bandpass";
    f1.Q.value = 9;
    const f2 = ctx.createBiquadFilter();
    f2.type = "bandpass";
    f2.Q.value = 7;
    [[700, 1200], [400, 2300], [850, 1600], [300, 2600], [650, 1100]].forEach(([a, b], i) => {
      f1.frequency.setValueAtTime(a, now + i * 0.34);
      f2.frequency.setValueAtTime(b, now + i * 0.34);
    });
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gentle ? 0.35 : 0.7, now + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.75);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (pan.pan) pan.pan.value = Math.random() < 0.5 ? -0.8 : 0.8;
    src.connect(f1).connect(g);
    src.connect(f2).connect(g);
    g.connect(pan).connect(master);
    src.start(now);
    src.stop(now + 1.8);
    caption("sfxWhisper");
  }

  // A door slammed shut somewhere in the house: a deep thud with a short wooden crack.
  function slam() {
    const now = ctx.currentTime;
    thump(now, gentle ? 0.3 : 0.75);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(0.4);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gentle ? 0.4 : 0.9, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    src.connect(lp).connect(g).connect(master);
    src.start(now);
    caption("sfxSlam");
  }

  // A drop of water from a tap somewhere in the dark, with a small echo off the tiles.
  function drip() {
    const now = ctx.currentTime;
    const echo = ctx.createDelay();
    echo.delayTime.value = 0.23;
    const back = ctx.createGain();
    back.gain.value = 0.3;
    echo.connect(back).connect(echo);
    back.connect(master);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1500 + Math.random() * 400, now);
    o.frequency.exponentialRampToValueAtTime(520, now + 0.07);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gentle ? 0.08 : 0.16, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    o.connect(g);
    g.connect(master);
    g.connect(echo);
    o.start(now);
    o.stop(now + 0.15);
    once("sfxDrip");
  }

  // Slow breathing right beside one ear: a filtered breath in, a pause, a longer breath out.
  function breath() {
    const now = ctx.currentTime;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (pan.pan) pan.pan.value = Math.random() < 0.5 ? -0.95 : 0.95;
    pan.connect(master);
    [[0, 0.9, 700], [1.3, 1.6, 480]].forEach(([at, len, freq]) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(len + 0.1);
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = freq;
      band.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.exponentialRampToValueAtTime(gentle ? 0.35 : 0.75, now + at + len * 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      src.connect(band).connect(g).connect(pan);
      src.start(now + at);
    });
    once("sfxBreath");
  }

  // A whisper shaped from breath noise by two moving formant filters. Each step of the path is [time, F1, F2, loudness]:
  // loudness 0 makes the short gaps of consonants like b and d.
  function formantWhisper(path, length, level) {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    const n = Math.floor(ctx.sampleRate * (length + 0.1));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    f1.type = f2.type = "bandpass";
    f1.Q.value = 7;
    f2.Q.value = 9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    path.forEach(([at, a, b, loud], i) => {
      const fn = i ? "linearRampToValueAtTime" : "setValueAtTime";
      f1.frequency[fn](a, now + at);
      f2.frequency[fn](b, now + at);
      g.gain.linearRampToValueAtTime(Math.max(0.0001, loud * level), now + at);
    });
    g.gain.linearRampToValueAtTime(0.0001, now + length);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (pan.pan) pan.pan.value = (Math.random() - 0.5) * 1.6;
    src.connect(f1).connect(g);
    src.connect(f2).connect(g);
    g.connect(pan).connect(master);
    src.start(now);
    src.stop(now + length + 0.1);
  }

  // "Mary…": m, eh, r, ee, trailing off.
  function mary() {
    formantWhisper([[0, 260, 900, 0.3], [0.18, 600, 1900, 1], [0.45, 520, 1300, 0.9], [0.62, 320, 2400, 1], [1.1, 300, 2500, 0.6]], 1.3, gentle ? 0.4 : 0.9);
    caption("sfxMary");
  }

  // "Bloody Mary", whispered once for each call of the ritual: b-lu-d-ee m-eh-r-ee.
  function chant() {
    formantWhisper([
      [0, 400, 900, 0], [0.06, 420, 1000, 1], [0.24, 400, 1000, 0.9], [0.28, 350, 1500, 0.05], [0.33, 300, 2300, 1],
      [0.5, 300, 2300, 0.7], [0.56, 260, 900, 0.35], [0.7, 600, 1900, 1], [0.9, 520, 1300, 0.9], [1.05, 320, 2400, 1], [1.35, 300, 2500, 0.5],
    ], 1.5, gentle ? 0.45 : 1);
    caption("sfxChant");
  }

  // Everything drops away for a moment: the silence before she moves.
  function hush(seconds) {
    if (!ctx || !on || calmed) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.03, now + 0.08);
    master.gain.setValueAtTime(0.03, now + seconds);
    master.gain.linearRampToValueAtTime(0.9, now + seconds + 0.25);
  }

  function startAmbience() {
    stopAmbience();
    const loop = (fn, min, max) => {
      const next = () => {
        const id = setTimeout(() => {
          if (on) fn();
          next();
        }, (min + Math.random() * (max - min)) * 1000);
        ambienceTimers.push(id);
      };
      next();
    };
    loop(drip, 2.5, 6);
    loop(() => { if (!calmed) breath(); }, 9, 16);
    loop(() => { if (!calmed) mary(); }, 22, 34);
  }

  function stopAmbience() {
    ambienceTimers.forEach(clearTimeout);
    ambienceTimers = [];
  }

  // A short bright click, like a fingernail or a splinter of glass.
  function tick(at, freq, level, length = 0.05) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(length + 0.02);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = freq;
    band.Q.value = 8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(band).connect(g).connect(master);
    src.start(at);
  }

  // Three slow taps of a fingernail on the mirror.
  function knock() {
    const now = ctx.currentTime + 0.05;
    for (let i = 0; i < 3; i++) tick(now + i * 0.6, 2600, gentle ? 1.2 : 2.4);
    caption("sfxKnock");
  }

  // The glass cracks: a sharp snap, a spray of small ticks, and the glass ringing on after it.
  function crack() {
    const now = ctx.currentTime;
    tick(now, 1800, gentle ? 1.5 : 3, 0.12);
    for (let i = 0; i < 9; i++) tick(now + 0.05 + Math.random() * 0.5, 3000 + Math.random() * 3000, (gentle ? 0.4 : 0.9) * Math.random());
    [2817, 3541, 4732].forEach((f) => note(f * (0.97 + Math.random() * 0.06), now + 0.02, 0.9, "sine", gentle ? 0.02 : 0.045));
    caption("sfxCrack");
  }

  function note(freq, at, dur, type = "sine", level = 0.08, dest = master) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(dest);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function musicBox() {
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.32;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.32;
    const out = ctx.createGain();
    out.gain.value = 0.6;
    delay.connect(feedback).connect(delay);
    delay.connect(out).connect(master);
    out.connect(master);
    const start = ctx.currentTime + 0.1;
    MELODY.forEach((f, i) => {
      const at = start + i * 0.42 + (i === MELODY.length - 1 ? 0.3 : 0);
      note(f, at, 1.4, "triangle", 0.045, delay);
      note(f * 2, at, 0.5, "sine", 0.015, delay);
    });
    caption("sfxMusic");
  }

  function hum() {
    const osc = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const g = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = "sine";
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.6);
    osc.frequency.exponentialRampToValueAtTime(392, now + 1.3);
    vib.frequency.value = 5.5;
    vibGain.gain.value = 6;
    vib.connect(vibGain).connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.07, now + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    osc.connect(g).connect(master);
    osc.start(now);
    vib.start(now);
    osc.stop(now + 1.6);
    vib.stop(now + 1.6);
    caption("sfxHum");
  }

  function creak() {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(70, now);
    osc.frequency.linearRampToValueAtTime(150, now + 0.5);
    osc.frequency.linearRampToValueAtTime(95, now + 1);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 900;
    band.Q.value = 6;
    const trem = ctx.createOscillator();
    const tremGain = ctx.createGain();
    trem.frequency.value = 28;
    tremGain.gain.value = 0.05;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
    trem.connect(tremGain).connect(g.gain);
    osc.connect(band).connect(g).connect(master);
    osc.start(now);
    trem.start(now);
    osc.stop(now + 1.1);
    trem.stop(now + 1.1);
    caption("sfxCreak");
  }

  function chimes() {
    const now = ctx.currentTime + 0.2;
    [440, 554.4, 659.3, 880, 1108.7].forEach((f, i) => note(f, now + i * 0.12, 2.4, "sine", 0.05));
    [220, 277.2, 329.6].forEach((f) => note(f, now, 4, "triangle", 0.035));
    caption("sfxWarm");
  }

  function rush() {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(1.2);
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.Q.value = 2;
    hp.frequency.setValueAtTime(400, now);
    hp.frequency.exponentialRampToValueAtTime(3000, now + 1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.4, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    src.connect(hp).connect(g).connect(master);
    src.start(now);
    caption("sfxRush");
  }

  function bell() {
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      note(1568, now + i * 0.28, 0.9, "sine", 0.05);
      note(2349, now + i * 0.28, 0.5, "sine", 0.02);
    }
    caption("sfxSecret");
  }

  const kinds = { hum, creak, chimes, rush, bell, whisper, slam, knock, crack, mary, chant, music: musicBox };

  return {
    get on() { return on; },
    toggle() {
      on = !on;
      if (on) {
        if (!ctx) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) { on = false; return on; }
          ctx = new Ctx();
          master = ctx.createGain();
          master.gain.value = 0.9;
          master.connect(ctx.destination);
        }
        ctx.resume();
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.1);
        if (!wind) startWind();
        if (!drone && !calmed) startDrone();
        if (!calmed) knock();
        else musicBox();
        clearInterval(musicTimer);
        musicTimer = setInterval(musicBox, 30000);
        heartbeat();
        startAmbience();
      } else if (ctx) {
        clearInterval(musicTimer);
        clearTimeout(heartTimer);
        stopAmbience();
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        setTimeout(() => { if (!on) ctx.suspend(); }, 400);
      }
      return on;
    },
    play(kind) {
      if (on && ctx && kinds[kind]) kinds[kind]();
    },
    setCloseness(c) { closeness = c; },
    hush,
    setGentle(v) { gentle = v; },
    // The ghost is free: the drone fades out and the heart slows down and stops.
    calm() {
      calmed = true;
      closeness = 0;
      if (drone && ctx) {
        drone.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 1.2);
        const d = drone;
        drone = null;
        setTimeout(() => d.oscs.forEach((o) => o.stop()), 6000);
      }
    },
  };
}
