'use strict';
// tvgrp.js — 📺 guruhga jonli translatsiya: reytingi eng yuqori faol o'yin tugmali doskada.
// Bitta xabar — har yurishda o'sha xabar yangilanadi (editMessageText), alohida xabarlar to'planmaydi.
// O'yin tugagach natija 2 daqiqa turadi, so'ng shu xabarda keyingi eng kuchli o'yin davom etadi.
// Yoqish/o'chirish: guruhda /efir (faqat bot admini).
const G = require('./gcard.js');
const store = require('./store.js');
const TICK = 2000;          // tekshirish oralig'i
const HOLD = 2 * 60e3;      // tugagan o'yin natijasi shuncha turadi
const RESEND = 60 * 60e3;   // xabar shuncha eskirsa, yangi o'yin yangi xabarda
const MINPLY = 0;           // nechta yurishdan keyin efirga chiqsin

// ⚪ oddiy oq · ⬜ oq damka · ⚫ oddiy qora · ⬛ qora damka
const PC = { w: '⚪', W: '⬜', b: '⚫', B: '⬛' };
const EMPTY = '·', LIGHT = '⠀';   // bo'sh qora katak · oq katak (ko'rinmas belgi)

const ADM = () => (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const S = () => (store.db.tvgrp = store.db.tvgrp || { on: false });
const msgs = new Map();   // chat_id -> { mid, room, sig, at, over }

function groups() {
  try {
    return Array.from(new Set((store.db.groups || []).map(String)
      .concat(String(process.env.TV_GROUPS || process.env.T_GROUPS || '').split(','))
      .map(z => z.trim()).filter(Boolean)));
  } catch (e) { return []; }
}
function isBot(uid) { return /^bot_/.test(String(uid || '')); }
function elo(seat) {
  try {
    if (!seat || !seat.uid) return 0;
    if (isBot(seat.uid)) { const m = store.db.botElo; return Math.round((m && m[seat.uid] && m[seat.uid].elo) || 0) || 1500; }
    const u = store.users()[String(seat.uid)] || {};
    return Math.round(u.elo || 1000);
  } catch (e) { return 1000; }
}
function link(id) {
  const l = (process.env.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play').replace(/\/$/, '');
  return l + '?startapp=' + encodeURIComponent(String(id));
}

// 🔝 jonli o'yinlar orasidan ikkala o'yinchining o'rtacha reytingi eng yuqorisi
function pick(skip) {
  const R = G.rooms(); if (!R) return null;
  let best = null, bv = -1;
  for (const r of R.values()) {
    if (!r.white || !r.black || r.finished || r.masterTest) continue;
    if (r.vsBot && !r.botStarted) continue;
    if ((r.moves || []).length < MINPLY) continue;
    if (skip && String(r.id) === String(skip)) continue;
    const v = (elo(r.white) + elo(r.black)) / 2;
    if (v > bv) { bv = v; best = r; }
  }
  return best;
}
function kb(room) {
  const b = G.boardOf(room), rows = [];
  for (let r = 0; r < 8; r++) {
    const row = [];
    for (let c = 0; c < 8; c++) {
      const dark = (r + c) % 2 === 1, p = dark ? b[r][c] : null;
      row.push({ text: dark ? (p ? (PC[p] || EMPTY) : EMPTY) : LIGHT, callback_data: 'g:tv:c' });
    }
    rows.push(row);
  }
  rows.push([{ text: '👁 Tomosha qilish', url: link(room.id) }]);
  return { inline_keyboard: rows };
}
function head(room, over) {
  const w = (room.white && room.white.name) || '—', k = (room.black && room.black.name) || '—';
  const we = elo(room.white), be = elo(room.black);
  const n = Math.ceil((room.plies || (room.moves || []).length) / 2);
  let t = '📺 <b>Jonli efir</b> · ' + esc(String(room.tc || '')) + '\n'
    + '⚪ ' + esc(w) + ' ' + we + '   ⚫ ' + esc(k) + ' ' + be + '\n';
  if (over) {
    const win = room.winner === 'white' ? w : room.winner === 'black' ? k : null;
    t += win ? '🏁 G‘olib: <b>' + esc(win) + '</b> · ' + n + '-yurish' : '🏁 Durang · ' + n + '-yurish';
  } else {
    t += (room.turn === 'white' ? '⚪ ' + esc(w) : '⚫ ' + esc(k)) + ' yuradi · ' + n + '-yurish';
  }
  return t;
}
const sigOf = (room, over) => String(room.id) + ':' + (room.moves || []).length + ':' + room.turn + ':' + (over ? 1 : 0);

async function send(chat, room) {
  try { require('./pchat.js').announce('tv:' + room.id, '📺 Jonli efir: ' + ((room.white && room.white.name) || '—') + ' – ' + ((room.black && room.black.name) || '—') + (room.tc ? ' · ' + room.tc : ''), link(room.id)); } catch (e) {}   // 📣 umumiy chatga ham
  const r = await G.tg('sendMessage', { chat_id: chat, parse_mode: 'HTML', text: head(room, false), reply_markup: kb(room), disable_notification: true });
  if (!r || !r.ok) return null;
  const mid = r.result.message_id;
  // 📌 efir xabari tepada qadalib tursin (botda "xabarlarni qadash" huquqi bo'lsa).
  // Ovozsiz qadaymiz — guruh a'zolariga bildirishnoma ketmaydi.
  const pin = await G.tg('pinChatMessage', { chat_id: chat, message_id: mid, disable_notification: true });
  const pinned = !!(pin && pin.ok);
  if (!pinned && pin && pin.description) console.log('[tvgrp] qadash:', pin.description);
  return { mid, room: String(room.id), sig: sigOf(room, false), at: Date.now(), over: 0, pinned };
}
function unpin(chat, m) { if (m && m.pinned) { try { G.tg('unpinChatMessage', { chat_id: chat, message_id: m.mid }); } catch (e) {} } }
function edit(chat, m, room, over) {
  return G.tg('editMessageText', { chat_id: chat, message_id: m.mid, parse_mode: 'HTML', text: head(room, over), reply_markup: kb(room) });
}

let busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    if (!S().on) return;
    const R = G.rooms(); if (!R) return;
    for (const chat of groups()) {
      const m = msgs.get(chat);
      if (!m) { const p0 = pick(null); if (!p0) continue; const nm = await send(chat, p0); if (nm) msgs.set(chat, nm); continue; }
      const room = R.get(m.room);
      if (!room) { msgs.delete(chat); continue; }
      if (room.finished) {
        if (!m.over) { m.over = Date.now(); m.sig = sigOf(room, true); await edit(chat, m, room, true); continue; }
        if (Date.now() - m.over < HOLD) continue;
        const nx = pick(m.room); if (!nx) continue;
        if (Date.now() - m.at > RESEND) { unpin(chat, m); const nm = await send(chat, nx); if (nm) msgs.set(chat, nm); continue; }
        m.room = String(nx.id); m.sig = sigOf(nx, false); m.over = 0;
        await edit(chat, m, nx, false); continue;
      }
      const sg = sigOf(room, false);
      if (sg === m.sig) continue;
      m.sig = sg; await edit(chat, m, room, false);
    }
  } catch (e) { console.log('[tvgrp]', e.message); }
  finally { busy = false; }
}
function start() {
  if (start._t) return; start._t = setInterval(() => { tick(); }, TICK); start._t.unref && start._t.unref();
}
// ⚙️ /efir — yoqish/o'chirish (faqat bot admini)
async function cmd(msg) {
  const uid = String(msg.from && msg.from.id || '');
  if (!ADM().includes(uid)) return G.tg('sendMessage', { chat_id: msg.chat.id, text: 'Bu buyruq faqat admin uchun.' });
  const s = S(); s.on = !s.on; try { store.save && store.save(); } catch (e) {}
  if (!s.on) { for (const [chat, m] of msgs) { unpin(chat, m); try { await G.tg('deleteMessage', { chat_id: chat, message_id: m.mid }); } catch (e) {} } msgs.clear(); }
  return G.tg('sendMessage', { chat_id: msg.chat.id, text: s.on ? '📺 Jonli efir yoqildi — reytingi eng yuqori faol o‘yin shu yerda ko‘rsatiladi.' : '📺 Jonli efir o‘chirildi.' });
}
function onCallback(q) { try { G.tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Tomosha qilish uchun pastdagi tugmani bosing' }); } catch (e) {} return true; }

module.exports = { start, tick, cmd, onCallback, pick, groups };
