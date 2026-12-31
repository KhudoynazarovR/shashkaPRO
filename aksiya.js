'use strict';
// aksiya.js — «Do‘st olib keling» aksiyasi (2027-yil 14-yanvar 23:59 gacha, Toshkent vaqti). Mijoz: aksiyaview.js.
// Yangi odam havola bilan kirsa taklif qilganga tanga (ref.js join), hisob va reyting: store.db.aks.c[uid] = { n, at, s: olgan tangasi }.
// Miqdor, shart va muddatni admin «Aksiya va reklama» panelida belgilaydi (reklama.js): store.db.aks.cfg = { coin, shart, end, at }; belgilanmagan bo'lsa 100 tanga, 14-yanvargacha.
// Kim kimni olib kelgani: yangi o'yinchining o'zida u.refBy + u.refAk (vaqt). Umumiy chatga xabar 1 daqiqada bittadan ko'p emas, ko'p bo'lsa jamlanadi.
// Tugagach admin birinchi 10 kishini ko'rib, ularga DragonBOT'ni ochadi (store.db.aks.dragon). O'chirish: AKSIYA_OFF=1
const store = require('./store.js');
const END = Date.UTC(2027, 0, 14, 19), COIN = 100, TOP = 10, SHOW = 3 * 86400e3, GAP = 60e3, FAST = 20;
const RANKS = [['Askar', 100], ['Serjant', 300], ['Leytenant', 500], ['Kapitan', 1000], ['Mayor', 2000], ['Polkovnik', 5000], ['General', 10000]];
let now = () => Date.now(), say = t => { try { require('./pchat.js').say(t); } catch (e) { console.log('[aksiya] chat:', e.message); } };
let dm = (id, text) => { try { const r = require('./gcard.js').tg('sendMessage', { chat_id: String(id), text }); if (r && r.catch) r.catch(() => {}); } catch (e) {} };
const A = () => store.db.aks || (store.db.aks = { c: {} }), users = () => store.users();
const admins = () => (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
const hidden = id => { try { return require('./economy.js').isHidden(String(id)); } catch (e) { return false; } };
const cfg = () => (store.db.aks && store.db.aks.cfg) || {};
const end = () => cfg().end || END, coin = () => cfg().coin || COIN;
const hoz = () => cfg().shart ? Math.min(COIN, coin()) : coin();   // darhol beriladigan qismi; qolgani do'st odam bilan birinchi o'yinini o'ynaganda
const on = () => process.env.AKSIYA_OFF !== '1' && now() < end();
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const kun = t => { const d = new Date(t - 1 + 5 * 36e5); return d.getUTCDate() + '-' + OY[d.getUTCMonth()]; };
const olgan = id => { const x = A().c[String(id)]; return x ? (x.s === undefined ? x.n * COIN : x.s) : 0; };
function pul(id, n) { const x = A().c[String(id)]; if (x) x.s = olgan(id) + n; }
const rankOf = n => { let r = -1; RANKS.forEach((x, i) => { if (n >= x[1]) r = i; }); return r; };
const count = id => ((A().c[String(id)] || {}).n) || 0;
const rank = id => { const a = store.db.aks; if (!a) return ''; const r = rankOf(count(id)); return r < 0 ? '' : RANKS[r][0]; };
// Ism chatga chiqadi: havola va @ bo'lib qolmasin, yomon so'z o'tmasin
function name(id) {
  let s = String((users()[String(id)] || {}).name || '').replace(/[@/\\:.<>\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
  try { if (s && require('./pchat.js').badWords(s)) s = ''; } catch (e) {}
  return s || 'O‘yinchi';
}

// ---------- chat xabarlari: birinchisi darhol, keyingilari 1 daqiqada jamlanib
let Q = [], last = 0, timer = null;
function flush() {
  timer = null; if (!Q.length) return; last = now();
  const by = new Map(), sum = new Map(), out = []; for (const q of Q) { if (!by.has(q.by)) by.set(q.by, []); by.get(q.by).push(q.uid); sum.set(q.by, (sum.get(q.by) || 0) + q.n); } Q = [];
  for (const [b, L] of [...by].slice(0, 8)) {
    const n = name(b);
    if (L.length === 1) out.push(n + ' taklifi bilan ' + name(L[0]) + ' keldi. ' + n + ' ' + sum.get(b) + ' tanga oldi.');
    else out.push(n + ' taklifi bilan ' + L.length + ' ta odam keldi: ' + L.slice(0, 3).map(name).join(', ') + (L.length > 3 ? ' va yana ' + (L.length - 3) + ' kishi' : '') + '. ' + n + ' ' + sum.get(b) + ' tanga oldi.');
  }
  if (by.size > 8) out.push('Yana ' + (by.size - 8) + ' kishi do‘st olib keldi.');
  say(out.join('\n'));
}
function tell(by, uid) {
  if (hidden(by) || hidden(uid)) return;
  Q.push({ by, uid, n: hoz() }); if (timer) return;
  const w = Math.max(0, last + GAP - now()); if (!w) return flush();
  timer = setTimeout(flush, w); if (timer.unref) timer.unref();
}

// ---------- ref.js join: yangi odam keldi (tanga ref.js da beriladi)
const fast = new Map();
function joined(by, uid) {
  if (!on()) return false;
  by = String(by); uid = String(uid);
  const c = A().c, x = c[by] || (c[by] = { n: 0, at: 0 }), old = rankOf(x.n), u = users()[uid], t = now();
  if (x.s === undefined) x.s = x.n * COIN;
  x.n++; x.at = t; x.s += hoz(); if (u) { u.refAk = t; if (coin() > hoz()) u.refQ = coin() - hoz(); }
  store.save(); tell(by, uid);
  const r = rankOf(x.n);
  if (r > old) { if (!hidden(by)) say(name(by) + ' ' + x.n + ' ta odam olib keldi va ' + RANKS[r][0] + ' bo‘ldi.'); dm(by, 'Tabriklaymiz! Siz ' + x.n + ' ta odam olib keldingiz. Yangi unvoningiz: ' + RANKS[r][0]); }
  const f = (fast.get(by) || []).filter(z => t - z < 3600e3); f.push(t); fast.set(by, f);
  if (f.length === FAST) admins().forEach(a => dm(a, 'Aksiya: ' + name(by) + ' (ID ' + by + ') 1 soatda ' + FAST + ' ta yangi odam olib keldi. Soxta hisoblar emasligini tekshiring.'));
  return true;
}

function list() { return Object.entries(A().c).filter(([id, x]) => x.n > 0 && users()[id] && !hidden(id)).sort((a, b) => b[1].n - a[1].n || a[1].at - b[1].at); }
const dragon = id => { const a = store.db.aks; return !!(a && a.dragon && a.dragon[String(id)]); };
const row = ([id, x]) => ({ id, n: x.n, nm: name(id), av: store.avOf(users()[id]) ? 1 : 0, r: rankOf(x.n) });
function view(id) {
  const L = list(), i = L.findIndex(x => x[0] === id), n = count(id), a = A();
  return { on: on(), show: process.env.AKSIYA_OFF !== '1' && now() < end() + SHOW, end: end(), kun: kun(end()), now: now(), coin: coin(), hoz: hoz(), dr: !a.dragon, ranks: RANKS, dragonTop: TOP, total: L.length, top: L.slice(0, 100).map(row),
    me: { id, n, place: i + 1, coins: olgan(id), r: rankOf(n), nm: name(id), av: store.avOf(users()[id] || {}) ? 1 : 0 }, dragon: dragon(id), ...(admins().includes(id) ? { adm: 1, opened: !!a.dragon } : {}) };
}
function brought(id) {
  if (hidden(id)) return { n: 0, list: [] };
  const L = Object.entries(users()).filter(([, u]) => u && u.refAk && u.refBy === id).sort((a, b) => b[1].refAk - a[1].refAk);
  return { id, nm: name(id), n: count(id), list: L.slice(0, 200).map(([k, u]) => ({ id: k, nm: hidden(k) ? 'O‘yinchi' : name(k), av: !hidden(k) && store.avOf(u) ? 1 : 0, t: u.refAk })) };
}
function http(req, res, url, h) {
  const t = h.verifyInitData((req.headers || {})['x-init-data'] || '', process.env.BOT_TOKEN);
  if (!t) { h.send(res, 401, { error: 'auth' }); return true; }
  const id = String(t.id);
  if (url.pathname === '/api/aksiya/dragon' && req.method === 'POST') {
    if (!admins().includes(id)) { h.send(res, 403, { error: 'Faqat admin' }); return true; }
    if (now() < end()) { h.send(res, 400, { error: 'Aksiya hali tugamagan' }); return true; }
    const a = A(); if (!a.dragon) { a.dragon = {}; list().slice(0, TOP).forEach(([k]) => { a.dragon[k] = 1; dm(k, 'Tabriklaymiz! Siz eng ko‘p odam olib kelganlar qatoridasiz. DragonBOT siz uchun ochildi: ilovada «Botlar» bo‘limiga kiring.'); }); store.save(); }
    h.send(res, 200, view(id)); return true;
  }
  const w = url.searchParams.get('who');
  h.send(res, 200, w ? brought(String(w).replace(/\D/g, '').slice(0, 20)) : view(id)); return true;
}
module.exports = { on, joined, count, rank, dragon, http, RANKS, END, COIN, end, coin, hoz, kun, pul, _t: { set(o) { if (o.now) now = o.now; if (o.say) say = o.say; if (o.dm) dm = o.dm; Q = []; last = 0; fast.clear(); if (timer) clearTimeout(timer); timer = null; }, flush, list, view } };
