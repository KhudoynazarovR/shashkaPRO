'use strict';
// kuch.js <bo'lak> <jami> <natija.jsonl> <usullar: a,b,c> — Dragon hamma IDF holatida, vaqt bir xil: a — oddiy; b — raqib vaqtida ham o'ylaydi; c — raqib vaqtida ham o'ylaydi va 2 oqim
process.env.DRAGON_MASHQ = '0'; process.env.DRAGON_DARS = '0';
const Mq = require('../../dragonmashq.js'), A = require('../../dragonai.js'), fs = require('node:fs'), { enc } = require('./lib.js'), [, , W, N, OUT, US = 'a,b,c'] = process.argv, END = Date.now() + 28 * 60e3;
Object.assign(Mq._t.T, { me: .1, op: .15 });
const mk = u => { const E = [0, 1].map(() => new Mq._t.Eng(A.bin())), ask = E[1].ask.bind(E[1]); E[0].p.stdin.write('6 ' + (u === 'c' ? 2 : 1) + '\n'); if (u !== 'a') E[1].ask = (b, s, t) => { E[0].p.stdin.write(enc(b, s, '20').replace(/^\d/, s > 0 ? '10' : '11')); return ask(b, s, t); }; return E; };
const iv = setInterval(async () => {
  if (!A.bin()) return; clearInterval(iv); const E = {}; for (const u of US.split(',')) E[u] = mk(u);
  for (const id of [...Mq._t.BY.keys()].filter((_, i) => i % N === +W)) {
    if (Date.now() > END) break; const x = Mq._t.BY.get(id), r = { id };
    for (const u in E) try { r[u] = await Mq._t.game(E[u], Mq._t.boardOf(x[1]), x[1].side === 'b' ? -1 : 1, x[2], null, 0, 14, null, null); } catch (e) { r.xato = e.message; E[u].forEach(e => e.kill()); E[u] = mk(u); }
    fs.appendFileSync(OUT, JSON.stringify(r) + '\n');
  }
  process.exit();
}, 300);
