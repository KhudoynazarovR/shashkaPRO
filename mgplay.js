'use strict';
// mgplay.js — 🎮 Mini o'yinlar markazi: 🧠 Xotira, 🏁 Ugolki, ⭕ Gomoku, ⚪ Go 9×9.
// • Reyting: har o'yinning o'z Glicko-2 reytingi (1500 dan, glicko.js bilan bir xil usul). Do'st bilan onlayn o'yinlar yoziladi
//   (bot bilan — yo'q). Yozilmaydi: kelmaganlik, juda qisqa o'yin, Xotiradan tashqari bir raqib bilan kuniga PAIR_DAY dan ortig'i (kelishib reyting yig'masin).
// • «O‘ynash»: o'yin + vaqt bo'yicha navbat — mos raqib bo'lsa ikkalasiga xona ochiladi (mgGo). «Kutayotganlar» — navbatdagilar.
// • «⚔ Chaqirish»: onlayn o'yinchiga taklif — ilovada oyna va Telegramda bot xabari (Qabul / Rad), INV_MS ichida.
// Xabarlar (WebSocket, zal ulanishi orqali, c.lb): mgInfo, mgQueue, mgJoinQ, mgCancel, mgInvite, mgInvCancel, mgAccept, mgDecline.
const crypto = require('crypto');
const store = require('./store.js');
const GL = require('./glicko.js');

const GAMES = {
  mm: { t: 'Xotira', ic: '🧠', tcs: ['30', '2+2', '3+2', '5+3'], def: '30', min: 4, szs: ['4x6', '6x6'] },   // '30' — har yurishga 30 s; 2+2 / 3+2 / 5+3 — har o'yinchining o'z soati
  ug: { t: 'Ugolki', ic: '🏁', tcs: ['3+2', '5+3', '10+0'], def: '3+2', min: 10 },
  gomoku: { t: 'Gomoku', ic: '⭕', tcs: ['1+1', '3+2', '5+3'], def: '3+2', min: 6 },
  go: { t: 'Go 9×9', ic: '⚪', tcs: ['3+2', '5+3', '10+5'], def: '5+3', min: 10 }
};
const PAIR_DAY = 3;           // bir raqib bilan kuniga reytingli o'yinlar
const INV_MS = 60e3;          // taklif amal qilish vaqti
const Q_MS = 5 * 60e3;        // navbatda kutish
const NOSHOW_MS = 30e3;       // xona ochilgach kirmagan — texnik mag'lubiyat (xona modulida)
const Q = new Map();          // uid -> { uid, name, g, tc, at, c }
const INV = new Map();        // id -> taklif

const tday = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const isTg = uid => /^\d+$/.test(String(uid || ''));
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function send(c, o) { try { if (c && c.ws && c.ws.readyState === 1) c.ws.send(JSON.stringify(o)); } catch (e) {} }
function pushUid(uid, o) { try { return (global.spLobby && global.spLobby.pushUid(String(uid), o)) || 0; } catch (e) { return 0; } }
function TG(method, params) { try { return require('./gcard.js').tg(method, params); } catch (e) { return Promise.resolve(null); } }
function appLink(sp) { return 'https://t.me/' + (process.env.BOT_USERNAME || 'DraughtsPRObot') + '/' + (process.env.APP_NAME || 'play') + '?startapp=' + sp; }
function startParam(g, code) { return g === 'mm' ? 'mm_' + code : g === 'ug' ? 'ug_' + code : 'du_' + g + '_' + code; }
function nameOf(uid) { const u = store.users()[String(uid)]; return u ? String(u.name || 'O‘yinchi').slice(0, 20) : 'O‘yinchi'; }
function tcOf(g, v) { return GAMES[g].tcs.includes(String(v)) ? String(v) : GAMES[g].def; }
function szOf(g, v) { const L = GAMES[g] && GAMES[g].szs; return L ? (L.includes(String(v)) ? String(v) : L[0]) : ''; }
function lbl(g, tc, sz) { return g === 'mm' ? String(sz || '4x6').replace('x', '×') + ' · ' + (tc === '30' ? '30 s' : tc) : tc; }   // «4×6 · 30 s» / «3+2»

