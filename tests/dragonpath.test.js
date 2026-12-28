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
test('xavfsiz takror: durang va yutuq qaytariladi, mag‘lubiyatdan keyin oxirgi takror unutiladi', () => {
  const a = t.idOf(KR.moves(ST, 1)[0]), b2 = KR.moves(KR.moves(ST, 1)[0].board, -1)[0].board, c = t.idOf(KR.moves(b2, 1)[1]), all = []; P.note(all, ST, 1, a); P.note(all, b2, 1, c);
  assert.equal(P.safe(ST, 1, 'Z'), null); P.keep('Z', all, 'l'); assert.equal(P.safe(ST, 1, 'Z'), null); P.keep('Z', all, 'd'); assert.equal(t.idOf(P.safe(ST, 1, 'z')), a); assert.equal(t.idOf(P.safe(b2, 1, 'Z')), c);
  P.keep('Z', all, 'l'); assert.equal(P.safe(b2, 1, 'Z'), null); assert.equal(t.idOf(P.safe(ST, 1, 'Z')), a); const o = t.idOf(KR.moves(ST, 1)[2]); P.keep('Z', [[all[0][0], o]], 'w'); assert.equal(t.idOf(P.safe(ST, 1, 'Z')), o);
});
test('tuzoq jadvali: yurishlar qoidaga mos; yutgan yo‘l birinchi, natijasiz urinishdan keyin xavfsiz takror', () => {
  let n = 0; for (const bot in t.J) for (const [k, L] of Object.entries(t.J[bot])) { const b = [...k.slice(0, 64)].map(v => v - 2), M = KR.moves(b, k[64] === 'w' ? 1 : -1).map(t.idOf); n++; for (const x of L) { assert(M.includes(x[0]), k); assert(x[2] == null || x[2] >= -25, bot + x[2]); } } assert(n > 50);
  const s = ST, tr = [], m = P.choose(s, 1, 'Adder', tr); assert(m && t.J.adder[t.keyOf(s, 1)].some(x => x[0] === t.idOf(m)));
  for (let i = 0; i < 60; i++) P.end('Adder', tr, 'd'); const a = t.idOf(KR.moves(ST, 1)[0]); P.keep('Adder', [[t.keyOf(s, 1), a]], 'd'); assert.equal(P.trap(s, 1, 'Adder'), null); assert.equal(t.idOf(P.choose(s, 1, 'Adder', [])), a);
  assert.equal(P.trap(s, 1, 'Begona'), null);
});
test('sarmat777 tuzog‘i: 1.c3-b4 f6-e5 2.g3-h4 e5-f4 3.e3:g5 h6:f4 4.b4-a5 b6-c5', () => {
  const sq = x => (8 - +x[1]) * 8 + x.charCodeAt(0) - 97; let b = ST, s = 1;
  for (const x of 'c3b4 f6e5 g3h4 e5f4 e3g5 h6f4 b4a5 b6c5 b2c3 c5b4 a3c5 d6b4 f2g3 e7d6 g3e5 d6f4 c3d4 b4a3 g1f2 f8e7 f2g3 e7d6 g3e5 d6f4 e1f2 d8e7 a1b2 g7f6'.split(' ')) { const M = KR.moves(b, s), m = M.find(m => m.from === sq(x) && m.to === sq(x.slice(2))); if (s < 0 && M.length > 1) assert.equal(t.idOf(P.choose(b, s, 'sarmat777', [])), t.idOf(m), x); b = m.board; s = -s; }
});
test('litayushi kitobi: hamma yurish qoidaga mos, saboq va xavfsiz takror undan ustun', () => {
  const K = Object.keys(t.LET), bo = k => [...k.slice(0, 64)].map(v => v - 2); assert(K.length > 3500);
  for (const k of K) assert(KR.moves(bo(k), k[64] === 'w' ? 1 : -1).some(m => t.idOf(m) === t.LET[k]), k);
  const k = K.find(k => !t.DARS.has(k) && !t.T[k] && KR.moves(bo(k), k[64] === 'w' ? 1 : -1).length > 2), b = bo(k), s = k[64] === 'w' ? 1 : -1, x = t.idOf(KR.moves(b, s).find(m => t.idOf(m) !== t.LET[k]));
  assert.equal(t.idOf(P.choose(b, s, 'Yangi', [])), t.LET[k]); P.keep('Yangi', [[k, x]], 'd'); assert.equal(t.idOf(P.choose(b, s, 'Yangi', [])), x);
  t.DARS.set(k, [t.LET[k], 0, '', 0, 'x']); assert.equal(t.idOf(P.choose(b, s, 'Yangi', [])), t.LET[k]); t.DARS.delete(k);
});
test('kitob: 1.c3-d4 a7-b6 2.b2-c3 d6-c5 dan keyin yagona to‘g‘ri yurish 3.c3-b4', () => {
  const b = [...'2121212122121212212222211212222222232321323232322223232332323222'].map(v => v - 2);
  assert.equal(t.idOf(P.choose(b, 1, 'Adder', [])), '42-33');
});
test('kitob: sarmat777 yutgan yo‘l takrorlanmaydi (b6-a5 dan keyin g7-f6, keyin c7-b6 va d8-e7)', () => {
  for (const [k, id] of [['212121212212121222212221121222222222232322222232232323233232323', '14-21'], ['212121212212121222212221122222222222232312323232222322233232323', '10-17'], ['212121222222222222212123121222222222222212322222222323223232323', '3-12']])
    assert.equal(t.idOf(P.choose([...k + '2'].map(v => v - 2), -1, 'sarmat777', [])), id);
});
