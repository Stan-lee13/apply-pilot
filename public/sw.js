// ApplyPilot Service Worker — NetworkFirst with offline fallback
const CACHE = "applypilot-v1";
const SHELL = ["/", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Bypass API/edge functions/auth — must always be live
  if (url.hostname.includes("supabase.co") || url.pathname.startsWith("/auth")) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        // Cache successful navigations + static assets
        if (res.ok && (req.mode === "navigate" || /\.(js|css|png|jpg|svg|woff2?)$/.test(url.pathname))) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match("/")))
  );
});
