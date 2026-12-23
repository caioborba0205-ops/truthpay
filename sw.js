// Truth Pay: funciona sem internet depois da primeira visita.
const VERSAO = 'truthpay-f78266c5';
const BASE = [
  './', './index.html', './manifest.webmanifest', './termos.html', './privacidade.html', './legal.css',
  './js/tabela.js?v=4933f5d5', './js/tema.js?v=22c21313', './js/supabase.js?v=57ae09c6', './js/app.js?v=55429b34', './js/extras.js?v=2ffed7f5', './js/auth.js?v=cbf9526d',
  './fonts/fonts.css?v=e1efb7f7', './fonts/manrope-400.woff2', './fonts/manrope-500.woff2', './fonts/manrope-600.woff2', './fonts/manrope-700.woff2', './fonts/manrope-800.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Páginas: rede primeiro (pega a versão nova), cache sem internet.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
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
