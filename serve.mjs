// Local server that behaves like the live host: real files get 200, every missing path gets 404.html with status 404.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./public/", import.meta.url));
const port = Number(process.env.PORT) || 4040;
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

async function resolve(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  const target = normalize(join(root, decoded));
  if (!target.startsWith(root)) return null;
  for (const candidate of [target, join(target, "index.html"), target + ".html"]) {
    const info = await stat(candidate).catch(() => null);
    if (info?.isFile()) return candidate;
  }
  return null;
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const file = pathname === "/404.html" ? null : await resolve(pathname);
  const path = file ?? join(root, "404.html");
  const body = await readFile(path);
  res.writeHead(file ? 200 : 404, { "content-type": types[extname(path)] ?? "application/octet-stream" });
  res.end(req.method === "HEAD" ? undefined : body);
}).listen(port, () => console.log(`DISK 404 running at http://localhost:${port}`));