// ---------------- ⭐ reyting
function T(g) { const d = store.db; if (!d.mgr) d.mgr = {}; return d.mgr[g] || (d.mgr[g] = {}); }
function rec(g, uid) { const t = T(g); return t[uid] || (t[uid] = { r: 1500, rd: 350, v: 0.06, n: 0, w: 0, l: 0, d: 0, at: 0 }); }
function prov(p) { return GL.age({ rd: p.rd, at: p.at }, Date.now()).rd > GL.PROV ? 1 : 0; }
function pub(g, uid) { const p = T(g)[String(uid)]; return p ? { r: Math.round(p.r), p: prov(p), n: p.n, w: p.w, l: p.l, d: p.d } : { r: 1500, p: 1, n: 0, w: 0, l: 0, d: 0 }; }
function board(g) {
  const t = T(g), U = store.users();
  return Object.keys(t).filter(u => t[u].n > 0 && U[u]).map(u => ({ uid: u, name: String(U[u].name || 'O‘yinchi').slice(0, 20), r: Math.round(t[u].r), p: prov(t[u]), n: t[u].n, av: store.avOf(U[u]) ? 1 : 0 }))
    .sort((a, b) => b.r - a.r || b.n - a.n);
}
// o'yin tugadi: a — 1-tomon, b — 2-tomon; res 1 (a yutdi) | 2 (b yutdi) | 0 (durang). Qaytaradi: { [uid]: {from, to} } | { capped: 1 } | null
function rated(g, a, b, res, info) {
  try {
    const G = GAMES[g]; info = info || {};
    a = String(a || ''); b = String(b || '');
    if (!G || !isTg(a) || !isTg(b) || a === b) return null;
    const U = store.users(); if (!U[a] || !U[b]) return null;
    if (info.noshow || info.why === 'noshow' || (info.plies || 0) < G.min) return null;
    // Xotirada bir raqib bilan reytingli o'yinlar soni cheklanmaydi.
    if (g !== 'mm') {
      const d = store.db, day = tday();
      if (!d.mgPair || d.mgPair.day !== day) d.mgPair = { day, n: {} };
      const k = g + '|' + [a, b].sort().join('|');
      if ((d.mgPair.n[k] || 0) >= PAIR_DAY) return { capped: 1 };
      d.mgPair.n[k] = (d.mgPair.n[k] || 0) + 1;
    }
    const now = Date.now(), A = rec(g, a), B = rec(g, b);
    GL.age(A, now); GL.age(B, now);
    const sa = res === 1 ? 1 : res === 2 ? 0 : 0.5;
    const nA = GL.step(A, B, sa), nB = GL.step(B, A, 1 - sa);
    const out = {}; out[a] = { from: Math.round(A.r), to: Math.round(nA.r) }; out[b] = { from: Math.round(B.r), to: Math.round(nB.r) };
    Object.assign(A, nA); Object.assign(B, nB);
    A.n++; B.n++; A.at = B.at = now;
    if (sa === 1) { A.w++; B.l++; } else if (sa === 0) { A.l++; B.w++; } else { A.d++; B.d++; }
    store.save();
    return out;
  } catch (e) { console.log('[mg] reyting:', e.message); return null; }
}
// xona ko'rinishi uchun: shu o'yinchiga tegishli o'zgarish
function rtView(rt, uid) { if (!rt) return null; if (rt.capped) return { capped: 1 }; return rt[String(uid)] || null; }

// ---------------- 👥 kim nima o'ynayapti (onlayn ro'yxat va plitkalardagi son)
function playing() {
  const m = new Map(); m.ids = new Map(); m.live = [];
  const mark = (r, g) => {
    if (!r || r.status !== 'play') return;
    r.p.forEach(x => { if (x.ws) { m.set(String(x.uid), g); m.ids.set(String(x.uid), 'mx:' + g + ':' + r.code); } });
    if (r.p.length === 2 && r.p.some(x => x.ws)) m.live.push({ g, id: 'mx:' + g + ':' + r.code, a: String(r.p[0].name || ''), b: String(r.p[1].name || ''), at: r.at || 0 });
  };
  try { for (const r of require('./ugroom.js').rooms.values()) mark(r, 'ug'); } catch (e) {}
  try { for (const r of require('./duoroom.js').rooms.values()) if (GAMES[r.g]) mark(r, r.g); } catch (e) {}
  try { for (const r of require('./memroom.js').rooms.values()) mark(r, 'mm'); } catch (e) {}
  return m;
}
function act(pl) { const o = { mm: 0, ug: 0, gomoku: 0, go: 0 }; for (const g of pl.values()) o[g]++; for (const q of Q.values()) o[q.g]++; return o; }
function online(g, me, pl) {
  let L = []; try { L = (global.spLobby && global.spLobby.players && global.spLobby.players()) || []; } catch (e) {}
  const U = store.users(), seen = new Set(), out = [];
  for (const p of L) {
    const uid = String(p.uid); if (!isTg(uid) || uid === me || seen.has(uid) || !U[uid]) continue; seen.add(uid);
    const pg = pl.get(uid), q = Q.get(uid);
    out.push({ uid, name: String(U[uid].name || p.name || 'O‘yinchi').slice(0, 20), r: pub(g, uid).r, p: pub(g, uid).p, av: store.avOf(U[uid]) ? 1 : 0, busy: pg ? GAMES[pg].ic + ' ' + GAMES[pg].t : (p.busy ? '⚫ Shashka' : q ? '⏳ ' + GAMES[q.g].t + ' kutyapti' : ''), w: pg && pl.ids ? pl.ids.get(uid) || '' : '' });
  }
  return out.sort((a, b) => (!!a.busy - !!b.busy) || b.r - a.r).slice(0, 30);
}
function info(c, g) {
  const me = String(c.lb.uid), pl = playing(), out = { type: 'mgInfo', me: {}, act: act(pl), top: {}, games: {}, liveN: { mm: 0, ug: 0, gomoku: 0, go: 0 } };
  for (const x of pl.live) out.liveN[x.g]++;
  for (const k of Object.keys(GAMES)) {
    const b = board(k), i = b.findIndex(x => x.uid === me);
    out.me[k] = Object.assign(pub(k, me), { rank: i >= 0 ? i + 1 : 0, of: b.length });
    out.top[k] = b.slice(0, 5);
    out.games[k] = { t: GAMES[k].t, ic: GAMES[k].ic, tcs: GAMES[k].tcs, szs: GAMES[k].szs || null };
  }
  const q = Q.get(me); out.q = q ? { g: q.g, tc: q.tc, sz: q.sz, at: q.at } : null;
  if (GAMES[g]) {
    out.g = g;
    out.wait = [...Q.values()].filter(x => x.g === g && x.uid !== me).sort((a, b) => a.at - b.at).slice(0, 20).map(x => ({ uid: x.uid, name: x.name, tc: x.tc, sz: x.sz, r: pub(g, x.uid).r, p: pub(g, x.uid).p, av: store.avOf(store.users()[x.uid]) ? 1 : 0 }));
    const wu = new Set(out.wait.map(x => x.uid)); out.wait = out.wait.concat(gcmdWait(g, me).filter(x => !wu.has(x.uid))).slice(0, 20);
    out.online = online(g, me, pl);
    out.live = pl.live.filter(x => x.g === g).sort((a, b) => b.at - a.at).slice(0, 12).map(x => ({ id: x.id, a: x.a.slice(0, 20), b: x.b.slice(0, 20) }));
  }
  send(c, out);
}
function full(c, g) { if (!GAMES[g]) return; send(c, { type: 'mgTop', g, list: board(g).slice(0, 100) }); }

