'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), os = require('os'), fs = require('fs');
process.env.DATABASE_URL = ''; process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rk-')), 'p.json'); process.env.ADMIN_IDS = '900'; delete process.env.BOT_TOKEN;
const store = require('../store.js'), S = require('../sovga.js'), A = require('../aksiya.js'), R = require('../reklama.js'), ref = require('../ref.js'); store.isReady = () => true;
const T = Date.UTC(2027, 0, 1, 6), users = store.users(); let L = [];
S._t.set(async (m, p) => { L.push([m, p]); return { ok: true, result: {} }; }, () => T, 0); S._t.rasm(async (c, b, cap, kb) => { L.push(['rasm', { chat_id: c, caption: cap, kb }]); return { ok: true, result: { photo: [{ file_id: 'k' }, { file_id: 'FILE' }] } }; }); R._t.set(() => T);
A._t.set({ now: () => T, say() {}, dm() {} });
const put = (id, o) => { users[id] = { id, name: 'A' + id, diamonds: 0, created: T - 864e5, ...o }; };
const call = (p, b, id = '900') => new Promise(ok => R.http({ method: b ? 'POST' : 'GET', headers: {} }, {}, new URL('http://x/api/reklama' + p), { verifyInitData: () => id ? { id } : null, isAdmin: i => String(i) === '900', send: (r, c, o) => ok({ c, ...o }), readBody: (q, n, cb) => cb(b) }));
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(300)]).toString('base64');
test.after(() => setTimeout(() => process.exit(process.exitCode), 100));

test('faqat admin; noto‘g‘ri qiymatlar qaytariladi', async () => {
  put('900'); put('101'); assert.equal((await call('', null, '101')).c, 403); assert.equal((await call('/aksiya', { on: 1 }, '')).c, 403); assert.equal((await call('')).aks.coin, 100);
  for (const x of [{ coin: 0 }, { coin: 9999 }, { coin: '500' }, { kun: '2026-12-31' }, { kun: '2027-09-01' }, { kun: 'x' }]) assert.equal((await call('/aksiya', { on: 1, coin: 500, kun: '2027-01-14', ...x })).c, 400);
  for (const x of [{ oz: '' }, { oz: 'a'.repeat(601) }, { coin: 6000 }, { kun: 31 }, { joy: 'constructor' }, { img: 'AAAA' }]) assert.equal((await call('/namuna', { oz: 'Salom', coin: 100, kun: 3, ...x })).c, 400);
  assert.equal(L.length, 0); assert.equal(store.db.sovga, undefined);
});
test('500 tanga: 100 darhol, 400 birinchi o‘yindan keyin bir marta; eskilar 100 bo‘yicha qoladi', async () => {
  put('11', { created: 1 }); put('15', { created: 1 }); store.db.aks = { c: { 11: { n: 3, at: 1 } } };
  const r = await call('/aksiya', { on: 1, coin: 500, shart: 1, kun: '2027-01-20' }); assert.deepEqual([r.c, r.aks.on, r.aks.coin, r.aks.hoz, r.aks.kun], [200, true, 500, 100, '20-yanvar']);
  put('12', { created: Date.now() }); const j = ref.join('12', 'ref_11'); assert.equal(j.coin, 100); assert.equal(users['11'].diamonds, 100);
  ref.onGame('12', '11'); assert.equal(users['11'].diamonds, 100); ref.onGame('12', '15'); ref.onGame('12', '15'); assert.equal(users['11'].diamonds, 500);
  const v = () => { let o; A.http({ method: 'GET', headers: {} }, {}, new URL('http://x/api/aksiya'), { verifyInitData: () => ({ id: '11' }), send: (a, c, x) => { o = x; } }); return o; }; assert.deepEqual([v().me.n, v().me.coins, v().coin], [4, 800, 500]);
  await call('/aksiya', { on: 1, coin: 500, shart: 0, kun: '2027-01-20' }); put('13', { created: Date.now() }); ref.join('13', '11'); ref.onGame('13', '15'); assert.equal(users['11'].diamonds, 1000); assert.equal(v().me.coins, 1300);
});
test('namuna faqat adminga; tasdiqdan keyin hammaga, taklif havolasi har kimning o‘ziniki; tarix', async () => {
  await call('/aksiya', { on: 1, coin: 500, shart: 1, kun: '2027-01-20' }); L = []; assert.equal((await call('/yubor', { id: 'yo‘q' })).c, 400);
  const n = await call('/namuna', { oz: 'Bayram <b>!', coin: 1000, kun: 5, inv: 1, img: JPG }); assert.equal(n.c, 200); assert.deepEqual(L.map(x => x[1].chat_id), ['900']); assert.match(L[0][1].caption, /Bayram &lt;b&gt;![\s\S]*1000 tanga[\s\S]*5-yanvar[\s\S]*500 tanga[\s\S]*100 tanga darhol, 400[\s\S]*20-yanvar/);
  L = []; assert.equal((await call('/yubor', { id: n.id })).c, 200); assert.equal((await call('/yubor', { id: n.id })).c, 400); await S._t.job();
  const p = L.filter(x => x[0] === 'sendPhoto'); assert.equal(p.length, 2); assert.ok(p.every(x => x[1].photo === 'FILE' && decodeURIComponent(x[1].reply_markup.inline_keyboard[1][0].url).includes('startapp=ref_' + x[1].chat_id + '&')));
  assert.ok(p[0][1].caption.length < 1024);
  const m = await call('/namuna', { oz: 'Yangilik', coin: 0 }); L = []; await call('/yubor', { id: m.id }); await S._t.job(); const q = L.find(x => x[1].chat_id === 101)[1]; assert.equal(q.text, 'Yangilik'); assert.equal(q.reply_markup.inline_keyboard[0][0].text, 'O‘ynash');
  const h = await call(''); assert.equal(h.g.bosh, 'Yangilik'); assert.equal(h.g.done, true); assert.equal(h.tarix[0].coin, 1000); assert.equal(h.tarix[0].bosh, 'Bayram <b>!');
});
test('tosh do‘koni xabari: do‘kon va yaratish tugmalari', async () => {
  const n = await call('/namuna', { oz: 'Toshlar', coin: 0, joy: 'dokon' }); L = []; await call('/yubor', { id: n.id }); await S._t.job();
  const k = L.find(x => x[1].chat_id === 101)[1].reply_markup.inline_keyboard; assert.deepEqual(k.slice(0, 2).map(x => x[0].url.split('startapp=')[1]), ['shop_ochish', 'shop_yarat']);
});
test('tugatilsa taklif tugmasi yuborilmaydi va eski qoida qaytadi', async () => {
  const n = await call('/namuna', { oz: 'Kel', coin: 0, inv: 1 }); const r = await call('/aksiya', { on: 0 }); assert.equal(r.aks.on, false); assert.equal((await call('/yubor', { id: n.id })).c, 400); assert.equal((await call('/namuna', { oz: 'Kel', inv: 1 })).c, 400);
  const d = users['11'].diamonds; put('14', { created: Date.now() }); assert.equal(ref.join('14', '11').ak, undefined); assert.equal(users['11'].diamonds, d + 100); assert.equal((await call('/toxta', {})).c, 400);
});
