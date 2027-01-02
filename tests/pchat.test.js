'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');

process.env.ADMIN_IDS = '1';
process.env.PCHAT_DIR = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'pchat-'));
// soxta modullar: pchat.js haqiqiy bazaga, Telegramga tegmasin
const users = {
  '1': { name: 'Ramazon', elo: 2006 }, '2': { name: 'Akrom', elo: 1886 }, '3': { name: 'Usmon', elo: 1701, premiumUntil: Date.now() + 1e9 },
  '4': { name: 'Dilshad', elo: 1441 }
};
const saved = { kv: {}, saves: 0 }, punished = [], reports = [];
const fake = (f, exp) => { const p = path.join(__dirname, '..', f); require.cache[p] = { id: p, filename: p, loaded: true, exports: exp }; };
fake('store.js', { db: {}, users: () => users, isPremium: u => u.premiumUntil > Date.now(), avOf: () => '', archiveQuery: null, isReady: () => true,
  save: () => saved.saves++, kvGet: async k => saved.kv[k] || null, kvSet: async (k, v) => { saved.kv[k] = v; return true; } });
fake('economy.js', { isAdmin: id => String(id) === '1', isHidden: () => false });
fake('guests.js', { isGuest: id => /^g/.test(String(id)) });
fake('mod.js', { censor: t => t.replace(/ahmoq/gi, '*****'), isAvBanned: () => false, isMuted: id => punished.includes(String(id)), punish: (u) => { punished.push(String(u)); return { days: 1 }; }, report: (...a) => reports.push(a) });
fake('gcard.js', { tg: () => Promise.resolve(null) });
const pc = require('../pchat.js');

function client(uid, tg = true) {
  const got = [];
  return { got, lb: { uid, name: users[uid] ? users[uid].name : 'Mehmon', tg }, ws: { readyState: 1, send: s => got.push(JSON.parse(s)) } };
}
const clients = new Map();
const sendFn = (ws, d) => ws.send(JSON.stringify(d));
const tick = () => new Promise(r => setTimeout(r, 5));
async function go(c, m) { pc.handle(c, m, clients, sendFn); await tick(); }
const last = (c, type) => c.got.filter(x => x.type === type).pop();

test('qoidalar: mehmon, havola, so‘kinish, sekin rejim, kunlik limit, Premium va xodimlar', () => {
  const base = { tg: true, now: 100000, lastAt: 0, used: 0, limit: 10, text: 'Salom' };
  assert.match(pc.check({ ...base, guest: true }).err, /Telegram/);
  assert.match(pc.check({ ...base, text: 'kanalim t.me/xyz' }).err, /Havola/);
  assert.equal(pc.check({ ...base, admin: true, text: 'kanal t.me/xyz' }).x, 'kanal t.me/xyz');
  assert.match(pc.check({ ...base, text: 'sen ahmoq' }).err, /qo‘pol/);
  assert.match(pc.check({ ...base, text: 'yomon so‘z bor', words: ['yomon'] }).err, /qo‘pol/);
  assert.match(pc.check({ ...base, lastAt: 98000 }).err, /Sekin rejim: 3/);
  assert.equal(pc.check({ ...base, lastAt: 98000, mod: true }).x, 'Salom');
  assert.match(pc.check({ ...base, used: 10 }).err, /10 ta xabar tugadi/);
  assert.equal(pc.check({ ...base, used: 10, premium: true }).x, 'Salom');
  assert.equal(pc.check({ ...base, used: 99, mod: true }).x, 'Salom');
  assert.match(pc.check({ ...base, muted: true }).err, /taqiqlangan/);
  assert.match(pc.check({ ...base, text: 'x'.repeat(1001) }).err, /uzun/);
});

