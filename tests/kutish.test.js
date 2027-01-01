'use strict';
// Birinchi yurish muddati: ekrandagi hisob va server bir xil, 0 bo'lishi bilan mag'lubiyat (turnir, juftlik)
process.env.FM_MS = '700'; process.env.FM_ABSENT_MS = '1600';
const test = require('node:test'), assert = require('node:assert/strict'), { createRooms } = require('../rooms.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
function yarat(id, o = {}) {
  const clients = new Map(), got = {}, fin = [];
  const api = createRooms({ clients, send: (ws, d) => (got[ws] = got[ws] || []).push(Object.assign({ _t: Date.now() }, JSON.parse(JSON.stringify(d)))), onFinish: r => { fin.push({ w: r.winner, why: r.reason, both: !!r.noshowBoth, t: Date.now() }); if (o.xato) throw Error('sinov xatosi'); } });
  const t0 = Date.now(); api.create(id, { tc: o.tc || '60+0', locked: true, white: { uid: 'g_oqoqoqoq', name: 'Oq' }, black: { uid: 'g_qoraqora', name: 'Qora' } });
  const kir = u => { const c = { id: u, ws: u }; clients.set(u, c); api.handle(c, { type: 'roomJoin', roomId: id, guestId: u, name: u }); return c; };
  const yur = (c, a, b) => api.handle(c, { type: 'roomMove', roomId: id, move: { from: { r: a[0], c: a[1] }, to: { r: b[0], c: b[1] }, captures: [] } });
  const oxir = u => (got[u] || []).filter(m => m.arenaFirstDeadline !== undefined).pop();
  return { api, id, kir, yur, oxir, got, fin, t0, room: () => api.get(id) };
}
for (const id of ['Tabc1R1B1', 'PTabc_1_0']) {
  test(id + ': xonada turib yurmasa — muddat tugashi bilan mag‘lubiyat', async () => {
    const x = yarat(id); x.kir('oqoqoqoq'); x.kir('qoraqora'); await wait(250); const d = x.oxir('qoraqora').arenaFirstDeadline; assert(d > Date.now());
    await wait(d - Date.now() + 350); assert.equal(x.fin.length, 1); assert.deepEqual([x.fin[0].w, x.fin[0].why], ['black', 'noshow']); assert(x.fin[0].t - d < 300, 'kechikdi ' + (x.fin[0].t - d)); assert(x.got.qoraqora.some(m => m.type === 'roomFinished' || m.finished));
  });
  test(id + ': raqib kirmasa ekrandagi muddat haqiqiy, kirsa qisqaradi', async () => {
    const x = yarat(id); x.kir('qoraqora'); await wait(250); const d = x.oxir('qoraqora').arenaFirstDeadline; assert(d - x.t0 >= 1550 && d - x.t0 < 1800, 'muddat ' + (d - x.t0));
    x.kir('oqoqoqoq'); await wait(300); const e = x.oxir('qoraqora').arenaFirstDeadline; assert(e < d); x.room().finished = true;
    const y = yarat(id); y.kir('qoraqora'); await wait(1950); assert.deepEqual([y.fin[0].w, y.fin[0].both], ['black', false]); assert(y.fin[0].t - y.t0 < 1950);
  });
}
test('oq yurdi, qora kirmagan: qora yutqazadi; ikkalasi kirmagan: ikkalasi kelmagan', async () => {
  const x = yarat('Tq1R1B1'), a = x.kir('oqoqoqoq'); x.yur(a, [5, 0], [4, 1]); assert.equal(x.room().plies, 1);
  const y = yarat('Tq2R1B1'); await wait(1950); assert.deepEqual([x.fin[0].w, x.fin[0].both], ['white', false]); assert.equal(y.fin[0].both, true);
});
test('o‘yin soati 0 bo‘lsa darhol mag‘lubiyat; bitta xonadagi xato boshqasini to‘xtatmaydi', async () => {
  const x = yarat('Tz1R1B1', { xato: true }), a = x.kir('oqoqoqoq'), b = x.kir('qoraqora'); x.yur(a, [5, 0], [4, 1]); x.yur(b, [2, 1], [3, 0]); assert.equal(x.room().plies, 2);
  const r = x.room(); r.clock.white = 400; r.turnStartedAt = Date.now(); const t = Date.now(); await wait(800);
  assert.deepEqual([x.fin[0].w, x.fin[0].why], ['black', 'timeout']); assert(x.fin[0].t - t < 700); assert(x.got.qoraqora.some(m => m.type === 'roomFinished' || m.finished));
});
