/* Lightweight startup feedback; no stale HTML or mandatory loading delay. */
(function () {
  try {
    var W = window, D = document, q = new URLSearchParams(location.search);
    if (!D.body || q.get('emb') === '1' || q.get('pad') === '1' || q.get('room') || q.get('t') || q.get('s') || q.get('f')) return;
    var tg = W.Telegram && W.Telegram.WebApp, un = (tg && tg.initDataUnsafe) || {};
    if (un.start_param || q.get('tgWebAppStartParam')) return;
    var gone = false, iv = null, delay = null, deadline = null, ov = null;
    function hide() {
      if (gone) return;
      gone = true;
      clearInterval(iv); clearTimeout(delay); clearTimeout(deadline);
      if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    }
    function ready() {
      if (D.getElementById('rcFrameOv') || D.getElementById('spLogin') || D.getElementById('spLoginPre')) return true;
      var h = D.getElementById('hzHero'), p = D.getElementById('lbPanel');
      return !!(h && p && h.offsetParent && D.getElementById('hxRec') && !D.getElementById('aiPre'));
    }
    function show() {
      if (gone || ready()) { hide(); return; }
      ov = D.createElement('div'); ov.id = 'spSnapOv';
      ov.setAttribute('role', 'status');
      ov.setAttribute('aria-live', 'polite');
      var bg = getComputedStyle(D.body).backgroundColor;
      if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = '#21170f';
      ov.style.cssText = 'position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;pointer-events:none;background:' + bg;
      var box = D.createElement('div');
      box.style.cssText = 'text-align:center;font:600 15px system-ui,sans-serif;color:#f4e7d0;padding:16px';
      var name = D.createElement('div'); name.textContent = 'ShashkaPRO'; name.style.cssText = 'font-size:24px;font-weight:800;margin-bottom:8px';
      var msg = D.createElement('div'); msg.textContent = 'Yuklanmoqda…'; msg.style.cssText = 'opacity:.72';
      box.appendChild(name); box.appendChild(msg); ov.appendChild(box); D.documentElement.appendChild(ov);
    }
    // Fast starts never display the extra loading screen. No forced 700 ms hold.
    delay = setTimeout(show, 250);
    iv = setInterval(function () { if (ready()) hide(); }, 100);
    deadline = setTimeout(hide, 3500);
    W.addEventListener('pagehide', hide, { once: true });
  } catch (e) {}
})();
