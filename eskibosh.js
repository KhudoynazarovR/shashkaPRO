// eskibosh.js — bosh sahifa tepasidagi «Eski bosh sahifa» / «Yangi bosh sahifa» tugmasi. Tanlov telefonda saqlanadi (localStorage spEskiBosh),
// server.js <head> da window.SP_ESKI ni qo'yadi: homepro.js ishlamaydi, navbar.js, lobbyclient.js, homex.js, fonview.js, aksiyaview.js, theme.js eski ko'rinishni beradi.
// Sonini admin tugma yonida ko'radi: /api/eskibosh (economy.js).
(function () {
  if (window.spEskiBosh) return;
  var E = !!window.SP_ESKI, son = null, busy = false;
  function init() { var W = window.Telegram && window.Telegram.WebApp; return (W && W.initData) || ''; }
  function api(body) { return fetch('/api/eskibosh', body ? { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', 'x-init-data': init() }, body: JSON.stringify(body) } : { headers: { 'x-init-data': init() } }).then(function (r) { return r.ok ? r.json() : null; }); }
  var st = document.createElement('style');
  st.textContent = '#ebR{display:flex;align-items:center;justify-content:flex-end;gap:10px;width:100%;max-width:760px;margin:0 auto 6px;box-sizing:border-box}#ebR small{margin-right:auto;font:600 12.5px/1.2 Roboto,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000}' +
    '#lbPanel #ebR button{display:flex!important;align-items:center;gap:6px;width:auto!important;min-width:0!important;height:34px!important;min-height:0!important;margin:0!important;padding:0 13px!important;border:1px solid rgba(255,255,255,.28)!important;border-radius:17px!important;background:rgba(10,12,30,.6)!important;color:#fff!important;font:600 13px/1 Roboto,system-ui,sans-serif!important;box-shadow:none!important;text-shadow:none!important;cursor:pointer}#ebR button:after{content:"";width:6px;height:6px;border:solid currentColor;border-width:1.6px 1.6px 0 0;transform:rotate(45deg);opacity:.7}';
  document.head.appendChild(st);
  function toggle() {
    if (busy) return;
    try { if (E) localStorage.removeItem('spEskiBosh'); else localStorage.setItem('spEskiBosh', '1'); } catch (e) { return; }
    busy = true; var go = function () { if (go) { go = null; location.reload(); } };
    setTimeout(function () { if (go) go(); }, 700); api({ eski: !E }).catch(function () {}).then(function () { if (go) go(); });
  }
  function draw() {
    var h = document.getElementById('hzHero'), r = document.getElementById('ebR'); if (!h || !h.parentNode) return;
    if (!r) { r = document.createElement('div'); r.id = 'ebR'; r.setAttribute('data-nott', '1'); r.innerHTML = '<small></small><button type="button">' + (E ? 'Yangi bosh sahifa' : 'Eski bosh sahifa') + '</button>'; r.lastChild.onclick = toggle; }
    if (r.nextSibling !== h) h.parentNode.insertBefore(r, h);
    var d = h.offsetParent ? '' : 'none'; if (r.style.display !== d) r.style.display = d;
    var t = son && son.eski !== undefined ? 'Eskisida ' + son.eski + ' kishi' : ''; if (r.firstChild.textContent !== t) r.firstChild.textContent = t;
  }
  window.spEskiBosh = toggle;
  draw(); setInterval(draw, 700);
  setTimeout(function () { if (init()) api().then(function (j) { son = j; draw(); }).catch(function () {}); }, 4000);
})();