test('xabar hammaga boradi, limit sanaladi, javob va reaksiya ishlaydi', async () => {
  const a = client('1'), u = client('2'), p = client('3');
  [a, u, p].forEach((c, i) => clients.set(i, c));
  for (const c of [a, u, p]) await go(c, { type: 'pcOpen' });
  assert.equal(last(u, 'pcInit').me.left, 50);
  assert.equal(last(p, 'pcInit').me.left, null, 'Premium cheksiz');
  assert.equal(last(a, 'pcInit').me.role, 'admin');

  await go(u, { type: 'pcSend', x: 'Bugun arena bo‘ladimi?' });
  const join = a.got.find(x => x.type === 'pcMsg' && x.m.s);
  assert.match(join.m.x, /Akrom chatga qo‘shildi/);
  const msg = a.got.filter(x => x.type === 'pcMsg' && !x.m.s).pop().m;
  assert.equal(msg.n, 'Akrom'); assert.equal(msg.x, 'Bugun arena bo‘ladimi?');
  assert.equal(last(u, 'pcSent').me.left, 49);

  await go(p, { type: 'pcSend', x: 'Ha, 20:00 da', rp: msg.id });
  const rep = u.got.filter(x => x.type === 'pcMsg').pop().m;
  assert.equal(rep.rp.n, 'Akrom'); assert.equal(rep.pr, true);

  await go(u, { type: 'pcSend', x: 'yana' });
  assert.match(last(u, 'pcErr').error, /Sekin rejim/);

  await go(a, { type: 'pcReact', id: msg.id, k: 't' });
  assert.deepEqual(last(u, 'pcRx').r, { t: 1 });
  await go(a, { type: 'pcReact', id: msg.id, k: 't' });
  assert.deepEqual(last(u, 'pcRx').r, {}, 'ikkinchi bosish olib tashlaydi');
});

test('moderatsiya: oddiy foydalanuvchi o‘chira olmaydi, admin o‘chiradi, moderator tayinlaydi va taqiqlaydi', async () => {
  const a = client('1'), u = client('2'), m4 = client('4');
  clients.clear(); [a, u, m4].forEach((c, i) => clients.set(i, c));
  for (const c of [a, u, m4]) await go(c, { type: 'pcOpen' });
  const target = pc._test.get().filter(x => !x.s).pop();

  await go(u, { type: 'pcDel', id: target.id });
  assert.match(last(u, 'pcErr').error, /admin va moderator/);
  await go(u, { type: 'pcModSet', u: '2', on: true });
  assert.match(last(u, 'pcErr').error, /admin va moderator/);

  await go(a, { type: 'pcModSet', u: '4', on: true });
  assert.match(last(a, 'pcOk').text, /Dilshad moderator qilindi/);
  await go(m4, { type: 'pcOpen' });
  assert.equal(last(m4, 'pcInit').me.role, 'mod');

  await go(m4, { type: 'pcDel', id: target.id });
  assert.equal(last(u, 'pcDel').id, target.id);
  assert.equal(pc._test.get().find(x => x.id === target.id).del, 1);

  await go(m4, { type: 'pcBan', u: '1' });
  assert.match(last(m4, 'pcErr').error, /taqiqlab bo‘lmaydi/, 'adminni taqiqlab bo‘lmaydi');
  await go(m4, { type: 'pcBan', u: '2' });
  assert.deepEqual(punished, ['2']);
  await go(u, { type: 'pcSend', x: 'salom' });
  assert.match(last(u, 'pcErr').error, /taqiqlangan/);

  await go(m4, { type: 'pcLog' });
  assert.deepEqual(last(m4, 'pcLog').log.map(l => l.a), ['ban1', 'del', 'mod+']);
  await go(m4, { type: 'pcCfg', limit: 50 });
  assert.match(last(m4, 'pcErr').error, /faqat admin/);
  await go(a, { type: 'pcCfg', limit: 20, words: ['reklama', ''] });
  { const c = last(a, 'pcCfg'); assert.equal(c.limit, 20); assert.deepEqual(c.words, ['reklama']); assert.equal(c.slow, 5); }
});

