'use strict';
// ratingx.js — 📊 Reyting oynasining qo'shimcha bo'limlari:
//   liga — 100 ta unvon bo'yicha TOP-100 (f=week — haftalik XP, o'z ligasi),
//   clubs — klublar (f=reg bo'lsa viloyatlar), rich — eng ko'p tanga, most — eng ko'p o'yin (f=month — shu oy), art — eng ko'p ovoz olgan o'yinlar
const store = require('./store.js');
const CATS = ['liga', 'clubs', 'rich', 'most', 'art'];
const month = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 7);

function people(cat, f, uid, isHidden) {
  const m = month(), rows = [];
  const val = cat === 'rich' ? u => u.diamonds || 0
    : f === 'month' ? u => (u.mon && u.mon.m === m ? u.mon.g || 0 : 0)
    : u => u.games || 0;
  for (const [id, u] of Object.entries(store.users())) {
    if (!u || !/^\d+$/.test(id) || u.banned || (id !== uid && isHidden(id, u))) continue;
    const r = val(u); if (!(r > 0)) continue;
    rows.push({ id, u, r });
  }
  rows.sort((a, b) => b.r - a.r || a.id.localeCompare(b.id));
  const mi = rows.findIndex(x => x.id === uid), me = store.users()[uid] || {};
  return {
    cat, f, total: rows.length,
    list: rows.slice(0, 100).map(({ id, u, r }) => ({ id, name: u.name || 'O‘yinchi', r, n: u.games || 0, w: u.wins || 0, hasAv: !!store.avOf(u), premium: !!store.isPremium(u) })),
    me: { pos: mi < 0 ? null : mi + 1, r: mi < 0 ? 0 : rows[mi].r, gap: mi > 0 ? rows[mi - 1].r - rows[mi].r : 0, hasAv: !!store.avOf(me), name: me.name || '' }
  };
}

// 🏆 unvonlar: g'alabalar soni bo'yicha
function liga(f, uid, isHidden) {
  const L = require('./levels.js'), us = store.users(), mine = L.view(uid), lvl = u => L.one(L.levelOf((u.lv && u.lv.w) || 0));
  if (f === 'week') {
    const W = require('./leagues.js')._t.view(uid); if (W.error) return { cat: 'liga', f, list: [], total: 0, me: null };
    const t = W.table, row = r => { const u = us[r.av] || {}; return { id: r.av, name: r.name, r: r.xp, p: r.p, z: t.up && r.p <= t.up ? 'u' : t.dn && r.p > t.n - t.dn && r.xp > 0 ? 'd' : '', hasAv: !!store.avOf(u), premium: !!store.isPremium(u) }; };
    const m = t.rows.find(r => r.me);
    return { cat: 'liga', f, week: { name: W.tiers[W.tier].n, ic: W.tiers[W.tier].ic, ends: W.ends, up: t.up, dn: t.dn, prize: W.prize }, total: t.n, list: t.rows.filter(r => r.p <= 100 && r.xp > 0).map(row), me: m ? { pos: m.xp > 0 ? m.p : null, r: m.xp, gap: 0, hasAv: !!store.avOf(us[uid] || {}) } : null };
  }
  L.migrate();
  const rows = Object.entries(us).filter(([id, u]) => u && /^\d+$/.test(id) && !u.banned && u.lv && u.lv.w > 0 && (id === uid || !isHidden(id, u))).sort((a, b) => b[1].lv.w - a[1].lv.w || a[0].localeCompare(b[0]));
  const mi = rows.findIndex(x => x[0] === uid);
  return { cat: 'liga', f, lv: mine, levels: L.all(), total: rows.length,
    list: rows.slice(0, 100).map(([id, u]) => { const v = lvl(u); return { id, name: u.name || 'O‘yinchi', r: u.lv.w, lv: v.n, ln: v.name, hasAv: !!store.avOf(u), premium: !!store.isPremium(u) }; }),
    me: { pos: mi < 0 ? null : mi + 1, r: mine.w, gap: mi > 0 ? rows[mi - 1][1].lv.w - mine.w : 0, hasAv: !!store.avOf(us[uid] || {}) } };
}

let art = null;   // o'yinlar arxivdan o'qiladi — ro'yxat 1 daqiqa saqlanadi
function artList() {
  if (!art || Date.now() - art.t > 60000) {
    const p = require('./weeklysrv.js').topGames('');
    art = { t: Date.now(), p };
    p.catch(() => { if (art && art.p === p) art = null; });
  }
  return art.p;
}

function send(res, out, cat, f, uid, h) {
  if (cat === 'clubs') return out(res, 200, Object.assign({ cat, f }, require('./clubs.js').board(uid, f === 'reg')));
  if (cat === 'liga') return out(res, 200, liga(f, uid, h.isHidden));
  if (cat !== 'art') return out(res, 200, people(cat, f, uid, h.isHidden));
  artList().then(list => out(res, 200, { cat, f, list, total: list.length, me: null }))
    .catch(e => { console.log('[reyting] chiroyli o‘yinlar:', e.message); out(res, 503, { error: 'unavailable' }); });
}
module.exports = { CATS, send, people, liga };
