// Offline support: pages and files come from the network first, so live status codes (404 included) stay real.
// When the network is gone, the cached radio page still shows up for any address.
const CACHE = "klst404-v1";
const FILES = [
  "/404.html",
  "/assets/site.css",
  "/assets/radio.css",
  "/assets/radio.js",
  "/assets/core.js",
  "/assets/strings.js",
  "/assets/tower.svg",
  "/assets/static.png",
  "/assets/fonts/fraunces-400.woff2",
  "/assets/fonts/fraunces-400-italic.woff2",
  "/assets/fonts/fraunces-700.woff2",
  "/assets/fonts/courier-prime-400.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const page = await caches.match("/404.html");
      return page || Response.error();
    }));
    return;
  }
  if (FILES.includes(new URL(request.url).pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(request)));
  }
});
