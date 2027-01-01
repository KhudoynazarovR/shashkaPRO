'use strict';
// Server to'xtashlari: /kesh sababni to'g'ri ko'rsatadi, masalalar oldindan bo'laklab tayyorlanadi, debyut mashqi yengil
const test = require('node:test'), assert = require('node:assert/strict');
test('xotira tozalash ustida turgan ish aybdor qilinmaydi', () => {
  const Q = require('../qotish'); Q.list().length = 0; const t = performance.now();
  Q.note(600, 'taymer a', t); Q.gc({ startTime: t - 580, duration: 570, detail: { kind: 4, flags: 0 } });
  Q.gc({ startTime: t + 5000, duration: 800, detail: { kind: 4, flags: 4 } });
  const r = Q.report(); assert.equal(Q.list().length, 2); assert.match(r, /taymer a \(shundan xotira tozalash 570 ms\)/); assert.match(r, /GC, to‘liq, majburiy/); Q.list().length = 0;
});
test('debyut: bir o‘tishdagi tanlov tartibi saralash bilan bir xil', () => {
  const B = require('../dragonbook'), R = require('../kkrules'), store = require('../store'), was = store.db.dragonOpening; store.db.dragonOpening = undefined; B.status(); const d = store.db.dragonOpening;
  let b = B.initial(), s = 1, ply = 0, n = 5; const rnd = () => (n = (n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  while (Object.keys(d.extra).length < 300) { const m = R.moves(b, s); if (!m.length || ply > 50) { b = B.initial(); s = 1; ply = 0; continue; } b = m[Math.floor(rnd() * m.length)].board; s = -s; if (++ply > 3) d.extra[B.key(b, s)] = { b: b.slice(), s, ply }; }
  const nodes = [...B.parseAll(), ...Object.entries(d.extra)], eski = now => {
    const v = nodes.filter(([k, n]) => !(d.retry[k] > now) && n.ply < 60 && n.b.filter(Boolean).length > 6 && R.moves(n.b, n.s).length > 0), c = (a, b) => a[1].ply - b[1].ply || a[0].localeCompare(b[0]);
    return v.filter(([k]) => d.entries[k]?.suspect).sort(c)[0] || v.filter(([k]) => !d.entries[k]).sort(c)[0] || v.filter(([k]) => d.entries[k].depth < 14).sort(c)[0] || null; };
  for (let i = 0; i < 900; i++) { const q = B.nextNode(d, 1000), e = i % 25 ? q : eski(1000); assert.equal(q && q[0], e && e[0]); if (!q) break; const x = rnd(); if (x < .2) d.retry[q[0]] = 2000; else d.entries[q[0]] = { depth: x < .5 ? 11 : 15, suspect: false }; if (x > .95) { const k = Object.keys(d.entries)[0]; d.entries[k].suspect = true; } }
  store.db.dragonOpening = was;
});
test('masalalar oldindan bo‘laklab tayyorlanadi', async () => {
  const store = require('../store'), was = { p: store.db.puzzles, r: store.db.pzRanks, f: store.db.pzFolders }; store.db.puzzles = []; store.db.pzRanks = undefined; const v = store.db.pzCombV1; store.db.pzCombV1 = 0;
  require('../pzimport.js')(store); const P = require('../pzbooks'); let long = 0, l = performance.now(), on = true;
  (function tick() { const n = performance.now(); long = Math.max(long, n - l); l = n; if (on) setImmediate(tick); })();
  const n = await P.warm(); on = false; assert(n > 500); const t = performance.now(), B = P.build(); assert(performance.now() - t < 15); assert(B.r.r3.length > 10); assert(long < 120, 'uzun to‘xtash ' + long);
  Object.assign(store.db, { puzzles: was.p, pzRanks: was.r, pzFolders: was.f, pzCombV1: v });
});
