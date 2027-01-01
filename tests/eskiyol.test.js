'use strict';
// 3-avlod Dragon 2-avlod yodlagan 'mashq' yo'lini o'ynamaydi; saboq va 'mashq3' ishlaydi; 2-avlodda eskisi qoladi
const test = require('node:test'), assert = require('node:assert/strict'); let v = 3;
const A = require.resolve('../dragonai.js'); require.cache[A] = { id: A, filename: A, loaded: true, exports: { version: () => v } };
const P = require('../dragonpath.js'), { DARS, keyOf, idOf, SAFE } = P._t;
const sq = s => (8 - s[1]) * 8 + s.charCodeAt(0) - 97, B = Array(64).fill(0); 'c5,d4,a3,b2,d2,f2,a1,c1,e1,g1'.split(',').forEach(x => B[sq(x)] = 1); 'b8,d8,f8,h8,a7,c7,g5,f4,h6,h2'.split(',').forEach(x => B[sq(x)] = -1);
test('sarmat777 ga yutqazilgan 6-yurish: d2-e3 endi yoddan o‘ynalmaydi', () => {
  const k = keyOf(B, 1); assert.equal((DARS.get(k) || [])[0], '51-44', 'holat eski ro‘yxatda bor'); SAFE.clear(); const m = P.choose(B, 1, 'sarmat777', []); assert(!m || idOf(m) !== '51-44', m && idOf(m));
  v = 2; assert.equal(idOf(P.choose(B, 1, 'sarmat777', [])), '51-44'); v = 3;
  DARS.set(k, ['53-46', 0, '', 0, 'ld_1']); assert.equal(idOf(P.choose(B, 1, 'x', [])), '53-46'); DARS.set(k, ['53-46', 0, '', 0, 'mashq3']); assert.equal(idOf(P.choose(B, 1, 'x', [])), '53-46');
});
