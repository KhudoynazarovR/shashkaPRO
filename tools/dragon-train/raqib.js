'use strict';
// raqib.js <chiqish papkasi> <pdn fayllar: nom=fayl ...> — raqib botning yurish odatlari (Lidraughts partiyalaridan)
// raqib.json: bot → holat → { yurish: necha marta };  usta.json: holat → bot yurishi (yutqazmagan IDF o'yinlaridan; dvigatel davra.js da tekshiradi)
const fs = require('fs'), KR = require('../../kkrules.js'), P = require('../../dragonpath.js')._t, [, , O, ...F] = process.argv, M = {}, U = {}, H = {}, sq = q => (8 - +q[1]) * 8 + q.charCodeAt(0) - 97;
const start = f => { const [s, a, c] = f.split(':'), b = Array(64).fill(0); for (const x of [a, c]) for (let q of x.slice(1).split(',')) { const k = q[0] === 'K' || q[0] === 'D'; if (k) q = q.slice(1); if (!q) continue; b[/^\d+$/.test(q) ? (n => { const r = n >> 2; return r * 8 + 2 * (n & 3) + (r % 2 ? 0 : 1); })(+q - 1) : sq(q)] = (x[0] === 'W' ? 1 : -1) * (k ? 2 : 1); } return [b, s[0] === 'W' ? 1 : -1]; };
const ST = () => [Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0), 1];
for (const a of F) {
  const [bot, f] = a.split('='), h = H[bot] = { oyin: 0, idf: 0, magl: 0, uzildi: 0, yurish: 0 }, o = M[bot] = {};
  for (const g of fs.readFileSync(f, 'utf8').split(/\n(?=\[Event )/)) {
    const t = k => (g.match(new RegExp('\\[' + k + ' "([^"]*)"\\]')) || [])[1]; if (t('GameType') !== '25' || !t('Result') || t('Result') === '*') continue;
    const w = String(t('White')).toLowerCase() === bot, r = t('Result'), lost = r === (w ? '0-2' : '2-0') && !/Time forfeit/i.test(g), me = w ? 1 : -1, fen = t('FEN'); let [b, s] = fen ? start(fen) : ST(); const idf = P.keyOf(b, s) !== P.keyOf(...ST()); h.oyin++; if (idf) h.idf++; if (lost) h.magl++;
    const mv = g.split(/\n\n/).slice(1).join(' ').replace(/\{[^}]*\}/g, ' ').match(/(?:[a-h][1-8]|\b\d{1,2})(?:[-x:](?:[a-h][1-8]|\d{1,2}\b))+/g) || []; let i = 0;
    for (const m of mv) {
      if (/^[012]-[012]$/.test(m) && m === r) break; const p = m.split(/[-x:]/).map(q => /^\d+$/.test(q) ? (n => { const r = n >> 2; return r * 8 + 2 * (n & 3) + (r % 2 ? 0 : 1); })(+q - 1) : sq(q)), A = KR.moves(b, s), L = A.filter(x => x.from === p[0] && x.path[x.path.length - 1] === p[p.length - 1]), x = L.length > 1 && p.length > 2 ? L.find(x => x.path.join() === p.slice(1).join()) || L[0] : L[0];
      if (!x) { h.uzildi++; break; }
      if (s === me && A.length > 1 && i < 60) { const k = P.keyOf(b, s), id = P.idOf(x); (o[k] || (o[k] = {}))[id] = (o[k][id] || 0) + 1; h.yurish++; if (idf && !lost && i < 30) { const c = U[k] || (U[k] = {}); c[id] = (c[id] || 0) + 1; } }
      b = x.board; s = -s; i++;
    }
  }
}
const best = {}; for (const k in U) best[k] = Object.entries(U[k]).sort((a, b) => b[1] - a[1])[0][0];
fs.mkdirSync(O, { recursive: true }); fs.writeFileSync(O + '/raqib.json', JSON.stringify(M)); fs.writeFileSync(O + '/usta-nomzod.json', JSON.stringify(best)); fs.writeFileSync(O + '/raqib-hisob.json', JSON.stringify(H)); console.log(H, 'usta', Object.keys(best).length);
