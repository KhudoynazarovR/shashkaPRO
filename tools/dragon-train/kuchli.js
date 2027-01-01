'use strict';
// kuchli.js <bo'lak> <jami> <natija.jsonl> <davra> [imtihon] — 780 IDF pozitsiyasi ikkala rangda 0+1 tezligida (Dragon ~0,65 s, raqib ~1,2 s; GitHub'da ko'p kompyuterda).
// Yutqazsa yangi yo'l qidiriladi va aynan shu yo'l shu kuchli raqib bilan sinaladi. Raqib navbat bilan: dvigatel, sarmat777, coletteBOT, Adder odatlari. Yig'ish: kuchli-yig.js
// imtihon: yo'l o'zgargan pozitsiyalar eski va yangi xotira bilan bir xil sonda o'ynaladi
process.env.DRAGON_MASHQ = '0'; process.env.DRAGON_DARS = '0';
const Mq = require('../../dragonmashq.js'), A = require('../../dragonai.js'), KR = require('../../kkrules.js'), PT = require('../../dragonpath.js')._t, fs = require('node:fs'), T = Mq._t.T;
const [, , W, N, OUT, DV, IM] = process.argv, END = Date.now() + Number(process.env.MINUTES || 290) * 60e3, K = Number(process.env.TEZLIK || 1);
const rd = f => { try { return JSON.parse(fs.readFileSync(f)); } catch (e) { return {}; } }, H = rd('natija-oldin/holat.json'), Q = rd('natija-oldin/qoshimcha.json'), OLD = new Map(PT.DARS), OLDM = new Set(PT.MASHQ);
const yangi = on => { PT.DARS.clear(); PT.MASHQ.clear(); for (const [k, v] of OLD) PT.DARS.set(k, v); for (const k of OLDM) PT.MASHQ.add(k); if (on) Mq._t.put(Q); }; yangi(true);
const RQ = rd('raqib/raqib.json'), X = rd(__dirname + '/yutqazgan.json'); for (const id of X.ids || []) H[id] = (H[id] || 0) + 3; delete X.ids; for (const o in X) { const n = Object.keys(RQ).find(q => q.toLowerCase() === o.toLowerCase()) || o, r = RQ[n] || (RQ[n] = {}); for (const k in X[o]) r[k] = { [X[o][k]]: 1 }; }   // Dragonni yutgan partiyalardagi yurishlar: shu bot aynan shuni takrorlaydi
const BOTS = [''].concat(Object.keys(RQ)), Z = { i: +W, bot: '' };
const model = (b, s) => { const o = Z.bot && RQ[Z.bot][PT.keyOf(b, s)]; if (!o) return null; const e = Object.entries(o); let q = Math.random() * e.reduce((a, x) => a + x[1], 0); const id = (e.find(x => (q -= x[1]) < 0) || e[0])[0]; return KR.moves(b, s).find(m => PT.idOf(m) === id) || null; };
const mk = () => { const E = [0, 1].map(() => new Mq._t.Eng(A.bin())), ask = E[1].ask.bind(E[1]), fr = E[1].fresh.bind(E[1]); E[1].ask = (b, s, t) => { const m = model(b, s); return m ? Promise.resolve({ m, v: 1 }) : ask(b, s, t); }; E[1].fresh = () => { Z.bot = BOTS[Z.i++ % BOTS.length]; games++; fr(); }; return E; };
const SET = { me: .55 * K, op: .8 * K, open: .8 * K, first: 12, base: 16, test: 24, run: 16, dep: 18, max: 45 * 60e3 }, put = r => fs.appendFileSync(OUT, JSON.stringify(r) + '\n'); let games = 0;
const ids = [...Mq._t.BY.keys()].map((id, i) => [id, H[id] || 0, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).filter((_, i) => i % N === +W).map(x => x[0]);
const play = async (E, id, G, j0) => { const x = Mq._t.BY.get(id), b = Mq._t.boardOf(x[1]), s = x[1].side === 'b' ? -1 : 1, r = [0, 0, 0]; for (let j = 0; j < G && Date.now() < END; j++) { const z = await Mq._t.game(E, b, s, x[2], null, 0, j + j0, null, null); r[z > 0 ? 0 : z < 0 ? 2 : 1]++; } return r; };
const iv = setInterval(async () => {
  if (!A.bin()) return; clearInterval(iv); let E = mk(); Object.assign(T, SET);
  if (IM) { for (let p = 0; Date.now() < END; p++) { const L = ids.filter(id => H['+' + id]); if (!L.length) break; for (const id of L) try { yangi(false); const e = await play(E, id, 4, p * 4); yangi(true); put({ id, e, y: await play(E, id, 4, p * 4) }); } catch (e) { E.forEach(e => e.kill()); E = mk(); } } process.exit(); }
  for (let p = 0; Date.now() < END; p++) for (const id of ids) {   // vaqt tugaguncha aylanadi
    if (Date.now() > END) break; const g0 = games, r = { id };
    try {
      r.q = await play(E, id, (H[id] ? 2 : 1) * BOTS.length, p * 7 + DV * 17);
      if (r.q[2] && END - Date.now() > 20 * 60e3 * K) { const x = Mq._t.BY.get(id); T.max = Math.min(SET.max, (END - Date.now()) / 2); const t = await Mq.train(E, Mq._t.boardOf(x[1]), x[1].side === 'b' ? -1 : 1, x[2], null, SET.first); const ok = t.B && t.l1 / T.test <= t.l0 / t.n0 / 2; Object.assign(r, { n0: t.n0, l0: t.l0, l1: t.l1, test: T.test, B: ok ? t.B : null }); if (ok) { Object.assign(Q, t.B); Mq._t.put(t.B); H[id] = 0; } }
    } catch (e) { r.xato = e.message; E.forEach(e => e.kill()); E = mk(); }
    r.o = games - g0; put(r);
  }
  process.exit();
}, 300);
