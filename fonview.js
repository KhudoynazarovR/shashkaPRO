// fonview.js — «Fon va doska»: bosh sahifadagi karta (#fvC), tanlash oynasi (#fvO: Tayyor / Fon / Doska / Toshlar) va «O‘z rasmim» tahriri (#fvE).
// Fonlar va ranglar: theme.js (window.spFon), doskalar: skin.js (window.spSkin), toshlar: /api/shop, hisobga saqlash: fon.js (/api/fon).
(function () {
  if (window.__spFonView) return; window.__spFonView = 1;
  var F = function () { return window.spFon; }, K = function () { return window.spSkin; };
  // tayyor juftliklar: [fon, doska nomi]
  var SETS = [['f0', 'Yong‘oq'], ['f19', 'Eman'], ['f14', 'Oq marmar'], ['f21', 'Feruza'], ['f3', 'Yashil'], ['f20', 'Binafsha'], ['f13', 'Yong‘oq'], ['f5', 'Yong‘oq och'], ['f16', 'Ko‘k marmar'], ['f15', 'Tungi'], ['f11', 'Tosh'], ['f7', 'Qizil daraxt'], ['f26', 'Binafsha'], ['f28', 'Shisha'], ['f12', 'Metall'], ['f23', 'Yong‘oq och'], ['f9', 'Zarang']];
  // bosh sahifa kartasi: fonlar va doskalar alohida qatorda
  var HF = ['e', 'f18', 'f0', 'f19', 'f14', 'f21', 'f3', 'f20', 'f13'], HB = ['Yog‘och', 'Lidraughts', 'Yong‘oq', 'Eman', 'Yashil', 'Ko‘k marmar', 'Oq marmar', 'Feruza', 'Binafsha'];
  var MEN = { b: [1, 3, 7, 10, 12, 14, 17, 21, 30], w: [33, 42, 44, 49, 51, 53, 56, 60, 62] }, shop = null, O = null;
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function idata() { try { return (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || ''; } catch (e) { return ''; } }
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function bi(name) { var B = K().boards, i; for (i = B.length - 1; i >= 0; i--) if (B[i][0] === name && /url\(/.test(B[i][1])) return i; return 0; }   // teksturalilari ro'yxat oxirida
  function board(i) { var B = K().boards; return B[i] || B[0]; }
  function pal(k) { var t = F().T[k]; return t && t.p ? t.p : { card: '43,41,38', ink: '243,242,238', mute: '201,197,188', acc: '216,203,187', bar: '31,30,27', sub: '74,71,66', lt: false }; }
  function vars(el, k) { var p = pal(k); ['card', 'ink', 'mute', 'acc', 'bar', 'sub'].forEach(function (n) { el.style.setProperty('--f-' + n, p[n]); }); }
  function img(c, id) { id = id === undefined ? window.spEqId : id; return id && id !== '-' ? '/api/shop/img?id=' + encodeURIComponent(id) + '&k=' + c : '/pieces/lidraughts/' + c + 'M.svg'; }
  function brd(i, mini, pid) {   // 8×8 (mini — 4×4) doska
    var B = board(i), n = mini ? 4 : 8, h = '', M = mini ? { b: [1, 3], w: [12, 14] } : MEN;
    for (var q = 0; q < n * n; q++) { var d = ((q / n | 0) + q % n) % 2, m = M.b.indexOf(q) >= 0 ? 'b' : M.w.indexOf(q) >= 0 ? 'w' : ''; h += '<i style="background:' + esc(d ? B[2] : B[1]) + '">' + (m ? '<img alt="" src="' + esc(img(m, pid)) + '">' : '') + '</i>'; }
    return '<div class="fvB" style="grid-template-columns:repeat(' + n + ',1fr)">' + h + '</div>';
  }
  function locked(i) { return !!(board(i)[3] && window.rcIsPremium && !window.rcIsPremium()); }
  function sync(o) { if (!idata() || window.SP_GUEST) return; fetch('/api/fon', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-init-data': idata() }, body: JSON.stringify(o) }).catch(function () {}); }
  function setFon(k) { if (window.spBgOff) window.spBgOff(); F().set(k); var r = get('rcBg'); if (!r || r === 'c' || r === 'app') put('rcBg', 'app'); }
  function use(k, b, quiet) { var o = {}; if (k) { setFon(k); o.k = k; if (k === 'own') o.a = F().T.own.avg; } if (b != null) { K().set(b); o.b = b; } if (!quiet) sync(o); draw(1); }

  var st = document.createElement('style');
  st.textContent = '.fvB{display:grid;width:100%;aspect-ratio:1;overflow:hidden}.fvB i{display:block;position:relative;min-width:0;min-height:0;aspect-ratio:1}.fvB img{position:absolute;inset:5%;width:90%;height:90%;object-fit:contain}' +
    '#lbPanel #hzHero #fvC{order:4!important;grid-column:1/-1!important;flex:0 0 100%;width:100%;min-width:0;box-sizing:border-box;margin:0 0 10px;border-radius:12px;overflow:hidden;background:var(--spCard,rgba(32,28,60,.9));border:1px solid var(--spLine,rgba(255,255,255,.14));color:var(--spInk,var(--cp-text,#fff))}' +
    '#fvC .h{display:flex;align-items:center;padding:3px 4px 2px 12px;font-size:15px;font-weight:700}#fvC .h a{margin-left:auto;padding:10px 6px;font-size:13px;font-weight:600;color:var(--spAccT,var(--cp-muted,#d8cbbb));cursor:pointer}#fvC .h u{width:32px;text-align:center;text-decoration:none;padding:9px 0;color:var(--cp-muted,#b7a895);font-weight:400;cursor:pointer}' +
    '#fvC .m{display:flex}#fvC .m .l{width:38%;max-width:156px;flex:none}#fvC .m .r{flex:1;min-width:0;padding:3px 12px 0 13px;display:flex;flex-direction:column}#fvC small{font-size:12px;color:var(--cp-muted,#a8a49c)}#fvC strong{font-size:20px;line-height:1.2;margin-top:2px;overflow-wrap:anywhere}#fvC .m span{font-size:13px;color:var(--cp-muted,#c9c5bc);margin-top:3px}' +
    '#fvC button{font-family:inherit;margin-top:auto;height:42px;border:0;border-radius:9px;background:rgba(127,127,127,.26);color:inherit;font-size:14px;font-weight:700;cursor:pointer}#fvC .s{display:flex;gap:5px;padding:10px 8px}#fvC .s i{flex:1;aspect-ratio:1;border-radius:8px;position:relative;cursor:pointer;background-size:cover;background-position:center;box-shadow:inset 0 0 0 1px rgba(128,128,128,.5)}#fvC .s i.on{box-shadow:0 0 0 2.5px #81b64c}#fvC .s i u{position:absolute;inset:23%;border-radius:2px}' +
    '#fvO,#fvE{position:fixed;inset:0;z-index:2147483120;display:flex;flex-direction:column;background:rgb(var(--f-card));color:rgb(var(--f-ink));overflow:hidden}#fvO *,#fvE *{box-sizing:border-box}#fvO .fvw,#fvE .fvw{width:100%;max-width:560px;margin:0 auto}' +
    '.fvT{flex:none;background:rgb(var(--f-bar));padding-top:calc(var(--tg-content-safe-area-inset-top,0px) + env(safe-area-inset-top,0px))}.fvT .fvw{display:flex;align-items:center;height:50px;font-size:18px;font-weight:700}.fvT button{width:50px;height:50px;border:0;background:none;color:inherit;font-size:28px;line-height:1;cursor:pointer}' +
    '#fvO .fvpv{flex:none;padding:6px 0;background-size:cover;background-position:center}#fvO .fvpl{height:28px;display:flex;align-items:center;gap:8px;padding:0 10px;font-size:13px;font-weight:600;background:rgba(var(--f-card),.78)}#fvO .fvpl s{width:21px;height:21px;border-radius:5px;background:#5d8a2f;color:#fff;text-decoration:none;display:grid;place-items:center;font-size:12px}#fvO .fvpl em{margin-left:auto;font-style:normal;font-weight:700}#fvO .fvbw{width:min(60vw,33vh,300px);margin:0 auto}' +
    '#fvO .fvtb{flex:none;background:rgb(var(--f-bar))}#fvO .fvtb .fvw{display:flex}#fvO .fvtb button{flex:1;height:44px;border:0;border-bottom:3px solid transparent;background:none;color:rgb(var(--f-mute));font-size:14px;font-weight:600;font-family:inherit;cursor:pointer}#fvO .fvtb .on{color:rgb(var(--f-ink));border-color:#81b64c}' +
    '#fvO .fvg{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}#fvO .fvg .fvw{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 7px;padding:12px 10px 16px}#fvO .fvg h5{grid-column:1/-1;margin:4px 0 -2px;font-size:13px;font-weight:600;color:rgb(var(--f-mute))}#fvO .fvc{min-width:0;text-align:center;font-size:11.5px;font-weight:600;line-height:1.2;cursor:pointer}#fvO .fvx{border-radius:8px;overflow:hidden;margin-bottom:5px;background-size:cover;background-position:center;box-shadow:inset 0 0 0 1px rgba(128,128,128,.45);position:relative}#fvO .on .fvx{box-shadow:0 0 0 3px #81b64c}#fvO .fvp{aspect-ratio:3/4;display:flex;align-items:center;justify-content:center}#fvO .fvq{aspect-ratio:1}#fvO .fvc em{position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.66);color:#ffd27a;font-style:normal;font-size:10.5px;padding:2px 0}' +
    '.fvG{flex:none;padding:9px 10px calc(10px + env(safe-area-inset-bottom,0px));background:rgb(var(--f-bar))}.fvG button{height:50px;width:100%;border:0;border-radius:10px;background:#5d8f2c;color:#fff;font-size:17px;font-weight:700;font-family:inherit;cursor:pointer}' +
    '#fvE{background:#111}#fvE .fvar{flex:1;position:relative;overflow:hidden;touch-action:none;min-height:0}#fvE .fvar>img{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;user-select:none;-webkit-user-drag:none}#fvE .fvdm{position:absolute;inset:0;background:#000;pointer-events:none}#fvE .fvbv{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);pointer-events:none;max-width:480px;margin:auto}#fvE .fvpn{flex:none;background:#262522;color:#f3f2ee;padding:8px 14px calc(12px + env(safe-area-inset-bottom,0px))}#fvE label{display:flex;align-items:center;gap:12px;height:40px;font-size:14px;font-weight:600}#fvE label span{width:96px}#fvE input[type=range]{flex:1;min-width:0;accent-color:#81b64c;height:28px}#fvE .fvbt{display:flex;gap:9px;margin-top:6px}#fvE .fvbt button{flex:1;height:50px;border:0;border-radius:10px;background:#4a4742;color:#fff;font-size:15px;font-weight:700;font-family:inherit;cursor:pointer}#fvE .fvbt .go{flex:1.5;background:#5d8f2c;font-size:17px}#fvE p{margin:10px 0 0;font-size:12.5px;text-align:center;color:#c9c5bc}#fvE .fvT{background:#1f1e1b;color:#f3f2ee}';
  // eski bosh sahifada (homepro.js yo'q) shu karta uslubi
  if (window.SP_ESKI) st.textContent += '#lbPanel #hzHero #fvC{order:3!important}#fvC .h{padding:2px 12px 0}#fvC .fvR{padding:0 0 8px 12px}#fvC .fvL{display:flex;align-items:center;gap:8px}#fvC .fvL small{flex:none;width:42px;font-weight:600}#fvC .fvL .s{flex:1;min-width:0;display:flex;gap:8px;padding:4px 12px 4px 4px;overflow-x:auto;scrollbar-width:none}#fvC .fvL .s::-webkit-scrollbar{display:none}#fvC .fvL .s i{flex:none;width:40px;height:40px;aspect-ratio:auto}#fvC .ow{display:flex;align-items:center;justify-content:center;background:rgba(127,127,127,.3)}';
  document.head.appendChild(st);
  var PIC = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg>';
  function curB() { var b = K().board(); return b < 0 ? 0 : b; }

  // ---- bosh sahifa kartasi: doim turadi (onlayn ro'yxatdan keyin); Menyu → Mavzu ichida ham bor
  function drop() { var c = $('fvC'); if (c) c.remove(); }
  function draw(force) {
    var h = $('hzHero'); if (!h || !F() || !K()) return drop();
    var c = $('fvC'); if (!c) { c = document.createElement('div'); c.id = 'fvC'; c.setAttribute('data-nott', '1'); c.onclick = tap; }
    var k = F().cur(), b = curB(), key = k + '|' + b + '|' + (window.spEqId || ''); if (force || c.__k !== key) {
      c.__k = key; var B = board(b);
      c.innerHTML = '<div class="h"><span>Fon va doska</span><a data-a="all">Hammasi</a></div><div class="fvR"><div class="fvL"><small>Fon</small><div class="s"><i data-a="own" class="ow' + (k === 'own' ? ' on' : '') + '" role="button" aria-label="O‘z rasmim">' + PIC + '</i>' +
        HF.map(function (n) { var t = F().T[n]; return '<i data-f="' + n + '" role="button" aria-label="' + esc(t.name) + '" class="' + (n === k ? 'on' : '') + '" style="background:' + (t.th ? 'url(' + t.th + ') center/cover' : esc(F().css(t)).replace(/"/g, '&quot;')) + '"></i>'; }).join('') + '</div></div><div class="fvL"><small>Doska</small><div class="s">' +
        HB.map(function (n) { var j = n === 'Yog‘och' ? 0 : bi(n), q = board(j), l = q[4] || q[1], d = q[5] || q[2]; return '<i data-b="' + j + '" role="button" aria-label="' + esc(n) + '" class="' + (j === b ? 'on' : '') + '" style="background:conic-gradient(' + d + ' 25%,' + l + ' 0 50%,' + d + ' 0 75%,' + l + ' 0) 0 0/50% 50%"></i>'; }).join('') + '</div></div></div>';
    }
    var g = $('gvR'); if (c.parentNode !== h) h.appendChild(c); if (g && g.compareDocumentPosition(c) & 2) h.appendChild(c);   // guruh qatoridan keyin
  }
  function tap(e) {
    e.stopPropagation(); var t = e.target.closest('[data-a],[data-f],[data-b]'); if (!t) return open();
    var a = t.getAttribute('data-a');
    if (a === 'own') return pick(); if (a === 'all') return open(); if (t.hasAttribute('data-f')) use(t.getAttribute('data-f')); else use(null, +t.getAttribute('data-b'));
  }

  // ---- tanlash oynasi
  function open(tab) {
    if (!F() || !K()) return; close(); var S = O = { k: F().cur(), b: curB(), p: window.spEqId || '', p0: window.spEqId || '', t: tab || 0 };
    var o = document.createElement('div'); o.id = 'fvO'; o.setAttribute('data-nott', '1');
    o.innerHTML = '<div class="fvT"><div class="fvw"><button data-c="1" aria-label="Orqaga">‹</button><span>Fon va doska</span></div></div><div class="fvpv"></div><div class="fvtb"><div class="fvw">' + ['Tayyor', 'Fon', 'Doska', 'Toshlar'].map(function (x, i) { return '<button data-t="' + i + '">' + x + '</button>'; }).join('') + '</div></div><div class="fvg"><div class="fvw"></div></div><div class="fvG"><div class="fvw"><button data-go="1">Qo‘yish</button></div></div>';
    document.body.appendChild(o); o.onclick = click; paint(1);
    if (!shop) fetch('/api/shop', { headers: { 'x-init-data': idata() } }).then(function (r) { return r.json(); }).then(function (d) { if (!d || d.error) throw 0; shop = (d.list || []).filter(function (x) { return x.free || x.def || d.admin || (d.owned || []).indexOf(x.id) >= 0; }); if (O === S && S.t === 3) paint(1); }).catch(function () { shop = null; if (O === S) { S.pe = 1; if (S.t === 3) paint(1); } });
    try { var W = Telegram.WebApp; if (W.BackButton && W.isVersionAtLeast('6.1')) { S.bb = !W.BackButton.isVisible; if (S.bb) { W.BackButton.onClick(close); W.BackButton.show(); } } } catch (e) {}
  }
  function close() { var o = $('fvO'); if (!o) return; o.remove(); try { if (O && O.bb) { Telegram.WebApp.BackButton.offClick(close); Telegram.WebApp.BackButton.hide(); } } catch (e) {} O = null; }
  function cell(attr, on, cls, style, inner, name) { return '<div class="fvc' + (on ? ' on' : '') + '" ' + attr + '><div class="fvx fv' + cls + '" style="' + style + '">' + (inner || '') + '</div><span>' + esc(name) + '</span></div>'; }
  function paint(list) {
    var o = $('fvO'), S = O; if (!o || !S) return; vars(o, S.k); var T = F().T, t = T[S.k];
    var pv = o.querySelector('.fvpv'); pv.style.background = F().css(t); pv.innerHTML = '<div class="fvpl"><s style="background:#4f7f9b">D</s><span>Do‘stingiz</span><em>2:41</em></div><div class="fvbw">' + brd(S.b, 0, S.p) + '</div><div class="fvpl"><s>S</s><span>Siz</span><em>2:58</em></div>';
    [].forEach.call(o.querySelectorAll('[data-t]'), function (b, i) { b.className = i === S.t ? 'on' : ''; }); if (!list) { mark(); return; }
    var own = '<div class="fvc' + (S.k === 'own' ? ' on' : '') + '" data-own="1"><div class="fvx fvp" style="' + (T.own ? 'background-image:url(' + T.own.src + ')' : 'background:rgb(var(--f-sub))') + '">' + (T.own ? '' : PIC) + '</div><span>O‘z rasmim</span></div>', h = '', g = o.querySelector('.fvg');
    var bg = function (k) { return 'background-image:url(' + T[k].th + ')'; }, i;
    if (S.t === 0) h = own + SETS.map(function (s) { var b = bi(s[1]); return cell('data-k="' + s[0] + '" data-b="' + b + '"', 0, 'p', bg(s[0]), brd(b, 1, ''), T[s[0]].name); }).join('');
    if (S.t === 1) { h = own; for (i = 0; i < F().n; i++) h += cell('data-k="f' + i + '"', 0, 'p', bg('f' + i), '', T['f' + i].name); h += '<h5>Oldingi mavzular</h5>' + ['w', 'e', 'a', 'b', 'c'].map(function (k) { return cell('data-k="' + k + '"', 0, 'p', 'background:' + esc(F().css(T[k])).replace(/"/g, '&quot;'), '', T[k].name); }).join('') + cell('data-m="d"', 0, 'p', 'background:linear-gradient(180deg,#f6f7fb,#dfe3ee)', '', 'Kunduzgi') + cell('data-m="auto"', 0, 'p', 'background:linear-gradient(135deg,#f6f7fb 0 50%,#1c1854 50%)', '', 'Avto') + (window.spBgPicker ? cell('data-old="1"', 0, 'p', 'background:conic-gradient(#f44,#fd4,#4d4,#4df,#44f,#f4f,#f44)', '', 'Boshqa fonlar') : ''); }
    if (S.t === 2) { var B = K().boards, idx = B.map(function (_, i) { return i; }).sort(function (a, b) { return (/url\(/.test(B[b][1]) ? 1 : 0) - (/url\(/.test(B[a][1]) ? 1 : 0) || a - b; }); h = idx.map(function (i) { return cell('data-b="' + i + '"', 0, 'q', '', brd(i, 1, '') + (B[i][3] ? '<em>Premium</em>' : ''), B[i][0]); }).join(''); }
    if (S.t === 3) h = !shop ? '<h5>' + (S.pe ? 'Toshlar yuklanmadi' : 'Yuklanmoqda…') + '</h5>' : shop.length ? shop.map(function (x) { return cell('data-p="' + esc(x.id) + '"', 0, 'q', 'background:rgb(var(--f-sub));display:flex;align-items:center;padding:5px', '<img alt="" style="width:50%" src="' + esc(img('w', x.id)) + '"><img alt="" style="width:50%" src="' + esc(img('b', x.id)) + '">', x.name); }).join('') : '<h5>Do‘konda tosh yo‘q</h5>';
    g.firstChild.innerHTML = h; if (list !== 2) g.scrollTop = 0; mark();
  }
  function mark() {
    var S = O, o = $('fvO'), light = window.spThemeMode ? window.spThemeMode() : '';
    [].forEach.call(o.querySelectorAll('.fvg .fvc'), function (c) {
      var k = c.getAttribute('data-k'), b = c.getAttribute('data-b'), p = c.getAttribute('data-p'), m = c.getAttribute('data-m'), on = false;
      if (S.t === 0 || S.t === 1) on = c.hasAttribute('data-own') ? S.k === 'own' : m ? (S.m ? S.m === m : (m === 'd' ? 'light' : 'auto') === light && !(F().T[S.k] || {}).p) : k === S.k && (b == null || +b === S.b);
      if (S.t === 2) on = +b === S.b; if (S.t === 3) on = p === S.p; c.classList.toggle('on', on);
    });
  }
  function click(e) {
    var S = O, t = e.target.closest('[data-c],[data-t],[data-go],.fvc'); if (!t || !S) return;
    if (t.hasAttribute('data-c')) return close();
    if (t.hasAttribute('data-t')) { S.t = +t.getAttribute('data-t'); return paint(1); }
    if (t.hasAttribute('data-go')) return apply();
    if (t.hasAttribute('data-own')) { if (F().T.own && S.k !== 'own') { S.k = 'own'; S.m = ''; return paint(); } return pick(); }
    if (t.hasAttribute('data-old')) { close(); return window.spBgPicker(); }
    var b = t.getAttribute('data-b'), k = t.getAttribute('data-k'), p = t.getAttribute('data-p'), m = t.getAttribute('data-m');
    if (b != null && locked(+b)) { if (window.premGo) window.premGo(); else alert('Bu doska faqat Premium uchun'); return; }
    if (m) { S.m = m; if (F().T[S.k].p) S.k = 'w'; } if (k) { S.k = k; if (F().T[k].p) S.m = ''; } if (b != null) S.b = +b; if (p) S.p = p; paint();
  }
  function apply() {
    var S = O; if (!S) return; var kf = S.k !== F().cur(), bf = S.b !== curB();
    if (S.p && S.p !== S.p0) fetch('/api/shop/equip', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-init-data': idata() }, body: JSON.stringify({ id: S.p }) }).then(function (r) { return r.json(); }).then(function (r) { if (r && r.ok) { window.spEqId = S.p; if (window.spSetEquippedPieces) window.spSetEquippedPieces(S.p); K().refresh(); draw(1); } }).catch(function () {});
    use(kf || get('spBg') ? S.k : null, bf ? S.b : null, !kf && !bf); if (S.m) F().set(S.m); close();
  }

  // ---- «O‘z rasmim»: surish, kattalashtirish, qoramtirlik; natija telefon ekrani nisbatida kesiladi
  var onOwn = null;   // turnirdan chaqirilsa: rasm saqlanadi, bosh sahifa foni o'zgarmaydi
  function pick(cb) {
    onOwn = typeof cb === 'function' ? cb : null;
    var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.cssText = 'position:fixed;left:-100px;opacity:0'; document.body.appendChild(i);
    i.onchange = function () { var f = i.files && i.files[0]; i.remove(); if (!f) return; var u = URL.createObjectURL(f), m = new Image(); m.onload = function () { edit(m, u); }; m.onerror = function () { URL.revokeObjectURL(u); alert('Bu rasm ochilmadi, boshqasini tanlang'); }; m.src = u; }; i.click();
  }
  function edit(m, url) {
    var old = $('fvE'); if (old) old.remove(); var o = document.createElement('div'); o.id = 'fvE'; o.setAttribute('data-nott', '1');
    o.innerHTML = '<div class="fvT"><div class="fvw"><button data-x="1" aria-label="Orqaga">‹</button><span>O‘z rasmim</span></div></div><div class="fvar"><div class="fvdm"></div><div class="fvbv">' + brd(O ? O.b : curB(), 0, O ? O.p : undefined) + '</div></div><div class="fvpn"><div class="fvw"><label><span>Kattalik</span><input type="range" data-z="1" min="100" max="300" value="100"></label><label><span>Qoramtirlik</span><input type="range" data-d="1" min="0" max="80" value="35"></label><div class="fvbt"><button data-n="1">Boshqa rasm</button><button class="go" data-g="1">Qo‘yish</button></div><p>Rasmni barmoq bilan suring. Uni faqat siz ko‘rasiz.</p></div></div>';
    document.body.appendChild(o); var ar = o.querySelector('.fvar'), dm = o.querySelector('.fvdm'); ar.insertBefore(m, dm); m.removeAttribute('style');
    var iw = m.naturalWidth, ih = m.naturalHeight, z = 1, x = 0, y = 0, d = .35, W, H, bs, P = {}, pz = 0;
    function fit() { W = ar.clientWidth; H = ar.clientHeight; bs = Math.max(W / iw, H / ih); }
    function put1() { var s = bs * z; x = Math.min(0, Math.max(W - iw * s, x)); y = Math.min(0, Math.max(H - ih * s, y)); m.style.width = iw + 'px'; m.style.height = ih + 'px'; m.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; dm.style.opacity = d; }
    function zoom(n, cx, cy) { n = Math.max(1, Math.min(3, n)); var r = n / z; x = cx - (cx - x) * r; y = cy - (cy - y) * r; z = n; o.querySelector('[data-z]').value = z * 100; put1(); }
    fit(); x = (W - iw * bs) / 2; y = (H - ih * bs) / 2; put1();
    function pts() { return Object.keys(P).map(function (k) { return P[k]; }); }
    ar.onpointerdown = function (e) { P[e.pointerId] = [e.clientX, e.clientY]; pz = 0; try { ar.setPointerCapture(e.pointerId); } catch (x1) {} e.preventDefault(); };
    ar.onpointermove = function (e) {
      var q = P[e.pointerId]; if (!q) return; var a = pts();
      if (a.length === 1) { x += e.clientX - q[0]; y += e.clientY - q[1]; P[e.pointerId] = [e.clientX, e.clientY]; put1(); return; }
      P[e.pointerId] = [e.clientX, e.clientY]; a = pts(); var D = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), r = ar.getBoundingClientRect(); if (pz) zoom(z * D / pz, (a[0][0] + a[1][0]) / 2 - r.left, (a[0][1] + a[1][1]) / 2 - r.top); pz = D;
    };
    ar.onpointerup = ar.onpointercancel = function (e) { delete P[e.pointerId]; pz = 0; };
    o.querySelector('[data-z]').oninput = function () { zoom(this.value / 100, W / 2, H / 2); }; o.querySelector('[data-d]').oninput = function () { d = this.value / 100; put1(); };
    function end() { o.remove(); URL.revokeObjectURL(url); }
    o.onclick = function (e) {
      var t = e.target.closest('button'); if (!t) return; if (t.hasAttribute('data-x')) return end(); if (t.hasAttribute('data-n')) { end(); return pick(onOwn); } if (!t.hasAttribute('data-g')) return;
      var s = bs * z, k = Math.min(3, 1440 / H, 900 / W), cv = document.createElement('canvas'), c; cv.width = Math.round(W * k); cv.height = Math.round(H * k); c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
      c.drawImage(m, -x / s, -y / s, W / s, H / s, 0, 0, cv.width, cv.height); c.fillStyle = 'rgba(0,0,0,' + d + ')'; c.fillRect(0, 0, cv.width, cv.height);
      var q = .85, u = cv.toDataURL('image/jpeg', q); while (u.length > 395000 && q > .3) { q -= .1; u = cv.toDataURL('image/jpeg', q); }
      if (u.length > 395000) { var c2 = document.createElement('canvas'); c2.width = cv.width >> 1; c2.height = cv.height >> 1; c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height); u = c2.toDataURL('image/jpeg', .7); }
      var a = document.createElement('canvas'); a.width = a.height = 16; a.getContext('2d').drawImage(cv, 0, 0, 16, 16); var g = a.getContext('2d').getImageData(0, 0, 16, 16).data, v = [0, 0, 0]; for (var i = 0; i < g.length; i += 4) { v[0] += g[i]; v[1] += g[i + 1]; v[2] += g[i + 2]; } v = v.map(function (n) { return Math.round(n / 256); });
      if (!F().own(u, v)) return alert('Rasm saqlanmadi, boshqasini tanlang'); end();
      if (onOwn) { sync({ a: v, img: u.split(',')[1] }); if (F().cur() === 'own') setFon('own'); return onOwn(); }
      var b = O ? O.b : null; close(); if (b != null && b !== curB()) K().set(b); setFon('own'); sync({ k: 'own', a: v, img: u.split(',')[1], b: curB() }); draw(1);
    };
  }

  // ---- boshqa telefonda: bu yerda hali fon tanlanmagan bo'lsa, hisobdagisi qo'yiladi (bir marta tekshiriladi)
  function restore() {
    if (get('spThUser') === '1' || get('spFonChk') || !idata() || window.SP_GUEST) return; var hd = { headers: { 'x-init-data': idata() } };
    fetch('/api/fon', hd).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return; put('spFonChk', '1'); if (!d.k) return; if (d.b != null && K().board() < 0) K().set(d.b);
      if (d.k !== 'own') { if (F().T[d.k]) { setFon(d.k); draw(); } return; }
      if (d.img && d.a) fetch('/api/fon/img', hd).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (!b) return; var f = new FileReader(); f.onload = function () { if (F().own(f.result, d.a)) { setFon('own'); draw(); } }; f.readAsDataURL(b); });
    }).catch(function () {});
  }
  // skin.js boshqa oynalarda kerak bo'lganda yuklanadi — bu yerda bosh sahifa chizilgach
  function skin(cb) { if (K()) return cb && cb(); var q = document.createElement('script'); q.src = '/skin.js?v=3'; q.onload = function () { if (cb) cb(); }; document.head.appendChild(q); }
  window.spFonPick = function (cb) { skin(function () { pick(cb); }); };
  window.spFonOpen = function (t) { skin(function () { open(typeof t === 'number' ? t : 0); }); };
  setTimeout(function () { skin(); }, 1200);
  setTimeout(function () { skin(restore); }, 2500);
  setInterval(function () { var h = $('hzHero'); if (document.hidden || !h || !h.offsetParent) return; draw(); }, 1200);
})();
