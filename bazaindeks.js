'use strict';
// bazaindeks.js — partiyalar bazasi jarayoni (bazapoz.js ishga tushiradi, saytdan alohida): holat bo'yicha qidiruv uchun indeks quradi va so'rovlarga javob beradi.
// Manbalar: us — ustalar (partiyalar/games.txt.gz), sp — odamlarning o'zaro o'yinlari, dv — botlar va dvigatellar (kamida bitta `bot_`) + partiyalar/dasturlar.txt.
// Indeks diskda: har yozuv 16 bayt [xesh1, xesh2, partiya, yurish<<16 | nechanchi yurish], xesh1 bo'yicha tartiblangan. Partiyalar ro'yxati — yonidagi .json.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), R = require('./kkrules');
const VER = 1, REC = 4, SP = 512, PART = path.join(__dirname, 'partiyalar');
const DIR = process.env.BAZA_DIR || path.join(__dirname, 'data', 'baza');
const wait = () => new Promise(r => setImmediate(r));
const rnd = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; })(20261230);
const Z = Array.from({ length: 64 * 5 }, () => [rnd(), rnd()]), ZS = [rnd(), rnd()];
function hash(b, s) { let x = 0, y = 0; for (let i = 0; i < 64; i++) if (b[i]) { const z = Z[i * 5 + b[i] + 2]; x ^= z[0]; y ^= z[1]; } if (s < 0) { x ^= ZS[0]; y ^= ZS[1]; } return [x >>> 0, y >>> 0]; }
const START = () => { const b = Array(64).fill(0); for (let i = 0; i < 64; i++) { const r = i >> 3, c = i & 7; if ((r + c) % 2) b[i] = r < 3 ? -1 : r > 4 ? 1 : 0; } return b; };
const board32 = o => { const b = Array(64).fill(0); let k = 0; for (let i = 0; i < 64; i++) if (((i >> 3) + (i & 7)) % 2) b[i] = { w: 1, W: 2, b: -1, B: -2 }[o[k++]] || 0; return b; };
const sq = ch => { const k = ch.charCodeAt(0), n = k >= 97 ? k - 97 : k - 65 + 26, r = 7 - (n >> 2); return r * 8 + (n % 4) * 2 + (r % 2 ? 0 : 1); };
const code = m => (m.from << 6) | m.path[m.path.length - 1];

