'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { createRooms } = require('../rooms.js'), BP = require('../botproof.js'), KK = require('../kkrules.js');
const root = path.join(__dirname, '..'), src = f => fs.readFileSync(path.join(root, f), 'utf8');
function game() {
  const clients = new Map(), got = {}, id = 'xtest12345', fin = [];
  const api = createRooms({ clients, send: (ws, d) => (got[ws] = got[ws] || []).push(JSON.parse(JSON.stringify(d))), onFinish: r => fin.push(r.winner) });
  const join = u => { const c = { id: u, ws: u }; clients.set(c.id, c); api.handle(c, { type: 'roomJoin', roomId: id, guestId: u, name: u }); return c; };
  const a = join('playeraaaa'), b = join('playerbbbb');
  return { a, b, fin, room: () => api.get(id), say: (c, m) => api.handle(c, Object.assign({ roomId: id }, m)) };
}
test('roomFinish: o‘yinchi o‘ziga g‘alaba yoki durang yoza olmaydi, taslim bo‘lishi mumkin', () => {
  const x = game(); assert(x.room().white && x.room().black);
  x.say(x.a, { type: 'roomFinish', winner: 'white' }); x.say(x.a, { type: 'roomFinish', winner: 'draw' }); x.say(x.b, { type: 'roomFinish' });
  // winner yozilmagan — natija doskadan olinadi; o'yin tugamagan
  assert.equal(x.room().finished, false); assert.deepEqual(x.fin, []);
  x.say(x.a, { type: 'roomFinish', winner: 'black' }); assert.equal(x.room().winner, 'black'); assert.deepEqual(x.fin, ['black']);
});
const start = () => { const b = Array(64).fill(0); for (let i = 0; i < 64; i++) if (((i >> 3) + i % 8) % 2) b[i] = i < 24 ? -1 : i >= 40 ? 1 : 0; return b; };
const mv = (f, t, caps) => ({ from: { r: f >> 3, c: f % 8 }, to: { r: t >> 3, c: t % 8 }, captures: caps || [] });
test('bot yurishi: dvigatel aytgani isbotlangan, boshqasi isbotsiz', () => {
  const b = start(), L = KK.moves(b, 1); assert(L.length > 2);
  BP.note('7', b, 1, { from: L[0].from, to: L[0].to });
  assert.equal(BP.proven('7', b, 1, mv(L[0].from, L[0].to)), true);
  assert.equal(BP.proven('7', b, 1, mv(L[1].from, L[1].to)), false);
  assert.equal(BP.proven('8', b, 1, mv(L[0].from, L[0].to)), false);
});
test('isbotsiz yurish dona bersa — mukofot yo‘q; bermasa yoki dvigatel tayyor bo‘lmasa — bor', () => {
  const b = start(), a = KK.moves(b, 1)[0].board, eng = (x, y) => (j, cb) => cb({ ev: j.side > 0 ? x : y });
  const run = m => { let r; BP.check([[b, a, 1]], m, ok => { r = ok; }); return r; };
  assert.equal(run(eng(10, 500)), false); assert.equal(run(eng(10, 5)), true); assert.equal(run((j, cb) => cb({ error: 'busy' })), true);
});
test('bot vaqti tugaganda: ustunlik bo‘lmasa tekshiruv talab qilinadi, serverda yuradigan bot bundan mustasno', () => {
  const r = { vsBot: true, reason: 'timeout', white: { uid: '5' }, black: { uid: 'bot_gm' }, botCfg: { id: 'bot_gm' } };
  assert.equal(BP.need(r, 'white'), true); assert.equal(BP.need(r, 'black'), false); assert.equal(BP.need({ ...r, _srvBot: 1 }, 'white'), false);
  assert.equal(BP.need({ ...r, reason: 'finish' }, 'white'), false); assert.equal(BP.need({ ...r, reason: 'finish', botOdd: [1] }, 'white'), true);
});
test('Premium sovg‘a va tosh savdosi yangi hisoblarga yopiq', () => {
  const { young } = require('../gift.js');
  assert(young({ created: Date.now(), games: 99 })); assert(young({ created: 1, games: 3 })); assert.equal(young({ created: 1, games: 10 }), '');
  assert.match(src('economy.js'), /it\.price > 0 && !require\('\.\/gift\.js'\)\.young\(u\)/);
});
test('Premium ism Telegramdagi ism bilan almashib ketmaydi', () => {
  const s = require('../store.js'), u = s.getOrCreate({ id: 777001, first_name: 'Telegram Ism' }); u.name = 'Yangi Nom'; u.cn = 1;
  assert.equal(s.getOrCreate({ id: 777001, first_name: 'Telegram Ism' }).name, 'Yangi Nom');
  assert.equal(s.getOrCreate({ id: 777002, first_name: 'A' }) && s.getOrCreate({ id: 777002, first_name: 'B' }).name, 'B'); delete s.users()['777001']; delete s.users()['777002'];
});
test('server fayllari saytdan o‘qilmaydi, brauzer fayllari ochiq', () => {
  const s = src('server.js'), a = s.indexOf('const BLOCKED'), b = s.indexOf('const VER = String(process');
  const B = new Function('fs', 'path', '__dirname', s.slice(a, b).replace('const BLOCKED', 'var BLOCKED') + ';return BLOCKED')(fs, path, root);
  for (const f of fs.readdirSync(root)) if (/\.js$/.test(f) && /\brequire\(\s*["']\.\//.test(src(f))) assert(B.has(f), f);
  for (const f of ['homex.js', 'roomclient.js', 'navbar.js', 'sw.js', 'i18n.js', 'i18n-ru.js', 'rules-bridge.js', 'intl100.js', 'pzmapview.js', 'vrules.js', 'draw-rules.js']) if (new RegExp('/' + f.replace('.', '\\.')).test(src('server.js') + src('index.html') + src('i18n.js') + src('intlquick.js')) && !s.slice(a, s.indexOf(']);', a)).includes('"' + f + '"')) assert(!B.has(f), f + ' yopilib qolgan');
});
