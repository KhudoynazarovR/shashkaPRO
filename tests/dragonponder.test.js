'use strict';
// Lidraughts dvigateli: raqib vaqtida o'ylash, tez to'xtash, ko'p oqim, buzilsa tiklanish
const test = require('node:test'), assert = require('node:assert'), { spawnSync } = require('node:child_process');
const skip = spawnSync('gcc', ['--version']).error ? 'gcc yo\'q' : false;
process.env.DRAGON_MASHQ = '0'; process.env.DRAGON_DARS = '0'; process.env.DRAGON_TB6 = '0';
require('node:os').loadavg = () => [0, 0, 0];   // band kompyuterda raqib vaqtida o'ylash o'zi o'chadi, sinov bunga bog'liq bo'lmasin
const A = skip ? null : require('../dragonai.js'), K = require('../kkrules.js'), fs = require('node:fs');
test.after(() => setTimeout(() => process.exit(), 200));   // dvigatel jarayoni ochiq qoladi
const sleep = ms => new Promise(r => setTimeout(r, ms)), b0 = Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0);
const mv = (b, s, t) => new Promise(r => A.ldMove({ board: b, side: s, time: t, workshop: true }, r));
const legal = (b, s, r) => K.moves(b, s).find(m => m.from === r.from && m.to === r.to && m.caps.length === r.jumps);
const cpu = pid => { const x = fs.readFileSync('/proc/' + pid + '/stat', 'utf8').split(') ')[1].split(' '); return +x[11] + +x[12]; };
test('raqib vaqtida o‘ylaydi, buyruq kelishi bilan to‘xtaydi, yurishlar qonuniy', { skip }, async () => {
  for (let i = 0; i < 300 && !A.isReady(); i++) await sleep(200); assert.ok(A.isReady());
  let b = b0, s = 1;
  for (let i = 0; i < 6; i++) {
    const r = await mv(b, s, 0.1), m = legal(b, s, r); assert.ok(m, JSON.stringify(r)); b = m.board; s = -s;
    assert.equal(A.ldPonder(b, s, 20), true); await sleep(150);
    const o = K.moves(b, s)[0]; b = o.board; s = -s;
    const t0 = Date.now(), r2 = await mv(b, s, 0.05); assert.ok(legal(b, s, r2)); assert.ok(Date.now() - t0 < 600, 'kechikdi: ' + (Date.now() - t0));
  }
  if (process.platform === 'linux') {
    A.ldPonder(b, -s, 20); await sleep(100); const p = A._ld.pid(), c0 = cpu(p); await sleep(400); const c1 = cpu(p); assert.ok(c1 - c0 >= 10, 'o‘ylamayapti ' + (c1 - c0));
    A.ldStop(); await sleep(100); const c2 = cpu(p); await sleep(300); assert.ok(cpu(p) - c2 <= 1, 'to‘xtamadi');
  }
});
test('ko‘p oqimda ham yurish qonuniy; jarayon o‘lsa qayta ochiladi', { skip }, async () => {
  process.env.DRAGON_OQIM = '3'; let b = b0, s = 1;
  for (let i = 0; i < 20; i++) { const r = await mv(b, s, 0.06), m = legal(b, s, r); assert.ok(m, JSON.stringify(r)); b = m.board; s = -s; if (!K.moves(b, s).length) break; }
  assert.equal(A.ldStat().th, 3); delete process.env.DRAGON_OQIM;
  A._ld.kill(); assert.ok(legal(b0, 1, await mv(b0, 1, 0.1))); A._ld.kill();
});
test('oqimlar soni: odamlar o‘ynasa bitta, bo‘sh bo‘lsa ko‘proq, bittasi saytga qoladi', { skip }, () => {
  const f = A._ld.ldThreads; assert.equal(f(8, 0.5, 2), 1); assert.equal(f(8, 0.5, 0), 4); assert.equal(f(4, 0.9, 0), 2); assert.equal(f(2, 0.1, 0), 1); assert.equal(f(4, 9, 0), 1);
});
