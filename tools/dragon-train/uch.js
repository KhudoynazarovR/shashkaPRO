'use strict';
// uch.js <A dvigatel> <B dvigatel> <boshlanish> <qadam> <daqiqa> <soniya> <natija.jsonl> — ikki Dragon avlodi bir-biriga qarshi, IDF boshlanishlari ikki rangda (cwd: engine/)
const { spawn } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), KR = require('../../kkrules.js'), IDF = require('../../idf780.js'), E = path.join(__dirname, '../../engine');
const boardOf = p => { const b = Array(64).fill(0); const f = require('../../dragonmashq.js')._t.boardOf(p); f.forEach((v, i) => b[i] = v); return b; };
const [, , A, B, W, Q, MIN, SEC, OUT] = process.argv, END = Date.now() + MIN * 60e3;
const enc = (b, s, t) => { const r = []; for (let y = 0; y < 8; y++) { const v = []; for (let x = y % 2 ? 6 : 7; x >= 0; x -= 2) { const p = b[y * 8 + x]; v.push(!p ? 0 : p > 0 ? (p === 1 ? 5 : 9) : (p === -1 ? 6 : 10)); } r.push(v.join(' ')); } return (s > 0 ? 1 : 2) + ' ' + t + '\n' + r.join('\n') + '\n'; };
class Eng {
  constructor(f) { this.o = ''; this.p = spawn(path.resolve(f), [], { cwd: E, stdio: ['pipe', 'pipe', 'ignore'] }); this.p.on('close', () => { console.log('yopildi', f); process.exit(1); }); this.p.stdout.on('data', d => { this.o += d; let i; while ((i = this.o.indexOf('\n')) >= 0) { const l = this.o.slice(0, i).trim(); this.o = this.o.slice(i + 1); if (this.w) { const w = this.w; this.w = null; w(l.split(' ').map(Number)); } } }); }
  ask(b, s, L) { return new Promise((ok, no) => { this.w = v => { let m = L.filter(m => m.from === v[1] * 8 + 7 - v[0] && m.to === v[3] * 8 + 7 - v[2] && m.caps.length === v[4]); if (m.length > 1) m = m.filter(m => m.caps.reduce((x, c) => (x | 1 << ((7 - (c >> 3)) * 4 + ((c & 7) >> 1))) >>> 0, 0) === v[7]); m.length ? ok(m[0]) : no(Error('noqonuniy ' + v)); }; this.p.stdin.write('7 -1\n8 60\n' + enc(b, s, SEC)); }); }
}
(async () => {
  const X = [new Eng(A), new Eng(B)], T = [0, 0, 0]; let tb; try { tb = require('../../tbprobe'); } catch (e) {}
  for (let i = +W; Date.now() < END; i += +Q) { const p = IDF[(i * 311) % 780], b0 = boardOf(p), s0 = p.side === 'b' ? -1 : 1;
    for (const me of [1, -1]) {
      let b = b0, s = s0, q = 0, r = 0, why = 'uzun'; const seen = {}; X.forEach(e => e.p.stdin.write('9 0\n'));
      for (let n = 0; n < 300; n++) {
        const L = KR.moves(b, s); if (!L.length) { r = -s * me; why = 'tamom'; break; }
        if (tb && b.filter(Boolean).length <= 5) { const v = tb.value(b, s); if (v != null) { r = v === 0 || v === 255 ? 0 : (v < 128 ? s : -s) * me; why = 'baza'; break; } }
        const k = b.join() + s; if ((seen[k] = (seen[k] || 0) + 1) >= 3) { why = 'takror'; break; } if (q >= 30) { why = '15 yurish'; break; }
        const m = L.length > 1 ? await X[s === me ? 0 : 1].ask(b, s, L) : L[0]; q = m.caps.length || Math.abs(b[m.from]) === 1 ? 0 : q + 1; b = m.board; s = -s;
      }
      T[r > 0 ? 0 : r < 0 ? 2 : 1]++; fs.appendFileSync(OUT, JSON.stringify({ id: p.id, me, r: r || 0, why }) + '\n');
    } }
  console.log(T.join(' ')); process.exit(0);
})().catch(e => { console.log('XATO', e.message); process.exit(1); });
