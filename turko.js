/* turko.js — turnir ichi (Arena #taP va Swiss #tvP): «Fon» tanlash oynasi (#tkF) va jamoalar tablosi (#taKo / #tvKo).
   Fon: localStorage spTurFon — app (bosh sahifadagidek, standart) | oq | qora | f0..fN | own | eski mavzular; ranglar theme.js fonPal dan. O'z rasmi: fonview.js spFonPick.
   Tablo: ikki jamoa — rasm va hisob, uchta va undan ko'p — ro'yxat; bosilsa a'zolari, qo'shilish yoki so'rov, kapitanga so'rovlar (lbClubJoin tid bilan: qabul qilinsa turnirga ham yoziladi). */
;(function () {
  if (window.spTurKo) return;
  var KEY = 'spTurFon', COLS = ['#a87a22', '#3d5bbf', '#1e7d5e', '#9a3f63', '#7a4bb3', '#a2422b'], op = '', opT = '', mem = '';
  function g(i) { return document.getElementById(i); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function S() { return (window.__lb && window.__lb.S) || {}; }
  function send(m) { if (window.__lb) window.__lb.send(m); }
  function me() { return String((S().me || {}).uid || ''); }
  function F() { return window.spFon; }
  function page() { var a = g('taP'), b = g('tvP'); return a && a.classList.contains('on') ? a : b && b.classList.contains('on') ? b : null; }
  function tur() { var id = String(window.__tvCur || ''); return (S().tournaments || []).filter(function (t) { return String(t.id) === id; })[0]; }

  // ---------- fon
  function read() { var k = mem; try { k = localStorage.getItem(KEY) || k; } catch (e) {} if (!k) { try { var o = localStorage.getItem('sp_arena_theme_v1'); k = o === 'dark' ? 'qora' : o === 'light' ? 'oq' : ''; } catch (e) {} } return k || 'app'; }
  function rgbOf(h) { var m = /^#([0-9a-f]{6})$/i.exec(h || ''); if (!m) { var r = /(\d+)\D+(\d+)\D+(\d+)/.exec(h || ''); return r ? [+r[1], +r[2], +r[3]] : [24, 24, 52]; } var n = parseInt(m[1], 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function pick() {   // { css, p, k }
    var k = read(), T = F() ? F().T : null; if (!T) return null;
    if (k === 'own' && !T.own) k = 'app';
    if (k === 'app') { k = F().cur(); var lm = window.spThemeMode ? window.spThemeMode() : ''; if ((lm === 'light' || (lm === 'auto' && window.Telegram && Telegram.WebApp && Telegram.WebApp.colorScheme === 'light')) && !(T[k] || {}).p) k = 'oq'; }
    if (k === 'oq') return { k: k, css: '#eef0f6', p: F().pal([238, 240, 246]) };
    if (k === 'qora') return { k: k, css: '#111318', p: F().pal([24, 26, 33]) };
    var t = T[k] || T.w; return { k: k, css: F().css(t), p: t.p || F().pal(rgbOf(t.bg2)) };
  }
  function apply(P) {
    var f = pick(); if (!P || !f) return; var p = f.p, key = f.k + '|' + p.card + '|' + f.css.length; if (P.__tf === key) return; P.__tf = key;
    var s = P.style, set = function (n, v) { s.setProperty(n, v); }, A = function (k, o) { return 'rgba(' + p[k] + ',' + o + ')'; }, R = function (k) { return 'rgb(' + p[k] + ')'; };
    P.setAttribute('data-tf', f.k); if (P.id === 'taP') P.setAttribute('data-arena-theme', p.lt ? 'light' : 'dark'); P.setAttribute('data-tl', p.lt ? '1' : '0');
    s.setProperty('background', f.css, 'important'); s.setProperty('background-color', R('bar'), 'important'); s.setProperty('background-size', 'cover', 'important'); s.setProperty('background-position', 'center', 'important'); s.setProperty('color', R('ink'), 'important');
    set('--at-bg', R('bar')); set('--at-card', A('card', .95)); set('--at-alt', R('card')); set('--at-ink', R('ink')); set('--at-muted', R('mute')); set('--at-line', A('mute', .28)); set('--at-soft', R('sub')); set('--at-me', R('sub')); set('--at-accent', R('acc')); set('--tk-bar', R('bar')); set('--tk-gold', p.lt ? '#8a4b00' : '#ffcf6e');
  }
  function save(k) { mem = k; try { localStorage.setItem(KEY, k); } catch (e) {} var P = page(); if (P) { P.__tf = ''; apply(P); } drawFon(); }
  function openFon() { var P = page(); if (!P || !F()) return; var o = g('tkF'); if (o) o.remove(); o = document.createElement('div'); o.id = 'tkF'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Fon tanlash'); P.appendChild(o); drawFon(1); }
  function drawFon(first) {
    var o = g('tkF'); if (!o) return; var T = F().T, k = read(), y = first ? 0 : (o.querySelector('.tkG') || {}).scrollTop || 0, i;
    var c = function (id, st, n, inn) { return '<button type="button" data-tk="bg" data-k="' + id + '" aria-pressed="' + (k === id) + '"><i style="' + E(st) + '">' + (inn || '') + '</i><span>' + E(n) + '</span></button>'; }, im = function (x) { return 'background:url(' + x + ') center/cover'; };
    var cu = T[F().cur()] || T.w, h = c('app', cu.th ? im(cu.th) : 'background:' + F().css(cu), 'Bosh sahifadagidek') + (T.own ? c('own', im(T.own.src), 'O‘z rasmim') : '<button type="button" data-tk="own"><i style="background:var(--at-soft)">+</i><span>O‘z rasmim</span></button>') + c('oq', 'background:#eef0f6', 'Oq') + c('qora', 'background:#111318', 'Qora');
    for (i = 0; i < F().n; i++) h += c('f' + i, im(T['f' + i].th), T['f' + i].name);
    ['w', 'e', 'a', 'b', 'c'].forEach(function (x) { if (T[x]) h += c(x, 'background:' + F().css(T[x]), T[x].name); });
    o.innerHTML = '<div class="tkD" data-tk="fx"></div><div class="tkS"><div class="tkH"><b>Turnir foni</b><button type="button" data-tk="own">' + (T.own ? 'Rasmni almashtirish' : 'Rasm yuklash') + '</button><button type="button" class="x" data-tk="fx" aria-label="Yopish">✕</button></div><div class="tkG">' + h + '</div></div>';
    o.querySelector('.tkG').scrollTop = y;
  }

  // ---------- jamoalar tablosi
  function ab(n) { return String(n || '').replace(/^[^\p{L}\p{N}]+/u, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return Array.from(x)[0]; }).join('').toUpperCase() || '?'; }
  function plain(n) { return String(n || '').replace(/^🤖\s*/, ''); }
  function num(n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function logo(c, k) { return '<span class="tkL' + (k || '') + '" style="background:' + c.cc + '">' + E(ab(c.name)) + (c.hasImg ? '<img src="/api/clubav/' + encodeURIComponent(c.id) + '?v=' + (c.iv || 0) + '" alt="" onerror="this.remove()">' : '') + '</span>'; }
  function info(id) { var o = S().clubOne; return o && o.id === id ? o : (S().clubs || []).filter(function (c) { return c.id === id; })[0] || {}; }
  function html(t) {
    if (opT !== t.id) { opT = t.id; op = ''; }
    var C = (t.clubs || []).map(function (c, i) { return Object.assign({}, c, { cc: /^#[0-9a-f]{6}$/i.test(c.col || '') ? c.col : COLS[i % 6] }); }); if (C.length < 1 || t.flag) return '';
    if (C.length === 2 && C[0].cc === C[1].cc) C[1].cc = COLS[(COLS.indexOf(C[0].cc) + 2) % 6];
    var ps = t.players || [], mine = ps.filter(function (p) { return String(p.uid) === me(); })[0], fin = t.status === 'finished', lead = t.lead || 5, mc = mine ? mine.cid : '', h;
    var coin = function (c) { var x = ((t.pay || {}).grp || []).filter(function (x) { return (x.name || x.r) === c.name; })[0]; return x ? ' · ' + num(x.amt) + ' tanga' : ''; };
    var ask = function (c) { var n = info(c.id).pendN || (info(c.id).pend || []).length; return n && info(c.id).isAdmin ? '<em>' + n + ' so‘rov</em>' : ''; };
    h = '<div class="tkT"><div class="tkC">Jamoalar jangi · hisobga eng yaxshi ' + lead + ' kishi</div>';
    if (C.length === 2) {
      var A = C.slice().sort(function (a, b) { var I = t.clubIds || []; return I.indexOf(a.id) - I.indexOf(b.id); }), side = function (c) { return '<button type="button" class="tkV' + (c.id === mc ? ' me' : '') + '" data-tk="team" data-id="' + E(c.id) + '" aria-expanded="' + (op === c.id) + '">' + logo(c, ' b') + '<b>' + E(plain(c.name)) + '</b><small>' + c.players + ' kishi · kuchi ' + num(c.rsum) + coin(c) + '</small>' + ask(c) + '</button>'; }, z = A[0].score + A[1].score;
      h += '<div class="tkQ"><div class="tkW">' + side(A[0]) + '<div class="tkN">' + A[0].score + ' : ' + A[1].score + '</div>' + side(A[1]) + '</div><div class="tkB" role="img" aria-label="Hisob ' + A[0].score + ' ga ' + A[1].score + '"><span style="flex:' + (z ? A[0].score : 1) + ';background:' + A[0].cc + '"></span><span style="flex:' + (z ? A[1].score : 1) + ';background:' + A[1].cc + '"></span></div></div>';
      A.forEach(function (c) { if (op === c.id) h += pane(t, c, mine, lead, fin); });
    } else {
      var mx = Math.max.apply(null, C.map(function (c) { return c.score; }).concat(1));
      C.forEach(function (c, i) { var b = (c.top || [])[0]; h += '<button type="button" class="tkR' + (c.id === mc ? ' me' : '') + '" data-tk="team" data-id="' + E(c.id) + '" aria-expanded="' + (op === c.id) + '"><span class="i">' + (i + 1) + '</span>' + logo(c) + '<span class="n"><b>' + E(plain(c.name)) + '</b><small>' + c.players + ' kishi' + (b && b.score ? ' · ' + E(plain(b.name)) + ' ' + b.score : ' · kuchi ' + num(c.rsum)) + coin(c) + '</small><u><s style="width:' + Math.round(c.score / mx * 100) + '%;background:' + c.cc + '"></s></u></span>' + ask(c) + '<strong>' + c.score + '</strong></button>' + (op === c.id ? pane(t, c, mine, lead, fin) : ''); });
    }
    return h + '</div>';
  }
  function pane(t, c, mine, lead, fin) {
    var L = (t.players || []).filter(function (p) { return p.cid === c.id; }).sort(function (a, b) { return (b.score || 0) - (a.score || 0); }), q = info(c.id), h = '<div class="tkP">';
    h += L.slice(0, 40).map(function (p, i) { return (i === lead ? '<div class="tkC">Hozircha hisobga kirmaydi</div>' : '') + '<div class="tkM' + (String(p.uid) === me() ? ' me' : '') + '"><span class="i">' + (i + 1) + '</span><span class="tkL" style="background:' + c.cc + '">' + E(ab(p.name).charAt(0)) + (/^\d+$/.test(String(p.uid)) ? '<img src="/api/av/' + encodeURIComponent(p.uid) + '" alt="" onerror="this.remove()">' : '') + '</span><span class="n"><b>' + E(plain(p.name)) + '</b><small>' + (p.elo || '') + (p.withdrawn ? ' · pauzada' : '') + '</small></span><strong>' + (p.score || 0) + '</strong></div>'; }).join('') || '<div class="tkC">Bu jamoadan hali hech kim yozilmagan</div>';
    if (q.isAdmin && (q.pend || []).length) h += '<div class="tkC">Qo‘shilish so‘rovlari</div>' + q.pend.map(function (p) { return '<div class="tkM"><span class="n"><b>' + E(p.name) + '</b><small>' + (p.elo || '') + (p.reg ? ' · ' + E(p.reg) : '') + '</small></span><button type="button" data-tk="no" data-id="' + E(c.id) + '" data-u="' + E(p.uid) + '">Rad</button><button type="button" class="tkg" data-tk="yes" data-id="' + E(c.id) + '" data-u="' + E(p.uid) + '">Qabul</button></div>'; }).join('');
    var B = function (a, n, cl) { return '<button type="button" class="' + (cl || '') + '" data-tk="' + a + '" data-id="' + E(c.id) + '">' + n + '</button>'; }, b = '';
    if (!fin && !t.ending && c.id !== 'cbots') {
      if (mine && !mine.withdrawn) b = mine.cid === c.id ? '<div class="tkC">Siz shu jamoa uchun yozilgansiz</div>' : '<div class="tkC">Siz bu turnirda boshqa jamoa uchun yozilgansiz</div>';
      else if (q.joined) b = B('in', 'Shu jamoa uchun qatnashish', 'tkg');
      else if (q.requested) b = B('undo', 'So‘rov yuborildi · bekor qilish');
      else if (q.id) b = B('join', q.open === false ? 'So‘rov yuborish' : 'Jamoaga qo‘shilish', 'tkg') + '<div class="tkC">' + (q.open === false ? 'Kapitan qabul qilgach, turnirga ham yozilasiz.' : 'Jamoaga kirasiz va turnirga ham yozilasiz.') + '</div>';
    }
    return h + '<div class="tkF">' + b + (c.id !== 'cbots' ? B('pg', 'Jamoa sahifasi') : '') + '</div></div>';
  }
  function box(P) { var ar = P.id === 'taP', id = ar ? 'taKo' : 'tvKo', e = g(id), par = ar ? g('taSc') : g('tvBody'); if (!e && par) { e = document.createElement('div'); e.id = id; var ch = g(ar ? 'taChW' : 'tvChW'); par.insertBefore(e, ch ? ch.nextSibling : par.firstChild); } return e; }
  function draw() { var P = page(); if (!P) { if (op) { op = ''; send({ type: 'lbClubView', cid: '' }); } return; } apply(P); var t = tur(), e = box(P); if (!e) return; var h = t ? html(t) : ''; if (e.__h !== h) { e.__h = h; e.innerHTML = h; } }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-tk]'); if (!b || !page() || !page().contains(b)) return; var a = b.getAttribute('data-tk'), id = b.getAttribute('data-id'), u = b.getAttribute('data-u'), t = tur(); if (!/^(bg|own|fx|team|in|join|undo|yes|no|pg|fon)$/.test(a)) return;
    e.preventDefault(); e.stopPropagation();
    if (a === 'fon') return openFon();
    if (a === 'fx') { var o = g('tkF'); if (o) o.remove(); return; }
    if (a === 'bg') return save(b.getAttribute('data-k'));
    if (a === 'own') { if (window.spFonPick) window.spFonPick(function () { save('own'); }); return; }
    if (a === 'team') { op = op === id ? '' : id; send({ type: 'lbClubView', cid: op }); }
    else if (a === 'in') send({ type: 'lbTJoin', tid: t.id, cid: id });
    else if (a === 'join') { b.disabled = true; send({ type: 'lbClubJoin', cid: id, tid: t.id }); }
    else if (a === 'undo') send({ type: 'lbClubLeave', cid: id });
    else if (a === 'yes') send({ type: 'lbClubAccept', cid: id, uid: u });
    else if (a === 'no') send({ type: 'lbClubReject', cid: id, uid: u });
    else if (a === 'pg') { if (page().id === 'taP') window.taClose(); else window.tvClose(); if (window.spJamoa) window.spJamoa.open(id); return; }
    draw();
  }, true);

  var X = function (s) { return s.split(',').map(function (x) { return 'html body #taP ' + x + ',html body div#tvP#tvP#tvP ' + x; }).join(','); }, V = 'html body div#tvP#tvP#tvP[data-tf] ', R = 'html body #taP[data-tf] ';
  var st = document.createElement('style'); st.id = 'turKoCss';
  st.textContent = X('.tkT') + '{margin:8px 10px 10px;border-radius:12px;overflow:hidden;background:var(--at-card);color:var(--at-ink);border:1px solid var(--at-line);font-size:15px;line-height:1.3}' + X('.tkT *') + '{box-sizing:border-box}' +
    X('.tkC') + '{padding:9px 12px;color:var(--at-muted);font-size:13px;font-weight:500}' + X('.tkT button,#tkF button') + '{font:inherit!important;min-height:44px!important;margin:0!important;border:0!important;border-radius:10px!important;padding:8px 12px!important;background:var(--at-soft)!important;color:var(--at-ink)!important;box-shadow:none!important;text-shadow:none!important;text-transform:none!important;letter-spacing:0!important;cursor:pointer}' + X('.tkT button.tkg') + '{background:#4a8222!important;color:#fff!important;font-weight:700!important}' +
    X('.tkQ') + '{padding:12px 10px 14px;border-top:1px solid var(--at-line);background-color:var(--at-alt);background-image:conic-gradient(var(--at-soft) 25%,transparent 0 50%,var(--at-soft) 0 75%,transparent 0);background-size:44px 44px}' + X('.tkW') + '{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:6px}' +
    X('.tkW button.tkV') + '{width:100%;min-width:0;height:100%;padding:10px 6px!important;background:var(--at-alt)!important;border:2px solid var(--at-line)!important;text-align:center;display:flex!important;flex-direction:column;align-items:center;justify-content:flex-start!important}' + X('.tkW button.tkV.me') + '{border-color:#7fb847!important}' + X('.tkW button.tkV[aria-expanded=true]') + '{background:var(--at-soft)!important}' +
    X('.tkV b') + '{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-weight:700}' + X('.tkV small') + '{display:block;margin-top:3px;color:var(--at-muted);font-size:12.5px;font-weight:500}' + X('.tkT em') + '{font-style:normal;display:inline-block;background:#b33430;color:#fff;border-radius:8px;padding:2px 8px;font-size:12px;font-weight:600;margin-top:5px;flex:none}' +
    X('.tkN') + '{background:var(--at-alt);border-radius:12px;padding:8px 9px;font-size:26px;font-weight:800;color:var(--tk-gold);white-space:nowrap}' + X('.tkB') + '{display:flex;gap:3px;height:9px;border-radius:5px;overflow:hidden;margin-top:12px}' +
    X('.tkL') + '{position:relative;overflow:hidden;width:42px;height:42px;border-radius:10px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:14px;flex:none}' + X('.tkL.b') + '{width:62px;height:62px;border-radius:13px;margin:0 auto 7px;font-size:20px}' + X('.tkL img') + '{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
    X('.tkT button.tkR') + '{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border-radius:0!important;border-top:1px solid var(--at-line)!important;background:none!important;padding:10px 12px!important}' + X('.tkT button.tkR.me,.tkM.me') + '{background:var(--at-me)!important}' +
    X('.tkT .i') + '{width:16px;color:var(--at-muted);font-size:14px;flex:none}' + X('.tkT .n') + '{flex:1;min-width:0}' + X('.tkT .n b') + '{display:block;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--at-ink)}' + X('.tkT .n small') + '{display:block;color:var(--at-muted);font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' + X('.tkT strong') + '{font-size:20px;color:var(--tk-gold);font-weight:800}' +
    X('.tkR u') + '{display:block;height:5px;border-radius:3px;background:var(--at-soft);margin-top:6px;text-decoration:none;overflow:hidden}' + X('.tkR s') + '{display:block;height:5px;border-radius:3px}' +
    X('.tkP') + '{border-top:1px solid var(--at-line);background:var(--at-alt)}' + X('.tkM') + '{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--at-line)}' + X('.tkP .tkF') + '{padding:12px;display:grid;gap:8px}' + X('.tkP .tkF .tkC') + '{padding:0}' +
    '#tkF{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;justify-content:flex-end}#tkF .tkD{position:absolute;inset:0;background:rgba(0,0,0,.35)}#tkF .tkS{position:relative;background:var(--tk-bar);color:var(--at-ink);border-radius:16px 16px 0 0;max-height:62%;display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom,0px)}#tkF .tkH{display:flex;align-items:center;gap:8px;padding:10px 12px}#tkF .tkH b{flex:1;min-width:0;font-size:17px}#tkF .tkH .x{width:44px;padding:0!important}#tkF .tkG{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:max-content;align-content:start;gap:12px 8px;padding:4px 12px 16px}' +
    X('#tkF .tkG button') + '{display:block!important;height:auto!important;padding:0!important;background:none!important;min-width:0;text-align:center}#tkF .tkG i{display:flex;align-items:center;justify-content:center;height:96px;border-radius:10px;font-style:normal;font-size:26px;box-shadow:inset 0 0 0 1px rgba(128,128,128,.5)}#tkF .tkG button[aria-pressed=true] i{box-shadow:0 0 0 3px #7fb847}#tkF .tkG span{display:block;font-size:12px;line-height:1.25;padding-top:5px;overflow-wrap:anywhere}' +
    // chat qatori: tepada, pastga silliq ochiladi
    X('.tkCh') + '{display:flex!important;align-items:center;gap:10px;width:100%!important;min-height:48px!important;margin:0!important;padding:9px 14px!important;border:0!important;border-bottom:1px solid var(--at-line)!important;border-radius:0!important;background:var(--at-card)!important;color:var(--at-ink)!important;box-shadow:none!important;font:600 15px/1.3 inherit;font-size:15px!important;font-weight:600!important;text-align:left;cursor:pointer}' + X('.tkCh>span') + '{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' + X('.tkCh small') + '{color:var(--at-muted);font-size:13px;font-weight:500;margin-left:6px}' + X('.tkCh em') + '{font-style:normal;background:#b33430;color:#fff;border-radius:9px;padding:1px 7px;font-size:12px}' + X('.tkCh svg') + '{flex:none;transition:transform .25s}' + X('.tkCh[aria-expanded=true] svg.v') + '{transform:rotate(180deg)}' +
    '.tkCw{display:grid;grid-template-rows:0fr;transition:grid-template-rows .28s ease}.tkCw.on{grid-template-rows:1fr}.tkCw>div{min-height:0;overflow:hidden;visibility:hidden;transition:visibility .28s}.tkCw.on>div{visibility:visible}@media(prefers-reduced-motion:reduce){.tkCw,.tkCw>div{transition:none}}' +
    X('button.tkFb') + '{width:auto!important;min-width:44px;height:36px;min-height:36px!important;padding:0 11px!important;border:0!important;border-radius:9px!important;background:var(--at-soft)!important;color:var(--at-ink)!important;font-size:14px!important;font-weight:600!important;box-shadow:none!important;flex:none}' +
    // Arena: fon rasmi atrofida ko'rinadi
    R + '.taSc{background:transparent!important}' + R + '.taTop{background:var(--tk-bar)!important}' + R + '#taRows{margin:0 10px;border-radius:12px;border:1px solid var(--at-line)}' + R + '.taBar{margin:0 10px 8px;border-radius:12px;border:1px solid var(--at-line)}' + R + '.taScC{background:var(--at-card)!important}' + R + '.taEm{color:var(--at-muted)}' +
    // Swiss
    V + '.tvHead{background:var(--tk-bar)!important;border-bottom:1px solid var(--at-line)!important}' + V + '.tvTit b,' + V + '.tvSh{color:var(--at-ink)!important}' + V + '.tvTit small,' + V + '.tvEmpty,' + V + '.tvSh span{color:var(--at-muted)!important}' + V + '.tvIc,' + V + '.tvChip{background:var(--at-soft)!important;color:var(--at-ink)!important}' + V + '.tvSec:not(#tvPodium){background:var(--at-card)!important;color:var(--at-ink)}' +
    V + '.swT{color:var(--at-ink)}' + V + '.swR,' + V + '.swR:nth-child(even){background:var(--at-card);border-top-color:var(--at-line)}' + V + '.swR.me{background:var(--at-me)}' + V + '.swK,' + V + '.swN small,' + V + '.swS small,' + V + '.swH,' + V + '.swL small{color:var(--at-muted)}' + V + '.swN b,' + V + '.swS b,' + V + '.swL b{color:var(--at-ink)}' + V + '.swC.m.m{background:var(--at-soft)!important;color:var(--at-muted)!important}' + V + '.swRd button.swx,' + V + '.swRd button:not(.on){background:var(--at-soft)!important;color:var(--at-ink)!important}' + V + '.swA,' + V + '.swB{background:var(--at-card);border-color:var(--at-line);color:var(--at-ink)}' +
    V + '#tvTabs button{color:var(--at-ink)!important;border-color:var(--at-line)!important;background:var(--at-card)!important}' + V + '#tvTabs button.on{background:var(--at-soft)!important;color:var(--at-ink)!important;border-color:var(--at-accent)!important}' + V + '.lzBar{background:var(--at-card)!important;color:var(--at-ink)!important}' + V + '.lzPn{color:var(--at-muted)!important}' + V + '#tvTxt{background:var(--at-alt)!important;color:var(--at-ink)!important;border:1px solid var(--at-line)!important}' + V + '#tvMsgs .cb{background:var(--at-soft)!important;color:var(--at-ink)!important}' + V + '#tvMsgs .ct,' + V + '#tvMsgs .ctm{color:var(--at-ink)!important}' +
    'html body div#tvP#tvP#tvP[data-tl="1"] #tvMsgs .ch b{color:#5b2a9d!important}' +
    'html body div#tvP#tvP#tvP[data-tl="1"] .swC.w{background:#d6f2df!important;color:#0f5b2c!important}html body div#tvP#tvP#tvP[data-tl="1"] .swC.d{background:#fdf0c4!important;color:#7a4b00!important}html body div#tvP#tvP#tvP[data-tl="1"] .swC.l{background:#fbdde2!important;color:#8f1d30!important}html body div#tvP#tvP#tvP[data-tl="1"] .swC.g{background:#dbe7ff!important;color:#173c9b!important}';
  document.head.appendChild(st);
  setInterval(draw, 500);
  window.spTurKo = { draw: draw, fon: openFon, last: function (t) { var c = (t.chat || []).filter(function (x) { return !x.sys; }), m = c[c.length - 1]; return m ? plain(m.name) + ': ' + m.text : 'Hali xabar yo‘q'; },
    chat: function (o, n) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg><span>Turnir chati<small>' + E(o) + '</small></span>' + (n ? '<em>' + n + '</em>' : '') + '<svg class="v" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'; } };
})();
