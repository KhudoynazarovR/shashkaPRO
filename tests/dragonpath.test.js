// Dragon takrorlamaydi: yo'l tanlash, xotira, arxivdan tiklash, jadvaldagi yurishlarning qoidaga mosligi
const { test } = require('node:test'), assert = require('node:assert/strict'), P = require('../dragonpath'), KR = require('../kkrules'), t = P._t;
const ST = Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0);
test('jadval: har yurish qoidaga mos va eng yaxshisidan 0.10 dan ortiq past emas', () => {
  const E = Object.entries(t.T); assert(E.length > 300, 'yo‘llar ' + E.length);
  for (const [k, L] of E) { const b = [...k.slice(0, 64)].map(v => v - 2), M = KR.moves(b, k[64] === 'w' ? 1 : -1).map(t.idOf), top = Math.max(...L.map(x => x[1])); assert(L.length); for (const x of L) { assert(M.includes(x[0]), k); assert(top - x[1] <= 10); } }
});
test('teng yo‘llar navbat bilan, yutgani qaytariladi, yutqazgani chetlab o‘tiladi', () => {
  const k = Object.keys(t.T).find(k => t.T[k].length >= 3), b = [...k.slice(0, 64)].map(v => v - 2), s = k[64] === 'w' ? 1 : -1, n = t.T[k].length, go = (o, r) => { const tr = [], m = P.pick(b, s, o, tr); P.end(o, tr, r); return t.idOf(m); };
  assert.equal(new Set(Array.from({ length: n + 2 }, () => go('A', 'd'))).size, n);
  const w = go('B', 'w'); assert.equal(go('b', 'd'), w, 'yutgan yo‘l, katta-kichik harf farqsiz');
  const l = go('C', 'l'); for (let i = 0; i < n - 1; i++) assert.notEqual(go('C', 'd'), l);
  assert.equal(P.pick(ST.map(() => 0), 1, 'A'), null);
});
test('arxivdagi o‘yindan xotira tiklanadi, IDF va begona o‘yinlar olinmaydi', () => {
  let b = ST, s = 1; const m = [], tr = [];
  for (let i = 0; i < 16; i++) { const x = (s > 0 && P.pick(b, s, 'yo‘q', tr)) || KR.moves(b, s)[0]; let f = x.from; x.path.forEach((p, j) => { m.push([f >> 3, f & 7, p >> 3, p & 7, x.caps[j] == null ? [] : [[x.caps[j] >> 3, x.caps[j] & 7]]]); f = p; }); b = x.board; s = -s; }
  const g = { id: 'ld_x', w: 'DragonBOT', b: 'Bot1', win: 'draw', m };
  assert.equal(t.seed([g, { ...g, id: 'q' }, { ...g, o: 'bbb' }, { ...g, w: 'Ali' }]), 1); assert(tr.length > 1); assert.deepEqual(t.traceOf(m, 1).filter(x => tr.some(y => y.join() === x.join())), tr);
  const q = t.MEM.get('bot1'); for (const [k, id] of tr) assert.deepEqual(q.get(k)[id], [1, 0, 1, 0]);
});
