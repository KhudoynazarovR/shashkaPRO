'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), os = require('os'), fs = require('fs');
process.env.DATABASE_URL = ''; process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ak-')), 'p.json'); process.env.ADMIN_IDS = '99';
const store = require('../store.js'), A = require('../aksiya.js'), ref = require('../ref.js');
store.isReady = () => true;
let T = Date.now(), chat = [], dms = []; const users = store.users();
const put = (id, name, o) => { users[id] = Object.assign({ id, name: name || 'A' + id, diamonds: 0, games: 0, created: Date.now() }, o); };
const reset = t => { T = t || Date.UTC(2026, 11, 30); chat = []; dms = []; store.db.aks = undefined; for (const k in users) delete users[k]; A._t.set({ now: () => T, say: x => chat.push(x), dm: (i, x) => dms.push([String(i), x]) }); };
const call = (id, u, m) => { let r; A.http({ method: m || 'GET', headers: {} }, {}, new URL('http://x' + u), { verifyInitData: () => id ? { id } : null, send: (a, c, o) => { r = Object.assign({ c }, o); } }); return r; };
const old = { created: Date.now() - 9e8 };
test.after(() => setTimeout(() => process.exit(process.exitCode), 100));

test('yangi odam kirishi bilan 100 tanga, chatda xabar; ikkinchi marta hisoblanmaydi', () => {
  reset(); put('11', 'Aziz', old); put('12', 'Sardor');
  assert.equal(ref.join('12', 'ref_11').ak, 1); assert.equal(users['11'].diamonds, 100); assert.equal(users['12'].diamonds, 500);
  assert.deepEqual(chat, ['Aziz taklifi bilan Sardor keldi. Aziz 100 tanga oldi.']);
  assert.equal(ref.join('12', 'ref_11'), null); assert.equal(ref.join('11', 'ref_11'), null); put('13', 'Eski', old); assert.equal(ref.join('13', 'ref_11'), null);
  assert.equal(A.count('11'), 1); assert.equal(users['11'].diamonds, 100);
});
test('o‘yin bosqichlari aksiya do‘stlariga qo‘shimcha tanga bermaydi, eskilarga beradi', () => {
  reset(); put('11', 'Aziz', old); put('12', 'S'); ref.join('12', '11'); put('14', 'Eski do‘st', { ...old, refBy: '11', refG: 0, refSt: 0 }); put('15', 'R', old);
  for (let i = 0; i < 10; i++) ref.onGame('12', '15'); assert.equal(users['11'].diamonds, 100); assert.equal(users['11'].refAct, 1); assert.equal(users['12'].diamonds, 500);
  for (let i = 0; i < 10; i++) ref.onGame('14', '15'); assert.equal(users['11'].diamonds, 400); assert.equal(users['14'].diamonds, 200);
});
test('100 ta odam: chegara yo‘q, Askar, xabarlar jamlanadi, adminga ogohlantirish', () => {
  reset(); put('11', 'Aziz', old); for (let i = 0; i < 100; i++) { put('5' + (1000 + i), 'N' + i); assert.ok(ref.join('5' + (1000 + i), '11')); }
  assert.equal(users['11'].diamonds, 10000); assert.equal(A.rank('11'), 'Askar'); assert.ok(chat.includes('Aziz 100 ta odam olib keldi va Askar bo‘ldi.')); assert.equal(chat.length, 2);
  T += 61e3; A._t.flush(); assert.equal(chat.at(-1), 'Aziz taklifi bilan 99 ta odam keldi: N1, N2, N3 va yana 96 kishi. Aziz 9900 tanga oldi.');
  assert.equal(dms.filter(x => x[0] === '99').length, 1);
  const w = call('11', '/api/aksiya?who=11'); assert.equal(w.n, 100); assert.equal(w.list.length, 100);
});
test('ismdagi havola chatga havola bo‘lib chiqmaydi', () => {
  reset(); put('11', 'Aziz', old); put('12', '@kanal t.me/reklama <b>'); ref.join('12', '11'); assert.doesNotMatch(chat[0].replace(/\. |\.$/g, ''), /[@/<>.]/);
});
test('reyting: son teng bo‘lsa oldin yetgan yuqorida; o‘rin va begona so‘rov', () => {
  reset(); put('11', 'A', old); put('21', 'B', old); put('31', 'C', old); let k = 100; const j = r => { T += 1000; put(String(++k)); ref.join(String(k), r); };
  j('21'); j('11'); j('31'); j('31'); const v = call('11', '/api/aksiya'); assert.deepEqual(v.top.map(x => x.id), ['31', '21', '11']); assert.deepEqual([v.me.place, v.me.n, v.me.coins, v.on], [3, 1, 100, true]); assert.equal(v.adm, undefined); assert.equal(call('', '/api/aksiya').c, 401);
});
test('tugash: 14-yanvar 23:59 dan keyin eski qoidalar; Dragon faqat admin tasdig‘i bilan birinchi 10 kishiga', () => {
  reset(A.END - 1000); let k = 1000; for (let r = 1; r <= 12; r++) { put('70' + r, 'R' + r, old); for (let i = 0; i < 20 - r; i++) { put(String(++k)); ref.join(String(k), '70' + r); } }
  assert.equal(call('99', '/api/aksiya/dragon', 'POST').c, 400);
  T = A.END + 1000; put('901'); const r = ref.join('901', '701'); assert.equal(r.ak, undefined); assert.equal(A.count('701'), 19); assert.equal(users['901'].refAk, undefined);
  assert.equal(call('701', '/api/aksiya/dragon', 'POST').c, 403); assert.equal(A.dragon('701'), false);
  assert.equal(call('99', '/api/aksiya/dragon', 'POST').opened, true); assert.deepEqual([A.dragon('701'), A.dragon('7010'), A.dragon('7011')], [true, true, false]);
  assert.equal(call('701', '/api/aksiya').dragon, true); T = A.END + 4 * 864e5; assert.equal(call('701', '/api/aksiya').show, false);
});
test('guruh mukofoti chegarasi 2000 tanga', async () => {
  reset(); put('11', 'Aziz', old); require('../gcard.js').tg = async m => m === 'getChatMemberCount' ? { ok: true, result: 5000 } : { ok: true }; store.db.grpRew = {};
  await ref.onGroupAdmin({ chat: { id: -5, type: 'supergroup', title: 'G' }, from: { id: 11 }, new_chat_member: { status: 'administrator' } }); assert.equal(users['11'].diamonds, 2000);
});
