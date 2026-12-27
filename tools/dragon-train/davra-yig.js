'use strict';
// davra-yig.js <davra> — qism/*.jsonl ni oldingi natijaga qo'shadi: natija/qoshimcha.json (yo'llar), holat.json (yutqazgan holatlar), hisob.jsonl (davralar hisobi), davra<N>.jsonl
const fs = require('node:fs'), DV = +process.argv[2], rd = f => { try { return JSON.parse(fs.readFileSync(f)); } catch (e) { return {}; } };
const B = rd('natija-oldin/qoshimcha.json'), H = rd('natija-oldin/holat.json'), h = { davra: DV, holat: 0, oyin: [0, 0, 0], magl: [0, 0, 0], yutqazganHolat: 0, tuzatildi: 0, tuzalmadi: [], xato: 0, yutuq: [0, 0], bot: [0, 0], raqib: {} }, Y = rd('natija-oldin/yutuq.json'); let all = '';
for (const f of fs.readdirSync('qism')) for (const l of fs.readFileSync('qism/' + f, 'utf8').split('\n').filter(Boolean)) {
  const r = JSON.parse(l); if (r.y) { h.yutuq[0]++; if (r.ok) { h.yutuq[1]++; (Y[r.y[0]] || (Y[r.y[0]] = {}))[r.y[1]] = r.y[2]; } continue; } all += JSON.stringify({ ...r, B: r.B ? Object.keys(r.B).length : null }) + '\n'; if (r.xato) { h.xato++; continue; }
  for (const o in r.q || {}) { const q = h.raqib[o + (r.id.includes(':') ? ' (bot holati)' : '')] || (h.raqib[o + (r.id.includes(':') ? ' (bot holati)' : '')] = [0, 0, 0]); r.q[o].forEach((v, i) => { q[i] += v; }); }
  if (r.id.includes(':')) { h.bot[0] += r.n.reduce((a, b) => a + b); h.bot[1] += r.l.reduce((a, b) => a + b); if (r.l.some(Boolean)) { H[r.id] = (H[r.id] || 0) + 2; if (r.B) { Object.assign(B, r.B); h.tuzatildi++; } else h.tuzalmadi.push(r.id); } else if (H[r.id] > 0) H[r.id] = Math.max(1, H[r.id] - 1); continue; }
  h.holat++; r.n.forEach((v, i) => { h.oyin[i] += v; h.magl[i] += r.l[i]; }); if (!r.l.some(Boolean)) { if (H[r.id] > 0) H[r.id] = Math.max(1, H[r.id] - 1); continue; }
  h.yutqazganHolat++; H[r.id] = (H[r.id] || 0) + 2; if (r.B) { Object.assign(B, r.B); h.tuzatildi++; } else h.tuzalmadi.push(r.id);
}
fs.mkdirSync('natija', { recursive: true }); fs.writeFileSync('natija/qoshimcha.json', JSON.stringify(B)); fs.writeFileSync('natija/holat.json', JSON.stringify(H)); fs.writeFileSync('natija/yutuq.json', JSON.stringify(Y)); fs.writeFileSync('natija/davra' + DV + '.jsonl', all);
let o = ''; try { o = fs.readFileSync('natija-oldin/hisob.jsonl', 'utf8'); } catch (e) {} fs.writeFileSync('natija/hisob.jsonl', o + JSON.stringify(h) + '\n'); console.log(h);
