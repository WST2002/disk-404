// Pure logic for the radio page. No DOM here, so it runs in Node tests too.

export const ROUTES = [
  { path: "/", keys: ["home", "index", "main", "start", "root", "station", "radio", "klst"] },
  { path: "/about", keys: ["about", "readme", "info", "help", "faq", "contact", "who", "me", "team", "history", "operator"] },
  { path: "/programs", keys: ["programs", "program", "projects", "apps", "tools", "shows", "show", "schedule", "work", "games", "music", "podcast"] },
  { path: "/letters", keys: ["letters", "letter", "blog", "posts", "notes", "writing", "news", "articles", "journal", "mail", "messages"] },
];

// AM broadcast band with 9 kHz channels, the way it is tuned in India, Europe and most of Asia.
export const BAND = { min: 531, max: 1602, step: 9 };
export const HOME_FREQ = 1404;
export const GHOST_FREQS = [549, 621, 693, 765, 846, 918, 999, 1071, 1152, 1233, 1314, 1494];

const CAPTURE = 27;
const FADE = 54;
const KEEP_CLEAR = 36;
const MAX_SPOKEN = 32;

function safeDecode(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

function segments(pathname) {
  return String(pathname || "/").split(/[?#]/)[0].split("/").filter(Boolean);
}

export function parsePath(pathname) {
  const parts = segments(pathname);
  const last = parts.length ? safeDecode(parts[parts.length - 1]) : "";
  const spoken = last
    .toLowerCase()
    .replace(/^\.+/, "")
    .replace(/\.[a-z0-9]{1,5}$/, "")
    .replace(/[-_+.~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SPOKEN);
  const words = parts
    .map((p) => safeDecode(p).toLowerCase().replace(/\.[a-z0-9]{1,5}$/, ""))
    .flatMap((p) => p.split(/[^a-z0-9]+/))
    .filter(Boolean);
  return { spoken, words };
}

function hash(text) {
  let h = 2166136261;
  for (const ch of text) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

const pathKey = (pathname) => segments(pathname).join("/").toLowerCase();

const FREE_CHANNELS = (() => {
  const taken = [...GHOST_FREQS, HOME_FREQ];
  const free = [];
  for (let f = BAND.min; f <= BAND.max; f += BAND.step) {
    if (taken.every((g) => Math.abs(f - g) >= KEEP_CLEAR)) free.push(f);
  }
  return free;
})();

// Every missing address gets its own dead frequency, the same one on every visit.
export function lostFrequency(pathname) {
  return FREE_CHANNELS[hash(pathKey(pathname)) % FREE_CHANNELS.length];
}

// Which ghost voice a given address cuts in with first.
export function ghostOffset(pathname) {
  return hash("ghost:" + pathKey(pathname)) % GHOST_FREQS.length;
}

export function nextGhost(heard, start) {
  for (let i = 0; i < GHOST_FREQS.length; i++) {
    const f = GHOST_FREQS[(start + i) % GHOST_FREQS.length];
    if (!heard.has(f)) return f;
  }
  return null;
}

// Like the automatic frequency control on old sets: close enough, and the needle is pulled in.
export function nearestSignal(freq, signals) {
  let best = null;
  for (const s of signals) {
    const distance = Math.abs(freq - s.freq);
    if (distance <= CAPTURE && (!best || distance < best.distance)) best = { ...s, distance };
  }
  return best;
}

export function signalStrength(distance) {
  return Math.max(0, 1 - distance / FADE);
}

export function clampToBand(freq) {
  const snapped = BAND.min + Math.round((freq - BAND.min) / BAND.step) * BAND.step;
  return Math.min(BAND.max, Math.max(BAND.min, snapped));
}

export function formatKhz(freq, lang) {
  return `${Number(freq).toLocaleString(lang === "hi" ? "en-IN" : lang)} kHz`;
}

// Edit distance where swapping two neighbouring letters (a common typo) costs 1.
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

// Best real page for the words in a broken URL. Falls back to home.
export function guessRoute(words) {
  let best = { route: ROUTES[0], score: Infinity };
  for (const word of words) {
    for (const route of ROUTES) {
      for (const key of route.keys) {
        if ((key.length < 3 || word.length < 3) && word !== key) continue;
        const d = editDistance(word, key);
        const limit = key.length >= 7 ? 2 : 1;
        const prefix = word.length >= 3 && key.startsWith(word) ? 0.5 : Infinity;
        const score = Math.min(d <= limit ? d : Infinity, prefix);
        if (score < best.score) best = { route, score };
      }
    }
  }
  return { route: best.route, confident: best.score !== Infinity };
}
