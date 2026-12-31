// videoview.js — «Video yaratish» oynasini ochadi (spVideo). O'ynaydigan sahifa alohida: public/video/video.html (iframe), server: videosrv.js.
// spVideo(g): g — spBoardOpen bilan bir xil { white, black, winner, start, first, moves:[{from,to,captures}] } yoki moves:[{path,caps}]; qo'shimcha wu, bu, we, be.
(function () {
  if (window.spVideo) return;
  // arxivda ko'p urishning faqat boshi va oxiri bor: urilgan donalarga qarab to'liq yo'lni topadi (yo'lda damka bo'lsa, damkadek davom etadi)
  function yol(b, f, to, C) {
    var p = b[f[0]][f[1]], w = p % 2, best = null, n = 0;
    function och(r, c) { return r >= 0 && c >= 0 && r < 8 && c < 8 && (!b[r][c] || (r === f[0] && c === f[1])); }
    function yur(r, c, k, left, way, tart) {
      if (best && best.tart || ++n > 20000) return;
      if (!left.length) { if (r === to[0] && c === to[1] && (!best || tart)) best = { way: way, tart: tart }; return; }
      for (var i = 0; i < left.length; i++) {
        var y = left[i][0], x = left[i][1], dr = y > r ? 1 : -1, dc = x > c ? 1 : -1, d = Math.abs(y - r), j, a, q; if (d !== Math.abs(x - c) || (!k && d !== 1)) continue;
        for (j = 1; j < d && och(r + dr * j, c + dc * j); j++); if (j < d) continue;
        for (j = 1; j < 8 && (k || j === 1); j++) { a = y + dr * j; q = x + dc * j; if (!och(a, q)) break; yur(a, q, k || a === (w ? 0 : 7), left.slice(0, i).concat(left.slice(i + 1)), way.concat([[a, q]]), tart && !i); }
      }
    }
    yur(f[0], f[1], p > 2, C, [f], true); return best && best.way;
  }
  function norm(g) {
    var b = [], i, r, c, k = 0, M = [], st = String(g.start || '');
    for (r = 0; r < 8; r++) { b.push([]); for (c = 0; c < 8; c++) { var x = 0; if ((r + c) % 2) x = st.length === 32 ? ({ w: 1, b: 2, W: 3, B: 4 }[st.charAt(k++)] || 0) : r < 3 ? 2 : r > 4 ? 1 : 0; b[r].push(x); } }
    var L = g.moves || [], cur = null, lastP = 0;
    for (i = 0; i < L.length; i++) {
      var x0 = L[i], P = x0.path ? x0.path.map(function (q) { return [q[0], q[1]]; }) : [[x0.from.r, x0.from.c], [x0.to.r, x0.to.c]], C = x0.path ? (x0.caps || []).map(function (q) { return [q[0], q[1]]; }) : (x0.captures || []).map(function (y) { return [y.r, y.c]; });
      var f = P[0], e = P[P.length - 1], p = b[f[0]][f[1]]; if (!p) break;
      if (C.some(function (q) { return !b[q[0]][q[1]] || b[q[0]][q[1]] % 2 === p % 2; })) break;
      if (!x0.path && C.length > 1) { var Y = yol(b, f, e, C); if (Y) P = Y; }
      var more = !x0.path && cur && cur.c.length && C.length && p % 2 === lastP && cur.p[cur.p.length - 1][0] === f[0] && cur.p[cur.p.length - 1][1] === f[1];   // ko'p urish arxivda bosqichma-bosqich
      b[f[0]][f[1]] = 0; C.forEach(function (q) { b[q[0]][q[1]] = 0; });
      var king = p < 3 && P.slice(1).some(function (q) { return q[0] === (p === 1 ? 0 : 7); });
      b[e[0]][e[1]] = king ? p + 2 : p; lastP = p % 2;
      if (more) { cur.p = cur.p.concat(P.slice(1)); cur.c = cur.c.concat(C); if (king) cur.k = 1; } else { cur = { f: f, p: P.slice(1), c: C, k: king ? 1 : 0 }; M.push(cur); }
    }
    return M;
  }
  function name(s, d) { s = String(s || '').replace(/[<>⚪⚫]|🟢|🔴|\(siz\)/g, '').replace(/\s+/g, ' ').trim(); var m = /^(.*?)\s*\(?(\d{3,4})\)?$/.exec(s); return m && m[1] ? { n: m[1].slice(0, 18), e: m[2] } : { n: (s || d).slice(0, 18), e: '' }; }
  function doska() { try { var m = JSON.parse(localStorage.getItem('rc_menu_v1') || '{}'); return m.board >= 0 ? m.board : -1; } catch (e) { return -1; } }   // o'yinda tanlangan doska (skin.js BOARDS raqami)
  window.spVideo = function (g) {
    if (document.getElementById('spVid')) return;
    var M = norm(g || {}); if (!M.length) { alert('Avval kamida bitta yurish bo‘lsin.'); return; }
    var w = name(g.white, 'Oq'), b = name(g.black, 'Qora'), sq = function (q) { return 'abcdefgh'.charAt(q[1]) + (8 - q[0]); };
    M.forEach(function (m) { var s = m.c.length ? ':' : '-', a = [sq(m.f)].concat(m.p.map(sq)); m.t = a.join(s); m.ts = a[0] + s + a[a.length - 1]; });
    window.__spVid = { start: String(g.start || '').length === 32 ? String(g.start) : '', moves: M, w: w.n, b: b.n, we: g.we ? String(g.we) : w.e, be: g.be ? String(g.be) : b.e, wu: g.wu || '', bu: g.bu || '', win: g.winner === 'white' ? 'w' : g.winner === 'black' ? 'b' : g.winner === 'draw' ? '=' : '',
      prem: !window.rcIsPremium || window.rcIsPremium() ? 1 : 0, doska: doska(), init: (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || '', tg: window.Telegram && Telegram.WebApp, close: close };
    var d = document.createElement('div'); d.id = 'spVid'; d.style.cssText = 'position:fixed;inset:0;z-index:2147483500;background:#0d0e12';
    d.innerHTML = '<iframe title="Video yaratish" src="/video/video.html?v=5" allow="autoplay" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>';
    document.body.appendChild(d);
  };
  function close() { var d = document.getElementById('spVid'); if (d) d.remove(); window.__spVid = null; }
})();
