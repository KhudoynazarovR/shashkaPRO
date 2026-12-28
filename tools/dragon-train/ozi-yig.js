'use strict';
// ozi-yig.js <aylanma> — mt/<nomzod>_*.txt ("+ = -", raqib — saytdagi Dragon) → chiq/: hisob.jsonl va hamma nomzod fayllari
const fs = require('node:fs'), N = process.argv[2], S = {};
for (const f of fs.readdirSync('mt')) { const v = fs.readFileSync('mt/' + f, 'utf8').trim().split(/\s+/).map(Number); if (v.length === 3 && v.every(Number.isFinite)) { const k = f.split('_')[0], o = S[k] || (S[k] = [0, 0, 0]); v.forEach((x, i) => { o[i] += x; }); } }
const h = { sinov: +N, natija: {} }; for (const k of Object.keys(S).sort()) { const v = S[k], n = v[0] + v[1] + v[2]; h.natija[k] = [...v, +((v[0] + v[1] / 2) / n * 100).toFixed(2)]; }
fs.mkdirSync('chiq', { recursive: true }); for (const f of fs.readdirSync('yangi')) fs.copyFileSync('yangi/' + f, 'chiq/' + f); let o = ''; try { o = fs.readFileSync('holat/hisob.jsonl', 'utf8'); } catch (e) {}
fs.writeFileSync('chiq/hisob.jsonl', o + JSON.stringify(h) + '\n'); console.log(JSON.stringify(h));
