'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { SETS, seed } = require('../shopseed');
const mk = shop => ({ db: { shop }, saves: 0, save() { this.saves++; } });

test('Har to‘plamda 4 ta har xil webp rasm bor va do‘kon chegarasiga sig‘adi', () => {
  const s = mk([]);
  assert.equal(seed(s), SETS.length);
  assert.equal(new Set(s.db.shop.map(x => x.id)).size, SETS.length);
  for (const x of s.db.shop) {
    assert.deepEqual(Object.keys(x.imgs), ['w', 'b', 'wk', 'bk']);
    assert.equal(new Set(Object.values(x.imgs)).size, 4);
    for (const v of Object.values(x.imgs)) {
      assert.match(v, /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/);
      assert(v.length <= 150000);
      assert.equal(Buffer.from(v.split(',')[1], 'base64').toString('latin1', 8, 12), 'WEBP');
    }
    assert(Number.isInteger(x.price) && x.price >= 0);
    assert.equal(x.by, '');
  }
});

test('Mavjud donalar va asosiy dona o‘zgarmaydi, qayta ishga tushganda takrorlanmaydi', () => {
  const old = { id: 'eski', name: 'Eski', price: 90, def: true, imgs: {} }, s = mk([old]);
  seed(s);
  assert.deepEqual(s.db.shop[0], { id: 'eski', name: 'Eski', price: 90, def: true, imgs: {} });
  const n = s.db.shop.length;
  assert.equal(seed(s), 0);
  assert.equal(s.db.shop.length, n);
});

test('Admin o‘chirgan to‘plam qaytib chiqmaydi, qo‘lda qo‘shilgani takrorlanmaydi', () => {
  const s = mk([{ id: 'x1', name: 'Yangi yil', price: 200, imgs: {}, by: '' }]);
  assert.equal(seed(s), SETS.length - 1);
  s.db.shop = s.db.shop.filter(x => x.id !== 'sp-donat');
  assert.equal(seed(s), 0);
  assert(!s.db.shop.some(x => x.id === 'sp-donat'));
});