test('a’zolar: adminlar, moderatorlar, keyin onlaynlar; mehmon yozolmaydi; o‘qilmaganlar soni', async () => {
  const g = client('g123', false); clients.set(9, g);
  await go(g, { type: 'pcOpen' });
  assert.equal(last(g, 'pcInit').me.guest, true);
  await go(g, { type: 'pcSend', x: 'salom' });
  assert.match(last(g, 'pcErr').error, /Telegram/);

  const a = [...clients.values()][0];
  await go(a, { type: 'pcMembers', q: '' });
  const r = last(a, 'pcMembers');
  assert.deepEqual(r.admins.map(x => x.n), ['Ramazon']);
  assert.deepEqual(r.mods.map(x => x.n), ['Dilshad']);
  assert(r.members.some(x => x.n === 'Akrom' && x.on));
  assert(!r.members.some(x => x.u === 'g123'), 'mehmon ro‘yxatda yo‘q');

  const all = pc._test.get(), first = all[0].id;
  const live = all.filter(m => !m.s && !m.del);
  assert.equal(pc.unreadSince(0), live.length, 'hali ochmagan odamga oxirgi 24 soat sanaladi');
  assert.equal(pc.unreadSince(0, '2'), live.filter(m => m.u !== '2').length, 'o‘zi yozgani sanalmaydi');
  assert.equal(pc.unreadSince(0, '', Date.now() + 2 * 86400e3), 0, '24 soatdan eski xabar sanalmaydi');
  assert.equal(pc.unreadSince(first), live.filter(m => m.id > first).length);
});

test('chat yopiq turganlarga «pcNew» belgisi boradi, ochiq turganlarga to‘liq xabar', async () => {
  clients.clear();
  const open = client('3'), shut = client('4'); clients.set(1, open); clients.set(2, shut);
  await go(open, { type: 'pcOpen' });
  shut.pc = false;
  await new Promise(r => setTimeout(r, 5100));
  await go(open, { type: 'pcSend', x: 'Yangi xabar' });
  assert.equal(last(open, 'pcMsg').m.x, 'Yangi xabar');
  assert.equal(last(shut, 'pcNew').u, '3');
  assert.equal(shut.got.filter(x => x.type === 'pcMsg').length, 0);
});

test('server qayta ishga tushsa ham xabarlar diskdan qaytadi', async () => {
  await new Promise(r => setTimeout(r, 50));
  const before = pc._test.get().map(m => m.id);
  const onDisk = await pc.fileTail(500);
  assert.deepEqual(onDisk.map(m => m.id), before, 'hamma xabar diskda');
  assert.equal(onDisk.find(m => m.del).del, 1, 'o‘chirilgan holat ham saqlanadi');
  // qayta yuklash: modul yangidan
  delete require.cache[require.resolve('../pchat.js')];
  const pc2 = require('../pchat.js');
  const c = client('2'); const cl = new Map([[1, c]]);
  pc2.handle(c, { type: 'pcOpen' }, cl, sendFn); await new Promise(r => setTimeout(r, 30));
  const init = c.got.find(x => x.type === 'pcInit');
  assert.deepEqual(init.msgs.map(m => m.id), before.slice(-50));
  assert(init.msgs.some(m => m.x === 'Yangi xabar'));
});

test('o‘zimizning havolalar o‘tadi, begonalari va niqoblanganlari bloklanadi', () => {
  const base = { uid: '2', tg: true, used: 0, limit: 10, now: 1e13, lastAt: 0 };
  for (const t of ['Turnir: https://t.me/DraughtsPRObot/play?startapp=lbt_abc', 'shashkapro.uz/?room=x7k2', 'https://t.me/Draughts_uz', 'salom shashkapro.uz.'])
    assert.equal(pc.check({ ...base, text: t }).err, undefined, t);
  for (const t of ['kanal t.me/spam', 't.me/DraughtsPRObotx', 'shashkapro.uz.evil.com', 'https://shashkapro.uz/x va https://evil.com', 'www.example.com'])
    assert.match(pc.check({ ...base, text: t }).err || '', /Havola/, t);
});

test('/api/pchat/last: bosh ekran kartasi uchun oxirgi xabar va onlayn soni', async () => {
  pc._test.set([{ id: 1, t: 1, u: '2', n: 'Akrom', x: 'Birinchi' }, { id: 2, t: 2, u: '3', n: 'Usmon', x: 'Oxirgi xabar' }, { id: 3, t: 3, s: 1, x: 'Dilshad chatga qo‘shildi' }]);
  let out = null;
  pc.http({ headers: {} }, {}, new URL('http://x/api/pchat/last?since=0'), { send: (res, code, d) => { out = d; } });
  await tick();
  assert.equal(out.p.n, 'Usmon'); assert.equal(out.p.x, 'Oxirgi xabar'); assert.equal(typeof out.on, 'number'); assert.equal(out.last, 3);
});

