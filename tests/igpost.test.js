'use strict';
// Yangi Instagram video: guruh/kanal/a'zolarga xabar, kuniga bitta, eski videolar tarqatilmaydi
const test = require('node:test'), assert = require('node:assert/strict'), Module = require('module');
const kv = {}, calls = [];
const users = { '1001': { name: 'A' }, '1002': { name: 'B', nf: { ig: false } }, '1003': { name: 'C', ntfOff: true }, 'g55': { name: 'Mehmon' }, 'bot7': { bot: true } };
const store = { users: () => users, db: { groups: ['-1001111'] }, kvGet: async k => kv[k] ? JSON.parse(JSON.stringify(kv[k])) : null, kvSet: async (k, v) => { kv[k] = JSON.parse(JSON.stringify(v)); }, save() {} };
let videoFails = false;
const gcard = { tg: async (m, p) => { calls.push([m, p]); if (m === 'sendVideo' && videoFails) return { ok: false, error_code: 400, description: 'Bad Request: failed to get HTTP URL content' }; return { ok: true, result: { message_id: 1, photo: [{ file_id: 'PFID' }], video: { file_id: 'VFID' } } }; } };
const orig = Module._load;
Module._load = function (r) { if (/store(\.js)?$/.test(r) && r.startsWith('./')) return store; if (/gcard(\.js)?$/.test(r)) return gcard; return orig.apply(this, arguments); };
process.env.IG_POST_DM = '1';
const ig = require('../igsync.js'), P = require('../igpost.js');
const v = (id) => ({ id, vu: 'https://cdn/' + id + '.mp4', type: 'REELS', url: 'https://instagram.com/reel/' + id, th: 'https://img/' + id, cap: 'King Kong yutdi\n#shashka' });
const wait = () => new Promise(r => setTimeout(r, 400));
test('birinchi ishga tushish — eski videolar tarqatilmaydi', async () => { assert.equal(await P.check([v('a'), v('b')]), null); assert.equal(calls.length, 0); });
test('yangi video — guruh, kanal va faqat ruxsat bergan a\'zo', async () => {
  const r = await P.check([v('c'), v('a'), v('b')]); await wait();
  assert.equal(r.groups, 1); assert.equal(r.channel, true); assert.equal(r.users, 1);
  const grp = calls.filter(c => c[1].chat_id === '-1001111'); assert.equal(grp.length, 1); assert.match(grp[0][1].caption, /Kodni olish/); assert.doesNotMatch(grp[0][1].caption, /SP-/);
  assert.match(JSON.stringify(grp[0][1].reply_markup), /start=igcode/);
  const dm = calls.filter(c => c[1].chat_id === '1001'); assert.equal(dm.length, 1);
  const code = await ig.codeOf('1001'); assert.match(dm[0][1].caption, new RegExp(code)); assert.equal(dm[0][1].reply_markup.inline_keyboard[0][0].copy_text.text, code);
  assert.ok(!calls.some(c => ['1002', '1003', 'g55', 'bot7'].includes(String(c[1].chat_id))));
});
test('shu kuni ikkinchi video — tarqatilmaydi', async () => { const n = calls.length; assert.equal(await P.check([v('d'), v('c'), v('a'), v('b')]), null); await wait(); assert.equal(calls.length, n); });
test('Kodni olish — shaxsiy kod yuboriladi', async () => { calls.length = 0; await P.sendCode(1001, { id: 1001 }); assert.match(calls[0][1].text, /SP-/); assert.ok(calls[0][1].reply_markup.inline_keyboard[0][0].copy_text); });

test('videoning o\'zi yuboriladi, keyin file_id qayta ishlatiladi', async () => {
  calls.length = 0; await P.announce(v('z')); await wait();
  const vc = calls.filter(c => c[0] === 'sendVideo'); assert.ok(vc.length >= 2); assert.equal(vc[0][1].video, 'https://cdn/z.mp4'); assert.equal(vc[vc.length - 1][1].video, 'VFID'); assert.equal(vc[0][1].supports_streaming, true);
});
test('video yuklanmasa — muqova rasmi', async () => {
  calls.length = 0; videoFails = true; const M = { vu: 'https://cdn/x.mp4', th: 'https://img/x' };
  const r = await P._t.sendMedia('-1001111', M, 'matn', { inline_keyboard: [] }); assert.ok(r.ok); assert.equal(calls[0][0], 'sendVideo'); assert.equal(calls[1][0], 'sendPhoto'); assert.equal(M.kind, 'photo');
  videoFails = false;
});

test('IG_POST_DM yoqilmasa — faqat guruh va kanal', async () => {
  process.env.IG_POST_DM = ''; calls.length = 0; const r = await P.announce(v('q')); await wait();
  assert.equal(r.users, 0); assert.equal(r.groups, 1); assert.equal(r.channel, true); assert.ok(!calls.some(c => c[1].chat_id === '1001'));
});
