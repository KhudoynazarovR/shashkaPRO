'use strict';
// Mini o'yin navbati → admin tanlagan guruhlarga «raqib qidirilmoqda» kartasi
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), Module = require('module');
const R = path.join(__dirname, '..') + path.sep;
function stub(f, exp) { const m = new Module(R + f); m.filename = R + f; m.loaded = true; m.exports = exp; require.cache[R + f] = m; }
const db = { groups: [-1001, -1002, -1003], quickAdGroups: ['-1001'], quickAdGroupsMini: { ug: ['-1002', '-1003'] } };
stub('store.js', { db, isReady: () => true, save() {}, users: () => ({ 11: { name: 'Ali' }, 22: { name: 'Vali' } }), avOf: () => 0 });
const calls = [];
let mid = 100;
stub('gcard.js', { tg: (method, p) => { calls.push([method, p]); return Promise.resolve(method === 'sendMessage' ? { ok: true, result: { message_id: ++mid } } : { ok: true }); }, mmUrl: () => '' });
const rooms = new Map(), remembered = {}, forgotten = [];
stub('ugroom.js', { rooms, remember: (k, o) => { remembered[k] = o; }, forget: k => forgotten.push(k) });
stub('telegraminlinegames.js', { allowed: () => true, MESSAGE: '' });
const QG = require('../quickadgroups.js');
const M = require('../mgplay.js'), { GAD, Q, gadPublish, gadTick } = M._gad;
const conn = (uid, name) => { const out = []; return { out, lb: { tg: 1, uid, name }, ws: { readyState: 1, send: s => out.push(JSON.parse(s)) } }; };

test('mini guruhlar: o‘yin bo‘yicha alohida, saqlash noma’lum guruhni rad etadi', () => {
  assert.deepEqual(QG.miniGroups(db, 'ug'), ['-1002', '-1003']);
  assert.deepEqual(QG.miniGroups(db, 'mm'), []);
  assert.deepEqual(QG.selectedGroups(db), ['-1001']);
  const s = { db: JSON.parse(JSON.stringify(db)), isReady: () => true, save() {} };
  assert.deepEqual(QG.saveMini(s, { mm: ['-1001'] }).mm, ['-1001']);
  assert.deepEqual(s.db.quickAdGroupsMini.ug, ['-1002', '-1003']);   // berilmagan o'yin o'zgarmaydi
  assert.throws(() => QG.saveMini(s, { go: ['-1009'] }));
});

test('navbatdagi o‘yinchi faqat shu o‘yin guruhlariga e’lon qilinadi, kirilsa «topildi» bo‘ladi', async () => {
  calls.length = 0;
  const c = conn('11', 'Ali');
  M.handle(c, { type: 'mgQueue', g: 'ug', tc: '3+2' });
  const q = Q.get('11'); assert.ok(q);
  const ad = await gadPublish(q);
  const sent = calls.filter(x => x[0] === 'sendMessage');
  assert.deepEqual(sent.map(x => x[1].chat_id), ['-1002', '-1003']);
  assert.match(sent[0][1].text, /UGOLKI — RAQIB QIDIRILMOQDA/);
  assert.match(sent[0][1].reply_markup.inline_keyboard[0][0].url, new RegExp('startapp=ug_' + ad.code + '$'));
  assert.equal(remembered[ad.code].uid, '11');
  rooms.set(ad.code, { p: [{ uid: '11' }, { uid: '22' }] });   // guruhdan kimdir kirdi
  gadTick();
  assert.equal(Q.has('11'), false);
  assert.equal(GAD.has('11'), false);
  assert.equal(calls.filter(x => x[0] === 'editMessageText').length, 2);
  assert.ok(c.out.some(m => m.type === 'mgQueueEnd' && m.why === 'group'));
});

test('bekor qilinsa karta o‘chiriladi va xona unutiladi', async () => {
  calls.length = 0;
  const c = conn('22', 'Vali');
  M.handle(c, { type: 'mgQueue', g: 'ug', tc: '5+3' });
  const ad = await gadPublish(Q.get('22'));
  assert.equal(ad.msgs.length, 0);   // guruhlar 1 daqiqalik tanaffusda — ikkinchi e'lon yuborilmaydi
  M.handle(c, { type: 'mgCancel' });
  assert.equal(GAD.has('22'), false);
  assert.ok(forgotten.includes(ad.code));
});

test('guruh tanlanmagan o‘yin e’lon qilinmaydi', async () => {
  calls.length = 0;
  const c = conn('33', 'Sami');
  M.handle(c, { type: 'mgQueue', g: 'mm', tc: '30' });
  assert.equal(await gadPublish(Q.get('33')), null);
  assert.equal(calls.length, 0);
  M.handle(c, { type: 'mgCancel' });
});

test('guruhda /ugolki: shu guruh va boshqa tanlangan guruhlar, zalda ko‘rinadi, egasi bekor qiladi', async () => {
  calls.length = 0;
  const msg = (chat, uid) => ({ chat: { id: Number(chat), type: 'supergroup' }, from: { id: uid, first_name: 'Ali' } });
  assert.match(await M.groupCommand(msg('-1001', 11), 'ug', ''), /yoqilmagan/);   // shashka guruhi, Ugolki tanlanmagan
  M._gad.GCMD.clear();
  assert.equal(await M.groupCommand(msg('-1003', 44), 'ug', '5+3'), '');
  const ad = M._gad.GCMD.get('44');
  assert.equal(ad.tc, '5+3');
  assert.equal(calls.filter(x => x[0] === 'sendMessage')[0][1].chat_id, '-1003');   // avval buyruq yozilgan guruh
  const c = conn('22', 'Vali'); M.handle(c, { type: 'mgInfo', g: 'ug' });
  const info = c.out.find(m => m.type === 'mgInfo');
  assert.ok(info.wait.some(w => w.uid === '44' && w.ga === 'mx:ug:' + ad.code));
  await M.onCallback({ id: 'q1', data: 'mgX:' + ad.code, from: { id: 22 } });
  assert.ok(M._gad.GCMD.has('44'));   // begona bekor qila olmaydi
  await M.onCallback({ id: 'q2', data: 'mgX:' + ad.code, from: { id: 44 } });
  assert.equal(M._gad.GCMD.has('44'), false);
  assert.ok(calls.some(x => x[0] === 'deleteMessage'));
});
