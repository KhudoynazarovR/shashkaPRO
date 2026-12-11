'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
process.env.SUP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sup-'));
const sp = require('../support');
const PNG = 'data:image/png;base64,' + Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').toString('base64');

test('har bir foydalanuvchining yozishmasi alohida', () => {
  const s = sp.root({});
  sp.userSend(s, { id: '11', name: 'Akmal' }, { text: 'Vaqtim xato' }, 1e6);
  sp.userSend(s, { id: '22', name: 'Dilnoza' }, { text: 'Olmos qanday olinadi?' }, 1e6);
  sp.adminSend(s, '11', { text: 'Ko‘rib chiqyapman' }, 1e6 + 1);
  assert.equal(s.th['11'].m.length, 2);
  assert.equal(s.th['22'].m.length, 1);
  assert.equal(s.th['22'].m[0].x, 'Olmos qanday olinadi?');
  assert.equal(s.th['11'].uu, 1); assert.equal(s.th['11'].ua, 0); assert.equal(s.th['22'].ua, 1);
});
test('filtrlar va qidiruv', () => {
  const s = sp.root({});
  sp.userSend(s, { id: '1', name: 'A' }, { text: 'salom bor' }, 1000);
  sp.userSend(s, { id: '2', name: 'B' }, { text: 'xato bor' }, 2000);
  sp.adminSend(s, '2', { text: 'tuzatildi' }, 3000); s.th['2'].st = 'done';
  assert.deepEqual(sp.list(s, 'wait').map(x => x.uid), ['1']);
  assert.deepEqual(sp.list(s, 'done').map(x => x.uid), ['2']);
  assert.deepEqual(sp.list(s, '').map(x => x.uid), ['2', '1']);
  assert.deepEqual(sp.list(s, '', 'tuzatil').map(x => x.uid), ['2']);
});
test('limitlar: tez-tez yozish, bloklash, bo‘sh xabar', () => {
  const s = sp.root({});
  sp.userSend(s, { id: '5', name: 'X' }, { text: 'birinchi' }, 10000);
  assert.throws(() => sp.userSend(s, { id: '5', name: 'X' }, { text: 'ikkinchi' }, 12000), /kuting/);
  assert.throws(() => sp.userSend(s, { id: '5', name: 'X' }, { text: '' }, 30000), /bo‘sh/);
  s.th['5'].ban = true;
  assert.throws(() => sp.userSend(s, { id: '5', name: 'X' }, { text: 'yana' }, 60000), /cheklangan/);
});
test('rasm: faqat haqiqiy rasm, nomi tekshiriladi', () => {
  const s = sp.root({});
  const r = sp.userSend(s, { id: '7', name: 'R' }, { text: '', img: PNG }, 1e7);
  assert.match(r.msg.img, /^7_[0-9a-f]{18}\.png$/);
  assert.ok(fs.existsSync(sp.imgPath(r.msg.img)));
  assert.throws(() => sp.saveImg(s, '7', 'data:image/png;base64,' + Buffer.from('<script>').toString('base64')), /rasm/i);
  assert.equal(sp.imgPath('../../etc/passwd'), null);
});
test('hal qilinganlarning eski rasmlari o‘chadi', () => {
  const s = sp.root({});
  const r = sp.userSend(s, { id: '8', name: 'Q' }, { text: 'rasm', img: PNG }, 1000);
  const fp = sp.imgPath(r.msg.img);
  s.th['8'].st = 'done';
  assert.equal(sp.sweep(s, 1000 + 31 * 864e5), 1);
  assert.ok(!fs.existsSync(fp)); assert.ok(s.th['8'].m[0].gone);
});
test('eski taklif xabarlari ko‘chiriladi', () => {
  const s = sp.root({ feedback: [{ t: 5, uid: '9', name: 'Old #9', text: 'eski taklif' }, { t: 6, uid: null, name: 'mehmon', text: 'x' }] });
  assert.equal(s.th['9'].m[0].x, 'eski taklif');
  assert.equal(s.th['9'].name, 'Old');
  assert.equal(Object.keys(s.th).length, 1);
});
test('API: oddiy foydalanuvchi admin ro‘yxatini ololmaydi', () => {
  let code;
  const store = require('../store');
  const url = new URL('http://x/api/sup/list');
  const ready = store.isReady;
  store.isReady = () => true;
  try {
    assert.equal(sp.handle({ headers: {}, method: 'GET' }, {}, url, { verifyInitData: () => ({ id: 1 }), isAdmin: () => false, send: (_, c) => code = c }), true);
  } finally { store.isReady = ready; }
  assert.equal(code, 403);
});