// ---------------- 🎲 xona ochish (ikkala o'rin band, 30 s ichida kirmagan — texnik mag'lubiyat)
function start(g, tc, A, B, sz) {
  const a = { uid: String(A.uid), name: A.name }, b = { uid: String(B.uid), name: B.name };
  let r = null;
  try {
    if (g === 'mm') r = require('./memroom.js').createMg(a, b, szOf('mm', sz), tc === '30' ? 30 : tc, NOSHOW_MS);
    else if (g === 'ug') r = require('./ugroom.js').createPair(a, b, tc, () => {}, NOSHOW_MS);
    else r = require('./duoroom.js').createPair(a, b, tc, () => {}, NOSHOW_MS, g);
  } catch (e) { console.log('[mg] xona:', e.message); return null; }
  if (!r) return null;
  delete r.onEnd;   // turnir emas: revansh bor, natija — reytingga (xona modulidagi umumiy ilgak orqali)
  const id = 'mx:' + g + ':' + r.code, tcT = lbl(g, tc, sz);
  pushUid(a.uid, { type: 'mgGo', g, id, opp: b.name, tc: tcT });
  pushUid(b.uid, { type: 'mgGo', g, id, opp: a.name, tc: tcT });
  return r;
}

// ---------------- ⚔ taklif
function invId() { let k; do { k = crypto.randomBytes(5).toString('hex'); } while (INV.has(k)); return k; }
function invText(v) { const G = GAMES[v.g]; return '⚔ <b>' + esc(v.from.name) + '</b> (⭐ ' + pub(v.g, v.from.uid).r + ') sizni <b>' + G.ic + ' ' + esc(G.t) + ' · ' + esc(lbl(v.g, v.tc, v.sz)) + '</b> o‘yiniga chaqiryapti'; }
function invEdit(v, line, kb) {
  if (!v.msg) return;
  TG('editMessageText', { chat_id: v.msg.chat, message_id: v.msg.id, parse_mode: 'HTML', text: invText(v) + '\n\n' + line, reply_markup: { inline_keyboard: kb || [] } }).catch(() => {});
}
function dropInvites(busy) { for (const v of [...INV.values()]) if (busy(v.to.uid)) { pushUid(v.from.uid, { type: 'mgErr', msg: 'O‘yinchi hozir turnirda' }); invClose(v, 'cancel'); } }   // turnir boshlandi
function invClose(v, why) {
  if (!INV.has(v.id)) return; INV.delete(v.id); clearTimeout(v.tmr);
  pushUid(v.to.uid, { type: 'mgInviteGone', id: v.id });
  if (why === 'timeout') { pushUid(v.from.uid, { type: 'mgInviteRes', id: v.id, ok: false, why: 'timeout', name: v.to.name }); invEdit(v, '⌛ Taklif muddati tugadi'); }
  else if (why === 'cancel') invEdit(v, '✖ Taklif bekor qilindi');
}
function invite(c, m) {
  const me = String(c.lb.uid), g = String(m.g || ''), to = String(m.to || '');
  if (!GAMES[g]) return send(c, { type: 'mgErr', msg: 'Noma’lum o‘yin' });
  if (!isTg(to) || to === me || !store.users()[to]) return send(c, { type: 'mgErr', msg: 'O‘yinchi topilmadi' });
  if (global.spLobby && global.spLobby.tourBusy && global.spLobby.tourBusy(to)) return send(c, { type: 'mgErr', msg: 'O‘yinchi hozir turnirda' });
  if (g === 'ug') {
    const busy = busyPlayers();
    if (ugBlocked(me, to) || busy.has(to) || !ugFree(me, busy, c)) {
      return send(c, { type: 'mgErr', msg: 'Hozir bu o‘yinchiga taklif yuborib bo‘lmaydi' });
    }
  }
  const tc = tcOf(g, m.tc), sz = szOf(g, m.sz);
  for (const v of INV.values()) if (v.from.uid === me) invClose(v, 'cancel');   // bir vaqtda bitta taklif
  dropQueue(me);
  const v = { id: invId(), g, tc, sz, from: { uid: me, name: String(c.lb.name || nameOf(me)).slice(0, 20) }, to: { uid: to, name: nameOf(to) }, at: Date.now() };
  INV.set(v.id, v);
  v.tmr = setTimeout(() => invClose(v, 'timeout'), INV_MS); if (v.tmr.unref) v.tmr.unref();
  const n = pushUid(to, { type: 'mgInviteIn', id: v.id, g, tc, sz, from: { uid: me, name: v.from.name, r: pub(g, me).r, p: pub(g, me).p }, ms: INV_MS });
  TG('sendMessage', { chat_id: to, parse_mode: 'HTML', text: invText(v), _cat: 'game', reply_markup: { inline_keyboard: [[{ text: '✓ Qabul qilish', callback_data: 'mgA:' + v.id }, { text: '✗ Rad etish', callback_data: 'mgD:' + v.id }]] } })
    .then(r => { if (r && r.ok && r.result) v.msg = { chat: r.result.chat.id, id: r.result.message_id }; if (!INV.has(v.id)) invEdit(v, '⌛ Taklif muddati tugadi'); }).catch(() => {});
  send(c, { type: 'mgInviteSent', id: v.id, g, tc, sz, name: v.to.name, app: n > 0, ms: INV_MS });
}
function accept(v, viaTg) {
  if (!INV.has(v.id)) return null;
  INV.delete(v.id); clearTimeout(v.tmr);
  if (v.g === 'ug') {
    const busy = busyPlayers();
    if (ugBlocked(v.from.uid, v.to.uid) || busy.has(v.from.uid) || busy.has(v.to.uid)) {
      pushUid(v.to.uid, { type: 'mgInviteGone', id:v.id });
      pushUid(v.from.uid, { type: 'mgInviteRes', id:v.id, ok:false, why:'err', name:v.to.name });
      invEdit(v, 'Taklif endi amal qilmaydi');
      return null;
    }
  }
  dropQueue(v.from.uid); dropQueue(v.to.uid);
  const r = start(v.g, v.tc, v.from, v.to, v.sz);
  if (!r) { pushUid(v.from.uid, { type: 'mgInviteRes', id: v.id, ok: false, why: 'err', name: v.to.name }); return null; }
  pushUid(v.from.uid, { type: 'mgInviteRes', id: v.id, ok: true, name: v.to.name });
  if (!viaTg) pushUid(v.to.uid, { type: 'mgInviteGone', id: v.id });
  invEdit(v, '✅ Qabul qilindi', [[{ text: '▶ O‘yinga kirish', url: appLink(startParam(v.g, r.code)) }]]);
  return r;
}
function decline(v, viaTg) {
  if (!INV.has(v.id)) return;
  INV.delete(v.id); clearTimeout(v.tmr);
  pushUid(v.from.uid, { type: 'mgInviteRes', id: v.id, ok: false, why: 'declined', name: v.to.name });
  if (!viaTg) pushUid(v.to.uid, { type: 'mgInviteGone', id: v.id });
  invEdit(v, '✗ Rad etildi');
}
// bot.js callback_query: mgA:<id> / mgD:<id>
async function onCallback(q) {
  const d = String(q.data || '');
  if (/^mgX:/.test(d)) {   // guruh buyrug'i kartasi: faqat egasi bekor qiladi
    const ad = [...GCMD.values()].find(x => x.code === d.slice(4)), uid = String(q.from && q.from.id);
    if (!ad) { TG('answerCallbackQuery', { callback_query_id: q.id, text: 'Taklif yopilgan' }); return true; }
    if (ad.uid !== uid) { TG('answerCallbackQuery', { callback_query_id: q.id, text: 'Faqat taklif egasi bekor qila oladi' }); return true; }
    if (gadTaken(ad)) { TG('answerCallbackQuery', { callback_query_id: q.id, text: 'O‘yin boshlangan' }); return true; }
    gcmdClose(ad, false); TG('answerCallbackQuery', { callback_query_id: q.id, text: 'Bekor qilindi' }); return true;
  }
  if (/^mgN:ug:/.test(d)) {   // 🔄 Ugolki natija kartasidagi «Yangi o‘yin»: bosgan odam shu guruhda yangi taklif ochadi
    const m = q.message, chat = m && m.chat;
    const why = chat ? await groupCommand({ chat, from: q.from }, 'ug', d.slice(7)) : 'Faqat guruhda ishlaydi';
    TG('answerCallbackQuery', { callback_query_id: q.id, text: why || '✅ Taklif guruhga yuborildi' });
    return true;
  }
  if (!/^mg[AD]:/.test(d)) return false;
  const v = INV.get(d.slice(4)), uid = String(q.from && q.from.id);
  if (!v || v.to.uid !== uid) { TG('answerCallbackQuery', { callback_query_id: q.id, text: '⌛ Taklif endi amal qilmaydi', show_alert: false }); if (q.message) TG('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } }); return true; }
  if (d[2] === 'A') { const r = accept(v, true); TG('answerCallbackQuery', { callback_query_id: q.id, text: r ? '✅ Qabul qilindi — «O‘yinga kirish»ni bosing' : '⚠️ O‘yinni ochib bo‘lmadi' }); }
  else { decline(v, true); TG('answerCallbackQuery', { callback_query_id: q.id, text: 'Rad etildi' }); }
  return true;
}


// ---------------- 📣 guruhga e'lon (shashkadagi kabi): navbatda GAD_DELAY ichida raqib topilmasa —
// admin «Telegram guruhlari» oynasida shu o'yin uchun belgilagan guruhlarga karta. Karta guruh xonasini ochadi
// (ugroom / duoroom / memroom — guruh kartalari bilan bir xil): kimdir kirsa, egasiga gmJoinIn boradi va o'yin o'zi ochiladi.
const GAD_DELAY = 5000, GAD_CHAT_CD = 60e3, GAD_USER_CD = 60e3;
const GAD = new Map();          // uid -> { uid, name, g, tc, sz, q, code, link, msgs: [{ chat, mid }], at }
const gadChatCd = new Map(), gadUserCd = new Map();
const INL_KEY = { mm: 'memory', ug: 'ug', go: 'go', gomoku: 'gomoku' };
function gadMod(g) { return require(g === 'mm' ? './memroom.js' : g === 'ug' ? './ugroom.js' : './duoroom.js'); }
function gadRoom(ad) { try { return gadMod(ad.g).rooms.get(ad.code) || null; } catch (e) { return null; } }
function gadTaken(ad) { const r = gadRoom(ad); return !!(r && r.p && r.p.length >= 2); }
function gadText(ad, line) { const G = GAMES[ad.g]; return G.ic + ' <b>' + esc(G.t.toUpperCase()) + ' — RAQIB QIDIRILMOQDA</b>\n\n👤 ' + esc(ad.name) + '\n⭐ Reyting: ' + pub(ad.g, ad.uid).r + '\n⏱ ' + esc(lbl(ad.g, ad.tc, ad.sz)) + '\n\n' + line; }
function gadImg(ad) {
  const b = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''); if (!b) return '';
  if (ad.g === 'mm') { try { return require('./gcard.js').mmUrl(ad.code, 0, ad.name) || ''; } catch (e) { return ''; } }
  return b + '/img/gc/' + ad.g + '.jpg';
}
async function gadPublish(q) {
  if (!q || Q.get(q.uid) !== q || GAD.has(q.uid)) return null;
  let groups = []; try { groups = require('./quickadgroups.js').miniGroups(store.db, q.g); } catch (e) {}
  if (!groups.length) return null;
  try { if (!require('./telegraminlinegames').allowed(INL_KEY[q.g])) return null; } catch (e) {}
  const now = Date.now(); if ((gadUserCd.get(q.uid) || 0) > now) return null;
  gadUserCd.set(q.uid, now + GAD_USER_CD);
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', bb = crypto.randomBytes(6); let code = ''; for (let i = 0; i < 6; i++) code += a[bb[i] % a.length];
  const ad = { uid: q.uid, name: q.name, g: q.g, tc: q.tc, sz: q.sz, q, code, link: appLink(startParam(q.g, code)), msgs: [], at: now };
  ad.img = gadImg(ad);
  try {
    if (q.g === 'mm') gadMod('mm').remember(code, { uid: q.uid, name: q.name, size: q.sz || '4x6', tc: q.tc === '30' ? 30 : q.tc, theme: 'animals', link: ad.link });
    else gadMod(q.g).remember(code, { uid: q.uid, name: q.name, g: q.g === 'ug' ? undefined : q.g, tc: q.tc, link: ad.link, img: ad.img });
  } catch (e) { console.log('[mg guruh]', e.message); return null; }
  GAD.set(q.uid, ad);
  for (const chat of groups) {
    if (GAD.get(q.uid) !== ad || Q.get(q.uid) !== q) break;
    if ((gadChatCd.get(chat) || 0) > Date.now()) continue;
    gadChatCd.set(chat, Date.now() + GAD_CHAT_CD);
    const msg = { chat_id: chat, parse_mode: 'HTML', disable_notification: true, text: gadText(ad, '🟢 Bosing va o‘ynang!'), reply_markup: { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: ad.link }]] } };
    if (ad.img) msg.link_preview_options = { url: ad.img, prefer_large_media: true, show_above_text: true };
    try {
      const r = await TG('sendMessage', msg);
      const mid = r && r.ok && r.result && r.result.message_id;
      if (mid) { if (GAD.get(q.uid) === ad) ad.msgs.push({ chat, mid }); else TG('deleteMessage', { chat_id: chat, message_id: mid }); }
      if (r && r.error_code === 429) await new Promise(res => setTimeout(res, Math.max(1, Number((r.parameters || {}).retry_after) || 1) * 1000));
    } catch (e) { console.log('[mg guruh]', e.message); }
  }
  return ad;
}
function gadForget(ad) { try { const m = gadMod(ad.g); if (m.forget) m.forget(ad.code); } catch (e) {} }
// found: guruhdan raqib kirdi — karta «topildi» bo'ladi; aks holda (ilovada topildi, bekor, vaqt) — karta o'chiriladi
function gadClose(ad, found) {
  if (GAD.get(ad.uid) !== ad) return; GAD.delete(ad.uid);
  for (const x of ad.msgs) {
    if (found) TG('editMessageText', { chat_id: x.chat, message_id: x.mid, parse_mode: 'HTML', text: gadText(ad, '✅ Raqib topildi — o‘yin boshlandi'), reply_markup: { inline_keyboard: ad.g === 'ug' ? [[{ text: '👁 Tomosha qilish', url: ad.link }]] : [] } });   // 👁 Ugolki: guruhdan o'yinni tomosha qilish (shashkadagidek)
    else TG('deleteMessage', { chat_id: x.chat, message_id: x.mid });
  }
  if (!found) gadForget(ad);
  if (found) ugAttach(ad);
}
function gadTick() {
  for (const ad of [...GAD.values()]) {
    if (gadTaken(ad)) {
      gadClose(ad, true);
      if (Q.get(ad.uid) === ad.q) { dropQueue(ad.uid); send(ad.q.c, { type: 'mgQueueEnd', why: 'group' }); }
    }
    else if (Q.get(ad.uid) !== ad.q) gadClose(ad, false);
  }
}
setInterval(() => { if (GAD.size) gadTick(); }, 3000).unref();


