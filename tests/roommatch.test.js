'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
process.env.ADMIN_IDS = 'g_adminadmin1';
const MT = require('../roommatch.js'), { createRooms } = require('../rooms.js');
let n = 0;
function setup(games) {
  const clients = new Map(), got = {}, id = 'mtest' + (++n) + 'abcde';
  const api = createRooms({ clients, send: (ws, d) => (got[ws] = got[ws] || []).push(JSON.parse(JSON.stringify(d))), onFinish() {} });
  const join = u => { const c = { id: u + n, ws: u }; clients.set(c.id, c); api.handle(c, { type: 'roomJoin', roomId: id, guestId: u, name: u }); return c; };
  const say = (c, m) => api.handle(c, Object.assign({ roomId: id }, m)), of = (c, t) => (got[c.ws] || []).filter(d => d.type === t);
  const state = c => { say(c, { type: 'roomSync' }); return of(c, 'roomState').pop(); };
  const a = join('playeraaaa'); say(a, { type: 'roomSetPos', pos: 'idf' }); if (games) say(a, { type: 'roomSetGames', games });
  return { api, id, room: () => api.get(id), join, say, of, state, a, got };
}
const col = (x, c) => (x.room().white.uid === 'g_' + c.ws ? 'white' : 'black');
const lose = (x, c) => x.say(c, { type: 'roomResign' });
const next = (x, adm) => x.say(adm, { type: 'roomMatchPause', on: false });

test('match soni: 1, 2, 4 … 20; boshqasi rad etiladi', () => {
  for (const g of [1, 2, 4, 6, 20]) assert(MT.okGames(g));
  for (const g of [0, 3, 21, 22, -2, 2.5, NaN]) assert(!MT.okGames(g));
  const x = setup(20); assert.equal(x.room().gamesTotal, 20);
  x.say(x.a, { type: 'roomSetGames', games: 22 }); assert.equal(x.room().gamesTotal, 20);
});

test('bitta pozitsiya ikki marta, ranglar almashadi, keyin yangi juftlik; teng tugasa durang', () => {
  const x = setup(4), b = x.join('playerbbbb'), adm = x.join('adminadmin1');
  const o1 = x.room().opening.board; assert.equal(col(x, x.a), 'white');
  lose(x, b); assert.equal(x.room().pts['g_playeraaaa'], 1); assert(MT.pending(x.room())); assert(x.room().nextTimer);
  next(x, adm);
  assert.equal(col(x, x.a), 'black'); assert.equal(x.room().opening.board, o1); assert.equal(x.room().finished, false);
  lose(x, x.a); next(x, adm); assert.equal(col(x, x.a), 'white');
  lose(x, x.a); next(x, adm); lose(x, b);
  const s = x.state(b); assert.equal(s.seriesDone, true); assert.deepEqual(s.seriesScore, { white: 2, black: 2 }); assert.equal(MT.leader(x.room()), 'draw');
  assert.equal(x.room().nextTimer, null);
});

test('quvib yetib bo\'lmasa match tugaydi; yangi match hisobi noldan', () => {
  const x = setup(6), b = x.join('playerbbbb'), adm = x.join('adminadmin1');
  for (let i = 0; i < 4; i++) { lose(x, b); if (i < 3) next(x, adm); }
  assert.equal(x.room().played, 4); assert(MT.over(x.room())); assert.equal(MT.leader(x.room()), col(x, x.a));
  x.say(x.a, { type: 'roomRematch' }); x.say(b, { type: 'roomRematch' });
  assert.equal(x.room().played, 0); assert.equal(x.room().finished, false); assert(!MT.over(x.room()));
});

test('tanaffus: faqat sharhlovchi admin; ushlab turadi va davom ettiradi', () => {
  const x = setup(2), b = x.join('playerbbbb'), fan = x.join('viewer1234'), adm = x.join('adminadmin1');
  lose(x, b); assert(x.state(fan).nextMs > 25000);   // admin xonada — 30 soniya
  x.say(fan, { type: 'roomMatchPause', on: true }); x.say(b, { type: 'roomMatchPause', on: true }); assert.equal(!!x.room().matchPaused, false);
  x.say(adm, { type: 'roomMatchPause', on: true }); assert.equal(x.room().matchPaused, true); assert.equal(x.room().nextTimer, null); assert.equal(x.state(fan).matchPaused, true);
  x.say(fan, { type: 'roomMatchPause', on: false }); assert.equal(x.room().finished, true);
  next(x, adm); assert.equal(x.room().finished, false); assert.equal(x.room().matchPaused, false);
});

