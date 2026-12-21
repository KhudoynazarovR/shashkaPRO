'use strict';
// Ugolki guruh kartasi: o'yin tugaganda «Raqib topildi» xabari «UGOLKI — NATIJA» kartasiga aylanadi (shashkadagidek)
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), Module = require('module');
const R = path.join(__dirname, '..') + path.sep;
function stub(f, exp) { const m = new Module(R + f); m.filename = R + f; m.loaded = true; m.exports = exp; require.cache[R + f] = m; }
const db = { groups: [-1002], quickAdGroupsMini: { ug: ['-1002'] } };
stub('store.js', { db, isReady: () => true, save() {}, users: () => ({ 11: { name: 'Ali' }, 22: { name: 'Vali' } }), avOf: () => 0 });
const calls = []; let mid = 500;
stub('gcard.js', { tg: (method, p) => { calls.push([method, p]); return Promise.resolve(method === 'sendMessage' ? { ok: true, result: { message_id: ++mid } } : { ok: true }); }, mmUrl: () => '' });
const rooms = new Map();
stub('ugroom.js', { rooms, remember() {}, forget() {} });
stub('telegraminlinegames.js', { allowed: () => true, MESSAGE: '' });
const M = require('../mgplay.js'), { Q, gadPublish, gadTick } = M._gad;
const conn = (uid, name) => ({ lb: { tg: 1, uid, name }, ws: { readyState: 1, send() {} } });

test('guruhdan boshlangan Ugolki natijasi o‘sha kartaga yoziladi, tugmalar shashkadagidek', async () => {
  M.handle(conn('11', 'Ali'), { type: 'mgQueue', g: 'ug', tc: '3+2' });
  const ad = await gadPublish(Q.get('11'));
  const room = { p: [{ uid: '11', name: 'Ali', side: 1 }, { uid: '22', name: 'Vali', side: 2 }], tcK: '3+2', games: 1, startAt: Date.now() - 300e3, S: { ply: 60 } };
  rooms.set(ad.code, room);
  gadTick();
  assert.deepEqual(room.grp.msgs, ad.msgs);
  room.rt = { 11: { from: 1621, to: 1607 }, 22: { from: 1659, to: 1674 } };
  room.archiveKey = 'a'.repeat(64);
  calls.length = 0;
  assert.equal(M.ugResult(room, 2, 'goal'), 1);
  const e = calls.find(x => x[0] === 'editMessageText')[1];
  assert.equal(e.chat_id, '-1002');
  assert.match(e.text, /UGOLKI — NATIJA/);
  assert.match(e.text, /Ali · 1607 \(−14\)/);
  assert.match(e.text, /Vali · 1674 \(\+15\)/);
  assert.match(e.text, /0 : 1 · 🏆 G‘olib: Vali/);
  assert.match(e.text, /5 daq 0 son · 30 yurish/);
  const row = e.reply_markup.inline_keyboard[0];
  assert.equal(row[0].callback_data, 'mgN:ug:3+2');
  assert.match(row[1].url, /startapp=ar_a{64}$/);
});

test('reytingsiz o‘yin: «Reyting o‘zgarmadi», arxiv bo‘lmasa ko‘rish tugmasi yo‘q', () => {
  const room = { p: [{ uid: '11', name: 'Ali', side: 1 }, { uid: '22', name: 'Vali', side: 2 }], tcK: '5+3', games: 1, S: { ply: 4 }, rt: null, grp: { msgs: [{ chat: '-1002', mid: 9 }] } };
  const c = M.ugResultCard(room, 0, 'agree', Date.now());
  assert.match(c.text, /🤝 Durang/);
  assert.match(c.text, /Reyting o‘zgarmadi/);
  assert.equal(c.reply_markup.inline_keyboard[0].length, 1);
});

test('«Yangi o‘yin» bosilsa, bosgan odam shu guruhda yangi taklif ochadi', async () => {
  calls.length = 0;
  await M.onCallback({ id: 'q9', data: 'mgN:ug:5+3', from: { id: 22, first_name: 'Vali' }, message: { chat: { id: -1002, type: 'supergroup' }, message_id: 1 } });
  const ad = M._gad.GCMD.get('22');
  assert.ok(ad); assert.equal(ad.tc, '5+3');
  assert.ok(calls.some(x => x[0] === 'sendMessage' && x[1].chat_id === '-1002'));
  assert.ok(calls.some(x => x[0] === 'answerCallbackQuery'));
});
