// Mag'lubiyatdan saboq: xato yurish topiladi, to'g'risi hamma raqibga ishlaydi, xotira saqlanadi, eski o'yinlar navbati
const { test } = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const kv = {}; const S = require.resolve('../store.js'); require.cache[S] = { id: S, filename: S, loaded: true, exports: { db: {}, save() {}, isReady: () => true, kvGet: async k => kv[k], kvSet: async (k, v) => { kv[k] = JSON.parse(JSON.stringify(v)); } } };
const P = require('../dragonpath'), D = require('../dragondars'), KR = require('../kkrules'), t = P._t;
const ST = Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0);
// 6 yurishli o'yin: oqning 4-tanlovi xato
t.DARS.clear(); const MQ = [...t.MASHQ]; t.MASHQ.clear();
const all = [], bads = new Map(); { let b = ST, s = 1; for (let i = 0; i < 12; i++) { const M = KR.moves(b, s), m = M[0]; if (s > 0 && M.length > 1) all.push([t.keyOf(b, s), t.idOf(m), b, m, M[1]]); b = m.board; s = -s; } }
const E = all[3], A = async (b, s) => { const M = KR.moves(b, s), k = t.keyOf(b, s), i = all.findIndex(a => a[0] === k);
  if (i === 3) return { id: t.idOf(E[4]), v: 0 }; if (i >= 0) return { id: t.idOf(M[0]), v: i > 3 ? -200 : 0 };
  return { id: t.idOf(M[0]), v: t.keyOf(E[3].board, -1) === k ? 160 : 0 }; };
test('xato yurish topiladi; xato bo‘lmasa null', async () => {
  const r = await D.review(all, A); assert.equal(r.k, E[0]); assert.equal(r.bad, E[1]); assert.equal(r.good, t.idOf(E[4])); assert.equal(r.was, -160);
  assert.equal(await D.review(all, async (b, s) => ({ id: t.idOf(KR.moves(b, s)[0]), v: 0 })), null); assert.equal(await D.review(all, async () => null), null);
});
test('saboq takror va teng yo‘llardan oldin, hamma raqibga; yutgan yo‘l qoladi, lekin xatoning o‘zi emas', () => {
  const b = E[2], other = KR.moves(b, 1)[2] || KR.moves(b, 1)[0]; P.keep('X', [[E[0], E[1]]], 'd'); assert.equal(t.idOf(P.choose(b, 1, 'X', [])), E[1]);
  t.DARS.set(E[0], [t.idOf(E[4]), 0, E[1], -160, 'ld_1']); for (const o of ['X', 'Y']) assert.equal(t.idOf(P.choose(b, 1, o, [])), t.idOf(E[4]));
  P.keep('X', [[E[0], E[1]]], 'w'); assert.equal(t.idOf(P.choose(b, 1, 'X', [])), t.idOf(E[4])); P.keep('W', [[E[0], t.idOf(other)]], 'w'); assert.equal(t.idOf(P.choose(b, 1, 'W', [])), t.idOf(other)); t.DARS.clear(); t.MASHQ.clear();
});
test('xotira: bazadan o‘qiladi va yoziladi, bir o‘yin ikki marta olinmaydi', async () => {
  kv.dgdars = { L: [[E[0], [t.idOf(E[4]), 0, E[1], -160, 'ld_1']]], Q: [], D: ['ld_1'] }; assert(await D.load()); assert.equal(D.stat().saboq, 1); assert.equal(D.add('ld_1', all), false); assert.equal(D.add('ld_2', all), true); assert.equal(D.add('ld_2', all), false);
  await new Promise(r => setTimeout(r, 400)); assert.equal(kv.dgdars.Q.length, 1); assert.equal(kv.dgdars.Q[0].all[0].length, 2); assert.equal(kv.dgdars.L.length, 1);
});
test('arxivdagi eski mag‘lubiyatlar, IDF pozitsiyasi ham', async () => {
  const o = require('../idf780').find(x => x.id === 'III-4').board.replace(/[^wbWB]/g, '.'); let j = 0, b = Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? { w: 1, b: -1 }[o[j++]] || 0 : 0), s = 1; const b0 = b, m = [];
  for (let i = 0; i < 8; i++) { const x = KR.moves(b, s)[0]; let f = x.from; x.path.forEach((p, q) => { m.push([f >> 3, f & 7, p >> 3, p & 7, x.caps[q] == null ? [] : [[x.caps[q] >> 3, x.caps[q] & 7]]]); f = p; }); b = x.board; s = -s; }
  const g = { id: 'ld_9', w: 'DragonBOT', b: 'Q', win: 'black', m, o, at: 5 }; const n = D.stat().navbat; await D.past([g, { ...g, id: 'ld_10', win: 'draw' }, { ...g, id: 'ld_11', w: 'Q', b: 'DragonBOT' }, { ...g, id: 'z' }]);
  assert.equal(D.stat().navbat, n + 1); assert.equal(D._t.Q.at(-1).all[0][0], t.keyOf(b0, 1));
});
test('III-4: 7-yurishda e1-d2 yozilgan', () => { const x = Object.entries(t.T).filter(([, L]) => L.length === 1 && L[0][0] === '60-51' && L[0][1] === 0); assert(x.length >= 1); });
test('mashq yo‘llari qoidaga mos', () => { const J = require('../engine/dragon2-mashq.json'), K = Object.keys(J); assert(K.length > 20); assert.equal(MQ.length, K.length); for (const k of K) assert(KR.moves([...k.slice(0, 64)].map(v => v - 2), k[64] === 'w' ? 1 : -1).some(m => t.idOf(m) === J[k]), k); });
test.after(() => setTimeout(() => process.exit(), 50).unref());
