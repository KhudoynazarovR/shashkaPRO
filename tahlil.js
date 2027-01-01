'use strict';
// tahlil.js — hammaning «Tahlil» taxtasi uchun haqiqiy Dragon bahosi: POST /api/ai/tahlil {board, side, time, plies, n} → {ev, best, depth, nodes, lines: [{ev, d, pv, end}], eng}.
// {more: [[yo'l], …], plies} — bitta variantni uzaytirish. end: 'd' durang, 'w'/'b' — oq/qora yutadi (baza isboti), 'r' — takror. Taxta bosqichma-bosqich so'raydi (0.3 → 1 → 3 → 6 s, «Chuqurroq» 10 s);
// uzoq hisob ketayotganda boshqa so'rov kelsa u to'xtatiladi (cut: 1, keshga yozilmaydi), taxta keyinroq qayta so'raydi.
// Baho — oq nuqtai nazaridan (1.0 = bitta dona, ±9.9 = yutuq). So'rovlar navbat bilan bittadan hisoblanadi, bir odamda ko'pi bilan 3 ta kutadi.
// Dragon tayyor bo'lmasa — eski dvigatel (posdb.js multipv), javobda eng: 'KestoG'. O'chirish: TAHLIL_DRAGON=0
const R = require('./kkrules');
const T = { user: 3, queue: 40, max: 10, prem: 10, cache: 4000, long: 1.5 };
const C = new Map(), W = new Map(), Q = []; let cur = false;
let V = null, E = null; const review = () => V || (V = require('./dragonreview')), engine = () => E || (E = require('./dragonai'));
const on = () => { try { return process.env.TAHLIL_DRAGON !== '0' && !!engine().isReady(); } catch (e) { return false; } };
const okB = b => Array.isArray(b) && b.length === 64 && b.every(v => Number.isInteger(v) && v >= -2 && v <= 2);
const num = (v, d, a, b) => { v = Number(v); return Math.max(a, Math.min(b, Number.isFinite(v) ? v : d)); };
function next() {
  if (cur || !Q.length) return; let i = 0; for (let k = 1; k < Q.length; k++) if (Q[k].t < T.long && Q[i].t >= T.long) i = k;   // qisqa so'rov uzog'idan oldin
  const q = cur = Q.splice(i, 1)[0]; if (Q.length && q.t >= T.long) q.cut = true;
  Promise.resolve().then(() => q.run(() => !!q.cut)).then(q.ok, q.no).then(() => { cur = false; next(); });
}
const add = (run, t) => new Promise((ok, no) => {
  Q.push({ run, ok, no, t }); if (cur && cur.t >= T.long && !cur.cut) { cur.cut = true; try { engine().anStop(); } catch (e) {} } next();
});
function old(b, s, o) {
  return new Promise((ok, no) => require('./posdb').multipv(b, s, r => {
    const L = r && r.lines; if (!L || !L.length || !L[0].pv.length) return no(Error('Dvigatel javob bermadi'));
    const p = L[0].pv[0]; ok({ ev: L[0].ev, best: { from: p.path[0], to: p.path[p.path.length - 1], caps: p.caps }, depth: null, lines: L, eng: 'KestoG' });
  }, { t: Math.min(2, o.time), n: o.n, pl: Math.min(12, o.plies || 4) }));
}
// bitta yurish qolgan (majburiy) holatda dvigatel o'ylamaydi — majburiy yurishlardan keyingi holat baholanadi
async function one(b, s, o, cut) {
  const F = []; let L = R.moves(b, s);
  while (L.length === 1 && F.length < 12) { const m = L[0]; F.push({ path: [m.from, ...m.path], caps: m.caps.length }); b = m.board; s = -s; L = R.moves(b, s); }
  const r = await review().pos({ board: b, side: s, time: o.time, plies: Math.max(0, o.plies - F.length), n: F.length ? 1 : o.n }, cut);
  if (!F.length) return r;
  const p = F[0].path; return Object.assign({}, r, { best: { from: p[0], to: p[p.length - 1], caps: F[0].caps }, lines: o.plies ? [Object.assign({}, r.lines && r.lines[0], { ev: r.ev, pv: F.concat((r.lines && r.lines[0].pv) || []) }, r.over ? { end: r.ev > 0 ? 'w' : 'b' } : {})] : undefined, over: undefined, total: 1 });
}
function kitob(b, s) { try { const q = require('./kestoai').peek(b, s), k = q.book; return k ? { from: k.from, to: k.to } : null; } catch (e) { return null; } }
async function analyze(uid, j, prem) {
  const b = j.board, s = j.side === -1 ? -1 : 1; if (!okB(b)) throw Object.assign(Error('Pozitsiya noto‘g‘ri'), { code: 400 });
  const o = { time: num(j.time, 1, 0.1, prem ? T.prem : T.max), plies: Math.round(num(j.plies, 0, 0, 40)), n: Math.round(num(j.n, 1, 1, 7)) }, mo = Array.isArray(j.more) ? j.more.slice(0, 40).map(p => Array.isArray(p) ? p.slice(0, 14).map(Number) : []) : null;
  const key = b.join('') + s + '|' + o.time + '|' + o.plies + '|' + o.n + (mo ? '|' + mo.join('/') : ''), hit = C.get(key); if (hit) return hit;
  const w = W.get(uid) || 0; if (w >= T.user || Q.length >= T.queue) throw Object.assign(Error('busy'), { code: 429 });
  W.set(uid, w + 1);
  try {
    const dg = on(); if (mo) { if (!dg) throw Error('Dragon tayyor emas'); const r = await add(cut => review().more({ board: b, side: s, more: mo, plies: o.plies }, cut), 1); C.set(key, r); return r; }
    const r = dg ? await add(cut => one(b, s, o, cut), o.time) : await old(b, s, o), out = dg ? Object.assign({ eng: 'Dragon', bk: kitob(b, s) }, r) : r;
    if (dg && !r.cut) { C.set(key, out); if (C.size > T.cache) C.delete(C.keys().next().value); }
    return out;
  } finally { const k = W.get(uid) - 1; if (k > 0) W.set(uid, k); else W.delete(uid); }
}
function handle(req, res, p, h) {
  if (p !== '/api/ai/tahlil') return false;
  if (req.method !== 'POST') { h.send(res, 405, { error: 'method' }); return true; }
  const t = h.verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN); if (!t) { h.send(res, 401, { error: 'auth' }); return true; }
  h.readBody(req, 6000, body => {
    let j = {}; try { j = JSON.parse(body) || {}; } catch (e) {}
    let prem = false; try { prem = require('./mod').isAdmin(t.id) || require('./premium').isPrem(require('./store').users()[String(t.id)]); } catch (e) {}
    analyze(String(t.id), j, prem).then(r => h.send(res, 200, r), e => h.send(res, e.code || 503, { error: e.message }));
  });
  return true;
}
module.exports = { handle, analyze, _t: { T, C, W, Q, set(v, e) { V = v; E = e; } } };
