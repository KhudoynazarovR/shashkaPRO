'use strict';
// Jonli o'yindagi baho ustuni: faqat tomoshabinga, admin hammaga yoqadi/o'chiradi
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.DATABASE_URL = ''; process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'db-')), 'p.json'); process.env.ADMIN_IDS = '900'; delete process.env.BOT_TOKEN; process.env.DGBAR = '1';
const DB = require('../dgbar.js'), W = require('../dgwatch.js'), { createRooms } = require('../rooms.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
let calls = 0, active = 0, peak = 0; DB._t.setA(async (u, j) => { calls++; active++; peak = Math.max(peak, active); await wait(15); active--; return { ev: j.side * 0.5 }; });
let n = 0;
function room() {
  const clients = new Map(), got = {}, id = 'baho' + (++n) + 'abcde', api = createRooms({ clients, send: (ws, d) => (got[ws] = got[ws] || []).push(JSON.parse(JSON.stringify(d))), onFinish() {} });
  const join = u => { const c = { id: u + n, ws: u }; clients.set(c.id, c); api.handle(c, { type: 'roomJoin', roomId: id, guestId: u, name: u }); return c; };
  const of = c => (got[c.ws] || []).filter(d => d.type === 'roomDg').map(d => d.dgv), a = join('playeraaaa'), b = join('playerbbbb'), R = api.get(id);
  const move = () => { const c = R.turn === 'white' ? [a, b].find(x => R.white.uid === 'g_' + x.ws) : [a, b].find(x => R.black.uid === 'g_' + x.ws); api.handle(c, { type: 'roomMove', roomId: id, move: R.turn === 'white' ? { from: { r: 5, c: 2 }, to: { r: 4, c: 3 }, captures: [] } : { from: { r: 2, c: 1 }, to: { r: 3, c: 0 }, captures: [] } }); };
  return { api, R, join, of, a, b, move, got };
}
test('tomoshabin bo‘lmasa hisoblanmaydi, kirsa ustun keladi, o‘yinchiga kelmaydi', async () => {
  const x = room(); x.move(); await wait(50); assert.equal(calls, 0);
  const f = x.join('viewer1234'); await wait(80); const d = x.of(f).pop(); assert.equal(d.auto, 1); assert.equal(d.ev, -100); assert(d.key.endsWith('b'));
  x.move(); await wait(60); const e = x.of(f).pop(); assert.equal(x.R.moves.length, 2); assert.equal(e.ev, 100); assert.notEqual(e.key, d.key);
  for (const p of [x.a, x.b]) { assert(x.of(p).every(v => !v), 'o‘yinchiga ustun ketmaydi'); x.api.handle(p, { type: 'roomSync', roomId: x.R.id }); assert.equal(x.got[p.ws].filter(v => v.type === 'roomState').pop().dgv, null); }
  const g = x.join('viewer5678'); assert(x.got[g.ws].find(v => v.type === 'roomState').dgv.auto, 'keyin kirganga darrov');
  const c0 = calls; await wait(50); assert.equal(calls, c0, 'bir pozitsiya bir marta hisoblanadi');
});
test('admin o‘chirsa ochiq o‘yindan darrov yo‘qoladi, yoqsa qaytadi; strelka sozlamasiga tegmaydi', async () => {
  const x = room(), f = x.join('viewer1234'); await wait(60); assert(x.of(f).pop().auto); assert.equal(W.view().bar, true);
  DB.set(false); assert.equal(x.of(f).pop(), null); assert.equal(W.view().bar, false); assert.equal(W.view().all, true);
  const c0 = calls; x.move(); await wait(50); assert.equal(calls, c0);
  W.setAll(false); DB.set(true); await wait(60); assert(x.of(f).pop().auto); assert.equal(W.view().bar, true); assert.equal(W.view().all, false); W.setAll(true); assert.equal(W.view().bar, true);
});
test('ko‘p xonada ham dvigatelga bir vaqtda bitta so‘rov', async () => {
  peak = 0; const L = Array.from({ length: 6 }, room); L.forEach(x => x.f = x.join('viewer1234')); L.forEach(x => x.move()); await wait(350);
  assert.equal(peak, 1); for (const x of L) assert.equal(x.of(x.f).pop().ev, -100);
});
test('faqat admin o‘zgartira oladi', () => {
  const go = (id, j) => { let o; W.handle({ method: 'POST', headers: {} }, {}, '/api/dgw', { verifyInitData: () => ({ id }), send: (r, c, v) => { o = [c, v]; }, readBody: (r, m, cb) => cb(JSON.stringify(j)) }); return o; };
  assert.equal(go('5', { act: 'bar', on: false })[0], 403); assert.equal(DB.on(), true); assert.equal(go('900', { act: 'bar', on: false })[1].bar, false); assert.equal(go('900', { act: 'bar', on: true })[1].bar, true);
});