test('o‘z xabarini tahrirlash va o‘chirish; boshqanikini oddiy foydalanuvchi o‘zgartira olmaydi', async () => {
  const now = Date.now();
  pc._test.set([{ id: 101, t: now, u: '3', n: 'Usmon', x: 'Salom', r: {} }, { id: 102, t: now, u: '2', n: 'Akrom', x: 'Akromniki', r: {} }, { id: 103, t: now - 49 * 3600e3, u: '3', n: 'Usmon', x: 'Eski', r: {} }]);
  const d = client('3'), o = client('2'); clients.clear(); clients.set(1, d); clients.set(2, o);
  await go(d, { type: 'pcOpen' }); await go(o, { type: 'pcOpen' });
  await go(d, { type: 'pcEdit', id: 101, x: 'Salom, hammaga' });
  assert.ok(last(d, 'pcEdited'));
  const ed = o.got.filter(x => x.type === 'pcMsg').pop().m; assert.equal(ed.x, 'Salom, hammaga'); assert.equal(ed.ed, 1);
  await go(d, { type: 'pcEdit', id: 101, x: 'reklama t.me/spam' }); assert.match(last(d, 'pcErr').error, /Havola/);
  await go(d, { type: 'pcEdit', id: 102, x: 'buzdim' }); assert.match(last(d, 'pcErr').error, /tahrirlab bo‘lmaydi/);
  await go(d, { type: 'pcEdit', id: 103, x: 'kech' }); assert.match(last(d, 'pcErr').error, /48 soat/);
  await go(d, { type: 'pcDel', id: 102 }); assert.match(last(d, 'pcErr').error, /admin va moderator/);
  await go(d, { type: 'pcDel', id: 101 }); assert.equal(last(o, 'pcDel').id, 101);
});

test('klaviatura emojisi bilan reaksiya: bitta emoji o‘tadi, matn o‘tmaydi, 👍 eski kalit bilan birga sanaladi, 10 xil chegara', async () => {
  const now = Date.now();
  pc._test.set([{ id: 201, t: now, u: '2', n: 'Akrom', x: 'Gol!', r: { t: ['1'] } }]);
  const d = client('3'), o = client('2'); clients.clear(); clients.set(1, d); clients.set(2, o);
  await go(d, { type: 'pcOpen' }); await go(o, { type: 'pcOpen' });
  await go(d, { type: 'pcReact', id: 201, k: '❤️' }); assert.deepEqual(last(o, 'pcRx').r, { t: 1, '❤️': 1 });
  await go(d, { type: 'pcReact', id: 201, k: '👍' }); assert.deepEqual(last(o, 'pcRx').r, { t: 2 }, 'almashtiradi va 👍 = t');
  await go(d, { type: 'pcReact', id: 201, k: 'reklama' }); assert.match(last(d, 'pcErr').error, /bitta emoji/);
  await go(d, { type: 'pcReact', id: 201, k: '👍👍' }); assert.match(last(d, 'pcErr').error, /bitta emoji/);
  const r = {}; ['😀', '😁', '😃', '😄', '😅', '😆', '😉', '😊', '😋', '😎'].forEach((e, i) => { r[e] = ['x' + i]; });
  pc._test.set([{ id: 202, t: now, u: '2', n: 'Akrom', x: 'Ko‘p', r }]);
  await go(d, { type: 'pcReact', id: 202, k: '🤩' }); assert.match(last(d, 'pcErr').error, /10 xil/);
  await go(d, { type: 'pcReact', id: 202, k: '😎' }); assert.equal(last(o, 'pcRx').r['😎'], 2, 'mavjudiga qo‘shilsa bo‘ladi');
});

