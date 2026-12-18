'use strict';
// Guruhdagi natija kartasi doimiy qoladi; bekor qilingan o'yin kartasi 1 daqiqada o'chadi.
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../groupcleanup.js');
test('natija kartasi o‘chirilmaydi', () => {
  const now = 1e12;
  assert.equal(C.cardDue({ text: '🏁 SHASHKAPRO — NATIJA' }, now).due, null);
  assert.equal(C.cardDue({ text: '🏁 x', cancelled: true }, now).due, now + C.CANCEL_MS);
  assert.equal(C.cardDue({ text: '🔍 qidiruv' }, now).kind, 'search');
});
test('guruh kodi havoladan o‘qiladi', () => {
  const re = /^(q[0-9a-f]{24})(?:_g(\d{5,16}))?$/;
  const id = 'q' + 'a'.repeat(24);
  assert.deepEqual([...re.exec(id + '_g1001234567890')].slice(1), [id, '1001234567890']);
  assert.equal(re.exec(id)[2], undefined);
  assert.ok(('lbf_' + id + '_g1001234567890').length <= 64);
});