// ---------------- 🏁 Ugolki natijasi guruhda (shashkadagi «NATIJA» kartasi kabi): «Raqib topildi» kartalari o'yin oxirida natijaga aylanadi
function ugAttach(ad) {
  if (ad.g !== 'ug' || !ad.msgs.length) return;
  const r = gadRoom(ad); if (!r) return;
  r.grp = { msgs: ad.msgs.slice(), tc: ad.tc };
}
const UG_WHY = { goal: 'Hamma donalar manzilda', both: 'Ikkalasi ham manzilni to‘ldirdi', home: '40-yurish qoidasi (uyda dona qoldi)', back: '40-yurishdan keyin uyga qaytdi', limit: '80 yurish tugadi — manzildagi donalar soni', block: 'Yurish qolmadi', resign: 'Taslim bo‘ldi', time: 'Vaqt bo‘yicha', left: 'Raqib chiqib ketdi', agree: 'Kelishuv bo‘yicha', noshow: 'Birinchi yurish qilinmadi' };
function ugResultCard(r, res, why, now) {
  const W = r.p.find(x => x.side === 1) || {}, B = r.p.find(x => x.side === 2) || {};
  const rt = r.rt && !r.rt.capped ? r.rt : null;
  const side = p => {
    const c = rt && rt[String(p.uid)];
    if (c) { const d = c.to - c.from; return esc(p.name) + ' · ' + c.to + ' (' + (d >= 0 ? '+' : '−') + Math.abs(d) + ')'; }
    return esc(p.name) + ' · ' + pub('ug', p.uid).r;
  };
  const score = res === 1 ? '1 : 0' : res === 2 ? '0 : 1' : '½ : ½';
  const status = res === 0 ? '🤝 Durang' : '🏆 G‘olib: ' + esc((res === 1 ? W : B).name);
  const sec = Math.max(0, Math.floor((now - (r.startAt || now)) / 1000));
  const plies = r.S ? r.S.ply : 0;
  const views = r.wname ? new Set([...r.wname.values()].map(w => w.uid).filter(u => !r.p.some(x => x.uid === u))).size : 0;
  const text = '🏁 <b>UGOLKI — NATIJA</b>\n\nUgolki · ' + esc(r.tcK) + (r.games > 1 ? ' · ' + r.games + '-o‘yin' : '') +
    '\n\n⚪ ' + side(W) + '\n⚫ ' + side(B) +
    '\n\n' + score + ' · ' + status + (UG_WHY[why] ? '\n' + UG_WHY[why] : '') + (!rt ? '\nReyting o‘zgarmadi' : '') +
    '\n\n⏱ ' + Math.floor(sec / 60) + ' daq ' + sec % 60 + ' son · ' + Math.ceil(plies / 2) + ' yurish\n👁 ' + views + ' ta tomoshabin';
  const row = [{ text: '🔄 Yangi o‘yin', callback_data: 'mgN:ug:' + tcOf('ug', r.tcK) }];
  if (r.archiveKey) row.push({ text: '▶ O‘yinni ko‘rish', url: appLink('ar_' + r.archiveKey) });
  return { text, reply_markup: { inline_keyboard: [row] } };
}
function ugResult(r, res, why) {
  if (!r || !r.grp || !r.grp.msgs.length) return 0;
  const c = ugResultCard(r, res, why, Date.now());
  for (const x of r.grp.msgs) TG('editMessageText', { chat_id: x.chat, message_id: x.mid, parse_mode: 'HTML', text: c.text, reply_markup: c.reply_markup, link_preview_options: { is_disabled: true } }).catch(() => {});
  return r.grp.msgs.length;
}


