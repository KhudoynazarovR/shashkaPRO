'use strict';
// Dragon ustaxonasi tahlili: belgilar, baho ishorasi, qayta yechish, bekor qilish (soxta dvigatel — dona farqi)
const test = require('node:test'), assert = require('node:assert/strict'), V = require('../dragonreview.js'), R = require('../kkrules.js');
const mat = b => b.reduce((a, v) => a + (Math.abs(v) === 2 ? Math.sign(v) * 3 : v), 0);
function deep(b, s, d) { const L = R.moves(b, s); if (!L.length) return -s * 50; if (!d && !L[0].caps.length) return mat(b); let x = -s * 99; for (const m of L) { const v = deep(m.board, -s, Math.max(0, d - 1)); if (s * (v - x) > 0) x = v; } return x; }
let calls = 0; V._t.setEngine({ move(j, cb) { calls++; let best = null, x = 0; for (const m of R.moves(j.board, j.side)) { const v = deep(m.board, -j.side, 3); if (!best || j.side * (v - x) > 0) { best = m; x = v; } } setImmediate(() => cb({ from: best.from, to: best.path.at(-1), jumps: best.caps.length, path: best.path, ev: x * 200, depth: 4 })); } });
const B = (w, b) => { const o = Array(64).fill(0), q = (s, v) => s.split(' ').filter(Boolean).forEach(x => { o[(8 - x[1]) * 8 + x.charCodeAt(0) - 97] = v; }); q(w, 1); q(b, -1); return o; }, sq = s => (8 - s[1]) * 8 + s.charCodeAt(0) - 97, mvs = s => s.split(' ').map(x => x.split(/[-:]/).map(sq));
const done = async id => { for (let i = 0; i < 400; i++) { const v = V.view(id); if (v.ready || v.error || v.gone) return v; await new Promise(r => setTimeout(r, 10)); } throw Error('tugamadi'); };
test('dona beriladigan yurish belgilanadi, sababi va to\'g\'ri javobi bor', async () => {
  const v = await done(V.start({ board: B('c3 a1 e1', 'e5 h8 f8'), side: 1, moves: mvs('c3-d4 e5:c3 e1-f2') }).id);
  assert.match(v.mk[0], /^\?/); assert.equal(v.lost[0], 1); const best = Math.max(...Object.values(v.alts[0])); assert(best - v.alts[0]['42-35'] >= 0.4, JSON.stringify(v.alts)); assert(v.ev[0].ev > v.ev[1].ev);
});
test('baho doim oq nuqtai nazaridan, qora yurganda ham', async () => {
  const b = B('a1 c1 e1 g1', 'd8 h8'), w = await V.pos({ board: b, side: 1, time: 0.1, plies: 3 }), k = await V.pos({ board: b, side: -1, time: 0.1, plies: 3 }); assert(w.ev > 0 && k.ev > 0); assert.equal(k.lines[0].pv.length, 3); assert.equal(V._t.evW({ ev: 2990, tb: 'win' }, -1), -9.9); assert.equal(V._t.evW({ ev: 40000 }, -1), 9.9);
});
test('noto\'g\'ri partiya rad etiladi, yangisi eskisini to\'xtatadi', async () => {
  const s = B('c3 a1', 'e7 h8'); assert.throws(() => V.start({ board: s, side: 1, moves: mvs('c3-c4') }), /qoidaga/); assert.throws(() => V.start({ board: [], side: 1, moves: [[1, 2]] }), /noto/);
  const a = V.start({ board: s, side: 1, moves: mvs('c3-d4') }), b = V.start({ board: s, side: 1, moves: mvs('c3-b4') }); assert.equal(V.view(a.id).gone, 1); assert((await done(b.id)).ready); V.cancel(); assert.equal(V.view(b.id).gone, 1);
});
