// Truth Pay: funciona sem internet depois da primeira visita.
const VERSAO = 'truthpay-02128418';
const BASE = [
  './', './index.html', './manifest.webmanifest', './termos.html', './privacidade.html', './legal.css',
  './js/tabela.js?v=4933f5d5', './js/tema.js?v=22c21313', './js/supabase.js?v=57ae09c6', './js/app.js?v=84254e50', './js/extras.js?v=2ffed7f5', './js/auth.js?v=d797865b',
  './fonts/fonts.css?v=e1efb7f7', './fonts/manrope-400.woff2', './fonts/manrope-500.woff2', './fonts/manrope-600.woff2', './fonts/manrope-700.woff2', './fonts/manrope-800.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const velhos = (await caches.keys()).filter(k => k !== VERSAO);
    await Promise.all(velhos.map(k => caches.delete(k)));
    await self.clients.claim();
    // Migração da versão de teste (sem login): recarrega as abas abertas para entrarem na versão nova.
    if (velhos.some(k => k === 'truthpay-v2' || k === 'truthpay-v3')) {
      const abas = await self.clients.matchAll({ type: 'window' });
      abas.forEach(a => a.navigate(a.url).catch(() => {}));
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Páginas: rede primeiro (pega a versão nova), cache sem internet.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(k => k.put(req, c)); } return r; })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Arquivos do próprio site: cache primeiro, atualiza em segundo plano.
  e.respondWith(
    caches.match(req).then(salvo => {
      const rede = fetch(req).then(r => {
        if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(k => k.put(req, c)); }
        return r;
      }).catch(() => salvo);
      return salvo || rede;
    })
  );
});
