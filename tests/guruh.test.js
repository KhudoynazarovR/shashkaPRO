'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), os = require('os'), fs = require('fs');
process.env.DATABASE_URL = ''; process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gr-')), 'p.json');
const store = require('../store.js'), G = require('../guruh.js');
let T = 1e12, IN = {}, adm = 'administrator', sent = [];
store.isReady = () => true;
const users = store.users(), put = (id, d, g = 3) => { users[id] = { id, name: 'A' + id, diamonds: d, games: g }; };
const api = async (m, p) => { if (m === 'getMe') return { ok: true, result: { id: 7 } }; if (m === 'getChatMemberCount') return { ok: true, result: 94 }; if (m === 'sendMessage') { sent.push(p); return { ok: true }; } return { ok: true, result: { status: p.user_id === 7 ? adm : IN[p.user_id] || 'left' } }; };
const get = async (id, f) => { let r; await G.http({ method: 'GET', headers: {} }, {}, new URL('http://x/api/guruh' + (f ? '?f=1' : '')), { send: (a, c, o) => { r = o; }, verifyInitData: () => id ? { id } : null }); return r; };
const ev = (id, a, b, name) => G.onMember({ chat: { username: name || 'Shashka_PRO' }, old_chat_member: { status: a }, new_chat_member: { status: b, user: { id } } });
const reset = () => { store.db.grpJoin = {}; IN = {}; adm = 'administrator'; sent = []; G._t.set(api, () => T); };

test.after(() => setTimeout(() => process.exit(process.exitCode), 100));   // baza taymerlari jarayonni ushlab turmasin
test('qator: a’zo bo‘lmaganga chiqadi, qo‘shilsa 100 tanga bir marta', async () => {
  reset(); put('1001', 5); let r = await get('1001'); assert.deepEqual([r.show, r.coin, r.n], [true, 100, 94]);
  IN[1001] = 'member'; T += 5000; r = await get('1001', 1); assert.deepEqual([r.show, r.got], [false, 100]); assert.equal(users['1001'].diamonds, 105);
  T += 5000; r = await get('1001', 1); assert.equal(r.got, undefined); assert.equal(ev(1001, 'left', 'member'), ''); assert.equal(users['1001'].diamonds, 105);
});
test('oldindan a’zo: tanga berilmaydi, chiqib qaytsa ham', async () => {
  reset(); put('1002', 5); IN[1002] = 'member'; assert.equal((await get('1002')).show, false);
  put('1003', 5); ev(1003, 'member', 'left'); ev(1003, 'left', 'member'); ev(1002, 'member', 'left'); ev(1002, 'left', 'member'); assert.deepEqual([users['1002'].diamonds, users['1003'].diamonds], [5, 5]);
  IN[1002] = 'left'; T += 400e3; const r = await get('1002'); assert.deepEqual([r.show, r.coin], [true, 0]);
});
test('30 kun ichida chiqsa qaytarib olinadi, qayta kirsa qaytadi — jami doim 100', () => {
  reset(); put('1004', 0); for (let i = 0; i < 4; i++) { assert.equal(ev(1004, 'left', 'member'), 'got'); assert.equal(users['1004'].diamonds, 100); assert.equal(ev(1004, 'member', 'left'), 'took'); assert.equal(users['1004'].diamonds, 0); }
});
test('sarflab chiqsa qarz qoladi va keyingi tangadan ushlanadi', async () => {
  reset(); put('1005', 0); ev(1005, 'left', 'member'); users['1005'].diamonds = 30; ev(1005, 'member', 'kicked'); assert.equal(users['1005'].diamonds, 0); assert.equal(store.db.grpJoin['1005'].owe, 70); await new Promise(r => setTimeout(r, 10)); assert.match(sent.at(-1).text, /−30 tanga[\s\S]*70 tanga/);
  users['1005'].diamonds = 50; assert.equal(G.collect(), 50); users['1005'].diamonds = 50; assert.equal(G.collect(), 20); assert.equal(users['1005'].diamonds, 30); assert.equal(G.collect(), 0);
  ev(1005, 'left', 'member'); assert.equal(users['1005'].diamonds, 130);
});
test('30 kundan keyin tanga butunlay uniki', () => {
  reset(); put('1006', 0); ev(1006, 'left', 'member'); T += G.HOLD + 1; assert.equal(ev(1006, 'member', 'left'), ''); assert.equal(users['1006'].diamonds, 100); assert.equal(ev(1006, 'left', 'member'), ''); assert.equal(users['1006'].diamonds, 100);
});
test('bot admin bo‘lmasa, o‘yin o‘ynamagan bo‘lsa, begona guruh va sayt hisobi — tanga yo‘q', async () => {
  reset(); adm = 'member'; put('1007', 0); assert.equal((await get('1007')).coin, 0); IN[1007] = 'member'; T += 5000; assert.equal((await get('1007', 1)).got, undefined); assert.equal(users['1007'].diamonds, 0);
  reset(); put('1008', 0, 0); assert.equal((await get('1008')).show, false); assert.equal(ev(1008, 'left', 'member'), ''); assert.equal(users['1008'].diamonds, 0);
  users['1008'].games = 1; IN[1008] = 'member'; assert.equal((await get('1008')).got, 100);   // birinchi o'yindan keyin beriladi
  put('1009', 0); assert.equal(ev(1009, 'left', 'member', 'boshqa'), ''); assert.equal((await get('900000000001')).show, false); assert.equal((await get('')).show, false);
});
test('o‘tkazib yuborilgan chiqish tekshiruvda topiladi; Telegram javob bermasa hech narsa olinmaydi', async () => {
  reset(); put('1010', 0); ev(1010, 'left', 'member'); IN[1010] = 'member'; await G.sweep(); assert.equal(users['1010'].diamonds, 100);
  G._t.set(async (m, p) => p.user_id === 1010 ? null : api(m, p), () => T); await G.sweep(); assert.equal(users['1010'].diamonds, 100);
  G._t.set(api, () => T); IN[1010] = 'left'; await G.sweep(); assert.equal(users['1010'].diamonds, 0);
});