test('so‘rovnoma, ovoz, qidiruv, rasm, bot e’loni', async () => {
  pc._test.set([{ id: 301, t: Date.now(), u: '2', n: 'Akrom', x: 'Bugun turnir bo‘ladi', r: {} }]);
  const a = client('1'), d = client('3'); clients.clear(); clients.set(1, a); clients.set(2, d);
  await go(a, { type: 'pcOpen' }); await go(d, { type: 'pcOpen' });
  await go(d, { type: 'pcPoll', q: 'Kim?', o: ['A', 'B'] }); assert.match(last(d, 'pcErr').error, /admin va moderator/);
  await go(a, { type: 'pcPoll', q: 'Kim yutadi?', o: ['Akrom', 'Durdona', ''] });
  const poll = d.got.filter(x => x.type === 'pcMsg').pop().m; assert.deepEqual(poll.poll.o.map(x => x.t), ['Akrom', 'Durdona']);
  await go(d, { type: 'pcVote', id: poll.id, i: 1 }); assert.equal(last(d, 'pcVoted').i, 1);
  assert.deepEqual(d.got.filter(x => x.type === 'pcMsg').pop().m.poll.o.map(x => x.n), [0, 1]);
  await go(d, { type: 'pcVote', id: poll.id, i: 1 }); assert.equal(last(d, 'pcVoted').i, -1, 'qayta bosish ovozni oladi');
  await go(d, { type: 'pcSearch', q: 'turnir' }); assert.equal(last(d, 'pcFound').list[0].id, 301);
  const m4 = client('4'); clients.set(3, m4); await go(m4, { type: 'pcOpen' });
  // rasm: soxta fayl o'tmaydi, haqiqiy PNG saqlanadi va beriladi
  await go(m4, { type: 'pcSend', x: '', img: 'data:image/png;base64,' + Buffer.from('salom').toString('base64') }); assert.match(last(m4, 'pcErr').error, /Faqat rasm/);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  await go(m4, { type: 'pcSend', x: 'Mana', img: png });
  const im = d.got.filter(x => x.type === 'pcMsg' && x.m.img).pop().m; assert.match(im.img, /^4_[0-9a-f]{18}\.png$/);
  let code = 0; const res = { writeHead: c => { code = c; }, end: () => {} };
  pc.http({ headers: {} }, res, new URL('http://x/api/pchat/img?id=' + im.img), { send: (r, c) => { code = c; } }); await new Promise(r => setTimeout(r, 30));
  assert.equal(code, 200);
  pc.http({ headers: {} }, res, new URL('http://x/api/pchat/img?id=../../etc/passwd'), { send: (r, c) => { code = c; } }); assert.equal(code, 404);
  // bot e'loni: bir kalit bir marta
  assert.equal(pc.announce('t:abc', 'Arena boshlandi', 'https://t.me/DraughtsPRObot/play?startapp=lbt_abc'), true);
  await tick();
  const ann = d.got.filter(x => x.type === 'pcMsg').pop().m; assert.equal(ann.role, 'bot'); assert.match(ann.x, /lbt_abc/);
  assert.equal(pc.announce('t:abc', 'yana', ''), false);
});

test('a’zolar: botning barcha foydalanuvchilari sanaladi, botlar sanalmaydi', () => {
  users.bot7 = { name: 'King Kong', bot: true };
  const r = pc.members('', 0), all = [...r.admins, ...r.mods, ...r.members].map(x => x.u);
  for (const u of ['1', '2', '3', '4']) assert.ok(all.includes(u), u);
  assert.ok(!all.includes('bot7')); assert.equal(r.total, 4);
  delete users.bot7;
});

test('unvon, sekin rejim sozlamasi, yangi a’zo havola yubora olmaydi, o‘qildi belgisi, havola orqali xabar', async () => {
  const now = Date.now();
  pc._test.set([{ id: 401, t: now - 1000, u: '2', n: 'Akrom', x: 'Salom', r: {} }]);
  const a = client('1'), m4 = client('4'), d = client('3'); clients.clear(); [a, m4, d].forEach((c, i) => clients.set(i, c));
  for (const c of [a, m4, d]) await go(c, { type: 'pcOpen' });
  await go(d, { type: 'pcTitle', u: '4', tl: 'Bosh hakam' }); assert.match(last(d, 'pcErr').error, /admin va moderator|faqat admin/);
  await go(a, { type: 'pcTitle', u: '4', tl: 'Bosh hakam' }); assert.match(last(a, 'pcOk').text, /Bosh hakam/);
  await go(m4, { type: 'pcSend', x: 'Bugun turnir' });
  assert.equal(d.got.filter(x => x.type === 'pcMsg').pop().m.tl, 'Bosh hakam');
  await go(a, { type: 'pcCfg', slow: 3601 }); assert.match(last(a, 'pcErr').error, /0–3600/);
  await go(a, { type: 'pcCfg', slow: 0 }); assert.equal(last(a, 'pcCfg').slow, 0);
  // yangi a'zo: birinchi 24 soatda begona emas, o'z havolasini ham, rasmni ham yubora olmaydi
  users['3'].pcJoined = now - 3600e3; delete users['3'].premiumUntil;
  await go(d, { type: 'pcSend', x: 'shashkapro.uz/?t=1' }); assert.match(last(d, 'pcErr').error, /Yangi a’zolar/);
  users['3'].pcJoined = now - 2 * 864e5;
  await go(d, { type: 'pcSend', x: 'shashkapro.uz/?t=1' }); assert.ok(last(d, 'pcSent'));
  users['3'].premiumUntil = Date.now() + 1e9;
  // o'qildi: d ko'rgan oxirgi xabar muallifga boradi
  const last2 = pc._test.get().slice(-1)[0].id;
  await go(m4, { type: 'pcSeen', id: last2 }); await new Promise(r => setTimeout(r, 2100));
  assert.ok(last(d, 'pcRead').rd >= last2);
  // havola orqali: at
  await go(d, { type: 'pcOpen', at: 401 }); const ini = last(d, 'pcInit'); assert.equal(ini.at, 401); assert.ok(ini.msgs.some(x => x.id === 401));
});

