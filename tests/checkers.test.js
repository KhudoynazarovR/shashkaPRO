'use strict';
// Checkers (chk.js): server va telefon qoidasi bir xil, perft, damkada to'xtash, WCDF durang sanog'i, alohida reyting toifasi
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const C = require('../chk.js'), V = require('../vrules.js'), D = require('../draw-rules.js'), w = {}, x = vm.createContext({ window: w, WeakMap, Map, Array, Math, Number });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'rules-bridge.js'), 'utf8'), x);
const sq = s => ({ r: 8 - s[1], c: s.charCodeAt(0) - 97 }), put = o => { const b = Array.from({ length: 8 }, () => Array(8).fill(0)); for (const k in o) { const q = sq(k); b[q.r][q.c] = o[k]; } b.chk = 1; return b; };
const room = b => ({ moves: [], first: 'white', opening: { id: 'chk', side: 'w', board: b.flatMap((r, i) => [...r].filter((_, c) => (i + c) % 2).map(p => '.wbWB'[p])).join('') } });
const mv = (f, t, c) => ({ move: { from: sq(f), to: sq(t), captures: (c || []).map(sq) } });
test('perft 1–6: 7, 49, 302, 1469, 7361, 36768', () => {
  const p = (b, s, d) => { const L = w.allMoves(b, s); if (d === 1) return L.length; let n = 0; for (const m of L) { const q = w.applyMoveFull(b, m); q.chk = 1; n += p(q, 3 - s, d - 1); } return n; };
  const b = w.initialBoard(); b.chk = 1; assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => p(b, 2, d)), [7, 49, 302, 1469, 7361, 36768]);
});
test('qoidalar: dona orqaga olmaydi, damka qisqa, damkaga chiqqan dona to‘xtaydi', () => {
  const ok = (b, m) => V.check(room(b), 'white', m);
  assert(ok(put({ d4: 1, c3: 2, h8: 2 }), mv('d4', 'e5')).ok, 'orqaga olish majburiy emas'); assert(ok(put({ d4: 1, c3: 2, h8: 2 }), mv('d4', 'b2', ['c3'])).error);
  assert(ok(put({ a1: 3, h8: 2 }), mv('a1', 'c3')).error); assert(ok(put({ a1: 3, h8: 2 }), mv('a1', 'b2')).ok);
  assert(ok(put({ a1: 3, d4: 2 }), mv('a1', 'b2')).ok, 'uzoqdagi dona olinmaydi'); assert(ok(put({ c3: 3, b2: 2, h8: 2 }), mv('c3', 'd4')).error, 'damka orqaga ham oladi — majburiy');
  const r = ok(put({ b6: 1, c7: 2, e7: 2, h4: 2 }), mv('b6', 'd8', ['c7'])); assert(r.ok && !r.keep); assert.equal(r.st.b[0][3], 3); assert.equal(r.st.b[1][4], 2);   // e7 olinmaydi
});
test('tasodifiy 150 o‘yin: telefon yurishini server qabul qiladi, doska va yakun bir xil', () => {
  let seed = 7, caps = 0, ends = 0; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let g = 0; g < 150; g++) {
    const R = { moves: [], first: 'black', opening: C.START }; let b = w.initialBoard(), t = 2, f = null; b.chk = 1;
    for (let i = 0; i < 300; i++) {
      const L = f ? w.captureSteps(b, f.r, f.c) : (() => { const o = [], A = w.allCaptures(b, t).length; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] && w.isWhite(b[r][c]) === (t === 1)) o.push(...(A ? w.captureSteps(b, r, c) : w.simpleSteps(b, r, c))); return o; })();
      const st = V.stateOf(R); if (!L.length) { assert.equal(V.winnerOf(st), t === 1 ? 'black' : 'white'); ends++; break; }
      const m = L[rnd(L.length)], n = w.applyStep(b, m), more = m.captures.length > 0 && w.captureSteps(n, m.to.r, m.to.c).length > 0, k = V.check(R, t === 1 ? 'white' : 'black', { move: JSON.parse(JSON.stringify(m)), keepTurn: more });
      assert(k.ok, JSON.stringify([k, m])); assert.equal(!!k.keep, more); R.moves.push(m); V.commit(R, k); b = n; assert.equal(JSON.stringify(k.st.b), JSON.stringify(b)); caps += m.captures.length; f = more ? m.to : null; if (!more) t = 3 - t;
    }
  }
  assert(caps > 1000 && ends > 50);
});
test('durang: 40 yurish sanog‘i, dona yursa 0 dan; uch marta takror; IDF qoidalari qo‘llanmaydi', () => {
  const B = (w1, b1) => { const b = Array.from({ length: 8 }, () => Array(8).fill(null)); b[w1[0]][w1[1]] = 'W'; b[b1[0]][b1[1]] = 'B'; b[2][1] = 'b'; return b; }, W8 = [[7, 0], [6, 1], [5, 2], [4, 3], [3, 4], [2, 5], [1, 6]], B7 = [[0, 1], [0, 3], [0, 5], [0, 7], [1, 2], [1, 4]];
  let p = [W8[0], B7[0]], s = D.createDrawState(B(...p), 'white', true), r, i = 0;
  for (; i < 200; i++) { const q = [...p], k = i % 2; q[k] = k ? B7[(i >> 1) % 6] : W8[(i >> 1) % 7]; r = D.updateDraw(s, B(...p), { from: p[k], to: q[k], captures: [] }, k ? 'black' : 'white', B(...q)); p = q; if (r.draw) break; if (i === 59) assert.equal(r.info.text, '30/40'); }
  assert.equal(i, 79); assert.match(r.reason, /40 yurish/);
  s = D.createDrawState(B(W8[0], B7[0]), 'white', true); const go = (a, b, c) => D.updateDraw(s, B(a[0], a[1]), { from: c ? a[1] : a[0], to: c ? b[1] : b[0], captures: [] }, c ? 'black' : 'white', B(b[0], b[1]));
  const X = [[W8[0], B7[0]], [W8[1], B7[0]], [W8[1], B7[4]], [W8[0], B7[4]]]; let n = 0; for (; n < 20; n++) { r = go(X[n % 4], X[(n + 1) % 4], n % 2); if (r.draw) break; } assert.match(r.reason, /3 marta/); assert(n < 12);
});
test('chk turi: pozitsiya nomi, reyting toifasi, arxiv belgisi', () => {
  assert.equal(C.pos('chk'), 'chk'); assert.equal(C.pos('x'), 'std'); assert(C.is(C.open('chk'))); const G = require('../glicko.js'); assert.equal(G.catOf('chk'), 'chk'); assert(!G.CATS.includes('chk')); assert.equal(G.view({}).chk.r, 1500);
  const e = require('../gamearchive.js').entryOf({ id: 'L1', at: 5, w: 'A', b: 'B', wu: '1', bu: '2', win: 'draw', o: C.START.board, f: 'black', v: 'chk', m: [[2, 1, 3, 0, []]] }); assert.equal(e.game.v, 'chk'); assert.equal(e.game.highlight, null);
});
test.after(() => setTimeout(() => process.exit(), 50).unref());
