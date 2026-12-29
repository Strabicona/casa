// Isolates one load of the casa page when it asks (Celeste needs it for its threads). Everything else passes untouched.
let next = false;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => {
  if (e.data !== 'isolate-next') return;
  next = true; setTimeout(() => { next = false; }, 5000);
  if (e.ports[0]) e.ports[0].postMessage('ok');
});
self.addEventListener('fetch', (e) => {
  if (!next || e.request.mode !== 'navigate' || e.request.destination !== 'document') return;
  next = false;
  e.respondWith(fetch(e.request).then((r) => {
    const h = new Headers(r.headers);
    h.set('Cross-Origin-Embedder-Policy', 'require-corp');
    h.set('Cross-Origin-Opener-Policy', 'same-origin');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  }));
});
