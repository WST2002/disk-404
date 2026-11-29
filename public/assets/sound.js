// Every sound is made in the browser with the Web Audio API. Nothing plays until the visitor turns sound on.
// `caption(key)` is called for every sound so it can be shown as text on screen.

const MELODY = [880, 1046.5, 1318.5, 1174.7, 1046.5, 987.8, 880, 659.3];

export function createSound(caption) {
  let ctx = null;
  let master = null;
  let wind = null;
  let musicTimer = 0;
  let on = false;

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

  const kinds = { hum, creak, chimes, rush, bell, music: musicBox };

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
        master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.1);
        if (!wind) startWind();
        musicBox();
        clearInterval(musicTimer);
        musicTimer = setInterval(musicBox, 16000);
      } else if (ctx) {
        clearInterval(musicTimer);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        setTimeout(() => { if (!on) ctx.suspend(); }, 400);
      }
      return on;
    },
    play(kind) {
      if (on && ctx && kinds[kind]) kinds[kind]();
    },
  };
}
