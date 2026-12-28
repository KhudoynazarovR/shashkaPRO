'use strict';
// variant.js <bo'lak> <jami> <natija.jsonl> <davra> — har IDF holatida raqibning birinchi ikki javobining hamma jiddiy variantlari (eng yaxshisidan 0,25 dona ichida, ko'pi 5 ta + sarmat777, Colette, Adder yurishlari) ochiladi.
// Har variant oxirida yangi Dragon — Dragon o'yini; yutqazsa yana 5 o'yin, tasdiqlansa yangi yo'l: avval shu joydan, bo'lmasa boshidan (raqib shu variantni o'ynaydi). Yutqazmagan shoxdagi Dragon yurishi kitobga mixlanadi.
process.env.DRAGON_MASHQ = '0'; process.env.DRAGON_DARS = '0';
const Mq = require('../../dragonmashq.js'), A = require('../../dragonai.js'), DP = require('../../dragonpath.js'), KR = require('../../kkrules.js'), fs = require('node:fs'), { enc } = require('./lib.js'), P = DP._t, T = Mq._t.T, [, , W, N, OUT] = process.argv, END = Date.now() + Number(process.env.MINUTES || 70) * 60e3;
const rd = f => { try { return JSON.parse(fs.readFileSync(f)); } catch (e) { return {}; } }, H = rd('natija-oldin/holat.json'), DONE = rd('natija-oldin/variant3.json'), RQ = rd('raqib/raqib.json'); Mq._t.put(rd('natija-oldin/qoshimcha.json')); Object.assign(P.USTA, rd('natija-oldin/yutuq.json'));
const FORCE = {}, mk = () => { const E = [0, 1].map(() => new Mq._t.Eng(A.bin())), ask = E[1].ask.bind(E[1]); E[1].raw = ask; E[1].ask = (b, s, t) => { E[0].p.stdin.write(enc(b, s, '20').replace(/^\d/, s > 0 ? '10' : '11')); const id = FORCE[P.keyOf(b, s)], m = id && KR.moves(b, s).find(m => P.idOf(m) === id); return m ? new Promise(r => setTimeout(() => r({ m, v: 1 }), 60)) : ask(b, s, t); }; return E; };
const all = [...Mq._t.BY.keys()], ids = all.filter(id => !DONE[id]).map((id, i) => [id, H[id] || 0, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).filter((_, i) => i % N === +W).map(x => x[0]);
const TO = () => Object.assign(T, { me: .1, op: .4 }), DD = 3;   // raqib 4 baravar ko'p o'ylaydi; DD — raqibning nechta javobi ochiladi
const iv = setInterval(async () => {
  if (!A.bin()) return; clearInterval(iv); let E = mk();
  for (const id of ids) {
    if (Date.now() > END) break; const x = Mq._t.BY.get(id), b0 = Mq._t.boardOf(x[1]), s0 = x[1].side === 'b' ? -1 : 1, me = x[2], r = { id, v: 0, o: 0, m: 0, tuz: 0, yom: 0 }, LV = [], B = {}, D = []; let j = 0;
    const play = async (b, s) => { TO(); const tr = [], z = await Mq._t.game(E, b, s, me, null, 0, j++, tr, null); r.o++; tr.forEach(([k], i) => { if (i % 2 === 0) D.push(k + (z * me > 0 ? 'W' : z ? 'B' : 'D')); }); return z; };
    const walk = async (b, s, d, F, O) => {
      const M = KR.moves(b, s); if (!M.length) return; if (M.length === 1) return walk(M[0].board, -s, d, F, O); const k = P.keyOf(b, s);
      if (s === me) { const c = DP.choose(b, s, '#mashq'); let m = c; if (!m) { E[0].fresh(); m = (await E[0].ask(b, s, .4)).m; } if (d === DD) { LV.push({ b, s, F, O }); return; } return walk(m.board, -s, d, c ? F : [...F, [k, P.idOf(m)]], O); }
      if (d === DD) { LV.push({ b, s, F, O }); return; }
      const V = []; for (const m of M) V.push([m, KR.moves(m.board, -s).length ? -(await E[1].raw(m.board, -s, .06)).v : 9999]); const top = Math.max(...V.map(v => v[1])), md = new Set(Object.values(RQ).flatMap(o => Object.keys(o[k] || {})));
      const L = V.sort((a, b) => b[1] - a[1]).filter((v, i) => (v[1] >= top - (d ? 35 : 50) && i < (d ? 3 : 5)) || md.has(P.idOf(v[0]))); for (const [m] of L) await walk(m.board, -s, d + 1, F, [...O, [k, P.idOf(m)]]);
    };
    try {
      await walk(b0, s0, 0, [], []); r.v = LV.length; const bad = new Set(), good = new Map();
      for (const L of LV) {
        if (Date.now() > END + 8 * 60e3) { r.yarim = 1; break; } let l = 0, n = 1; if (await play(L.b, L.s) < 0) { l = 1; for (; n < 6; n++) if (await play(L.b, L.s) < 0) l++; }
        if (l >= 2) {
          r.m++; Object.assign(T, { me: .1, op: .3, open: .3, base: 10, test: 16, run: 10, dep: 16, max: 120e3 }); const ok = q => q.B && (q.l1 <= 1 || q.l1 / T.test <= q.l0 / q.n0 / 3);
          let q = await Mq.train(E, L.b, L.s, me, null, 6); if (!ok(q)) { Object.assign(FORCE, Object.fromEntries(L.O)); q = await Mq.train(E, b0, s0, me, null, 6); for (const [k] of L.O) delete FORCE[k]; }
          if (ok(q)) { Object.assign(B, q.B); Mq._t.put(q.B); r.tuz++; } else { r.yom++; } for (const [k] of L.F) bad.add(k);
        } else for (const [k, m] of L.F) { const g = good.get(k) || [m, 0]; g[1]++; good.set(k, g); }
      }
      for (const [k, [m, n]] of good) if (n >= 3 && !bad.has(k) && !B[k] && !P.DARS.has(k)) B[k] = m;
    } catch (e) { r.xato = e.message; for (const k in FORCE) delete FORCE[k]; E.forEach(e => e.kill()); E = mk(); }
    fs.appendFileSync(OUT, JSON.stringify({ ...r, B, D }) + '\n');
  }
  process.exit();
}, 300);
