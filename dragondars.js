'use strict';
// dragondars.js — Dragon mag'lubiyatdan o'rganadi: yutqazilgan Lidraughts o'yinidagi o'z yurishlarini chuqur tahlil qilib, o'yinni boy bergan yurishni topadi
// va to'g'risini eslab qoladi (dragonpath.js DARS, hamma raqibga). Match, turnir yoki odamlar o'yini ketayotganda kutadi. Xotira kv `dgdars`.
const KR = require('./kkrules'), DP = require('./dragonpath');
const T = { quick: Number(process.env.DARS_QUICK || 3), deep: Number(process.env.DARS_DEEP || 20), tick: Number(process.env.DARS_TICK || 15000), idle: 3e5 };   // soniya, soniya, ms
const HOLD = -90, LOSS = 50, BACK = 8, MAXP = 40;   // baho Dragon tomonidan, 200 = dona: ushlab turiladigan holat, xato farqi, orqaga qadam, eski o'yinlar
let Q = [], DONE = new Set(), loaded = false, busy = false, saveT = null, timer = null, now = null;
const store = () => require('./store.js'), off = () => process.env.DRAGON_DARS === '0';
function save() { clearTimeout(saveT); saveT = setTimeout(() => { store().kvSet('dgdars', { L: [...DP._t.DARS].filter(x => !/^mashq/.test(x[1][4] || '')), Q, D: [...DONE].slice(-1500) }).catch(() => {}); }, 300); if (saveT.unref) saveT.unref(); }
function yoz(k, x) { DP._t.DARS.set(k, x); DP._t.MASHQ.delete(k); }   // saboq ishlatilmaydigan eski mashq yo'lini almashtiradi
async function load() {
  if (loaded) return true; const S = store(); if (S.isReady && !S.isReady()) return false;
  let v; try { v = await S.kvGet('dgdars'); } catch (e) { return false; }   // o'qilmasa — bo'sh xotira ustiga yozilmaydi
  if (loaded) return true; loaded = true;
  if (v) { for (const [k, x] of v.L || []) if (!DP.darsOf(k)) yoz(k, x); for (const d of v.D || []) DONE.add(d); Q = (v.Q || []).filter(x => !Q.some(y => y.id === x.id)).concat(Q); }
  return true;
}
function add(id, all, old) {   // all: Dragonning tanlovlari [[holat, yurish], ...]
  if (off() || !all || !all.length || DONE.has(id) || Q.some(x => x.id === id)) return false;
  const x = { id: String(id), all: all.map(a => [a[0], a[1]]) }; if (old) Q.push(x); else Q.unshift(x);
  if (loaded) save(); kick(); return true;
}
async function past(list) {   // arxivdagi eski mag'lubiyatlar, yangisidan boshlab
  if (off()) return; for (let i = 0; i < 40 && !(await load()); i++) await new Promise(r => { const t = setTimeout(r, 3000); if (t.unref) t.unref(); });
  if (!loaded) return; let n = 0;
  for (const g of list.slice().sort((x, y) => (y.at || 0) - (x.at || 0))) {
    const w = g.w === 'DragonBOT', b = g.b === 'DragonBOT'; if (w === b || !/^ld_/.test(String(g.id)) || !Array.isArray(g.m) || g.win !== (w ? 'black' : 'white')) continue;
    if (n >= MAXP) break; if (add(g.id, DP.traceOf(g.m, w ? 1 : -1, true, g.o, g.f), true)) n++;
  }
}
const free = () => { try { const m = require('./ldmatch.js').view().m, g = m && m.games || []; if (require('./lidraughts.js').playing() || (m && m.on && Date.now() - Math.max(m.at || 0, g.length ? g[g.length - 1].at : 0) < T.idle)) return false; } catch (e) {} try { if ((global.__tRunning && global.__tRunning()) || (global.__liveGames && global.__liveGames())) return false; } catch (e) {} return require('./dragonai').isReady(); };
async function ask(b, s, secs) {   // → { id, v }: eng yaxshi yurish va Dragon (s) tomonidan baho
  for (let i = 0; i < 400; i++) {
    while (!free()) await new Promise(r => { const t = setTimeout(r, T.tick); if (t.unref) t.unref(); });
    const r = await new Promise(z => require('./dragonai').deepMove({ board: b, side: s, time: secs }, z));
    if (r && !r.error) { const m = KR.moves(b, s).find(m => m.from === r.from && m.path.join() === r.path.join()); return m && Number.isFinite(r.ev) ? { id: DP._t.idOf(m), v: r.ev * s } : null; }
    if (!r || !/busy|notready|spawn/.test(r.error)) return null; await new Promise(z => setTimeout(z, 1000));
  }
  return null;
}
async function review(all, A = ask) {   // → { k, good, v, bad, was } yoki null (tahlil xatoni topmadi)
  const P = all.map(([k, id]) => ({ k, id, b: [...k.slice(0, 64)].map(v => v - 2), s: k[64] === 'w' ? 1 : -1 })); let hi = -1, low = 0;
  for (let i = 0; i < P.length && low < 4; i++) { const r = await A(P[i].b, P[i].s, T.quick); if (!r) continue; if (r.v >= HOLD) { hi = i; low = 0; } else low++; }   // to'rt marta ketma-ket yomon — o'yin boy berilgan
  for (let i = hi; i >= 0 && i > hi - BACK; i--) {   // shu joydan orqaga: qaysi yurishdan yaxshirog'i bor edi
    const p = P[i], r = await A(p.b, p.s, T.deep); if (!r || r.v < HOLD || r.id === p.id) continue;
    const g = m => KR.moves(p.b, p.s).find(x => DP._t.idOf(x) === m), val = async m => { const x = g(m), n = x && KR.moves(x.board, -p.s); if (!x) return null; if (!n.length) return 1e6; const q = await A(x.board, -p.s, T.deep); return q && -q.v; };
    const good = await val(r.id), bad = await val(p.id); if (good == null || bad == null) continue;
    if (good >= HOLD && good - bad >= LOSS) return { k: p.k, good: r.id, v: Math.round(good), bad: p.id, was: Math.round(bad) };
  }
  return null;
}
async function tick() {
  if (busy || off() || !(await load()) || busy || !Q.length || !free()) return; busy = true;
  const x = Q[0]; now = x.id;
  try {
    const r = await review(x.all); if (r && !/^mashq/.test((DP.darsOf(r.k) || [])[4] || '')) yoz(r.k, [r.good, r.v, r.bad, r.was, x.id]);
    console.log('[dragondars]', x.id, r ? r.bad + ' (' + r.was + ') → ' + r.good + ' (' + r.v + ')' : 'xato topilmadi');
  } catch (e) { console.log('[dragondars]', x.id, e.message); }
  DONE.add(x.id); Q = Q.filter(y => y.id !== x.id); now = null; busy = false; save();
}
function kick() { if (timer) return; timer = setInterval(tick, T.tick); if (timer.unref) timer.unref(); }
const stat = () => ({ saboq: DP._t.DARS.size - DP._t.MASHQ.size, mashq: DP._t.MASHQ.size, navbat: Q.length, tekshirildi: DONE.size });
if (!off()) { const t = setTimeout(() => { load().then(() => { if (Q.length) kick(); }); }, 20000); if (t.unref) t.unref(); }
module.exports = { add, past, review, stat, load, _t: { T, free, tick, get Q() { return Q; }, DONE } };
