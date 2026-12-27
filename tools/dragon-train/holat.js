'use strict';
// holat.js <bot_partiyalar.jsonl.gz> <chiqish.json> <yutuq.json> — partiyalardan mashq holatlari va yutuq yo'llari.
// 1) botlar (biz ham) yutqazgan o'yinlardagi 10- va 16-yarimyurish holati: [nom, 32 katak, navbat, yutqazgan tomon];  2) raqib → holat → yutgan tomonning yurishi (shu raqibga yutgan, yutqazmagan)
const z = require('zlib'), fs = require('fs'), KR = require('../../kkrules.js'), P = require('../../dragonpath.js')._t, IDF = require('../../idf780.js'), [, , F, O, Y] = process.argv;
const L = z.gunzipSync(fs.readFileSync(F)).toString().trim().split('\n').map(JSON.parse), low = x => String(x).toLowerCase(), C = {}, seen = new Set(), out = [], W = {}, st = {};
const start = f => { const [s, a, c] = f.split(':'), b = Array(64).fill(0); for (const x of [a, c]) for (const q of x.slice(1).split(',')) { const K = q.length === 3; const r = K ? q.slice(1) : q; b[(8 - +r[1]) * 8 + r.charCodeAt(0) - 97] = (x[0] === 'W' ? 1 : -1) * (K ? 2 : 1); } return [b, s === 'W' ? 1 : -1]; };
for (const p of IDF) for (const c of 'wb') seen.add(p.board + p.side + c);
let xato = 0;
for (const g of L) {
  let [b, s] = start(g.fen); const lose = g.r ? -g.r : 0, bot = lose > 0 ? g.wb : g.bb, los = low(lose > 0 ? g.w : g.b), A = [], opp = { 1: low(g.w), '-1': low(g.b) }, isb = { 1: g.wb, '-1': g.bb };
  for (const [i, mv] of g.m.entries()) {
    const m = KR.moves(b, s).find(m => m.from === mv[0] && m.path.join() === mv.slice(1).join()); if (!m) { xato++; break; }
    if (KR.moves(b, s).length > 1 && isb[-s] && i < 60) A.push([P.keyOf(b, s), P.idOf(m), s]);
    if (!g.time && lose && bot && (i === 10 || i === 16) && !(i === 16 && g.m.length < 30)) { const d = b.filter((_, j) => ((j >> 3) + (j & 7)) % 2).map(v => v === 1 ? 'w' : v === 2 ? 'W' : v === -1 ? 'b' : v === -2 ? 'B' : '-').join(''), k = d + (s > 0 ? 'w' : 'b') + (lose > 0 ? 'w' : 'b'); if (!seen.has(k)) { seen.add(k); out.push([los + ':' + g.id + ':' + i, d, s > 0 ? 'w' : 'b', lose]); st[los] = (st[los] || 0) + 1; } }
    b = m.board; s = -s;
  }
  if (!g.time) for (const [k, id, sd] of A) { const o = C[opp[-sd]] || (C[opp[-sd]] = {}), q = (o[k] || (o[k] = {}))[id] || (o[k][id] = [0, 0, 0]); q[g.r === sd ? 0 : g.r ? 2 : 1]++; }
}
let n = 0; for (const o in C) { if (o === 'shashkapro_monster') continue; for (const k in C[o]) { const x = Object.entries(C[o][k]).filter(([, q]) => q[0] && !q[2]).sort((a, b) => b[1][0] / (b[1][1] + 1) - a[1][0] / (a[1][1] + 1))[0]; if (x && x[1][0] >= 1) { (W[o] || (W[o] = {}))[k] = [x[0], ...x[1]]; n++; } } }
fs.writeFileSync(O, JSON.stringify(out)); fs.writeFileSync(Y, JSON.stringify(W)); console.log('xato', xato, 'holat', out.length, st, '\nyutuq yurishlari', n, Object.fromEntries(Object.entries(W).map(([k, v]) => [k, Object.keys(v).length])));
