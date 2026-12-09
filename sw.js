// Archives: installs the app, keeps a saved copy for slow or no connection.
// Live data (/api) is never saved, and the app never sticks on the splash logo.
const CACHE = "archives-v3";
const SHELL = ["index.html", "style.css", "app.js", "archives-logo.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  event.respondWith(new Promise((resolve) => {
    // Slow connection: after 4 seconds, use the saved copy instead of waiting forever
    const timer = setTimeout(() => caches.match(req).then((hit) => hit && resolve(hit)), 4000);
    fetch(req).then((res) => {
      clearTimeout(timer);
      if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
      resolve(res);
    }).catch(() => {
      clearTimeout(timer);
      caches.match(req).then((hit) => resolve(hit || caches.match("index.html")));
    });
  }));
});