// ---------- yozish
class Out {
  constructor() { this.a = new Uint32Array(1 << 16); this.n = 0; }
  add(h, g, m, p) { let k = this.n * REC; if (k + REC > this.a.length) { const b = new Uint32Array(this.a.length * 2); b.set(this.a); this.a = b; } this.a[k++] = h[0]; this.a[k++] = h[1]; this.a[k++] = g; this.a[k] = (m << 16 | p) >>> 0; this.n++; }
  save(file) {   // xesh1 bo'yicha tartiblash (ikki o'tishli radiks)
    let from = new Uint32Array(this.n), to = new Uint32Array(this.n); for (let i = 0; i < this.n; i++) from[i] = i;
    for (const sh of [0, 16]) { const c = new Uint32Array(65537); for (let i = 0; i < this.n; i++) c[(this.a[i * REC] >>> sh & 65535) + 1]++; for (let i = 0; i < 65536; i++) c[i + 1] += c[i]; for (let i = 0; i < this.n; i++) { const q = from[i]; to[c[this.a[q * REC] >>> sh & 65535]++] = q; } const t = from; from = to; to = t; }
    const o = new Uint32Array(this.n * REC); for (let i = 0; i < this.n; i++) o.set(this.a.subarray(from[i] * REC, from[i] * REC + REC), i * REC);
    fs.writeFileSync(file + '.tmp', Buffer.from(o.buffer)); fs.renameSync(file + '.tmp', file);
  }
}
// N: navbatdagi to'liq yurish [maydonlar] ni beradi, tugasa null. Bir partiyada takrorlangan holat bir marta yoziladi
function trace(out, g, b, s, next) {
  const seen = new Set(); let p = 0;
  for (; p < 400; p++) {
    const L = R.moves(b, s), m = L.length ? next(L) : null; if (!m) break;
    const h = hash(b, s), k = h[0] + ',' + h[1]; if (!seen.has(k)) { seen.add(k); out.add(h, g, code(m), p); }
    b = m.board; s = -s;
  }
  return p;
}
const byWords = w => { let i = 0; return L => { const t = w[i++]; if (!t) return null; const q = [...t].map(sq); return L.find(m => m.from === q[0] && m.path[m.path.length - 1] === q[q.length - 1] && (q.length < 3 || q.slice(1, -1).every(x => m.path.includes(x)))) || null; }; };
const byHops = H => { let i = 0; return L => { if (i >= H.length) return null; const f = H[i][0] * 8 + H[i][1]; let best = null; for (const m of L) { if (m.from !== f) continue; let c = f, k = 0; for (; k < m.path.length && i + k < H.length; k++) { const h = H[i + k]; if (h[0] * 8 + h[1] !== c || h[2] * 8 + h[3] !== m.path[k]) break; c = m.path[k]; } if (k === m.path.length && (!best || k > best.path.length)) best = m; } if (best) i += best.path.length; return best; }; };
const openWords = o => { const b = START(); for (let i = 0; i + 1 < o.length; i += 2) { const f = sq(o[i]), t = sq(o[i + 1]); b[t] = b[f]; b[f] = 0; } return b; };
const S = {};   // src → { fd, n, idx (siyrak), meta, at }
let NM = null, US = null, DS = null;
const names = () => NM || (NM = JSON.parse(fs.readFileSync(path.join(PART, 'names.json'), 'utf8')));
const lines = () => US || (US = zlib.gunzipSync(fs.readFileSync(path.join(PART, 'games.txt.gz'))).toString('utf8').split('\n'));
const progs = () => DS || (DS = fs.readFileSync(path.join(PART, 'dasturlar.txt'), 'utf8').split('\n').filter(Boolean));
const files = src => [path.join(DIR, src + '.idx'), path.join(DIR, src + '.json')];
function open(src) {
  const [f, j] = files(src); let m; try { m = JSON.parse(fs.readFileSync(j, 'utf8')); } catch (e) { return false; }
  if (m.ver !== VER || !fs.existsSync(f) || fs.statSync(f).size !== m.n * 16) return false;
  const fd = fs.openSync(f, 'r'), idx = new Uint32Array(Math.ceil(m.n / SP)), q = Buffer.alloc(4); for (let i = 0; i < idx.length; i++) { fs.readSync(fd, q, 0, 4, i * SP * 16); idx[i] = q.readUInt32LE(0); }
  if (S[src]) try { fs.closeSync(S[src].fd); } catch (e) {} S[src] = { fd, n: m.n, idx, meta: m.games, count: m.count, tag: m.tag }; CACHE.clear(); REF.clear(); ORD.clear(); return true;
}
function store(src, out, meta, count, tag) { fs.mkdirSync(DIR, { recursive: true }); const [f, j] = files(src); out.save(f); fs.writeFileSync(j + '.tmp', JSON.stringify({ ver: VER, n: out.n, count, tag, games: meta })); fs.renameSync(j + '.tmp', j); open(src); }
async function buildUs() {
  const st = fs.statSync(path.join(PART, 'games.txt.gz')), tag = VER + ':' + st.size; if (open('us') && S.us.tag === tag) return;
  const t = Date.now(), L = lines(), out = new Out(); let c = 0;
  for (let i = 0; i < L.length; i++) { const f = L[i].split('\t'); if (f[6] && f[5] >= 1 && f[5] <= 3) { c++; trace(out, i, f[7] ? openWords(f[7]) : START(), 1, byWords(f[6].trim().split(' '))); } if (i % 200 === 199) await wait(); }
  store('us', out, null, c, tag); console.log('[baza] ustalar:', c, 'partiya,', out.n, 'holat,', ((Date.now() - t) / 1000).toFixed(1) + ' s');
}
// arxiv: Postgres (o'z ulanishi bilan) yoki diskdagi fayllar
async function* archive() {
  const U = process.env.DATABASE_URL;
  if (!U) { const d = process.env.BAZA_ARCHIVE; let L = []; try { L = fs.readdirSync(d).filter(x => /^[a-f0-9]{64}\.json$/.test(x)).sort(); } catch (e) {} for (const x of L) try { const e = JSON.parse(fs.readFileSync(path.join(d, x), 'utf8')); yield [e.key, e.game]; } catch (e) {} return; }
  const { Client } = require('pg'), c = new Client({ connectionString: U, ssl: /@[^/]*\./.test(U) && !/@(localhost|127\.)/.test(U) ? { rejectUnauthorized: false } : false, connectionTimeoutMillis: 10000 }); c.on('error', () => {}); await c.connect();
  try { for (let k = ''; ;) { const r = await c.query('SELECT game_key, game FROM game_archive WHERE game_key > $1 ORDER BY game_key LIMIT 300', [k]); if (!r.rows.length) break; for (const x of r.rows) yield [x.game_key, x.game]; k = r.rows[r.rows.length - 1].game_key; await new Promise(z => setTimeout(z, 20)); } } finally { c.end().catch(() => {}); }
}
const RES = { white: 1, black: 3, draw: 2 };
let busy = false;
async function buildArch() {
  if (busy) return; busy = true;
  try {
    const t = Date.now(), O = { sp: new Out(), dv: new Out() }, M = { sp: [], dv: [] }; let i = 0;
    progs().forEach((l, k) => { const f = l.split('\t'); if (!f[6] || !(f[5] >= 1 && f[5] <= 3)) return; const n = trace(O.dv, M.dv.length, f[7] ? openWords(f[7]) : START(), 1, byWords(f[6].trim().split(' '))); if (n) M.dv.push([k, names().n[f[0]], names().n[f[1]], 0, 0, +f[5], 0, names().t[f[2]] || '']); });
    for await (const [key, g] of archive()) {
      if (++i % 50 === 0) await wait();
      if (!g || (g.kind && g.kind !== 'sh') || !RES[g.win] || !Array.isArray(g.m) || g.m.length < 4) continue;
      if (g.v) continue;   // Checkers — boshqa qoida
      const src = /^bot_/.test(g.wu) || /^bot_/.test(g.bu) ? 'dv' : 'sp'; let b; try { b = g.o ? board32(String(g.o)) : START(); } catch (e) { continue; }
      if (trace(O[src], M[src].length, b, g.f === 'black' ? -1 : 1, byHops(g.m))) M[src].push([key, String(g.w || '?').slice(0, 40), String(g.b || '?').slice(0, 40), Math.round(g.we) || 0, Math.round(g.be) || 0, RES[g.win], g.at || 0, '']);
    }
    for (const s of ['sp', 'dv']) store(s, O[s], M[s], M[s].length, String(t));
    console.log('[baza] o‘yinchilar:', M.sp.length, ', botlar va dvigatellar:', M.dv.length, ',', ((Date.now() - t) / 1000).toFixed(1) + ' s');
  } catch (e) { console.log('[baza] arxiv:', e.message); } finally { busy = false; }
}

