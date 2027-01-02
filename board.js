(function () {
  if (window.spBoard) return;
  var D = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  function W(p) { return p === 1 || p === 3; }
  function own(p, t) { return t > 0 ? W(p) : (p === 2 || p === 4); }
  function inb(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function cp(b) { return b.map(function (x) { return x.slice(); }); }
  function start() { var b = [], r, c; for (r = 0; r < 8; r++) { b.push([]); for (c = 0; c < 8; c++) b[r].push(r < 3 && (r + c) % 2 ? 2 : (r > 4 && (r + c) % 2 ? 1 : 0)); } return b; }
  function empty() { var b = [], r; for (r = 0; r < 8; r++) b.push([0, 0, 0, 0, 0, 0, 0, 0]); return b; }
  function sq(r, c) { return 'abcdefgh'[c] + (8 - r); }
  function isDone(d, r, c) { return d.some(function (x) { return x[0] === r && x[1] === c; }); }
  var CHK = false;   // Checkers partiyasi (chk.js): o'z qoidasi, dvigatel va baza yo'q — faqat ko'rish va variant yurish
  function dfs(b, r, c, king, t, done, path, out) {
    var any = false;
    D.forEach(function (d) {
      if (CHK && !king && d[0] !== (t > 0 ? -1 : 1)) return;
      var rr = r + d[0], cc = c + d[1];
      if (king && !CHK) { while (inb(rr, cc) && b[rr][cc] === 0) { rr += d[0]; cc += d[1]; } }
      if (!inb(rr, cc)) return;
      var q = b[rr][cc];
      if (!q || own(q, t) || isDone(done, rr, cc)) return;
      var lr = rr + d[0], lc = cc + d[1], lands = [];
      while (inb(lr, lc) && b[lr][lc] === 0) { lands.push([lr, lc]); if (!king || CHK) break; lr += d[0]; lc += d[1]; }
      if (!lands.length) return;
      any = true;
      var nd = done.concat([[rr, cc]]), sub = [], cont = false;
      lands.forEach(function (l) {
        var nk = king || (t > 0 ? l[0] === 0 : l[0] === 7), o = [];
        var more = CHK && nk && !king ? false : dfs(b, l[0], l[1], nk, t, nd, path.concat([l]), o);
        sub.push({ l: l, more: more, o: o, nk: nk });
        if (more) cont = true;
      });
      sub.forEach(function (s) {
        if (cont && !s.more) return;
        if (s.more) s.o.forEach(function (x) { out.push(x); });
        else out.push({ path: path.concat([s.l]), caps: nd, king: s.nk });
      });
    });
    return any;
  }
  function legal(b, t) {
    var caps = [], quiet = [], r, c, p;
    for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
      p = b[r][c]; if (!p || !own(p, t)) continue;
      var bb = cp(b); bb[r][c] = 0; var o = [];
      dfs(bb, r, c, p > 2, t, [], [[r, c]], o);
      o.forEach(function (m) { caps.push(m); });
    }
    if (caps.length) return caps;
    for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
      p = b[r][c]; if (!p || !own(p, t)) continue;
      if (p > 2) {
        D.forEach(function (d) { var rr = r + d[0], cc = c + d[1]; while (inb(rr, cc) && b[rr][cc] === 0) { quiet.push({ path: [[r, c], [rr, cc]], caps: [], king: true }); if (CHK) break; rr += d[0]; cc += d[1]; } });
      } else {
        var dr = t > 0 ? -1 : 1;
        [-1, 1].forEach(function (dc) { var rr = r + dr, cc = c + dc; if (inb(rr, cc) && b[rr][cc] === 0) quiet.push({ path: [[r, c], [rr, cc]], caps: [], king: t > 0 ? rr === 0 : rr === 7 }); });
      }
    }
    return quiet;
  }
  function applyM(b, m) {
    var n = cp(b), f = m.path[0], e = m.path[m.path.length - 1], p = n[f[0]][f[1]];
    n[f[0]][f[1]] = 0; m.caps.forEach(function (x) { n[x[0]][x[1]] = 0; });
    if (m.king && p < 3) p = W(p) ? 3 : 4;
    n[e[0]][e[1]] = p; return n;
  }
  function toEng(b) { var a = [], r, c, p; for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) { p = b[r][c]; a.push(p === 1 ? 1 : p === 2 ? -1 : p === 3 ? 2 : p === 4 ? -2 : 0); } return a; }
  function kf(h) { return toEng(h.b).join('') + h.t; }
  function evFmt(x) { if (x == null) return '–'; x = Math.round(Math.max(-9.9, Math.min(9.9, x)) * 10) / 10; return x === 0 ? '0.0' : (x > 0 ? '+' : '') + x.toFixed(1); }
  function note(m) { return m.path.map(function (x) { return sq(x[0], x[1]); }).join(m.caps.length ? ':' : '-'); }
  try { fetch('/api/balance', { headers: { 'x-init-data': (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || '' } }).then(function (r) { return r.json(); }).then(function (d) { window.__prem = !!(d && d.premium); }).catch(function () {}); } catch (e) {}
  function hd() { return { 'Content-Type': 'application/json', 'x-init-data': (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || '' }; }
  var S = { t: 2, arrow: true, bar: true, engine: true, mpv: 1, pl: 8, aa: false, abk: true, alm: true };
  try { var _s = JSON.parse(localStorage.getItem('spBdS') || '{}'); for (var _k in _s) if (_k !== "t") S[_k] = _s[_k]; } catch (e) {}
  try { if (localStorage.getItem('spArrowModeV4') !== '1') { S.mpv = 1; S.aa = true; S.arrow = true; localStorage.setItem('spArrowModeV4', '1'); } } catch (e) {}
  function sv() { try { localStorage.setItem('spBdS', JSON.stringify(S)); } catch (e) {} }
  function ask(h, cb, tries, tm, xo) {
    tries = tries || 0;
    fetch('/api/ai/move', { method: 'POST', headers: hd(), body: JSON.stringify(Object.assign({ board: toEng(h.b), side: h.t, time: tm || S.t }, xo || {})) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.from != null) cb({ ev: typeof j.ev === 'number' ? h.t * j.ev / 200 : null, best: { from: [j.from >> 3, j.from & 7], to: [j.to >> 3, j.to & 7] }, bk: j.bk || null });
        else if (j && j.error === 'busy' && tries < 5) setTimeout(function () { ask(h, cb, tries + 1, tm, xo); }, 800);
        else cb(null);
      }).catch(function () { cb(null); });
  }
  // 🐉 hammaning tahlili: haqiqiy Dragon (server: tahlil.js). cb(null) — baho olinmadi; band bo'lsa qayta so'raydi
  function dgAsk(h, o, cb, tr) {
    tr = tr || 0;
    var again = function (ms) { if (tr < 6 && document.getElementById('spBd')) setTimeout(function () { dgAsk(h, o, cb, tr + 1); }, ms); else cb(null); };
    fetch('/api/ai/tahlil', { method: 'POST', headers: hd(), body: JSON.stringify({ board: toEng(h.b), side: h.t, time: o.time, plies: o.plies || 0, n: o.n || 1 }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && !j.error && j.ev != null) cb(j); else if (j && j.error === 'busy') again(700); else cb(null); })
      .catch(function () { if (tr < 2) again(900); else cb(null); });
  }
  function dgRes(r) { return r && r.best ? { ev: r.ev, d: r.depth, eng: r.eng, bk: r.bk || null, best: { from: [r.best.from >> 3, r.best.from & 7], to: [r.best.to >> 3, r.best.to & 7], cap: r.best.caps > 0 } } : null; }
  // 🎨 o'yindagi doska: ☰ Menyu'da tanlangan (rc_menu_v1.board), bo'lmasa o'yin doskasining o'z ranglari
  var RCB = [["#EFD9B1", "#B58863"], ["#DEE3E6", "#8CA2AD"], ["#FFFFDD", "#86A666"], ["#DDDDDD", "#A0A0A0"], ["#F1D5CC", "#B5685D"], ["#E3DAEE", "#8B72B5"], ["#D5F0EC", "#4A9A93"], ["#9AA5B8", "#3E4A5E"], ["#F7E7B4", "linear-gradient(135deg,#C9A227,#8A6508)"], ["linear-gradient(135deg,#FAFAFA,#E3E3E0 55%,#F5F5F3)", "linear-gradient(135deg,#4B5563,#1F2937)"], ["#D9F2E3", "linear-gradient(135deg,#0F766E,#064E3B)"], ["#1E1B4B", "linear-gradient(135deg,#7C3AED,#DB2777)"]];
  var SQC = null;
  function sqCol() {
    if (SQC) return SQC;
    var L = '#f3bb86', D = '#7b2f13';
    try { var m = JSON.parse(localStorage.getItem('rc_menu_v1') || '{}'); if (m.board >= 0 && RCB[m.board]) { L = RCB[m.board][0]; D = RCB[m.board][1]; SQC = [L, D]; return SQC; } } catch (e) {}
    try {   // o'yin/AI doskasidan haqiqiy rangni olamiz (S.th mavzusi: rose, classic, edeon…)
      var th = (typeof S === 'object' && S && S.th) || (JSON.parse(localStorage.getItem('sp_s2') || '{}').th) || 'edeon', box = document.createElement('div');
      box.id = 'board'; box.setAttribute('data-th', th); box.style.cssText = 'position:absolute;left:-9999px;top:0;width:40px;height:20px';
      box.innerHTML = '<div class="sq l" style="width:20px;height:20px"></div><div class="sq d" style="width:20px;height:20px"></div>';
      var host = document.createElement('div'); host.appendChild(box); document.body.appendChild(host);
      var gl = function (e) { var cs = getComputedStyle(e); return cs.backgroundImage && cs.backgroundImage !== 'none' ? cs.backgroundImage : cs.backgroundColor; };
      var l2 = gl(box.children[0]), d2 = gl(box.children[1]); host.remove();
      if (l2 && !/rgba\(0, 0, 0, 0\)|transparent/.test(l2)) L = l2; if (d2 && !/rgba\(0, 0, 0, 0\)|transparent/.test(d2)) D = d2;
    } catch (e) {}
    SQC = [L, D]; return SQC;
  }
  // 🎨 o'yindagi ko'rinish: S.th (doska mavzusi), S.ps (dona uslubi), ☰ Menyu doskasi, Do'kon donasi — o'yin bilan bir xil CSS
  var GSK = null;
  function gameSkin() {
    if (GSK) return GSK;
    var o = { th: 'edeon', ps: 'img', pz: '90', km: '\u265B', rc: null };
    try { var x = JSON.parse(localStorage.getItem('sp_s2') || '{}'); if (x.th) o.th = x.th; if (x.ps) o.ps = x.ps; if (x.pz) o.pz = x.pz; if (x.km) o.km = x.km; } catch (e) {}
    if (!/^(classic|green|blue|gray|walnut|purple|sand|ocean|rose|olive|photo|edeon)$/.test(o.th)) o.th = 'edeon';
    try { var m = JSON.parse(localStorage.getItem('rc_menu_v1') || '{}'); if (m.board >= 0 && RCB[m.board]) o.rc = RCB[m.board]; } catch (e) {}
    try {   // #board[...] mavzu qoidalarini (edeon va b.) tahlil doskasiga ko'chiramiz — o'yin xonasi kabi
      if (!document.getElementById('spBdTh')) {
        var css = '';
        for (var i = 0; i < document.styleSheets.length; i++) { var R; try { R = document.styleSheets[i].cssRules; } catch (e) { continue; } for (var j = 0; j < R.length; j++) { var t = R[j].cssText || ''; if (t.indexOf('#board[') === 0) css += t.replace(/#board\[/g, '#spBdB[') + '\n'; } }
        var st = document.createElement('style'); st.id = 'spBdTh'; st.textContent = css + '#spBdB .sq{border:0!important}#spBdB .pc{pointer-events:none}'; document.head.appendChild(st);
      }
    } catch (e) {}
    GSK = o; return o;
  }
  function gamePc(p) {
    var w = W(p), k = p > 2, u = window.spEqId ? '/api/shop/img?id=' + encodeURIComponent(window.spEqId) + '&k=' + (w ? 'w' : 'b') + (k ? 'k' : '') : '';
    return '<i class="piece pc ' + (w ? 'w' : 'b') + (k ? ' k' : '') + '"' + (u ? ' style="background-image:url(&quot;' + u + '&quot;)!important;background-size:contain!important;background-color:transparent!important;border:0!important;box-shadow:none!important"' : '') + '></i>';
  }
  function pcH(p, sz) {
    var w = W(p);
    if (window.spEqId) {   // 🪙 Do'kondan tanlangan donalar (o'yindagidek)
      return '<div style="width:' + sz + ';height:' + sz + ';border-radius:50%;background:url(&quot;/api/shop/img?id=' + encodeURIComponent(window.spEqId) + '&amp;k=' + (w ? 'w' : 'b') + (p > 2 ? 'k' : '') + '&quot;) center/contain no-repeat;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))"></div>';
    }
    return '<div style="width:' + sz + ';height:' + sz + ';border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;color:#f5b72b;border:2px solid ' + (w ? '#9a9a9a' : '#000') + ';background:' + (w ? 'radial-gradient(circle at 35% 28%,#fff,#bbb)' : 'radial-gradient(circle at 35% 28%,#888,#111)') + ';box-sizing:border-box">' + (p > 2 ? '♛' : '') + '</div>';
  }
  function pvWorkerBody() {
  var DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  function ins(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function capsFrom(b, from) {
    var p = b[from], s = p > 0 ? 1 : -1, out = [];
    b[from] = 0;
    function dfs(pos, k, caps, path, o) {
      var r = pos >> 3, c = pos & 7, found = false, di;
      for (di = 0; di < 4; di++) {
        var dr = DIRS[di][0], dc = DIRS[di][1];
        if (!k) {
          var lr = r + 2 * dr, lc = c + 2 * dc;
          if (!ins(lr, lc)) continue;
          var m = (r + dr) * 8 + c + dc, l = lr * 8 + lc;
          if (b[m] * s < 0 && caps.indexOf(m) < 0 && b[l] === 0) {
            found = true;
            dfs(l, (s > 0 && lr === 0) || (s < 0 && lr === 7), caps.concat([m]), path.concat([l]), o);
          }
        } else {
          var nr = r + dr, nc = c + dc;
          while (ins(nr, nc) && b[nr * 8 + nc] === 0) { nr += dr; nc += dc; }
          if (!ins(nr, nc)) continue;
          var m2 = nr * 8 + nc;
          if (b[m2] * s >= 0 || caps.indexOf(m2) >= 0) continue;
          var lands = [], lr2 = nr + dr, lc2 = nc + dc;
          while (ins(lr2, lc2) && b[lr2 * 8 + lc2] === 0) { lands.push(lr2 * 8 + lc2); lr2 += dr; lc2 += dc; }
          if (!lands.length) continue;
          found = true;
          var rs = lands.map(function (l2) { var oo = []; var e = dfs(l2, true, caps.concat([m2]), path.concat([l2]), oo); return { oo: oo, e: e }; });
          var any = rs.some(function (x) { return x.e; });
          rs.forEach(function (x) { if (!any || x.e) x.oo.forEach(function (y) { o.push(y); }); });
        }
      }
      if (!found && caps.length) o.push({ path: path, caps: caps, pk: k });
      return found;
    }
    dfs(from, Math.abs(p) === 2, [], [from], out);
    b[from] = p;
    return out;
  }
  function simple(b, from) {
    var p = b[from], s = p > 0 ? 1 : -1, r = from >> 3, c = from & 7, o = [], di, nr, nc;
    if (Math.abs(p) === 2) {
      for (di = 0; di < 4; di++) {
        nr = r + DIRS[di][0]; nc = c + DIRS[di][1];
        while (ins(nr, nc) && !b[nr * 8 + nc]) { o.push({ path: [from, nr * 8 + nc], caps: [] }); nr += DIRS[di][0]; nc += DIRS[di][1]; }
      }
    } else {
      [-1, 1].forEach(function (dc) { var rr = r - s, cc = c + dc; if (ins(rr, cc) && !b[rr * 8 + cc]) o.push({ path: [from, rr * 8 + cc], caps: [] }); });
    }
    return o;
  }
  function legal(b, side) {
    var cs = [], i, ms = [];
    for (i = 0; i < 64; i++) if (b[i] * side > 0) capsFrom(b, i).forEach(function (m) { cs.push(m); });
    if (cs.length) return cs;
    for (i = 0; i < 64; i++) if (b[i] * side > 0) simple(b, i).forEach(function (m) { ms.push(m); });
    return ms;
  }
  function apply(b, m) {
    var n = b.slice(), f = m.path[0], t = m.path[m.path.length - 1], p = n[f], i;
    n[f] = 0;
    for (i = 0; i < m.caps.length; i++) n[m.caps[i]] = 0;
    if (Math.abs(p) === 1 && (m.pk || (p > 0 && (t >> 3) === 0) || (p < 0 && (t >> 3) === 7))) p *= 2;
    n[t] = p;
    return n;
  }
  function ev(b) {
    var s = 0, i;
    for (i = 0; i < 64; i++) {
      var p = b[i]; if (!p) continue;
      var r = i >> 3, c = i & 7, w = p > 0, v;
      if (Math.abs(p) === 2) v = 320 + ((c > 1 && c < 6 && r > 1 && r < 6) ? 8 : 0);
      else {
        var adv = w ? 7 - r : r;
        v = 100 + adv * 7 + ((c > 1 && c < 6) ? 5 : 0) + (adv >= 5 ? adv * 2 : 0) + (((w && r === 7) || (!w && r === 0)) ? 10 : 0) - ((c === 0 || c === 7) ? 3 : 0);
      }
      s += w ? v : -v;
    }
    return s;
  }
  var TT = new Map(), hist = new Int32Array(4096), nodes = 0, deadline = 0;
  var TTMAX = 1000000;
  var PVT = [], PVL = new Int32Array(128), zi;
  for (zi = 0; zi < 128; zi++) PVT.push([]);
  var ZA = new Int32Array(320), ZB = new Int32Array(320);
  (function () {
    var s = 123456789, i;
    function rnd() { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s | 0; }
    for (i = 0; i < 320; i++) { ZA[i] = rnd(); ZB[i] = rnd(); }
  })();
  function hk(b, side) {
    var h1 = side > 0 ? 19088743 : 1985229328, h2 = side > 0 ? 591751049 : 2271560481 | 0, i, p, z;
    for (i = 0; i < 64; i++) { p = b[i]; if (p) { z = i * 5 + p + 2; h1 ^= ZA[z]; h2 ^= ZB[z]; } }
    return (h2 & 0x1fffff) * 4294967296 + (h1 >>> 0);
  }
  function setPV(ply, m) {
    var L = PVL[ply + 1], j, a = PVT[ply], c = PVT[ply + 1];
    a[0] = m;
    for (j = 0; j < L; j++) a[j + 1] = c[j];
    PVL[ply] = L + 1;
  }
  function ab(b, side, d, al, be, ply) {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) throw 0;
    PVL[ply] = 0;
    var ms = legal(b, side);
    if (!ms.length) return -9000 + ply;
    if (ply > 70 || (d <= 0 && !ms[0].caps.length)) return side * ev(b);
    var isPV = be - al > 1;
    var key = hk(b, side), e = TT.get(key), tm = -1;
    if (e) {
      tm = e.m;
      if (!isPV && e.d >= d) { if (e.f === 0 || (e.f === 1 && e.v >= be) || (e.f === 2 && e.v <= al)) return e.v; }
    }
    var sc = ms.map(function (m) {
      var k = m.path[0] * 64 + m.path[m.path.length - 1];
      return [(k === tm ? 1e6 : 0) + hist[k] + m.caps.length * 100, m, k];
    });
    sc.sort(function (x, y) { return y[0] - x[0]; });
    var a0 = al, best = -1e9, bk = -1, i;
    for (i = 0; i < sc.length; i++) {
      var x = sc[i], ch = apply(b, x[1]), v;
      if (i === 0) v = -ab(ch, -side, d - 1, -be, -al, ply + 1);
      else {
        v = -ab(ch, -side, d - 1, -al - 1, -al, ply + 1);
        if (v > al && v < be) v = -ab(ch, -side, d - 1, -be, -al, ply + 1);
      }
      if (v > best) { best = v; bk = x[2]; }
      if (v > al) { al = v; setPV(ply, x[1]); }
      if (al >= be) { if (!x[1].caps.length) hist[x[2]] += d * d; break; }
    }
    if (!e || e.d <= d) {
      if (TT.size > TTMAX) TT.clear();
      TT.set(key, { d: d, v: best, f: best <= a0 ? 2 : best >= be ? 1 : 0, m: best <= a0 ? -1 : bk });
    }
    return best;
  }
  function score(v, side) {
    var w = v * side;
    if (Math.abs(v) > 8000) return (w > 0 ? '+' : '-') + 'M' + Math.ceil((9000 - Math.abs(v)) / 2);
    return (w >= 0 ? '+' : '') + (w / 100).toFixed(1);
  }
  function run(b, side, ms_, maxd) {
    nodes = 0; deadline = Date.now() + ms_; TT.clear(); hist.fill(0); PVL.fill(0);
    var ms = legal(b, side);
    if (!ms.length) { self.postMessage({ d: 0, maxd: maxd, sc: '–', pv: [], nodes: 0, done: true, side: side }); return; }
    var d, lastMsg = null;
    try {
      for (d = 1; d <= maxd; d++) {
        var cb = null, cv = -1e9, sc = [], i;
        for (i = 0; i < ms.length; i++) {
          var ch = apply(b, ms[i]), v;
          if (i === 0) v = -ab(ch, -side, d - 1, -1e9, 1e9, 1);
          else {
            v = -ab(ch, -side, d - 1, -cv - 1, -cv, 1);
            if (v > cv) v = -ab(ch, -side, d - 1, -1e9, -cv, 1);
          }
          sc.push([v, ms[i]]);
          if (v > cv) { cv = v; cb = ms[i]; setPV(0, ms[i]); }
        }
        ms = sc.sort(function (a, c) { return c[0] - a[0]; }).map(function (x) { return x[1]; });
        TT.set(hk(b, side), { d: d, v: cv, f: 0, m: cb.path[0] * 64 + cb.path[cb.path.length - 1] });
        var pv = PVT[0].slice(0, PVL[0]).map(function (m) { return { path: m.path, caps: m.caps.length }; });
        var fin = (d >= maxd) || Math.abs(cv) > 8000;
        lastMsg = { d: d, maxd: maxd, sc: score(cv, side), pv: pv, nodes: nodes, done: fin, side: side };
        self.postMessage(lastMsg);
        if (fin) return;
      }
    } catch (e) {
      if (lastMsg) { lastMsg.done = true; lastMsg.nodes = nodes; self.postMessage(lastMsg); }
      else self.postMessage({ d: 0, maxd: maxd, sc: '–', pv: [], nodes: nodes, done: true, side: side });
    }
  }
  self.onmessage = function (ev_) { var d = ev_.data; run(d.b, d.side, d.ms, d.maxd); };
}

  /* ---- Variantlar: holat → { ev, d, nodes, best, lines, st, n } (server: tahlil.js) ---- */
  var PVC = {}, PVREDRAW = null;
  function pvFirst(r) {
    if (!r || r.err || !r.pv || !r.pv.length || !(r.done || r.d >= 8)) return null;
    var p = r.pv[0], a = p.path[0], z = p.path[p.path.length - 1];
    return { from: [a >> 3, a & 7], to: [z >> 3, z & 7], cap: p.caps > 0 };
  }
  function evFmt2(x) { if (x == null) return '–'; if (Math.abs(x) >= 9.9) return 'yutuq'; x = Math.round(x * 100) / 100; return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(2).replace('.', ','); }
  function ndFmt(n) { return n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace('.', ',') + ' mln' : n >= 1e3 ? Math.round(n / 1e3) + ' ming' : String(n); }
  function pvCss() {
    if (document.getElementById('spVqCss')) return; var t = document.createElement('style'); t.id = 'spVqCss';
    t.textContent = '@media (min-height:600px) and (max-width:559px),(min-height:820px){#spBd .stk{position:sticky;top:-12px;z-index:20}#spBd .stk.ws{top:0}}#spBd .stk{margin:0 -12px;padding:0 12px 4px;background:#241058}#spBd .stk.ws{margin:0;padding:0;background:#12122b}#spBd .vq{background:#1c1d4a;border-top:1px solid #2f3170;padding:6px 0 0;text-align:left;font:14px/1.5 system-ui,Roboto,sans-serif;color:#fff}#spBd .vqH{display:flex;align-items:center;gap:6px;padding:2px 10px 5px}#spBd .vqH>span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;color:#c4c0ee}#spBd .vqH b{color:#fff;font-weight:600;font-size:14px}#spBd .vqH small{display:block;font-size:12.5px;line-height:1.3;overflow:hidden;text-overflow:ellipsis}#spBd .vqH em{font-style:normal;min-width:16px;text-align:center;font-weight:600}' +
      '#spBd .vq button{flex:none;height:34px;min-width:40px;padding:0 12px;border:0;border-radius:8px;background:#343a80;color:#fff;font:600 13px system-ui,Roboto,sans-serif;white-space:nowrap}#spBd .vq button.on{background:#7c6cf0}#spBd .vq button:disabled{opacity:.4}' +
      '#spBd .vqL{display:flex;gap:7px;padding:5px 8px 5px 10px;border-top:1px solid #33376e;line-height:1.75;cursor:pointer}#spBd .vqL.on{background:#282b62}#spBd .vqL>i{flex:none;width:20px;height:20px;margin-top:2px;border-radius:50%;background:#4c52ac;font:600 12px/20px system-ui,sans-serif;text-align:center}#spBd .vqL.on>i{background:#ffc04d;color:#221a05}#spBd .vqL>b{flex:none;width:44px;font-weight:600}#spBd .vqL>p{flex:1;min-width:0;margin:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}#spBd .vqL.sh>p{-webkit-line-clamp:1}#spBd .vqL.op>p{display:block}' +
      '#spBd .vqL s{text-decoration:none;color:#9b97d6}#spBd .vqL u{text-decoration:none;padding:2px 3px;border-radius:5px;white-space:nowrap}#spBd .vqL u.y{background:#ffc04d;color:#221a05}#spBd .vqL q{quotes:none;color:#9be8b4;font-weight:600;white-space:nowrap}#spBd .vq .vqL button{height:28px;min-width:36px;padding:0}#spBd .vqM{padding:7px 10px;color:#c4c0ee;font-size:13px;border-top:1px solid #33376e}';
    document.head.appendChild(t);
  }

  window.spBoard = function (g) {
    var weekly=!!(g&&g.weekly&&Array.isArray(g.frames)&&g.frames.length), wt=null, wp=false, footer=null;
    CHK = !!(g && (g.rule === 'chk' || g.openingId === 'chk'));
    var WS = !!(g && g.workshop);   // 🐉 Dragon ustaxonasi: o'z ko'rinishi (ws* funksiyalari), hisob — dragonreview.js
    S.engine = false; pvCss();   // kirganda doska toza: hisob yashil tugma bilan yoqiladi
    var VR = null, RT = null, RW = null, AN = { tok: 0 }, PR = null, SEL = null, OPN = null;   // AN — bosqichli hisob · PR — variant ichidagi yurish doskada ko'rilmoqda { k, id, j, pv, B } · SEL/OPN — tanlangan/ochilgan variant (birinchi yurishi)
    // variant { h, at } · qayta yechish { i, ok, msg, nb } · partiya tahlili { h, id, done, total, ready, ev, mk, alts, next, lost }
    // ♟ o'yin IDF (yoki boshqa) pozitsiyadan boshlangan bo'lsa — o'sha pozitsiyadan (32 belgi: qora kataklar qatorma-qator)
    var b0 = start(), t0 = 1, BAD = 0;
    if (g && g.start && String(g.start).length === 32) { b0 = empty(); var k0 = 0; for (var r0 = 0; r0 < 8; r0++) for (var c0 = 0; c0 < 8; c0++) { if ((r0 + c0) % 2 !== 1) continue; var ch0 = String(g.start).charAt(k0++); b0[r0][c0] = ch0 === 'w' ? 1 : ch0 === 'b' ? 2 : ch0 === 'W' ? 3 : ch0 === 'B' ? 4 : 0; } }
    if (g && g.first === 'black') t0 = -1;
    var hist = [{ b: b0, t: t0, m: null }], cur = 0, flip = false, sel = null, EV = {}, busyK = {}, FAIL = {}, allRun = false, prog = '';
    var panel = null, E = null, PL = null, GI = null;
    var s2h = [0];   // arxiv bosqichi → tarix indeksi (ko'p urishli yurish bitta yurish bo'lib birlashadi)
    if (g && g.moves && g.moves.length) {
      GI = g;
      g.moves.forEach(function (x) {
        if (BAD) return;
        var L = hist[hist.length - 1], P = hist[hist.length - 2];
        if (P && L.m && L.m.caps.length && (x.captures || []).length && P.t === (W(L.b[x.from.r][x.from.c]) ? 1 : -1)) {
          var le = L.m.path[L.m.path.length - 1];
          if (le[0] === x.from.r && le[1] === x.from.c) {
            var p1 = L.b[x.from.r][x.from.c], m2 = { path: L.m.path.concat([[x.to.r, x.to.c]]), caps: L.m.caps.concat((x.captures || []).map(function (y) { return [y.r, y.c]; })), king: L.m.king || (p1 < 3 && (W(p1) ? x.to.r === 0 : x.to.r === 7)) };
            L.b = applyM(P.b, m2); L.m = m2; L.n = note(m2); s2h.push(hist.length - 1); return;
          }
        }
        var h = hist[hist.length - 1], p = h.b[x.from.r][x.from.c], er = x.to.r;
        if (!p) { BAD = hist.length; return; }   // yurish bu pozitsiyaga mos emas (eski arxiv: boshlang'ich pozitsiya saqlanmagan)
        h.t = W(p) ? 1 : -1;   // navbat — yuradigan dona rangi (ko'p urishli yurish arxivda bosqichma-bosqich yoziladi)
        var m = { path: [[x.from.r, x.from.c], [x.to.r, x.to.c]], caps: (x.captures || []).map(function (y) { return [y.r, y.c]; }), king: p < 3 && (W(p) ? er === 0 : er === 7) };
        hist.push({ b: applyM(h.b, m), t: -h.t, m: m, n: note(m) });
        s2h.push(hist.length - 1);
      });
    }
    if(weekly){hist=g.frames.map(function(f){return {b:f.b,t:f.t==='black'?-1:1,m:f.m,n:f.m?note(f.m):undefined};});GI=g;BAD=0;}
    if(weekly)cur=Math.max(0,Math.min(hist.length-1,g.ply||0));
    else if (g && typeof g.at === 'number') cur = Math.max(0, Math.min(hist.length - 1, g.at < s2h.length ? s2h[g.at] : hist.length - 1));
    if (g && g.flip) flip = true;
    if (g && g.resume) { hist = g.resume.hist; cur = g.resume.cur; flip = g.resume.flip; GI = g.resume.GI; panel = 'book'; BAD = 0; setTimeout(function () { ov.scrollTop = g.resume.top || 0; }, 60); }   // bazadagi partiyadan qaytganda
    var old = document.getElementById('spBd'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'spBd';
    // arena (#taP 2147483050) va turnir (#tvP 2147483100) sahifalari ustida ochilsin — aks holda doska ularning orqasida qolib, ko'rinmasdi
    ov.style.cssText = 'position:fixed;left:0;right:0;top:0;bottom:0;z-index:2147483300;background:radial-gradient(circle at 30% 10%,#3a1a7a 0,#241058 50%,#140a33 100%);color:#fff;overflow-y:auto;overflow-x:hidden;padding:12px;box-sizing:border-box;font-family:Arial,sans-serif;text-align:center';
    if(WS){ov.style.padding='0';ov.style.background='#12122b';ov.style.fontFamily='system-ui,Roboto,sans-serif';wsCss();}
    if(weekly){ov.className='wgReplay';ov.style.background='#19140f';ov.style.padding='10px 12px 24px';ov.style.zIndex='100300';}
    document.body.appendChild(ov);
    function wStop(){wp=false;if(wt){clearTimeout(wt);wt=null;}}
    function wGo(i){wStop();cur=Math.max(0,Math.min(hist.length-1,i));draw();}
    function wRun(){if(!alive()||!wp){wStop();return;}if(cur>=hist.length-1){wStop();draw();return;}wt=setTimeout(function(){if(!alive()||!wp){wStop();return;}cur++;draw();wRun();},850);}
    function wToggle(){if(wp){wStop();draw();return;}if(cur>=hist.length-1)cur=0;wp=true;draw();wRun();}
    function wEsc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
    function wPlayer(side){var white=side===1, p=white?g.players.white:g.players.black, nm=white?g.white:g.black, elo=white?g.we:g.be, won=g.winner===(white?'white':'black'),av=p&&p.avatar&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.avatar)?'<img alt="" src="'+p.avatar+'">':'<span>'+wEsc(Array.from(nm||'?')[0])+'</span>';return '<div class="wgReplayPlayer"><div class="wgAv">'+av+'</div><div><b>'+wEsc(nm)+'</b><small>'+(white?'Oq':'Qora')+' donalar'+(elo!=null?' · '+wEsc(elo):'')+(won?' · G‘olib':'')+'</small></div><strong>'+(won?'1':'0')+'</strong></div>';}
    function dwClockText(m,side,now){if(!m||!m.clock||!Number.isFinite(m.clock[side]))return '—';var ms=Math.max(0,m.clock[side]-(m.running&&m.turn===side&&m.turnAt?Math.max(0,now-m.turnAt):0));var sec=Math.ceil(ms/1000);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
    if(g && g.workshop){var dwTimer=setInterval(function(){if(!document.body.contains(ov)){clearInterval(dwTimer);return;}ov.querySelectorAll('[data-dw-clock]').forEach(function(el){el.textContent=dwClockText(ov.dwMatch,Number(el.dataset.dwClock),Date.now());});},250);}
    if(g && g.workshop) ov.dwLive=function(match){
      if(!match || !Array.isArray(match.history)||!match.history.length)return;
      if((VR||RT)&&ov.dwMatch&&ov.dwMatch.game===match.game)return;   // variant ko'rilayotganda jonli yurish doskani tortib olmaydi
      VR=RT=null;GI=null;
      var key=match.game+'|'+match.history.length+'|'+match.a+'|'+match.b;
      ov.dwMatch=match;ov.dwMatchRunning=!!match.running;if(ov.dwLiveKey===key)return;ov.dwLiveKey=key;
      hist=match.history.map(function(q){
        var b=Array.from({length:8},function(_,r){return q.board.slice(r*8,r*8+8).map(function(v){return v===1?1:v===-1?2:v===2?3:v===-2?4:0;});});
        var xy=function(i){return [i>>3,i&7];};
        var m=q.from==null?null:{path:[q.from].concat(q.path||[q.to]).map(xy),caps:(q.caps||[]).map(xy),king:Math.abs(q.board[q.to])===2};
        return {b:b,t:q.side,m:m,n:m?note(m):undefined};
      });
      cur=hist.length-1;sel=null;draw();
    };
    function alive() { return document.body.contains(ov); }
    function evOf(i) {
      var h = hist[i], k = kf(h), L = legal(h.b, h.t);
      if (L.length === 1 && i + 1 < hist.length && hist[i + 1].m) { var nx = evOf(i + 1); if (nx != null) return nx; }   // majburiy yurish: dvigatel 0 qaytaradi — keyingi pozitsiya bahosi
      if (EV[k]) return EV[k].ev;
      if (!L.length) return h.t > 0 ? -9.9 : 9.9;
      return null;
    }
    function go(i) { RT = PR = null;  if (AU.run) auStop('⏸ To‘xtatildi'); cur = Math.max(0, Math.min(hist.length - 1, i)); sel = null; draw(); analyzeCur(); }
    function analyzeCur() {
      if (weekly || (g && g.workshop && ov.dwMatchRunning) || !S.engine || PL || panel === 'edit' || (AU && AU.run)) return;
      var h = hist[cur], k = kf(h);
      if (FAIL[k] || !legal(h.b, h.t).length) return;
      anGo(h, k);
    }
    // bosqichma-bosqich: 0.3 → 1 → 3 → 6 s, keyin faqat «Chuqurroq» (har bosilganda yana 10 s). Yurish qilinsa yoki o'chirilsa to'xtaydi
    var STG = [0.3, 1, 3, 6];
    function lid(L) { return L.pv[0].path.join('-'); }
    function anOn(tok, k) { return tok === AN.tok && alive() && S.engine && !PL && hist[cur] && kf(hist[cur]) === k; }
    function anStop() { AN.tok++; AN.k = null; }
    function anGo(h, k, deep) {
      var P = PVC[k], tot = legal(h.b, h.t).length, N = Math.min(S.mpv || 1, tot);
      if (!deep && AN.k === k && AN.n === N) return;
      if (!deep && P && P.st >= STG.length && P.n >= N) { if (AN.k !== k) anStop(); return; }
      var tok = ++AN.tok, st = P ? Math.min(P.st || 0, P.n < N ? 1 : 9) : 0, cuts = 0; AN.k = k; AN.n = N; busyK[k] = 1;
      (function step() {
        if (!anOn(tok, k)) { if (tok === AN.tok) AN.k = null; delete busyK[k]; return; }
        if (PR) { setTimeout(step, 400); return; }   // variant ko'rilayotganda ro'yxat o'zgarmaydi
        var t = deep ? 10 : STG[st];
        dgAsk(h, { time: t, plies: 8, n: N }, function (j) {
          (function put() {
            if (!anOn(tok, k)) { delete busyK[k]; if (j && j.lines && !PVC[k]) anPut(h, k, j, st + 1, N); return; }
            if (PR) { setTimeout(put, 400); return; }
            if (!j || !j.best) { delete busyK[k]; AN.k = null; if (!PVC[k]) FAIL[k] = 1; draw(); return; }
            var cut = j.cut && cuts < 4; if (cut) cuts++; else st++;
            anPut(h, k, j, cut ? st : deep ? 9 : Math.max(st, (PVC[k] && PVC[k].st) || 0), N);
            var end = deep ? !cut : st >= STG.length || (PVC[k].tb && PVC[k].n >= N) || j.total === 1;
            if (end) { AN.k = null; delete busyK[k]; if (!deep) PVC[k].st = Math.max(PVC[k].st, STG.length); if (OPN) anMore(k, OPN, true); }
            draw(); if (!end) setTimeout(step, cut ? 1200 : 30);
          })();
        });
      })();
    }
    function anPut(h, k, j, st, N) {
      var P = PVC[k], L = (j.lines || []).filter(function (x) { return x.pv && x.pv.length; }); if (!L.length) return;
      if (P && L.length < P.lines.length) { var id0 = lid(L[0]); L = L.concat(P.lines.filter(function (x) { return lid(x) !== id0; })).slice(0, P.lines.length); }   // shoshilinch bosqich: qolgan variantlar oldingisidan turadi
      if (P && P.d > (j.depth || 0) && P.lines[0] && !j.tb && lid(P.lines[0]) === lid(L[0])) { L[0] = P.lines[0]; j = Object.assign({}, j, { ev: P.ev, depth: P.d, best: j.best }); }   // chuqurrog'i saqlanadi
      L = L.slice(0, 1).concat(L.slice(1).map(function (x) { return x.ev != null && h.t * (x.ev - j.ev) > 0 ? Object.assign({}, x, { ev: j.ev }) : x; }).sort(function (a, b) { return h.t * (b.ev - a.ev); }));
      var R = dgRes(j); PVC[k] = { ev: j.ev, d: j.depth || 0, nodes: (P && P.nodes || 0) + (j.nodes || 0), eng: j.eng, bk: j.bk || null, best: R.best, tb: j.tb, lines: L, pv: L[0].pv, side: h.t, done: true, st: st, n: j.cut && L.length < N ? (P ? P.n : 1) : Math.max(N, P ? P.n : 0), tot: j.total, X: P && P.X || {} };
      EV[k] = { ev: j.ev, d: j.depth, eng: j.eng, bk: j.bk || null, best: R.best }; delete FAIL[k];
    }
    function anMore(k, id, again) {   // variant davomini uzaytirish (ochilganda)
      var P = PVC[k], h = hist[cur], L = P && P.lines.filter(function (x) { return lid(x) === id; })[0], want = P && P.st >= 9 ? 40 : 30; if (!L || (P.X[id] && P.X[id].busy)) return;
      if (L.end || L.pv.length >= want) { P.X[id] = { pv: L.pv, end: L.end }; return; }
      if (P.X[id] && !again && P.X[id].pv) return; var x = P.X[id] = P.X[id] || {}; x.busy = 1;
      fetch('/api/ai/tahlil', { method: 'POST', headers: hd(), body: JSON.stringify({ board: toEng(h.b), side: h.t, more: L.pv.map(function (m) { return m.path; }), plies: want }) }).then(function (r) { return r.json(); }).then(function (j) { x.busy = 0; if (j && j.pv) { x.pv = j.pv; x.end = j.end; } if (alive() && !PR) draw(); }).catch(function () { x.busy = 0; });
    }
    function lineOf(k, i) { var P = PVC[k], L = P && P.lines[i], x = L && P.X[lid(L)]; return !L ? null : lid(L) === OPN && x && x.pv ? { ev: L.ev, pv: x.pv, end: x.end } : L; }
    // variant ichidagi yurish: doska o'sha holatni ko'rsatadi, partiya o'zgarmaydi
    function prGo(i, j) {
      var k = kf(hist[cur]), L = PR && PR.k === k && i == null ? null : lineOf(k, i), pv = L ? L.pv : PR && PR.pv, id = L ? lid(L) : PR && PR.id; if (!pv) return;
      if (PR && PR.k === k && PR.id === id && PR.j === j && L) { PR = null; draw(); return; }
      j = Math.max(-1, Math.min(pv.length - 1, j)); if (j < 0) { PR = null; draw(); return; }
      var h = hist[cur], b = h.b, t = h.t, H = [];
      for (var q = 0; q <= j; q++) { var p = pv[q].path.map(function (z) { return [z >> 3, z & 7]; }).join('|'), m = legal(b, t).filter(function (x) { return x.path.join('|') === p; })[0]; if (!m) break; b = applyM(b, m); t = -t; H.push({ b: b, t: t, m: m, n: note(m) }); }
      if (!H.length) return; SEL = id; sel = null; PR = { k: k, id: id, j: H.length - 1, pv: pv, H: H }; draw();
    }
    function prPlay() {   // ko'rilayotgan holatdan o'ynash: alohida variant ochiladi
      if (!PR) return; if (!VR) VR = { h: hist, at: cur }; hist = hist.slice(0, cur + 1).concat(PR.H); cur = hist.length - 1; PR = null; sel = null;
    }
    function stTxt(P) { var e = P.ev; return P.tb === 'd' ? 'Durrang' : e >= 9.9 ? 'Oq yutadi' : e <= -9.9 ? 'Qora yutadi' : Math.abs(e) < 0.3 ? 'Teng o‘yin' : (e > 0 ? 'Oq' : 'Qora') + (Math.abs(e) >= 1 ? ' ustun' : ' yaxshiroq'); }
    function varHtml(h, k) {
      var P = PVC[k], N = S.mpv || 1, n0 = cur + (hist[0].t < 0 ? 1 : 0), o = '<div class="vq"><div class="vqH"><span>', t1 = '🐉 ' + (P ? (P.eng === 'KestoG' ? 'KestoG' : P.d ? 'Chuqurlik ' + P.d : 'Dragon') + (P.nodes ? ' · ' + ndFmt(P.nodes) + ' holat' : '') : 'Dragon'), gr = WS ? '<button data-a="engp" aria-label="Dvigatel sozlamalari">⚙️</button>' : '';
      if (!P) return o + t1 + '</span>' + gr + '</div><div class="vqM">' + (FAIL[k] ? 'Baho olinmadi' : 'Hisoblanmoqda…') + '</div></div>';
      var tot = Math.min(7, P.tot || 7);
      o += '<b>' + stTxt(P) + '</b><small>' + t1 + '</small></span><button data-a="vn:-1" aria-label="Variantni kamaytirish"' + (N < 2 ? ' disabled' : '') + '>−</button><em>' + Math.min(N, tot) + '</em><button data-a="vn:1" aria-label="Variant qo‘shish"' + (N >= tot ? ' disabled' : '') + '>+</button>' + gr + '</div>';
      var show = P.lines.slice(0, N), sid = SEL && show.some(function (L) { return lid(L) === SEL; }) ? SEL : show[0] && lid(show[0]);
      show.forEach(function (L0, i) {
        var id = lid(L0), L = lineOf(k, i), op = OPN === id, t = h.t, n = n0, x = P.X[id];
        o += '<div class="vqL' + (id === sid ? ' on' : '') + (op ? ' op' : N > 3 ? ' sh' : '') + '" data-a="vs:' + i + '"><i>' + (i + 1) + '</i><b>' + evFmt2(L0.ev) + '</b><p>' + L.pv.map(function (m, j) {
          var z = '<span style="white-space:nowrap">' + (t > 0 ? '<s>' + ((n >> 1) + 1) + '.</s> ' : j ? '' : '<s>' + ((n >> 1) + 1) + '…</s> ') + '<u data-a="vm:' + i + ':' + j + '"' + (PR && PR.id === id && PR.j === j ? ' class="y"' : '') + '>' + m.path.map(function (q) { return sq(q >> 3, q & 7); }).join(m.caps ? ':' : '-') + (m.bk ? ' 📖' : '') + '</u></span>'; t = -t; n++; return z; }).join(' ') +
          (L.end ? ' <q>' + (L.end === 'd' ? 'durrang' : L.end === 'w' ? 'oq yutadi' : L.end === 'b' ? 'qora yutadi' : 'takror') + (L.pv.length > 1 ? ' · ' + (((n - 1) >> 1) + 1) + '-yurishda' : '') + '</q>' : op && x && x.busy ? ' <s>…</s>' : '') + '</p><button data-a="vo:' + i + '" aria-label="' + (op ? 'Yopish' : 'Davomini ochish') + '">' + (op ? '▲' : '…') + '</button></div>';
      });
      if (show.length < Math.min(N, tot)) o += '<div class="vqM">Yana hisoblanmoqda…</div>';
      var eq = show.filter(function (L) { return L.ev != null && Math.abs(L.ev - show[0].ev) <= 0.02; }).length; if (eq > 1) o += '<div class="vqM">' + eq + ' ta yurish teng kuchli</div>';
      if (PR) o += '<div class="vqH" style="border-top:1px solid #33376e;padding-top:6px"><span>Variant ko‘rilmoqda, partiya o‘zgarmaydi</span><button data-a="vx" class="on">Qaytish</button></div>';
      else if (!P.tb && P.tot !== 1 && Math.abs(P.ev) < 9.9 && P.eng !== 'KestoG') o += '<div class="vqH" style="border-top:1px solid #33376e;padding-top:6px"><span>' + (AN.k === k ? 'Chuqurlashmoqda…' : 'Hisob tugadi') + '</span>' + (AN.k === k ? '' : '<button data-a="vd">Chuqurroq</button>') + '</div>';
      return o + '</div>';
    }
    // raqamli strelkalar: 1-si yo'g'on sariq, 2–3 ingichka; 4–7 faqat ro'yxatda (qator bosilsa strelkasi ham chiqadi)
    function numArrows(k) {
      var P = PVC[k], N = Math.min(S.mpv || 1, S.aa === false ? 1 : 3), A = P ? P.lines.slice(0, S.mpv || 1).map(function (L, i) { return { i: i, id: lid(L), p: L.pv[0].path.map(function (z) { return fl([z >> 3, z & 7]); }) }; }) : [], ss = A.some(function (a) { return a.id === SEL; }) ? SEL : A[0] && A[0].id, o = '';
      if (!A.length && EV[k] && EV[k].best) { A = [{ i: 0, id: 1, p: [fl(EV[k].best.from), fl(EV[k].best.to)] }]; ss = 1; }
      A.filter(function (a) { return a.i < N || a.id === ss; }).sort(function (a, b) { return (a.id === ss) - (b.id === ss) || b.i - a.i; }).forEach(function (a) {
        var on = a.id === ss, c = on ? '#ffb32e' : '#7c6cf0', w = on ? .2 : .12, hd2 = on ? .3 : .22, p = a.p.map(function (q) { return [q[1] + .5, q[0] + .5]; }), z = p.length - 1, dx = p[z][0] - p[z - 1][0], dy = p[z][1] - p[z - 1][1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, tx = p[z][0] - ux * .34, ty = p[z][1] - uy * .34, f0 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) || 1, mx = p[0][0] + (p[1][0] - p[0][0]) * .5, my = p[0][1] + (p[1][1] - p[0][1]) * .5;
        var st0 = [p[0][0] + (p[1][0] - p[0][0]) / f0 * .3, p[0][1] + (p[1][1] - p[0][1]) / f0 * .3];
        o += '<g class="nA" data-n="' + (a.i + 1) + '" opacity=".93"><path d="M' + st0.join(' ') + p.slice(1, -1).map(function (q) { return 'L' + q.join(' '); }).join('') + 'L' + tx + ' ' + ty + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/><path d="M' + (tx - uy * hd2) + ' ' + (ty + ux * hd2) + 'L' + (tx + ux * .42) + ' ' + (ty + uy * .42) + 'L' + (tx + uy * hd2) + ' ' + (ty - ux * hd2) + 'z" fill="' + c + '"/><circle cx="' + mx + '" cy="' + my + '" r=".17" fill="#12122b"/><text x="' + mx + '" y="' + (my + .083) + '" text-anchor="middle" style="font:600 .24px system-ui,sans-serif;fill:#fff">' + (a.i + 1) + '</text></g>';
      });
      return o ? '<svg id="spNA" viewBox="0 0 8 8" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none">' + o + '</svg>' : '';
    }
    function runAll() {
      if (WS) return wsReview();
      if (allRun) return; allRun = true; S.engine = true; var i = 0;
      (function nx() {
        if (!alive()) { allRun = false; return; }
        if (i >= hist.length) { allRun = false; prog = ''; draw(); return; }
        var h = hist[i], k = kf(h); i++;
        if (EV[k] || !legal(h.b, h.t).length) { nx(); return; }
        dgAsk(h, { time: 0.25 }, function (r) { r = dgRes(r); if (r) EV[k] = r; prog = i + '/' + hist.length; draw(); nx(); });   // to'liq tahlil: har pozitsiyaga 0.25 s — to'liq kuchdagidan o'rtacha 0.04 farq
      })();
    }
    function engMove() {
      var h = hist[cur]; if (!PL || h.t === PL.me) return;
      var ms = legal(h.b, h.t); if (!ms.length) return;
      PL.th = true; PL.err = false; draw();
      askX(h, function (r) {
        if (!PL || hist[cur] !== h || !alive()) return;
        PL.th = false;
        if (!r) { PL.err = true; draw(); return; }
        var m = ms.filter(function (x) { var e = x.path[x.path.length - 1]; return x.path[0][0] === r.best.from[0] && x.path[0][1] === r.best.from[1] && e[0] === r.best.to[0] && e[1] === r.best.to[1]; })[0] || ms[0];
        play(m, true);
      });
    }
    function play(m, fromEng) {
      var h = hist[cur];
      if (!PL && !AU.run && cur < hist.length - 1) {   // partiya ichida boshqa yurish: davomi o'chmaydi, variant ochiladi
        var nx = hist[cur + 1].m; if (nx && JSON.stringify(nx.path) === JSON.stringify(m.path)) { cur++; sel = null; draw(); analyzeCur(); return; }
        if (!VR) VR = { h: hist, at: cur };
      }
      hist = hist.slice(0, cur + 1);
      hist.push({ b: applyM(h.b, m), t: -h.t, m: m, n: note(m) });
      cur++; sel = null; draw();
      if (PL) { if (!fromEng) setTimeout(engMove, 60); } else analyzeCur();
    }
    function click(r, c) {
      if (panel === 'edit') {
        if ((r + c) % 2 === 0) return;
        var tl = E.tool;
        if (tl === 1 && r === 0) tl = 3; if (tl === 2 && r === 7) tl = 4;
        E.b[r][c] = tl; E.msg = ''; draw(); return;
      }
      if (PR) { var ph = PR.H[PR.H.length - 1], pp = ph.b[r][c]; if (!(pp && own(pp, ph.t))) return; prPlay(); analyzeCur(); }
      var h = hist[cur];
      if (AU.run || (RT && RT.ok === 1)) return;
      if (PL && (h.t !== PL.me || PL.th)) return;
      if (sel) {
        var m = sel.moves.filter(function (x) { var e = x.path[x.path.length - 1]; return e[0] === r && e[1] === c; })[0];
        if (m) { if (RT) wsTry(m); else play(m); return; }
      }
      var p = h.b[r][c];
      if (p && own(p, h.t)) {
        var ms = legal(h.b, h.t).filter(function (x) { return x.path[0][0] === r && x.path[0][1] === c; });
        sel = { r: r, c: c, moves: ms };
      } else sel = null;
      draw();
    }
    // 📈 to'liq tahlil: hamma pozitsiya bahosi (dvigatel) + qo'pol xato tekshiruvi (telefonda, TX) — grafik, aniqlik, ?!/?/??
    var BL = {}, blRun = false, blProg = '';
    function blScan() {
      if (blRun) return; blRun = true;
      var go2 = function () {
        var i = 0;
        (function nx() {
          if (!alive()) { blRun = false; return; }
          while (i < hist.length - 1 && (BL[i] !== undefined || !hist[i + 1].m)) i++;
          if (i >= hist.length - 1) { blRun = false; blProg = ''; draw(); return; }
          var h = hist[i], m = hist[i + 1].m, f = m.path[0], e = m.path[m.path.length - 1];
          try { BL[i] = window.TX.loss(toEng(h.b), h.t, f[0] * 8 + f[1], e[0] * 8 + e[1]); } catch (x) { BL[i] = null; }
          i++; blProg = i + '/' + (hist.length - 1); if (i % 4 === 0) draw();
          setTimeout(nx, 15);
        })();
      };
      if (window.TX) go2(); else { var sc = document.createElement('script'); sc.src = '/tahlilx.js?v=1'; sc.onload = go2; sc.onerror = function () { blRun = false; }; document.head.appendChild(sc); }
    }
    function fullAna() { if (!S.engine) { S.engine = true; sv(); } runAll(); blScan(); draw(); }
    // tik ustun: kim ustun bo'lsa, uning rangi ko'proq (uw — 920 ta usta partiyasi holatining haqiqiy natijasiga moslangan). Baho kelguncha oxirgi holatida turadi
    function uBar(e) {
      if (e != null) ov.ubW = e >= 9.9 ? 100 : e <= -9.9 ? 0 : Math.max(1, Math.min(99, Math.round(uw(e) * 100)));
      var w = ov.ubW == null ? 50 : ov.ubW, q = function (n, wh) { return n < 8 ? '' : '<span style="position:absolute;left:0;right:0;' + (wh !== flip ? 'bottom' : 'top') + ':3px;text-align:center;font:700 10.5px system-ui,Roboto,sans-serif;color:' + (wh ? '#222' : '#fff') + '">' + n + '%</span>'; };
      return '<div style="display:flex;width:min(calc(100% + 24px),520px);margin-left:calc((100% - min(calc(100% + 24px),520px)) / 2);box-sizing:border-box"><div id="spUB" data-w="' + w + '" style="width:28px;flex:none;position:relative;background:#2b2b31;overflow:hidden"><i style="position:absolute;left:0;right:0;' + (flip ? 'top' : 'bottom') + ':0;height:' + w + '%;background:#f1f1f1"></i>' + q(100 - w, false) + q(w, true) + '</div>';
    }
    function uw(e) { return 1 / (1 + Math.exp(-1.4 * Math.max(-9.9, Math.min(9.9, e)))); }
    function wc(e) { return 1 / (1 + Math.exp(-1.1 * Math.max(-9, Math.min(9, e)))); }   // yutish ehtimoli (oq uchun)
    function anaHtml() {
      var n = hist.length - 1; if (n < 2 || !S.engine || PL) return '';
      var pts = [], ok = 0;
      for (var i = 0; i <= n; i++) { var e = evOf(i); pts.push(e); if (e != null) ok++; }
      var full = ok >= n * 0.9, h = '';
      if (!full && !allRun && !blRun) return '<div style="margin-top:10px"><button id="bdFull" style="border:0;border-radius:12px;padding:11px 14px;background:#2e9d6b;color:#fff;font-size:15px;font-weight:700;width:100%">📈 To‘liq tahlil: grafik, xatolar va aniqlik</button></div>';
      if (ok < 2) return '<div style="margin-top:10px;font-size:14px;opacity:.8">⏳ Tahlil qilinmoqda… ' + (prog || '') + '</div>';
      // grafik
      var Wd = 360, Ht = 64, path = '', area = '', last = null;
      pts.forEach(function (e, i) { if (e == null) return; var x = n ? i / n * Wd : 0, y = Ht / 2 - Math.max(-5, Math.min(5, e)) * (Ht / 2 - 3) / 5; path += (path ? ' L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1); last = [x, y]; });
      if (path) area = path + ' L' + last[0].toFixed(1) + ',' + Ht + ' L0,' + Ht + ' Z';
      var dots = '', cx = n ? cur / n * Wd : 0;
      for (var j = 0; j < n; j++) { var mk = mark(j); if (mk === '??' || mk === '?') { var e2 = pts[j + 1]; if (e2 == null) continue; dots += '<circle cx="' + ((j + 1) / n * Wd).toFixed(1) + '" cy="' + (Ht / 2 - Math.max(-5, Math.min(5, e2)) * (Ht / 2 - 3) / 5).toFixed(1) + '" r="3.2" fill="' + (mk === '??' ? '#f87171' : '#fb923c') + '"/>'; } }
      var hit = ''; for (var k = 0; k <= n; k++) hit += '<rect data-g="' + k + '" x="' + ((k - 0.5) / n * Wd).toFixed(1) + '" y="0" width="' + (Wd / n).toFixed(1) + '" height="' + Ht + '" fill="transparent"/>';
      h += '<div style="margin-top:10px;background:#1d1858;border-radius:12px;padding:6px"><svg viewBox="0 0 ' + Wd + ' ' + Ht + '" style="width:100%;display:block"><rect width="' + Wd + '" height="' + Ht + '" fill="#2a2a2a"/><path d="' + area + '" fill="#e8e8e8"/><line x1="0" y1="' + Ht / 2 + '" x2="' + Wd + '" y2="' + Ht / 2 + '" stroke="#888" stroke-width=".6"/><line x1="' + cx + '" y1="0" x2="' + cx + '" y2="' + Ht + '" stroke="#f5d92b" stroke-width="1.4"/>' + dots + hit + '</svg></div>';
      // xulosa: har tomon uchun ?!, ?, ?? va aniqlik
      var T = { 1: { a: 0, b: 0, c: 0, acc: 0, n: 0 }, '-1': { a: 0, b: 0, c: 0, acc: 0, n: 0 } };
      for (var q = 0; q < n; q++) {
        var t = hist[q].t, A = pts[q], Bv = pts[q + 1], mk2 = mark(q), o = T[t > 0 ? 1 : '-1'];
        if (mk2 === '?!') o.a++; else if (mk2 === '?') o.b++; else if (mk2 === '??') o.c++;
        if (A != null && Bv != null) { var lw = Math.max(0, (t > 0 ? uw(A) - uw(Bv) : uw(Bv) - uw(A))) * 100; o.acc += Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lw) - 3.1669)); o.n++; }
      }
      var row = function (t, lb) { var o = T[t]; return '<tr><td style="text-align:left;padding:4px 6px">' + lb + '</td><td style="color:#fbbf24">' + o.a + '</td><td style="color:#fb923c">' + o.b + '</td><td style="color:#f87171;font-weight:700">' + o.c + '</td><td><b>' + (o.n ? Math.round(o.acc / o.n) + '%' : '–') + '</b></td></tr>'; };
      h += '<table style="width:100%;margin-top:8px;border-collapse:collapse;background:#1d1858;border-radius:12px;font-size:14px;text-align:center"><tr style="opacity:.7;font-size:12px"><td></td><td>?! noaniq</td><td>? xato</td><td>?? qo‘pol</td><td>aniqlik</td></tr>' +
        row(1, '⚪ ' + String((GI && GI.white) || 'Oq').replace(/</g, '&lt;').slice(0, 14)) + row('-1', '⚫ ' + String((GI && GI.black) || 'Qora').replace(/</g, '&lt;').slice(0, 14)) + '</table>';
      if (allRun || blRun) h += '<div style="font-size:12.5px;opacity:.75;margin-top:4px">⏳ Tahlil davom etmoqda… ' + (prog || '') + (blRun ? ' · 🛡 ' + blProg : '') + '</div>';
      // tanlangan yurish izohi
      if (cur >= 1) {
        var mk3 = mark(cur - 1);
        if (mk3) {
          var pe = evOf(cur - 1), pr = hist[cur - 1], be = EV[kf(pr)];
          h += '<div style="margin-top:8px;padding:9px 11px;border-radius:12px;background:' + (mk3 === '??' ? '#4a0f1c' : mk3 === '?' ? '#4a2a0f' : '#3d3a10') + ';font-size:14px"><b>' + hist[cur].n + ' ' + mk3 + '</b> — ' + (mk3 === '??' ? 'qo‘pol xato' : mk3 === '?' ? 'xato' : 'noaniq yurish') +
            (BL[cur - 1] >= 1 ? ' · ⚠️ <b>' + BL[cur - 1] + ' dona yo‘qotadi</b>' : '') +
            (be && be.best ? '<br><span style="opacity:.85">Yaxshisi: <b>' + sq(be.best.from[0], be.best.from[1]) + '-' + sq(be.best.to[0], be.best.to[1]) + '</b> (' + evFmt(pe) + ')</span>' : '') + '</div>';
        }
      }
      return h;
    }
    function mark(i) {
      if (WS) return RW && RW.ready && (hist === RW.h || (VR && VR.h === RW.h && i < VR.at)) ? RW.mk[i] || '' : '';
      var a = evOf(i), b = evOf(i + 1);
      if (a == null || b == null) return BL[i] >= 1 ? '??' : '';   // baho yo'q: majburiy yo'l bilan dona yo'qotadimi
      var loss = hist[i].t * (uw(a) - uw(b));   // yutish imkoni qancha kamaydi: teng holatda 0.4 / 0.8 / 1.5 dona, yutib turganda ko'proq kerak
      return loss >= 0.38 ? '??' : loss >= 0.25 ? '?' : loss >= 0.13 ? '?!' : '';
    }
    function newPos(b, t) { VR = RT = RW = null; AU.run = false; AU.msg = ''; GI = null; hist = [{ b: cp(b), t: t, m: null }]; cur = 0; sel = null; PL = null; panel = null; E = null; draw(); analyzeCur(); }
    function cnt(b, f) { var n = 0; b.forEach(function (row) { row.forEach(function (p) { if (p && f(p)) n++; }); }); return n; }
    // 🦍 King Kong ustaxonasi (faqat admin): yurish o'rgatish, partiya kiritish, ro'yxat
    // 🤖 Kompyuter vs Kompyuter: dvigatel o'zi bilan tez o'ynaydi — yurishlar baholanadi, xatolar ?!/?/?? bilan ko'rinadi
    var AU = { t: 0.5, run: false, msg: '' };
    function auDraw() {   // 🤝 durang partiya — admin repertuariga (debyut qismi)
      if (!window.__isAdmin || hist.length < 6) return;
      var o = ''; for (var i = 1; i < hist.length; i++) { if (i % 2 === 1) o += ((i + 1) / 2) + '. '; o += hist[i].n + ' '; }
      try { kkPost('/api/kkrep/draw', { text: o.trim() }); } catch (e) {}
    }
    function auStop(msg) { AU.run = false; AU.msg = msg || ''; if (alive()) draw(); }
    function auStep() {
      if (!AU.run || !alive()) return;
      var h = hist[cur], ms = legal(h.b, h.t);
      if (!ms.length) return auStop('🏁 O‘yin tugadi: ' + (h.t > 0 ? '⚫ Qora' : '⚪ Oq') + ' yutdi');
      if (cur >= 160) return auStop('⏹ 80 yurishdan keyin to‘xtatildi');
      var k = kf(h), rep = 0; for (var i = 0; i < cur; i++) if (kf(hist[i]) === k) rep++;
      if (rep >= 2) { auDraw(); return auStop('🤝 Durang: pozitsiya 3 marta takrorlandi' + (window.__isAdmin ? ' — repertuarga yozildi' : '')); }
      AU.th = true; draw();
      askX(h, function (r) {
        AU.th = false;
        if (!AU.run || hist[cur] !== h || !alive()) return;
        if (!r) return auStop('⚠️ Dvigatel javob bermadi');
        EV[k] = r;
        var m = ms.filter(function (x) { var e = x.path[x.path.length - 1]; return x.path[0][0] === r.best.from[0] && x.path[0][1] === r.best.from[1] && e[0] === r.best.to[0] && e[1] === r.best.to[1]; })[0];
        if (!m) return auStop('⚠️ Dvigatel javobi doskadagi yurishga mos kelmadi');
        play(m, true);
        setTimeout(auStep, 120);
      }, 0, AU.t, { safe: 1, book: 1, tbAlways: 1, kk: window.__isAdmin ? 1 : 0 });   // King Kong kabi: qo'riqchi, endshpil bazasi, kitob (admin — repertuar ham)
    }
    var KK = { msg: '', sides: 'w', busy: false };
    // 🦍 King Kong ko'rinishi: har pozitsiyada u nima o'ynaydi va qayerdan (TB / siz / etyud / Colette / kitob / dvigatel)
    var KKP = {}, KKSRC = { tb: '🏁 endshpil bazasi', admin: '🎓 siz o‘rgatgansiz', etude: '🧩 etyud', colette: '📚 Nazariya', book: '📖 kitob', cache: '🧠 oldindan hisoblangan', engine: '🧠 o‘zi o‘ylaydi (dvigatel)', over: '🏁 o‘yin tugagan' };
    function kkPeekLoad() {
      var need = [], keys = [];
      hist.forEach(function (h) { var k = kf(h); if (KKP[k] === undefined && keys.indexOf(k) < 0) { keys.push(k); need.push({ board: toEng(h.b), side: h.t }); } });
      if (!need.length) return;
      keys.forEach(function (k) { KKP[k] = 0; });
      kkPost('/api/kkbook/peek', { list: need }).then(function (r) { (r.list || []).forEach(function (x, i) { KKP[keys[i]] = x || null; }); if (alive()) draw(); })
        .catch(function () { keys.forEach(function (k) { delete KKP[k]; }); });
    }
    function kkLine(P) {
      if (P === 0 || P === undefined) return '🦍 King Kong: ⏳';
      if (!P) return '';
      var s = '🦍 King Kong bu yerda: ' + (P.n ? '<b>' + P.n + '</b> · ' : '') + (KKSRC[P.src] || P.src) + (P.res ? ' (' + (P.res === 'win' ? 'yutadi' : P.res === 'loss' ? 'yutqazadi' : 'durang') + ')' : '') + (P.forced ? ' · majburiy' : '');
      if (P.src === 'admin' && P.col && P.col !== P.n) s += '<br><span style="font-size:12px;opacity:.75">Nazariya: ' + P.col + ' edi</span>';
      else if (P.src !== 'colette' && P.src !== 'admin' && P.col && P.col !== P.n) s += '<br><span style="font-size:12px;opacity:.75">Nazariya: ' + P.col + '</span>';
      if (P.deep) s += '<br><span style="font-size:12px;opacity:.75">⚠️ Bu yerda avval yutqazgan — chuqurroq o‘ylaydi</span>';
      return s;
    }
    function kkDiff(i) {   // hist[i] dan qilingan yurish King Kongnikidan farq qiladimi
      var P = KKP[kf(hist[i])], m = hist[i + 1] && hist[i + 1].m; if (!P || P.f == null || !m) return '';
      var f = m.path[0], e = m.path[m.path.length - 1];
      return (P.f === f[0] * 8 + f[1] && P.t === e[0] * 8 + e[1]) ? '' : P.n;
    }
    function kkPost(u, body) { return fetch(u, { method: 'POST', headers: hd(), body: JSON.stringify(body) }).then(function (r) { return r.json(); }); }
    function kkFromEng(a, s) { var b = [], r, c, v; for (r = 0; r < 8; r++) { b.push([]); for (c = 0; c < 8; c++) { v = +a[r * 8 + c]; b[r].push(v === 1 ? 1 : v === -1 ? 2 : v === 2 ? 3 : v === -2 ? 4 : 0); } } return b; }
    function kkTeach() {
      if (cur < 1 || KK.busy) return;
      var h0 = hist[cur - 1], m = hist[cur].m, f = m.path[0], e = m.path[m.path.length - 1];
      var body = { board: toEng(h0.b), side: h0.t, from: f[0] * 8 + f[1], to: e[0] * 8 + e[1] };
      KK.busy = true; KK.msg = '⏳ Dragon tekshiryapti…'; draw();
      kkPost('/api/kkbook/check', body).then(function (c) {
        if (c.error) { KK.busy = false; KK.msg = '⚠️ ' + c.error; draw(); return; }
        if (!c.same && c.evBest != null && c.evMove != null && c.evBest - c.evMove > 0.5 &&
          !confirm('⚠️ Dragon bu yurishni yomonroq deb baholayapti.\n\nSiznikiga: ' + evFmt(c.evMove) + '\nEng yaxshisi ' + (c.best || '?') + ': ' + evFmt(c.evBest) + '\n\nBaribir King Kongga o‘rgatamizmi?')) { KK.busy = false; KK.msg = 'Bekor qilindi'; draw(); return; }
        return kkPost('/api/kkbook/add', body).then(function (r) { KK.busy = false; KK.msg = r.error ? '⚠️ ' + r.error : '✅ O‘rgatildi: ' + r.n + ' (jami ' + r.total + ')'; draw(); });
      }).catch(function () { KK.busy = false; KK.msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
    }
    // 🦍 doskadagi partiyani (yoki tanlangan yurishgacha) bir bosishda o'rgatish
    function kkGameMoves() {
      var L = [];
      for (var i = 1; i <= cur; i++) {
        var h0 = hist[i - 1], m = hist[i].m; if (!m) continue;
        if (KK.sides === 'w' ? h0.t <= 0 : KK.sides === 'b' ? h0.t >= 0 : false) continue;
        var f = m.path[0], e = m.path[m.path.length - 1];
        L.push({ board: toEng(h0.b), side: h0.t, from: f[0] * 8 + f[1], to: e[0] * 8 + e[1], nm: note(m), no: Math.ceil(i / 2) });
      }
      return L;
    }
    function kkGame() {
      if (KK.busy) return;
      var L = kkGameMoves(); if (!L.length) { KK.msg = 'Doskada ' + (KK.sides === 'w' ? 'oq' : KK.sides === 'b' ? 'qora' : '') + ' yurish yo‘q — avval o‘ynang'; draw(); return; }
      var body = L.map(function (x) { return { board: x.board, side: x.side, from: x.from, to: x.to }; });
      KK.busy = true; KK.pend = null; KK.msg = '⏳ Dragon ' + L.length + ' ta yurishni tekshiryapti… (~' + Math.max(2, Math.round(L.length * 0.7)) + ' s)'; draw();
      kkPost('/api/kkbook/game', { moves: body }).then(function (c) {
        KK.busy = false;
        if (c.error) { KK.msg = '⚠️ ' + c.error; draw(); return; }
        if (!c.bad.length) return kkGameGo(body, []);
        c.bad.forEach(function (b) { b.no = L[b.i].no; });
        KK.pend = { body: body, bad: c.bad }; KK.msg = ''; draw();
      }).catch(function () { KK.busy = false; KK.msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
    }
    function kkGameGo(body, skip) {
      KK.busy = true; KK.pend = null; KK.msg = '⏳ O‘rgatilmoqda…'; draw();
      kkPost('/api/kkbook/game', { moves: body, go: 1, skip: skip }).then(function (r) { KK.busy = false; KK.msg = r.error ? '⚠️ ' + r.error : '✅ ' + r.added + ' ta yurish King Kongga o‘rgatildi (jami ' + r.total + ')'; draw(); })
        .catch(function () { KK.busy = false; KK.msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
    }
    function kkList() {
      var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;padding:10px';
      var bx = document.createElement('div'); bx.style.cssText = 'width:100%;max-width:440px;max-height:92%;overflow-y:auto;background:#0b0e1a;color:#fff;border:1px solid #5a3a10;border-radius:18px;padding:14px;font:14px system-ui,sans-serif';
      o.appendChild(bx); document.body.appendChild(o); o.onclick = function (e) { if (e.target === o) o.remove(); };
      bx.innerHTML = 'Yuklanmoqda…';
      fetch('/api/kkbook', { headers: hd() }).then(function (r) { return r.json(); }).then(function (d) {
        if (d.error) { bx.textContent = d.error; return; }
        var s = '<div style="display:flex;align-items:center;margin-bottom:8px"><b style="font-size:17px">🦍 O‘rgatilgan yurishlar (' + d.total + ')</b>' + (d.deep != null ? '<span style="font-size:12px;opacity:.7;margin-left:8px">saboq: ' + d.deep + '</span>' : '') + '<span data-x style="margin-left:auto;font-size:22px;padding:2px 8px;cursor:pointer">✕</span></div>';
        if (!d.list.length) s += '<div style="opacity:.7">Hali hech narsa o‘rgatilmagan</div>';
        d.list.forEach(function (x) {
          s += '<div style="display:flex;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px solid #1c2147"><div style="flex:1"><b>' + (x.s > 0 ? '⚪ ' : '⚫ ') + x.n + '</b><div style="font-size:12px;opacity:.7">' + new Date(x.at).toLocaleDateString('ru') + ' · ishlatildi ' + x.used + ' · KK: ' + x.w + 'G ' + x.d + 'D ' + x.l + 'M</div></div>' +
            '<button data-o="' + x.k + '" style="border:0;border-radius:10px;padding:7px 10px;background:#262b66;color:#fff">Ochish</button><button data-d="' + x.k + '" style="border:0;border-radius:10px;padding:7px 10px;background:#5a2a35;color:#fff">🗑</button></div>';
        });
        bx.innerHTML = s; bx.querySelector('[data-x]').onclick = function () { o.remove(); };
        var byK = {}; d.list.forEach(function (x) { byK[x.k] = x; });
        [].forEach.call(bx.querySelectorAll('[data-o]'), function (b) { b.onclick = function () { var x = byK[b.getAttribute('data-o')]; o.remove(); newPos(kkFromEng(x.b.split(','), x.s), x.s); }; });
        [].forEach.call(bx.querySelectorAll('[data-d]'), function (b) { b.onclick = function () { if (!confirm('O‘chirilsinmi?')) return; kkPost('/api/kkbook/del', { k: b.getAttribute('data-d') }).then(function () { b.parentNode.remove(); }); }; });
      }).catch(function () { bx.textContent = 'Server bilan aloqa yo‘q'; });
    }
    var A = {
      dragonlab: function () { if(g && g.workshop) g.workshop(); },
      kk: function () { panel = 'kk'; KK.msg = ''; KK.pend = null; },
      kkteach: function () { kkTeach(); },
      auto: function () { panel = 'auto'; PL = null; AU.msg = ''; },
      auon: function () { if (AU.run) return; PL = null; VR = RT = null; hist = hist.slice(0, cur + 1); AU.run = true; AU.msg = ''; S.engine = true; PR = null; setTimeout(auStep, 30); },
      auoff: function () { auStop('⏸ To‘xtatildi — istalgan yurishga qaytib, o‘zingiz davom ettirishingiz mumkin'); return 1; },
      aunew: function () { newPos(start(), 1); panel = 'auto'; AU.run = true; setTimeout(auStep, 30); },
      kkgame: function () { kkGame(); },
      kkdeep: function () {
        if (!confirm('King Kong yutqazgan o‘yinlardan olgan hamma «saboq»larni o‘chiramizmi?\n\nBu joylarda u yana odatdagidek (nazariya, oddiy vaqt) o‘ynaydi. O‘zingiz o‘rgatgan yurishlar o‘chmaydi.')) return;
        KK.msg = '⏳ Tozalanmoqda…';
        kkPost('/api/kkbook/deepclear', {}).then(function (r) { KK.msg = '✅ ' + (r.n || 0) + ' ta saboq o‘chirildi'; KKP = {}; draw(); }).catch(function () { KK.msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
      },
      kkall: function () { if (KK.pend) kkGameGo(KK.pend.body, []); },
      kkgood: function () { if (KK.pend) kkGameGo(KK.pend.body, KK.pend.bad.map(function (b) { return b.i; })); },
      kkno: function () { KK.pend = null; KK.msg = 'Bekor qilindi'; },
      kklist: function () { kkList(); },
      kkpdn: function () { panel = 'kkpdn'; KK.msg = ''; },
      kkload: function () {
        var ta = document.getElementById('kkPdn'), txt = ta ? ta.value : ''; if (!txt.trim()) { KK.msg = 'Yurishlarni kiriting'; return; }
        KK.text = txt;
        var toks = txt.replace(/\{[^}]*\}/g, ' ').split(/\s+/).filter(function (t) { return t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t); }).map(function (t) { return t.replace(/^\d+\.+/, '').toLowerCase(); });
        var H = [{ b: start(), t: 1, m: null }], err = '';
        for (var n = 0; n < toks.length; n++) {
          var ps = toks[n].split(/[-:x]/).map(function (q) { var c = 'abcdefgh'.indexOf(q[0]), r = 8 - parseInt(q.slice(1), 10); return (c < 0 || !(r >= 0 && r < 8)) ? null : [r, c]; });
          if (ps.length < 2 || ps.some(function (q) { return !q; })) { err = (n + 1) + '-yurish tushunarsiz: «' + toks[n] + '»'; break; }
          var h = H[H.length - 1], f = ps[0], e = ps[ps.length - 1], ms = legal(h.b, h.t).filter(function (m) { var z = m.path[m.path.length - 1]; return m.path[0][0] === f[0] && m.path[0][1] === f[1] && z[0] === e[0] && z[1] === e[1]; });
          var m = (ps.length > 2 && ms.filter(function (x) { return x.path.length === ps.length && x.path.every(function (q, i) { return q[0] === ps[i][0] && q[1] === ps[i][1]; }); })[0]) || ms[0];
          if (!m) { err = (n + 1) + '-yurish noto‘g‘ri: «' + toks[n] + '»'; break; }
          H.push({ b: applyM(h.b, m), t: -h.t, m: m, n: note(m) });
        }
        if (H.length < 2) { KK.msg = '⚠️ ' + (err || 'Yurish topilmadi'); return; }
        AU.run = false; AU.msg = ''; GI = null; PL = null; E = null; sel = null;
        hist = H; cur = H.length - 1; VR = RT = RW = null; panel = 'kk'; KK.pend = null;
        KK.msg = '♟ ' + Math.ceil((H.length - 1) / 2) + ' ta yurish doskaga qo‘yildi' + (err ? ' (⚠️ ' + err + ')' : '') + '. ◀ ▶ bilan yurib chiqing: ?! ? ?? — xato yurishlar, 🦍 — King Kong boshqacha yurardi. Xato joyda to‘g‘ri yurishni qilib, «Shu yurishni o‘rgatish»ni bosing.';
        if (!S.engine) { S.engine = true; sv(); }
        setTimeout(runAll, 50);
      },
      kkpdngo: function () {
        var ta = document.getElementById('kkPdn'), txt = ta ? ta.value : ''; if (!txt.trim()) { KK.msg = 'Yurishlarni kiriting'; return; }
        KK.text = txt; KK.msg = '⏳ Kiritilmoqda…';
        kkPost('/api/kkbook/pdn', { text: txt, sides: KK.sides }).then(function (r) { KK.msg = (r.added ? '✅ ' + r.added + ' ta yurish o‘rgatildi (jami ' + r.total + ')' : '') + (r.error ? ' ⚠️ ' + r.error : ''); draw(); }).catch(function () { KK.msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
      },
      wsen: function () { panel = null; E = null; }, wsmenu: function () { panel = 'menu'; E = null; }, wsbook: function () { panel = 'book'; E = null; }, wsdr: function () { panel = 'dr'; E = null; },
      vrx: function () { if (VR) { hist = VR.h; cur = VR.at; VR = null; sel = null; draw(); analyzeCur(); } return 1; },
      vrb: function () { if (VR) { if (hist.length - 1 <= VR.at + 1) return A.vrx(); hist = hist.slice(0, -1); cur = hist.length - 1; sel = null; draw(); analyzeCur(); } return 1; },
      rvgo: function () { wsReview(); }, rvn: function () { wsMoment(1); return 1; }, rvp: function () { wsMoment(-1); return 1; },
      rt: function () { RT = { i: cur - 1 }; panel = null; cur = RT.i; sel = null; }, rtx: function () { cur = RT ? RT.i + 1 : cur; RT = null; sel = null; }, rts: function () { wsShow(); },
      menu: function () { if (WS) { panel = 'menu'; E = null; return; } panel = panel && panel !== 'book' && panel !== 'engp' ? null : 'menu'; E = null; },
      engp: function () { if (WS) { panel = panel === 'engp' ? null : 'engp'; return; } panel = panel === 'engp' ? null : 'engp'; E = null; },
      drw: function () { DR.on = !DR.on; DR.from = null; },
      drclr: function () { delete SH[kf(hist[cur])]; DR.from = null; },
      book: function () { panel = panel === 'book' ? null : 'book'; E = null; },
      eng: function () { S.engine = !S.engine; sv(); PR = null; if (!S.engine) anStop(); },
      flip: function () { flip = !flip; },
      edit: function () { var h = hist[cur]; E = { b: cp(h.b), t: h.t, tool: 1, msg: '' }; panel = 'edit'; PL = null; },
      play: function () { panel = 'play'; },
      cont: function () { var h = hist[cur]; newPos(h.b, h.t); return 1; },
      learn: function () { panel = 'learn'; },
      set: function () { panel = 'set'; },
      stop: function () { PL = null; panel = 'menu'; },
      retry: function () { setTimeout(engMove, 30); },
      side: function () { E.t = -E.t; },
      clr: function () { E.b = empty(); E.msg = ''; },
      init: function () { E.b = start(); E.t = 1; E.msg = ''; },
      cancel: function () { E = null; panel = 'menu'; },
      ok: function () {
        var w = cnt(E.b, W), bl = cnt(E.b, function (p) { return !W(p); });
        if (!w || !bl) { E.msg = 'Ikkala tomonda ham kamida bitta dona bo‘lsin'; return; }
        newPos(E.b, E.t); return 1;
      }
    };
    function act(a) {
      if (a.indexOf('dw:') === 0) { if (g && g.workshop) g.workshop(a.slice(3)); return; }
      var p = a.split(':'), n = p[0], v = p[1], r;
      if (n.indexOf('bk') === 0 || n.indexOf('bz') === 0) return bkAct(n, v);
      if (n === 'au') { if (+v > 1 && !window.__prem && !window.__isAdmin) { if (window.premGo) window.premGo(); return; } AU.t = +v; }
      else if (n === 'kks') { KK.sides = v; var _ta = document.getElementById('kkPdn'); if (_ta) KK.text = _ta.value; }
      else if (n === 'tool') { E.tool = +v; }
      else if (n === 'st') { if (+v > 2 && !window.__prem) { if (window.premGo) window.premGo(); return; } S.t = +v; sv(); }
      else if (n === 'tog') { S[v] = S[v] === false ? true : !S[v]; sv(); }
      else if (n === 'vn') { var mx = (PVC[kf(hist[cur])] || {}).tot || 7; S.mpv = Math.max(1, Math.min(7, mx, (S.mpv || 1) + +v)); sv(); PR = null; draw(); analyzeCur(); return; }
      else if (n === 'vs') { var vl = lineOf(kf(hist[cur]), +v); PR = null; SEL = vl ? lid(vl) : null; }
      else if (n === 'vm') { prGo(+v, +p[2]); return; }
      else if (n === 'vo') { var vo = lineOf(kf(hist[cur]), +v), vi = vo && lid(vo); OPN = OPN === vi ? null : vi; if (OPN) anMore(kf(hist[cur]), OPN); }
      else if (n === 'vx') { PR = null; }
      else if (n === 'vd') { PR = null; anGo(hist[cur], kf(hist[cur]), true); }
      else if (n === 'drc') { DR.col = +v; DR.on = true; }
      else if (n === 'me') {
        PL = { me: +v, th: false, err: false }; panel = null; VR = RT = null;
        hist = hist.slice(0, cur + 1); sel = null; draw();
        if (hist[cur].t !== PL.me) setTimeout(engMove, 60);
        return;
      }
      else if (A[n]) { r = A[n](); if (r) return; if (n === 'eng' || n === 'cancel') analyzeCur(); }
      draw();
      if (n === 'eng' || n === 'tog') analyzeCur();
    }
    // ---------- 📖 Baza (lichess Explorer kabi): ShashkaPRO o'yinlari, Colette/kitob, lidraughts, repertuar (admin)
    var BK = { src: (g && g.resume && g.resume.src) || 'us', sort: g && g.resume && g.resume.sort, L: g && g.resume && g.resume.L, all: g && g.resume && g.resume.all, D: {}, ed: null, E: {}, msg: '' };
    function bkKey(h) { return kf(h) + '|' + BK.src; }
    function bkLoad(h, src0, quiet) {
      src0 = src0 || BK.src; var k = kf(h) + '|' + src0; if (BK.D[k]) return BK.D[k];
      BK.D[k] = { load: 1 };
      if (/^(us|sp|dv)$/.test(src0)) {   // partiyalar bazasi: bazapoz.js
        fetch('/api/baza/pos', { method: 'POST', headers: hd(), body: JSON.stringify({ board: toEng(h.b), side: h.t, src: src0, hk: hist.slice(Math.max(0, cur - 59), cur + 1).map(function (x) { return toEng(x.b).join('') + x.t; }) }) }).then(function (r) { return r.json(); })
          .then(function (j) { BK.D[k] = j || { err: 1 }; if (j && (j.building || j.error)) setTimeout(function () { delete BK.D[k]; if (panel === 'book' && alive()) draw(); }, 6000); if (document.getElementById('spBd')) draw(); })
          .catch(function () { BK.D[k] = { err: 1 }; if (alive()) draw(); });
        return BK.D[k];
      }
      fetch('/api/explore', { method: 'POST', headers: hd(), body: JSON.stringify({ board: toEng(h.b), side: h.t, src: src0, sc: 'all', hk: hist.slice(Math.max(0, cur - 59), cur + 1).map(function (x) { return toEng(x.b).join('') + x.t; }) }) }).then(function (r) { return r.json(); })
        .then(function (j) { BK.D[k] = j || { rows: [] }; if (j && j.building) setTimeout(function () { delete BK.D[k]; }, 15000); if (src0 === 'rep' && j && j.rows) { BK.E[kf(h)] = {}; j.rows.forEach(function (x) { BK.E[kf(h)][x.id] = { w: x.w, mk: x.mk || '', note: x.note || '', lock: x.lock || !x.w, auto: x.src === 'dragon' && !x.lock }; }); if (!j.rows.some(function (x) { return x.w > 0; })) if (!quiet) bkSug(h, false); } if (document.getElementById('spBd')) draw(); })
        .catch(function () { BK.D[k] = { err: 1 }; });
      return BK.D[k];
    }
    // 🐉 Dragon taklifi: foizlarni dvigatel bo'yicha to'ldirish (saqlanmaydi — admin tekshirib 💾 bosadi)
    function repList(h) {   // saqlangan repertuar yurishlari, foiz bo'yicha kamayib
      if (!window.__isAdmin) return [];
      var E = BK.E[kf(h)], d = BK.D[kf(h) + '|rep']; if (!E || !d || !d.rows) return [];
      return d.rows.filter(function (x) { return E[x.id] && E[x.id].w > 0 && !E[x.id].sug; }).sort(function (a, b) { var M = { '!!': 3, '!': 2, '!?': 1, '?!': -1, '?': -2, '??': -3 }; return E[b.id].w - E[a.id].w || (M[E[b.id].mk] || 0) - (M[E[a.id].mk] || 0); });
    }
    function repArrows(h) {   // 🦍 Repertuar tabida: strelkalar foiz bo'yicha (eng kattasi yashil)
      var L = repList(h).slice(0, 3); if (!L.length) return '';
      var E = BK.E[kf(h)], top = E[L[0].id].w, MM = { '!!': 3, '!': 2, '!?': 1, '?!': -1, '?': -2, '??': -3 }, m0 = MM[E[L[0].id].mk] || 0, o = '';
      var isTop = function (x) { return E[x.id].w >= top && (MM[E[x.id].mk] || 0) >= m0; };
      L.forEach(function (x, i) { var q = E[x.id].w / 100; o += arrowEl(fl([x.from >> 3, x.from & 7]), fl([x.to >> 3, x.to & 7]), '#3fb950', i === 0 || isTop(x) ? .15 : (0.06 + 0.06 * q).toFixed(3), i === 0 || isTop(x) ? .85 : (0.3 + 0.3 * q).toFixed(2), 'rpAh'); });
      return '<svg viewBox="0 0 8 8" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none"><defs>' + mkr('rpAh', '#3fb950') + '</defs>' + o + '</svg>';
    }
    function repTop(h) {
      if (!window.__isAdmin) return '';
      var E = BK.E[kf(h)], d = BK.D[kf(h) + '|rep']; if (!E || !d || !d.rows) return '';
      var L = repList(h); if (!L.length) return '';
      return '🦍 KK: <b style="color:#9be89b">' + L[0].t + ' (' + E[L[0].id].w + ')</b> · ';
    }
    function bkSug(h, force) {
      var kk = kf(h); BK.sg = BK.sg || {}; if (BK.sg[kk] && !force) return; BK.sg[kk] = { load: 1 };
      fetch('/api/kkrep/suggest', { method: 'POST', headers: hd(), body: JSON.stringify({ board: toEng(h.b), side: h.t }) }).then(function (r) { return r.json(); }).then(function (j) {
        BK.sg[kk] = { on: 1 }; var E = BK.E[kk] = BK.E[kk] || {};
        (j.list || []).forEach(function (x) { var e = E[x.id] = E[x.id] || { w: 0, mk: '', note: '' }; if (force || !e.w) { e.w = x.w; e.sug = 1; e.ev = x.ev; } });
        if (document.getElementById('spBdB')) draw();
      }).catch(function () { BK.sg[kk] = null; });
    }
    function bkArrows(h, flip) {
      var d = BK.D[bkKey(h)]; if (!d || !d.rows || !d.rows.length) return '';
      var NA = 3, rows = d.rows.slice(0, NA), mx = 0;
      var EE = BK.src === 'rep' ? (BK.E[kf(h)] || {}) : null; if (EE) rows = d.rows.filter(function (x) { return EE[x.id] && EE[x.id].w > 0; }).sort(function (a, b) { return EE[b.id].w - EE[a.id].w; }).slice(0, NA).map(function (x) { return Object.assign({}, x, { w: EE[x.id].w }); });
      rows.forEach(function (x) { mx = Math.max(mx, BK.src === 'rep' ? (x.w || 0) : (x.n || 1)); });
      var o = '<svg viewBox="0 0 8 8" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none"><defs><marker id="bkAh" markerWidth="3" markerHeight="3" refX="1.6" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3z" fill="#2f6fd6"/></marker></defs>';
      rows.forEach(function (x) {
        var v = BK.src === 'rep' ? (x.w || 0) : (x.n || 1); if (!v) return; var q = v / (mx || 1);
        var f = [x.from >> 3, x.from & 7], t = [x.to >> 3, x.to & 7];
        var x1 = (flip ? 7 - f[1] : f[1]) + .5, y1 = (flip ? 7 - f[0] : f[0]) + .5, x2 = (flip ? 7 - t[1] : t[1]) + .5, y2 = (flip ? 7 - t[0] : t[0]) + .5, dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1; x2 -= dx / L * .3; y2 -= dy / L * .3;
        o += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#2f6fd6" stroke-width="' + (0.05 + 0.09 * q).toFixed(3) + '" stroke-linecap="round" opacity="' + (0.4 + 0.4 * q).toFixed(2) + '" marker-end="url(#bkAh)"/>';
      });
      return o + '</svg>';
    }
    function wdl(x) {
      var n = x.n || 0; if (!n) return '<span style="flex:1"></span>';
      var a = Math.round(x.w * 100 / n), z = Math.round(x.l * 100 / n), m = 100 - a - z;
      var seg = function (p, bg, fg) { return p > 0 ? '<i style="font-style:normal;width:' + p + '%;background:' + bg + ';color:' + fg + ';display:flex;align-items:center;justify-content:center;overflow:hidden">' + (p >= 14 ? p + '%' : '') + '</i>' : ''; };
      return '<span style="flex:1;display:flex;height:18px;border-radius:9px;overflow:hidden;font-size:10.5px;font-weight:700">' + seg(a, '#f2f2f2', '#222') + seg(m, '#8a8a8a', '#fff') + seg(z, '#2a2a2a', '#ddd') + '</span>';
    }
    function bookHtml() {
      var h = hist[cur], d = bkLoad(h), adm = !!window.__isAdmin, sm = 'border:0;border-radius:10px;padding:7px 10px;color:#fff;font-size:13px;margin:2px;';
      var tabs = (adm ? [['rep', '📖 Repertuar']] : []).concat([['us', 'Ustalar'], ['sp', '🎮 O‘yinchilar'], ['dv', 'Botlar'], ['col', '🐉 Dragon']]);
      var o = '<div style="display:flex;flex-wrap:wrap;gap:2px;margin-bottom:8px">' + tabs.map(function (t) { return '<button data-a="bksrc:' + t[0] + '" style="' + sm + 'background:' + (BK.src === t[0] ? '#6aa22a' : '#1d1f3a') + '">' + t[1] + '</button>'; }).join('') + '</div>';
      if (d && d.op) o = '<div style="display:flex;align-items:center;gap:8px;margin:-2px 0 8px;padding:6px 8px;border-radius:8px;background:#1d2a14"><div style="flex:1;min-width:0;line-height:1.3"><b style="color:#7cc3ff">📖 ' + esc2(d.op.uz) + '</b><br><span style="font-size:12px;opacity:.7">' + esc2(d.op.ru) + '</span></div><button data-a="bkop:' + d.op.i + '" style="border:0;border-radius:8px;padding:7px 10px;background:#262b66;color:#fff;font-size:13px;white-space:nowrap">▶ O‘rganish</button></div>' + o;
      if (!d || d.load) return o + '<div style="opacity:.7">⏳ Yuklanmoqda…</div>';
      if (d.building && !(d.rows || []).length) return o + '<div style="opacity:.7">Baza yig‘ilmoqda, birozdan so‘ng ochiladi</div>';
      if (d.err || d.error) return o + '<div style="opacity:.7">⚠️ ' + (d.error || 'Server bilan aloqa yo‘q') + '</div>';
      var rows = d.rows || [];
      if (/^(us|sp|dv)$/.test(BK.src)) return o + bzHtml(d);
      if (BK.src === 'rep') {
        if (d.rows && !d.rows.some(function (x) { return x.w > 0; })) bkSug(h, false);   // foiz yo'q — Dragon taklifi
        var E = BK.E[kf(h)] || {}, sum = 0, mxw = 0; Object.keys(E).forEach(function (id) { sum += E[id].w || 0; mxw = Math.max(mxw, E[id].w || 0); });
        if (d.taught) o += '<div style="font-size:12.5px;color:#fde68a;margin-bottom:6px">📚 Bu pozitsiyada o‘rgatilgan yurish ham bor — foiz qo‘yilgan bo‘lsa, repertuar undan ustun</div>';
        if (BK.ed && E[BK.ed]) {
          var e = E[BK.ed], r0 = rows.filter(function (x) { return x.id === BK.ed; })[0] || {};
          o += '<div style="background:#1d1f3a;border-radius:12px;padding:10px;margin-bottom:8px"><div style="display:flex;align-items:center;gap:8px"><b style="font:800 16px ui-monospace,monospace">' + r0.t + '</b><input id="bkW" type="range" min="0" max="100" step="5" value="' + e.w + '" oninput="var q=document.getElementById(\'bkWv\');if(q)q.textContent=this.value" style="flex:1;accent-color:#22c55e"><b id="bkWv" style="min-width:30px;text-align:right">' + e.w + '</b></div>' +
            '<div style="font-size:12px;opacity:.75;margin-top:4px">' + (e.w && e.w >= mxw ? 'King Kong shuni o‘ynaydi' : 'zaxira yurish') + (r0.st ? ' · ✅ ' + r0.st.w + ' · ❌ ' + r0.st.l + ' · 🤝 ' + r0.st.d : '') + (e.lock && e.w ? ' · 🔒 qo‘lda' : '') + '</div>' +
            '<div style="margin-top:6px">' + ['!!', '!', '!?', '?!', '?', '??'].map(function (k2) { return '<button data-a="bkmk:' + k2 + '" style="' + sm + 'background:' + (e.mk === k2 ? '#6aa22a' : '#262b66') + '">' + k2 + '</button>'; }).join('') + '</div>' +
            '<input id="bkN" placeholder="📝 izoh" value="' + String(e.note || '').replace(/"/g, '&quot;') + '" style="width:100%;margin-top:6px;border:0;border-radius:10px;padding:8px;background:#262b66;color:#fff;font-size:13px">' +
            '<div style="display:flex;gap:6px;margin-top:8px"><button data-a="bkplay:' + BK.ed + '" style="' + sm + 'background:#262b66;flex:1">▶ O‘ynash</button><button data-a="bkclose" style="' + sm + 'background:#262b66;flex:1">Yopish</button><button data-a="bksave" style="' + sm + 'background:#16a34a;flex:1;font-weight:800">💾 Saqlash</button></div>' + (BK.msg ? '<div style="margin-top:6px;font-size:13px">' + BK.msg + '</div>' : '') + '</div>';
        }
        o += '<div style="display:flex;font-size:11.5px;opacity:.6;padding:0 4px 4px"><span style="width:70px">Yurish</span><span style="width:86px">King Kong</span><span style="flex:1;text-align:right">natija</span></div>';
        o += rows.map(function (x) {
          var e = E[x.id] || { w: 0 }, pct = sum ? Math.round(e.w * 100 / sum) : 0;
          return '<div data-a="bked:' + x.id + '" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:7px 4px;border-bottom:1px solid #22264d;cursor:pointer;' + (BK.ed === x.id ? 'background:#2c4a1c;' : '') + '"><b style="width:70px;font-family:ui-monospace,monospace;color:' + (e.w ? '#9be89b' : '#c7c2ff') + '">' + x.t + '</b><span style="width:86px;flex:none;font-size:12px;white-space:nowrap">' + (e.w ? (e.sug || e.auto ? '<span style="color:#fde68a">' : '') + e.w + (e.sug || e.auto ? '</span>' : '') : '—') + '<i style="display:block;height:4px;border-radius:2px;background:#22c55e;margin-top:3px;width:' + e.w + '%"></i></span><b style="width:34px;flex:none;text-align:center;font-size:17px;color:' + ({ '!!': '#22c55e', '!': '#86efac', '!?': '#fde047', '?!': '#fbbf24', '?': '#f87171', '??': '#ef4444' }[e.mk] || '#fff') + '">' + (e.mk || '') + '</b><span style="flex:1;text-align:right;font-size:11.5px;opacity:.8">' + (x.st ? '✅' + x.st.w + ' ❌' + x.st.l + ' 🤝' + x.st.d : '') + (x.trap ? ' 🪤' : '') + (e.note ? ' 📝' : '') + '</span>' + opSm(x) + '</div>';
        }).join('');
        var anyAuto = Object.keys(E).some(function (id) { return E[id].auto; }), anySug = Object.keys(E).some(function (id) { return E[id].sug; }), sgl = BK.sg && BK.sg[kf(h)] && BK.sg[kf(h)].load;
        if (anyAuto && !anySug) o += '<div style="font-size:12.5px;color:#fde68a;margin-top:8px">Sariq foizlar avtomatik qo‘yilgan, hali tekshirilmagan. To‘g‘ri bo‘lsa — Saqlash.</div>';
        if (anySug) o += '<div style="font-size:12.5px;color:#fde68a;margin-top:8px">Sariq foizlar — dvigatel taklifi, hali saqlanmagan. Tekshirib, kerak bo‘lsa to‘g‘rilang va saqlang.</div>';
        o += '<div style="display:flex;gap:6px;margin-top:8px"><button data-a="bksug" style="' + sm + 'background:#262b66;flex:1">' + (sgl ? '⏳ Dragon baholayapti…' : '🐉 Dragon bilan to‘ldirish') + '</button>' + (anySug || anyAuto ? '<button data-a="bksaveall" style="' + sm + 'background:#16a34a;flex:1;font-weight:800">💾 Hammasini saqlash</button>' : '') + '</div>';
        if (BK.msg && !BK.ed) o += '<div style="margin-top:6px;font-size:13px">' + BK.msg + '</div>';
        return o + '<div style="font-size:11.5px;opacity:.65;margin-top:6px">Yurishni bossangiz — foiz, belgi va izoh. King Kong eng katta foizli yurishni o‘ynaydi; tenglar bo‘lsa — ular orasidan.</div>';
      }
      if (!rows.length) return o + '<div style="opacity:.7;padding:6px 2px">' + (BK.src === 'col' ? 'nazariya bazasida bu pozitsiya yo‘q' : 'Bu pozitsiyada hali partiya yo‘q') + '</div>';
      if (BK.src === 'col') return o + rows.map(function (x) { return '<div data-a="bkplay:' + x.id + '" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 4px;border-bottom:1px solid #22264d;cursor:pointer"><b style="width:70px;font-family:ui-monospace,monospace">' + x.t + '</b><span style="flex:1">' + x.tag + '</span><span style="opacity:.7;font-size:12px">' + (x.n ? x.n.toLocaleString() + ' marta' : '') + '</span>' + opSm(x) + '</div>'; }).join('');
      return o;
    }
    // partiyalar bazasi: davom kartalari (kichik doska, kim ko'p yutgan — ustun) va shu holat uchragan partiyalar
    var fmN = function (n) { return String(n || 0).replace(/\B(?=(\d{3})+$)/g, ' '); };
    function bzCss() {
      if (document.getElementById('bzpCss')) return; var t = document.createElement('style'); t.id = 'bzpCss';
      t.textContent = '#spBd .bzG{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 -4px}#spBd .bzC{background:#1d1f3a;border-radius:8px;overflow:hidden;cursor:pointer;min-width:0}#spBd .bzH{display:flex;align-items:center;justify-content:space-between;padding:5px 7px 5px 0}#spBd .bzH b{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#spBd .bzH i{font:700 12px system-ui,Roboto,sans-serif;background:#3b82f6;border-radius:0 6px 6px 0;padding:2px 8px}' +
        '#spBd .bzR{display:flex}#spBd .bzU{width:26px;flex:none;position:relative;background:#2b2b31;overflow:hidden}#spBd .bzU i{position:absolute;left:0;right:0;background:#f1f1f1}#spBd .bzU span{position:absolute;left:0;right:0;text-align:center;font:700 10px system-ui,Roboto,sans-serif}#spBd .bzB{flex:1;min-width:0;display:grid;grid-template-columns:repeat(8,1fr);aspect-ratio:1}#spBd .bzB i{position:relative;display:block;aspect-ratio:1}#spBd .bzB u{position:absolute;inset:8%;border-radius:50%;box-shadow:0 1px 1px #0007}#spBd .bzB .w{background:radial-gradient(circle,#fff 0 28%,#d5d5d5 30% 34%,#fafafa 36% 60%,#cfcfcf 64%)}#spBd .bzB .q{background:radial-gradient(circle,#333 0 28%,#666 30% 34%,#2a2a2a 36% 60%,#111 64%)}#spBd .bzB .k:after{content:"";position:absolute;inset:24%;border:2px solid #d9a400;border-radius:50%}' +
        '#spBd .bzF{padding:5px 7px 6px;font-size:11.5px;line-height:1.35;color:#c5cbe8}#spBd .bzF em{display:block;font-style:normal;color:#7cc3ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#spBd .bzT{font-size:13.5px;font-weight:700;margin:12px 0 4px}#spBd .bzP{display:flex;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px solid #3a4b32;cursor:pointer}#spBd .bzP>span{flex:1;min-width:0}#spBd .bzP b{display:block;font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#spBd .bzP small{display:block;font-size:11.5px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#spBd .bzP i{flex:none;font:700 12px system-ui,Roboto,sans-serif;width:38px;text-align:center;border-radius:6px;padding:4px 0}#spBd .bzS{font-size:12px;opacity:.75;margin:0 0 7px}#spBd .bzL{max-height:62vh;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}#spBd .bzO{display:flex;gap:5px;overflow-x:auto;scrollbar-width:none;margin:0 0 4px}#spBd .bzO button{flex:none;border:0;border-radius:9px;padding:7px 10px;background:#1d1f3a;color:#fff;font:600 12.5px system-ui,Roboto,sans-serif}#spBd .bzO .on{background:#6aa22a}';
      document.head.appendChild(t);
    }
    function bzCard(x, tot) {
      var z = x.w + x.l, w = z ? Math.round(x.w * 100 / z) : 50, GS = gameSkin(), cl = GS.rc || ['#f0c79a', '#7a3015'], o = '', p = Math.round(x.n * 100 / (tot || 1));
      for (var a = 0; a < 64; a++) { var i = flip ? 63 - a : a, v = x.b[i], dk = ((i >> 3) + (i & 7)) % 2; o += '<i style="background:' + (dk && (i === x.from || i === x.to) ? '#a8791a' : cl[dk]) + '">' + (v ? '<u class="' + (v > 0 ? 'w' : 'q') + (Math.abs(v) === 2 ? ' k' : '') + '"></u>' : '') + '</i>'; }
      var lab = function (n, wh) { return n < 10 ? '' : '<span style="' + (wh !== flip ? 'bottom' : 'top') + ':2px;color:' + (wh ? '#222' : '#fff') + '">' + n + '%</span>'; };
      return '<div class="bzC" data-a="bkplay:' + x.id + '"><div class="bzH"><i>' + (p < 1 ? '&lt;1' : p) + '%</i><b>' + sq(x.from >> 3, x.from & 7) + (x.cap ? ':' : '-') + sq(x.to >> 3, x.to & 7) + '</b></div><div class="bzR"><div class="bzU"><i style="' + (flip ? 'top' : 'bottom') + ':0;height:' + w + '%"></i>' + lab(100 - w, false) + lab(w, true) + '</div><div class="bzB">' + o + '</div></div><div class="bzF">' + (x.op ? '<em>' + esc2(x.op) + '</em>' : '') + 'Durang ' + Math.round(x.d * 100 / x.n) + '% · ' + fmN(x.n) + ' partiya</div></div>';
    }
    function bzHtml(d) {
      bzCss(); var rows = d.rows || [], G = d.games || [], nmS = { us: 'Ustalar bazasi', sp: 'O‘yinchilar bazasi', dv: 'Botlar va dvigatellar' }[BK.src];
      if (!d.total) return '<div style="opacity:.75;padding:6px 2px">' + nmS + (d.all ? ' (' + fmN(d.all) + ' partiya)' : '') + ': bu holat hali uchramagan</div>';
      var o = '<div class="bzS">' + nmS + ': bu holat ' + fmN(d.total) + ' partiyada uchragan (jami ' + fmN(d.all) + ')</div>', k = kf(hist[cur]), sh = BK.all === k ? rows : rows.slice(0, 6);
      o += '<div class="bzG">' + sh.map(function (x) { return bzCard(x, d.total); }).join('') + '</div>';
      if (rows.length > sh.length) o += '<button data-a="bzall" style="border:0;border-radius:10px;padding:9px;width:100%;margin-top:7px;background:#262b66;color:#fff;font-size:13.5px">Yana ' + (rows.length - sh.length) + ' ta yurish</button>';
      // partiyalar ro'yxati o'z oynasida suriladi: pastga yetganda keyingi 30 tasi o'zi qo'shiladi
      var Lk = k + '|' + BK.src + '|' + (BK.sort || 'new'), L = BK.L;
      if (!L || L.k !== Lk) { L = BK.L = { k: Lk, items: (BK.sort || 'new') === 'new' ? G.slice() : [], total: (BK.sort || 'new') === 'new' ? d.total : null, y: 0, h: hist[cur] }; if (!L.items.length) setTimeout(function () { bzMore(L); }, 0); }
      o += '<div class="bzT">Shu holat uchragan partiyalar' + (L.total == null ? '' : ' · ' + fmN(L.total)) + '</div><div class="bzO">' + [['new', 'Yangi'], ['old', 'Eski'], ['w', 'Oq yutgan'], ['l', 'Qora yutgan'], ['d', 'Durang']].map(function (x) { return '<button data-a="bzsort:' + x[0] + '"' + ((BK.sort || 'new') === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>';
      o += '<div class="bzL" id="bzL">' + L.items.map(bzRow).join('') + '<div id="bzE" style="padding:9px;text-align:center;font-size:12.5px;opacity:.7">' + bzEnd(L) + '</div></div>';
      return BK.msg ? '<div style="margin-bottom:6px;font-size:13px;color:#fde68a">' + esc2(BK.msg) + '</div>' + o : o;
    }
    function bzRow(x, i) {
      var R3 = { 1: ['1-0', '#f1f1f1', '#222'], 2: ['½-½', '#6b7280', '#fff'], 3: ['0-1', '#2b2b31', '#fff'] }, c = R3[x.r] || R3[2], sub = x.t !== undefined ? [x.t, x.y || ''].filter(Boolean).join(' · ') : x.d ? new Date(x.d).toLocaleDateString('ru-RU') : '';
      return '<div class="bzP" data-bz="' + i + '"><i style="background:' + c[1] + ';color:' + c[2] + '">' + c[0] + '</i><span><b>' + esc2(x.w) + (x.we ? ' ' + x.we : '') + ' – ' + esc2(x.b) + (x.be ? ' ' + x.be : '') + '</b><small>' + esc2(sub) + ' · ' + (Math.floor(x.p / 2) + 1) + '-yurishda</small></span></div>';
    }
    function bzEnd(L) { return L.err ? 'Yuklanmadi, qayta suring' : L.total == null || L.load ? 'Yuklanmoqda…' : !L.total ? 'Bunday partiya yo‘q' : L.items.length < L.total ? fmN(L.items.length) + ' / ' + fmN(L.total) : 'Hammasi shu: ' + fmN(L.total); }
    function bzMore(L) {
      if (!L || L.load || (L.total != null && L.items.length >= L.total)) return; L.load = 1; L.err = 0; var p = L.k.split('|'), sort = p.pop(), src = p.pop();
      var done = function () { if (BK.L !== L || !alive()) return; var e = document.getElementById('bzE'); if (e) e.textContent = bzEnd(L); };
      fetch('/api/baza/royxat', { method: 'POST', headers: hd(), body: JSON.stringify({ board: toEng(L.h.b), side: L.h.t, src: src, sort: sort, off: L.items.length }) }).then(function (r) { return r.json(); }).then(function (j) {
        L.load = 0; if (!j || j.error || !j.games) { L.err = 1; return done(); }
        var first = L.total == null, n = L.items.length; L.total = j.total; L.items = L.items.concat(j.games); if (BK.L !== L || !alive()) return; if (first) return draw();
        var e = document.getElementById('bzE'); if (e) { var t = document.createElement('div'); t.innerHTML = j.games.map(function (x, i) { return bzRow(x, n + i); }).join(''); while (t.firstChild) e.parentNode.insertBefore(t.firstChild, e); } done();
      }).catch(function () { L.load = 0; L.err = 1; done(); });
    }
    function bzWire() {
      var b = document.getElementById('bzL'), L = BK.L; if (!b || !L) return; b.scrollTop = L.y || 0;
      b.onscroll = function () { L.y = b.scrollTop; if (b.scrollTop + b.clientHeight > b.scrollHeight - 500) bzMore(L); };
      b.onclick = function (e) { var x = e.target.closest('[data-bz]'); if (x) bzOpen(+x.getAttribute('data-bz')); };
    }
    // partiyani shu holatdan ochish; ⬅️ bosilganda oldingi tahlil joyiga qaytadi
    function bzOpen(i) {
      var x = BK.L && BK.L.items[i]; if (!x) return; BK.msg = '';
      var keep = { hist: hist, cur: cur, flip: flip, GI: GI, src: BK.src, sort: BK.sort, L: BK.L, all: BK.all, top: ov.scrollTop, g: g }, fail = function () { BK.msg = 'Partiya ochilmadi, qayta urinib ko‘ring'; if (alive()) draw(); };
      fetch(x.key ? '/api/archive/replay?key=' + x.key : '/api/baza/ochish?id=' + x.id, { headers: hd() }).then(function (r) { return r.json(); }).then(function (j) {
        if (!alive()) return; if (!j || j.error) return fail();
        if (x.key) j = { white: j.w, black: j.b, winner: j.win, start: j.o, first: j.f, info: x.d ? new Date(x.d).toLocaleDateString('ru-RU') : '', moves: j.m.map(function (a) { return { from: { r: a[0], c: a[1] }, to: { r: a[2], c: a[3] }, captures: (a[4] || []).map(function (c) { return { r: c[0], c: c[1] }; }) }; }) };
        // `at` — arxiv bosqichi: ko'p urishli yurish bir nechta bosqich
        var n = 0, k = 0, M = j.moves; while (k < M.length && n < x.p) { k++; while (k < M.length && (M[k - 1].captures || []).length && (M[k].captures || []).length && M[k].from.r === M[k - 1].to.r && M[k].from.c === M[k - 1].to.c) k++; n++; }
        j.at = k; j.flip = flip; j.onClose = function () { window.spBoard(Object.assign({}, keep.g || {}, { resume: keep })); }; if (g && g.workshop) j.workshop = g.workshop;
        window.spBoard(j);
      }).catch(fail);
    }
    function esc2(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function opSm(x) { return x.op ? '<small style="flex-basis:100%;font:400 11px Arial;color:#9aa3d9;margin-top:-2px">' + esc2(x.op) + '</small>' : ''; }
    function bkAct(n, v) {
      if (n === 'bkop') { var go = function () { if (window.spDebut) window.spDebut(+v); }; if (window.spDebut) go(); else { var sd = document.createElement('script'); sd.src = '/debyut.js?v=3'; sd.onload = go; document.head.appendChild(sd); } return; }
      var h = hist[cur], E = BK.E[kf(h)] || {};
      var rd = function () { var w = document.getElementById('bkW'), nt = document.getElementById('bkN'); if (BK.ed && E[BK.ed]) { if (w) E[BK.ed].w = +w.value; if (nt) E[BK.ed].note = nt.value; } };
      if (n === 'bzall') BK.all = kf(h);
      else if (n === 'bzsort') BK.sort = v;
      else if (n === 'bksrc') { BK.src = v; BK.ed = null; BK.msg = ''; }
      else if (n === 'bked') { rd(); BK.ed = BK.ed === v ? null : v; BK.msg = ''; if (BK.ed && !E[v]) E[v] = { w: 0, mk: '', note: '' }; }
      else if (n === 'bkclose') { BK.ed = null; BK.msg = ''; }
      else if (n === 'bksug') { bkSug(h, true); BK.msg = ''; }
      else if (n === 'bksaveall') {
        rd(); Object.keys(E).forEach(function (id) { E[id].lock = true; }); BK.msg = '⏳';
        fetch('/api/kkrep/set', { method: 'POST', headers: hd(), body: JSON.stringify({ sc: 'all', board: toEng(h.b), side: h.t, moves: E, why: '🐉 Dragon taklifi' }) }).then(function (r) { return r.json(); }).then(function (j) { BK.msg = j && j.ok ? '✅ Saqlandi' : '⚠️ ' + ((j && j.error) || 'xato'); if (j && j.ok) Object.keys(E).forEach(function (id) { delete E[id].sug; delete E[id].auto; }); delete BK.D[bkKey(h)]; draw(); });
      }
      else if (n === 'bkmk') { rd(); if (E[BK.ed]) E[BK.ed].mk = E[BK.ed].mk === v ? '' : v; }
      else if (n === 'bksave') {
        rd(); Object.keys(E).forEach(function (id) { E[id].lock = true; }); BK.msg = '⏳';
        fetch('/api/kkrep/set', { method: 'POST', headers: hd(), body: JSON.stringify({ sc: 'all', board: toEng(h.b), side: h.t, moves: E }) }).then(function (r) { return r.json(); }).then(function (j) { BK.msg = j && j.ok ? '✅ Saqlandi' : '⚠️ ' + ((j && j.error) || 'xato'); if (j && j.ok) Object.keys(E).forEach(function (id) { delete E[id].sug; delete E[id].auto; }); delete BK.D[bkKey(h)]; try { Telegram.WebApp.HapticFeedback.notificationOccurred('success'); } catch (e) {} draw(); });
      }
      else if (n === 'bkplay') {
        var ft = v.split('-').map(Number), ms = legal(h.b, h.t), m = ms.filter(function (x) { var a = x.path[0], z = x.path[x.path.length - 1]; return a[0] * 8 + a[1] === ft[0] && z[0] * 8 + z[1] === ft[1]; })[0];
        if (m) { BK.ed = null; BK.msg = ''; play(m); return; }
      }
      draw();
    }
    // ---------- ⚙️ Dvigatel sozlamalari, strelkalar, chizish, FEN/PDN (lichess kabi)
    var DR = { on: false, col: 0, from: null }, SH = {}, DCOL = ['#15781b', '#b0302a', '#2f6fd6', '#e6a700'];
    var TV = [0.5, 1, 2, 3, 5, 10], PLV = [4, 6, 8, 10, 12];
    function rgTxt(n, v) { return n === 't' ? TV[v] + 's' : n === 'mpv' ? v + ' / 7' : PLV[v] + ''; }
    function rgSet(n, v) {
      if (n === 't') { var t = TV[v]; if (t > 3 && !window.__prem && !window.__isAdmin) { if (window.premGo) window.premGo(); draw(); return; } S.t = t; }
      else if (n === 'mpv') S.mpv = v; else if (n === 'pl') S.pl = PLV[v];
      sv(); draw(); analyzeCur();
    }
    function engHtml(sm) {
      var row = function (lb, inner) { return '<div style="display:flex;align-items:center;gap:10px;margin:9px 0;font-size:14px"><span style="width:118px;flex:none">' + lb + '</span>' + inner + '</div>'; };
      var tg = function (k2, on) { return '<span data-a="tog:' + k2 + '" style="flex:none;display:inline-block;width:42px;height:24px;border-radius:12px;background:' + (on ? '#6aa22a' : '#555') + ';position:relative;cursor:pointer"><span style="position:absolute;top:3px;' + (on ? 'right:3px' : 'left:3px') + ';width:18px;height:18px;border-radius:50%;background:#fff"></span></span>'; };
      var o = row('Dvigatel', '<span style="flex:1;border:2px solid #3b82f6;border-radius:8px;padding:6px 10px;background:#1d1f3a">🐉 Dragon · server</span>' + tg('engine', S.engine));
      o += row('Variantlar soni', '<input type="range" data-rg="mpv" min="1" max="7" step="1" value="' + (S.mpv || 1) + '" style="flex:1;accent-color:#3b82f6"><b style="width:44px;text-align:right">' + (S.mpv || 1) + ' / 7</b>');
      o += '<div style="font-size:12px;opacity:.65;margin:12px 0 2px;letter-spacing:.5px">STRELKALAR</div>';
      o += row('Eng yaxshi yurish', '<span style="flex:1"></span>' + tg('arrow', S.arrow));
      o += row('2–3-variantlar', '<span style="flex:1;font-size:12px;opacity:.7">ingichka strelka</span>' + tg('aa', S.aa !== false));
      o += row('📖 Baza yurishlari', '<span style="flex:1;font-size:12px;opacity:.7">ko‘k, ' + 3 + ' ta</span>' + tg('bka', !!S.bka));
      o += row('Oxirgi yurish', '<span style="flex:1"></span>' + tg('alm', S.alm !== false));
      o += '<div style="font-size:12px;opacity:.65;margin:12px 0 2px;letter-spacing:.5px">O‘Z STRELKALARIM</div>';
      o += row('✏️ Chizish', '<span style="flex:1;display:flex;gap:8px">' + DCOL.map(function (c, i) { return '<span data-a="drc:' + i + '" style="cursor:pointer;width:26px;height:26px;border-radius:50%;background:' + c + ';' + (DR.on && DR.col === i ? 'outline:3px solid #fff' : '') + '"></span>'; }).join('') + '</span>' + '<span data-a="drw" style="flex:none;display:inline-block;width:42px;height:24px;border-radius:12px;background:' + (DR.on ? '#6aa22a' : '#555') + ';position:relative;cursor:pointer"><span style="position:absolute;top:3px;' + (DR.on ? 'right:3px' : 'left:3px') + ';width:18px;height:18px;border-radius:50%;background:#fff"></span></span>');
      o += '<div style="font-size:12px;opacity:.75">Katakdan katakka bosing — strelka, bir katakni ikki marta — doira. ' + (DR.on ? '<b style="color:#9be89b">Chizish yoqiq</b> — yurish uchun o‘chiring.' : '') + '</div><div style="margin-top:6px"><button data-a="drclr" style="' + sm + '">🧽 Tozalash</button></div>';
      return o;
    }
    function arrowEl(f, t, col, w, op, id) {
      var x1 = f[1] + .5, y1 = f[0] + .5, x2 = t[1] + .5, y2 = t[0] + .5, dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1; x2 -= dx / L * .3; y2 -= dy / L * .3;
      return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" opacity="' + op + '" marker-end="url(#' + id + ')"/>';
    }
    function mkr(id, col) { return '<marker id="' + id + '" markerWidth="3" markerHeight="3" refX="1.6" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3z" fill="' + col + '"/></marker>'; }
    function fl(q) { return flip ? [7 - q[0], 7 - q[1]] : q; }
    function shapesSvg(k) {
      var L = SH[k] || [], o = '', d = '';
      DCOL.forEach(function (c, i) { d += mkr('drA' + i, c); });
      L.forEach(function (z) {
        var f = fl(z.f), t = fl(z.t);
        if (f[0] === t[0] && f[1] === t[1]) o += '<circle cx="' + (f[1] + .5) + '" cy="' + (f[0] + .5) + '" r=".44" fill="none" stroke="' + DCOL[z.c] + '" stroke-width=".07" opacity=".85"/>';
        else o += arrowEl(f, t, DCOL[z.c], .13, .8, 'drA' + z.c);
      });
      if (DR.on && DR.from) { var q = fl(DR.from); o += '<rect x="' + q[1] + '" y="' + q[0] + '" width="1" height="1" fill="' + DCOL[DR.col] + '" opacity=".35"/>'; }
      return o ? '<svg viewBox="0 0 8 8" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none"><defs>' + d + '</defs>' + o + '</svg>' : '';
    }
    function drClick(r, c) {
      var k = kf(hist[cur]);
      if (!DR.from) { DR.from = [r, c]; draw(); return; }
      var f = DR.from, L = SH[k] = SH[k] || []; DR.from = null;
      var i = L.findIndex(function (z) { return z.f[0] === f[0] && z.f[1] === f[1] && z.t[0] === r && z.t[1] === c; });
      if (i >= 0) { if (L[i].c === DR.col) L.splice(i, 1); else L[i].c = DR.col; } else L.push({ f: f, t: [r, c], c: DR.col });
      draw();
    }

    // Reels uses a separate dialog, so engine redraws cannot reset input fields.
    var reelOpen=null;
    function analysisReel(){
      if(reelOpen&&reelOpen.isConnected)return;
      if(hist.length<2){alert('Avval kamida bitta yurish qiling.');return;}
      if(panel==='edit'){alert('Avval pozitsiyani saqlang.');return;}
      if(AU.run)auStop('⏸ To‘xtatildi');
      var history=hist.slice(),current=cur,flipped=flip;
      var layer=document.createElement('div');reelOpen=layer;
      layer.style.cssText='position:fixed;inset:0;z-index:2147483400;background:#090818bb;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box';
      var bt='border:0;border-radius:9px;padding:11px;background:#35305a;color:#fff;font-weight:700;font-size:14px;cursor:pointer';
      var field='width:100%;box-sizing:border-box;border:1px solid #51486e;border-radius:8px;background:#29243e;color:#fff;padding:9px;font-size:15px';
      var row='display:flex;gap:8px;align-items:center;margin:7px 0';
      layer.innerHTML='<div role="dialog" aria-modal="true" aria-label="Reels yaratish" style="width:min(100%,440px);max-height:90dvh;overflow-y:auto;border:1px solid #746394;border-radius:15px;padding:14px;background:#211b36;color:#fff;font:14px Arial,sans-serif;box-sizing:border-box">'+
      '<div style="'+row+';justify-content:space-between"><b style="font-size:19px">🎬 Reels yaratish</b><button data-reel="close" style="'+bt+'">✕</button></div>'+
      '<div style="color:#c6badc;margin-bottom:10px">Vertikal video · MP4 · 720×1280</div>'+
      '<label>Video nomi<input data-reel="title" maxlength="32" value="Shashka tahlili" style="'+field+'"></label>'+
      '<div style="'+row+'"><label style="flex:1;min-width:0">Oq<input data-reel="white" maxlength="32" placeholder="Oq" style="'+field+'"></label><label style="flex:1;min-width:0">Qora<input data-reel="black" maxlength="32" placeholder="Qora" style="'+field+'"></label></div>'+
      '<label>Yurishlar<select data-reel="range" style="'+field+'"><option value="all">Barcha yurishlar</option><option value="current">Hozirgi holatgacha</option><option value="part">Tanlangan kombinatsiya</option></select></label>'+
      '<div data-reel="limits" hidden style="'+row+'"><label style="flex:1">Boshlanish (yarim yurish)<input data-reel="from" type="number" min="1" max="'+(history.length-1)+'" value="1" style="'+field+'"></label><label style="flex:1">Oxiri<input data-reel="to" type="number" min="1" max="'+(history.length-1)+'" value="'+(history.length-1)+'" style="'+field+'"></label></div>'+
      '<div style="'+row+'"><label style="flex:1">Tezlik<select data-reel="speed" style="'+field+'"><option value="slow">Sekin</option><option value="normal" selected>O‘rtacha</option><option value="fast">Tez</option></select></label><label style="flex:1">Doska<select data-reel="theme" style="'+field+'"><option value="wood">Yog‘och</option><option value="green">Yashil</option><option value="blue">Ko‘k</option><option value="classic">Klassik</option></select></label></div>'+
      '<label>Musiqa<select data-reel="music" style="'+field+'"><option value="none">Musiqasiz</option></select></label>'+
      '<div style="'+row+'"><label style="flex:1;min-width:0;text-align:center;display:block;cursor:pointer;'+bt+';background:#49406e">📂 Fayldan musiqa tanlash<input type="file" data-reel="musicfile" accept=".mp3,.m4a,.wav,.mp4,audio/mpeg,audio/mp4,audio/wav,video/mp4" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden"></label></div>'+
      '<div data-reel="musicpicked" hidden style="overflow-wrap:anywhere;padding:6px 0;color:#d2c9e8"><span data-reel="musicname"></span><audio data-reel="musicpreview" controls preload="metadata" style="display:block;width:100%;height:36px;margin:6px 0"></audio><button data-reel="uploadmusic" style="'+bt+';width:100%;background:#478148">⬆ Musiqani yuklash</button><button data-reel="cancelmusic" style="'+bt+';width:100%;margin-top:4px">Bekor qilish</button></div>'+
      '<div style="font-size:11px;color:#c6badc;margin:4px 0">MP3, M4A, WAV yoki MP4 audio · 4 MB gacha · foydalanishga ruxsatingiz bor faylni tanlang.</div>'+
      '<div style="'+row+'"><label style="flex:1">Musiqa balandligi<input data-reel="volume" type="range" min="0" max="100" value="35" style="width:100%"></label></div>'+
      '<div style="'+row+'"><label><input data-reel="arrows" type="checkbox" checked> Yurish strelkalari</label></div><div style="'+row+'"><label><input data-reel="effects" type="checkbox" checked> Yurish va urish ovozlari</label></div>'+
      '<button data-reel="create" style="'+bt+';width:100%;background:#478148">🎬 Video yaratish</button><div data-reel="status" role="status" style="padding:8px 0;color:#ebd5a0"></div>'+
      '<div data-reel="actions" hidden><div style="'+row+'"><button data-reel="download" style="'+bt+';flex:1">⬇ Yuklash</button><button data-reel="send" style="'+bt+';flex:1">📨 Botga yuborish</button></div><button data-reel="chats" style="'+bt+';width:100%">Guruh / kanal tanlash</button><div data-reel="dest" hidden><select data-reel="target" style="'+field+'"></select><button data-reel="sendchat" style="'+bt+';width:100%;margin-top:6px">Tanlangan chatga yuborish</button></div></div></div>';
      document.body.appendChild(layer);
      function q(k){return layer.querySelector('[data-reel="'+k+'"]');}
      function msg(t){q('status').textContent=t;}
      var previewUrl=null;function close(){q('musicpreview').pause();if(previewUrl)URL.revokeObjectURL(previewUrl);layer.remove();reelOpen=null;}
      q('close').onclick=close;
      var range=q('range');function showRange(){var limits=q('limits'),show=range.value==='part';limits.hidden=!show;limits.style.display=show?'flex':'none';}range.onchange=showRange;showRange();
      if(current>0)q('to').value=current;
      var selected=window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initData;
      if(!selected){msg('Telegram orqali kirish talab qilinadi.');q('create').disabled=true;}
      var base='/api/weekly/analysis-reel',job=null,working=false,uploadingMusic=false,chosenMusic=null,musicReady=!!selected,sending=false;
      function musicControls(){q('musicfile').disabled=!musicReady||uploadingMusic||working||sending;q('uploadmusic').disabled=!musicReady||!chosenMusic||uploadingMusic||working||sending;q('create').disabled=!musicReady||uploadingMusic||working||sending;}
      function json(url,body){return fetch(url,{method:body===undefined?'GET':'POST',headers:hd(),body:body===undefined?undefined:JSON.stringify(body)}).then(function(r){return r.json().then(function(d){if(!r.ok||d.error)throw Error(d.error||'unavailable');return d;});});}
      function error(e){var labels={admin:'Hozircha video yaratish faqat adminlar uchun.',busy:'Video generator band. Birozdan so‘ng qayta urining.',invalid_moves:'Yurishlar qoidaga mos emas yoki urish tugallanmagan.',render_failed:'Video yaratilmadi. Qayta urinib ko‘ring.',not_found:'Video muddati tugagan. Qayta yarating.',send_failed:'Telegramga yuborilmadi. Botni ochib /start bosing yoki chat ruxsatlarini tekshiring.',forbidden:'Bu chatga yuborish uchun admin ruxsati kerak.',auth:'Telegram orqali qayta kiring.',audio_invalid:'Audio fayl o‘qilmadi. MP3, M4A, WAV yoki MP4 formatini tekshiring.',audio_busy:'Audio generator band. Qayta urinib ko‘ring.',audio_limit:'Musiqa kutubxonasi to‘lgan (24 ta). Eski trekni haftalik Reels musiqa bo‘limidan o‘chiring.',audio_storage:'Musiqa saqlanmadi.',audio_missing:'Musiqa topilmadi.'};return labels[e.message]||'Server bilan aloqa xatosi. Qayta urinib ko‘ring.';}
      function addTrack(id,name){var sel=q('music'),exists=Array.prototype.some.call(sel.options,function(o){return o.value===id;});if(!exists){var o=document.createElement('option');o.value=id;o.textContent=name;sel.appendChild(o);}}
      function readMusic(file){return new Promise(function(resolve,reject){var reader=new FileReader();reader.onload=function(){var data=String(reader.result||''),at=data.indexOf(',');if(at<0)return reject(Error('audio_invalid'));resolve(data.slice(at+1));};reader.onerror=function(){reject(Error('audio_invalid'));};reader.readAsDataURL(file);});}
      musicReady=false;musicControls();
      if(selected)json(base+'-options').then(function(d){(d.tracks||[]).forEach(function(t){addTrack(t.id,t.name);});musicReady=true;musicControls();}).catch(function(e){msg(error(e));musicControls();});
      q('musicfile').onchange=function(){
        var file=this.files&&this.files[0];if(!file)return;
        if(!file.size||file.size>4*1024*1024){this.value='';msg('Musiqa fayli 4 MB dan oshmasligi va bo‘sh bo‘lmasligi kerak.');return;}
        if(previewUrl){q('musicpreview').pause();URL.revokeObjectURL(previewUrl);}
        chosenMusic=file;previewUrl=URL.createObjectURL(file);q('musicpreview').src=previewUrl;q('musicpicked').hidden=false;q('musicname').textContent=file.name;
        musicControls();msg('Fayl tanlandi. Tinglang va «Musiqani yuklash»ni bosing.');
      };
      q('cancelmusic').onclick=function(){if(uploadingMusic)return;chosenMusic=null;q('musicfile').value='';q('musicpreview').pause();q('musicpreview').removeAttribute('src');q('musicpreview').load();if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}q('musicpicked').hidden=true;musicControls();msg('Fayl tanlovi bekor qilindi.');};
      q('uploadmusic').onclick=async function(){
        if(!chosenMusic||!musicReady||uploadingMusic||working||sending)return;
        var file=chosenMusic;uploadingMusic=true;musicControls();msg('⏳ Musiqa yuklanmoqda…');
        try{var data=await readMusic(file),name=file.name.replace(/\.[^.]+$/,'').slice(0,60)||'Musiqa';var result=await json('/api/weekly/music-upload',{name:name,data:data});if(!result.ok||!result.id)throw Error('audio_invalid');addTrack(result.id,name);q('music').value=result.id;chosenMusic=null;q('musicfile').value='';msg('✅ Musiqa saqlandi va video uchun tanlandi.');}
        catch(e){msg(error(e));}
        finally{uploadingMusic=false;musicControls();}
      };
      function poll(){if(!layer.isConnected)return;json(base+'?id='+encodeURIComponent(job)).then(function(d){if(!layer.isConnected)return;if(d.status==='ready'){working=false;musicControls();q('actions').hidden=false;msg('✅ Video tayyor. Yuklang yoki yuboring.');}else if(d.status==='error'){throw Error(d.error||'render_failed');}else setTimeout(poll,2000);}).catch(function(e){working=false;musicControls();msg(error(e));});}
      q('create').onclick=function(){
        if(working||uploadingMusic||sending||!musicReady)return;
        if(chosenMusic){msg('Avval tanlangan musiqani yuklang yoki boshqa fayl tanlashni bekor qiling.');return;}
        var a=1,b=history.length-1;
        if(range.value==='current')b=current;
        if(range.value==='part'){a=Number(q('from').value);b=Number(q('to').value);}
        if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||a>b||b>=history.length||b-a+1>80){msg('1–80 yarim yurishdan iborat to‘g‘ri oraliq tanlang.');return;}
        var moves=history.slice(a,b+1).map(function(h){return h.m&&{path:h.m.path,caps:h.m.caps};});
        if(moves.some(function(m){return !m;})){msg('Yurishlar tarixi to‘liq emas.');return;}
        working=true;job=null;musicControls();q('actions').hidden=true;msg('⏳ Video yaratilmoqda…');
        json(base,{b:history[a-1].b,side:history[a-1].t,moves:moves,title:q('title').value,white:q('white').value,black:q('black').value,theme:q('theme').value,speed:q('speed').value,flip:flipped,arrows:q('arrows').checked,audio:{track:q('music').value,volume:Number(q('volume').value),effects:q('effects').checked,effectVolume:80}}).then(function(d){job=d.id;poll();}).catch(function(e){working=false;musicControls();msg(error(e));});
      };
      q('download').onclick=async function(){if(!job||working)return;this.disabled=true;try{var r=await fetch(base+'-video?id='+encodeURIComponent(job),{headers:hd()});if(!r.ok)throw Error('not_found');var blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ShashkaPRO-tahlil.mp4';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);msg('Yuklab olish boshlandi.');}catch(e){msg(error(e));}finally{this.disabled=false;}};
      function send(target){if(!job||working||sending)return;sending=true;q('send').disabled=q('sendchat').disabled=true;musicControls();msg('⏳ Telegramga yuborilmoqda…');json(base+'-send?id='+encodeURIComponent(job),{target:target}).then(function(){msg('✅ Telegramga yuborildi.');}).catch(function(e){msg(error(e));}).finally(function(){sending=false;q('send').disabled=q('sendchat').disabled=false;musicControls();});}
      q('send').onclick=function(){send('self');};
      q('chats').onclick=function(){this.disabled=true;var btn=this;msg('Guruh va kanallar tekshirilmoqda…');json(base+'-destinations').then(function(d){var sel=q('target');sel.innerHTML='';(d.destinations||[]).forEach(function(x){var o=document.createElement('option');o.value=x.id;o.textContent=x.title;sel.appendChild(o);});q('dest').hidden=!sel.options.length;msg(sel.options.length?'Qaysi chatga yuborishni tanlang.':'Ruxsat berilgan chatlar topilmadi.');}).catch(function(e){msg(error(e));}).finally(function(){btn.disabled=false;});};
      q('sendchat').onclick=function(){var v=q('target').value;if(v)send(v);};
    }

    // FEN (Wa1,Kc3 kabi) va PDN
    function fenOf(h) {
      var w = [], bl = [];
      for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var p = h.b[r][c]; if (!p) continue; var t = (p > 2 ? 'K' : '') + sq(r, c); (W(p) ? w : bl).push(t); }
      return (h.t > 0 ? 'W' : 'B') + ':W' + w.join(',') + ':B' + bl.join(',');
    }
    function pdnOf() {
      var o = '', h0 = hist[0];
      for (var i = 1; i < hist.length; i++) { var wm = hist[i - 1].t > 0; if (wm || i === 1) o += Math.ceil((i + (h0.t > 0 ? 0 : 1)) / 2) + (wm ? '. ' : '... '); o += hist[i].n + ' '; }
      return o.trim();
    }
    function cpTxt(t, id) { try { navigator.clipboard.writeText(t); } catch (e) {} var el = ov.querySelector(id); if (el) { el.textContent = '✅'; setTimeout(function () { if (el) el.textContent = '📋'; }, 1200); } }
    var FP = { msg: '' };
    function fpLoad(txt) {
      txt = String(txt || '').trim(); if (!txt) return;
      var m = /^\s*\[?FEN\s*"?([WB]):([WB][^:"]*):([WB][^:"\]]*)/i.exec(txt) || /^([WB]):([WB][^:]*):([WB][^:\s]*)/i.exec(txt);
      if (m) {
        var b = empty(), ok = true;
        [m[2], m[3]].forEach(function (part) {
          var white = part[0].toUpperCase() === 'W';
          part.slice(1).split(',').forEach(function (x) { x = x.trim(); if (!x) return; var k2 = /^K/i.test(x); x = x.replace(/^K/i, ''); var c = 'abcdefgh'.indexOf(x[0].toLowerCase()), r = 8 - parseInt(x.slice(1), 10); if (c < 0 || !(r >= 0 && r < 8) || (r + c) % 2 !== 1) { ok = false; return; } b[r][c] = white ? (k2 ? 3 : 1) : (k2 ? 4 : 2); });
        });
        if (!ok) { FP.msg = '⚠️ FEN tushunarsiz'; draw(); return; }
        FP.msg = ''; newPos(b, m[1].toUpperCase() === 'W' ? 1 : -1); return;
      }
      var ta = document.createElement('textarea'); ta.id = 'kkPdn'; ta.value = txt; ta.style.display = 'none'; document.body.appendChild(ta);
      var keep = panel; A.kkload(); ta.remove();
      if (panel === 'kk') { panel = keep === 'kk' ? 'kk' : null; FP.msg = KK.msg && KK.msg.indexOf('⚠️') === 0 ? KK.msg : ''; KK.msg = ''; }
      else FP.msg = KK.msg || ''; draw();
    }
    function fpHtml() {
      var st = 'flex:1;min-width:0;background:#262b66;border-radius:8px;padding:8px;font:12px ui-monospace,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left';
      var cb = 'border:0;background:none;font-size:18px;cursor:pointer;color:#fff';
      return '<div style="margin:8px -8px 0;background:#1d1f3a;border-radius:10px;padding:8px 10px;font-size:13px">' +
        '<div style="display:flex;gap:6px;align-items:center;margin:4px 0"><b style="width:40px;text-align:left">FEN</b><div style="' + st + '">' + fenOf(hist[cur]) + '</div><button id="fpCopyF" style="' + cb + '">📋</button></div>' +
        '<div style="display:flex;gap:6px;align-items:center;margin:4px 0"><b style="width:40px;text-align:left">PDN</b><div style="' + st + '">' + (pdnOf() || '—') + '</div><button id="fpCopyP" style="' + cb + '">📋</button></div>' +
        '<div style="display:flex;gap:6px;margin-top:6px"><input id="fpIn" placeholder="FEN yoki PDN qo‘ying…" style="flex:1;min-width:0;border:0;border-radius:8px;padding:8px;background:#262b66;color:#fff;font-size:13px"><button id="fpLoad" style="border:0;border-radius:8px;padding:8px 12px;background:#2e9d6b;color:#fff">Yuklash</button></div>' +
        (FP.msg ? '<div style="margin-top:6px">' + FP.msg + '</div>' : '') + '</div>';
    }
    // ---------- 🐉 Dragon ustaxonasi ko'rinishi: tayoqcha, lenta, to'rt bo'lim, muhim lahzalar, qayta yechish
    var WK = { '?!': 'k1', '?': 'k2', '??': 'k3', '!': 'k4', '!!': 'k5' }, WN = { '?!': 'noaniq yurish', '?': 'xato', '??': 'qo‘pol xato', '!': 'zo‘r yurish', '!!': 'ajoyib yurish' };
    function wsCss() {
      if (document.getElementById('wsCss')) return; var t = document.createElement('style'); t.id = 'wsCss';
      t.textContent = '#spBd .wsH{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top) + 5px) 10px 3px;background:#1a1b46;text-align:left}#spBd .wsH button{width:38px;height:36px;border:0;border-radius:11px;background:#2c2f6e;color:#fff;font-size:20px;flex:none}#spBd .wsH b{flex:1;font-size:17px}#spBd .wsH span{font-size:12.5px;color:#8cf0b4}' +
      '#spBd .wsI{display:block;padding:1px 12px 5px;background:#1a1b46;font-size:12.5px;line-height:18px;color:#cfcaff;text-align:left;white-space:nowrap;overflow-x:auto;scrollbar-width:none}#spBd .wsI b{color:#fff}#spBd .wsW{display:flex;gap:4px;padding-left:4px;max-width:560px;margin:0 auto}#spBd .wsE{width:20px;flex:none;position:relative;background:#26262c;border-radius:3px;overflow:hidden}#spBd .wsE i{position:absolute;left:0;right:0;bottom:0;background:#f4f4f4;transition:height .35s}#spBd .wsE.fl i{bottom:auto;top:0}#spBd .wsE u{position:absolute;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:#7c6cf0}#spBd .wsE span{position:absolute;left:0;right:0;text-align:center;font:700 10px/16px system-ui}' +
      '#spBd .wsBg{position:absolute;right:-3px;top:-3px;z-index:5;min-width:21px;height:19px;border-radius:10px;font:800 12px/19px system-ui;text-align:center;padding:0 4px;box-sizing:border-box;box-shadow:0 1px 3px #000a;color:#fff;pointer-events:none}#spBd .k1{background:#e0a92c;color:#221}#spBd .k2{background:#ea7a28}#spBd .k3{background:#dc3d4b}#spBd .k4{background:#2f7fe0}#spBd .k5{background:#16a99a}' +
      '#spBd .wsR{display:flex;gap:6px;padding:7px 8px 0}#spBd .wsR button{flex:1;min-width:0;height:38px;border:0;border-radius:9px;background:#343a80;color:#fff;font:600 13.5px system-ui,sans-serif;padding:0 4px}#spBd .wsR .on{background:#7c6cf0}#spBd .wsR .go{background:#6d5be8}#spBd .wsR .st{background:#b4323f}#spBd .wsR button:disabled{opacity:.55}#spBd .wsNv{gap:4px;padding:5px 6px 0}#spBd .wsNv button{height:36px;font-size:18px}' +
      '#spBd .wsL{display:flex;gap:4px;overflow-x:auto;padding:6px 8px 0;scrollbar-width:none}#spBd .wsL button{flex:none;height:29px;border:0;border-radius:7px;background:#262a63;color:#fff;padding:0 8px;font:13.5px system-ui,sans-serif}#spBd .wsL .on{background:#7c6cf0}#spBd .wsL .k1{background:#e0a92c;color:#221}#spBd .wsL .k2{background:#ea7a28}#spBd .wsL .k3{background:#dc3d4b}#spBd .wsL .k4{background:#2f7fe0}#spBd .wsL .k5{background:#16a99a}#spBd .wsL .on[class*=k]{outline:2px solid #fff;outline-offset:-2px}' +
      '#spBd .wsT{display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:4px;padding:7px 6px 0}#spBd .wsT>div{height:42px;border-radius:12px 12px 0 0;background:#23256a;display:flex;align-items:center;justify-content:center;gap:9px;font-size:20px;cursor:pointer}#spBd .wsT>.on{background:#7c6cf0}#spBd .wsT b{font-size:18px}#spBd .wsS{width:44px;height:26px;border-radius:13px;background:#43467f;position:relative;flex:none}#spBd .wsS:after{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff}#spBd .wsS.on{background:#5f9a2f}#spBd .wsS.on:after{left:21px}' +
      '#spBd .wsP{background:#1c1d4a;border-top:3px solid #7c6cf0;min-height:180px;padding-bottom:calc(env(safe-area-inset-bottom) + 14px);text-align:left}#spBd .wsV{background:#232560;padding:9px 12px;font-size:14.5px;line-height:1.45}#spBd .wsV b{border-radius:7px;padding:1px 7px}#spBd .wsV .wsR{padding:8px 0 0}#spBd .wsV.gd{background:#1f5a35}#spBd .wsV.bd{background:#6a2630}#spBd .wsM{color:#b9b5ec;font-size:12.5px;padding:8px 12px}#spBd .wsV .wsM{padding:0}' +
      '#spBd .wsQ{padding:8px 12px;margin-top:7px;font-size:14px;line-height:1.45;border-top:1px solid #2f3170}#spBd .wsQ p{margin:3px 0 0}#spBd .wsQ p b{display:inline-block;min-width:44px;font-size:15px}#spBd .wsQ .sm{float:right;display:flex;gap:6px}#spBd .wsQ .sm button{height:28px;border:0;border-radius:8px;background:#343a80;color:#fff;font:600 12.5px system-ui;padding:0 10px}#spBd .wsQ .sm .on{background:#7c6cf0}#spBd .wsG{display:block;width:100%;height:44px;background:#2a2a30;margin-top:8px}#spBd .wsA{width:100%;border-collapse:collapse;text-align:center;font-size:14px;margin:8px 0 0}#spBd .wsA td{padding:2px}#spBd .wsA td:first-child{text-align:left;padding-left:12px;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#spBd .wsA span{border-radius:7px;padding:0 6px;font-weight:700}' +
      '#spBd .wsN{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:8px}#spBd .wsN button{min-height:46px;border:0;border-radius:11px;background:#2b2e74;color:#fff;font:600 12.5px/1.2 system-ui,sans-serif;padding:4px;display:flex;align-items:center;gap:7px;text-align:left}#spBd .wsN i{font-style:normal;font-size:19px;flex:none}#spBd .wsN .gn{background:#2e8a5c}#spBd .wsN .rd{background:#8f2f45}#spBd .wsN.dr{grid-template-columns:1fr 1fr}#spBd .wsN.dr button{min-height:54px;font-size:14.5px;padding:4px 12px}#spBd .wsN .v{background:linear-gradient(135deg,#8b3ff0,#5a2bb8)}#spBd .wsN .u{background:linear-gradient(135deg,#3f6cf5,#2f3fae)}#spBd .wsF{display:flex;gap:6px;padding:0 8px 8px}#spBd .wsF input{flex:1;min-width:0;height:38px;border:0;border-radius:9px;padding:0 10px;font:16px system-ui;background:#fff;color:#111}#spBd .wsF button{width:84px;border:0;border-radius:9px;background:#7c6cf0;color:#fff;font:600 13.5px system-ui}';
      document.head.appendChild(t);
    }
    function wsEsc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function wsPaint(t) { return t.replace(/#6aa22a/g, '#7c6cf0').replace(/#2c4a1c/g, '#2b2e74').replace(/#1d2a14/g, '#232560').replace(/#2a3b22/g, '#1c1d4a').replace(/#1d1f3a/g, '#23256a').replace(/margin:0 -8px;/g, ''); }
    function wsFmt(x) { return x == null ? '…' : x >= 9.9 ? 'Oq yutadi' : x <= -9.9 ? 'Qora yutadi' : evFmt(x); }
    function wsPost(p, body) { return fetch('/api/dragonworkshop/' + p, { method: 'POST', headers: hd(), body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || j.error) throw Error(j && j.error || 'Server xatosi'); return j.result; }); }
    function wsPos(h, o, cb, tr) { wsPost('pos', { board: toEng(h.b), side: h.t, time: o.time, plies: o.plies, n: o.n || 1 }).then(cb, function () { if ((tr || 0) < 2 && alive()) setTimeout(function () { wsPos(h, o, cb, (tr || 0) + 1); }, 900); else cb(null); }); }
    var toRC = function (i) { return [i >> 3, i & 7]; };
    function wsRes(r) { return r && r.best ? { ev: r.ev, d: r.depth, best: { from: toRC(r.best.from), to: toRC(r.best.to), cap: r.best.caps > 0 } } : null; }
    function askX(h, cb, tries, tm) { if (!WS) return ask(h, cb, tries, tm); wsPos(h, { time: tm || S.t, plies: 0 }, function (r) { cb(wsRes(r)); }); }
    function wsReview() {
      var H = VR ? VR.h : hist; if (H.length < 3 || (RW && RW.h === H && !RW.error)) return;
      var W0 = RW = { h: H, done: 0, total: 0, mk: {} };
      var fl = function (e) { W0.error = e.message || 'Server xatosi'; if (alive()) draw(); };
      wsPost('review', { board: toEng(H[0].b), side: H[0].t, moves: H.slice(1).map(function (x) { return x.m.path.map(function (q) { return q[0] * 8 + q[1]; }); }) }).then(function poll(v) {
        if (RW !== W0 || !alive()) return; if (v.gone) throw Error('Tahlil to‘xtatildi'); if (v.error) throw Error(v.error);
        if (!v.ready) { W0.id = v.id; W0.done = v.done; W0.total = v.total; draw(); setTimeout(function () { if (RW === W0 && alive()) wsPost('review', { id: v.id }).then(poll).catch(fl); }, 900); return; }
        Object.assign(W0, v, { ready: true }); H.forEach(function (x, i) { var q = v.ev[i]; if (q && q.ev != null && (!EV[kf(x)] || !PVC[kf(x)])) EV[kf(x)] = { ev: q.ev, d: q.d, best: q.from == null ? null : { from: toRC(q.from), to: toRC(q.to), cap: q.caps > 0 } }; }); draw();
      }).catch(fl); draw();
    }
    function wsKeys() { return RW && RW.ready && (hist === RW.h || (VR && VR.h === RW.h)) ? Object.keys(RW.mk).map(Number).sort(function (a, b) { return a - b; }) : []; }
    function wsMoment(d) {
      if (!RW || !RW.ready || RW.h !== (VR ? VR.h : hist)) { wsReview(); return; }
      if (VR) { cur = Math.min(cur, VR.at); hist = VR.h; VR = null; } var at = RT ? RT.i : cur - 1, L = wsKeys(), Q = d > 0 ? L.filter(function (i) { return i > at; }) : L.filter(function (i) { return i < at; }).reverse(); RT = null; sel = null; panel = null;
      if (!L.length) { draw(); return; } go((Q.length ? Q[0] : d > 0 ? L[0] : L[L.length - 1]) + 1);
    }
    function mKey(m) { return m.path.map(function (q) { return q[0] * 8 + q[1]; }).join('-'); }
    function wsBest(i) { var A = RW.alts[i], s = hist[i].t, b = null; Object.keys(A || {}).forEach(function (k) { if (A[k] != null && (b == null || s * (A[k] - A[b]) > 0)) b = k; }); return b; }
    function wsName(i, k) { var m = legal(hist[i].b, hist[i].t).filter(function (x) { return mKey(x) === k; })[0]; return m ? note(m) : ''; }
    function wsTry(m) {
      var A = RW.alts[RT.i] || {}, k = mKey(m), b = wsBest(RT.i), s = hist[RT.i].t, ok = b != null && A[k] != null && s * (A[b] - A[k]) <= 0.3; sel = null;
      RT.ok = ok ? 1 : 2; RT.nb = ok ? { b: applyM(hist[RT.i].b, m), m: m } : null; RT.msg = ok ? '<b style="padding:0">To‘g‘ri!</b> ' + note(m) + (k === b ? ', eng kuchli yurish' : ', yaxshi yurish') + '. Baho: ' + wsFmt(A[k]) + '.' : '<b style="padding:0">' + note(m) + ' emas.</b> Yana urinib ko‘ring.'; draw();
    }
    function wsShow() { if (!RT) return; var b = wsBest(RT.i), m = legal(hist[RT.i].b, hist[RT.i].t).filter(function (x) { return mKey(x) === b; })[0]; if (!m) return; RT.ok = 1; RT.nb = { b: applyM(hist[RT.i].b, m), m: m }; RT.msg = 'Javob: <b style="padding:0">' + note(m) + '</b>. Baho: ' + wsFmt(RW.alts[RT.i][b]) + '.'; sel = null; }
    function wsWhy(i, mk) {
      if (mk === '!!') return 'Dona qurbon qilinadi, lekin o‘yin yo‘qotilmaydi.'; if (mk === '!') return 'Yagona kuchli yurish. Boshqalarida baho: ' + wsFmt(RW.next[i]) + '.';
      var b = wsBest(i), l = RW.lost[i] || 0; return (b ? 'Yaxshisi ' + wsName(i, b) + ' (' + wsFmt(RW.alts[i][b]) + ').' : '') + (l ? ' Bu yurish ' + l + ' dona yo‘qotadi.' : '');
    }
    function wsNo(i) { var n = i + (hist[0].t < 0 ? 1 : 0); return (n >> 1) + 1 + (hist[i].t < 0 ? '…' : '.'); }
    function wsHead() { return '<div class="wsH"><button id="bdX" aria-label="Orqaga">←</button><b>Dragon ustaxonasi</b><span id="wsEng">' + (ov.wsEng || '') + '</span></div><div class="wsI" id="bdInfo">@@INFO@@</div>'; }
    function wsNames() { return '<div class="wsI" style="margin-top:-4px">⚪ ' + wsEsc(GI.white) + ' — ⚫ ' + wsEsc(GI.black) + ' · ' + (GI.winner === 'white' ? 'Oq yutdi' : GI.winner === 'black' ? 'Qora yutdi' : 'Durang') + '</div>'; }
    function wsBook(h) { var d = BK.D[kf(h) + '|us'] || bkLoad(h, 'us', true), q = d && d.rows && d.rows[0]; return q ? '📖 Kitob: <b>' + sq(q.from >> 3, q.from & 7) + (q.cap ? ':' : '-') + sq(q.to >> 3, q.to & 7) + '</b> · ' : ''; }
    function wsBar(x) {
      var w = x == null ? 50 : x >= 9.9 ? 100 : x <= -9.9 ? 0 : Math.round(100 / (1 + Math.exp(-0.75 * x))), top = ((x || 0) < 0) !== flip;
      return '<div class="wsW"><div class="wsE' + (flip ? ' fl' : '') + '"><i style="height:' + w + '%"></i><u></u>' + (x == null || Math.abs(x) >= 9.9 ? '' : '<span style="' + (top ? 'top' : 'bottom') + ':2px;color:' + (x < 0 ? '#fff' : '#222') + '">' + Math.abs(x).toFixed(1) + '</span>') + '</div>';
    }
    function wsNav(x, en) {
      var o = '<div class="wsR wsNv"><button id="bd0" aria-label="Boshi">⏮</button><button id="bd1" aria-label="Oldingi">‹</button><button id="bd2" aria-label="Keyingi">›</button><button id="bd3" aria-label="Oxiri">⏭</button></div>', sub = panel && panel !== 'book' && panel !== 'dr' && panel !== 'engp';
      if (hist.length > 1) { o += '<div class="wsL">'; for (var i = 0; i < hist.length - 1; i++) { var mk = PL ? '' : mark(i), kd = panel === 'kk' || panel === 'kkpdn' ? kkDiff(i) : ''; o += '<button data-g="' + (i + 1) + '" class="' + (mk ? WK[mk] + ' ' : '') + (cur === i + 1 && !RT ? 'on' : '') + '">' + (hist[i].t > 0 || !i ? wsNo(i) + ' ' : '') + hist[i + 1].n + (mk ? ' ' + mk : '') + (kd ? ' 🦍' + kd : '') + '</button>'; } o += '</div>'; }
      return o + '</div><div class="wsT"><div data-a="wsen" class="' + (!panel || panel === 'engp' ? 'on' : '') + '"><span class="wsS' + (S.engine ? ' on' : '') + '" data-a="eng"></span><b>' + (en ? (x != null && Math.abs(x) >= 9.9 ? (x > 0 ? 'Oq +' : 'Qora +') : x == null ? '…' : evFmt(x)) : '–') + '</b></div><div data-a="wsbook" class="' + (panel === 'book' ? 'on' : '') + '">📖</div><div data-a="wsmenu" class="' + (sub ? 'on' : '') + '">☰</div><div data-a="wsdr" class="' + (panel === 'dr' ? 'on' : '') + '">🐉</div></div><div class="wsP">';
    }
    function wsState() {
      if (RT) return '<div class="wsV' + (RT.ok === 1 ? ' gd' : RT.ok === 2 ? ' bd' : '') + '">' + (RT.msg || '<b style="padding:0">' + (hist[RT.i].t > 0 ? 'Oq' : 'Qora') + ' yuradi.</b> ' + wsNo(RT.i) + ' ' + hist[RT.i + 1].n + ' yaxshi emas edi. Kuchlirog‘ini toping.') + '<div class="wsR">' + (RT.ok === 1 ? '<button class="on" data-a="rvn">Keyingi lahza</button>' : '<button data-a="rts">Javobni ko‘rsat</button>') + '<button data-a="rtx">' + (RT.ok === 1 ? 'Partiyaga qaytish' : 'Chiqish') + '</button></div></div>';
      return VR ? '<div class="wsV"><b style="padding:0">Variant:</b> ' + hist.slice(VR.at + 1).map(function (q) { return q.n; }).join(' ') + '<div class="wsR"><button data-a="vrb">Bir yurish orqaga</button><button class="on" data-a="vrx">Partiyaga qaytish</button></div></div>' : '';
    }
    function wsMenu() {
      var b = function (a, i, t, c) { return '<button ' + (a.charAt(0) === '#' ? 'id="' + a.slice(1) + '"' : 'data-a="' + a + '"') + (c ? ' class="' + c + '"' : '') + '><i>' + i + '</i>' + t + '</button>'; };
      if (panel === 'dr') return '<div class="wsN dr">' + b('dw:lid', '🐉', 'Lidraughts', 'v') + b('dw:games', '⚔️', 'Dvigatel match', 'u') + b('dw:samples', '🔬', 'Chuqur tahlil') + b('dw:book', '📖', 'Debyut') + b('dw:mem', '🧠', 'Xotira va statistika') + b('dw:settings', '⚙', 'Vaqt sozlamalari') + '</div>';
      return '<div class="wsN">' + b('flip', '🔄', 'Taxtani aylantirish') + b('edit', '✏️', 'Taxta muharriri') + b('play', '🎯', 'Kompyuter bilan mashq') + b('cont', '♟', 'Shu yerdan davom etish') + b('auto', '🤖', 'Kompyuter vs Kompyuter') + b('learn', '📚', 'O‘rganish') + b('set', '⚙️', 'Sozlamalar') + b('#bdReel', '🎬', 'Video yaratish') + b('#bdA', '📊', 'Hammasini baholash', 'gn') + b('#wsCF', '📋', 'FEN nusxa') + b('#wsCP', '📋', 'PDN nusxa') + b('#bdN', '🗑', 'Yangi o‘yin', 'rd') + '</div><div class="wsF"><input id="fpIn" placeholder="FEN yoki PDN qo‘ying…"><button id="fpLoad">Yuklash</button></div>';
    }
    function wsMain(h, k, en, over) {
      var o = '', i = cur - 1, mk = cur && !PL ? mark(i) : '', L = wsKeys(), base = VR ? VR.h : hist, me = RW && RW.h === base ? RW : null, ps = L.indexOf(i);
      if (mk && !VR) o += '<div class="wsV"><b class="' + WK[mk] + '">' + wsNo(i) + ' ' + h.n + ' ' + mk + '</b> <span style="font-weight:700">' + WN[mk] + '</span><div class="wsM">' + wsWhy(i, mk) + '</div>' + (mk.charAt(0) === '?' && RW.alts[i] ? '<div class="wsR"><button class="on" data-a="rt">Qayta yechish</button></div>' : '') + '</div>';
      if (base.length > 2 && !PL && !AU.run) {
        if (me && me.ready) o += L.length ? '<div class="wsR"><button data-a="rvp">‹ Oldingi lahza</button><button class="go" data-a="rvn">Keyingi lahza' + (ps >= 0 ? ' ' + (ps + 1) + '/' + L.length : ' · ' + L.length + ' ta') + ' ›</button></div>' : '<div class="wsM">Partiya silliq o‘tgan, muhim lahza topilmadi.</div>';
        else o += '<div class="wsR"><button class="go" data-a="rvgo"' + (me && !me.error ? ' disabled' : '') + '>' + (me && !me.error ? 'Dragon partiyani ko‘ryapti' + (me.total ? ' · ' + Math.round(me.done * 100 / me.total) + '%' : '…') : 'Muhim lahzalarni topish') + '</button></div>' + (me && me.error ? '<div class="wsM">' + wsEsc(me.error) + '</div>' : '');
      }
      if (en && !over && !(g && g.workshop && ov.dwMatchRunning)) o += varHtml(h, k); else if (!S.engine && !over && !PL && !AU.run) o += '<div class="wsM">Tahlil uchun tugmani yoqing.</div>';
      if (me && me.ready) o += wsGraph(base) + wsTable(base); else if (base.length < 3 && !PL && !AU.run) o += '<div class="wsM">Doskada yuring, ☰ bo‘limida PDN qo‘ying yoki 🐉 bo‘limidan partiya oching.</div>';
      return o;
    }
    function wsGraph(H) {
      var n = H.length - 1, y = function (i) { var v = RW.ev[i] && RW.ev[i].ev; return (22 - Math.max(-5, Math.min(5, v || 0)) * 4).toFixed(1); }, p = [], hit = ''; for (var i = 0; i <= n; i++) { p.push((i / n * 360).toFixed(1) + ',' + y(i)); hit += '<rect' + (VR ? '' : ' data-g="' + i + '"') + ' x="' + ((i - .5) / n * 360).toFixed(1) + '" y="0" width="' + (360 / n).toFixed(1) + '" height="44" fill="transparent"/>'; }
      return '<svg class="wsG" viewBox="0 0 360 44" preserveAspectRatio="none"><path d="M0,44 L' + p.join(' L') + ' L360,44Z" fill="#e8e8e8"/><path d="M0 22H360" stroke="#888" stroke-width=".6"/><path d="M' + ((VR ? VR.at : cur) / n * 360).toFixed(1) + ' 0V44" stroke="#7c6cf0" stroke-width="2"/>' + hit + '</svg>';
    }
    function wsTable(H) {
      var K = ['!!', '!', '?!', '?', '??'], row = function (t, nm) {
        var a = 0, c = 0, q = {}; for (var i = 0; i < H.length - 1; i++) { if (H[i].t !== t) continue; var A = RW.ev[i].ev, B = RW.ev[i + 1].ev, m = RW.mk[i]; if (m) q[m] = (q[m] || 0) + 1; if (A == null || B == null) continue; var l = Math.max(0, t * (wc(A) - wc(B))) * 100; a += Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * l) - 3.1669)); c++; }
        return '<tr><td>' + (t > 0 ? '⚪ ' : '⚫ ') + wsEsc(nm) + '</td>' + K.map(function (k) { return '<td>' + (q[k] || 0) + '</td>'; }).join('') + '<td style="font-weight:700">' + (c ? Math.round(a / c) + '%' : '–') + '</td></tr>'; }, N = GI || ov.dwMatch || {};
      return '<table class="wsA"><tr><td></td>' + K.map(function (k) { return '<td><span class="' + WK[k] + '">' + k + '</span></td>'; }).join('') + '<td style="color:#b9b5ec">aniqlik</td></tr>' + row(1, N.white || 'Oq') + row(-1, N.black || 'Qora') + '</table>';
    }
    function wsAfter() {
      var q = ov.querySelector('.wsL .on'); if (q) q.parentNode.scrollLeft = q.offsetLeft - q.parentNode.clientWidth / 2 + q.offsetWidth / 2; else if (hist.length > 1 && cur) { q = ov.querySelector('.wsL'); if (q) q.scrollLeft = 1e5; }
      var cpy = function (id, f) { var el = ov.querySelector(id); if (el) el.onclick = function () { try { navigator.clipboard.writeText(f()); } catch (e) {} el.lastChild.textContent = 'Nusxalandi'; }; }; cpy('#wsCF', function () { return fenOf(hist[cur]); }); cpy('#wsCP', pdnOf);
    }
    ov.wsStatus = function (t) { ov.wsEng = t; var el = ov.querySelector('#wsEng'); if (el) el.textContent = t; };
    function draw() {
      var st = ov.scrollTop, h = hist[cur], k = kf(h), e = EV[k], ed = panel === 'edit';
      if (PR && PR.k !== k) PR = null; PVREDRAW = draw;
      var nb0 = RT ? RT.nb : PR && !ed ? PR.H[PR.H.length - 1] : null, B = ed ? E.b : nb0 ? nb0.b : h.b, ms = ed ? [] : legal(h.b, h.t), over = !ed && !ms.length;
      var en = !weekly && S.engine && !PL && !ed;
      var x = en ? evOf(cur) : null, pc = 50 + Math.max(-5, Math.min(5, x == null ? 0 : x)) * 10, s = '';
      var bst = 'border:0;border-radius:14px;padding:12px 16px;background:#6b5cf0;color:#fff;font-size:20px';
      var sm = 'border:0;border-radius:12px;padding:10px 12px;background:#262b66;color:#fff;font-size:14px;margin:3px';
      if (WS) s += wsHead(); else s += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:-4px 0 6px"><b style="white-space:nowrap">' + (weekly?'Haftaning eng chiroyli o‘yini':g && g.workshop ? '🐉 Dragon ustaxonasi' : '🔬 Tahlil') + '</b><span id="bdInfo" style="flex:1;font-size:13px;opacity:.9;text-align:center;line-height:1.3">@@INFO@@</span><button id="bdX" style="border:0;border-radius:10px;padding:6px 12px;background:#262b66;color:#fff;font-size:16px">⬅️</button></div>';
      if (BAD) s += '<div style="font-size:13px;margin-bottom:8px;padding:8px 10px;border-radius:10px;background:#5a1d1d;color:#ffd0d0">⚠️ Bu o‘yin boshqa pozitsiyadan (masalan IDF 780) boshlangan, lekin u arxivga saqlanmagan (eski o‘yin). Faqat ' + (BAD - 1) + ' ta yurish ko‘rsatildi.</div>';
      if(weekly)s+=wPlayer(flip?1:-1);
      else if (GI && GI.title) s += '<div style="font-size:14px;margin-bottom:6px">' + String(GI.title).replace(/</g, '&lt;') + '</div>';
      else if (GI && WS) s += wsNames();
      else if (GI) s += '<div style="font-size:14px;margin-bottom:6px">⚪ ' + String(GI.white || '') .replace(/</g, '&lt;') + ' — ⚫ ' + String(GI.black || '').replace(/</g, '&lt;') + '<br><span style="opacity:.8">' + (GI.live ? 'Jonli o‘yin · hozirgi pozitsiyadan' : GI.winner === 'white' ? '🏆 Oq yutdi' : GI.winner === 'black' ? '🏆 Qora yutdi' : '🤝 Durang') + '</span>' + (GI.info ? '<br><span style="opacity:.7;font-size:12.5px">' + esc2(GI.info) + '</span>' : '') + '</div>';
      var GS = gameSkin();
      function dwPlayer(side){return '<div data-dw-side="'+side+'" style="display:flex;align-items:center;justify-content:space-between;padding:8px 4px;font-size:16px;font-weight:700"><span>'+ (side===1?'⚪ ':'⚫ ')+String(side===1?ov.dwMatch.white:ov.dwMatch.black).replace(/[<>&]/g,'')+'</span><span data-dw-clock="'+side+'" style="font-size:23px;font-variant-numeric:tabular-nums">'+dwClockText(ov.dwMatch,side,Date.now())+'</span></div>';}
      if(g&&g.workshop&&ov.dwMatch) s+=dwPlayer(flip?1:-1);
      var UB = !WS && en;
      if (!weekly) s += '<div class="stk' + (WS ? ' ws' : '') + '">';
      s += (WS ? wsBar(x) + '<div style="position:relative;flex:1;min-width:0;box-sizing:border-box">' : UB ? uBar(over ? (h.t > 0 ? -9.9 : 9.9) : x) + '<div style="position:relative;flex:1;min-width:0;box-sizing:border-box">' : '<div style="position:relative;width:min(calc(100% + 24px),520px);margin-left:calc((100% - min(calc(100% + 24px),520px)) / 2);box-sizing:border-box">') + '<div id="spBdB" data-th="' + GS.th + '" data-ps="' + GS.ps + '" style="--pz:' + GS.pz + '%;--km:\'' + GS.km + '\';display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);aspect-ratio:1;overflow:hidden;border:0!important;box-shadow:none!important">';
      var lmm = nb0 ? nb0.m : h.m, lm = (!ed && lmm && S.alm !== false) ? [lmm.path[0], lmm.path[lmm.path.length - 1]] : [], wm = WS && !ed && !RT && cur ? mark(cur - 1) : '', we = wm && h.m.path[h.m.path.length - 1], rr, cc, r, c, p, hl, dot;
      for (rr = 0; rr < 8; rr++) for (cc = 0; cc < 8; cc++) {
        r = flip ? 7 - rr : rr; c = flip ? 7 - cc : cc; p = B[r][c];
        hl = ''; dot = false;
        lm.forEach(function (q) { if (q[0] === r && q[1] === c) hl = 'box-shadow:inset 0 0 0 3px #f5d92b;'; });
        if (sel && !ed && sel.r === r && sel.c === c) hl = 'box-shadow:inset 0 0 0 4px #4ade80;';
        if (sel && !ed) sel.moves.forEach(function (m) { var q = m.path[m.path.length - 1]; if (q[0] === r && q[1] === c) dot = true; });
        var isLm = hl.indexOf('#f5d92b') >= 0;
        if (isLm) hl = '';
        s += '<div data-r="' + r + '" data-c="' + c + '" class="sq ' + ((r + c) % 2 ? 'd' : 'l') + (isLm ? ' lm' : '') + '" style="' + (GS.rc ? 'background:' + ((r + c) % 2 ? GS.rc[1] : GS.rc[0]) + ';' : '') + hl + 'position:relative;display:flex;align-items:center;justify-content:center">';
        if (cc === 0) s += '<span style="position:absolute;top:1px;left:3px;font:700 10px Arial;pointer-events:none;color:' + ((r + c) % 2 ? '#f0d9cf' : '#9a5a4c') + ';opacity:.9;z-index:2">' + (8 - r) + '</span>';
        if (rr === 7) s += '<span style="position:absolute;bottom:0;right:3px;font:700 10px Arial;pointer-events:none;color:' + ((r + c) % 2 ? '#f0d9cf' : '#9a5a4c') + ';opacity:.9;z-index:2">' + 'abcdefgh'[c] + '</span>';
        if (wm && we[0] === r && we[1] === c) s += '<span class="wsBg ' + WK[wm] + '" style="' + (cc === 7 ? 'right:1px;' : '') + (rr === 0 ? 'top:1px' : '') + '">' + wm + '</span>';
        if (p) s += gamePc(p);
        else if (dot) s += '<div style="width:30%;height:30%;border-radius:50%;background:#4ade80;opacity:.8"></div>';
        s += '</div>';
      }
      s += '</div>';
      if (panel === 'book' && !ed && S.bka) s += bkArrows(h, flip);
      if (!weekly && window.__isAdmin && !ed && !over && !BK.D[kf(h) + '|rep']) bkLoad(h, 'rep', true);
      var RPA = !weekly && window.__isAdmin && !ed && !over && panel === 'book' && !RT && !PR ? repArrows(h) : '';
      if (RPA) s += RPA;
      else if (en && S.arrow && !over && !ed && !RT && !PR) s += numArrows(k);
      if (!weekly && !ed) s += shapesSvg(k, flip);
      s += WS || UB ? '</div></div>' : '</div>';
      if(weekly){
        s+=wPlayer(flip?-1:1);
        s=s.replace('@@INFO@@','');
        s+='<div class="wgReplayInfo">'+wEsc(g.tc||'—')+' · '+(g.winner==='white'?'1–0':'0–1')+' · '+g.totalMoves+' yurish</div><div class="wgReplayInfo">'+(cur===hist.length-1?'Partiya tugadi':h.t>0?'Oqlar navbati':'Qoralar navbati')+' · '+cur+'/'+(hist.length-1)+' yarim yurish'+(cur===g.ply?(g.preparationSelected?' · Kombinatsiya boshlanishi':' · Urishdan oldingi holat'):'')+'</div>';
        s+='<div class="wgReplayNav"><button id="bd0" aria-label="Boshi">⏮</button><button id="bd1" aria-label="Oldingi">‹</button><button id="wgPlay" aria-label="Avtomatik ijro">'+(wp?'⏸':'▶')+'</button><button id="bd2" aria-label="Keyingi">›</button><button id="bd3" aria-label="Oxiri">⏭</button><button id="wgFlip" aria-label="Aylantirish">↻</button></div>';
        s+='<div class="wgReplayNav"><button id="wgCombo">Kombinatsiya</button><button id="wgPdn">PDN ↓</button></div><div class="wgReplayMoves" aria-label="Yurishlar tarixi">';
        for(var wi=1;wi<hist.length;wi++){var num=Math.floor((wi-1+(hist[0].t<0?1:0))/2)+1;if(hist[wi-1].t>0||wi===1)s+='<small>'+num+(hist[wi-1].t<0?'…':'.')+'</small>';s+='<button data-wg-move="'+wi+'" class="'+(cur===wi?'selected':'')+'">'+wEsc(hist[wi].n)+'</button>';}
        s+='</div><div id="wgReplayFooter"></div>';
        if(footer&&footer.parentNode)footer.remove();ov.innerHTML=s;var slot=ov.querySelector('#wgReplayFooter');
        if(!footer&&typeof g.mountFooter==='function'){footer=document.createElement('div');slot.appendChild(footer);g.mountFooter(footer,{getPly:function(){return cur;},go:wGo,setStart:function(p){g.ply=p;g.preparationSelected=true;wGo(p);}});}else if(footer)slot.appendChild(footer);
        function bind(id,fn){var el=ov.querySelector(id);if(el)el.onclick=fn;}
        bind('#bdX',function(){wStop();ov.remove();if(g.onClose)g.onClose();});bind('#bd0',function(){wGo(0);});bind('#bd1',function(){wGo(cur-1);});bind('#bd2',function(){wGo(cur+1);});bind('#bd3',function(){wGo(hist.length-1);});bind('#wgPlay',wToggle);bind('#wgFlip',function(){flip=!flip;draw();});bind('#wgCombo',function(){wStop();cur=g.ply;wp=true;draw();wRun();});bind('#wgPdn',function(){var esc=function(v){return String(v||'').replace(/[\r\n"\\]/g,' ');};var result=g.winner==='white'?'1-0':'0-1';var pdn='[White "'+esc(g.white)+'"]\n[Black "'+esc(g.black)+'"]\n[Result "'+result+'"]\n[SetUp "1"]\n[FEN "'+fenOf(hist[0])+'"]\n\n'+pdnOf()+' '+result;var url=URL.createObjectURL(new Blob([pdn],{type:'application/x-chess-pdn'}));var a=document.createElement('a');a.href=url;a.download='ShashkaPRO.pdn';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);});
        Array.prototype.forEach.call(ov.querySelectorAll('[data-wg-move]'),function(el){el.onclick=function(){wGo(+el.getAttribute('data-wg-move'));};});ov.scrollTop=st;return;
      }
      if(g&&g.workshop&&ov.dwMatch) s+=dwPlayer(flip?-1:1);
      var info = '';
      if (ed) info = '✏️ Taxta muharriri';
      else {
        info = (h.t > 0 ? '⚪ Oq yuradi' : '⚫ Qora yuradi') + ' · ';
        if (over) info = '🏁 O‘yin tugadi: ' + (h.t > 0 ? '⚫ Qora' : '⚪ Oq') + ' yutdi';
        else if (PL) info += PL.err ? 'Dvigatel javob bermadi <button data-a="retry" style="border:0;border-radius:10px;padding:6px 10px;background:#2e9d6b;color:#fff">Qayta</button>' : PL.th ? '⏳ Dragon o‘ylayapti...' : (h.t === PL.me ? 'Sizning yurishingiz' : '');
        else if (CHK) info += 'Checkers';
        else if (!S.engine) info += 'Dvigatel o‘chiq';
        else if (e && e.best) info += (WS ? wsBook(h) : e.bk ? '📖 Kitob: <b>' + sq(e.bk.from >> 3, e.bk.from & 7) + '-' + sq(e.bk.to >> 3, e.bk.to & 7) + '</b> · ' : '') + repTop(h) + '🐉 Dragon: <b>' + sq(e.best.from[0], e.best.from[1]) + ((e.best.cap !== undefined ? e.best.cap : (ms[0] && ms[0].caps.length)) ? ':' : '-') + sq(e.best.to[0], e.best.to[1]) + '</b>';
        else if (busyK[k]) info += '⏳ Dvigatel o‘ylayapti...';
        else if (FAIL[k]) info += 'Baho olinmadi <button data-a="eng" style="display:none"></button><button id="bdRt" style="border:0;border-radius:10px;padding:6px 10px;background:#2e9d6b;color:#fff">Qayta</button>';
      }
      s = s.replace('@@INFO@@', info);
      var nb = 'flex:1;border:0;border-radius:6px;padding:9px 0;background:rgba(255,255,255,.09);color:#e6e6e6;font-size:18px';
      if (WS) s += wsNav(x, en); else s += '<div style="display:flex;gap:4px;margin:4px -8px 0"><button id="bd0" style="' + nb + '">⏮</button><button id="bd1" style="' + nb + '">‹</button><button id="bd2" style="' + nb + '">›</button><button id="bd3" style="' + nb + '">⏭</button></div></div>';
      var tg = '<span data-a="eng" style="display:inline-block;width:46px;height:26px;border-radius:13px;background:' + (S.engine ? (panel === 'engp' ? '#2c4a1c' : '#6aa22a') : '#555') + ';position:relative;vertical-align:middle"><span style="position:absolute;top:3px;' + (S.engine ? 'right:3px' : 'left:3px') + ';width:20px;height:20px;border-radius:50%;background:#fff"></span></span>';
      if (!WS && !CHK) s += '<div style="display:flex;gap:4px;margin:6px -8px 0"><div data-a="engp" style="cursor:pointer;flex:1;background:' + (panel === 'engp' ? '#6aa22a' : '#2c4a1c') + ';border-radius:10px 10px 0 0;padding:8px 10px;display:flex;justify-content:space-between;align-items:center">' + tg + '<span style="font-size:15px;opacity:.75">⚙️</span><b style="font-size:22px">' + (en ? evFmt(x) : '–') + '</b></div><div data-a="book" style="flex:1;background:' + (panel === 'book' ? '#6aa22a' : '#1d1f3a') + ';border-radius:10px 10px 0 0;padding:8px;font-size:20px;cursor:pointer;text-align:center">📖</div><div data-a="menu" style="flex:1;background:' + (panel && panel !== 'book' && panel !== 'engp' ? '#6aa22a' : '#1d1f3a') + ';border-radius:10px 10px 0 0;padding:8px;font-size:20px;cursor:pointer;text-align:center">☰</div></div>';
      if (WS) s += wsState();
      if (WS && (panel === 'menu' || panel === 'dr')) s += wsMenu();
      else if (panel) {
        s += '<div style="background:#2a3b22;border-radius:0 0 10px 10px;padding:10px;margin:0 -8px;text-align:left">';
        var mi = function (a, ic, tx) { return '<div data-a="' + a + '" style="display:flex;align-items:center;gap:10px;padding:10px 4px;cursor:pointer;font-size:15px"><span style="font-size:24px;width:32px;text-align:center">' + ic + '</span>' + tx + '</div>'; };
        if (panel === 'book') s += bookHtml();
        else if (panel === 'engp') s += engHtml(sm);
        else if (panel === 'menu') {
          s += '<div style="display:grid;grid-template-columns:1fr 1fr">' + mi('flip', '🔄', 'Taxtani aylantirish') + mi('edit', '✏️', 'Taxta muharriri') + mi('play', '🎯', 'Kompyuter bilan mashq qilish') + mi('cont', '♟', 'Shu pozitsiyadan davom etish') + mi('auto', '🤖', 'Kompyuter vs Kompyuter') + mi('learn', '📚', 'O‘rganish') + mi('set', '⚙️', 'Sozlamalar') + ((g && g.workshop) ? mi('dragonlab', '🐉', 'Dragon boshqaruvi') : ((window.__isAdmin || (window.hzIsAdmin && window.hzIsAdmin())) ? mi('kk', '🦍', 'King Kong ustaxonasi') : '')) + '</div>';
          s += '<div style="text-align:center;margin-top:6px"><button id="bdA" style="' + sm + ';background:#2e9d6b">📊 Hammasini baholash' + (prog ? ' ' + prog : '') + '</button><button id="bdN" style="' + sm + ';background:#8a2b3a">🗑 Yangi o‘yin</button></div>';
        } else if (panel === 'kk') {
          s += '<div style="font-size:15px;font-weight:700;margin-bottom:6px">🦍 King Kong ustaxonasi</div>';
          kkPeekLoad();
          s += '<div style="background:#3a2a10;border-radius:12px;padding:10px;margin-bottom:10px;font-size:14px;line-height:1.5">' + kkLine(KKP[kf(hist[cur])]) + (hist.length > 1 ? '<div style="font-size:12px;opacity:.7;margin-top:4px">Pastdagi ro‘yxatda 🦍 — King Kong o‘sha joyda boshqa yurish qilardi</div>' : '') + '</div>';
          var _gn = kkGameMoves().length;
          s += '<div style="background:#1d2a14;border-radius:12px;padding:10px;margin-bottom:10px"><div style="font-size:14px;margin-bottom:6px">Doskadagi partiya' + (cur < hist.length - 1 ? ' (tanlangan yurishgacha)' : '') + ' — qaysi tomon?</div><div>' +
            [['w', '⚪ Oq'], ['b', '⚫ Qora'], ['both', 'Ikkalasi']].map(function (x) { return '<button data-a="kks:' + x[0] + '" style="' + sm + ';background:' + (KK.sides === x[0] ? '#6aa22a' : '#262b66') + '">' + x[1] + '</button>'; }).join('') + '</div>';
          if (KK.pend) {
            s += '<div style="margin-top:8px;font-size:14px">⚠️ KestoG ' + KK.pend.bad.length + ' ta yurishni xato deb hisoblaydi:</div><div style="font-size:13px;margin:4px 0 6px;line-height:1.6">' +
              KK.pend.bad.map(function (b) { return b.no + '. <b>' + b.n + '</b> (' + evFmt(b.evMove) + ') → yaxshisi <b>' + b.best + '</b> (' + evFmt(b.evBest) + ')'; }).join('<br>') + '</div>' +
              '<button data-a="kkgood" style="' + sm + ';background:#2e9d6b">⏭ Xatolarsiz o‘rgatish</button><button data-a="kkall" style="' + sm + ';background:#b45309">Hammasini</button><button data-a="kkno" style="' + sm + ';background:#5a2a35">Bekor</button>';
          } else s += '<button data-a="kkgame" style="' + sm + ';background:#b45309;margin-top:6px"' + (KK.busy || !_gn ? ' disabled' : '') + '>🦍 Partiyani o‘rgatish (' + _gn + ' yurish)</button>';
          s += '</div><div style="font-size:13px;opacity:.75;margin-bottom:4px">Yoki faqat oxirgi yurish:</div>';
          if (cur >= 1 && hist[cur].m) s += '<div style="font-size:14px;margin-bottom:8px">Oxirgi yurish: <b>' + note(hist[cur].m) + '</b> (' + (hist[cur - 1].t > 0 ? '⚪ oq' : '⚫ qora') + ')<br><span style="opacity:.7;font-size:12px">King Kong shu pozitsiyaga tushsa, aynan shu yurishni qiladi (nazariya bazasidan oldin).</span></div><button data-a="kkteach" style="' + sm + ';background:#b45309">🦍 Shu yurishni o‘rgatish</button>';
          else s += '<div style="font-size:14px;opacity:.8;margin-bottom:8px">Doskada kerakli yurishni qiling — keyin shu yerda uni King Kongga o‘rgatasiz.</div>';
          s += '<div style="margin-top:6px"><button data-a="kkpdn" style="' + sm + '">📋 Partiyani kiritish</button><button data-a="kklist" style="' + sm + '">📚 O‘rgatilganlar</button><button data-a="kkdeep" style="' + sm + ';background:#5a2a35">🧹 Saboqlarni tozalash</button><button data-a="menu" style="' + sm + '">Orqaga</button></div>';
          if (KK.msg) s += '<div style="margin-top:8px;font-size:14px">' + KK.msg + '</div>';
        } else if (panel === 'auto') {
          s += '<div style="font-size:15px;font-weight:700;margin-bottom:4px">🤖 Kompyuter vs Kompyuter</div><div style="font-size:12px;opacity:.75;margin-bottom:8px">Dvigatel o‘zi bilan o‘ynaydi. Har yurish baholanadi — xatolar pastdagi ro‘yxatda ?!, ?, ?? bilan ajraladi.</div>' +
            '<div style="font-size:13px;margin-bottom:4px">Har yurishga vaqt (soniya):</div><div>' + [0.5, 1, 3].map(function (v) { return '<button data-a="au:' + v + '" style="' + sm + ';background:' + (AU.t === v ? '#6aa22a' : '#262b66') + '">' + v + (v > 1 && !window.__prem && !window.__isAdmin ? ' 👑' : '') + '</button>'; }).join('') + '</div><div style="margin-top:8px">';
          if (AU.run) s += '<button data-a="auoff" style="' + sm + ';background:#8a2b3a">⏸ To‘xtatish</button>';
          else s += '<button data-a="auon" style="' + sm + ';background:#2e9d6b">▶ Shu pozitsiyadan</button><button data-a="aunew" style="' + sm + ';background:#b45309">♻️ Boshidan</button>';
          s += '<button data-a="menu" style="' + sm + '">Orqaga</button></div>';
          if (AU.run) s += '<div style="margin-top:8px;font-size:14px">' + (AU.th ? '⏳ ' : '▶ ') + Math.ceil(cur / 2) + '-yurish o‘ynalmoqda…</div>';
          else if (AU.msg) s += '<div style="margin-top:8px;font-size:14px">' + AU.msg + '</div>';
          if (!AU.run && cur > 1 && window.__isAdmin) s += '<div style="margin-top:6px"><button data-a="kk" style="' + sm + ';background:#5a3a10">🦍 King Kongga o‘rgatish</button></div>';
        } else if (panel === 'kkpdn') {
          s += '<div style="font-size:15px;font-weight:700;margin-bottom:6px">📋 Partiyani kiritish</div><div style="font-size:12px;opacity:.75;margin-bottom:6px">Masalan: 1. c3-d4 f6-g5 2. b2-c3 g7-f6 3. ... (urish: c3:e5)</div>' +
            '<textarea id="kkPdn" style="width:100%;box-sizing:border-box;height:90px;border-radius:10px;border:1px solid #3a4a2a;background:#1d2a14;color:#fff;padding:8px;font:13px monospace">' + String(KK.text || '').replace(/</g, '&lt;') + '</textarea>' +
            '<div style="margin:6px 0;font-size:13px">Qaysi tomon yurishlarini o‘rgatamiz?</div><div>' + [['w', '⚪ Oq'], ['b', '⚫ Qora'], ['both', 'Ikkalasi']].map(function (x) { return '<button data-a="kks:' + x[0] + '" style="' + sm + ';background:' + (KK.sides === x[0] ? '#6aa22a' : '#262b66') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
            '<div style="margin-top:6px"><button data-a="kkload" style="' + sm + ';background:#2e7d5b">♟ Doskaga qo‘yish</button><button data-a="kkpdngo" style="' + sm + ';background:#b45309">🦍 O‘rgatish</button><button data-a="kk" style="' + sm + '">Orqaga</button></div>' + (KK.msg ? '<div style="margin-top:8px;font-size:14px">' + KK.msg + '</div>' : '');
        } else if (panel === 'edit') {
          s += '<div style="display:flex;justify-content:center;gap:8px;margin-bottom:8px">';
          [[1, 1], [3, 3], [2, 2], [4, 4], [0, 0]].forEach(function (t) {
            s += '<div data-a="tool:' + t[0] + '" style="padding:6px;border-radius:10px;background:' + (E.tool === t[0] ? '#6aa22a' : '#1d1f3a') + ';width:42px;height:42px;display:flex;align-items:center;justify-content:center;box-sizing:border-box">' + (t[0] ? pcH(t[1], '30px') : '<span style="font-size:22px">🧽</span>') + '</div>';
          });
          s += '</div><div style="text-align:center"><button data-a="side" style="' + sm + '">Yuradi: ' + (E.t > 0 ? '⚪ Oq' : '⚫ Qora') + '</button><button data-a="clr" style="' + sm + '">Tozalash</button><button data-a="init" style="' + sm + '">Boshlang‘ich</button></div>';
          if (E.msg) s += '<div style="color:#ff8a8a;text-align:center;margin:6px">' + E.msg + '</div>';
          s += '<div style="text-align:center;margin-top:6px"><button data-a="ok" style="' + sm + ';background:#2e9d6b">✔ Tayyor</button><button data-a="cancel" style="' + sm + ';background:#8a2b3a">✖ Bekor</button></div>';
        } else if (panel === 'play') {
          s += '<div style="text-align:center"><div style="margin-bottom:8px">Shu pozitsiyadan Dragon’ga qarshi o‘ynang. Siz kim bilan?</div><button data-a="me:1" style="' + sm + '">⚪ Oq bilan</button><button data-a="me:-1" style="' + sm + '">⚫ Qora bilan</button><button data-a="menu" style="' + sm + '">Orqaga</button></div>';
        } else if (panel === 'learn') {
          s += '<div style="font-size:14px;line-height:1.6"><b>Rus shashkasi qoidalari</b><br>• Taxta 8×8, donalar faqat to‘q kataklarda.<br>• Oddiy dona oldinga diagonal yuradi.<br>• Urish <b>majburiy</b>, ham oldinga, ham orqaga. Ko‘p urish imkoni bo‘lsa, zanjirni oxirigacha urish kerak.<br>• Dona oxirgi qatorga yetsa <b>damka</b> bo‘ladi.<br>• Damka diagonal bo‘ylab istalgan masofaga yuradi va uradi.<br>• Urish paytida damka bo‘lgan dona o‘sha yurishda damka kabi davom etadi.<br>• Dona qolmasa yoki yura olmasa, o‘yinchi yutqazadi.<br><b>Baho:</b> +1.0 ≈ oq tomonda bitta dona ustunlik. <b>?!</b> noaniq, <b>?</b> xato, <b>??</b> qo‘pol xato.</div><div style="text-align:center;margin-top:8px"><button data-a="menu" style="' + sm + '">Orqaga</button></div>';
        } else if (panel === 'set') {
          s += '<div style="margin-bottom:6px">Dvigatel vaqti (soniya):</div><div>';
          [0.2, 0.3, 0.5, 1, 2].forEach(function (v) { s += '<button data-a="st:' + v + '" style="' + sm + ';background:' + (S.t === v ? '#6aa22a' : '#262b66') + '">' + v + '</button>'; });
          [5, 10].forEach(function (v) { s += '<button data-a="st:' + v + '" style="' + sm + ';background:' + (S.t === v ? '#6aa22a' : window.__prem ? '#5a4a00' : '#262b66') + ';opacity:' + (window.__prem ? 1 : 0.55) + '">👑 ' + v + '</button>'; });
          if (!window.__prem) s += '<div style="font-size:12px;color:#ffd54a;margin-top:4px">👑 5 va 10 soniya — faqat Premium uchun</div>';
          s += '</div><div style="margin-top:6px"><button data-a="tog:arrow" style="' + sm + ';background:' + (S.arrow ? '#6aa22a' : '#262b66') + '">Strelka: ' + (S.arrow ? 'yoniq' : 'o‘chiq') + '</button></div>';
          s += '<div style="font-size:12px;opacity:.7;margin-top:4px">Vaqt oshsa, baho aniqroq, lekin sekinroq.</div><div style="text-align:center;margin-top:8px"><button data-a="menu" style="' + sm + '">Orqaga</button></div>';
        }
        s += '</div>';
      }
      if (WS) { if (!panel && !RT) s += wsMain(h, k, en, over); s += (AU.run && panel !== 'auto' ? '<div class="wsR"><button data-a="auoff" class="st">To‘xtatish</button></div>' : '') + (PL ? '<div class="wsR"><button data-a="stop" class="st">Mashqni to‘xtatish</button></div>' : '') + (FP.msg ? '<div class="wsM">' + FP.msg + '</div>' : '') + '</div>'; s = wsPaint(s); }
      else {
      if (VR) s += '<div style="display:flex;align-items:center;gap:8px;margin:6px -8px 0;padding:7px 10px;border-radius:10px;background:#1d1f3a;font-size:14px"><span style="flex:1;text-align:left"><b>Variant</b> · partiya saqlanib turibdi</span><button data-a="vrx" style="border:0;border-radius:10px;padding:8px 12px;background:#6b5cf0;color:#fff">Partiyaga qaytish</button></div>';
      if (en && !over && !AU.run) s += '<div style="margin:0 -8px">' + varHtml(h, k) + '</div>';
      else if (!CHK && !S.engine && !ed && !PL && !over && !weekly && !panel) s += '<div style="margin:8px 0 0;font-size:13.5px;color:#c4c0ee">Tahlil uchun yashil tugmani yoqing</div>';
      if (!ed && !PL && !CHK) s += '<button id="bdReel" type="button" style="border:1px solid #655681;border-radius:10px;background:#292343;color:#f0e2ff;font-size:14px;font-weight:700;padding:10px;margin:8px 0 0;width:100%;box-sizing:border-box">🎬 Video yaratish</button>' + fpHtml();
      if (AU.run && panel !== 'auto') s += '<div style="margin-top:8px">🤖 ' + Math.ceil(cur / 2) + '-yurish… <button data-a="auoff" style="' + sm + ';background:#8a2b3a">⏸ To‘xtatish</button></div>';
      if (PL) s += '<div style="margin-top:8px"><button data-a="stop" style="' + sm + ';background:#8a2b3a">⏹ Mashqni to‘xtatish</button></div>';
      if (!ed && !CHK) s += anaHtml();
      s += '<div style="margin-top:12px;text-align:left;font-size:15px;line-height:2.2">';
      for (var i = 0; i < hist.length - 1; i++) {
        if (i % 2 === 0) s += '<span style="opacity:.6;margin-left:6px">' + (i / 2 + 1) + '.</span> ';
        var mk = (S.engine && !PL) ? mark(i) : '', bad = mk === '??' ? '#ff6b6b' : mk ? '#ffb347' : '#fff';
        var kd = (panel === 'kk' || panel === 'kkpdn') ? kkDiff(i) : '';
        s += '<span data-g="' + (i + 1) + '" style="display:inline-block;padding:2px 8px;margin:2px;border-radius:8px;background:' + (cur === i + 1 ? '#6b5cf0' : '#262b66') + ';color:' + bad + '">' + hist[i + 1].n + mk + ((S.engine && !PL) ? ' <small style="opacity:.7;color:#fff">' + evFmt(evOf(i + 1)) + '</small>' : '') + (kd ? ' <small style="color:#ffb347">🦍' + kd + '</small>' : '') + '</span>';
      }
      s += '</div>';
      }
      var fi = document.getElementById('fpIn'), fv = fi ? fi.value : '', ff = fi && document.activeElement === fi;   // qayta chizishda yozilayotgan matn yo'qolmasin
      ov.innerHTML = s;
      if (fv || ff) { fi = document.getElementById('fpIn'); if (fi) { fi.value = fv; if (ff) fi.focus({ preventScroll: true }); } }
      if (WS) wsAfter();
      if (panel === 'book') bzWire();
      function on(id, f) { var el = ov.querySelector(id); if (el) el.onclick = f; }
      on('#bdX', function () { ov.remove(); if (WS && RW && !RW.ready) wsPost('review', { cancel: 1 }).catch(function () {}); if (g && g.onClose) try { g.onClose(); } catch (e) {} });
      on('#bd0', function () { if (PR) prGo(null, -1); else go(0); }); on('#bd1', function () { if (PR) prGo(null, PR.j - 1); else go(cur - 1); });
      on('#bd2', function () { if (PR) prGo(null, PR.j + 1); else go(cur + 1); }); on('#bd3', function () { if (PR) prGo(null, 99); else go(hist.length - 1); });
      on('#bdA', runAll); on('#bdFull', fullAna); on('#bdReel', function () { if (hist.length < 2) { alert('Avval kamida bitta yurish qiling.'); return; } if (AU.run) auStop('⏸ To‘xtatildi'); var L = window.spVideo && hist.every(function (h, i) { return !i || h.m; }) ? hist : null; if (!L) return analysisReel(); var ch = '', b = hist[0].b; for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) if ((r + c) % 2) ch += '.wbWB'.charAt(b[r][c] || 0); window.spVideo({ white: GI && GI.white, black: GI && GI.black, winner: GI && GI.winner, wu: GI && GI.wu, bu: GI && GI.bu, we: GI && GI.we, be: GI && GI.be, start: ch, moves: hist.slice(1).map(function (h) { return h.m; }) }); });
      on('#bdN', function () { newPos(start(), 1); });
      on('#bdRt', function () { delete FAIL[kf(hist[cur])]; analyzeCur(); draw(); });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-a]'), function (el) { el.onclick = function (ev) { if (ev) ev.stopPropagation(); act(el.getAttribute('data-a')); }; });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-rg]'), function (el) { el.oninput = function () { var o = el.nextElementSibling; if (o) o.textContent = rgTxt(el.getAttribute('data-rg'), +el.value); }; el.onchange = function () { rgSet(el.getAttribute('data-rg'), +el.value); }; });
      on('#fpCopyF', function () { cpTxt(fenOf(hist[cur]), '#fpCopyF'); }); on('#fpCopyP', function () { cpTxt(pdnOf(), '#fpCopyP'); });
      on('#fpLoad', function () { var ta = document.getElementById('fpIn'), v = ta ? ta.value : ''; if (ta) ta.value = ''; fpLoad(v); });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-r]'), function (el) { el.onclick = function () { if (DR.on && panel !== 'edit') drClick(+el.getAttribute('data-r'), +el.getAttribute('data-c')); else click(+el.getAttribute('data-r'), +el.getAttribute('data-c')); }; });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-g]'), function (el) { el.onclick = function () { go(+el.getAttribute('data-g')); }; });
      ov.scrollTop = st;
    }
    draw(); analyzeCur();
    if(weekly&&typeof g.onReady==='function')g.onReady();
    // 👹 Monster tahlilidan: shu pozitsiyadan kompyuterga qarshi darhol o'ynash
    if (g && (g.practiceMe === 1 || g.practiceMe === -1)) { if (g.practiceT) S.t = g.practiceT; act('me:' + g.practiceMe); }
  };
})();
