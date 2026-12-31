'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), os = require('os'), fs = require('fs');
process.env.DATABASE_URL = ''; process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sv-')), 'p.json'); process.env.ADMIN_IDS = '900'; delete process.env.BOT_TOKEN;
const store = require('../store.js'), S = require('../sovga.js'); store.isReady = () => true;
let T = Date.UTC(2027, 0, 1, 6), L = [], xato = {}; const users = store.users();
const api = async (m, p) => { p = JSON.parse(JSON.stringify(p)); if (p._cat && !require('../notify.js').decorate(p)) return null; L.push([m, p]); const x = xato[p.chat_id]; if (x && m === 'sendPhoto') { if (x === 429) { delete xato[p.chat_id]; return { ok: false, error_code: 429 }; } return { ok: false, error_code: x }; } return { ok: true, result: {} }; };
const put = (id, d = 0, o = {}) => { users[id] = { id: String(id), name: 'A' + id, diamonds: d, created: T - 864e5, ...o }; };
const rasm = (cap, from = 900) => S.cmd({ from: { id: from }, chat: { id: from, type: 'private' }, caption: cap, photo: [{ file_id: 'kichik' }, { file_id: 'katta' }] });
const bos = (data, id) => S.onCallback({ id: 'q', data, from: { id }, message: { chat: { id }, message_id: 5, reply_markup: { inline_keyboard: [] } } });
const oxirgi = m => L.filter(x => x[0] === m).pop()[1], yubor = async () => { const k = oxirgi('sendMessage').reply_markup.inline_keyboard[0][0].callback_data; await bos(k, 900); await S._t.job(); };
const boshla = () => { for (const k of Object.keys(users)) delete users[k]; delete store.db.sovga; L = []; xato = {}; T = Date.UTC(2027, 0, 1, 6); S._t.set(api, () => T, 0); put(900); };
test.after(() => setTimeout(() => process.exit(process.exitCode), 100));

test('admin bo‘lmaganga ishlamaydi; miqdor tekshiriladi; namunasiz hech kimga bormaydi', async () => {
  boshla(); put(101); assert.equal(await rasm('/sovga 1000', 101), false); assert.equal(L.length, 0);
  for (const c of ['/sovga', '/sovga 0', '/sovga 99999', '/sovga abc']) { await rasm(c); assert.match(oxirgi('sendMessage').text, /Miqdorni/); }
  await rasm('/sovga 1000'); assert.ok(L.filter(x => x[0] === 'sendPhoto').every(x => x[1].chat_id === 900)); assert.match(oxirgi('sendMessage').text, /2 kishiga/); await bos('sv:yubor:boshqa', 101); assert.equal(store.db.sovga, undefined);
});
test('hammaga boradi, tanga bir marta tushadi, hisobot to‘g‘ri', async () => {
  boshla(); put(101, 5); put(102, 0, { nf: { promo: false } }); put(103); put(104); put(9.5e11); put('bot_x'); xato = { 103: 403, 104: 429 };
  await rasm('/sovga 1000'); await yubor(); const g = store.db.sovga; assert.deepEqual([g.jami, g.ok, g.off, g.bad, !!g.done], [5, 3, 1, 1, true]);
  const x = L.find(q => q[0] === 'sendPhoto' && q[1].chat_id === 101)[1]; assert.equal(x.photo, 'katta'); assert.match(x.caption, /1000 tanga/); assert.match(x.caption, /3-yanvar/); assert.equal(x.reply_markup.inline_keyboard[0][0].callback_data, 'sv:ol:' + g.id);
  await Promise.all([bos('sv:ol:' + g.id, 101), bos('sv:ol:' + g.id, 101)]); await bos('sv:ol:' + g.id, 101); assert.equal(users[101].diamonds, 1005); assert.match(oxirgi('answerCallbackQuery').text, /olgansiz/); assert.equal(g.n, 1);
  assert.match(oxirgi('sendMessage').text, /Yetib bordi: 3/);
});
test('keyin ochilgan hisob va muddati o‘tgan tugma tanga bermaydi; notanish odamga ham', async () => {
  boshla(); put(101); await rasm('/sovga 1000'); await yubor(); const id = store.db.sovga.id; put(105, 0, { created: T + 10 }); await bos('sv:ol:' + id, 105); assert.equal(users[105].diamonds, 0); await bos('sv:ol:' + id, 777); assert.equal(users[777], undefined);
  await bos('sv:ol:eski', 101); assert.equal(users[101].diamonds, 0); T = Date.UTC(2027, 0, 3, 18, 59); assert.ok(T < store.db.sovga.end); T += 120e3; await bos('sv:ol:' + id, 101); assert.equal(users[101].diamonds, 0); assert.match(oxirgi('answerCallbackQuery').text, /muddati/);
});
test('server qayta yonsa qolganlarga davom etadi, ikkinchi marta yubormaydi; to‘xtatish ishlaydi; o‘z matni xavfsiz', async () => {
  boshla(); for (let i = 101; i < 111; i++) put(i); store.db.sovga = { id: 'z', coin: 1000, photo: 'p', text: 't', at: T, end: T + 1e8, by: '900', last: 105, jami: 11, ok: 5, off: 0, bad: 0, n: 0, got: {} };
  await S.run(); assert.deepEqual(L.filter(x => x[0] === 'sendPhoto').map(x => x[1].chat_id), [106, 107, 108, 109, 110, 900]); assert.equal(store.db.sovga.ok, 11);
  await rasm('/sovga 500\nSalom <b>do‘st'); assert.match(oxirgi('sendPhoto').caption, /Salom &lt;b&gt;do‘st/); L = L.filter(x => x[0] !== 'sendPhoto'); const k = oxirgi('sendMessage').reply_markup.inline_keyboard[0][0].callback_data; await bos(k, 900); await S.cmd({ from: { id: 900 }, chat: { id: 900 }, text: '/sovga toxta' }); await S._t.job(); assert.ok(store.db.sovga.done);
});
