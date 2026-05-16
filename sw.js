// ════════════════════════════════════════════
// SERVICE WORKER — KMKS Santo Hieronimus
// Versi: 4.1  |  Cache-first untuk aset statis
// ════════════════════════════════════════════

const CACHE_NAME   = 'kmks-hieronimus-v4';
const ASSETS_CORE  = [
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap'
];

// ── Install: cache semua aset utama ──────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Tambahkan aset satu per satu agar satu kegagalan tidak menghentikan semuanya
      return Promise.allSettled(
        ASSETS_CORE.map(url => cache.add(url).catch(() => {}))
      );
    }).then(() => self.skipWaiting())
  );
});

// ── Activate: hapus cache lama ───────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: cache-first, network fallback ─────────────────────────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Jangan cache request ke Google Apps Script (API spreadsheet) — selalu network
  if (url.hostname === 'script.google.com') {
    event.respondWith(fetch(event.request).catch(() =>
      new Response(JSON.stringify({ status: 'error', pesan: 'Offline' }),
        { headers: { 'Content-Type': 'application/json' } })
    ));
    return;
  }

  // Jangan cache request non-GET
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request).then(response => {
        // Hanya cache response yang valid
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        const toCache = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, toCache));
        return response;
      }).catch(() => {
        // Offline fallback: kembalikan halaman utama dari cache
        if (event.request.destination === 'document') {
          return caches.match('./index.html');
        }
      });
    })
  );
});
