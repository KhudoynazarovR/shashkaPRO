// Doimiy mashq: pozitsiyalar navbati, yo'l topish va faqat yaxshilasa qabul qilish, xotira
const { test } = require('node:test'), assert = require('node:assert/strict');
const kv = {}; const S = require.resolve('../store.js'); require.cache[S] = { id: S, filename: S, loaded: true, exports: { db: {}, save() {}, isReady: () => true, kvGet: async k => kv[k], kvSet: async (k, v) => { kv[k] = JSON.parse(JSON.stringify(v)); } } };
const games = []; const LM = require.resolve('../ldmatch.js'); require.cache[LM] = { id: LM, filename: LM, loaded: true, exports: { view: () => ({ m: null, hist: [{ games }] }) } };
const Q = require('../dragonmashq'), P = require('../dragonpath')._t, KR = require('../kkrules'), t = Q._t;
test('navbat: yutqazilgan pozitsiya birinchi, keyin tekshirilmaganlar; 780 × 2', () => {
  assert.equal(Q.stat().jami, 1560); const a = t.next()[0]; games.push({ p: 'XII-9', c: 'b', r: 'l', at: 100 }, { p: 'III-4', c: 'w', r: 'd', at: 200 }); assert.equal(t.next()[0], 'XII-9 b');
  t.DONE['XII-9 b'] = [8, 0, 0, 150, 0]; assert.equal(t.next()[0], a); games[0].at = 300; assert.equal(t.next()[0], 'XII-9 b'); delete t.DONE['XII-9 b'];
});
// soxta dvigatel: Dragonning birinchi "tabiiy" yurishi (ro'yxatdagi birinchi) hamisha yutqazadi, boshqasi durang
test('yutqazgan yo‘l almashtiriladi; yaxshilanmasa olinmaydi', async () => {
  const x = t.BY.get('XX-1 w'), b0 = t.boardOf(x[1]), s0 = x[1].side === 'b' ? -1 : 1; Object.assign(t.T, { first: 3, base: 4, test: 4, run: 4, max: 5000 }); P.DARS.clear(); for (const k in P.LET) delete P.LET[k];
  let bad = null, all = false, taken = null; const E = [0, 1].map(i => ({ fresh() { taken = null; }, async ask(b, s) { const L = KR.moves(b, s), k = P.keyOf(b, s); if (i === 0 && s === 1 && b.join() === b0.join()) { bad = L[0].board.join(); return { m: L[0], v: 0 }; }
    if (i === 1 && taken == null) taken = b.join(); return { m: L[0], v: i === 1 && (all || taken === bad) ? 600 : 0 }; } }));
  if (s0 === 1) { const r = await Q.train(E, b0, s0, 1); assert.equal(r.l0, r.n0); assert.equal(r.l1, 0); const k = P.keyOf(b0, 1); assert(r.B[k]); assert.notEqual(r.B[k], P.idOf(KR.moves(b0, 1)[0])); all = true; const q = await Q.train(E, b0, s0, 1); assert.equal(q.B, null); assert(q.l0 > 0); } else assert.fail('oq boshlaydigan pozitsiya kerak');
});
test('xotira yuklanadi va yurishda ishlaydi', async () => {
  const x = t.BY.get('XX-1 w'), b = t.boardOf(x[1]), m = KR.moves(b, 1)[1], k = P.keyOf(b, 1); kv.dgmashq = { B: { [k]: P.idOf(m) }, D: { 'XX-1 w': [8, 3, 0, 1, 1] } }; assert(await Q.load());
  assert.equal(P.idOf(require('../dragonpath').choose(b, 1, 'har kim', [])), P.idOf(m)); assert.equal(Q.stat().tuzatildi, 1); assert(P.MASHQ.has(k));
});
test.after(() => setTimeout(() => process.exit(), 50).unref());
