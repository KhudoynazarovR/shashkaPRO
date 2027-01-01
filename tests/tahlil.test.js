'use strict';
// Hammaning tahlil taxtasi: haqiqiy Dragon bahosi — navbat, chegaralar, kesh, majburiy yurish, zaxira dvigatel
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const A = require('../tahlil.js'), R = require('../kkrules.js'), X = A._t;
const st = Array(64).fill(0).map((_, i) => { const r = i >> 3, c = i & 7; return (r + c) % 2 ? (r < 3 ? -1 : r > 4 ? 1 : 0) : 0; });
let calls = [], now = 0, most = 0, ready = true;
const reset = () => { X.C.clear(); calls = []; most = 0; };
X.set({ async pos(j) { calls.push(j); most = Math.max(most, ++now); await new Promise(r => setTimeout(r, 15)); now--; const L = R.moves(j.board, j.side), m = L[0]; if (!m) return { ev: -j.side * 9.9, over: 1 }; const best = { from: m.from, to: m.path.at(-1), caps: m.caps.length }; return { ev: 0.4, best, depth: 20, lines: j.plies ? [{ ev: 0.4, pv: [{ path: [m.from, ...m.path], caps: m.caps.length }] }] : undefined }; } }, { isReady: () => ready });
const post = (j, uid, hd) => new Promise(ok => A.handle({ method: 'POST', headers: {} }, {}, '/api/ai/tahlil', { verifyInitData: () => hd === 0 ? null : { id: uid || 5 }, send: (r, c, x) => ok({ c, ...x }), readBody: (q, n, f) => f(JSON.stringify(j)) }));

test('baho Dragondan, vaqt chegaralangan, takrori keshdan', async () => {
  reset(); const r = await post({ board: st, side: 1, time: 60, plies: 8 }); assert.equal(r.c, 200); assert.equal(r.eng, 'Dragon'); assert.equal(r.ev, 0.4); assert.equal(r.depth, 20); assert.equal(calls[0].time, 10);
  await post({ board: st, side: 1, time: 60, plies: 8 }, 6); assert.equal(calls.length, 1);
});
test('kirmagan va noto‘g‘ri holat rad etiladi', async () => {
  assert.equal((await post({ board: st, side: 1 }, 5, 0)).c, 401); assert.equal((await post({ board: [1], side: 1 })).c, 400);
});
test('hisob bittadan ketadi, bir odamda 3 tadan ortig‘i kutmaydi', async () => {
  reset(); const P = [0.1, 0.2, 0.3, 0.4].map(t => post({ board: st, side: 1, time: t })), Q = post({ board: st, side: -1, time: 0.5 }, 9), r = await Promise.all(P);
  assert.deepEqual(r.map(x => x.c), [200, 200, 200, 429]); assert.equal(r[3].error, 'busy'); assert.equal((await Q).c, 200); assert.equal(most, 1); assert.equal(X.W.size, 0);
});
test('majburiy yurish: keyingi holat baholanadi, yurishning o‘zi ko‘rsatiladi', async () => {
  reset(); const b = Array(64).fill(0), sq = s => (8 - s[1]) * 8 + s.charCodeAt(0) - 97; b[sq('c3')] = 1; b[sq('d4')] = -1; b[sq('h8')] = -1; b[sq('a1')] = 1; assert.equal(R.moves(b, 1).length, 1);
  const r = await post({ board: b, side: 1, time: 0.2, plies: 6 }); assert.deepEqual([r.best.from, r.best.to, r.best.caps], [sq('c3'), sq('e5'), 1]); assert.notDeepEqual(calls[0].board, b); assert.equal(r.lines[0].pv[0].path[0], sq('c3'));
});
test('Dragon tayyor bo‘lmasa eski dvigatel, nomi yashirilmaydi', async () => {
  reset(); ready = false; const P = require('../posdb.js'), o = P.multipv; P.multipv = (b, s, cb) => cb({ lines: [{ ev: 0.1, pv: [{ path: [42, 35], caps: 0 }] }] });
  const r = await post({ board: st, side: 1, plies: 4 }); P.multipv = o; ready = true; assert.equal(r.eng, 'KestoG'); assert.equal(r.depth, null); assert.equal(calls.length, 0);
});
test('belgilar: yutish imkoni qancha kamayganiga qarab', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'board.js'), 'utf8'), wc = /function uw\(e\) \{[^\n]*\}/.exec(s)[0], mk = /return loss >= 0\.38 [^\n]*/.exec(s)[0];
  const mark = new Function('t', 'a', 'b', wc + '; var loss = t * (uw(a) - uw(b)); ' + mk);
  assert.equal(mark(1, 3, 2), ''); assert.equal(mark(1, 0, -0.45), '?!'); assert.equal(mark(1, 0, -0.9), '?'); assert.equal(mark(1, 0, -1.6), '??'); assert.equal(mark(1, 9.9, 0), '??'); assert.equal(mark(-1, 0, 0.9), '?'); assert.equal(mark(-1, 0, -0.9), '');
});
test('navbat: qisqa so‘rov uzoq hisobni to‘xtatadi, chala javob keshga tushmaydi', async () => {
  reset(); let stop = 0; X.set({ async pos(j, cut) { const t = Date.now(); while (Date.now() - t < (j.time > 2 ? 3000 : 10) && !(cut && cut())) await new Promise(r => setTimeout(r, 5)); return { ev: 0.1, best: { from: 42, to: 35, caps: 0 }, depth: 9, lines: [{ ev: 0.1, pv: [{ path: [42, 35], caps: 0 }] }], cut: cut() ? 1 : undefined }; }, async more(j) { return { pv: j.more.map(p => ({ path: p, caps: 0 })), end: 'd' }; } }, { isReady: () => true, anStop: () => { stop++; } });
  const t = Date.now(), L = post({ board: st, side: 1, time: 6, plies: 8, n: 7 }, 11); await new Promise(r => setTimeout(r, 30)); const S = await post({ board: st, side: -1, time: 0.3, plies: 8 }, 12), l = await L;
  assert(Date.now() - t < 1000); assert.equal(stop, 1); assert.equal(l.cut, 1); assert.equal(S.cut, undefined); assert.equal(X.C.size, 1);
  const m = await post({ board: st, side: 1, more: [[42, 35]], plies: 30 }, 11); assert.equal(m.c, 200); assert.equal(m.end, 'd');
});
test.after(() => setTimeout(() => process.exit(process.exitCode || 0), 50));
