'use strict';
// ratingx.js — 📊 Reyting oynasining qo'shimcha bo'limlari:
//   clubs — klublar (f=reg bo'lsa viloyatlar), rich — eng ko'p tanga, most — eng ko'p o'yin (f=month — shu oy), art — eng ko'p ovoz olgan o'yinlar
const store = require('./store.js');
const CATS = ['clubs', 'rich', 'most', 'art'];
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
  if (cat !== 'art') return out(res, 200, people(cat, f, uid, h.isHidden));
  artList().then(list => out(res, 200, { cat, f, list, total: list.length, me: null }))
    .catch(e => { console.log('[reyting] chiroyli o‘yinlar:', e.message); out(res, 503, { error: 'unavailable' }); });
}
module.exports = { CATS, send, people };
