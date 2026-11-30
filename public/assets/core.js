// Pure logic for the Lantern House 404 page. No DOM here, so it runs in Node tests too.

export const ROUTES = [
  { path: "/", id: "hall", keys: ["home", "index", "main", "start", "root", "hall", "lobby", "house", "welcome"] },
  { path: "/study", id: "study", keys: ["study", "about", "readme", "info", "help", "faq", "contact", "who", "me", "team", "story"] },
  { path: "/workshop", id: "workshop", keys: ["workshop", "projects", "project", "programs", "apps", "tools", "software", "games", "work", "portfolio", "download", "downloads", "shop"] },
  { path: "/letters", id: "letters", keys: ["letters", "letter", "blog", "posts", "notes", "writing", "news", "articles", "journal", "mail", "diary"] },
];

export const STORY_COUNT = 12;
export const SECRET_KEY = "?";

const MAX_SEGMENTS = 6;
const MAX_NAME = 14;
const MAX_PATH = 60;

function safeDecode(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

function toName(segment) {
  return safeDecode(segment)
    .replace(/^\.+/, "")
    .replace(/\.[a-z0-9]{1,5}$/i, "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, MAX_NAME)
    .replace(/-$/, "");
}

// The ghost is named after the last part of the address that still has plain letters in it.
export function parsePath(pathname) {
  const parts = String(pathname || "/")
    .split(/[?#]/)[0]
    .split("/")
    .filter(Boolean)
    .slice(-MAX_SEGMENTS);
  const named = [...parts].reverse().map(toName).find(Boolean);
  const words = parts
    .map((p) => safeDecode(p).toLowerCase().replace(/\.[a-z0-9]{1,5}$/, ""))
    .flatMap((p) => p.split(/[^a-z0-9]+/))
    .filter(Boolean);
  const shown = "/" + parts.map(safeDecode).join("/");
  const name = named || "PAGE";
  return {
    name,
    firstChar: name[0],
    masked: "_" + name.slice(1),
    fallback: !named,
    path: shown.length > MAX_PATH ? shown.slice(0, MAX_PATH - 1) + "…" : shown,
    words,
  };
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

// Best real room for the words in a broken URL. Falls back to the front hall.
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

// The letters that make up the ghost's body: its name, repeated in reading order.
export function ghostLetters(name, count) {
  const chars = [...String(name)].filter((c) => c.trim());
  const source = chars.length ? chars : [..."PAGE"];
  return Array.from({ length: count }, (_, i) => source[i % source.length]);
}

// Points on the front of a little sheet ghost: a round head and a wider, wavy hem.
// y runs from 0 (hem) to 1 (top of the head); x and z are inside a unit-ish radius.
export function ghostShape(count) {
  const rows = Math.max(3, Math.round(Math.sqrt(count * 0.9)));
  const perRow = [];
  let total = 0;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1);
    const width = ghostRadius(1 - t);
    perRow.push(Math.max(1, width));
    total += Math.max(1, width);
  }
  const points = [];
  let made = 0;
  for (let r = 0; r < rows && made < count; r++) {
    const left = count - made;
    const rowsLeft = rows - r;
    const weightLeft = perRow.slice(r).reduce((a, b) => a + b, 0);
    const n = r === rows - 1 ? left : Math.max(1, Math.min(left - (rowsLeft - 1), Math.round((left * perRow[r]) / weightLeft)));
    const y = 1 - r / (rows - 1);
    const radius = ghostRadius(y);
    const spread = Math.PI * 0.78;
    for (let i = 0; i < n; i++) {
      const a = n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1);
      points.push({ x: Math.sin(a) * radius, y, z: Math.cos(a) * radius });
    }
    made += n;
  }
  return points;
}

// Radius of the ghost at height y (0 = hem, 1 = top).
export function ghostRadius(y) {
  if (y >= 0.6) {
    const k = (y - 0.6) / 0.4;
    return 0.5 * Math.sqrt(Math.max(0, 1 - k * k));
  }
  return 0.5 + (0.6 - y) * 0.25;
}

// Which story ghost comes out of a wrong door next: the first one not met yet, starting at `start`.
export function nextStory(seen, start = 0, total = STORY_COUNT) {
  for (let i = 0; i < total; i++) {
    const k = (start + i) % total;
    if (!seen.has(k)) return k;
  }
  return -1;
}

// Earlier lost addresses, newest first, kept on this device only.
export function rememberLost(list, here, max = 5) {
  const clean = Array.isArray(list) ? list.filter((p) => typeof p === "string" && p.startsWith("/")) : [];
  const current = String(here).slice(0, 120);
  const earlier = clean.filter((p) => p !== current).slice(0, max);
  return { stored: [current, ...earlier].slice(0, max), earlier };
}

// Only letters, digits and the secret "?" count as a guess.
export function normaliseKey(key) {
  if (typeof key !== "string" || key.length !== 1) return null;
  const c = key.toUpperCase();
  return /^[A-Z0-9?]$/.test(c) ? c : null;
}

// A wrong letter summons a story ghost. Each letter has its own starting story, so different
// letters wake different ghosts, and a ghost already met makes way for the next one.
export function storyFor(char, seen, total = STORY_COUNT) {
  const code = String(char).toUpperCase().charCodeAt(0);
  const start = Number.isFinite(code) ? (code - 48) % total : 0;
  return nextStory(seen, start, total);
}

// The visitor's own address with the lost letter swapped for "_" in its last part (/about-us -> /_bout-us).
// Returns null when that letter cannot be pointed at safely (no letters, or percent-encoded text before it).
export function maskPath(pathname, firstChar) {
  const parts = String(pathname || "/").split("/");
  let last = parts.length - 1;
  while (last > 0 && !parts[last]) last--;
  const segment = parts[last];
  if (!segment) return null;
  const at = segment.search(/[A-Za-z0-9]/);
  if (at < 0 || segment.slice(0, at).includes("%") || segment[at].toUpperCase() !== firstChar) return null;
  parts[last] = segment.slice(0, at) + "_" + segment.slice(at + 1);
  return parts.join("/");
}

// How quickly the heart beats (seconds between beats) as the ghost comes closer (0 = far, 1 = right here).
export function heartGap(closeness) {
  const c = Math.min(1, Math.max(0, Number(closeness) || 0));
  return Math.round((1.15 - c * 0.7) * 100) / 100;
}
