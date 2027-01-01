'use strict';
// dragonmashq.js — Dragonning doimiy mashqi: bo'sh paytda o'zi bilan IDF pozitsiyalarini o'ynaydi (raqibga ko'proq vaqt), yutqazgan yo'lini almashtiradi.
// Avval matchlarda yutqazilgan pozitsiyalar, keyin 780 tasi ikkala rangda. Yangi yo'l faqat sinov o'yinlarida mag'lubiyatni kamaytirsa olinadi.
// Natija dragonpath.js DARS ga qo'shiladi, xotira kv `dgmashq`. O'chirish: DRAGON_MASHQ=0
const { spawn } = require('child_process'), path = require('path'), KR = require('./kkrules'), DP = require('./dragonpath'), IDF = require('./idf780.js');
const P = DP._t, T = { me: 0.1, op: 0.2, open: 0.5, first: 8, lost: 24, base: 12, test: 16, run: 14, max: 480e3, dep: 14, wait: 20000, tick: 30000 };   // soniya; o'yinlar soni (lost — matchda yutqazilgan pozitsiya uchun); ms
const off = () => process.env.DRAGON_MASHQ === '0', store = () => require('./store.js');
let B = {}, B3 = {}, DONE = {}, loaded = false, busy = false, now = null, timer = null;
// ---- dvigatel: ikkita past ustuvorlikli jarayon (Dragon va raqib), navbat bilan o'ylaydi
const LINE = /^-?\d+( -?\d+){4,}$/, bit = i => (7 - (i >> 3)) * 4 + ((i & 7) >> 1);
const enc = (b, s, t) => { let o = (s > 0 ? 1 : 2) + ' ' + t.toFixed(3) + '\n'; for (let y = 0; y < 8; y++) { for (let x = y % 2 ? 6 : 7; x >= 0; x -= 2) { const p = b[y * 8 + x]; o += (p === 0 ? 0 : p > 0 ? (p === 1 ? 5 : 9) : (p === -1 ? 6 : 10)) + ' '; } o += '\n'; } return o; };
class Eng {
  constructor(bin) {
    this.b = ''; this.w = null; this.p = spawn(bin, [], { cwd: path.join(__dirname, 'engine'), stdio: ['pipe', 'pipe', 'ignore'] });
    try { require('os').setPriority(this.p.pid, 19); } catch (e) {}
    const end = e => { this.dead = true; if (this.w) { const w = this.w; this.w = null; w[1](Error(e)); } }; this.p.on('error', () => end('spawn')); this.p.on('close', () => end('noout')); this.p.stdin.on('error', () => {});
    this.p.stdout.on('data', d => { this.b += d; let i; while ((i = this.b.indexOf('\n')) >= 0) { const l = this.b.slice(0, i).trim(); this.b = this.b.slice(i + 1); if (this.w && LINE.test(l)) { const w = this.w; this.w = null; w[0](l.split(' ').map(Number)); } } });
  }
  ask(b, s, t) {   // → { m, v }: yurish va s tomonidan baho
    return new Promise((ok, no) => {
      if (this.dead) return no(Error('noout')); const tm = setTimeout(() => { if (this.w) { this.w = null; this.kill(); no(Error('timeout')); } }, t * 1000 + 30000);
      this.w = [v => { clearTimeout(tm); const f = v[1] * 8 + 7 - v[0], z = v[3] * 8 + 7 - v[2]; let L = KR.moves(b, s).filter(m => m.from === f && m.to === z && m.caps.length === v[4]); if (L.length > 1 && v.length > 7) L = L.filter(m => m.caps.reduce((x, c) => (x | 1 << bit(c)) >>> 0, 0) === v[7]); ok({ m: L[0] || KR.moves(b, s)[0], v: v[5] * s }); }, e => { clearTimeout(tm); no(e); }];
      this.p.stdin.write(enc(b, s, t));
    });
  }
  fresh() { this.p.stdin.write('9 1\n'); }
  kill() { this.dead = true; try { this.p.kill('SIGKILL'); } catch (e) {} }
}
// ---- mashq: E = [Dragon, raqib]
const prior = v => Math.max(.05, Math.min(.95, .15 - v / 170)), score = (x, n, c) => (x.l + 2 * prior(x.v)) / (x.n + 2) - c * Math.sqrt(Math.log(n + 2) / (x.n + 1));
const best = (o, c) => o.m.slice().sort((x, y) => score(x, o.n, c) - score(y, o.n, c))[0];
const tbv = (b, s) => { try { const v = require('./tbprobe').value(b, s); return v == null ? null : v === 0 || v === 255 ? 0 : v < 128 ? s : -s; } catch (e) { return null; } };
async function open(E, N, b, s) {   // holatdagi yurishlarni baholab, tanlov tuguniga aylantirish
  const k = P.keyOf(b, s); if (N.has(k)) return N.get(k); const o = { n: 0, m: [] };
  for (const m of KR.moves(b, s)) { const L = KR.moves(m.board, -s); o.m.push({ id: P.idOf(m), v: L.length ? -(await E[0].ask(m.board, -s, T.open)).v : 1e5, n: 0, l: 0 }); }
  const top = Math.max(...o.m.map(x => x.v)); o.m = o.m.filter(x => x.v >= top - 60); N.set(k, o); return o;
}
async function game(E, b, s, me, N, c, j, tr, gate) {   // → Dragon uchun 1 | 0 | -1
  const seen = {}; let q = 0, zero = 0; E.forEach(e => e.fresh());
  for (let p = 0; p < 240; p++) {
    if (gate) await gate(); const M = KR.moves(b, s); if (!M.length) return -s * me;
    const n = b.filter(Boolean).length; if (n <= 5) { const v = tbv(b, s); if (v != null) return v * me || 0; }
    const k = P.keyOf(b, s); if ((seen[k] = (seen[k] || 0) + 1) >= 3 || q >= 30) return 0;
    let m = M[0];
    if (M.length > 1) {
      const o = s === me && N && N.get(k), x = o ? M.find(z => P.idOf(z) === (typeof o === 'string' ? o : best(o, c).id)) : s === me ? DP.choose(b, s, '#mashq') : null;
      if (x) m = x;
      else { const r = await E[s === me ? 0 : 1].ask(b, s, s === me ? T.me * (1 + (j % 5) * .1) : T.op * (1 + (j % 11) * .1)), v = r.v * s * me; m = r.m; if (v < -500) return -1; if (v > 500) return 1; zero = v === 0 && n <= 9 ? zero + 1 : 0; if (zero >= 12) return 0; }
      if (s === me && tr) tr.push([k, P.idOf(m), b, s]);
    }
    q = m.caps.length || Math.abs(b[m.from]) === 1 ? 0 : q + 1; b = m.board; s = -s;
  }
  return 0;
}
async function train(E, b0, s0, me, gate, first = T.first) {   // → { n0, l0, l1, B } — B: qabul qilingan yo'l yoki null
  let l0 = 0, n0 = 0; const lost = [];
  while (n0 < first || (l0 && n0 < T.base)) { const tr = []; if (await game(E, b0, s0, me, null, 0, n0, tr, gate) < 0) { l0++; lost.push(tr); } n0++; }
  if (!l0) return { n0, l0, l1: 0, B: null };
  const N = new Map(), t0 = Date.now(), up = (tr, z) => { for (const [k, id] of tr) { const o = N.get(k), m = o && o.m.find(y => y.id === id); if (m) { m.n++; o.n++; if (z < 0) m.l++; } } };
  const learn = async tr => { for (const [, , b, s] of tr.slice(0, T.dep)) { if (gate) await gate(); const o = await open(E, N, b, s); if (o.m.every(m => m.v < -140)) break; } };
  for (const tr of lost) { await learn(tr); up(tr, -1); }
  for (let j = n0, run = 0; run < T.run && Date.now() - t0 < T.max; j++) { const tr = [], z = await game(E, b0, s0, me, N, .12, j, tr, gate); if (z < 0) { run = 0; await learn(tr); } else run++; up(tr, z); }
  const K = new Map([...N].map(([k, o]) => [k, best(o, 0).id]));   // sinovda aynan saqlanadigan yo'l o'ynaladi
  let l1 = 0; for (let j = 0; j < T.test; j++) { if (await game(E, b0, s0, me, K, 0, j + 3, null, gate) < 0) l1++; if (l1 / T.test >= l0 / n0) return { n0, l0, l1, B: null }; }
  return { n0, l0, l1, B: Object.fromEntries(K) };
}
// ---- navbat va xotira
const boardOf = p => { let j = 0; return Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? { w: 1, b: -1, W: 2, B: -2 }[p.board[j++]] || 0 : 0); };
const ALL = []; for (const p of IDF) for (const c of ['w', 'b']) ALL.push([p.id + ' ' + c, p, c === 'w' ? 1 : -1]); const BY = new Map(ALL.map(x => [x[0], x]));
const v3 = () => { try { return require('./dragonai').version() === 3; } catch (e) { return false; } };   // 3-avlod mashqi alohida saqlanadi (B3), eskisi unda o'ynalmaydi
function put(o, t) { for (const k in o) { const q = P.DARS.get(k); if (!t && q && q[4] !== 'mashq') continue; P.DARS.set(k, [o[k], 0, '', 0, t || 'mashq']); P.MASHQ.add(k); } }
async function load() {
  if (loaded) return true; const S = store(); if (S.isReady && !S.isReady()) return false; let v; try { v = await S.kvGet('dgmashq'); } catch (e) { return false; }
  if (loaded) return true; loaded = true; if (v) { B = v.B || {}; B3 = v.B3 || {}; DONE = v.D || {}; put(B); put(B3, 'mashq3'); } return true;
}
function next() {   // [nom, pozitsiya, rang]: mashqdan keyin yutqazilganlar → hali tekshirilmaganlar
  let L = []; try { const v = require('./ldmatch.js').view(); for (const m of [v.m, ...v.hist]) for (const g of (m && m.games) || []) if (g.r === 'l' && g.p) L.push([g.p + ' ' + g.c, g.at || 0]); } catch (e) {}
  L.sort((a, b) => b[1] - a[1]); const x = L.find(([id, at]) => BY.has(id) && (!DONE[id] || DONE[id][3] < at)); return x ? BY.get(x[0]).concat(1) : ALL.find(a => !DONE[a[0]]) || null;
}
const free = () => { try { return require('./dragondars.js')._t.free(); } catch (e) { return false; } };
const gate = async () => { while (!free() || off()) await new Promise(r => { const t = setTimeout(r, T.wait); if (t.unref) t.unref(); }); };
async function tick() {
  if (busy || off() || !(await load()) || busy || !free() || require('./dragondars.js').stat().navbat) return; const x = next(); if (!x) return;
  busy = true; now = x[0]; let E = null;
  try {
    const bin = require('./dragonai').bin(); if (!bin) return; E = [new Eng(bin), new Eng(bin)];
    const r = await train(E, boardOf(x[1]), x[1].side === 'b' ? -1 : 1, x[2], gate, x[3] ? T.lost : T.first); if (r.B) { const y = v3(); Object.assign(y ? B3 : B, r.B); put(r.B, y ? 'mashq3' : ''); }
    DONE[x[0]] = [r.n0, r.l0, r.l1, Date.now(), r.B ? 1 : 0]; await store().kvSet('dgmashq', { B, B3, D: DONE });
    console.log('[dragonmashq]', x[0], 'mag‘lubiyat', r.l0 + '/' + r.n0, r.l0 ? '→ ' + r.l1 + '/' + T.test + (r.B ? ' tuzatildi' : ' tuzalmadi') : '');
  } catch (e) { console.log('[dragonmashq]', x[0], e.message); } finally { if (E) E.forEach(e => e.kill()); busy = false; now = null; }
}
const stat = () => { const v = Object.values(DONE); return { jami: ALL.length, tekshirildi: v.length, toza: v.filter(d => !d[1]).length, tuzatildi: v.filter(d => d[4]).length, tuzalmadi: v.filter(d => d[1] && !d[4]).length, hozir: now }; };
if (!off() && process.env.NODE_ENV !== 'test' && !process.env.NODE_TEST_CONTEXT) { timer = setInterval(() => tick().catch(e => console.log('[dragonmashq]', e.message)), T.tick); if (timer.unref) timer.unref(); }
module.exports = { stat, train, load, _t: { T, Eng, game, next, boardOf, tick, put, BY, get DONE() { return DONE; }, get B() { return B; } } };
