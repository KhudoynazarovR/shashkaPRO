'use strict';
// dragonreview.js — Dragon ustaxonasi uchun tahlil (faqat admin, dragonadm.js orqali): bitta pozitsiya bahosi va varianti (`pos`),
// butun partiya: har yurish bahosi, belgilar (!!, !, ?!, ?, ??), «qayta yechish» uchun boshqa yurishlar bahosi (`review`). Baho — oq nuqtai nazaridan, 1.0 = bitta dona, ±9.9 = yutuq.
const R = require('./kkrules');
const T = { pos: Number(process.env.DGR_POS || 0.25), alt: Number(process.env.DGR_ALT || 0.08), max: 200 };
const wait = ms => new Promise(r => setTimeout(r, ms));
let engine = null, job = null, seq = 0;
const E = () => engine || (engine = require('./dragonai'));
async function mv(b, s, secs, cancel) {
  for (let k = 0; k < 60; k++) {
    if (cancel && cancel()) return null;
    const r = await new Promise(q => E().move({ board: b, side: s, time: secs, book: false, room: 'tahlil', workshop: true }, q));
    if (r && !r.error) return r; if (r && !/busy|notready/.test(String(r.error))) return null; await wait(300);
  }
  return null;
}
// dvigatel bahosi oq nuqtai nazaridan, baza (tb) javobi — yuradigan tomon nuqtai nazaridan keladi
const evW = (r, s) => { if (!r || typeof r.ev !== 'number') return null; const v = (r.tb ? s : 1) * r.ev / 200; return Math.abs(v) >= 9.9 ? Math.sign(v) * 9.9 : Math.round(v * 100) / 100; };
const same = (m, r) => m.from === r.from && m.path[m.path.length - 1] === r.to && m.caps.length === (r.jumps || 0) && (!r.path || m.path.join() === r.path.join());
const okB = b => Array.isArray(b) && b.length === 64 && b.every(v => Number.isInteger(v) && v >= -2 && v <= 2);
async function line(b, s, m, plies) { const o = []; for (let i = 0; i < plies && m; i++) { o.push({ path: [m.from, ...m.path], caps: m.caps.length }); b = m.board; s = -s; const L = R.moves(b, s); if (!L.length || i + 1 >= plies) break; const r = L.length === 1 ? null : await mv(b, s, 0.05); m = r ? L.find(x => same(x, r)) : L[0]; } return o; }
async function pos(j) {
  const b = j.board, s = j.side > 0 ? 1 : -1; if (!okB(b)) throw Error('Pozitsiya noto‘g‘ri'); const L = R.moves(b, s); if (!L.length) return { ev: -s * 9.9, over: 1 };
  const secs = Math.max(0.1, Math.min(10, Number(j.time) || 1)), plies = Math.max(0, Math.min(12, Number.isInteger(j.plies) ? j.plies : 8)), n = Math.max(1, Math.min(3, Number(j.n) || 1));
  const r = await mv(b, s, secs); if (!r) throw Error('Dvigatel javob bermadi'); const best = L.find(m => same(m, r)) || L[0], ev = evW(r, s), out = { ev, best: { from: best.from, to: best.path[best.path.length - 1], caps: best.caps.length }, depth: r.depth || null };
  if (plies) { out.lines = [{ ev, pv: await line(b, s, best, plies) }];
    if (n > 1 && L.length > 1) { const A = []; for (const m of L) if (m !== best) A.push({ m, ev: await after(m, s, 0.1) }); A.sort((x, y) => s * (y.ev - x.ev)); for (const a of A.slice(0, n - 1)) out.lines.push({ ev: a.ev, pv: await line(b, s, a.m, plies) }); } }
  return out;
}
async function after(m, s, secs, cancel) { if (!R.moves(m.board, -s).length) return s * 9.9; return evW(await mv(m.board, -s, secs, cancel), -s); }   // m yurilgandan keyingi baho
const mat = b => b.reduce((a, v) => a + (Math.abs(v) === 2 ? Math.sign(v) * 3 : v), 0), key = m => m.from + '-' + m.path.join('-');
// P: [{b, s, m}] — m o'ynalgan yurish (oxirgisida yo'q)
function trace(b, s, moves) {
  const P = []; for (const p of moves) { const m = R.moves(b, s).find(x => x.from === p[0] && x.path.join() === p.slice(1).join()); if (!m) return null; P.push({ b, s, m }); b = m.board; s = -s; } P.push({ b, s }); return P;
}
function sacrifice(P, i) {   // tinch yurish, oldingisi ham urish emas, keyin 6 yarim yurishgacha dona kam
  const p = P[i]; return !p.m.caps.length && !(i && P[i - 1].m.caps.length) && i + 6 < P.length && [2, 4, 6].every(k => p.s * (mat(P[i + k].b) - mat(p.b)) <= -1);
}
function lost(P, i) { const p = P[i]; let a = 0; for (let j = i + 1; j <= Math.min(P.length - 1, i + 6); j++) a = Math.max(a, p.s * (mat(p.b) - mat(P[j].b))); return Math.max(0, Math.min(a, p.s * (mat(p.b) - mat(P[Math.min(P.length - 1, i + 6)].b)))); }
const markOf = d => d >= 1.5 ? '??' : d >= 0.8 ? '?' : d >= 0.4 ? '?!' : '';
async function run(J) {
  const P = J.P, n = P.length - 1, dead = () => job !== J;
  for (let i = 0; i <= n; i++) {
    if (dead()) return; const p = P[i], L = R.moves(p.b, p.s);
    if (!L.length) J.ev[i] = { ev: -p.s * 9.9 };
    else { const r = await mv(p.b, p.s, T.pos, dead); if (!r) { if (dead()) return; throw Error('Dvigatel javob bermadi'); } const m = L.find(x => same(x, r)) || L[0]; J.ev[i] = { ev: evW(r, p.s), d: r.depth || null, from: m.from, to: m.path[m.path.length - 1], caps: m.caps.length, k: key(m), one: L.length === 1 }; }
    J.done++;
  }
  for (let i = n - 1; i >= 0; i--) if (J.ev[i].one) J.ev[i].ev = J.ev[i + 1].ev;   // majburiy yurish: keyingi pozitsiya bahosi
  for (let i = 0; i < n; i++) {
    if (dead()) return; const p = P[i], a = J.ev[i].ev, z = J.ev[i + 1].ev, L = R.moves(p.b, p.s), d = p.s * (a - z); let mk = '';
    if (a != null && z != null && L.length > 1 && p.s * a > -9) {
      mk = J.ev[i].k === key(p.m) ? '' : markOf(d); const bad = !!mk;
      if (!mk && d < 0.2 && L.length > 2 && p.s * z > -0.3 && Math.abs(a) < 9 && sacrifice(P, i)) mk = '!!';
      if (bad || (!mk && d < 0.2 && L.length > 2 && !p.m.caps.length && Math.abs(a) < 9)) {   // xatoda — qayta yechish uchun, yaxshida — yagona kuchli yurishmi
        const A = {}; let top = null; for (const m of L) { if (dead()) return; const k = key(m); A[k] = k === key(p.m) ? z : k === J.ev[i].k ? a : await after(m, p.s, T.alt, dead); if (k !== key(p.m) && A[k] != null && (top == null || p.s * (A[k] - top) > 0)) top = A[k]; }
        if (bad) J.alts[i] = A; else if (top != null && p.s * (z - top) >= 0.8) { mk = '!'; J.next[i] = top; }
      }
    }
    if (mk) { J.mk[i] = mk; if (mk[0] === '?') J.lost[i] = lost(P, i); } J.done++;
  }
  J.ready = true;
}
function start(j) {
  if (!okB(j.board) || !Array.isArray(j.moves) || !j.moves.length) throw Error('Partiya noto‘g‘ri'); if (j.moves.length > T.max) throw Error('Partiya juda uzun');
  const P = trace(j.board, j.side > 0 ? 1 : -1, j.moves); if (!P) throw Error('Yurishlar qoidaga mos emas');
  const J = job = { id: ++seq + '-' + Date.now().toString(36), P, done: 0, total: P.length * 2 - 1, ev: [], mk: {}, alts: {}, next: {}, lost: {}, ready: false, error: null };
  run(J).catch(e => { J.error = e.message; }); return view(J.id);
}
function view(id) { const J = job; if (!J || J.id !== id) return { gone: 1 }; return J.ready ? { id, ready: 1, ev: J.ev, mk: J.mk, alts: J.alts, next: J.next, lost: J.lost } : { id, done: J.done, total: J.total, error: J.error }; }
function cancel() { job = null; return {}; }
module.exports = { pos, start, view, cancel, _t: { T, trace, sacrifice, lost, markOf, evW, setEngine: e => { engine = e; } } };