// ---------------- 💬 guruhda buyruq (shashkadagi /shashkapro kabi): /ugolki, /xotira, /gomoku, /go [vaqt]
// Shu guruhga va admin shu o'yin uchun belgilagan boshqa guruhlarga karta; ilovadagi zalda «kutayotganlar» ro'yxatida ham ko'rinadi.
const GCMD = new Map();         // uid -> ad (GAD bilan bir xil tuzilma, origin — buyruq yozilgan guruh)
async function groupCommand(msg, g, arg) {
  if (!msg || !msg.from || msg.from.is_bot || !msg.chat || !['group', 'supergroup'].includes(msg.chat.type) || !GAMES[g]) return 'Faqat guruhda ishlaydi';
  const uid = String(msg.from.id), chat = String(msg.chat.id);
  let QG; try { QG = require('./quickadgroups.js'); } catch (e) { return 'Xizmat tayyor emas'; }
  const groups = QG.miniGroups(store.db, g);
  if (!groups.includes(chat)) return 'Bu guruhda ' + GAMES[g].t + ' e’lonlari admin tomonidan yoqilmagan';
  try { if (!require('./telegraminlinegames').allowed(INL_KEY[g])) return 'O‘yin vaqtincha yopilgan'; } catch (e) {}
  const old = GCMD.get(uid);
  if (old && !gadTaken(old) && Date.now() - old.at < Q_MS) return old.msgs.some(x => x.chat === chat) ? 'Taklifingiz shu guruhda turibdi' : 'Boshqa guruhda faol taklifingiz bor';
  const now = Date.now(); if ((gadUserCd.get('c' + uid) || 0) > now) return 'Bir ozdan keyin qayta yozing';
  gadUserCd.set('c' + uid, now + 3000);
  const m = /(\d{1,2}\s*\+\s*\d{1,2}|\b30\b)/.exec(String(arg || '')), tc = tcOf(g, m ? m[1].replace(/\s+/g, '') : ''), sz = /6\s*[x×х]\s*6/i.test(String(arg || '')) ? '6x6' : szOf(g, '');
  const name = String([msg.from.first_name, msg.from.last_name].filter(Boolean).join(' ') || msg.from.username || 'O‘yinchi').slice(0, 20);
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', bb = crypto.randomBytes(6); let code = ''; for (let i = 0; i < 6; i++) code += a[bb[i] % a.length];
  const ad = { uid, name, g, tc, sz, q: null, code, link: appLink(startParam(g, code)), msgs: [], at: now, origin: chat };
  ad.img = gadImg(ad);
  try {
    if (g === 'mm') gadMod('mm').remember(code, { uid, name, size: sz || '4x6', tc: tc === '30' ? 30 : tc, theme: 'animals', link: ad.link });
    else gadMod(g).remember(code, { uid, name, g: g === 'ug' ? undefined : g, tc, link: ad.link, img: ad.img });
  } catch (e) { return 'O‘yinni ochib bo‘lmadi'; }
  if (old) gcmdClose(old, false);
  GCMD.set(uid, ad);
  const kb = { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: ad.link }], [{ text: '✕ Bekor qilish', callback_data: 'mgX:' + code }]] };
  for (const c of [chat].concat(groups.filter(x => x !== chat))) {
    if (GCMD.get(uid) !== ad || gadTaken(ad)) break;
    if (c !== chat) { if ((gadChatCd.get(c) || 0) > Date.now()) continue; gadChatCd.set(c, Date.now() + GAD_CHAT_CD); }
    const msg2 = { chat_id: c, parse_mode: 'HTML', disable_notification: true, text: gadText(ad, '🟢 Bosing va o‘ynang!'), reply_markup: kb };
    if (ad.img) msg2.link_preview_options = { url: ad.img, prefer_large_media: true, show_above_text: true };
    try {
      const r = await TG('sendMessage', msg2), mid = r && r.ok && r.result && r.result.message_id;
      if (mid) { if (GCMD.get(uid) === ad) ad.msgs.push({ chat: c, mid }); else TG('deleteMessage', { chat_id: c, message_id: mid }); }
      else if (c === chat) { gcmdClose(ad, false); return 'Telegram xabarni yubormadi'; }
      if (r && r.error_code === 429) await new Promise(res => setTimeout(res, Math.max(1, Number((r.parameters || {}).retry_after) || 1) * 1000));
    } catch (e) { console.log('[mg buyruq]', e.message); }
  }
  return '';
}
function gcmdClose(ad, found) {
  if (GCMD.get(ad.uid) !== ad) return; GCMD.delete(ad.uid);
  for (const x of ad.msgs) {
    if (found) TG('editMessageText', { chat_id: x.chat, message_id: x.mid, parse_mode: 'HTML', text: gadText(ad, '✅ Raqib topildi — o‘yin boshlandi'), reply_markup: { inline_keyboard: ad.g === 'ug' ? [[{ text: '👁 Tomosha qilish', url: ad.link }]] : [] } });   // 👁 Ugolki: guruhdan o'yinni tomosha qilish (shashkadagidek)
    else TG('deleteMessage', { chat_id: x.chat, message_id: x.mid });
  }
  if (!found) gadForget(ad);
  if (found) ugAttach(ad);
}
function gcmdTick() {
  const now = Date.now();
  for (const ad of [...GCMD.values()]) { if (gadTaken(ad)) gcmdClose(ad, true); else if (now - ad.at > Q_MS) gcmdClose(ad, false); }
}
setInterval(() => { if (GCMD.size) gcmdTick(); }, 3000).unref();
// zal uchun: shu o'yindagi guruh buyrug'i takliflari (bosilsa guruh xonasi ochiladi)
function gcmdWait(g, me) {
  return [...GCMD.values()].filter(ad => ad.g === g && ad.uid !== me && !gadTaken(ad)).map(ad => ({ uid: ad.uid, name: ad.name, tc: ad.tc, sz: ad.sz, r: pub(g, ad.uid).r, p: pub(g, ad.uid).p, av: store.avOf(store.users()[ad.uid]) ? 1 : 0, ga: 'mx:' + g + ':' + ad.code }));
}

