/* تسابيح — service worker (نسخة الملفات التلاتة) */
const SHELL_CACHE = 'tasbeha-shell-v1';
const AUDIO_CACHE = 'tasbeha-audio-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const c = await caches.open(SHELL_CACHE);
    for (const f of SHELL) { try { await c.add(new Request(f, { cache: 'reload' })); } catch (e) {} }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, AUDIO_CACHE]);
    for (const k of await caches.keys()) if (!keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });

async function media(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  return fetch(request);
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname === 'media.tasbeha.org') { event.respondWith(media(req)); return; }
  if (url.origin !== self.location.origin) return;

  // طلب تحديث صريح: من الكاش ممنوع، سيبها للشبكة
  if (req.cache === 'no-store') return;

  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    if (req.mode === 'navigate') {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) cache.put('./index.html', fresh.clone());
        return fresh;
      } catch (e) {
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const resp = await fetch(req);
      if (resp && resp.ok) cache.put(req, resp.clone());
      return resp;
    } catch (e) { return Response.error(); }
  })());
});
