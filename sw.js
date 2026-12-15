/* StreamX service worker: keeps the site's files on the visitor's device so later pages open faster.
   - Prices, orders, accounts and the admin are never stored (always live from the network).
   - Pages: network first (always fresh); the saved copy is used only if the network is slow or offline.
   - Files in /assets/ with ?v=: stored once, served instantly (the version changes when the file changes).
   - Images, fonts and other un-versioned files: network first, saved copy as fallback.
   Bump VERSION to clear everything saved on visitors' devices. */
const VERSION = "sx-20261215a";
const FILES = VERSION + "-files", PAGES = VERSION + "-pages";
const NEVER = /^\/(api|admin|account|pay|auth|payment-result)(\/|\.|$)/;
const MAX_FILES = 700, SLOW_MS = 3000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

const trim = async (name, max) => {
  const c = await caches.open(name), ks = await c.keys();
  if (ks.length > max) await Promise.all(ks.slice(0, ks.length - max).map((k) => c.delete(k)));
};
const put = async (name, req, res) => {
  if (!res || res.status !== 200 || res.type === "opaque") return;
  const c = await caches.open(name); await c.put(req, res);
  if (name === FILES) trim(FILES, MAX_FILES);
};
const networkFirst = (req, name, ms) => new Promise((resolve) => {
  let done = false;
  const fallback = async () => { const hit = await caches.match(req, { cacheName: name }); return hit || null; };
  const timer = ms ? setTimeout(async () => { const hit = await fallback(); if (hit && !done) { done = true; resolve(hit); } }, ms) : 0;
  fetch(req).then((res) => { clearTimeout(timer); if (!done) { done = true; resolve(res); } put(name, req, res.clone()); })
    .catch(async () => { clearTimeout(timer); if (done) return; const hit = await fallback(); done = true; resolve(hit || Response.error()); });
});

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || req.headers.has("range")) return;
  if (NEVER.test(url.pathname) || url.pathname === "/sw.js") return;
  if (req.mode === "navigate" || (req.headers.get("accept") || "").indexOf("text/html") === 0) { e.respondWith(networkFirst(req, PAGES, SLOW_MS)); return; }
  if (!url.pathname.startsWith("/assets/")) return;
  if (url.searchParams.has("v")) {
    e.respondWith(caches.match(req, { cacheName: FILES }).then((hit) => hit || fetch(req).then((res) => { put(FILES, req, res.clone()); return res; })));
  } else {
    e.respondWith(networkFirst(req, FILES, SLOW_MS));
  }
});
