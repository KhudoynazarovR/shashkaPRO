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
// ---- tahlil taxtasi: bitta pozitsiya, 7 tagacha variant, uzun davom (tahlil.js orqali). Alohida dvigatel jarayonida (dragonai.js anMove)
async function an(b, s, secs, plies) {
  const M = E().anMove; if (!M) return mv(b, s, secs);
  for (let k = 0; k < 20; k++) {
    const r = await new Promise(q => M({ board: b, side: s, time: secs, book: false, room: 'tahlil', anPlies: plies || 8 }, q));
    if (r && !r.error) return r; if (r && !/busy|notready/.test(String(r.error))) return null; await wait(200);
  }
  return null;
}
const n32 = i => (7 - (i >> 3)) * 4 + ((i & 7) >> 1), bits = m => m.caps.reduce((x, c) => (x | 1 << n32(c)) >>> 0, 0), idk = (b, s) => b.join('') + s, cnt = b => b.reduce((a, v) => a + (v ? 1 : 0), 0);
// Dragon xotirasi: saboqlar, sinalgan yo'llar, litayushi kitobi, usta botlar yo'li — hamma raqibga umumiylari
function mem(b, s) { if (engine && !engine.anMove) return null; try { const P = require('./dragonpath'); return P.dars(b, s) || P.general(b, s); } catch (e) { return null; } }
const endOf = v => v === 0 ? 'd' : v > 0 ? 'w' : 'b';
function walk(b, s) { return { b, s, pv: [], end: null, seen: new Set([idk(b, s)]) }; }
function push(w, m) {
  const k = mem(w.b, w.s), o = { path: [m.from, ...m.path], caps: m.caps.length }; if (k && key(k) === key(m)) o.bk = 1; w.pv.push(o); w.b = m.board; w.s = -w.s;
  if (!R.moves(w.b, w.s).length) w.end = endOf(-w.s); else if (w.seen.has(idk(w.b, w.s))) w.end = 'r'; else w.seen.add(idk(w.b, w.s));
}
function feed(w, r, max) {   // dvigatel davomini qo'shish
  for (const [f, t, c] of r.pv || []) { if (w.end || w.pv.length >= max) return; const m = R.moves(w.b, w.s).find(x => n32(x.from) === f && n32(x.path[x.path.length - 1]) === t && bits(x) === c); if (!m) return; push(w, m); }
  if (!w.end && r.end !== 2 && r.end != null && r.pv && r.pv.length) w.end = endOf(r.end);
}
const tbOf = (r, s) => r.rt != null && r.rt !== 2 ? r.rt : r.tb ? (r.tb === 'draw' ? 0 : r.tb === 'win' ? s : -s) : null;   // oqqa qarab
async function grow(w, plies, secs, cut) {   // davomi kerakli uzunlikkacha: majburiy yurish → xotira → qisqa qidiruv
  while (!w.end && w.pv.length < plies && !(cut && cut())) {
    const L = R.moves(w.b, w.s); if (L.length === 1 && cnt(w.b) > 5) { push(w, L[0]); continue; }
    const k = mem(w.b, w.s), km = k && L.find(x => key(x) === key(k)); if (km) { push(w, km); continue; }
    const r = await an(w.b, w.s, secs, 8); if (!r) return; const t = cnt(w.b) <= 5 ? tbOf(r, w.s) : null; if (t != null) { w.end = endOf(t); return; }
    const n = w.pv.length; if (r.pv) feed(w, r, Math.min(plies, n + 5)); if (w.pv.length === n && !w.end) { const m = L.find(x => same(x, r)); if (!m) return; push(w, m); }
  }
}
const pack = (w, ev, d) => ({ ev, d: d || null, pv: w.pv, end: w.end || undefined });
async function pos(j, cut) {
  const b = j.board, s = j.side > 0 ? 1 : -1; if (!okB(b)) throw Error('Pozitsiya noto‘g‘ri'); const L = R.moves(b, s); if (!L.length) return { ev: -s * 9.9, over: 1 };
  const secs = Math.max(0.1, Math.min(10, Number(j.time) || 1)), plies = Math.max(0, Math.min(40, Number.isInteger(j.plies) ? j.plies : 8)), n = Math.max(1, Math.min(7, Number(j.n) || 1)), no = () => !!(cut && cut());
  const r = await an(b, s, secs, 40); if (!r) throw Error('Dvigatel javob bermadi'); const best = L.find(m => same(m, r)) || L[0], ev = evW(r, s); let nodes = r.nodes || 0;
  const t = tbOf(r, s), out = { ev, best: { from: best.from, to: best.path[best.path.length - 1], caps: best.caps.length }, depth: r.depth || null, tb: t == null ? undefined : endOf(t) };
  if (plies) {
    const w = walk(b, s); feed(w, r, 40); if (!w.pv.length) push(w, best); if (w.pv.length < plies) await grow(w, plies, 0.05, no); out.lines = [pack(w, ev, r.depth)];
    if (n > 1 && L.length > 1) {   // qolgan yurishlar: avval hammasi tez, keyin eng yaxshilari chuqurroq; asosiy yurishdan yaxshi chiqa olmaydi (u chuqurroq tekshirilgan)
      const lim = v => v == null ? v : s * Math.min(s * v, s * ev), ch = async (m, sec) => { if (!R.moves(m.board, -s).length) return { ev: s * 9.9 }; const q = await an(m.board, -s, sec, 39); if (q) nodes += q.nodes || 0; return { ev: lim(evW(q, -s)), q }; }, A = [];
      for (const m of L) if (m !== best) { if (no()) { out.cut = 1; break; } A.push({ m, ev: (await ch(m, 0.05)).ev }); }
      if (!out.cut) {
        A.sort((x, y) => s * ((y.ev == null ? -99 : y.ev) - (x.ev == null ? -99 : x.ev))); const B = [];
        for (const a of A.slice(0, n - 1)) { if (no()) { out.cut = 1; break; } const c = await ch(a.m, Math.max(0.1, Math.min(0.8, secs / 4))), q = walk(b, s); push(q, a.m); if (c.q) feed(q, c.q, 40); if (q.pv.length < plies) await grow(q, plies, 0.05, no); B.push(pack(q, c.ev, c.q && c.q.depth ? c.q.depth + 1 : null)); }
        B.sort((x, y) => s * (y.ev - x.ev)); out.lines.push(...B);
      }
    }
    out.total = L.length;
  }
  if (no()) out.cut = 1; out.nodes = nodes || undefined; return out;
}
// bitta variantni uzaytirish: j.more — variant yurishlari [[dan, …, ga], …]
async function more(j, cut) {
  const b = j.board, s = j.side > 0 ? 1 : -1; if (!okB(b) || !Array.isArray(j.more) || !j.more.length || j.more.length > 40) throw Object.assign(Error('Variant noto‘g‘ri'), { code: 400 });
  const w = walk(b, s); for (const p of j.more) { const m = Array.isArray(p) && !w.end && R.moves(w.b, w.s).find(x => [x.from, ...x.path].join() === p.join()); if (!m) throw Object.assign(Error('Variant noto‘g‘ri'), { code: 400 }); push(w, m); }
  await grow(w, Math.max(2, Math.min(40, Number(j.plies) || 30)), 0.15, cut); return { pv: w.pv, end: w.end || undefined, cut: cut && cut() ? 1 : undefined };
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
module.exports = { pos, more, start, view, cancel, _t: { T, trace, sacrifice, lost, markOf, evW, setEngine: e => { engine = e; } } };
