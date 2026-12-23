/* tcal.js — 📅 Turnir bo'limidagi «Kalendar» (Yangi · Kalendar · Tugagan): oylik kalendar va o'sha oy turnirlari.
   tlist.js chaqiradi: tcalHtml(turnirlar, uid) — ko'rinish, tcalClick(e) — bosishlar.
   Manba: ro'yxatdagi turnirlar, Juftlik turnirlari (spPairCards) va doimiy turnirlar sanalari (server: lbCal → reccal.js). */
;(function () {
  if (window.tcalHtml) return;
  var UZ = 5 * 3600e3, REC = [], askAt = 0, V = null;
  var ML = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
  var MS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function f2(n) { return (n < 10 ? '0' : '') + n; }
  function uz(ts) { var d = new Date(ts + UZ); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), t: f2(d.getUTCHours()) + ':' + f2(d.getUTCMinutes()) }; }
  function clean(n) { return String(n || 'Turnir').replace(/^[^\p{L}\p{N}]+\s*/u, '') || 'Turnir'; }
  function kind(g) { return g === 'arena' ? 'Arena' : g === 'swiss' ? 'Swiss' : g === 'mix' ? 'Miks' : ''; }
  function events(T, me) {
    var now = Date.now(), L = [];
    (T || []).forEach(function (t) {
      if (t.status !== 'reg' || !(t.startAt > now)) return;
      L.push({ k: 't', id: String(t.id), n: clean(t.name), at: t.startAt, tc: t.mix ? '' : t.tc, g: t.mix ? 'Miks' : kind(t.type), p: t.prize || 0, mine: (t.players || []).some(function (p) { return String(p.uid) === me && !p.withdrawn; }) });
    });
    try {
      (window.spPairCards ? window.spPairCards() : []).forEach(function (t) {
        if (t.status !== 'reg' || !(t.startAt > now)) return;
        L.push({ k: 'p', id: String(t.id), n: clean(t.name), at: t.startAt, tc: t.tc, g: 'Juftlik 2×2', p: t.prize || 0, mine: (t.teams || []).some(function (p) { return !p.out && (p.players || []).some(function (x) { return String(x.uid) === me; }); }) });
      });
    } catch (e) {}
    REC.forEach(function (r) { if (r.at > now) L.push({ k: 'r', id: '', n: clean(r.n), at: r.at, tc: r.tc, g: kind(r.g), p: r.p || 0 }); });
    return L.sort(function (a, b) { return a.at - b.at; });
  }
  function row(e) {
    var d = uz(e.at), a = [d.t]; if (e.tc && e.tc !== '∞') a.push(e.tc); if (e.g) a.push(e.g); if (e.p) a.push(String(e.p).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' tanga');
    var s = '<span class="d"><b>' + d.d + '</b>' + MS[d.m] + '</span><span class="x"><b>' + esc(e.n) + '</b><small>' + esc(a.join(' · ')) + '</small><small class="s' + (e.mine ? ' in' : '') + '">' + (e.k === 'r' ? 'Ro‘yxat ' + uz(e.at - 3600e3).t + ' da ochiladi' : e.mine ? '✓ Yozilgansiz' : 'Ro‘yxat ochiq') + '</small></span>';
    return e.k === 'r' ? '<div class="i">' + s + '</div>' : '<button type="button" class="i" data-tc="go" data-k="' + e.k + '" data-id="' + esc(e.id) + '">' + s + '<span class="g">›</span></button>';
  }
  var css = document.createElement('style'); css.id = 'tcCss';
  var B = 'html body #tlList .tcal ', K = '!important';
  css.textContent =
    B + '{display:flex;flex-direction:column;gap:12px;color:#fff;font-family:inherit}' + B + 'button{font-family:inherit;margin:0;cursor:pointer;box-shadow:none' + K + '}' +
    B + '.bx{background:#141840;border:1px solid #2a2f6b;border-radius:14px;padding:12px;box-sizing:border-box;min-width:0}' +
    B + '.o{display:flex;align-items:center;margin-bottom:8px}' + B + '.o b{flex:1;text-align:center;font-size:17px}' + B + '.o button{width:44px;height:44px;padding:0;border:0;border-radius:11px;background:#2a2f6b' + K + ';color:#fff' + K + ';font-size:22px}' + B + '.o button:disabled{opacity:.35}' +
    B + '.k{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;text-align:center;font-size:12px;color:#c7cbef}' + B + '.k button{min-height:44px;padding:0;border:2px solid transparent;border-radius:10px;background:#1d2360' + K + ';color:#fff' + K + ';font-size:15px;font-weight:600}' +
    B + '.k .h{background:#2563eb' + K + '}' + B + '.k .n{border-color:#fff}' + B + '.k .s{border-color:#4ade80}' + B + '.t{font-size:12.5px;color:#c7cbef;margin-top:9px}' +
    B + '.l{display:flex;flex-direction:column;gap:8px}' + B + '.l>b{font-size:16px}' +
    B + '.i{display:flex;align-items:center;gap:11px;width:100%;box-sizing:border-box;padding:9px 12px 9px 9px!important;border:1px solid #2a2f6b;border-radius:12px;background:#1d2360' + K + ';color:#fff' + K + ';text-align:left}' +
    B + '.d{flex:none;width:46px;padding:5px 0;border-radius:9px;background:#2563eb;font-size:11px;line-height:1.15;text-align:center}' + B + '.d b{display:block;font-size:18px}' +
    B + '.x{flex:1;min-width:0}' + B + '.x b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' + B + '.x small{display:block;font-size:12.5px;line-height:1.35;color:#c7cbef}' + B + '.x .in{color:#4ade80;font-weight:700}' + B + '.g{font-size:22px;color:#c7cbef}' + B + '.z{padding:22px 0;text-align:center;color:#c7cbef}' +
    B + 'button:focus-visible{outline:3px solid #8fb0ff}' +
    '@media(min-width:760px){' + B + '{flex-direction:row;align-items:flex-start}' + B + '.bx{flex:1 1 0}}';
  document.head.appendChild(css);
  window.tcalHtml = function (T, me) {
    if (Date.now() - askAt > 600000 && window.lbSend) { askAt = Date.now(); window.lbSend({ type: 'lbCal' }); }
    var N = uz(Date.now()); if (!V) V = { y: N.y, m: N.m, d: 0 };
    var ix = (V.y - N.y) * 12 + V.m - N.m, has = {}, i, g = '';
    var M = events(T, String(me || '')).filter(function (e) { var d = uz(e.at); return d.y === V.y && d.m === V.m; }); M.forEach(function (e) { has[uz(e.at).d] = 1; });
    var S = V.d ? M.filter(function (e) { return uz(e.at).d === V.d; }) : M;
    ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].forEach(function (x) { g += '<span>' + x + '</span>'; });
    for (i = (new Date(Date.UTC(V.y, V.m, 1)).getUTCDay() + 6) % 7; i > 0; i--) g += '<i></i>';
    for (i = 1; i <= new Date(Date.UTC(V.y, V.m + 1, 0)).getUTCDate(); i++) g += '<button type="button" data-tc="d" data-d="' + i + '" class="' + (has[i] ? 'h' : '') + (ix === 0 && i === N.d ? ' n' : '') + (V.d === i ? ' s' : '') + '">' + i + '</button>';
    return '<div class="tcal"><div class="bx"><div class="o"><button type="button" data-tc="m" data-v="-1" aria-label="Oldingi oy"' + (ix <= 0 ? ' disabled' : '') + '>‹</button><b>' + ML[V.m] + ' ' + V.y + '</b><button type="button" data-tc="m" data-v="1" aria-label="Keyingi oy"' + (ix >= 1 ? ' disabled' : '') + '>›</button></div><div class="k">' + g + '</div><div class="t">Ko‘k kun — turnir bor. Oq ramka — bugun.</div></div>' +
      '<div class="bx l"><b>' + (V.d ? V.d + '-' + ML[V.m].toLowerCase() : 'Shu oydagi turnirlar') + '</b>' + (S.length ? S.map(row).join('') : '<div class="z">' + (V.d ? 'Bu kunda turnir yo‘q' : 'Hozircha turnir belgilanmagan') + '</div>') + '</div></div>';
  };
  window.tcalClick = function (e) {
    var t = e.target.closest && e.target.closest('[data-tc]'); if (!t) return false;
    var a = t.getAttribute('data-tc'), id = t.getAttribute('data-id');
    if (a === 'd') { var d = +t.getAttribute('data-d'); V.d = V.d === d ? 0 : d; }
    else if (a === 'm') { V.m += +t.getAttribute('data-v'); if (V.m > 11) { V.m = 0; V.y++; } if (V.m < 0) { V.m = 11; V.y--; } V.d = 0; }
    else if (a === 'go') { if (t.getAttribute('data-k') === 'p') { if (window.spPairOpen) window.spPairOpen(id); } else if (window.tvOpen) window.tvOpen(id); return true; }
    if (window.__tlRefresh) window.__tlRefresh(); return true;
  };
  window.tcCalIn = function (l) { REC = Array.isArray(l) ? l : []; if (window.__tlRefresh) window.__tlRefresh(); };
  if (window.__tlRefresh) window.__tlRefresh();
})();
