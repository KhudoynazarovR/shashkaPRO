/* Lightweight startup progress: real DOM milestones, no fake download size or forced wait. */
(function () {
  try {
    var W = window, D = document, q = new URLSearchParams(location.search);
    if (!D.body || q.get('emb') === '1' || q.get('pad') === '1' || q.get('room') || q.get('t') || q.get('s') || q.get('f')) return;
    var tg = W.Telegram && W.Telegram.WebApp, un = (tg && tg.initDataUnsafe) || {};
    // Telegram already supplies its own branded splash and loading bar.
    // SP_WEB identifies browser sessions that emulate Telegram authentication.
    var nativeTelegram = !W.SP_WEB && (
      !!(tg && tg.initData) ||
      /(?:^|[?#&])tgWebAppData=/.test((location.hash || '') + '&' + (location.search || '')) ||
      !!W.TelegramWebviewProxy || !!W.TelegramWebview ||
      !!(W.external && typeof W.external.notify === 'function')
    );
    if (nativeTelegram || un.start_param || q.get('tgWebAppStartParam')) return;
    var gone = false, finishing = false, iv = null, delay = null, deadline = null, finishTimer = null, ov = null, bar = null, fill = null, msg = null, last = 0;
    function hide() {
      if (gone) return;
      gone = true;
      clearInterval(iv); clearTimeout(delay); clearTimeout(deadline); clearTimeout(finishTimer);
      if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    }
    function bypass() {
      return !!(D.body.classList.contains('smPage') || D.getElementById('rcFrameOv') || D.getElementById('spLogin') || D.getElementById('spLoginPre'));
    }
    function stage() {
      var h = D.getElementById('hzHero'), p = D.getElementById('lbPanel');
      var n = 12;
      if (D.readyState !== 'loading') n += 18;
      if (W.lbPlay) n += 20;
      if (p && h && h.offsetParent) n += 25;
      if (D.getElementById('hxRec')) n += 15;
      if (!D.getElementById('aiPre')) n += 10;
      return h && p && h.offsetParent && D.getElementById('hxRec') && !D.getElementById('aiPre') ? 100 : Math.min(n, 90);
    }
    function update(n) {
      last = Math.max(last, n);
      if (!fill) return;
      fill.style.width = last + '%';
      bar.setAttribute('aria-valuenow', String(last));
      msg.textContent = last === 100 ? 'Tayyor' : last >= 75 ? 'Bosh sahifa tayyorlanmoqda…' : 'Yuklanmoqda…';
    }
    function tick() {
      if (gone || finishing) return;
      if (bypass()) { hide(); return; }
      var n = stage();
      update(n);
      if (n === 100) {
        if (!ov) { hide(); return; }
        finishing = true;
        clearInterval(iv);
        // Let the completed bar paint once; do not hold up a fast startup.
        finishTimer = setTimeout(hide, 140);
      }
    }
    function show() {
      if (gone || bypass() || stage() === 100) { hide(); return; }
      ov = D.createElement('div'); ov.id = 'spSnapOv';
      var bg = getComputedStyle(D.body).backgroundColor;
      if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = '#21170f';
      ov.style.cssText = 'position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;pointer-events:none;background:' + bg;
      var box = D.createElement('div');
      box.style.cssText = 'width:72%;max-width:340px;text-align:center;font:600 15px system-ui,sans-serif;color:#f4e7d0;padding:16px;box-sizing:border-box';
      var logo = D.createElement('div'); logo.textContent = '♛';
      logo.style.cssText = 'width:66px;height:66px;line-height:66px;margin:0 auto 16px;border-radius:50%;border:2px solid #e8c46a;background:radial-gradient(circle at 40% 30%,#54432b,#17120e 70%);box-shadow:0 4px 12px #0006;color:#e8c46a;font-size:38px';
      var name = D.createElement('div'); name.textContent = 'ShashkaPRO'; name.style.cssText = 'font-size:24px;font-weight:800;margin-bottom:28px';
      bar = D.createElement('div'); bar.setAttribute('role','progressbar'); bar.setAttribute('aria-label','Ilova yuklanishi'); bar.setAttribute('aria-valuemin','0'); bar.setAttribute('aria-valuemax','100');
      bar.style.cssText = 'height:7px;border-radius:99px;overflow:hidden;background:rgba(255,255,255,.16);width:100%';
      fill = D.createElement('div'); fill.style.cssText = 'height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#b78632,#ffe4a0);transition:width .12s linear';
      bar.appendChild(fill);
      msg = D.createElement('div'); msg.setAttribute('role','status'); msg.style.cssText = 'opacity:.75;font-size:13px;margin-top:14px;min-height:20px';
      box.appendChild(logo); box.appendChild(name); box.appendChild(bar); box.appendChild(msg); ov.appendChild(box); D.documentElement.appendChild(ov);
      update(stage());
    }
    delay = setTimeout(show, 250);
    iv = setInterval(tick, 80);
    // If the network stalls, release the screen rather than pretending to be ready.
    deadline = setTimeout(hide, 3500);
    W.addEventListener('pagehide', hide, { once: true });
  } catch (e) {}
})();
