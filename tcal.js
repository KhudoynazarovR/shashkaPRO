/* tcal.js — 📅 Turnir bo'limidagi «Kalendar» (Yangi · Kalendar · Tugagan): ixcham oylik kalendar, eslatma va ulashish.
   tlist.js chaqiradi: tcalHtml(turnirlar, uid) — ko'rinish, tcalClick(e) — bosishlar, tcalOpen(id) — havola (startapp=cal_<id>).
   Manba: ro'yxatdagi turnirlar, Juftlik turnirlari (spPairCards) va doimiy turnirlar sanalari (server: lbCal → reccal.js). */
;(function () {
  if (window.tcalHtml) return;
  var UZ = 5 * 3600e3, DAY = 864e5, BIG = 1000, REC = [], REM = {}, BELL = false, got = false, askAt = 0, V = null, T0 = [], ME = '', cur = null, last = '';
  var ML = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
  var MS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
  var DN = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
  // sovrin ulushlari (foiz) — lobby.js finishT dagi PZT bilan bir xil
  var PZT = { 3: [50,30,20], 4: [40,28,20,12], 5: [35,25,18,13,9], 6: [30,22,17,13,10,8], 7: [28,20,15,12,10,8,7], 8: [26,19,15,12,10,8,5,5], 9: [24,18,14,11,10,8,6,5,4], 10: [22,17,13,11,9,8,7,5,4,4] };
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function f2(n) { return (n < 10 ? '0' : '') + n; }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function uz(ts) { var d = new Date(ts + UZ); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay(), t: f2(d.getUTCHours()) + ':' + f2(d.getUTCMinutes()), k: d.toISOString().slice(0, 10) }; }
  function clean(n) { return String(n || 'Turnir').replace(/^[^\p{L}\p{N}]+\s*/u, '').replace(/\s*\|\s*\d\d?:\d\d\s*$/, '') || 'Turnir'; }   // «KUN ARENASI | 14:00» → soat baribir yonida
  function kind(g) { return g === 'arena' ? 'Arena' : g === 'swiss' ? 'Swiss' : g === 'mix' ? 'Miks' : g === 'mixArena' ? 'Miks Arena' : ''; }
  function adm() { try { return !!window.__lb.S.me.adm; } catch (e) { return false; } }
  function I(k, f) { return '<svg width="19" height="19" viewBox="0 0 24 24" fill="' + (f ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + { b: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>', s: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>' }[k] + '</svg>'; }
  function events() {
    var now = Date.now(), L = [], made = {};
    T0.forEach(function (t) {
      if (t.rec) made[t.rec + ':' + t.startAt] = 1;
      if (t.status !== 'reg' || !(t.startAt > now)) return;
      var P = (t.players || []).filter(function (p) { return !p.withdrawn; });
      L.push({ k: 't', id: String(t.id), n: clean(t.name), at: t.startAt, tc: t.mix ? '' : t.tc, g: t.mix ? 'Miks' : kind(t.type), p: t.prize || 0, c: P.length, mine: P.some(function (p) { return String(p.uid) === ME; }) });
    });
    try {
      (window.spPairCards ? window.spPairCards() : []).forEach(function (t) {
        if (t.status !== 'reg' || !(t.startAt > now)) return;
        L.push({ k: 'p', id: String(t.id), n: clean(t.name), at: t.startAt, tc: t.tc, g: 'Juftlik 2×2', p: t.prize || 0, mine: (t.teams || []).some(function (p) { return !p.out && (p.players || []).some(function (x) { return String(x.uid) === ME; }); }) });
      });
    } catch (e) {}
    REC.forEach(function (r) { if (r.at > now && !made[r.r + ':' + r.at]) L.push({ k: 'r', id: r.r, n: clean(r.n), at: r.at, tc: r.tc, g: kind(r.g), gk: r.g, p: r.p || 0, w: r.w, u: r.u, f: r.f, pl: r.pl, sk: r.sk }); });
    return L.sort(function (a, b) { return a.at - b.at; });
  }
  function left(at) {
    var m = Math.max(1, Math.floor((at - Date.now()) / 60000)), h = Math.floor(m / 60), d = Math.floor(h / 24);
    return d ? d + ' kun' + (h % 24 ? ' ' + h % 24 + ' soat' : '') : h ? h + ' soat' + (m % 60 ? ' ' + m % 60 + ' daq' : '') : m + ' daq';
  }
  function dayTxt(at) { var a = uz(at), k = Math.round((Date.parse(a.k) - Date.parse(uz(Date.now()).k)) / DAY); return k === 0 ? 'bugun' : k === 1 ? 'ertaga' : a.d + '-' + ML[a.m].toLowerCase(); }
  function bell(e) { return BELL && !e.sk ? '<button type="button" class="ib' + (REM[e.id] ? ' on' : '') + '" data-tc="bell" data-id="' + esc(e.id) + '" aria-pressed="' + !!REM[e.id] + '" aria-label="Eslatma: ' + esc(e.n) + '">' + I('b', REM[e.id]) + '</button>' : ''; }
  // one: aniq kun qatori; aks holda doimiy turnirning hammasi bitta qatorda («Har kuni»)
  function row(e, one) {
    var d = uz(e.at), every = e.k === 'r' && !one && e.w === 7, a = [d.t];
    if (e.p) a.push(num(e.p) + ' tanga'); else if (e.tc && e.tc !== '∞') a.push(e.tc);
    if (e.sk) a = ['O‘tkazib yuborilgan']; else if (e.mine) a.push('<i>yozildingiz</i>'); else if (e.c) a.push(e.c + ' kishi'); else if (e.k === 'r' && !one && e.w === 1) a.push('har ' + DN[d.w]); else if (e.g) a.push(e.g);
    return '<div class="ro' + (e.sk ? ' sk' : '') + '"><button type="button" class="op" data-tc="go" data-k="' + e.k + '" data-id="' + esc(e.id) + '" data-at="' + e.at + '"><span class="dd' + (e.p >= BIG ? ' big' : '') + (every ? ' ev' : '') + '"><b>' + (every ? 'Har' : d.d) + '</b>' + (every ? 'kuni' : MS[d.m]) + '</span><span class="xx"><b>' + esc(e.n) + '</b><small>' + a.join(' · ') + '</small></span></button>' + (e.k === 'r' ? bell(e) : '<span class="ar">›</span>') + '</div>';
  }
  function ask(f) { if (window.lbSend && (f || Date.now() - askAt > 600000)) { askAt = Date.now(); window.lbSend({ type: 'lbCal' }); } }
  window.tcalHtml = function (T, me) {
    T0 = T || []; ME = String(me || ''); ask();
    var N = uz(Date.now()); if (!V) V = { y: N.y, m: N.m, d: 0, all: false };
    var ix = (V.y - N.y) * 12 + V.m - N.m, E = events(), A = E.filter(function (e) { return !e.sk; }), has = {}, g = '', i;
    var inM = function (e) { var d = uz(e.at); return d.y === V.y && d.m === V.m; };
    A.filter(inM).forEach(function (e) { var d = uz(e.at).d; has[d] = Math.max(has[d] || 1, e.p); });
    var first = (new Date(Date.UTC(V.y, V.m, 1)).getUTCDay() + 6) % 7, end = new Date(Date.UTC(V.y, V.m + 1, 0)).getUTCDate();
    var from = ix || V.all ? 1 : Math.max(1, N.d - (N.w + 6) % 7);   // joriy oyda o'tgan haftalar yashirin, «‹» ochadi
    ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].forEach(function (x) { g += '<span>' + x + '</span>'; });
    if (from === 1) for (i = 0; i < first; i++) g += '<u></u>';
    for (i = from; i <= end; i++) {
      var past = !ix && i < N.d, big = has[i] >= BIG;
      g += '<button type="button" data-tc="d" data-d="' + i + '"' + (past ? ' disabled' : '') + ' class="c' + (big ? ' big' : '') + (!ix && i === N.d ? ' n' : '') + (V.d === i ? ' s' : '') + '" aria-label="' + i + '-' + ML[V.m].toLowerCase() + (big ? ', sovrin ' + num(has[i]) : has[i] ? ', turnir bor' : '') + '">' + i + (big ? '<em>' + (has[i] >= 1e5 ? Math.floor(has[i] / 1e3) + 'k' : num(has[i])) + '</em>' : has[i] ? '<i></i>' : '') + '</button>';
    }
    var l = '';
    if (V.d) {
      var D = new Date(Date.UTC(V.y, V.m, V.d)), DL = E.filter(function (e) { return inM(e) && uz(e.at).d === V.d; }).sort(function (a, b) { return b.p - a.p; });
      l = '<b class="h">' + V.d + '-' + ML[V.m].toLowerCase() + ', ' + DN[D.getUTCDay()] + '</b>' + (DL.length ? DL.map(function (e) { return row(e, true); }).join('') : '<div class="z">Bu kunda turnir yo‘q</div>') +
        (adm() ? '<button type="button" class="qq ad" data-tc="new">Shu kunga turnir ochish</button>' : '');
    } else {
      var seen = {}, ML2 = A.filter(function (e) { if (!inM(e)) return false; if (e.k !== 'r') return true; if (seen[e.id]) return false; return seen[e.id] = 1; });
      var rk = function (e) { return e.p >= BIG ? 0 : e.k === 'r' && e.w === 7 ? 2 : 1; };
      ML2.sort(function (a, b) { return rk(a) - rk(b) || a.at - b.at; });
      l = ML2.length ? ML2.map(function (e) { return row(e, false); }).join('') : '<div class="z">' + (got ? 'Hozircha turnir belgilanmagan' : 'Yuklanmoqda…') + '</div>';
    }
    var x = A[0], nx = '';
    if (x) nx = '<div class="nx"><button type="button" class="op" data-tc="go" data-k="' + x.k + '" data-id="' + esc(x.id) + '" data-at="' + x.at + '"><span class="xx"><b>' + esc(x.n) + '</b><small>' + dayTxt(x.at) + ' ' + uz(x.at).t + ' · ' + left(x.at) + '<s> qoldi</s></small></span></button>' +
      (x.k === 'r' && BELL ? '<button type="button" class="qq wh' + (REM[x.id] ? ' on' : '') + '" data-tc="bell" data-id="' + esc(x.id) + '">' + (REM[x.id] ? 'Eslatma yoniq' : 'Eslatib qo‘y') + '</button>' : '<button type="button" class="qq wh" data-tc="go" data-k="' + x.k + '" data-id="' + esc(x.id) + '" data-at="' + x.at + '">' + (x.k === 'r' ? 'Batafsil' : x.mine ? 'Yozildingiz' : 'Qatnashaman') + '</button>') + '</div>';
    sheet();
    return '<div class="tcal">' + nx + '<div class="tw"><div class="bx"><div class="o"><button type="button" class="ib" data-tc="m" data-v="-1" aria-label="Oldingi"' + (ix <= 0 && from === 1 ? ' disabled' : '') + '>‹</button><b>' + ML[V.m] + ' ' + V.y + '</b><button type="button" class="ib" data-tc="m" data-v="1" aria-label="Keyingi oy"' + (ix >= 1 ? ' disabled' : '') + '>›</button></div><div class="k">' + g + '</div></div><div class="bx l">' + l + '</div></div></div>';
  };

  // ---- turnir oynasi: faqat bosilganda pastdan ochiladi ----
  function shares(e) {
    var pc = function (P, L) { return L.map(function (x) { return num(Math.floor(P * x / 100)); }).join(' · '); }, G = Math.floor(e.p * .6);
    if (e.f) return (e.f === 1 ? 'Viloyat ' : 'Klub ') + '<b>' + pc(G, [60, 25, 15]) + '</b><br>O‘yinchi <b>' + pc(e.p - G, [50, 30, 20]) + '</b>';
    return '<b>' + pc(e.p, PZT[e.pl || 3] || PZT[3]) + '</b> tanga';
  }
  function sheet() {
    var S = document.getElementById('tcSh'), e = cur && events().filter(function (x) { return x.k === 'r' && x.id === cur.id && (!cur.at || x.at === cur.at); })[0];
    if (!e) { if (S) S.remove(); last = ''; if (cur && got) cur = null; return; }
    var d = uz(e.at), m = REM[e.id] || '', ln = function (a, b) { return '<div class="ln"><span>' + a + '</span><div>' + b + '</div></div>'; };
    var rb = function (v, a, t) { return '<button type="button" class="rm' + (m === v ? ' on' : '') + '" data-tc="rem" data-v="' + v + '" aria-pressed="' + (m === v) + '"><b>' + a + '</b><small>' + t + '</small></button>'; };
    var h = '<div class="hd"><div><b>' + esc(e.n) + '</b><small>' + (e.w === 7 && !cur.one ? 'Har kuni' : d.d + '-' + ML[d.m].toLowerCase()) + ' ' + d.t + (e.tc && e.gk !== 'mix' ? ' · ' + esc(e.tc) : '') + ' · ' + e.g + (e.u ? ' · ' + e.u + ' daq' : '') + '</small></div><button type="button" class="ib" data-tc="share" aria-label="Ulashish">' + I('s') + '</button><button type="button" class="ib" data-tc="x" aria-label="Yopish">' + I('x') + '</button></div>';
    if (e.sk) h += '<div class="nt">Bu kun o‘tkazib yuborilgan, turnir bo‘lmaydi.</div>';
    else if (BELL) h += '<div class="rs2">' + rb('o', 'Ro‘yxat ochilganda', uz(e.at - 3600e3).t + ' da') + rb('15', '15 daqiqa oldin', uz(e.at - 9e5).t + ' da') + '</div><div class="nt">' + (m ? (e.w === 7 ? 'Bot har kuni shu vaqtda yozadi. ' : 'Bot har safar shu vaqtda yozadi. ') + 'O‘chirish uchun qayta bosing.' : 'Bot qachon eslatsin? Vaqtni tanlang.') + '</div>';
    else h += '<div class="nt">Ro‘yxat ' + uz(e.at - 3600e3).t + ' da ochiladi.</div>';
    if (e.p) h += ln('Sovrin', shares(e));
    if (e.gk === 'arena') h += ln('Ochko', 'Yutsa <b>2</b> · durang <b>1</b> · ketma-ket <b>4</b>'); else if (e.gk === 'swiss') h += ln('Ochko', 'Yutsa <b>2</b> · durang <b>1</b>');
    if (adm()) h += '<div class="rs2 am"><button type="button" class="qq ad" data-tc="ann"' + (e.sk ? ' disabled' : '') + '>Guruhlarga yuborish</button><button type="button" class="qq ad" data-tc="skip">' + (e.sk ? 'Kunni qaytarish' : d.d + '-' + MS[d.m] + ' o‘tkazib yuborish') + '</button></div>';
    if (!S) { S = document.createElement('div'); S.id = 'tcSh'; S.innerHTML = '<div role="dialog" aria-modal="true"></div>'; S.addEventListener('click', function (ev) { if (ev.target === S) { cur = null; sheet(); } else window.tcalClick(ev); }); document.body.appendChild(S); last = ''; }
    S.__e = e; if (h !== last) { last = h; S.firstChild.innerHTML = h; }
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur) { cur = null; sheet(); } });
  function refresh() { if (window.__tlRefresh) window.__tlRefresh(); sheet(); }
  function setRem(id, v) { if (v) REM[id] = v; else delete REM[id]; if (window.lbSend) window.lbSend({ type: 'lbCalRem', id: id, mode: v }); }   // server javobi (lbCal) haqiqiy holatni qaytaradi
  function newOn() {   // admin: formani ochib, tanlangan kun 20:00 ni qo'yadi
    var b = document.getElementById('tlAdd'), D = new Date(Date.UTC(V.y, V.m, V.d, 20) - UZ); if (!b) return; b.click();
    if (D < Date.now() + 9e5) D = new Date(Math.ceil((Date.now() + 36e5) / 36e5) * 36e5);
    var i = document.getElementById('lbTat'); if (i) i.value = D.getFullYear() + '-' + f2(D.getMonth() + 1) + '-' + f2(D.getDate()) + 'T' + f2(D.getHours()) + ':' + f2(D.getMinutes());
  }
  window.tcalClick = function (e) {
    var t = e.target.closest && e.target.closest('[data-tc]'); if (!t) return false;
    var a = t.getAttribute('data-tc'), id = t.getAttribute('data-id'), v = t.getAttribute('data-v'), N = uz(Date.now()), S = document.getElementById('tcSh'), s = S && S.__e;
    if (a === 'd') { var d = +t.getAttribute('data-d'); V.d = V.d === d ? 0 : d; }
    else if (a === 'm') {
      V.d = 0;
      if (+v < 0 && V.y === N.y && V.m === N.m) V.all = true;
      else { V.m += +v; if (V.m > 11) { V.m = 0; V.y++; } if (V.m < 0) { V.m = 11; V.y--; } V.all = false; }
    }
    else if (a === 'go') {
      var k = t.getAttribute('data-k');
      if (k === 'r') cur = { id: id, at: +t.getAttribute('data-at'), one: !!V.d };
      else { if (k === 'p') { if (window.spPairOpen) window.spPairOpen(id); } else if (window.tvOpen) window.tvOpen(id); return true; }
    }
    else if (a === 'bell') setRem(id, REM[id] ? '' : 'o');
    else if (a === 'rem') { if (s) setRem(s.id, REM[s.id] === v ? '' : v); }
    else if (a === 'share') { if (s && window.lbShareCal) { var q = uz(s.at); window.lbShareCal(s.id, s.n + '\n' + q.d + '-' + ML[q.m].toLowerCase() + ', ' + q.t + (s.p ? ' · ' + num(s.p) + ' tanga' : '')); } return true; }
    else if (a === 'ann') { if (s && window.lbSend) window.lbSend({ type: 'lbTAnnList', tid: 'cal:' + s.id + ':' + uz(s.at).k }); cur = null; }
    else if (a === 'skip') { if (s && window.lbSend && confirm(s.sk ? 'Turnir shu kunga qaytarilsinmi?' : uz(s.at).d + '-' + ML[uz(s.at).m].toLowerCase() + ' kuni «' + s.n + '» o‘tkazilmaydi. Davom etasizmi?')) window.lbSend({ type: 'lbRecAct', act: 'skipday', id: s.id, day: uz(s.at).k }); cur = null; }
    else if (a === 'new') { newOn(); return true; }
    else if (a === 'x') cur = null;
    refresh(); return true;
  };
  window.tcCalIn = function (m) { REC = m && Array.isArray(m.list) ? m.list : []; REM = (m && m.rem) || {}; BELL = !!(m && m.bell); got = true; refresh(); };
  // havola: turnir allaqachon ochilgan bo'lsa — o'zi, aks holda kalendardagi oynasi. false — ma'lumot hali kelmagan
  window.tcalOpen = function (id) {
    var t = T0.filter(function (x) { return x.rec === id && (x.status === 'reg' || x.status === 'running'); })[0];
    if (t && window.tvOpen) { window.tvOpen(t.id); return true; }
    if (!got) return false;
    var e = events().filter(function (x) { return x.k === 'r' && x.id === id && !x.sk; })[0]; if (e) { cur = { id: id, at: e.at }; refresh(); } return true;
  };
  var css = document.createElement('style'), K = '!important', B = 'html body #tlList .tcal ', Q = 'html body #tcSh '; css.id = 'tcCss';
  function both(s, r) { return B + s + ',' + Q + s + '{' + r + '}'; }
  css.textContent = B + '{display:flex;flex-direction:column;gap:8px;color:#fff;font-family:inherit}' + both('button', 'font-family:inherit;margin:0;cursor:pointer;box-shadow:none' + K + ';border:0;min-height:0') + both('button:focus-visible', 'outline:3px solid #8fb0ff') + both('small', 'color:#c7cbef;font-size:12px;line-height:16px;font-weight:400') +
    B + '.tw{display:flex;flex-direction:column;gap:8px}' + B + '.bx{background:#141840;border:1px solid #2a2f6b;border-radius:14px;padding:9px 10px;box-sizing:border-box;min-width:0}' +
    B + '.nx{display:flex;align-items:center;gap:8px;border-radius:13px;padding:8px 8px 8px 12px;background:linear-gradient(120deg,#4338ca,#7c3aed)}' + B + '.nx small{color:#e4e0ff}' + B + '.nx small:first-letter{text-transform:uppercase}' + B + '.nx s{text-decoration:none}' +
    B + '.op{flex:1;min-width:0;display:flex;align-items:center;gap:9px;padding:0;background:none' + K + ';color:#fff' + K + ';text-align:left;border-radius:9px}' + B + '.xx{flex:1;min-width:0}' + B + '.xx b,' + B + '.xx small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' + B + '.xx b{font-size:14.5px;line-height:18px}' + B + '.xx i{font-style:normal;color:#4ade80;font-weight:700}' +
    B + '.o{display:flex;align-items:center;margin-bottom:5px}' + B + '.o b{flex:1;text-align:center;font-size:15px}' + B + '.o .ib{height:36px;font-size:20px}' + both('.ib:disabled', 'opacity:.35') +
    both('.ib', 'flex:none;width:42px;height:42px;padding:0;border-radius:10px;background:#2a3180' + K + ';color:#c7cbef' + K + ';display:grid;place-items:center') + both('.ib.on', 'background:#166534' + K + ';color:#bbf7d0' + K) +
    B + '.k{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center;font-size:12px;color:#c7cbef}' +
    B + '.c{height:40px;padding:0;border:2px solid transparent;border-radius:9px;background:#1d2360' + K + ';color:#fff' + K + ';font-size:14px;font-weight:700;line-height:15px;display:flex;flex-direction:column;align-items:center;justify-content:center}' + B + '.c:disabled{background:#171b4a' + K + ';color:#8990cb' + K + ';opacity:1;cursor:default}' + B + '.c i{width:5px;height:5px;border-radius:50%;background:#60a5fa;margin-top:2px}' + B + '.c em{font-style:normal;font-size:9.5px;line-height:10px;font-weight:800;white-space:nowrap}' + B + '.c.big{background:linear-gradient(150deg,#6366f1,#9333ea)' + K + '}' + B + '.c.n{border-color:#fff}' + B + '.c.s{border-color:#4ade80}' +
    B + '.h{display:block;font-size:14px;margin-bottom:7px}' + B + '.ro{display:flex;align-items:center;gap:9px;padding:7px 0;border-top:1px solid #262c66}' + B + '.ro:first-child{border-top:0;padding-top:0}' + B + '.ro:last-child{padding-bottom:0}' + B + '.ro.sk{opacity:.6}' + B + '.ro.sk .xx b{text-decoration:line-through}' + B + '.ar{width:42px;text-align:center;font-size:22px;color:#c7cbef}' +
    B + '.dd{flex:none;width:42px;height:42px;border-radius:9px;background:#2563eb;text-align:center;font-size:10.5px;line-height:12px;font-weight:600;padding-top:7px;box-sizing:border-box}' + B + '.dd b{display:block;font-size:16px;line-height:16px}' + B + '.dd.ev b{font-size:12.5px;line-height:14px}' + B + '.dd.big{background:linear-gradient(150deg,#6366f1,#9333ea)}' + B + '.z{padding:14px 0;text-align:center;color:#c7cbef;font-size:13px}' +
    both('.qq', 'flex:none;border-radius:10px;padding:0 12px;height:42px;font-weight:800;font-size:13px;white-space:nowrap') + B + '.qq.wh{background:#fff' + K + ';color:#3b2aa8' + K + '}' + B + '.qq.wh.on{background:#166534' + K + ';color:#bbf7d0' + K + '}' + both('.qq.ad', 'background:#2a3180' + K + ';color:#fff' + K) + B + '.qq.ad{width:100%;margin-top:9px}' +
    '#tcSh{position:fixed;inset:0;z-index:2147482500;background:rgba(3,5,25,.62);display:flex;align-items:flex-end;justify-content:center;color:#fff;font-family:Inter,Roboto,system-ui,sans-serif;font-size:13.5px}#tcSh>div{width:100%;max-width:520px;max-height:86vh;overflow:auto;box-sizing:border-box;background:#141840;border-radius:18px 18px 0 0;padding:12px 12px calc(14px + env(safe-area-inset-bottom,0px))}' +
    Q + '.hd{display:flex;gap:7px;align-items:flex-start;margin-bottom:9px}' + Q + '.hd>div{flex:1;min-width:0}' + Q + '.hd b{display:block;font-size:18px;line-height:22px;overflow:hidden;text-overflow:ellipsis}' + Q + '.rs2{display:grid;grid-template-columns:1fr 1fr;gap:7px}' + Q + '.rs2.am{border-top:1px solid #262c66;padding-top:9px;margin-top:2px}' + Q + '.rs2 .qq:disabled{opacity:.4}' + Q + '.rs2 .qq{overflow:hidden;text-overflow:ellipsis;padding:0 6px}' +
    Q + '.rm{padding:7px 6px;border-radius:11px;background:#2a3180' + K + ';color:#fff' + K + ';text-align:center}' + Q + '.rm b{display:block;font-size:13.5px;line-height:17px}' + Q + '.rm.on{background:#166534' + K + '}' + Q + '.rm.on small{color:#bbf7d0}' + Q + '.nt{color:#c7cbef;font-size:12.5px;line-height:17px;margin:7px 0 8px}' + Q + '.ln{display:flex;align-items:center;gap:9px;min-height:38px;border-top:1px solid #262c66;padding:4px 0}' + Q + '.ln>span{width:58px;flex:none;color:#aab0e6;font-size:12.5px}' + Q + '.ln>div{flex:1;min-width:0;line-height:19px}' +
    '@media(max-width:359px){' + B + '.nx s{display:none}}@media(prefers-reduced-motion:no-preference){#tcSh>div{animation:tcUp .18s ease-out}@keyframes tcUp{from{transform:translateY(40px);opacity:.4}}}@media(min-width:760px){' + B + '.tw{flex-direction:row;align-items:flex-start}' + B + '.bx{flex:1 1 0}}';
  document.head.appendChild(css);
  if (window.__tlRefresh) window.__tlRefresh();
})();
