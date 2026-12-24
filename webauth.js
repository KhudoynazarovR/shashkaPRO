/* Browser and Android sessions. The Telegram Mini App keeps its native authentication. */
(function () {
  var KEY = 'spAuth', W = window;
  W.Telegram = W.Telegram || {};
  var tg = W.Telegram.WebApp;
  if (tg && tg.initData) return;
  if (!tg) { // telegram-web-app.js yuklanmagan bo'lsa — oddiy almashtiruvchi
    var noop = function () {};
    tg = W.Telegram.WebApp = { initData: '', initDataUnsafe: {}, ready: noop, expand: noop, close: noop, onEvent: noop, offEvent: noop, setHeaderColor: noop, setBackgroundColor: noop, openLink: function (u) { W.open(u, '_blank'); }, openTelegramLink: function (u) { W.location.href = u; }, HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop }, BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop }, MainButton: { show: noop, hide: noop, onClick: noop, offClick: noop, setText: noop }, platform: 'web', version: '6.0', colorScheme: 'dark', themeParams: {} };
  }
  // Skip these private startup widgets until an account is available.
  if (W.fetch && W.Response) {
    var originalFetch = W.fetch;
    W.fetch = function (input, options) {
      var method = String((options && options.method) || (input && input.method) || 'GET').toUpperCase();
      if (method === 'GET') {
        try {
          var url = new URL(typeof input === 'string' ? input : input.url || String(input), W.location.href);
          var app = W.Telegram && W.Telegram.WebApp;
          if (url.origin === W.location.origin && /^\/api\/(dragon|daraxt|ticket)$/.test(url.pathname) && !(app && app.initData && !W.SP_GUEST)) {
            var headers = new Headers((options && options.headers) || (input && input.headers) || {});
            if ((!headers.get('x-init-data') || W.SP_GUEST) && !headers.get('authorization')) {
              return Promise.resolve(new Response(JSON.stringify({error:'auth'}), {status:200, headers:{'Content-Type':'application/json'}}));
            }
          }
        } catch (e) {}
      }
      return originalFetch.apply(this, arguments);
    };
  }
  W.SP_WEB = true;
  // ilova rejimi (Play Market / bosh ekranga o'rnatish): oflayn sahifa uchun service worker
  try { if ('serviceWorker' in navigator) W.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); }); } catch (e) {}
  function read(key) {
    try { var v = W.localStorage.getItem(key); if (v) return v; } catch (e) {}
    try { return W.sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function write(key, value) {
    try { W.localStorage.setItem(key, value); return true; } catch (e) {}
    try { W.sessionStorage.setItem(key, value); return true; } catch (e) { return false; }
  }
  function remove(key) {
    try { W.localStorage.removeItem(key); } catch (e) {}
    try { W.sessionStorage.removeItem(key); } catch (e) {}
  }
  function load() { try { return JSON.parse(read(KEY) || 'null'); } catch (e) { return null; } }
  function save(a) { return write(KEY, JSON.stringify(a)); }
  function apply(a) {
    W.SP_GUEST = a.guest === true;
    var unsafe = { user: a.user, auth_date: Math.floor(a.at / 1000) };
    try { tg.initData = a.initData; tg.initDataUnsafe = unsafe; } catch (e) {}
    if (tg.initData !== a.initData) { // xususiyat yozib bo'lmasa — o'ram obyekt
      var w = Object.create(tg); try { Object.defineProperty(w, 'initData', { value: a.initData }); Object.defineProperty(w, 'initDataUnsafe', { value: unsafe }); } catch (e) {}
      try { W.Telegram.WebApp = w; } catch (e) {}
      tg = w;
    }
  }
  function sess(j) { return { initData: j.initData, user: j.user, refresh: j.refresh, at: Date.now() }; }
  var DEVICE = 'spGuestDevice';
  W.spLogout = function () { remove(KEY); remove(DEVICE); W.location.reload(); };
  W.spGuestExpired = function () {
    var current = load();
    if (!current || current.initData !== tg.initData || !current.guest) { W.location.reload(); return; }
    remove(KEY);
    remove(DEVICE);
    W.location.reload();
  };

  // Never block the browser's main thread on a network refresh.
  var A = load(), refreshPending = false, loginChosen = false;
  function refreshSession(a) {
    if (!a || !a.refresh || refreshPending || loginChosen) return;
    refreshPending = true;
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timeout = controller ? setTimeout(function () { controller.abort(); }, 10000) : null;
    var options = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh: a.refresh }) };
    if (controller) options.signal = controller.signal;
    fetch('/api/auth/refresh', options).then(function (r) { return r.json(); }).then(function (j) {
      var current = load();
      if (loginChosen || !current || current.initData !== a.initData || current.refresh !== a.refresh) return;
      if (j.initData) { save(sess(j)); W.location.reload(); return; }
      if (j.error === 'relogin') {
        remove(KEY);
        if (tg.initData) W.location.reload();
        else setTimeout(startGuest, 0);
      }
    }).catch(function () {}).finally(function () {
      if (timeout) clearTimeout(timeout);
      refreshPending = false;
    });
  }
  function later(a) {
    if (!a.refresh) return;
    setTimeout(function () { refreshSession(a); }, Math.max(60000, 20 * 3600e3 - (Date.now() - a.at)));
  }
  if (A && A.initData && (A.guest || Date.now() - A.at < 23 * 3600e3)) {
    apply(A); later(A);
  }
  // A saved account can refresh while the home page is visible.
  else if (A && A.refresh) refreshSession(A);

  // ---------- kirish ekrani
  var starting = false, attempts = 0;
  function startGuest() {
    if (starting || refreshPending || loginChosen || tg.initData) return;
    var old = load();
    if (old && old.initData && (old.guest || Date.now() - old.at < 23 * 3600e3)) { W.location.reload(); return; }
    if (old && old.refresh) { refreshSession(old); return; }
    var key = read(DEVICE);
    if (!/^[a-f0-9]{64}$/.test(key || '')) {
      if (!W.crypto || !W.crypto.getRandomValues) return;
      key = Array.from(W.crypto.getRandomValues(new Uint8Array(32)), function (n) { return n.toString(16).padStart(2, '0'); }).join('');
      write(DEVICE, key);
    }
    starting = true;
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timeout = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
    var opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceKey: key }) };
    if (controller) opts.signal = controller.signal;
    fetch('/api/auth/guest', opts).then(function (r) { return r.json(); }).then(function (j) {
      if (loginChosen) return;
      var current = load();
      if (current && current.initData && !current.guest && Date.now() - current.at < 23 * 3600e3) {
        W.location.reload(); return;
      }
      if (j.error === 'linked' && read(DEVICE) === key) { remove(DEVICE); throw new Error('linked'); }
      if (!j.guest || !j.initData || !j.user) throw new Error('guest');
      if (read(DEVICE) && read(DEVICE) !== key) throw new Error('device changed');
      var a = sess(j); a.guest = true;
      if (save(a)) W.location.reload();
      else apply(a);
    }).catch(function () {
      if (++attempts < 5) setTimeout(startGuest, Math.min(15000, 1000 * Math.pow(2, attempts)));
    }).finally(function () { if (timeout) clearTimeout(timeout); starting = false; });
  }
  if (!A || !A.refresh) startGuest();
  W.addEventListener('online', function () { attempts = 0; startGuest(); });

  function screen() {
    if (!document.body || document.getElementById('spLogin')) return;
    var loginHeaders = function () {
      var h = { 'Content-Type': 'application/json' };
      if (W.SP_GUEST && tg.initData) h['x-sp-guest'] = tg.initData;
      return h;
    };
    var css = document.createElement('style');
    css.textContent = '#spLogin{visibility:visible!important;position:fixed;inset:0;z-index:2147483600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;box-sizing:border-box;color:#fff;font-family:system-ui,Roboto,sans-serif;text-align:center;background:radial-gradient(circle at 50% 20%,#3a1a7a,#140a33 70%)}' +
      '#spLogin .lg{width:120px;height:120px;border-radius:28px;background:#f3bb86;display:grid;grid-template-columns:repeat(4,1fr);overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.5)}#spLogin .lg i{display:block}#spLogin .lg i:nth-child(odd){background:#7b2f13}' +
      '#spLogin h1{margin:6px 0 0;font-size:30px;font-weight:900}#spLogin p{margin:0;max-width:340px;color:#d9d2ff;font-size:16px;line-height:1.45}' +
      '#spLogin button{width:100%;max-width:340px;border:0;border-radius:16px;padding:16px;font:800 18px system-ui;color:#fff;background:linear-gradient(180deg,#38b0e8,#1d8bd1);box-shadow:0 4px 0 #0f5b8c}#spLogin button:disabled{opacity:.6}#spLogin button.g{display:flex;align-items:center;justify-content:center;white-space:nowrap;background:#fff;color:#1f1f1f;box-shadow:0 4px 0 #b9b2e6}' +
      '#spLogin input{width:100%;box-sizing:border-box;border:1px solid #5b52c0;background:#1a1450;color:#fff;border-radius:14px;padding:14px;font-size:16px;margin-top:8px}' +
      '#spLogin #spLgClose{width:auto;margin:0;background:#2b2475}#spLogin .st{min-height:44px;font-size:15px;color:#ffe08a;max-width:340px}#spLogin a{color:#9fd6ff;font-size:14px;word-break:break-all}#spLogin .lng{font-size:15px;color:#b9b2e6}#spLogin .lng span{padding:6px;cursor:pointer;text-decoration:underline}#spLogin .lng span.on{color:#fff;font-weight:800;text-decoration:none}';
    document.head.appendChild(css);
    var el = document.createElement('div'); el.id = 'spLogin';
    var sq = ''; for (var i = 0; i < 16; i++) sq += '<i style="' + ((Math.floor(i / 4) + i) % 2 ? 'background:#7b2f13' : 'background:#f3bb86') + '"></i>';
    el.innerHTML = '<button id="spLgClose" type="button">← Qaytish</button><div class="lg" style="grid-template-columns:repeat(4,1fr)">' + sq + '</div><h1>ShashkaPRO</h1><p>Rus shashkasi: onlayn o‘yinlar, turnirlar, masalalar va AI bilan o‘yin.</p>' +
      '<button id="spLgG" class="g" style="display:none"><svg width="22" height="22" viewBox="0 0 48 48" style="vertical-align:-5px;margin-right:10px"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.7 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>Google orqali kirish</button>' +
      '<button id="spLgBtn">✈️ Telegram orqali kirish</button><button id="spLgP" style="background:#2b2475;box-shadow:0 4px 0 #160f4a">🔑 Login va parol bilan</button><div id="spLgF" style="display:none;width:100%;max-width:340px"><input id="spLgL" autocomplete="username" placeholder="Login"><input id="spLgW" type="password" autocomplete="current-password" placeholder="Parol"><button id="spLgPg" style="margin-top:6px">Kirish</button></div><div class="st" id="spLgSt">Telegram yoki Google hisobingiz bilan kiring — tangalar, reyting va natijalar saqlanadi.</div>' +
      '<div class="lng" data-noi18n="1"><span data-l="uz">O‘zbekcha</span> · <span data-l="ru">Русский</span> · <span data-l="en">English</span> · <span data-l="tr">Türkçe</span> · <span data-l="kk">Қазақша</span> · <span data-l="ky">Кыргызча</span> · <span data-l="tg">Тоҷикӣ</span></div>';
    document.documentElement.appendChild(el);
    var btn = el.querySelector('#spLgBtn'), gb = el.querySelector('#spLgG'), st = el.querySelector('#spLgSt'), poll = null;
    el.querySelector('#spLgClose').onclick = function () { clearInterval(poll); el.remove(); css.remove(); loginChosen = false; startGuest(); };
    Array.prototype.forEach.call(el.querySelectorAll('.lng [data-l]'), function (s) {
      if (s.getAttribute('data-l') === (W.SP_LANG || 'uz')) s.className = 'on';
      s.onclick = function () { if (W.spSetLang) W.spSetLang(s.getAttribute('data-l')); };
    });
    var isApp = !!(W.Capacitor && W.Capacitor.isNativePlatform && W.Capacitor.isNativePlatform());
    fetch('/api/auth/config').then(function (r) { return r.json(); }).then(function (c) { if (c.google) gb.style.display = ''; else st.textContent = 'Telegram’dagi hisobingiz bilan kirasiz — tangalar, reyting va natijalar saqlanadi.'; }).catch(function () {});
    function waitFor(j, b, seenMsg) { // kirish tasdiqlanishini kutish (Telegram boti yoki Google sahifasi)
      b.disabled = false; b.textContent = '🔄 Qaytadan';
      if (poll) clearInterval(poll);
      var t0 = Date.now();
      var checking = false;
      poll = setInterval(function () {
        if (checking) return;
        if (Date.now() - t0 > (j.ttl || 600000)) { clearInterval(poll); st.textContent = '⌛ Vaqt tugadi. Qaytadan bosing.'; return; }
        checking = true;
        fetch('/api/auth/poll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: j.code }) }).then(function (r) { return r.json(); }).then(function (p) {
          if (!el.isConnected) return;
          if (p.initData) { clearInterval(poll); save(sess(p)); st.textContent = '✅ Xush kelibsiz, ' + (p.user.first_name || '') + '!'; setTimeout(function () { W.location.reload(); }, 400); }
          else if (p.error === 'expired') { clearInterval(poll); st.textContent = '⌛ Vaqt tugadi. Qaytadan bosing.'; }
          else if (p.seen && seenMsg) st.innerHTML = seenMsg;
        }).catch(function () {}).finally(function () { checking = false; });
      }, 2000);
    }
    gb.onclick = function () {
      loginChosen = true;
      gb.disabled = true; st.textContent = '⏳ Google ochilmoqda…';
      fetch('/api/auth/gstart', { method: 'POST', headers: loginHeaders(), body: JSON.stringify({ app: isApp }) }).then(function (r) { return r.json(); }).then(function (j) {
        if (!el.isConnected) return;
        if (!j.url) throw new Error(j.error || 'xato');
        if (!isApp) { W.location.href = j.url; return; } // saytda: shu oynada Google, so'ng o'yinga qaytadi
        st.innerHTML = '🌐 Brauzerda Google hisobingizni tanlang, so‘ng <b>shu ilovaga qayting</b> — o‘yin o‘zi ochiladi.';
        W.location.href = j.url; // ilovada tashqi brauzerda ochiladi
        waitFor(j, gb, null); gb.innerHTML = '🔄 Google orqali qaytadan';
      }).catch(function (e) { gb.disabled = false; st.textContent = '⚠️ ' + (e && e.message && e.message !== 'xato' ? e.message : 'Server bilan aloqa yo‘q. Birozdan keyin qayta urinib ko‘ring.'); });
    };
    var pb = el.querySelector('#spLgP'), pf = el.querySelector('#spLgF');
    pb.onclick = function () { pf.style.display = ''; pb.style.display = 'none'; st.textContent = 'Login va parolni ilovadagi Profil → «Parol o‘rnating» bo‘limida yaratasiz.'; el.querySelector('#spLgL').focus(); };
    el.querySelector('#spLgPg').onclick = function () {
      var b = this, l = el.querySelector('#spLgL').value.trim(), w = el.querySelector('#spLgW').value;
      if (!l || !w) { st.textContent = 'Login va parolni kiriting'; return; }
      loginChosen = true;
      b.disabled = true; st.textContent = '⏳';
      fetch('/api/auth/pass', { method: 'POST', headers: loginHeaders(), body: JSON.stringify({ login: l, password: w }) }).then(function (r) { return r.json(); }).then(function (j) {
        if (!el.isConnected) return;
        b.disabled = false;
        if (!j.initData) { st.textContent = '⚠️ ' + (j.error || 'Xato'); return; }
        save(sess(j)); st.textContent = '✅ Xush kelibsiz, ' + (j.user.first_name || '') + '!'; setTimeout(function () { W.location.reload(); }, 400);
      }).catch(function () { b.disabled = false; st.textContent = '⚠️ Server bilan aloqa yo‘q'; });
    };
    el.querySelector('#spLgW').onkeydown = function (e) { if (e.key === 'Enter') el.querySelector('#spLgPg').click(); };
    btn.onclick = function () {
      loginChosen = true;
      btn.disabled = true; st.textContent = '⏳ Tayyorlanmoqda…';
      fetch('/api/auth/start', { method: 'POST', headers: loginHeaders() }).then(function (r) { return r.json(); }).then(function (j) {
        if (!el.isConnected) return;
        if (!j.code) throw new Error(j.error || 'xato');
        st.innerHTML = '📲 Telegram ochildi. Botda <b>«✅ Ha, kiraman»</b> tugmasini bosing va shu yerga qayting.<br><a href="' + j.link + '" target="_blank" rel="noopener">Telegram ochilmadimi? Shu yerni bosing</a>';
        try { W.location.href = j.tg; } catch (e) {}
        setTimeout(function () { if (!document.hidden) try { W.open(j.link, '_blank'); } catch (e) {} }, 1200);
        waitFor(j, btn, '👆 Botda <b>«✅ Ha, kiraman»</b> tugmasini bosing…');
      }).catch(function () { btn.disabled = false; st.textContent = '⚠️ Server bilan aloqa yo‘q. Birozdan keyin qayta urinib ko‘ring.'; });
    };
  }
  W.spOpenLogin = screen;
})();
