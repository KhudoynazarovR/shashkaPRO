const test = require('node:test'), assert = require('node:assert');
const { upcoming } = require('../reccal');
const NOW = Date.UTC(2026, 11, 23, 20, 0);   // Toshkent: 24-dekabr 01:00, payshanba
const rec = o => ({ id: 'r1', name: 'Viloyatlar kubogi', days: [6], hh: 20, mm: 0, tpl: { tc: '2+2', kind: 'arena', prize: 2000 }, ...o });
test('weekly tournament gives every Saturday at 20:00 Tashkent time', () => {
  const l = upcoming([rec()], NOW, 14);
  assert.deepStrictEqual(l.map(x => x.at), [Date.UTC(2026, 11, 26, 15), Date.UTC(2027, 0, 2, 15)]);
  assert.strictEqual(l[0].p, 2000);
});
test('paused, skipped, already created and past dates are left out', () => {
  assert.strictEqual(upcoming([rec({ pause: true })], NOW, 14).length, 0);
  assert.strictEqual(upcoming([rec({ skip: '2026-12-26' })], NOW, 7).length, 0);
  assert.strictEqual(upcoming([rec({ made: { '2026-12-26': 't1' } })], NOW, 7).length, 0);
  assert.strictEqual(upcoming([rec({ days: [4], hh: 0 })], NOW, 0).length, 0);
});