test('pcInit da a’zolar soni va ega belgisi; tgav noto‘g‘ri id ga 404', async () => {
  pc._test.set([{ id: 501, t: Date.now(), u: '1', n: 'Ramazon', x: 'Salom', r: {} }]);
  const d = client('3'); clients.clear(); clients.set(1, d);
  await go(d, { type: 'pcOpen' });
  const ini = last(d, 'pcInit'); assert.ok(ini.total >= 4); assert.equal(ini.msgs[0].own, 1);
  let code = 0; pc.http({ headers: {} }, {}, new URL('http://x/api/pchat/tgav?u=../x'), { send: (r, c) => { code = c; } });
  await tick(); assert.equal(code, 404);
});

test('guruh rasmi: faqat admin, hammaga boradi; rasmli xabar qadalsa pin rasmli', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  pc._test.set([]);
  const a = client('1'), d = client('3'); clients.clear(); clients.set(1, a); clients.set(2, d);
  await go(a, { type: 'pcOpen' }); await go(d, { type: 'pcOpen' });
  await go(d, { type: 'pcPhoto', img: png }); assert.match(last(d, 'pcErr').error, /admin/);
  await go(a, { type: 'pcPhoto', img: png }); const ph = last(d, 'pcPhoto').photo; assert.match(ph, /^1_[0-9a-f]{18}\.png$/);
  await go(d, { type: 'pcOpen' }); assert.equal(last(d, 'pcInit').photo, ph);
  await go(a, { type: 'pcSend', x: 'Afisha', img: png });
  const im = d.got.filter(x => x.type === 'pcMsg' && x.m.img).pop().m;
  await go(a, { type: 'pcPin', id: im.id, on: true }); assert.ok(last(d, 'pcPins').pins[0].img);
  await go(a, { type: 'pcPhoto', img: '' }); assert.equal(last(d, 'pcPhoto').photo, '');
});

test('chat foni: faqat admin, tayyor fon va rasm, hammaga boradi', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const a = client('1'), d = client('3'); clients.clear(); clients.set(1, a); clients.set(2, d);
  await go(a, { type: 'pcOpen' }); await go(d, { type: 'pcOpen' });
  await go(d, { type: 'pcBg', p: 'kok' }); assert.match(last(d, 'pcErr').error, /admin/);
  await go(a, { type: 'pcBg', p: 'yo‘q' }); assert.match(last(a, 'pcErr').error, /Bunday fon/);
  await go(a, { type: 'pcBg', p: 'qish' }); assert.deepEqual(last(d, 'pcBg').bg, { p: 'qish' });
  await go(a, { type: 'pcBg', img: png }); assert.match(last(d, 'pcBg').bg.img, /^1_[0-9a-f]{18}\.png$/);
  await go(d, { type: 'pcOpen' }); assert.ok(last(d, 'pcInit').bg.img);
  await go(a, { type: 'pcBg', p: 'yashil' }); assert.equal(last(d, 'pcBg').bg, null);
});

