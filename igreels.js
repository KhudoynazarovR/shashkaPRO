// igreels.js — 🎬 bosh sahifada «Instagram videolari» qatori (#igRl, «Tavsiya etilgan raqib» dan oldin)
// va to'liq ekran ko'ruvchi (#igRv). Ma'lumot: GET /api/ig/reels (server: igsync.js).
// Izohga shaxsiy kod (SP-XXXX) yozilsa, bot 5 daqiqagacha ichida tekshirib, har video uchun bir marta tanga beradi.
(function () {
  if (window.__igReels) return; window.__igReels = 1;
  var $ = function (id) { return document.getElementById(id); };
  var D = null, cur = 0, loadedAt = 0, busy = false;
  function idata() { try { return (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || ''; } catch (e) { return ''; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function k(n) { n = Number(n) || 0; return n >= 1000 ? (Math.round(n / 100) / 10 + 'K').replace('.', ',') : String(n); }
  function title(cap) {
    var t = String(cap || '').split('\n')[0].replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim();
    return t.length > 44 ? t.slice(0, 42) + '…' : (t || 'Video');
  }

  // oddiy chiziqli belgilar (emoji emas)
  function ic(d, w) { return '<svg width="' + (w || 24) + '" height="' + (w || 24) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var I = {
    heart: '<path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6a5 5 0 1 1 7.5 6.6z"/>',
    msg: '<path d="M3 20l1.3-3.9A9 8 0 1 1 7.7 19L3 20"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    off: '<path d="M15 8a5 5 0 0 1 1.5 7M6 15H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h2l3.5-4.5A.8.8 0 0 1 11 5v14a.8.8 0 0 1-1.5.5L6 15M3 3l18 18"/>',
    on: '<path d="M15 8a5 5 0 0 1 0 8M17.7 5a9 9 0 0 1 0 14M6 15H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h2l3.5-4.5A.8.8 0 0 1 11 5v14a.8.8 0 0 1-1.5.5L6 15"/>'
  };
  var css = document.createElement('style');
  css.textContent =
    '#igRl{margin:4px 0 14px}' +
    // bosh sahifa flex/grid «order» bilan tartiblanadi: #hxRec = 5 — bir xil order va DOM'da oldin turgani uchun undan oldin chiqadi
    '#lbPanel #hzHero #igRl{order:5!important;grid-column:1/-1!important;flex:0 0 100%;width:100%;min-width:0;box-sizing:border-box}' +
    '#igRl .igH{display:flex;justify-content:space-between;align-items:baseline;margin:6px 2px 10px;font-weight:700;font-size:16px;color:#fff}' +
    '#igRl .igH span{font-size:12px;font-weight:600;color:#e8c46a}' +
    '#igRl .igS{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:0 2px 2px;-webkit-overflow-scrolling:touch}' +
    '#igRl .igS::-webkit-scrollbar{display:none}' +
    '#igRl .igC{flex:0 0 104px;height:176px;border-radius:14px;position:relative;overflow:hidden;cursor:pointer;background:#1a1440 center/cover no-repeat;border:1px solid rgba(232,196,106,.28);box-shadow:0 6px 16px rgba(0,0,0,.3)}' +
    '#igRl .igC:after{content:"";position:absolute;inset:auto 0 0 0;height:60%;background:linear-gradient(transparent,rgba(0,0,0,.82))}' +
    '#igRl .igC b{position:absolute;left:7px;right:7px;bottom:22px;z-index:1;font-size:11px;font-weight:700;line-height:1.25;color:#fff;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '#igRl .igC i{position:absolute;left:7px;right:7px;bottom:6px;z-index:1;font:600 10px/1.2 system-ui,sans-serif;font-style:normal;color:#e6e3ff;display:flex;justify-content:space-between;align-items:center}#igRl .igC i span{display:flex;align-items:center;gap:3px}' +
    '#igRl .igC em{position:absolute;top:6px;left:6px;z-index:1;font:700 10px/1 system-ui,sans-serif;font-style:normal;padding:3px 6px;border-radius:6px;background:#e11d48;color:#fff}' +
    '#igRl .igC u{position:absolute;top:6px;right:6px;z-index:1;font:800 10px/1 system-ui,sans-serif;text-decoration:none;padding:3px 6px;border-radius:6px;background:#fbbf24;color:#3b2500}' +
    '#igRl .igC u.ok{background:#22c55e;color:#052e12}' +
    '#igRv{position:fixed;inset:0;z-index:2147483150;background:#000;color:#fff;display:flex;flex-direction:column;font-family:system-ui,sans-serif}' +
    '#igRv .igV{flex:1;position:relative;overflow:hidden;background:#000 center/contain no-repeat}' +
    '#igRv video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}' +
    '#igRv .igT{position:absolute;top:0;left:0;right:0;z-index:2;display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;background:linear-gradient(rgba(0,0,0,.6),transparent)}' +
    '#igRv .igT b{flex:1;font-size:14px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '#igRv .igB{display:inline-flex;align-items:center;gap:4px;border:0;background:rgba(255,255,255,.16);color:#fff;border-radius:16px;padding:6px 10px;font:600 12px system-ui,sans-serif;cursor:pointer}' +
    '#igRv .igX{width:34px;height:34px;padding:0;font-size:20px;line-height:34px;border-radius:50%}' +
    '#igRv .igSd{position:absolute;right:10px;bottom:16px;z-index:2;display:flex;flex-direction:column;gap:14px;align-items:center;font:600 11px system-ui,sans-serif;text-shadow:0 1px 3px #000}' +
    '#igRv .igSd div{text-align:center}#igRv .igSd s{display:block;text-decoration:none;line-height:0;margin-bottom:3px}' +
    '#igRv .igSd .nx{cursor:pointer}' +
    '#igRv .igP{position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;font-size:54px;color:rgba(255,255,255,.85);pointer-events:none}' +
    '#igRv .igF{background:#0e1650;border-top:1px solid rgba(232,196,106,.28);padding:12px 14px calc(12px + env(safe-area-inset-bottom));border-radius:16px 16px 0 0}' +
    '#igRv .igF h4{margin:0 0 8px;font-size:15px}#igRv .igF h4 span{color:#fbbf24}' +
    '#igRv .igK{display:flex;gap:8px;margin-bottom:10px}' +
    '#igRv .igK div{flex:1;border:1px dashed rgba(232,196,106,.55);border-radius:10px;padding:9px;text-align:center;font:700 17px/1.2 ui-monospace,monospace;letter-spacing:1px}' +
    '#igRv .igK button{border:0;border-radius:10px;padding:0 14px;background:#24307a;color:#fff;font:700 13px system-ui,sans-serif;cursor:pointer}' +
    '#igRv .igGo{width:100%;border:0;border-radius:12px;padding:12px;background:linear-gradient(#84cc16,#4d7c0f);color:#fff;font:800 15px system-ui,sans-serif;cursor:pointer}' +
    '#igRv .igN{margin-top:8px;text-align:center;font-size:12px;color:#b6c4ee}';
  document.head.appendChild(css);

  function load(force) {
    if (busy || (!force && D && Date.now() - loadedAt < 5 * 60e3)) return;
    busy = true;
    fetch('/api/ig/reels', { headers: { 'x-init-data': idata() } }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j) { D = j; loadedAt = Date.now(); paint(); awCheck(); } }).catch(function () {}).finally(function () { busy = false; });
  }

  function isDone(id) { return !!(D && D.done && D.done.indexOf(id) > -1); }

  function paint() {
    var hero = $('hzHero'), sec = $('igRl');
    if (!hero || !D || !D.on || !D.items || !D.items.length) { if (sec) sec.remove(); return; }
    if (!sec) {
      sec = document.createElement('div'); sec.id = 'igRl';
      sec.addEventListener('click', function (e) { var c = e.target.closest('.igC'); if (c) open(Number(c.getAttribute('data-i'))); });
    }
    var h = '<div class="igH">Instagram videolari<span>Izoh = +' + (D.coin || 50) + ' tanga</span></div><div class="igS">' +
      D.items.map(function (m, i) {
        return '<div class="igC" data-i="' + i + '" style="background-image:url(\'' + esc(m.th) + '\')">' +
          (m.nw ? '<em>Yangi</em>' : '') + (D.code ? (isDone(m.id) ? '<u class="ok">✓</u>' : '<u>+' + (D.coin || 50) + '</u>') : '') +
          '<b>' + esc(title(m.cap)) + '</b><i><span>' + ic(I.heart, 11) + ' ' + k(m.lc) + '</span>' + ic(I.play, 11) + '</i></div>';
      }).join('') + '</div>';
    if (sec.__h !== h) { var sl = sec.querySelector('.igS'), x = sl ? sl.scrollLeft : 0; sec.innerHTML = h; sec.__h = h; sl = sec.querySelector('.igS'); if (sl) sl.scrollLeft = x; }
    place(sec, hero);
  }
  // «Tavsiya etilgan raqib» (#hxRec) dan oldin; u hali bo'lmasa — bosh sahifa oxiriga
  function place(sec, hero) {
    var rec = $('hxRec');
    if (rec && rec.parentNode === hero) { if (sec.nextSibling !== rec) hero.insertBefore(sec, rec); }
    else if (sec.parentNode !== hero) hero.appendChild(sec);
  }

  function copy(t, b) {
    var ok = function () { b.textContent = 'Olindi'; setTimeout(function () { b.textContent = 'Nusxa'; }, 1400); };
    try { navigator.clipboard.writeText(t).then(ok, fb); } catch (e) { fb(); }
    function fb() { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove(); ok(); }
  }
  function openIg(u) {
    try { if (window.Telegram && Telegram.WebApp && Telegram.WebApp.openLink) { Telegram.WebApp.openLink(u); return; } } catch (e) {}
    window.open(u, '_blank');
  }

  var muted = true;
  function open(i) {
    if (!D || !D.items[i]) return;
    cur = i; var m = D.items[i], ov = $('igRv');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'igRv';
      ov.innerHTML = '<div class="igV"><div class="igT"><button class="igB igX" data-a="x" aria-label="Yopish">✕</button><b></b><button class="igB" data-a="snd"></button></div>' +
        '<video playsinline webkit-playsinline loop preload="metadata"></video><div class="igP"></div>' +
        '<div class="igSd"><div><s>' + ic(I.heart) + '</s><span class="lk"></span></div><div><s>' + ic(I.msg) + '</s><span class="cm"></span></div><div class="nx" data-a="nx"><s>' + ic(I.down) + '</s>Keyingi</div></div></div>' +
        '<div class="igF"></div>';
      document.body.appendChild(ov);
      ov.addEventListener('click', function (e) {
        var a = e.target.closest('[data-a]'), act = a && a.getAttribute('data-a');
        if (act === 'x') return close();
        if (act === 'nx') return open((cur + 1) % D.items.length);
        if (act === 'snd') { muted = !muted; var v = ov.querySelector('video'); v.muted = muted; if (!muted) v.play().catch(function () {}); sndLbl(); return; }
        if (act === 'cp') return copy(D.code, a);
        if (act === 'go') { openIg(D.items[cur].url); var n = ov.querySelector('.igN'); if (n && D.code && !isDone(D.items[cur].id)) n.textContent = 'Izohingiz topilgach (5 daqiqagacha), +' + D.coin + ' tanga o‘zi tushadi'; return; }
        if (e.target.closest('video')) { var v2 = ov.querySelector('video'); if (v2.paused) v2.play().catch(function () {}); else v2.pause(); }
      });
      var y0 = null;   // tepaga surilsa — keyingi, pastga — oldingi video
      ov.querySelector('.igV').addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
      ov.querySelector('.igV').addEventListener('touchend', function (e) {
        if (y0 == null) return; var dy = e.changedTouches[0].clientY - y0; y0 = null;
        if (Math.abs(dy) > 70) open((cur + (dy < 0 ? 1 : D.items.length - 1)) % D.items.length);
      }, { passive: true });
      try { if (Telegram.WebApp.BackButton) { Telegram.WebApp.BackButton.onClick(close); } } catch (e) {}
    }
    ov.style.display = 'flex';
    try { Telegram.WebApp.BackButton.show(); } catch (e) {}
    ov.querySelector('.igT b').textContent = title(m.cap);
    ov.querySelector('.lk').textContent = k(m.lc); ov.querySelector('.cm').textContent = k(m.cc);
    var v = ov.querySelector('video'), pl = ov.querySelector('.igP'), box = ov.querySelector('.igV');
    box.style.backgroundImage = m.th ? 'url("' + m.th.replace(/"/g, '%22') + '")' : '';
    v.onerror = function () { v.style.display = 'none'; pl.innerHTML = ic(I.play, 54); };   // havola eskirgan bo'lsa — muqova, «Instagram’da ochish» ishlaydi
    if (m.vu) { v.style.display = ''; pl.innerHTML = ''; v.poster = m.th || ''; v.muted = muted; v.src = m.vu; v.play().catch(function () {}); }
    else { v.removeAttribute('src'); v.style.display = 'none'; pl.innerHTML = ic(I.play, 54); }
    sndLbl();
    var f = ov.querySelector('.igF'), c = D.coin || 50;
    if (!D.code) f.innerHTML = '<h4>Izoh qoldiring — <span>+' + c + ' tanga</span></h4><button class="igGo" data-a="go">Instagram’da ochish</button><div class="igN">Tanga olish uchun ilovani Telegram’dagi bot orqali oching</div>';
    else if (isDone(m.id)) f.innerHTML = '<h4>Bu video uchun <span>+' + c + ' tanga</span> olingan</h4><button class="igGo" data-a="go">Instagram’da ochish</button><div class="igN">Boshqa videolarga izoh yozib, yana tanga oling</div>';
    else f.innerHTML = '<h4>Izoh qoldiring — <span>+' + c + ' tanga</span></h4><div class="igK"><div>' + esc(D.code) + '</div><button data-a="cp">Nusxa</button></div>' +
      '<button class="igGo" data-a="go">Instagram’da izoh yozish</button><div class="igN">Kodni izohga qo‘shing — tanga o‘zi tushadi' + (D.ig ? ' (@' + esc(D.ig) + ')' : '') + '</div>';
  }
  function sndLbl() { var b = document.querySelector('#igRv [data-a="snd"]'); if (b) b.innerHTML = ic(muted ? I.off : I.on, 14) + (muted ? ' Ovozsiz' : ' Ovoz'); }
  function close() {
    var ov = $('igRv'); if (!ov || ov.style.display === 'none') return;
    var v = ov.querySelector('video'); try { v.pause(); } catch (e) {}
    ov.style.display = 'none';
    try { Telegram.WebApp.BackButton.hide(); } catch (e) {}
    load(true);   // tanga tushgan bo'lsa belgisi yangilansin
  }

  // bosh sahifa ko'rinib turganda: joyini tekshirish va 5 daqiqada bir yangilash
  setInterval(function () {
    var hero = $('hzHero'); if (document.hidden || !hero || !hero.offsetParent) return;
    load(false); var s = $('igRl'); if (s && D) place(s, hero); else if (D) paint();
  }, 1500);
  // 🪙 yangi tushgan tanga: bir marta qalqib chiquvchi xabar + qo'ng'iroqchada yozuv (localStorage: igAwSeen, igAwBell)
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function awCheck() {
    if (!D || !D.code || !Array.isArray(D.done)) return;
    var seen = lsGet('igAwSeen'); if (!Array.isArray(seen)) { lsSet('igAwSeen', D.done); return; }   // birinchi marta — eskilari uchun xabar yo'q
    var fresh = D.done.filter(function (id) { return seen.indexOf(id) < 0; }); if (!fresh.length) return;
    lsSet('igAwSeen', seen.concat(fresh).slice(-200));
    var bell = lsGet('igAwBell') || []; lsSet('igAwBell', bell.concat(fresh).slice(-20));
    awToast(fresh.length * (D.coin || 50));
    try { window.dispatchEvent(new Event('spNtfChange')); } catch (e) {}
  }
  function awToast(sum) {
    var t = document.createElement('div');
    t.style.cssText = 'position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translate(-50%,-140%);z-index:2147483200;background:#4c2fd6;color:#fff;border-radius:14px;padding:12px 18px;font:700 15px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);transition:transform .35s;max-width:90vw;text-align:center';
    t.innerHTML = '+' + sum + ' tanga tushdi<div style="font:500 12px system-ui,sans-serif;color:#d9d2ff;margin-top:2px">Instagram’dagi izohingiz uchun</div>';
    document.body.appendChild(t); requestAnimationFrame(function () { t.style.transform = 'translate(-50%,0)'; });
    setTimeout(function () { t.style.transform = 'translate(-50%,-140%)'; setTimeout(function () { t.remove(); }, 400); }, 4200);
  }
  window.spIgBell = function () { return lsGet('igAwBell') || []; };
  window.spIgBellClear = function () { lsSet('igAwBell', []); };
  // chat yoki bildirishnomadan: tanga olinmagan birinchi videoni ochish
  window.spIgOpen = function () {
    var go = function () { if (!D || !D.items || !D.items.length) return false; var i = 0; for (var k2 = 0; k2 < D.items.length; k2++) if (!isDone(D.items[k2].id)) { i = k2; break; } open(i); return true; };
    if (!go()) { load(true); var n = 0, iv = setInterval(function () { if (go() || ++n > 20) clearInterval(iv); }, 300); }
  };
  window.__igReelsT = { title: title, k: k };
})();