// ---------------- ⏳ navbat
// Free Ugolki searches appear in the main hall. Keep Q as the sole
// reservation: the regular queue, hall and group card compete for one seat.
function refreshHall() {
  if (global.spLobby && global.spLobby.refreshUg) global.spLobby.refreshUg();
}
function dropQueue(uid) {
  const q = Q.get(uid);
  if (!q) return;
  Q.delete(uid);
  if (q.g === 'ug') {
    const ad = GAD.get(uid);
    if (ad && ad.q === q) gadClose(ad, gadTaken(ad));
    refreshHall();
  }
}
function queueOpen(q) {
  return q && q.c.ws && q.c.ws.readyState === 1 && Date.now() - q.at < Q_MS &&
    !(GAD.has(q.uid) && gadTaken(GAD.get(q.uid)));
}
// A seat blocks a new search only while it can still return to that game:
// connected now, inside the reconnect grace, or a room that has just been assigned.
// Rooms nobody is attached to any more must not keep their players "busy".
const SEAT_GRACE = 65e3;
function seatLive(r, p, now) {
  if (!p) return false;
  if (p.ws) return true;
  if (p.offAt) return now - p.offAt < SEAT_GRACE;
  return now - (r.at || 0) < NOSHOW_MS + 10e3;
}
function busyPlayers() {
  const busy = new Set(), now = Date.now();
  busy.ug = new Map();   // uid -> 'mx:ug:KOD' — qaytish mumkin bo'lgan Ugolki o'yini
  for (const file of ['./ugroom.js', './duoroom.js', './memroom.js', './rpsroom.js']) {
    for (const r of require(file).rooms.values()) {
      if (r.status !== 'play') continue;
      for (const p of r.p) {
        if (!seatLive(r, p, now)) continue;
        busy.add(String(p.uid));
        if (file === './ugroom.js') busy.ug.set(String(p.uid), 'mx:ug:' + r.code);
      }
    }
  }
  return busy;
}
// hid=true: yashirin o'yinchi o'zi qidirsa — ruxsat (zalda ko'rsatilmaydi, faqat avto-juftlashadi)
function ugFree(uid, busy, connection, hid) {
  const lb = global.spLobby;
  return !busy.has(uid) && (!lb || !lb.ugAvailable || lb.ugAvailable(uid, connection, hid));
}
function ugBlocked(a, b) {
  return global.spLobby && global.spLobby.quickBlocked && global.spLobby.quickBlocked(a, b);
}
// Prepare once per lobby update, including for players arriving mid-search.
function ugHall() {
  const rows = [...Q.values()].filter(q => q.g === 'ug' && queueOpen(q));
  if (!rows.length) return null;
  const busy = busyPlayers();
  const offers = rows.filter(q => ugFree(q.uid, busy, q.c)).map(q => ({ uid:q.uid, name:q.name, tc:q.tc, id:q.id }));
  if (!offers.length) return null;
  return c => {
    const uid = String(c.lb.uid);
    if (!c.lb.tg || c.lb.inRoom || c.isBot || !isTg(uid) || Q.has(uid) || !ugFree(uid, busy, c)) return [];
    return offers.filter(x => x.uid !== uid && Q.get(x.uid)?.id === x.id && !ugBlocked(x.uid, uid)).slice(0, 10);
  };
}
function queue(c, m) {
  const me = String(c.lb.uid), g = String(m.g || '');
  if (!GAMES[g]) return send(c, { type: 'mgErr', msg: 'Noma’lum o‘yin' });
  const tc = tcOf(g, m.tc), sz = szOf(g, m.sz);
  const busy = g === 'ug' && busyPlayers();
  if (busy && (c.lb.inRoom || !ugFree(me, busy, c, true))) {
    dropQueue(me);
    send(c, { type: 'mgQueueEnd', why: 'busy' });
    const why = c.lb.inRoom ? 'Boshqa o‘yin oynasi ochiq' : busy.has(me) ? 'Ugolki o‘yiningiz davom etyapti' : (global.spLobby && global.spLobby.ugWhy ? global.spLobby.ugWhy(me, c, true) : '');
    return send(c, { type: 'mgErr', msg: why ? 'Hozir qidirib bo‘lmaydi: ' + why : 'Avval joriy o‘yinni yoki qidiruvni yakunlang', resume: c.lb.inRoom ? undefined : busy.ug.get(me) });
  }
  dropQueue(me);
  if (GAD.has(me)) gadClose(GAD.get(me), false);
  const name = String(c.lb.name || nameOf(me)).slice(0, 20);
  const opp = [...Q.values()].find(x => x.g === g && x.tc === tc && x.sz === sz && x.uid !== me && queueOpen(x) &&
    (!busy || (ugFree(x.uid, busy, x.c, true) && !ugBlocked(x.uid, me))));
  if (opp && start(g, tc, opp, { uid: me, name }, sz)) {
    dropQueue(opp.uid);
    if (GAD.has(opp.uid)) gadClose(GAD.get(opp.uid), false);
    return;
  }
  const q = { uid: me, name, g, tc, sz, at: Date.now(), c };
  if (g === 'ug') q.id = crypto.randomBytes(8).toString('hex');
  Q.set(me, q);
  if (g === 'ug') refreshHall();
  send(c, { type: 'mgQueued', g, tc, sz });
  setTimeout(() => { if (Q.get(me) === q) gadPublish(q).catch(e => console.log('[mg guruh]', e.message)); }, GAD_DELAY).unref();
}
function joinQ(c, m) {
  const me = String(c.lb.uid), q = Q.get(String(m.uid || ''));
  if (!queueOpen(q) || q.uid === me || (m.offer != null && (q.g !== 'ug' || q.id !== m.offer))) {
    return send(c, { type: 'mgErr', msg: 'Bu taklif endi amal qilmaydi' });
  }
  if (q.g === 'ug') {
    const busy = busyPlayers();
    if (c.lb.inRoom || !ugFree(me, busy, c, true) || !ugFree(q.uid, busy, q.c) || ugBlocked(q.uid, me) || (m.offer && Q.has(me))) {
      return send(c, { type: 'mgErr', msg: 'Hozir bu o‘yinga qo‘shilib bo‘lmaydi', resume: c.lb.inRoom ? undefined : busy.ug.get(me) });
    }
  }
  if (!start(q.g, q.tc, q, { uid: me, name: String(c.lb.name || nameOf(me)).slice(0, 20) }, q.sz)) {
    return send(c, { type: 'mgErr', msg: 'O‘yinni ochib bo‘lmadi' });
  }
  dropQueue(q.uid); dropQueue(me);
  if (GAD.has(q.uid)) gadClose(GAD.get(q.uid), false);
  if (GAD.has(me)) gadClose(GAD.get(me), false);
}
setInterval(() => {
  const now = Date.now();
  for (const [uid, q] of Q) if (now - q.at > Q_MS || !q.c || !q.c.ws || q.c.ws.readyState !== 1) { dropQueue(uid); send(q.c, { type: 'mgQueueEnd', why: 'timeout' }); }
}, 15e3).unref();