test('ruxsatlar, reaksiya rejimi, salomlashuv, taqiqlanganlar, statistika', async () => {
  pc._test.set([{ id: 601, t: Date.now(), u: '2', n: 'Akrom', x: 'Salom', r: {} }]);
  const a = client('1'), d = client('3'); clients.clear(); clients.set(1, a); clients.set(2, d);
  users['3'].pcJoined = Date.now() - 3 * 864e5; delete users['3'].premiumUntil;
  await go(a, { type: 'pcOpen' }); await go(d, { type: 'pcOpen' });
  await go(a, { type: 'pcCfg', slow: 0, perm: { txt: true, img: true, link: false, rx: true }, rxMode: 'some', rxSet: ['t', '❤️'] });
  await go(d, { type: 'pcSend', x: 'shashkapro.uz/?t=1' }); assert.match(last(d, 'pcErr').error, /havola yuborishni yopib/);
  await go(d, { type: 'pcReact', id: 601, k: '😂' }); assert.match(last(d, 'pcErr').error, /ruxsat etilmagan/);
  await go(d, { type: 'pcReact', id: 601, k: '❤️' }); assert.equal(last(d, 'pcRx').r['❤️'], 1);
  await go(a, { type: 'pcCfg', perm: { txt: false }, rxMode: 'off' });
  await go(d, { type: 'pcSend', x: 'salom' }); assert.match(last(d, 'pcErr').error, /matnli xabarni yopib/);
  await go(a, { type: 'pcSend', x: 'admin yoza oladi' }); assert.ok(last(a, 'pcSent'));
  await go(a, { type: 'pcCfg', perm: { txt: true, link: true }, rxMode: 'all', welcome: { on: true, x: 'Xush kelibsiz, {ism}!' } });
  // salomlashuv: yangi qo'shilgan a'zo
  delete users['4'].pcJoined; const m4 = client('4'); clients.set(3, m4); await go(m4, { type: 'pcOpen' });
  await go(m4, { type: 'pcSend', x: 'Men keldim' });
  const w = d.got.filter(x => x.type === 'pcMsg' && x.m.role === 'bot').pop(); assert.match(w.m.x, /Xush kelibsiz, @Dilshad!/);
  // taqiq va yechish
  require('../mod.js'); users['2'].sanc = { chat: { until: Date.now() + 864e5, n: 1, reason: 'test' } };
  await go(a, { type: 'pcBans' }); assert.ok(last(a, 'pcBans').list.some(x => x.u === '2'));
  await go(a, { type: 'pcStats' }); const st = last(a, 'pcStats'); assert.equal(st.days.length, 7); assert.ok(st.top.length >= 1);
  await go(a, { type: 'pcAdmins' }); assert.ok(last(a, 'pcAdmins').list.some(x => x.u === '1' && x.own));
  delete users['2'].sanc; users['3'].premiumUntil = Date.now() + 1e9;
});

test('turnir e’loni kaliti bilan chiqadi, tugagach g‘olib yoziladi; botlar onlaynga kirmaydi; yuklangan fayl bir marta ishlaydi', async () => {
  const a = client('1'), b = client('bot_gm'); clients.clear(); clients.set(1, a); clients.set(2, b); await go(a, { type: 'pcOpen' }); assert.equal(last(a, 'pcInit').online, 1);
  assert.equal(pc.announce('t:abc', '🏆 Kubok boshlandi!', 'https://t.me/DraughtsPRObot/play?startapp=lbt_abc', Date.now() + 9e9), true); await tick(); const m = last(a, 'pcMsg').m; assert.equal(m.a, 't:abc'); assert.equal('w' in m, false);
  pc.annEnd('t:abc', 'Akrom'); await tick(); const e = last(a, 'pcMsg').m; assert.equal(e.id, m.id); assert.equal(e.w, 'Akrom'); pc.annEnd('t:abc', 'Boshqa'); await tick(); assert.equal(last(a, 'pcMsg').m.w, 'Akrom');
  await go(a, { type: 'pcSend', x: '', up: 'yoq' }); assert.match(last(a, 'pcErr').error, /muddati/);
  await go(a, { type: 'pcSend', x: '', aud: 'data:audio/webm;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64'), sec: 3 }); assert.match(last(a, 'pcErr').error, /Faqat ovoz/);
});
