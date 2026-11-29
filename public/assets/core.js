// Pure logic for the undelete page. No DOM here, so it runs in Node tests too.

export const ROUTES = [
  { path: "/", dos: "C:\\", keys: ["home", "index", "main", "start", "root", "c"] },
  { path: "/readme", dos: "C:\\README", keys: ["readme", "about", "info", "help", "faq", "contact", "who", "me", "team"] },
  { path: "/programs", dos: "C:\\PROGRAMS", keys: ["programs", "program", "projects", "apps", "tools", "software", "games", "work", "download", "downloads", "exe"] },
  { path: "/letters", dos: "C:\\LETTERS", keys: ["letters", "letter", "blog", "posts", "notes", "writing", "news", "articles", "journal", "mail", "txt"] },
];

const MAX_SEGMENTS = 6;

function safeDecode(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function toDosName(segment, fallback = "PAGE") {
  const base = safeDecode(segment).replace(/^\.+/, "").replace(/\.[a-z0-9]{1,5}$/i, "");
  const clean = base.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (clean || fallback).slice(0, 8);
}

export function parsePath(pathname) {
  const parts = String(pathname || "/")
    .split(/[?#]/)[0]
    .split("/")
    .filter(Boolean)
    .slice(-MAX_SEGMENTS);
  const fileName = toDosName(parts.length ? parts[parts.length - 1] : "", "PAGE");
  const fallback = toDosName(parts.length ? parts[parts.length - 1] : "", "") === "";
  const dirs = parts.slice(0, -1).map((p) => toDosName(p, "DIR"));
  const words = parts
    .map((p) => safeDecode(p).toLowerCase().replace(/\.[a-z0-9]{1,5}$/, ""))
    .flatMap((p) => p.split(/[^a-z0-9]+/))
    .filter(Boolean);
  return {
    fileName,
    fallback,
    firstChar: fileName[0],
    masked: "?" + fileName.slice(1),
    directory: "C:\\" + dirs.join("\\"),
    fullPath: "C:\\" + [...dirs, fileName].join("\\") + ".HTM",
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

// Best real route for the words in a broken URL. Falls back to home.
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

export function normaliseKey(key) {
  if (typeof key !== "string" || key.length !== 1) return null;
  const c = key.toUpperCase();
  return /^[A-Z0-9?]$/.test(c) ? c : null;
}

// 1991-style size, stable for the same name so it never looks random on revisit.
export function fakeSize(name) {
  let h = 404;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return (1000 + h * 7).toLocaleString("en-US");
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
