// O Truth Pay mudou para https://caioborba0205-ops.github.io/
// Este service worker apaga a versão antiga guardada no aparelho, se desliga e leva as abas para o endereço novo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (/^truthpay-/.test(k)) await caches.delete(k);
    await self.registration.unregister();
    const abas = await self.clients.matchAll({ type: 'window' });
    abas.forEach(a => a.navigate('https://caioborba0205-ops.github.io/').catch(() => {}));
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(Response.redirect('https://caioborba0205-ops.github.io/', 302));
});
