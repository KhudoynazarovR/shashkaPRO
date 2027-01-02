'use strict';
// Botlar miyasi: miya:1 bo'lsa hisobni Dragon qiladi (kestoai.js), Dragon ishlamasa — KestoG
const test = require('node:test'), assert = require('node:assert'), path = require('path'), fs = require('fs');
process.env.BOT_YORDAM = '2';   // yordamchi dvigatellar ham tekshirilsin
const cp = require('child_process'), E = path.join(__dirname, '..', 'engine');
const did = path.join(__dirname, '..', 'dragonai.js'); let bin = path.join(E, 'dragon2.bin');
if (!fs.existsSync(bin)) {   // GitHub'da dvigatel yig'ilmagan — vaqtinchalik papkaga yig'amiz
  bin = path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'miya-')), 'dragon2.bin');
  cp.execFileSync('gcc', ['-O3', '-w', '-march=native', '-o', bin, path.join(E, 'dragon2.c'), '-lm', '-pthread']);
}
const K = require('../kestoai.js'), R = require('../kkrules.js');
const ask = o => new Promise(async z => { for (let i = 0; i < 200; i++) { const r = await new Promise(q => K.move(o, q)); if (r.code !== 503) return z(r); await new Promise(q => setTimeout(q, 200)); } z({ error: 'notready' }); });
const start = () => { const b = Array(64).fill(0); for (let i = 0; i < 64; i++) { const r = i >> 3, c = i & 7; if ((r + c) % 2) { if (r < 3) b[i] = -1; if (r > 4) b[i] = 1; } } return b; };
const mid = n => { let b = start(), s = 1; for (let i = 0; i < 7; i++) { const L = R.moves(b, s); b = L[(n * 7 + i * 3) % L.length].board; s = -s; } return { b, s }; };
const fake = v => { require.cache[did] = { id: did, filename: did, loaded: true, exports: { bin: () => v } }; };
test('Dragon hisoblaydi, tahlil so‘rovi KestoG’da qoladi, xatoda KestoG davom etadi', async () => {
  fake(bin);
  for (let n = 0; n < 6; n++) {
    const p = mid(n), r = await ask({ board: p.b, side: p.s, time: 0.1, miya: 1 });
    assert.ok(!r.error, JSON.stringify(r));
    if (!r.book && !r.tb) assert.equal(r.dg, 1);
    assert.ok(R.moves(p.b, p.s).some(m => m.from === r.from && m.to === r.to));
  }
  const p = mid(9), o = await ask({ board: p.b, side: p.s, time: 0.1 });
  assert.ok(!o.dg);
  // bir vaqtda ko'p so'rov aralash: javoblar o'z holatiga tushadi
  const A = await Promise.all([...Array(10).keys()].map(async n => { const q = mid(n + 20), r = await ask({ board: q.b, side: q.s, time: 0.05, miya: n % 2 }); return { q, r, n }; }));
  for (const { q, r, n } of A) { assert.ok(R.moves(q.b, q.s).some(m => m.from === r.from && m.to === r.to), JSON.stringify(r)); if (!(n % 2)) assert.ok(!r.dg); }
  fake('/yoq/dragon.bin');   // jarayon ochilmaydi — KestoG javob beradi
  cp.execSync('pkill -P ' + process.pid + ' -x dragon2.bin || true'); await new Promise(z => setTimeout(z, 200));
  const w = mid(40), f = await ask({ board: w.b, side: w.s, time: 0.1, miya: 1 });
  assert.ok(!f.error && !f.dg && f.from != null, JSON.stringify(f));
  assert.ok(K.miya().err >= 1);
});
test.after(() => { setTimeout(() => process.exit(process.exitCode || 0), 300); });   // dvigatel jarayonlari testni ushlab turmasin
