/* maint.js — «Tizim yangilanmoqda» oynasi.
   Server qayta ishga tushayotganda (deploy) ilova oq ekran yoki xato o'rniga shu oynani ko'rsatadi.
   Qanday ishlaydi: WebSocket uzilsa yoki serverga so'rov tarmoq xatosi / 502-504 bilan qaytsa — /health tekshiriladi.
   Uch marta ketma-ket javob bo'lmasa (har biri 8 s kutiladi) oyna chiqadi; /health «ok» qaytishi bilan sahifa qayta yuklanadi.
   Internet o'zi yo'q bo'lsa (navigator.onLine === false) — «Internet aloqasi yo'q» matni. */
;(function () {
  if (window.__spMaint) return; window.__spMaint = 1;
  try { if (window.top !== window && !(window.parent === window.top && window.top.__spWrap)) return; } catch (e) { return; }   // iframe ichida (emb/pad) ko'rsatilmaydi
  var W = 20, ov = null, left = W, tick = null, probing = false, fails = 0, shown = false, lastTrig = 0;
  var oFetch = window.fetch ? window.fetch.bind(window) : null;

  function health() {
    if (!oFetch) return Promise.resolve(false);
    var ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : 0;
    return oFetch('/health?m=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json().then(function (j) { return !!(j && j.ok); }).catch(function () { return false; }) : false; })
      .catch(function () { return false; })
      .finally(function () { clearTimeout(t); });
  }

  function css() {
    if (document.getElementById('spMtCss')) return;
    var s = document.createElement('style'); s.id = 'spMtCss';
    s.textContent =
      '#spMt{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px 16px;box-sizing:border-box;' +
      'background:radial-gradient(120% 80% at 50% 0%,#2a3290,#141a52 60%,#0e1340);color:#fff;font-family:Roboto,system-ui,sans-serif;text-align:center}' +
      '#spMt .cd{width:100%;max-width:340px;background:rgba(14,22,82,.85);border:1px solid rgba(232,196,106,.3);border-radius:24px;padding:28px 22px;box-sizing:border-box}' +
      '#spMt .br{color:#e8c46a;font-weight:700;margin-bottom:18px}' +
      '@keyframes spMtR{to{transform:rotate(360deg)}}' +
      '#spMt .ic{display:inline-flex;width:84px;height:84px;border-radius:50%;align-items:center;justify-content:center;background:rgba(108,92,231,.18);color:#8f7cff}' +
      '#spMt .ic svg{width:52px;height:52px;animation:spMtR 3s linear infinite}' +
      '#spMt.ok .ic{background:rgba(61,220,106,.18);color:#3ddc6a}#spMt.ok .ic svg{animation:none}' +
      '#spMt h2{font-size:24px;font-weight:700;margin:18px 0 0}' +
      '#spMt p{font-size:15px;color:#b6c4ee;margin:10px 0 0;line-height:1.5}' +
      '#spMt .bar{height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden;margin:22px 0 10px}' +
      '#spMt .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#6c5ce7,#a29bfe);border-radius:3px;transition:width 1s linear}' +
      '#spMt.ok .bar i{background:#3ddc6a}' +
      '#spMt .ct{font-size:13px;color:#b6c4ee}#spMt .ct b{color:#a29bfe}' +
      '#spMt button{margin-top:20px;border:0;border-radius:14px;padding:13px 22px;font:700 16px Roboto,system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#7c6cf2,#5b4bd6);cursor:pointer}' +
      '#spMt button:disabled{opacity:.6}#spMt.ok button{display:none}' +
      '#spMt .er{font-size:13px;color:#fca5a5;margin-top:10px;min-height:18px}';
    document.head.appendChild(s);
  }

  var GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 4.3c.4-1.8 3-1.8 3.4 0a1.7 1.7 0 0 0 2.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 0 0 1 2.5c1.8.5 1.8 3 0 3.5a1.7 1.7 0 0 0-1 2.5c.9 1.6-.9 3.3-2.4 2.4a1.7 1.7 0 0 0-2.6 1.1c-.4 1.8-3 1.8-3.4 0a1.7 1.7 0 0 0-2.6-1.1c-1.5.9-3.3-.8-2.4-2.4a1.7 1.7 0 0 0-1-2.5c-1.8-.5-1.8-3 0-3.5a1.7 1.7 0 0 0 1-2.5c-.9-1.6.9-3.3 2.4-2.4a1.7 1.7 0 0 0 2.6-1.1z"/><circle cx="12" cy="12" r="3"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>';

  function q(sel) { return ov && ov.querySelector(sel); }
  function texts() {
    var off = navigator.onLine === false;
    q('h2').textContent = off ? 'Internet aloqasi yo‘q' : 'Tizim yangilanmoqda…';
    q('p').textContent = off ? 'Davom etish uchun internetga ulaning. Aloqa tiklanishi bilan ilova o‘zi qaytadi.'
      : 'Ilova yaxshiroq ishlashi uchun qisqa texnik ishlar olib borilmoqda. Bir necha soniyada qaytamiz.';
  }
  function show() {
    if (shown) return; shown = true; css();
    ov = document.createElement('div'); ov.id = 'spMt'; ov.setAttribute('role', 'alert');
    ov.innerHTML = '<div class="cd"><div class="br">ShashkaPRO</div><div class="ic">' + GEAR + '</div><h2></h2><p></p>' +
      '<div class="bar"><i></i></div><div class="ct"><b>' + W + '</b> soniyada qayta tekshiriladi</div>' +
      '<button type="button">Hozir tekshirish</button><div class="er"></div></div>';
    (document.body || document.documentElement).appendChild(ov);
    texts();
    q('button').onclick = function () { check(true); };
    left = W; tick = setInterval(function () {
      left--; if (left <= 0) { check(false); return; }
      var b = q('.ct b'); if (b) b.textContent = left;
      var i = q('.bar i'); if (i) i.style.width = ((W - left) / W * 100) + '%';
    }, 1000);
  }
  function back() {
    clearInterval(tick); ov.className = 'ok';
    q('.ic').innerHTML = CHECK; q('h2').textContent = 'Server qaytdi'; q('p').textContent = 'Ilova qayta yuklanmoqda…';
    q('.bar i').style.width = '100%'; q('.ct').textContent = ''; q('.er').textContent = '';
    setTimeout(function () { location.reload(); }, 700);
  }
  function check(manual) {
    if (!ov || probing) return;
    var bt = q('button'); bt.disabled = true; bt.textContent = 'Tekshirilmoqda…';
    probing = true;
    health().then(function (ok) {
      probing = false; bt.disabled = false; bt.textContent = 'Hozir tekshirish';
      if (ok) return back();
      texts();
      q('.er').textContent = manual ? 'Server hali tayyor emas, birozdan keyin yana urinib ko‘ramiz' : '';
      left = W; q('.ct b').textContent = left; q('.bar i').style.width = '0';
    });
  }

  // uzilish sezildi: /health ni uch marta (3 s oralab, har biri 8 s gacha) tekshiramiz — server bir necha soniya band
  // bo'lsa yoki telefon tarmog'i qisqa uzilsa oyna chiqmasin. Ilova orqa fonda (yashirin) bo'lsa umuman tekshirilmaydi.
  function hidden() { try { return document.visibilityState === 'hidden'; } catch (e) { return false; } }
  function trigger() {
    var now = Date.now();
    if (shown || probing || hidden() || now - lastTrig < 2500) return;
    lastTrig = now; probing = true; fails = 0;
    (function probe() {
      health().then(function (ok) {
        if (ok) { probing = false; return; }
        if (++fails >= 3) { probing = false; if (!hidden()) show(); return; }
        setTimeout(probe, 3000);
      });
    })();
  }

  // 1) WebSocket uzilishi
  var OWS = window.WebSocket;
  if (OWS && !OWS.__spMt) {
    var WS = function (u, p) {
      var w = p === undefined ? new OWS(u) : new OWS(u, p);
      try {
        var a = new URL(u, location.href);
        if (a.host === location.host) w.addEventListener('close', function (e) { if (e && e.code !== 1000) trigger(); });
      } catch (e) {}
      return w;
    };
    WS.prototype = OWS.prototype; WS.__spMt = 1;
    ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (k) { WS[k] = OWS[k]; });
    window.WebSocket = WS;
  }

  // 2) serverga so'rov: tarmoq xatosi yoki 502/503/504
  if (oFetch && !window.fetch.__spMt) {
    var F = function (input, init) {
      var same = true;
      try { var url = typeof input === 'string' ? input : (input && input.url) || ''; same = new URL(url, location.href).host === location.host; } catch (e) {}
      var p = oFetch(input, init);
      if (!same) return p;
      return p.then(function (r) { if (r && (r.status === 502 || r.status === 503 || r.status === 504)) trigger(); return r; },
        function (e) { if (!(e && e.name === 'AbortError')) trigger(); throw e; });
    };
    F.__spMt = 1; window.fetch = F;
  }

  window.addEventListener('offline', function () { if (shown) texts(); });
  window.addEventListener('online', function () { if (shown) check(false); });
  window.spMaintTest = show;   // sinash uchun: konsolda spMaintTest()
})();
