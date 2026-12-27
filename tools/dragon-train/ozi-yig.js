'use strict';
// ozi-yig.js <aylanma> — mt/{A,B}_*.txt ("+ = -") → kuchlirog'i; 50,5% dan yuqori bo'lsa best.nn almashadi
const fs = require('node:fs'), N = process.argv[2], S = { A: [0, 0, 0], B: [0, 0, 0] };
for (const f of fs.readdirSync('mt')) { const v = fs.readFileSync('mt/' + f, 'utf8').trim().split(/\s+/).map(Number); if (v.length === 3 && v.every(Number.isFinite)) v.forEach((x, i) => { S[f[0]][i] += x; }); }
const p = v => { const n = v[0] + v[1] + v[2]; return n ? (v[0] + v[1] / 2) / n * 100 : 0; }, w = p(S.A) >= p(S.B) ? 'A' : 'B', ok = p(S[w]) > 50.5, old = 'holat/best.nn';
fs.mkdirSync('chiq', { recursive: true }); if (ok) fs.copyFileSync('yangi/' + w + '.nn', 'chiq/best.nn'); else if (fs.existsSync(old) && fs.statSync(old).size) fs.copyFileSync(old, 'chiq/best.nn');
for (const k of ['A', 'B']) if (fs.existsSync('yangi/' + k + '.nn')) fs.copyFileSync('yangi/' + k + '.nn', 'chiq/oxirgi_' + k + '.nn'); for (const f of fs.readdirSync('yangi')) if (f.endsWith('.log')) fs.copyFileSync('yangi/' + f, 'chiq/' + f);
let o = ''; try { o = fs.readFileSync('holat/hisob.jsonl', 'utf8'); } catch (e) {} const h = { tarmoq: +N, A: S.A, B: S.B, foizA: +p(S.A).toFixed(2), foizB: +p(S.B).toFixed(2), olindi: ok ? w : null };
fs.writeFileSync('chiq/hisob.jsonl', o + JSON.stringify(h) + '\n'); console.log(h);