function handle(c, m) {
  if (!m || typeof m.type !== 'string' || !/^mg[A-Z]/.test(m.type)) return false;
  if (!c.lb || !c.lb.tg || !isTg(c.lb.uid)) { if (m.type === 'mgQueue') send(c, {type:'mgQueueEnd', why:'auth'}); send(c, { type: 'mgErr', msg: 'Mini o‘yinlar uchun Telegram orqali kiring' }); return true; }
  const me = String(c.lb.uid);
  if (m.type === 'mgInfo') { info(c, String(m.g || '')); return true; }
  if (m.type === 'mgTop') { full(c, String(m.g || '')); return true; }
  if (m.type === 'mgQueue') { queue(c, m); return true; }
  if (m.type === 'mgJoinQ') { joinQ(c, m); return true; }
  if (m.type === 'mgCancel') { dropQueue(me); if (GAD.has(me)) gadClose(GAD.get(me), false); send(c, { type: 'mgQueueEnd', why: 'cancel' }); return true; }
  if (m.type === 'mgInvite') { invite(c, m); return true; }
  const v = INV.get(String(m.id || ''));
  if (m.type === 'mgInvCancel') { if (v && v.from.uid === me) invClose(v, 'cancel'); return true; }
  if (m.type === 'mgAccept') { if (!v || v.to.uid !== me) send(c, { type: 'mgErr', msg: 'Taklif endi amal qilmaydi' }); else if (!accept(v, false)) send(c, { type: 'mgErr', msg: 'O‘yinni ochib bo‘lmadi' }); return true; }
  if (m.type === 'mgDecline') { if (v && v.to.uid === me) decline(v, false); return true; }
  return true;
}
function onClose(c) { for (const [uid, q] of Q) if (q.c === c) dropQueue(uid); }

module.exports = { dropInvites, busyPlayers, GAMES, ugHall, handle, onClose, onCallback, groupCommand, rated, rtView, pub, board, ugResult, ugResultCard, _gad: { GAD, Q, GCMD, gadPublish, gadTick, gadClose, gcmdTick } };
