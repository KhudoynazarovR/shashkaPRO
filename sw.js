// sw.js — ShashkaPRO ilova rejimi uchun service worker.
// Internet yo'qligida «Aloqa yo'q», server qayta ishga tushayotganda (deploy) «Tizim yangilanmoqda» sahifasini ko'rsatadi.
// API va o'yin ma'lumotlari keshlanmaydi.
const V = 'sp-v4';
// Bosh sahifaning oxirgi nusxasi: server KUT ms ichida javob bermasa (aloqa osilib qolsa) shu ochiladi, yangisi orqada saqlanadi
const SH = '/__bosh', KUT = 2000;
const isBosh = u => u.origin === location.origin && (u.pathname === '/' || u.pathname === '/index.html') && !/[?&](room|emb|pad)=/.test(u.search);
const saqla = res => {
  if (!res || res.status !== 200 || res.redirected || !/text\/html/.test(res.headers.get('content-type') || '')) return Promise.resolve();
  const c = res.clone(); return caches.open(V).then(k => k.put(SH, c)).catch(() => {});
};
const OFF = '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ShashkaPRO</title>' +
  '<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;box-sizing:border-box;text-align:center;color:#fff;font-family:system-ui,Roboto,sans-serif;background:radial-gradient(circle at 50% 20%,#3a1a7a,#140a33 70%)}' +
  'img{width:110px;height:110px;border-radius:26px}h1{margin:0;font-size:24px}p{margin:0;color:#d9d2ff;max-width:320px;line-height:1.45}button{border:0;border-radius:14px;padding:14px 26px;font:800 17px system-ui;color:#fff;background:#2563eb}</style></head>' +
  '<body><img src="/app/icon-192.png" alt=""><h1>📡 Internet aloqasi yo‘q</h1><p>ShashkaPRO onlayn o‘yin — davom etish uchun internetga ulaning.</p><button onclick="location.reload()">🔄 Qayta urinish</button>' +
  '<script>addEventListener("online",function(){location.reload()})</script></body></html>';
// server javob bermasa (internet bor): «Tizim yangilanmoqda» — /health tayyor bo'lishi bilan sahifa o'zi yangilanadi
const MT = '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ShashkaPRO</title>' +
  '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px;box-sizing:border-box;text-align:center;color:#fff;font-family:Roboto,system-ui,sans-serif;background:radial-gradient(120% 80% at 50% 0%,#2a3290,#141a52 60%,#0e1340)}' +
  '.cd{width:100%;max-width:340px;background:rgba(14,22,82,.85);border:1px solid rgba(232,196,106,.3);border-radius:24px;padding:28px 22px;box-sizing:border-box}.br{color:#e8c46a;font-weight:700;margin-bottom:18px}' +
  'h1{margin:0;font-size:24px}p{margin:10px 0 0;color:#b6c4ee;line-height:1.5}.bar{height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden;margin:22px 0 10px}.bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#6c5ce7,#a29bfe);transition:width 1s linear}' +
  '.ct{font-size:13px;color:#b6c4ee}button{margin-top:20px;border:0;border-radius:14px;padding:13px 22px;font:700 16px system-ui;color:#fff;background:linear-gradient(180deg,#7c6cf2,#5b4bd6)}</style></head>' +
  '<body><div class="cd"><div class="br">ShashkaPRO</div><h1>Tizim yangilanmoqda…</h1><p>Ilova yaxshiroq ishlashi uchun qisqa texnik ishlar olib borilmoqda. Bir necha soniyada qaytamiz.</p>' +
  '<div class="bar"><i id="b"></i></div><div class="ct"><b id="s">20</b> soniyada qayta tekshiriladi</div><button id="k">Hozir tekshirish</button></div>' +
  '<script>var L=20;function c(){fetch("/health?m="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(j){if(j&&j.ok)location.reload();else L=20}).catch(function(){L=20})}' +
  'document.getElementById("k").onclick=c;setInterval(function(){L--;if(L<=0){L=20;c()}document.getElementById("s").textContent=L;document.getElementById("b").style.width=((20-L)*5)+"%"},1000);setInterval(c,5000)</script></body></html>';
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(['/app/icon-192.png']).catch(() => {})).then(() => { fetch('/?sw=1', { cache: 'no-store' }).then(saqla).catch(() => {}); }).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') {
    const page = h => new Response(h, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    const bosh = isBosh(new URL(r.url)), net = fetch(r.url, { cache: 'no-store', credentials: 'include' });
    if (bosh) e.waitUntil(net.then(saqla).catch(() => {}));
    const tarmoq = net.then(res => (res.status === 502 || res.status === 503 || res.status === 504) ? page(MT) : res)
      .catch(() => page(self.navigator.onLine === false ? OFF : MT));
    if (!bosh) { e.respondWith(tarmoq); return; }
    e.respondWith(Promise.race([tarmoq, new Promise(ok => setTimeout(() => caches.open(V).then(k => k.match(SH)).then(x => { if (x) ok(x); }).catch(() => {}), KUT))]));
    return;
  }
  const u = new URL(r.url);
  if (u.origin === location.origin && u.pathname.startsWith('/app/')) e.respondWith(caches.match(r).then(x => x || fetch(r)));
});
