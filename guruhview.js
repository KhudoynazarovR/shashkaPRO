// guruhview.js — bosh sahifada «Shashka PRO guruhi» qatori (#gvR): Telegram guruhiga o'tish va 100 tanga (server: guruh.js, GET /api/guruh)
// Guruh a'zosiga va hali o'yin o'ynamaganga ko'rinmaydi; ✕ — 14 kunga yopiladi.
(function () {
  if (window.__spGuruh) return; window.__spGuruh = 1;
  var D = null, at = 0, busy = false, went = 0, KEY = 'spGuruhX';
  function $(i) { return document.getElementById(i); }
  function idata() { try { return (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || ''; } catch (e) { return ''; } }
  function closed() { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 14 * 864e5; } catch (e) { return false; } }
  var st = document.createElement('style');
  st.textContent = '#lbPanel #hzHero #gvR{order:4!important;grid-column:1/-1!important;flex:0 0 100%;width:100%;box-sizing:border-box;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:0 9px;margin:0 0 10px;padding:9px 2px 8px 10px;border-radius:14px;background:var(--spCard,rgba(32,28,60,.8));border:1px solid var(--spLine,rgba(255,255,255,.14));color:var(--spInk,#fff);cursor:pointer}' +
    '#gvR .gvA{width:40px;height:40px;border-radius:50%;flex:none;background:url(/img/guruh.jpg) center/cover}#gvR .gvT{flex:1;min-width:0}#gvR .gvT b{display:block;font-size:14.5px;line-height:1.2;font-weight:700}' +
    '#gvR .gvT small{display:flex;flex-wrap:wrap;align-items:center;gap:2px 7px;margin-top:3px;font-size:12px;color:var(--spMute,#d8cbbb);white-space:nowrap}#gvR .gvC{display:flex;align-items:center;gap:4px;font-weight:700;color:#ffd76a}#gvR .gvC i{width:15px;height:15px;border-radius:50%;background:center/contain no-repeat}' +
    '#gvR .gvN{flex:0 0 100%;box-sizing:border-box;padding:6px 10px 0 0;font-size:11px;line-height:1.25;color:var(--spMute,#d8cbbb)}#gvR button{font-family:inherit;border:0;cursor:pointer;flex:none}#gvR .gvG{height:40px;padding:0 11px;border-radius:10px;background:#5d8f2c;color:#fff;font-size:13.5px;font-weight:700}#gvR .gvX{width:26px;margin-left:-5px;height:40px;padding:0;background:none;color:var(--spMute,#b7a895);font-size:15px}';
  document.head.appendChild(st);
  function drop() { var r = $('gvR'); if (r) r.remove(); }
  function draw() {
    var h = $('hzHero'); if (!D || !D.show || closed() || window.SP_GUEST) return drop(); if (!h) return;
    var r = $('gvR'); if (!r) { r = document.createElement('div'); r.id = 'gvR'; r.onclick = click; }
    var k = [D.n, D.coin].join(); if (r.__k !== k) {
      r.__k = k; r.innerHTML = '<div class="gvA"></div><div class="gvT"><b>Shashka PRO guruhi</b><small>' + (D.n ? '<span>' + Number(D.n) + ' a‘zo</span>' : '') + (D.coin ? '<span class="gvC"><i></i><span>+' + Number(D.coin) + ' tanga</span></span>' : '') + '</small></div><button class="gvG">Qo‘shilish</button><button class="gvX" aria-label="Yopish">✕</button>' + (D.coin ? '<div class="gvN">30 kun ichida chiqsangiz, tanga qaytarib olinadi</div>' : '');
      var c = document.querySelector('#pfCard .pfCo'), i = r.querySelector('.gvC i'); if (c && i) i.style.backgroundImage = getComputedStyle(c).backgroundImage;
    }
    if (r.parentNode !== h) h.appendChild(r);
  }
  function click(e) {
    e.stopPropagation(); if (e.target.closest && e.target.closest('.gvX')) { try { localStorage.setItem(KEY, Date.now()); } catch (x) {} return drop(); }
    went = Date.now(); var W = window.Telegram && Telegram.WebApp; try { if (W && W.openTelegramLink) return W.openTelegramLink(D.link); } catch (x) {} window.open(D.link, '_blank');
  }
  function toast(s) { if (window.lbToast) return window.lbToast(s); var t = document.createElement('div'); t.textContent = s; t.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:2147483200;background:#1f1e1b;color:#fff;padding:11px 16px;border-radius:10px;font:600 14px system-ui,sans-serif;white-space:nowrap'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500); }
  function load(f) {
    if (busy || !idata() || window.SP_GUEST) return; busy = true; at = Date.now();
    fetch('/api/guruh' + (f ? '?f=1' : ''), { headers: { 'x-init-data': idata() } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { busy = false; if (!d) return; D = d; if (!d.show) went = 0; if (d.got) toast('+' + d.got + ' tanga qo‘shildi'); draw(); }).catch(function () { busy = false; });
  }
  function back() { if (!document.hidden && went && Date.now() - at > 2500) load(1); }
  document.addEventListener('visibilitychange', back); window.addEventListener('focus', back);
  setInterval(function () {
    var h = $('hzHero'); if (document.hidden || !h || !h.offsetParent) return;
    if (went && Date.now() - went < 180000) { if (Date.now() - at > 6000) load(1); } else if (!at ? true : Date.now() - at > 1800000) load();
    draw();
  }, 1500);
})();
