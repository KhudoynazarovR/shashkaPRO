'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ratingx-'));
process.env.DB_FILE = path.join(dir, 'players.json'); process.env.CLUBS_FILE = path.join(dir, 'clubs.json'); process.env.ADMIN_IDS = '900';
delete process.env.DATABASE_URL;
const mk = (id, elo, extra) => Object.assign({ id, name: id, leaderUid: '1', leaderName: 'A', created: 1, elo, members: [['1', 'A']] }, extra);
fs.writeFileSync(process.env.CLUBS_FILE, JSON.stringify(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(x => mk(x, 1000))));
const clubs = require('../clubs.js'), src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test.after(() => setImmediate(() => process.exit(process.exitCode || 0)));

test('klub balli o‘ringa qarab: 200, 100, 50, 20, 20, qolganlari 10', () => {
  const r = clubs.rate(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, i) => ({ id, score: 20 - i })));
  assert.deepEqual(r.map(x => x.d), [200, 100, 50, 20, 20, 10, 10]);
  assert.equal(clubs.eloOf('a'), 1200);
  clubs.rate([{ id: 'b', score: 9 }, { id: 'a', score: 5 }]);
  assert.equal(clubs.eloOf('b'), 1300); assert.equal(clubs.eloOf('a'), 1300, 'ball ustiga qo‘shiladi, kamaymaydi');
});
test('ochko olmagan va botlar klubi o‘rin egallamaydi, yolg‘iz klubga ball yo‘q', () => {
  const r = clubs.rate([{ id: clubs.SYS, score: 50 }, { id: 'c', score: 9 }, { id: 'd', score: 4 }, { id: 'e', score: 0 }]);
  assert.deepEqual(r.map(x => [x.id, x.d]), [['c', 200], ['d', 100]]);
  assert.deepEqual(clubs.rate([{ id: 'c', score: 9 }, { id: 'e', score: 0 }]), []);
});
test('ball faqat tizim yoki admin ochgan turnirda', () => {
  assert.equal(clubs.official({ creatorUid: 'sys' }), true); assert.equal(clubs.official({ creatorUid: '900' }), true);
  assert.equal(clubs.official({ creatorUid: '1' }), false); assert.equal(clubs.official(null), false);
  const l = src('lobby.js');
  assert(l.includes('clubsApi.official(t) ? clubsApi.rate(cs) : []')); assert(l.includes('clubsApi.rateRegions(regsF)'));
});
test('viloyatlar kubogi viloyat klubiga yoziladi, jadvallar alohida', () => {
  const r = clubs.rateRegions([{ r: 'Chet el', score: 30 }, { r: 'Surxondaryo', score: 20 }, { r: 'Toshkent', score: 10 }]);
  assert.deepEqual(r.map(x => [x.reg, x.after]), [['Surxondaryo', 1200], ['Toshkent', 1100]]);
  const reg = clubs.board('1', true), all = clubs.board('1', false);
  assert(/Surxondaryo/.test(reg.list[0].name)); assert(reg.list.every(x => /^reg_/.test(x.id)));
  assert(all.list.every(x => !/^reg_/.test(x.id) && x.id !== clubs.SYS)); assert.equal(all.me.pos, 1);
  for (let i = 1; i < all.list.length; i++) assert(all.list[i - 1].r >= all.list[i].r);
});
test('boyvachcha va ko‘p o‘ynaganlar: bot, taqiqlangan va yashirin chiqmaydi', () => {
  const m = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 7);
  const users = { '1': { name: 'A', diamonds: 50, games: 9, wins: 4, mon: { m, g: 2 } }, '2': { name: 'B', diamonds: 90, games: 5, mon: { m, g: 5 } }, '3': { name: 'C', diamonds: 999, banned: true }, '4': { name: 'D', diamonds: 999, hid: 1 }, bot_gm: { diamonds: 9999, games: 999 }, '5': { name: 'E', games: 7, mon: { m: '2020-01', g: 70 } } };
  const mod = { exports: {} };
  vm.runInNewContext(src('ratingx.js'), { module: mod, Date, Object, String, require: () => ({ users: () => users, avOf: () => '', isPremium: () => false }), console });
  const hid = (id, u) => !!u.hid, P = (c, f) => mod.exports.people(c, f, '1', hid), ids = x => Array.from(x.list, y => y.id).join();
  assert.equal(ids(P('rich', 'all')), '2,1'); assert.equal(P('rich', 'all').me.gap, 40);
  assert.equal(ids(P('most', 'all')), '1,5,2'); assert.equal(ids(P('most', 'month')), '2,1');
});
test('server fayli tashqariga berilmaydi', () => assert(src('server.js').includes('"ratingx.js"')));
