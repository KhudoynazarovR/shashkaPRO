'use strict';
// mktb5.js — tb/*.bin.gz (≤5 dona) dan Dragon qidiruvi uchun ixcham baza: engine/tb5.wld (2 bit, ~94 MB). Server yonganda bir marta, alohida jarayonda.
const fs = require('fs'), path = require('path'), z = require('zlib');
const TBD = process.env.TB_DIR || path.join(__dirname, '..', 'tb'), OUT = process.argv[2] || path.join(__dirname, 'tb5.wld'), TMP = OUT + '.part';
const c = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return Math.round(r); };
const fd = fs.openSync(TMP, 'w');
for (let t = 2; t <= 5; t++) for (let a = 0; a <= t; a++) for (let b = 0; a + b <= t; b++) for (let e = 0; a + b + e <= t; e++) {
  const d = t - a - b - e; if (!(a + b) || !(e + d)) continue;
  const f = path.join(TBD, `W${a}${b}B${e}${d}.bin`), q = fs.existsSync(f) ? fs.readFileSync(f) : z.gunzipSync(fs.readFileSync(f + '.gz'));
  const N = c(28, a) * c(32, b) * c(28, e) * c(32, d) * 2; if (q.length !== N) throw Error('baza bo\'lagi noto\'g\'ri: ' + f);
  const o = Buffer.alloc((N + 3) >> 2);
  for (let i = 0; i < N; i++) { const v = q[i]; o[i >> 2] |= (v === 0 ? 0 : v === 255 ? 3 : v < 128 ? 1 : 2) << ((i & 3) * 2); }
  fs.writeSync(fd, o);
}
fs.closeSync(fd); fs.renameSync(TMP, OUT);
