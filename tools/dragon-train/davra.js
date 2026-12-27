'use strict';
// davra.js <bo'lak> <jami> <natija.jsonl> <davra> — hamma IDF holati uch xil tezlikda o'ynaladi (Dragon raqib vaqtida ham o'ylaydi, raqibga 1,5–3 barobar vaqt); yutqazsa yangi yo'l qidiriladi va aynan shu yo'l sinaladi.
// Oldingi davralar yo'llari: natija-oldin/qoshimcha.json, qiyin holatlar: natija-oldin/holat.json. Yig'ish: davra-yig.js
process.env.DRAGON_MASHQ = '0'; process.env.DRAGON_DARS = '0';
const Mq = require('../../dragonmashq.js'), A = require('../../dragonai.js'), fs = require('node:fs'), { enc } = require('./lib.js'), T = Mq._t.T, [, , W, N, OUT, DV] = process.argv, END = Date.now() + Number(process.env.MINUTES || 45) * 60e3;
const rd = f => { try { return JSON.parse(fs.readFileSync(f)); } catch (e) { return {}; } }, H = rd('natija-oldin/holat.json'); Mq._t.put(rd('natija-oldin/qoshimcha.json')); Object.assign(require('../../dragonpath.js')._t.USTA, rd('natija-oldin/yutuq.json'));
for (const [id, board, side, me] of JSON.parse(fs.readFileSync(__dirname + '/holatlar.json'))) Mq._t.BY.set(id, [id, { board, side }, me]);   // botlar yutqazgan joylar: Dragon yutqazgan tomon bo'lib o'ynaydi
// raqib odatlari (raqib.js): har o'yinda navbat bilan — o'z dvigateli, sarmat777, coletteBOT, Adder. Bot bu holatda o'ynagan bo'lsa aynan uning yurishi (takroriga qarab), bo'lmasa dvigatel
const KR = require('../../kkrules.js'), PT = require('../../dragonpath.js')._t, RQ = rd('raqib/raqib.json'), BOTS = [''].concat(Object.keys(RQ)), Z = { i: 0, bot: '', n: 0, u: {} };
const model = (b, s) => { const o = Z.bot && RQ[Z.bot][PT.keyOf(b, s)]; if (!o) return null; const e = Object.entries(o), t = e.reduce((a, x) => a + x[1], 0); let q = Math.random() * t; const id = (e.find(x => (q -= x[1]) < 0) || e[0])[0], m = KR.moves(b, s).find(m => PT.idOf(m) === id); if (m) Z.n++; return m || null; };
for (const c of 'wb') { Mq._t.BY.set('BOSH ' + c, ['BOSH ' + c, { board: 'b'.repeat(12) + '-'.repeat(8) + 'w'.repeat(12), side: 'w' }, c === 'w' ? 1 : -1]); H['BOSH ' + c] = H['BOSH ' + c] || 9; }   // oddiy boshlanish
const mk = () => { const E = [0, 1].map(() => new Mq._t.Eng(A.bin())), ask = E[1].ask.bind(E[1]); E[1].ask = (b, s, t) => { E[0].p.stdin.write(enc(b, s, '20').replace(/^\d/, s > 0 ? '10' : '11')); const m = model(b, s); return m ? new Promise(r => setTimeout(() => r({ m, v: 1 }), t * 600)) : ask(b, s, t); }; const fr = E[1].fresh.bind(E[1]); E[1].fresh = () => { Z.bot = BOTS[Z.i++ % BOTS.length]; fr(); }; return E; };
const all = [...Mq._t.BY.keys()], ids = all.map((id, i) => [id, H[id] || 0, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).filter((_, i) => i % N === +W).map(x => x[0]), TEZ = [.05, .1, .2];
const iv = setInterval(async () => {
  if (!A.bin()) return; clearInterval(iv); let E = mk();
  for (const [o, F] of [['*', 'raqib/usta-nomzod.json']]) if (process.env.USTA === '1') {   // kuchli botlarning IDF'dagi yurishlari: dvigatel bilan tekshirib, yaxshisi Dragon kitobiga
    const Q = rd(F), e2 = [0, 1].map(() => new Mq._t.Eng(A.bin()));
    for (const k of Object.keys(Q).filter((_, i) => i % N === +W)) try {
      const b = [...k.slice(0, 64)].map(v => v - 2), s = k[64] === 'w' ? 1 : -1, m = KR.moves(b, s).find(m => PT.idOf(m) === Q[k]); if (!m) continue; e2.forEach(e => e.fresh());
      const [x, y] = await Promise.all([e2[0].ask(b, s, .5), KR.moves(m.board, -s).length ? e2[1].ask(m.board, -s, .5) : { v: -9999 }]); fs.appendFileSync(OUT, JSON.stringify({ y: [o, k, Q[k]], v: [x.v, -y.v], ok: PT.idOf(x.m) === Q[k] || -y.v >= x.v - 8 }) + '\n');
    } catch (e) { break; }
    e2.forEach(e => e.kill());
  }
  if (DV === '1') {   // boshqa partiyalarda botlarni yutgan yurishlar: dvigatel bo'yicha eng yaxshisidan 0,06 donadan ortiq yomon bo'lsa olinmaydi
    const Y = JSON.parse(fs.readFileSync(__dirname + '/yutuq-nomzod.json')), P = PT, QY = []; for (const o in Y) for (const k in Y[o]) QY.push([o, k, Y[o][k]]);
    const e2 = [0, 1].map(() => new Mq._t.Eng(A.bin()));
    for (const [o, k, q] of QY.filter((_, i) => i % N === +W)) try {
      const b = [...k.slice(0, 64)].map(v => v - 2), s = k[64] === 'w' ? 1 : -1, m = KR.moves(b, s).find(m => P.idOf(m) === q[0]); if (!m) continue; const z = KR.moves(m.board, -s).length; e2.forEach(e => e.fresh());
      const [x, y] = await Promise.all([e2[0].ask(b, s, .5), z ? e2[1].ask(m.board, -s, .5) : { v: -9999 }]); fs.appendFileSync(OUT, JSON.stringify({ y: [o, k, q[0]], v: [x.v, -y.v], ok: P.idOf(x.m) === q[0] || -y.v >= x.v - 12 }) + '\n');
    } catch (e) { break; }
    e2.forEach(e => e.kill());
  }
  for (const id of ids) {
    if (Date.now() > END) break; const x = Mq._t.BY.get(id), b = Mq._t.boardOf(x[1]), s = x[1].side === 'b' ? -1 : 1, G = H[id] ? 16 : BOTS.length > 1 ? 8 : 3, r = { id, n: [0, 0, 0], l: [0, 0, 0], q: {} };
    try {
      for (let j = 0; j < G; j++) { const t = j % 3; Object.assign(T, { me: TEZ[t], op: TEZ[t] * 1.5 }); r.n[t]++; const z = await Mq._t.game(E, b, s, x[2], null, 0, j + DV * 17, null, null), y = r.q[Z.bot || 'dragon'] || (r.q[Z.bot || 'dragon'] = [0, 0, 0]); y[z > 0 ? 0 : z < 0 ? 2 : 1]++; if (z < 0) r.l[t]++; }
      const l = r.l[0] + r.l[1] + r.l[2];
      if (l) { Object.assign(T, { me: .1, op: .15, open: .4, base: 16, test: 24, run: 16, dep: 18, max: 420e3 }); const q = await Mq.train(E, b, s, x[2], null, 12); Object.assign(r, { n0: q.n0, l0: q.l0, l1: q.l1, test: T.test, B: q.B && (q.l1 <= 1 || q.l1 / T.test <= q.l0 / q.n0 / 2) ? q.B : null }); }
    } catch (e) { r.xato = e.message; E.forEach(e => e.kill()); E = mk(); }
    fs.appendFileSync(OUT, JSON.stringify(r) + '\n');
  }
  process.exit();
}, 300);
