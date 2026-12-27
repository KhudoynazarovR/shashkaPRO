'use strict';
// engine/dragon2-usta.json: har yurish qonuniy; botga qarshi yurish faqat o'sha botga; saboq undan ustun
const test = require('node:test'), assert = require('node:assert'), P = require('../dragonpath.js'), KR = require('../kkrules.js'), { USTA, DARS, J, idOf, keyOf } = P._t;
const un = k => [[...k.slice(0, 64)].map(v => v - 2), k[64] === 'w' ? 1 : -1];
test('yurishlar qonuniy', () => { let n = 0; for (const o in USTA) for (const k in USTA[o]) { const [b, s] = un(k); assert.equal(keyOf(b, s), k); assert.ok(KR.moves(b, s).some(m => idOf(m) === USTA[o][k]), o + ' ' + k); n++; } assert.ok(n > 5000, String(n)); });
test('botni yutgan yurish faqat o‘sha botga qarshi, saboq ustun', () => {
  const o = 'ripecherry', k = Object.keys(USTA[o]).find(k => !DARS.has(k) && !(J[o] || {})[k]), [b, s] = un(k);
  assert.equal(idOf(P.choose(b, s, 'RipeCherry', [])), USTA[o][k]);
  const alt = KR.moves(b, s).map(idOf).find(x => x !== USTA[o][k]); if (alt) { DARS.set(k, [alt, 0, '', 0]); assert.equal(idOf(P.choose(b, s, 'RipeCherry', [])), alt); DARS.delete(k); }
});
