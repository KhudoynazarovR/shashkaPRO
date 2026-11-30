/* Lightweight startup skeleton: avoid replaying cached HTML, cloning the DOM, or showing stale presence. */
(function () {
  try {
    var W = window, D = document;
    if (!D.body || /[?&](emb|pad)=1/.test(location.search)) return;
    var tg = W.Telegram && W.Telegram.WebApp, un = (tg && tg.initDataUnsafe) || {};
    var sp = un.start_param || new URLSearchParams(location.search).get('tgWebAppStartParam') || '';
    if (sp || new URLSearchParams(location.search).get('room')) return;
    // Lightweight skeleton; no stale DOM or online status.

    var ov = D.createElement('div'); ov.id = 'spSnapOv';
    ov.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;height:100dvh;z-index:2147483600;background:' + (getComputedStyle(D.body).backgroundColor === 'rgba(0, 0, 0, 0)' ? '#21170f' : getComputedStyle(D.body).backgroundColor) + ';transition:opacity .18s;overflow:hidden';
    {
      var sk = 'background:rgba(255,255,255,.07);border-radius:18px;margin-bottom:12px';
      ov.innerHTML = '<style>@keyframes spSkP{50%{opacity:.55}}#spSnapOv .sk{animation:spSkP 1.2s ease-in-out infinite}</style><div style="padding:14px 12px">'
        + '<div class="sk" style="' + sk + ';height:104px"></div><div class="sk" style="' + sk + ';height:92px"></div><div class="sk" style="' + sk + ';height:150px"></div>'
        + '<div style="display:flex;gap:10px"><div class="sk" style="' + sk + ';flex:1;height:90px"></div><div class="sk" style="' + sk + ';flex:1;height:90px"></div></div>'
        + '<div class="sk" style="' + sk + ';height:26px;width:40%"></div><div style="display:flex;gap:8px">' + '<div class="sk" style="' + sk + ';flex:1;height:96px"></div>'.repeat(5) + '</div></div>'
        + '<div style="position:absolute;left:0;right:0;bottom:0;height:64px;background:rgba(0,0,0,.25)"></div>';
    }
    var gone = false;
    function hide(fast) {
      if (gone) return; gone = true;
      if (fast) { if (ov.parentNode) ov.parentNode.removeChild(ov); return; }
      ov.style.opacity = '0'; setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 220);
    }
    ov.addEventListener('touchstart', function () { hide(true); }, { passive: true });
    ov.addEventListener('mousedown', function () { hide(true); });
    D.documentElement.appendChild(ov);   // html ichiga: body bolalarini boshqa skriptlar ko'chiradi
    // Telegram o'z yuklanish ekranini shu zahoti yopsin: foydalanuvchi darhol bosh sahifa nusxasini (yoki shakllarni) ko'radi
    try { var T = W.Telegram && W.Telegram.WebApp; if (T && T.ready) { T.ready(); if (T.expand) T.expand(); } } catch (e) {}

    // haqiqiy bosh sahifa joyidan siljimay qoldimi
    var t0 = Date.now(), last = '', since = 0;
    var iv = setInterval(function () {
      if (gone) { clearInterval(iv); return; }
      var h = D.getElementById('hzHero'), p = D.getElementById('lbPanel'), done = Date.now() - t0 > 8000 || !!D.getElementById('rcFrameOv');
      if (!done && h && p && h.offsetParent) {
        var sig = [].map.call(h.children, function (c) { var r = c.getBoundingClientRect(); return Math.round(r.top) + ':' + Math.round(r.height); }).join(',') + '|' + p.scrollHeight;
        if (sig !== last) { last = sig; since = Date.now(); } else if (h.children.length > 2 && Date.now() - since > 700) done = true;
      }
      if (done) { clearInterval(iv); hide(); }
    }, 150);


  } catch (e) {}
})();
