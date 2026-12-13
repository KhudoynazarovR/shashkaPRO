'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), U = require('../ugcore.js');
// 40-yurishdan keyingi holat: hamma donalar uydan chiqqan
function mid() {
  const st = U.start(); st.b.fill(0);
  [24, 25, 26, 27, 28, 29, 32, 33, 34, 35, 36, 37].forEach(i => { st.b[i] = U.W; });
  [20, 21, 22, 23, 30, 31, 38, 39, 40, 41, 42, 43].forEach(i => { st.b[i] = U.B; });
  st.ply = 84; st.turn = U.W; return st;
}
test('boshlang‘ich holatda hech kim uyda emas', () => { const st = mid(); assert.equal(U.atHome(st.b, U.W), 0); assert.equal(U.atHome(st.b, U.B), 0); });
test('40-yurishdan keyin oq uyiga qaytsa — mag‘lub', () => {
  const st = mid();
  assert.equal(U.play(st, 24, 16), true);   // a5 → a6
  assert.equal(st.over, true); assert.equal(st.res, U.B); assert.equal(st.why, 'back');
});
test('40-yurishdan keyin qora uyiga qaytsa — mag‘lub', () => {
  const st = mid(); st.turn = U.B; st.ply = 85;
  assert.equal(U.play(st, 39, 47), true);   // h4 → h3
  assert.equal(st.over, true); assert.equal(st.res, U.W); assert.equal(st.why, 'back');
});
test('40-yurishgacha uyga qaytish mumkin', () => {
  const st = U.start();
  assert.equal(U.play(st, 3, 4), true); assert.equal(U.play(st, 60, 59), true);
  assert.equal(U.play(st, 4, 3), true); assert.equal(st.over, false);
});
test('40-yurish tekshiruvi: uyda qolgan yutqazadi, ikkalasi ham — durang', () => {
  const st = mid(); st.ply = 79; st.turn = U.B; st.b[43] = 0; st.b[63] = U.B;
  assert.equal(U.play(st, 40, 48), true); assert.equal(st.res, U.W); assert.equal(st.why, 'home');
  const s2 = mid(); s2.ply = 79; s2.turn = U.B; s2.b[43] = 0; s2.b[63] = U.B; s2.b[37] = 0; s2.b[0] = U.W;
  assert.equal(U.play(s2, 40, 48), true); assert.equal(s2.res, 0); assert.equal(s2.why, 'home');
});
test('raqibda yurish qolmasa navbat yurganda qoladi', () => {
  const st = U.start(); st.b.fill(0);
  st.b[63] = U.B;                                   // qoraning yagona donasi h1 da qamalgan
  [62, 55, 61, 47, 0].forEach(i => { st.b[i] = U.W; });
  st.turn = U.W; st.ply = 10;
  assert.equal(U.play(st, 0, 1), true);
  assert.equal(st.over, false); assert.equal(st.turn, U.W);
});