test('tomoshabinlar chati va sharh o\'yinchilarga match tugagunicha yuborilmaydi', () => {
  const x = setup(2), b = x.join('playerbbbb'), fan = x.join('viewer1234'), adm = x.join('adminadmin1');
  x.say(fan, { type: 'roomChat', text: 'tuzoq bor' }); x.say(b, { type: 'roomChat', text: 'omad' });
  x.say(adm, { type: 'roomNote', ply: 0, shapes: [{ f: 42, t: 35, c: 0 }], text: 'sharh' }); x.say(adm, { type: 'roomNoteSave' });
  const leak = c => JSON.stringify(x.got[c.ws]).match(/tuzoq bor|"sharh"/);
  assert.equal(x.of(adm, 'roomChat').length, 2); assert.equal(x.of(fan, 'roomChat').length, 2);
  x.state(x.a); x.state(b); assert(!leak(x.a) && !leak(b));
  assert.deepEqual(x.state(x.a).chat.map(m => m.text), ['omad']);
  const b2 = x.join('playerbbbb'); x.state(b2); assert(!leak(b2), 'ikkinchi qurilmada ham yo\'q');
  lose(x, b2); x.state(x.a); assert(!leak(x.a), 'o\'yinlar orasida ham yo\'q');
  next(x, adm); assert.equal(x.state(fan).saved.length, 1, 'lahza keyingi o\'yinda ham turadi');
  lose(x, x.a); const sec = x.of(x.a, 'roomSecrets').pop();
  assert(sec.chat.some(m => m.text === 'tuzoq bor')); assert.equal(sec.saved.length, 1);
  assert(x.state(x.a).chat.some(m => m.text === 'tuzoq bor'));
});

test('oddiy bitta o\'yinda ham chat yopiq, tugagach ochiladi', () => {
  const x = setup(0), b = x.join('playerbbbb'), fan = x.join('viewer1234');
  x.say(fan, { type: 'roomChat', text: 'e5 yur' }); assert.equal(x.of(x.a, 'roomChat').length, 0);
  lose(x, b); assert.equal(x.of(x.a, 'roomSecrets').pop().chat[0].text, 'e5 yur');
});

test('ketma-ket ikki marta yurmagan o\'yinchiga match yutqaziladi', () => {
  const r = { gamesTotal: 6, white: { uid: 'a' }, black: { uid: 'b' }, plies: 0, reason: 'timeout', finished: true };
  MT.add(r, 'white'); assert(!MT.over(r));
  [r.white, r.black] = [r.black, r.white]; MT.add(r, 'black');
  assert(MT.over(r)); assert.equal(r.pts.a, 6); assert.equal(r.matchWalk, true);
});

test('birinchi o\'yin bekor qilinsa match ham bekor; o\'rtada chiqish — shu o\'yin raqibga', () => {
  const x = setup(4), b = x.join('playerbbbb'); x.say(b, { type: 'roomAbort' });
  assert(MT.over(x.room())); assert.equal(x.room().played || 0, 0);
  const y = setup(4), c = y.join('playerbbbb'), adm = y.join('adminadmin1'); lose(y, c); next(y, adm); y.say(c, { type: 'roomAbort' });
  assert.equal(y.room().pts['g_playeraaaa'], 2);
});

test('admin joyini bo\'shatib sharhlovchi bo\'ladi, sozlama saqlanadi va qulflanadi', () => {
  const x = setup(0); x.say(x.a, { type: 'roomWatch' }); assert(x.room().white, 'oddiy o\'yinchi bo\'shata olmaydi');
  const y = setup(0); y.room().white = null; const adm = y.join('adminadmin1');
  y.say(adm, { type: 'roomSetGames', games: 6 }); y.say(adm, { type: 'roomWatch' }); assert.equal(y.room().white, null);
  y.join('adminadmin1'); assert.equal(y.room().white, null, 'qayta kirsa ham joy olmaydi');
  const p = y.join('playerbbbb'); y.join('playercccc'); assert.equal(y.room().white.uid, 'g_playerbbbb'); assert.equal(y.room().gamesTotal, 6);
  y.say(p, { type: 'roomSetGames', games: 2 }); assert.equal(y.room().gamesTotal, 6);
});

