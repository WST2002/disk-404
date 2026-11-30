// Pure logic for the robot 404 page. No DOM here, so it runs in Node tests too.

export const ROUTES = [
  { path: "/", keys: ["home", "index", "main", "start", "root"] },
  { path: "/readme", keys: ["readme", "about", "info", "help", "faq", "contact", "who", "me", "team"] },
  { path: "/programs", keys: ["programs", "program", "projects", "apps", "tools", "software", "games", "work", "download", "downloads", "exe"] },
  { path: "/letters", keys: ["letters", "letter", "blog", "posts", "notes", "writing", "news", "articles", "journal", "mail", "txt"] },
];

const MAX_SEGMENTS = 6;

function safeDecode(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

// Lower-case words from the last few parts of a path: "/About-Us.html" -> ["about", "us"].
export function pathWords(pathname) {
  return String(pathname || "/")
    .split(/[?#]/)[0]
    .split("/")
    .filter(Boolean)
    .slice(-MAX_SEGMENTS)
    .map((p) => safeDecode(p).toLowerCase().replace(/\.[a-z0-9]{1,5}$/, ""))
    .flatMap((p) => p.split(/[^a-z0-9]+/))
    .filter(Boolean);
}

// The address as a robot would shout it: decoded, and cut short with "…" when long.
export function shortPath(pathname, max = 24) {
  const clean = safeDecode(String(pathname || "/").split(/[?#]/)[0]) || "/";
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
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
