'use strict';
// kuchli-yig.js <davra> [imtihon] — qism/*.jsonl → natija/: qoshimcha.json (yo'llar), holat.json (yutqazgan pozitsiyalar; «+id» — yo'li o'zgargan), hisob.jsonl
const fs = require('node:fs'), [, , DV, IM] = process.argv, rd = f => { try { return JSON.parse(fs.readFileSync(f)); } catch (e) { return {}; } };
const B = rd('natija-oldin/qoshimcha.json'), H = rd('natija-oldin/holat.json'), h = { davra: +DV, oyin: 0, natija: [0, 0, 0], pozitsiya: 0, yutqazgan: 0, tuzatildi: 0, mashqOldin: [0, 0], mashqKeyin: [0, 0], xato: 0 }, S = new Set(), Y = new Set(), I = {}, im = { eski: [0, 0, 0], yangi: [0, 0, 0] };
for (const f of fs.existsSync('qism') ? fs.readdirSync('qism') : []) for (const l of fs.readFileSync('qism/' + f, 'utf8').split('\n').filter(Boolean)) {
  let r; try { r = JSON.parse(l); } catch (e) { continue; }
  if (r.e) { const x = I[r.id] || (I[r.id] = { e: [0, 0, 0], y: [0, 0, 0] }); for (const i of [0, 1, 2]) { x.e[i] += r.e[i]; x.y[i] += r.y[i]; im.eski[i] += r.e[i]; im.yangi[i] += r.y[i]; } continue; }
  h.oyin += r.o || 0; if (r.xato) h.xato++; if (!r.q) continue; S.add(r.id); r.q.forEach((v, i) => { h.natija[i] += v; }); if (!r.q[2]) continue;
  Y.add(r.id); if (r.B) { Object.assign(B, r.B); H['+' + r.id] = 1; h.tuzatildi++; h.mashqOldin[0] += r.l0; h.mashqOldin[1] += r.n0; h.mashqKeyin[0] += r.l1; h.mashqKeyin[1] += r.test; }
}
for (const id of S) if (Y.has(id)) H[id] = (H[id] || 0) + 2; else if (H[id]) H[id]--;
h.pozitsiya = S.size; h.yutqazgan = Y.size; const o = IM ? { imtihon: im, pozitsiya: Object.keys(I).length } : h;
fs.mkdirSync('natija', { recursive: true }); fs.writeFileSync('natija/qoshimcha.json', JSON.stringify(B)); fs.writeFileSync('natija/holat.json', JSON.stringify(H)); if (IM) fs.writeFileSync('natija/imtihon.json', JSON.stringify(I));
let old = ''; try { old = fs.readFileSync('natija-oldin/hisob.jsonl', 'utf8'); } catch (e) {} fs.writeFileSync('natija/hisob.jsonl', old + JSON.stringify(o) + '\n'); console.log(o);
