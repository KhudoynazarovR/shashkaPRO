'use strict';
// ozi-yig.js <aylanma> — mt/*.txt (nomi: A_* yoki B_*, ichida "+ = -") → eng yaxshi nomzod; 50,5% dan yuqori bo'lsa best.w almashadi
const fs = require('node:fs'), N = process.argv[2], S = { A: [0, 0, 0], B: [0, 0, 0] };
for (const f of fs.readdirSync('mt')) { const v = fs.readFileSync('mt/' + f, 'utf8').trim().split(/\s+/).map(Number); if (v.length === 3 && v.every(Number.isFinite)) v.forEach((x, i) => { S[f[0]][i] += x; }); }
const p = v => { const n = v[0] + v[1] + v[2]; return n ? (v[0] + v[1] / 2) / n * 100 : 0; }, w = p(S.A) >= p(S.B) ? 'A' : 'B', ok = p(S[w]) > 50.5;
fs.mkdirSync('chiq', { recursive: true }); fs.copyFileSync(ok ? 'yangi/' + w + '.w' : 'holat/best.w', 'chiq/best.w');
let o = ''; try { o = fs.readFileSync('holat/hisob.jsonl', 'utf8'); } catch (e) {} const h = { aylanma: +N, A: S.A, B: S.B, foizA: +p(S.A).toFixed(2), foizB: +p(S.B).toFixed(2), olindi: ok ? w : null };
fs.writeFileSync('chiq/hisob.jsonl', o + JSON.stringify(h) + '\n'); console.log(h);