// ---------- qidiruv
const CACHE = new Map();
function range(s, h) {
  let lo = 0, hi = s.idx.length; while (lo < hi) { const m = lo + hi >> 1; if (s.idx[m] < h[0]) lo = m + 1; else hi = m; }
  const out = []; let at = Math.max(0, lo - 1) * SP;
  for (; at < s.n; at += SP) {
    const c = Math.min(SP, s.n - at), q = Buffer.alloc(c * 16); fs.readSync(s.fd, q, 0, q.length, at * 16); const a = new Uint32Array(q.buffer, q.byteOffset, c * REC);
    for (let i = 0; i < c; i++) { const k = i * REC; if (a[k] > h[0]) return out; if (a[k] === h[0] && a[k + 1] === h[1]) out.push(a[k + 2], a[k + 3]); }
  }
  return out;
}
const TOP = 30, SORT = ['new', 'old', 'w', 'd', 'l'];
let YR = null, RS = null;
function years() { if (YR) return; const L = lines(); YR = new Uint16Array(L.length); RS = new Uint8Array(L.length); for (let i = 0; i < L.length; i++) { const f = L[i].split('\t', 6); YR[i] = +f[4] || 0; RS[i] = +f[5] || 0; } }
const REF = new Map(), ORD = new Map(), keep = (M, k, v, n) => { M.set(k, v); if (M.size > n) M.delete(M.keys().next().value); return v; };
function refs(src, h) { const k = src + h; return REF.get(k) || keep(REF, k, range(S[src], h), 40); }
// shu holat uchragan hamma partiyalar tartibi: yangi / eski / oq yutgan / durang / qora yutgan
function order(src, h, sort) {
  const k = src + h + sort, hit = ORD.get(k); if (hit) return hit; const E = refs(src, h), want = { w: 1, d: 2, l: 3 }[sort], O = [];
  for (let i = 0; i < E.length; i += 2) if ((!want || resOf(src, E[i]) === want) && (sort !== 'old' || rank(src, E[i]))) O.push(i);
  const q = new Float64Array(O.length); O.forEach((x, i) => { q[i] = rank(src, E[x]); }); const I = Array.from(O.keys()); I.sort(sort === 'old' ? (a, b) => q[a] - q[b] || a - b : (a, b) => q[b] - q[a] || a - b);
  return keep(ORD, k, Uint32Array.from(I, i => O[i]), 40);
}
function list(src, b, s, sort, off) {
  if (!S[src]) return { building: 1, games: [], total: 0 }; if (!SORT.includes(sort)) sort = 'new'; off = Math.max(0, off | 0);
  const h = hash(b, s), E = refs(src, h), O = order(src, h, sort), M = S[src].meta;
  return { total: O.length, off, sort, games: Array.from(O.subarray(off, off + TOP), i => Object.assign(info(src, E[i]), { at: undefined, d: M ? M[E[i]][6] : undefined, p: E[i + 1] & 65535, m: E[i + 1] >>> 16 })) };
}
function info(src, i) {
  if (src === 'us') { const f = lines()[i].split('\t'), N = names(); return { id: i, w: N.n[f[0]] || '?', b: N.n[f[1]] || '?', r: +f[5], t: [N.t[f[2]], N.s[f[3]]].filter(Boolean).join(' · '), y: +f[4] || 0 }; }
  const m = S[src].meta[i]; return typeof m[0] === 'number' ? { id: 'd' + m[0], w: m[1], b: m[2], r: m[5], t: m[7], y: 0 } : { key: m[0], w: m[1], b: m[2], we: m[3] || undefined, be: m[4] || undefined, r: m[5], at: m[6] };
}
const resOf = (src, i) => src === 'us' ? (years(), RS[i]) : S[src].meta[i][5];
const rank = (src, i) => src === 'us' ? (years(), YR[i]) : S[src].meta[i][6] || 0;   // yil yoki o'ynalgan vaqt
function pos(src, b, s) {
  const x = S[src]; if (!x) return { building: 1, rows: [], games: [] };
  const h = hash(b, s), key = src + h, hit = CACHE.get(key); if (hit) return hit;
  const L = R.moves(b, s), E = refs(src, h), M = new Map();
  for (let i = 0; i < E.length; i += 2) {
    const g = E[i], c = E[i + 1] >>> 16, r = resOf(src, g), v = M.get(c) || [0, 0, 0]; v[r - 1]++; M.set(c, v);
  }
  const rows = []; for (const [c, v] of M) { const f = c >> 6, t = c & 63, m = L.find(q => q.from === f && q.path[q.path.length - 1] === t); if (m) rows.push({ id: f + '-' + t, from: f, to: t, w: v[0], d: v[1], l: v[2], n: v[0] + v[1] + v[2], b: m.board, cap: m.caps.length }); }
  rows.sort((a, z) => z.n - a.n);
  const out = { rows, total: E.length / 2, all: x.count, games: list(src, b, s, 'new', 0).games };
  CACHE.set(key, out); if (CACHE.size > 1500) CACHE.delete(CACHE.keys().next().value); return out;
}
const rc = i => ({ r: i >> 3, c: i & 7 });
function game(id) {   // ustalar (raqam) va dasturlar ('d5'): tahlil taxtasi uchun yurishlar
  const d = /^d\d+$/.test(String(id)), l = d ? progs()[+String(id).slice(1)] : lines()[+id]; if (!l) return { error: 'topilmadi' };
  const f = l.split('\t'), N = names(), s0 = f[7] ? openWords(f[7]) : START(), nx = byWords((f[6] || '').trim().split(' ')), moves = []; let b = s0, s = 1;
  for (let p = 0; p < 400; p++) { const L = R.moves(b, s), m = L.length ? nx(L) : null; if (!m) break; let c = m.from; m.path.forEach((t, k) => { moves.push({ from: rc(c), to: rc(t), captures: m.caps.length ? [rc(m.caps[k])] : [] }); c = t; }); b = m.board; s = -s; }
  return { white: N.n[f[0]] || '?', black: N.n[f[1]] || '?', winner: { 1: 'white', 3: 'black' }[f[5]] || 'draw', info: [N.t[f[2]], N.s[f[3]], f[4] > 0 ? f[4] : ''].filter(Boolean).join(' · '), start: f[7] ? s0.filter((_, i) => ((i >> 3) + (i & 7)) % 2).map(p => ({ 1: 'w', 2: 'W', '-1': 'b', '-2': 'B' }[p] || '.')).join('') : undefined, moves };
}
function http(u) { let out; require('./bazaserver').handle({}, {}, new URL(u, 'http://x'), (r, c, x) => { out = { c, x }; }); return out || { c: 404, x: { error: 'topilmadi' } }; }
module.exports = { hash, pos, list, game, http, buildUs, buildArch, open, S, _t: { START, board32, range } };

if (require.main === module) {
  process.on('message', q => { let r; try { r = q.op === 'pos' ? pos(q.src, q.b, q.s) : q.op === 'list' ? list(q.src, q.b, q.s, q.sort, q.off) : q.op === 'game' ? game(q.id) : q.op === 'http' ? http(q.url) : q.op === 'arch' ? (buildArch(), {}) : { error: 'op' }; } catch (e) { r = { error: e.message }; } process.send({ id: q.id0, r }); });
  process.on('disconnect', () => process.exit());
  open('sp'); open('dv');
  buildUs().catch(e => console.log('[baza] ustalar:', e.message)).then(() => buildArch());
}