test('guruh kartasi: match davomida bitta karta, oxirida g\'olib', () => {
  const G = require('../gcard.js'), x = setup(2), b = x.join('playerbbbb'), adm = x.join('adminadmin1');
  G.setRooms(x.api.rooms); lose(x, b);
  assert.match(G.caption(x.id, ''), /Match 1\/1 · 1-o‘yin<\/b> tugadi, tanaffus[^]*<b>1 – 0<\/b>/);
  next(x, adm); assert.match(G.caption(x.id, ''), /Match 1\/1 · 2-o‘yin/); lose(x, b);
  assert.match(G.caption(x.id, ''), /Match tugadi: 🏆 G‘olib — <b>playeraaaa/);
});

test('IDF tanlansa doskadagi pozitsiya ham darhol almashadi', () => {
  const x = setup(0), s = x.state(x.a), o = s.opening.board; let k = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) { const ch = o[k++]; assert.equal(s.position.b[r][c], ch === 'w' ? 1 : ch === 'b' ? 2 : 0, r + ':' + c); }
  x.say(x.a, { type: 'roomSetPos', pos: 'std' }); assert.equal(x.state(x.a).position.b.flat().filter(Boolean).length, 24);
});

test('Dragon bahosi: faqat admin so\'raydi, tomoshabin ko\'radi, o\'yinchi yo\'q; «Faqat menga», «Strelka», kesh', async () => {
  const kid = require.resolve('../kestoai.js'), real = require.cache[kid]; let calls = 0;   // dvigatel jarayoni ishga tushmasin
  const move = (q, cb) => { calls++; const L = require('../kkrules.js').moves(q.board, q.side); setImmediate(() => cb({ ev: 20, from: L[0].from, to: L[0].to })); };
  require.cache[kid] = { id: kid, filename: kid, loaded: true, exports: { move } };
  try {
    const x = setup(2), b = x.join('playerbbbb'), fan = x.join('viewer1234'), adm = x.join('adminadmin1');
    const V = require('../vrules.js')._t, p0 = V.startOf(x.room()), t0 = (x.room().opening || {}).side === 'b' ? -1 : 1, req = { type: 'roomDg', pos: { b: p0, t: t0 } };
    const tick = () => new Promise(r => setTimeout(r, 200)), last = c => (x.of(c, 'roomDg').pop() || {}).dgv;
    for (const c of [x.a, b, fan]) x.say(c, req); await tick(); assert.equal(calls, 0);
    x.say(adm, req); await tick(); assert(last(adm).best); assert.equal(last(fan).ev, last(adm).ev); assert.equal(last(adm).pub, true);
    const n0 = calls; x.say(adm, req); await tick(); assert.equal(calls, n0, 'ikkinchi marta hisoblanmaydi');
    for (const c of [x.a, b]) { assert.equal(x.of(c, 'roomDg').length, 0); assert(!x.state(c).dgv); x.say(c, { type: 'roomDgSet', pub: false }); }
    assert.equal(x.room().dg.pub, true); assert(x.state(fan).dgv.key);
    x.say(adm, { type: 'roomDgSet', arr: false }); assert.equal(last(fan).arr, false); assert(last(fan).key);
    x.say(adm, { type: 'roomDgSet', pub: false }); assert.equal(last(fan), null); assert(last(adm).key); assert.equal(x.state(fan).dgv, null);
    x.say(adm, { type: 'roomDgSet', pub: true }); x.say(adm, { type: 'roomDg', off: 1 }); assert.equal(last(fan), null);
    for (const pos of [null, { b: 1, t: 1 }, { b: p0 }, { b: p0.map(r => r.map(() => 1)), t: 1 }]) x.say(adm, { type: 'roomDg', pos }); await tick(); assert.equal(calls, n0);
    x.say(adm, req); await tick(); lose(x, b); next(x, adm); assert.equal(x.state(fan).dgv, null, 'yangi o\'yinda eski baho yo\'q');
  } finally { if (real) require.cache[kid] = real; else delete require.cache[kid]; }
});
