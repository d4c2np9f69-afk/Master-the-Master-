const CACHE_NAME = "hcc-v202";
// How long to wait for the page itself before showing the copy saved on this device. It was 4 seconds, and on a slow
// phone connection the page takes 6: every start was 4 blank seconds first. An old copy does not stay: each version has
// its own worker, and the page starts again by itself as soon as the new one has taken over.
const PAGE_WAIT_MS = 700;
const CRITICAL_ASSETS = [
  "./",   // not "./index.html" too: the server redirects it here, and a browser refuses a redirected copy as a page
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./fonts/archivo.woff2",
  "./fonts/cinzel.woff2"
];
const OPTIONAL_ASSETS = [
  "./images/hero-irr.jpg",
  "./images/hero-yard.jpg",
  "./images/hero-guardian.webp",
  "./images/hero-car.jpg",
  "./images/hero-cameras.jpg",
  "./images/hero-lux.webp",
  "./images/white-house-dispatch.webp",
  "./images/splash-portrait.webp",
  "./images/splash-landscape.webp"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(CRITICAL_ASSETS).then(() =>
        // A picture this device already has is carried over: every new version used to fetch all of them again, 2.9 MB,
        // before it could take over. A picture that has changed is still replaced the next time it is shown (below).
        Promise.allSettled(OPTIONAL_ASSETS.map(url => caches.match(url).then(have => have ? cache.put(url, have) : cache.add(url))))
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

  // The house plan (/docs/house-plan/) is behind the family login since 2026-12-23. The browser fetches it
  // itself, every time: no copy may stay on the device, so it does not open without a connection.
  if (url.pathname.startsWith("/docs/")) return;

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
  const isImage = url.pathname.startsWith("/images/") || /\.(jpg|png|webp)$/.test(url.pathname);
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
