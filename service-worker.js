const CACHE_NAME = "hcc-v179b";
// How long to wait for the page itself before showing the copy saved on this device.
const PAGE_WAIT_MS = 4000;
const CRITICAL_ASSETS = [
  "./",   // not "./index.html" too: the server redirects it here, and a browser refuses a redirected copy as a page
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];
const OPTIONAL_ASSETS = [
  "./images/hero-home-dusk.jpg",
  "./images/hero-irr.jpg",
  "./images/hero-yard.jpg",
  "./images/hero-guardian.jpg",
  "./images/hero-car.jpg",
  "./images/hero-cameras.jpg",
  "./images/hero-lux.jpg?v=20261027d",
  "./images/white-house-dispatch.jpg",
  "./images/splash-portrait.jpg",
  "./images/splash-landscape.jpg"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(CRITICAL_ASSETS).then(() =>
        Promise.allSettled(OPTIONAL_ASSETS.map(url => cache.add(url)))
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Tapping a weather alert opens the app (or brings it forward).
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window" }).then(w => w.length ? w[0].focus() : self.clients.openWindow("./")));
});

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);

  // API calls always go to network
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // The house plan (/docs/house-plan/, opened from Guardian -> House map, 2026-09-25) is edited often.
  // Its .js files would otherwise fall to the cache-first rule at the bottom and stay stale until the
  // next CACHE_NAME bump. NETWORK-FIRST, cached copy only when offline.
  if (url.pathname.startsWith("/docs/")) {
    event.respondWith(
      fetch(event.request, { cache: "no-cache" })
        .then(resp => {
          if (resp.ok) { const copy = resp.clone(); caches.open(CACHE_NAME).then(c => c.put(event.request, copy)); }
          return resp;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // HTML / navigation requests: NETWORK-FIRST so code fixes always land.
  const isApp = url.origin === self.location.origin && (url.pathname === "/" || url.pathname === "/index.html");
  const isHTML = event.request.mode === "navigate" || isApp;
  if (isHTML) {
    // Until 12-23 this had no time limit and saved whatever came back. On a weak signal the screen stayed
    // blank with a good copy sitting on the phone, and one error page from the server replaced that copy.
    const key = isApp ? "./" : event.request;   // one saved copy of the app, whatever follows the "?"
    const net = fetch(event.request, { cache: "no-cache" }).then(resp => {
      if (resp.ok) { const copy = resp.clone(); caches.open(CACHE_NAME).then(c => c.put(key, copy)); }
      return resp;
    });
    const settled = net.catch(() => null);
    event.waitUntil(settled);   // a slow answer still refreshes the saved copy for next time
    event.respondWith((async () => {
      const first = await Promise.race([settled, new Promise(r => setTimeout(r, PAGE_WAIT_MS, null))]);
      if (first && first.status < 500) return first;   // a redirect has status 0 and must reach the browser
      return await caches.match(key) || await caches.match("./") || first || net;
    })());
    return;
  }

  // Images: STALE-WHILE-REVALIDATE - serve cached instantly, update in background.
  // This fixes the bug where new hero images never showed because old ones were cached forever.
  const isImage = url.pathname.startsWith("/images/") || url.pathname.endsWith(".jpg") || url.pathname.endsWith(".png");
  if (isImage) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        const fetchPromise = fetch(event.request).then(resp => {
          if (resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then(c => c.put(event.request, copy));
          }
          return resp;
        }).catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // Everything else (icons, manifest, fonts): cache-first
  event.respondWith(
    caches.match(event.request).then(r => r || fetch(event.request))
  );
});
