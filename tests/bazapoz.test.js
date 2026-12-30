'use strict';
// Partiyalar bazasi: ustalar indeksi, odam va bot o'yinlari ajralishi, IDF holati, partiyani ochish, server yo'llari
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'baza-')), AR = path.join(D, 'gamearchive'); fs.mkdirSync(AR);
Object.assign(process.env, { BAZA_DIR: path.join(D, 'baza'), BAZA_ARCHIVE: AR, ARCHIVE_DIR: AR, DATABASE_URL: '' });
const I = require('../bazaindeks.js'), P = require('../bazapoz.js'), R = require('../kkrules.js'), sq = s => (8 - s[1]) * 8 + s.charCodeAt(0) - 97;
const hop = (a, b, c) => [sq(a) >> 3, sq(a) & 7, sq(b) >> 3, sq(b) & 7, c ? [[sq(c) >> 3, sq(c) & 7]] : []];
const M1 = [hop('c3', 'd4'), hop('f6', 'g5'), hop('b2', 'c3'), hop('g7', 'f6'), hop('g3', 'h4')], M2 = [hop('c3', 'd4'), hop('f6', 'e5'), hop('d4', 'f6', 'e5'), hop('g7', 'e5', 'f6'), hop('g3', 'h4')];
let k = 0; const put = g => { const key = (++k).toString(16).padStart(64, '0'); fs.writeFileSync(path.join(AR, key + '.json'), JSON.stringify({ key, game: { at: 1e12 + k, w: 'Ali', b: 'Vali', win: 'white', ...g } })); return key; };
const human = put({ wu: '11', bu: '12', we: 1800, be: 1700, m: M1 }); put({ wu: '11', bu: 'bot_kingkong', m: M1, win: 'draw' }); const cap = put({ wu: 'bot_dragon', bu: 'bot_ld_adder', w: 'DragonBOT', b: 'Adder', m: M2, win: 'black' });
put({ wu: '11', bu: '12', kind: 'ug', m: M1 });
const o32 = 'bbbbbbbbbbb.....b..ww.w.wwwwwwww'; put({ wu: '13', bu: '14', o: o32, f: 'black', m: null });
const b32 = I._t.board32(o32), mv = R.moves(b32, -1)[0]; { const f = path.join(AR, k.toString(16).padStart(64, '0') + '.json'), e = JSON.parse(fs.readFileSync(f)); let b = b32, s = -1; e.game.m = []; for (let i = 0; i < 5; i++) { const m = R.moves(b, s)[0]; let c = m.from; m.path.forEach((t, z) => { e.game.m.push([c >> 3, c & 7, t >> 3, t & 7, m.caps.length ? [[m.caps[z] >> 3, m.caps[z] & 7]] : []]); c = t; }); b = m.board; s = -s; } fs.writeFileSync(f, JSON.stringify(e)); }

test('odamlar, botlar va dvigatellar aralashmaydi; ugolki kirmaydi', async () => {
  await I.buildArch(); const b = I._t.START(), h = I.pos('sp', b, 1), v = I.pos('dv', b, 1);
  assert.equal(h.total, 1); assert.deepEqual(h.rows.map(x => [x.id, x.w, x.d, x.l]), [[sq('c3') + '-' + sq('d4'), 1, 0, 0]]); assert.equal(h.games[0].key, human); assert.equal(h.games[0].we, 1800);
  assert.equal(I.S.dv.count, 2 + fs.readFileSync('partiyalar/dasturlar.txt', 'utf8').split('\n').filter(Boolean).length); assert(v.total >= 2);
});
test('urishli yurish va qurama boshlang‘ich holat topiladi', () => {
  let b = I._t.START(); b = R.moves(b, 1).find(m => m.from === sq('c3') && m.path[0] === sq('d4')).board; b = R.moves(b, -1).find(m => m.from === sq('f6') && m.path[0] === sq('e5')).board;
  const r = I.pos('dv', b, 1); assert.equal(r.total, 1); assert.equal(r.rows[0].cap, 1); assert.equal(r.rows[0].l, 1); assert.equal(r.games[0].key, cap); assert.equal(r.games[0].p, 2);
  const x = I.pos('sp', b32, -1); assert.equal(x.total, 1); assert.equal(x.rows[0].from, mv.from); assert.equal(I.pos('sp', b32, 1).total, 0);
});
test('ustalar: 108 mingdan ortiq partiya, sonlar to‘g‘ri, qayta qurilmaydi', async () => {
  await I.buildUs(); const b = I._t.START(), r = I.pos('us', b, 1); assert(r.total > 108000); assert.equal(r.rows.reduce((a, x) => a + x.n, 0), r.total); assert.equal(r.rows[0].id, sq('c3') + '-' + sq('d4')); assert.equal(r.rows[0].n, 43679);
  const c = I.pos('us', r.rows[0].b, -1); assert.equal(c.total, 43679); const t = Date.now(); await I.buildUs(); assert(Date.now() - t < 1000);
  const g = I.game(c.games[0].id); assert(g.moves.length > 10 && g.white && g.info); let q = I._t.START(); for (const m of g.moves.slice(0, 1)) assert.equal(m.from.r * 8 + m.from.c, sq('c3'));
});
test('partiyalar ro‘yxati oxirigacha ochiladi va saralanadi', () => {
  const b = I._t.START(), T = R.moves(b, 1).find(m => m.from === sq('e3')).board, all = I.list('us', T, -1, 'new', 0), ids = new Set();
  for (let o = 0; o < all.total; o += 30) for (const g of I.list('us', T, -1, 'new', o).games) ids.add(g.id);
  assert.equal(ids.size, all.total); const n = s => I.list('us', b, 1, s, 0); assert.equal(n('w').total + n('d').total + n('l').total, n('new').total);
  assert(n('w').games.every(g => g.r === 1) && n('l').games.every(g => g.r === 3)); assert(n('old').games[0].y < 1900 && n('new').games[0].y > 2010); assert.equal(I.list('us', b, 1, 'new', n('new').total).games.length, 0);
});
test('server yo‘li: ruxsat, xato so‘rov, alohida jarayondan javob', async () => {
  const call = (p, body, auth) => new Promise(ok => { if (!P.handle({ method: body ? 'POST' : 'GET' }, {}, new URL(p, 'http://x'), { auth: () => auth !== 0, send: (r, c, x) => ok({ c, ...x }), readBody: (q, n, f) => f(JSON.stringify(body)) })) ok({ c: 0 }); });
  assert.equal((await call('/api/baza/pos', { board: [], src: 'us' }, 0)).c, 401); assert.equal((await call('/api/baza/pos', { board: [1], src: 'us' })).c, 400); assert.equal((await call('/api/baza/ochish?id=../x')).c, 400);
  const r = await call('/api/baza/pos', { board: I._t.START(), side: 1, src: 'us' }); assert.equal(r.c, 200); assert(r.total > 108000);
  const q = await call('/api/baza/royxat', { board: I._t.START(), side: 1, src: 'us', sort: 'w', off: 60 }); assert.equal(q.games.length, 30); assert.equal(q.off, 60);
  const l = await call('/api/baza/list?q=2014'); assert.equal(l.c, 200); assert(l.items.length > 5); assert.equal((await call('/api/baza/ochish?id=5')).c, 200); P.stop();
});
test.after(() => { fs.rmSync(D, { recursive: true, force: true }); setTimeout(() => process.exit(process.exitCode || 0), 50); });
