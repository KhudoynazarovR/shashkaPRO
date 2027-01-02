'use strict';
// Zal holatining o'zgargan qismi: telefonda yig'ilgani to'liq holat bilan har qadamda bir xil
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), H = require('../holat.js');
const src = fs.readFileSync(path.join(__dirname, '../lobbyclient.js'), 'utf8'), C = new Function(src.slice(src.indexOf('/*HOLAT*/'), src.indexOf('/*HOLAT-OXIRI*/')) + ';return spHolat;')();
const R = (() => { let s = 7; return n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 2147483648 * n); }; })(), cl = x => JSON.parse(JSON.stringify(x));
const world = () => ({ obj: { players: Array.from({ length: 30 }, (_, i) => ({ uid: 'u' + i, elo: 1500, busy: false })), tables: [], simuls: [{ id: 's1', n: 1 }], promo: null, archiveEpoch: 1, appLink: 'x' }, tours: [1, 2].map(i => ({ id: 't' + i, name: 'T' + i, clubs: [], chat: [], players: Array.from({ length: 12 }, (_, k) => ({ uid: 'u' + k, score: 0 })), boards: [] })), me: { friends: [], inQueue: false, clubOne: null, clubs: [{ id: 'c' }] } });
function change(w) {
  for (let n = R(4); n-- > 0;) switch (R(13)) {
    case 0: w.obj.players[R(w.obj.players.length)].elo = R(3000); break; case 1: w.obj.players.splice(R(w.obj.players.length), 1); break; case 2: w.obj.players.push({ uid: 'n' + R(1e6), elo: 1 }); break; case 3: w.obj.players.reverse(); break;
    case 4: w.obj.tables = R(2) ? [] : [{ id: 'b' + R(9), x: R(9) }]; break; case 5: w.obj.promo = R(2) ? { a: R(9) } : null; break; case 6: { const t = w.tours[R(w.tours.length)]; if (t) { const p = t.players[R(t.players.length)]; if (p) p.score += R(4); t.players.sort((a, b) => b.score - a.score); } break; }
    case 7: { const t = w.tours[0]; if (t && t.chat) t.chat.push({ id: R(1e6), text: '“salom”\n' }); break; } case 8: if (R(3) === 0) w.tours.shift(); break; case 9: w.tours.push({ id: 'x' + R(1e6), name: 'Yangi', players: [], chat: [], boards: [{ board: 1, roomId: 'r' + R(1e6) }] }); break; case 10: { const t = w.tours[0]; if (t) { if (t.pin) delete t.pin; else t.pin = { z: 1 }; } break; }
    case 11: w.me.friends = [{ uid: R(9) }]; break; case 12: if (w.me.ugOffers) delete w.me.ugOffers; else w.me.ugOffers = [R(9)]; break;
  }
}
const norm = s => { const o = cl(s); delete o.v; delete o.now; delete o.type; return o; };
test('tasodifiy 600 o‘zgarish: yig‘ilgan holat to‘liq holat bilan bir xil, orqada qolgani ham yetib oladi', () => {
  const w = world(), ch = H.chain(); let b = null, v = 0, prev = null, small = 0, big = 0, deltas = 0;
  for (let i = 0; i < 600; i++) {
    change(w); const s = H.snap(cl(w.obj), w.tours.map(t => H.tour(cl(t)))); ch.push(s); const st = cl(w.me), fullText = '{"type":"lbState",' + JSON.stringify(st).slice(1, -1) + ',"v":' + ch.v + ',' + H.full(s) + ',"tournaments":[' + H.toursText(s).join(',') + ']}', F = JSON.parse(fullText);
    assert.deepEqual(norm(F), norm({ ...w.obj, ...w.me, tournaments: w.tours })); if (R(4) === 0) continue;   // bu safar yuborilmadi (aloqa band)
    const L = b ? ch.since(v) : null; let out = null;
    if (!L) { b = C.base(cl(F)); prev = H.mine(null, st).now; } else {
      const me = H.mine(prev, st), last = L[L.length - 1]; for (const x of L) if (x !== last || !me.text) { const t = ch.buf(x).toString(); small += t.length; out = C.step(b, JSON.parse(t)); assert(out); } if (me.text) { const t = ch.withMe(last, me.text); small += t.length; out = C.step(b, JSON.parse(t)); assert(out); } big += fullText.length; deltas++; prev = me.now;
      if (out) { assert.deepEqual(norm(out), norm(F)); for (const t of out.tournaments) { t.players.reverse(); t.players.forEach(p => { p.score = -1; }); } out.players.length = 0; }   // ekran kodi buzsa ham asos buzilmaydi
    }
    v = ch.v;
  }
  assert(deltas > 300); assert(small * 3 < big, small + ' / ' + big);
});
test('o‘zgarish bo‘lmasa hech narsa yuborilmaydi; klub ro‘yxati kelmasa o‘chmaydi; juda orqada qolgan to‘liq oladi', () => {
  const w = world(), ch = H.chain(), S = () => H.snap(w.obj, w.tours.map(H.tour)); ch.push(S()); const v = ch.v; assert.equal(ch.push(S()), false); assert.equal(ch.v, v); assert.deepEqual(ch.since(v), []); const a = H.mine(null, w.me), me = cl(w.me); delete me.clubs; assert.equal(H.mine(a.now, me).text, '');
  for (let i = 0; i < 30; i++) { w.obj.archiveEpoch++; ch.push(S()); } assert.equal(ch.since(v), null); assert.equal(ch.since(ch.v - 5).length, 5); assert.equal(ch.since(ch.v + 1), null);
});
