/* Browser and Android sessions. The Telegram Mini App keeps its native authentication. */
(function () {
  var KEY = 'spAuth', W = window;
  W.Telegram = W.Telegram || {};
  var tg = W.Telegram.WebApp;
  if (tg && tg.initData) return;
  // «Desktop versiya» o'ramida (deskphone.js) tashqi manzil iframe ichida ochilmaydi (Google rad etadi)
  function go(u) { var t = W; try { if (W.top.__spWrap) t = W.top; } catch (e) {} t.location.href = u; }
  if (!tg) { // telegram-web-app.js yuklanmagan bo'lsa — oddiy almashtiruvchi
    var noop = function () {};
    tg = W.Telegram.WebApp = { initData: '', initDataUnsafe: {}, ready: noop, expand: noop, close: noop, onEvent: noop, offEvent: noop, setHeaderColor: noop, setBackgroundColor: noop, openLink: function (u) { W.open(u, '_blank'); }, openTelegramLink: function (u) { go(u); }, HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop }, BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop }, MainButton: { show: noop, hide: noop, onClick: noop, offClick: noop, setText: noop }, platform: 'web', version: '6.0', colorScheme: 'dark', themeParams: {} };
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

  var WEB_ID = 900000000001;
  // «Kirish» lug‘atda «turnirga qo‘shilish» ma’nosida ham bor, shuning uchun bu yerda alohida
  function kirish() { return ({ ru: 'Войти', en: 'Sign in', tr: 'Giriş', kk: 'Кіру', ky: 'Кирүү', tg: 'Даромадан', zh: '登录', ja: 'ログイン' })[W.SP_LANG] || 'Kirish'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var CSS = '#spLogin{visibility:visible!important;position:fixed;inset:0;z-index:2147483600;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;padding:16px 20px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;color:#fff;font-family:system-ui,Roboto,sans-serif;font-size:15px;line-height:1.45;background:radial-gradient(circle at 50% 20%,#3a1a7a,#140a33 70%)}' +
    '#spLogin .bx{width:100%;max-width:400px;margin:auto}' +
    '#spLogin .lg{width:72px;height:72px;margin:0 auto;border-radius:18px;display:grid;grid-template-columns:repeat(4,1fr);overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.4)}#spLogin .lg i{display:block}' +
    '#spLogin h1{margin:8px 0 0;font-size:24px;font-weight:900;text-align:center}#spLogin h2{margin:16px 0 0;font-size:21px;font-weight:800}#spLogin p{margin:8px 0 0;color:#d9d2ff}' +
    '#spLogin button{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:50px;margin:10px 0 0;border:0;border-radius:14px;padding:8px 12px;box-sizing:border-box;font:700 16px system-ui,Roboto,sans-serif;color:#fff;background:#5b46d8;cursor:pointer}#spLogin button:disabled{opacity:.6}#spLogin button:focus-visible,#spLogin input:focus-visible{outline:2px solid #a9d8ff;outline-offset:2px}' +
    '#spLogin button.g{background:#fff;color:#1f1f1f}#spLogin button.t{background:#1d7fbd}#spLogin button.d{background:#2b2475}#spLogin button.m{background:transparent;border:1px solid #7d70e0}#spLogin button.l{min-height:44px;margin-top:2px;background:transparent;color:#a9d8ff;font-size:14px}#spLogin button.b{width:auto;min-height:44px;margin:0;background:#2b2475;font-size:14px}' +
    '#spLogin .tb{display:flex;margin-top:14px;padding:4px;border-radius:14px;background:#2b2475}#spLogin .tb button{flex:1;min-width:0;min-height:44px;margin:0;font-size:15px;background:transparent}#spLogin .tb button[aria-pressed=true]{background:#5b46d8}' +
    '#spLogin label{display:block;margin-top:10px;font-size:13px;color:#d9d2ff}#spLogin input{width:100%;height:48px;box-sizing:border-box;margin-top:4px;border:1px solid #5b52c0;border-radius:14px;padding:0 14px;background:#1a1450;color:#fff;font-size:16px}' +
    '#spLogin .or{margin-top:12px;text-align:center;font-size:13px;color:#b9b2e6}#spLogin .sm{text-align:center;font-size:13px}#spLogin .st{min-height:21px;margin-top:8px;font-size:14px;color:#ffe08a}#spLogin .st.er{color:#ffb3b3}#spLogin .st a{color:#9fd6ff}' +
    '#spLogin .lng{margin-top:12px;text-align:center;font-size:14px;line-height:2.1;color:#b9b2e6}#spLogin .lng span{padding:6px 4px;cursor:pointer;text-decoration:underline}#spLogin .lng span.on{color:#fff;font-weight:800;text-decoration:none}';
  var GIC = '<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.7 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
  var OFFLINE = 'Server bilan aloqa yo‘q. Birozdan keyin qayta urinib ko‘ring.', EXPIRED = 'Vaqt tugadi. Qaytadan bosing.';

  function screen(view) {
    if (!document.body || document.getElementById('spLogin')) return;
    var css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
    var el = document.createElement('div'); el.id = 'spLogin'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'ShashkaPRO');
    document.documentElement.appendChild(el);
    var isApp = !!(W.Capacitor && W.Capacitor.isNativePlatform && W.Capacitor.isNativePlatform());
    var google = false, poll = null, seq = 0;
    function after(v) { try { if (v) W.sessionStorage.setItem('spAfter', v); else W.sessionStorage.removeItem('spAfter'); } catch (e) {} }
    function $(s) { return el.querySelector(s); }
    function say(t, bad) { var s = $('.st'); if (s) { s.textContent = t; s.className = 'st' + (bad ? ' er' : ''); } }
    function post(url, body, extra) {
      var h = { 'Content-Type': 'application/json' };
      if (W.SP_GUEST && tg.initData) h['x-sp-guest'] = tg.initData;
      for (var k in extra || {}) h[k] = extra[k];
      return fetch(url, { method: 'POST', headers: h, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); });
    }
    function stop() { clearInterval(poll); poll = null; seq++; }
    function close() { stop(); after(null); el.remove(); css.remove(); loginChosen = false; startGuest(); }
    function done(j, fresh) {
      stop();
      if (fresh) write('spFresh', fresh);
      save(sess(j)); say('Xush kelibsiz!');
      setTimeout(function () { W.location.reload(); }, 400);
    }

    var logo = '<div class="lg" aria-hidden="true">';
    for (var i = 0; i < 16; i++) logo += '<i style="background:' + ((Math.floor(i / 4) + i) % 2 ? '#7b2f13' : '#f3bb86') + '"></i>';
    logo += '</div>';
    var st = '<div class="st" aria-live="polite"></div>';
    function btn(c, act, t) { return '<button type="button" class="' + c + '" data-a="' + act + '">' + t + '</button>'; }
    function own(t) { return '<span data-noi18n="1">' + t + '</span>'; }
    function back(to) { return btn('b', to, '← <span>Qaytish</span>'); }
    function gBtn(t) { return google ? btn('g', 'google', GIC + '<span>' + t + '</span>') : ''; }
    function tBtn(t) { return btn('t', 'telegram', '✈️ <span>' + t + '</span>'); }
    function field(id, label, type, auto) { return '<label for="' + id + '">' + label + '</label><input id="' + id + '" type="' + type + '" autocomplete="' + auto + '" autocapitalize="none" spellcheck="false">'; }
    var LANGS = [['uz', 'O‘zbekcha'], ['ru', 'Русский'], ['en', 'English'], ['tr', 'Türkçe'], ['kk', 'Қазақша'], ['ky', 'Кыргызча'], ['tg', 'Тоҷикӣ'], ['zh', '中文'], ['ja', '日本語']];
    function foot() {
      return '<div class="or">hisobsiz</div>' + btn('m', 'close', 'Mehmon bo‘lib davom etish') + '<p class="sm">Reytingsiz. Keyin hisob ochsangiz, natijalaringiz saqlanadi.</p>' +
        '<div class="lng" data-noi18n="1">' + LANGS.map(function (l) { return '<span role="button" tabindex="0" data-l="' + l[0] + '"' + (l[0] === (W.SP_LANG || 'uz') ? ' class="on"' : '') + '>' + l[1] + '</span>'; }).join(' · ') + '</div>';
    }
    function head(up) {
      return back('close') + logo + '<h1 data-noi18n="1">ShashkaPRO</h1><div class="tb"><button type="button" data-a="in" aria-pressed="' + !up + '">' + own(kirish()) + '</button><button type="button" data-a="up" aria-pressed="' + up + '">Ro‘yxatdan o‘tish</button></div>';
    }
    var V = {
      in: function () {
        return head(false) + gBtn('Google orqali kirish') + tBtn('Telegram orqali kirish') + '<div class="or">yoki login bilan</div>' +
          field('spLgL', 'Login', 'text', 'username') + field('spLgW', 'Parol', 'password', 'current-password') + st +
          btn('', 'pass', own(kirish())) + btn('l', 'reset', 'Parolni unutdingizmi?') + foot();
      },
      up: function () {
        return head(true) + gBtn('Google orqali ro‘yxatdan o‘tish') + tBtn('Telegram orqali') + '<div class="or">yoki login yarating</div>' +
          field('spLgL', 'Login (4–20 ta lotin harfi, raqam yoki _)', 'text', 'username') + field('spLgW', 'Parol (kamida 6 ta belgi)', 'password', 'new-password') + st +
          btn('', 'register', 'Hisob ochish') + foot();
      },
      reset: function () {
        return back('in') + '<h2>Parolni tiklash</h2><p>Hisobingizga ulangan usul bilan tasdiqlang, so‘ng yangi parol qo‘yasiz.</p>' + gBtn('Google bilan tasdiqlash') + tBtn('Telegram bilan tasdiqlash') + st;
      },
      name: function () {
        return '<h2>O‘yindagi ismingiz</h2><p>Boshqa o‘yinchilar shu ismni ko‘radi. Gmail manzilingiz ko‘rinmaydi.</p>' + field('spLgN', 'Ism', 'text', 'nickname') + st + btn('', 'name', 'Davom etish');
      },
      link: function () {
        return '<h2>Telegram’da hisobingiz bormi?</h2><p>Ulasangiz, Telegram’dagi tangalar, reyting va natijalar shu yerda ham ochiladi. Bu yerdagi tangalar Telegram hisobiga qo‘shilmaydi.</p>' +
          '<p>Parolni unutsangiz ham, Telegram orqali tiklay olasiz.</p>' + tBtn('Telegram hisobimni ulash') + btn('d', 'close', 'Hozir emas') + st;
      },
      pin: function () {
        return back('in') + '<h2>Kodni kiriting</h2><p>Google sahifasida chiqqan 6 xonali kodni shu yerga yozing.</p>' + field('spLgC', 'Kod', 'text', 'one-time-code') + st + btn('', 'pin', 'Davom etish');
      }
    };
    var cur = null, code = null;
    function show(v) {
      stop(); cur = v;
      if (v !== 'reset' && v !== 'pin') after(null);
      el.innerHTML = '<div class="bx">' + V[v]() + '</div>'; el.scrollTop = 0;
      if (v === 'name') { var n = $('#spLgN'); n.maxLength = 20; n.value = (tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name) || ''; }
      if (v === 'pin') { var c = $('#spLgC'); c.inputMode = 'numeric'; c.maxLength = 6; c.focus(); }
    }
    // Tasdiqlashni kutish (Telegram boti yoki ilovadagi Google sahifasi)
    function waitFor(j) {
      stop(); code = j.code;
      var t0 = Date.now(), busy = false, my = seq;
      poll = setInterval(function () {
        if (busy) return;
        if (Date.now() - t0 > (j.ttl || 600000)) { stop(); say(EXPIRED, true); return; }
        busy = true;
        post('/api/auth/poll', { code: j.code }).then(function (p) {
          if (my !== seq || !el.isConnected) return;
          if (p.initData) done(p, p.fresh ? 'name' : null);
          else if (p.error) { stop(); say(EXPIRED, true); }
          else if (p.pin) show('pin');
        }).catch(function () {}).finally(function () { busy = false; });
      }, 2000);
    }
    function creds(url, b) {
      var l = $('#spLgL').value.trim(), w = $('#spLgW').value;
      if (!l || !w) { say('Login va parolni kiriting', true); return; }
      loginChosen = true; b.disabled = true; say('Kuting…');
      var my = seq;
      post(url, { login: l, password: w }).then(function (j) {
        if (my !== seq || !el.isConnected) return;
        b.disabled = false;
        if (!j.initData) { say(j.error || OFFLINE, true); return; }
        done(j, url === '/api/auth/register' ? 'link' : null);
      }).catch(function () { b.disabled = false; if (my === seq) say(OFFLINE, true); });
    }
    var A = {
      close: close,
      pass: function (b) { creds('/api/auth/pass', b); },
      register: function (b) { creds('/api/auth/register', b); },
      google: function (b) {
        loginChosen = true; b.disabled = true; say('Google ochilmoqda…');
        if (cur === 'reset') after('pass');
        post('/api/auth/gstart', { app: isApp }).then(function (j) {
          if (!el.isConnected) return;
          if (!j.url) throw new Error('gstart');
          if (isApp) { say('Google sahifasida chiqqan kodni eslab qoling va shu ilovaga qayting.'); waitFor(j); b.disabled = false; }
          go(j.url);   // ilovada tashqi brauzerda, saytda shu oynada ochiladi
        }).catch(function () { b.disabled = false; say(OFFLINE, true); });
      },
      telegram: function (b) {
        loginChosen = true; b.disabled = true; say('Tayyorlanmoqda…');
        if (cur === 'reset') after('pass');
        post('/api/auth/start', {}, cur === 'link' ? { 'x-sp-link': '1', 'x-init-data': tg.initData } : null).then(function (j) {
          if (!el.isConnected) return;
          if (!j.code) throw new Error('start');
          b.disabled = false;
          $('.st').className = 'st';
          $('.st').innerHTML = '<span>Telegram ochildi. Botda «✅ Ha, kiraman» tugmasini bosing va shu yerga qayting.</span><br><a href="' + esc(j.link) + '" target="_blank" rel="noopener">Telegram ochilmadimi? Shu yerni bosing</a>';
          waitFor(j);
          try { go(j.tg); } catch (e) {}
          setTimeout(function () { if (!document.hidden) try { W.open(j.link, '_blank'); } catch (e) {} }, 1200);
        }).catch(function () { b.disabled = false; say(OFFLINE, true); });
      },
      name: function (b) {
        var n = $('#spLgN').value.trim();
        if (n.length < 2) { say('Ism juda qisqa', true); return; }
        b.disabled = true;
        post('/api/auth/name', { name: n }, { 'x-init-data': tg.initData }).then(function (j) {
          b.disabled = false;
          if (!j.initData) { say(j.error || OFFLINE, true); return; }
          done(j, 'link');
        }).catch(function () { b.disabled = false; say(OFFLINE, true); });
      },
      pin: function (b) {
        var c = $('#spLgC').value.replace(/\D/g, '');
        if (c.length !== 6) { say('Kod 6 ta raqamdan iborat', true); return; }
        b.disabled = true;
        post('/api/auth/poll', { code: code, pin: c }).then(function (j) {
          b.disabled = false;
          if (j.initData) done(j, j.fresh ? 'name' : null);
          else say(j.bad ? 'Kod noto‘g‘ri' : EXPIRED, true);
        }).catch(function () { b.disabled = false; say(OFFLINE, true); });
      }
    };
    ['in', 'up', 'reset'].forEach(function (v) { A[v] = function () { show(v); }; });
    el.onclick = function (e) {
      var l = e.target.closest('[data-l]'), b = e.target.closest('[data-a]');
      if (l) { if (W.spSetLang) W.spSetLang(l.getAttribute('data-l')); return; }
      if (b && !b.disabled) A[b.getAttribute('data-a')](b);
    };
    el.onkeydown = function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.hasAttribute('data-l')) { e.preventDefault(); e.target.click(); return; }
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      var b = $({ in: '[data-a=pass]', up: '[data-a=register]', name: '[data-a=name]', pin: '[data-a=pin]' }[cur]);
      if (b && !b.disabled) b.click();
    };
    show(view);
    fetch('/api/auth/config').then(function (r) { return r.json(); }).then(function (c) {
      if (!c.google || !el.isConnected) return;
      google = true;
      var t = { in: 'Google orqali kirish', up: 'Google orqali ro‘yxatdan o‘tish', reset: 'Google bilan tasdiqlash' }[cur], x = $('[data-a=telegram]');
      if (t && x && !$('[data-a=google]')) x.insertAdjacentHTML('beforebegin', gBtn(t));   // yozilgan matnni o'chirmaslik uchun qayta chizilmaydi
    }).catch(function () {});
  }
  W.spOpenLogin = function () { screen('in'); };
  W.spLoginWord = kirish;
  W.spIsWebAccount = function () { return !!tg.initData && !W.SP_GUEST && Number(tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) >= WEB_ID; };
  W.spLinkTelegram = function () { screen('link'); };

  // Kirgandan keyin bir marta: ism tanlash / Telegram hisobini ulash / yangi parol
  function afterLogin() {
    if (!tg.initData || W.SP_GUEST) return;
    var fresh = read('spFresh'), after = null;
    try { after = W.sessionStorage.getItem('spAfter'); W.sessionStorage.removeItem('spAfter'); } catch (e) {}
    if (fresh) { remove('spFresh'); if (W.spIsWebAccount()) { screen(fresh === 'name' ? 'name' : 'link'); return; } }
    if (after === 'pass') {
      var sc = document.createElement('script'); sc.src = '/socialview.js?v=1';
      sc.onload = function () { if (W.spSocial) W.spSocial.pass(); };
      document.head.appendChild(sc);
    }
  }
  if (document.readyState === 'complete') afterLogin(); else W.addEventListener('load', afterLogin);
})();
