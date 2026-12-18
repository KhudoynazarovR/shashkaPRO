'use strict';
// igpost.js — 🎬 yangi Instagram video chiqqanda xabar: bot a'zolariga (shaxsiy kod bilan), Telegram guruhlarga va kanalga.
// Kuniga bitta tarqatma. Holat kv 'igpost': ko'rilgan videolar, oxirgi tarqatma kuni va shaxsiy xabarlar navbati (server qayta yongach davom etadi).
// A'zo «🔕 Bunday xabarlarni o'chirish» tugmasi bilan o'chirib qo'yishi mumkin (notify.js, 'ig' turi).
const store = require('./store.js');
const tg = (m, p) => { try { return require('./gcard.js').tg(m, p); } catch (e) { return Promise.resolve(null); } };
const BOT = () => (process.env.BOT_USERNAME || 'DraughtsPRObot').replace(/^@/, '');
const CHANNEL = () => process.env.IG_POST_CHANNEL || process.env.T_CHANNEL || '@Draughts_uz';
const RATE_MS = 50;   // ~20 xabar/soniya — Telegram cheklovidan (30/s) past
const DAY_OFF = 5 * 3600e3;
const dayKey = t => new Date(t + DAY_OFF).toISOString().slice(0, 10);
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

let P = null, running = false;
const blank = () => ({ seen: [], day: '', job: null, init: false });
async function load() { if (P) return P; let v = null; try { v = await store.kvGet('igpost'); } catch (e) {} P = Object.assign(blank(), v && typeof v === 'object' ? v : {}); return P; }
async function save() { if (P) { try { await store.kvSet('igpost', P); } catch (e) {} } }

function title(m) { const t = String(m.cap || '').split('\n')[0].replace(/#\S+/g, '').trim(); return t.length > 70 ? t.slice(0, 69) + '…' : t; }
function dmText(m, code) {
  return '<b>Yangi video! Izoh yozing — 50 tanga oling</b>' + (title(m) ? '\n' + esc(title(m)) : '') + '\n\n' +
    '1. Kodingizni nusxalang: <code>' + esc(code) + '</code>\n<i>(kod ustiga bossangiz, nusxalanadi)</i>\n' +
    '2. Instagram’da shu videoning izohiga kodni yozing\n' +
    '3. 5 daqiqada hisobingizga <b>50 tanga</b> tushadi';
}
function groupText(m) {
  return '<b>Yangi video! Izoh yozing — 50 tanga oling</b>' + (title(m) ? '\n' + esc(title(m)) : '') + '\n\n' +
    '1. «Kodni olish» tugmasini bosing — bot shaxsiy kodingizni yuboradi\n' +
    '2. Kodni nusxalab, Instagram’da videoning izohiga yozing\n' +
    '3. 5 daqiqada <b>50 tanga</b> tushadi';
}
function dmKb(m, code) { return { inline_keyboard: [[{ text: 'Kodni nusxalash', copy_text: { text: code } }], [{ text: 'Instagram’da izoh yozish', url: m.url }]] }; }
function groupKb(m) { return { inline_keyboard: [[{ text: 'Kodni olish', url: 'https://t.me/' + BOT() + '?start=igcode' }], [{ text: 'Instagram’da ochish', url: m.url }]] }; }

async function groups() {
  const set = new Set((store.db.groups || []).map(String));
  for (const id of String(process.env.T_GROUPS || '').split(',').map(s => s.trim()).filter(Boolean)) set.add(id);
  return [...set].filter(id => /^-\d+$/.test(id));
}
// rasm bir marta yuklanadi, keyin file_id ishlatiladi
async function sendPhoto(chat, photo, caption, kb, cat) {
  const p = { chat_id: chat, photo, caption, parse_mode: 'HTML', reply_markup: kb }; if (cat) p._cat = cat;
  let r = await tg('sendPhoto', p);
  if (r && r.error_code === 429) { await new Promise(res => setTimeout(res, ((r.parameters || {}).retry_after || 2) * 1000 + 200)); const p2 = { chat_id: chat, photo, caption, parse_mode: 'HTML', reply_markup: kb }; if (cat) p2._cat = cat; r = await tg('sendPhoto', p2); }
  if (r && !r.ok && r.error_code === 400 && /photo|wrong file|failed to get/i.test(r.description || '')) { const p3 = { chat_id: chat, text: caption, parse_mode: 'HTML', reply_markup: kb }; if (cat) p3._cat = cat; r = await tg('sendMessage', p3); }
  return r;
}
const fileIdOf = r => { try { const ph = r.result.photo; return ph[ph.length - 1].file_id; } catch (e) { return ''; } };

function recipients() {
  const us = store.users() || {};
  return Object.keys(us).filter(id => /^\d{4,}$/.test(id) && us[id] && !us[id].bot && !us[id].ntfOff && us[id].ntfOn !== false && !(us[id].nf && us[id].nf.ig === false));
}

// shaxsiy xabarlar navbati: fon rejimida, sekundiga ~20 ta
async function runJob() {
  if (running) return; running = true;
  try {
    await load(); const j = P.job; if (!j) return;
    const ig = require('./igsync.js'); const m = j.m;
    while (j.pos < j.ids.length) {
      const uid = j.ids[j.pos];
      try {
        const code = await ig.codeOf(uid, true);
        const r = await sendPhoto(uid, j.photo || m.th, dmText(m, code), dmKb(m, code), 'ig');
        if (r && r.ok) { j.sent++; if (!j.photo) j.photo = fileIdOf(r); } else if (r === null) j.skipped++; else j.failed++;
      } catch (e) { j.failed++; }
      j.pos++;
      if (j.pos % 50 === 0) await save();
      await new Promise(res => setTimeout(res, RATE_MS));
    }
    j.done = Date.now(); console.log('[igpost] tarqatma tugadi:', j.sent, 'yuborildi,', j.failed, 'xato,', j.skipped, 'o‘chirilgan');
    P.last = { id: m.id, sent: j.sent, failed: j.failed, skipped: j.skipped, at: j.done }; P.job = null; await save();
  } finally { running = false; }
}

// guruh va kanalga e'lon, keyin a'zolarga navbat
async function announce(m, opts) {
  opts = opts || {}; await load();
  const out = { groups: 0, channel: false, users: 0 };
  if (!opts.onlyUid) {
    for (const g of await groups()) { const r = await sendPhoto(g, m.th, groupText(m), groupKb(m)); if (r && r.ok) out.groups++; await new Promise(res => setTimeout(res, 120)); }
    const rc = await sendPhoto(CHANNEL(), m.th, groupText(m), groupKb(m)); out.channel = !!(rc && rc.ok);
  }
  const ids = opts.onlyUid ? [String(opts.onlyUid)] : recipients();
  P.job = { m: { id: m.id, url: m.url, th: m.th, cap: m.cap }, ids, pos: 0, sent: 0, failed: 0, skipped: 0, at: Date.now(), photo: '' };
  out.users = ids.length; await save(); runJob().catch(e => console.log('[igpost]', e.message));
  return out;
}

// igsync.poll() dan keyin chaqiriladi: yangi videoni topadi
async function check(media) {
  await load();
  const vids = (media || []).filter(m => /REELS|VIDEO/i.test(String(m.type || '')) && m.url);
  if (!P.init) { P.seen = vids.map(m => m.id); P.init = true; await save(); return null; }   // birinchi ishga tushishda eski videolar tarqatilmaydi
  const fresh = vids.filter(m => !P.seen.includes(m.id));
  if (!fresh.length) { if (P.job && !running) runJob().catch(() => {}); return null; }
  P.seen = vids.map(m => m.id).concat(P.seen).filter((v, i, a) => a.indexOf(v) === i).slice(0, 200);
  const today = dayKey(Date.now());
  if (P.day === today || P.job) { await save(); return null; }   // kuniga bitta tarqatma
  P.day = today; await save();
  return announce(fresh[0]);
}

// /start igcode — guruhdagi «Kodni olish» tugmasi
async function sendCode(chatId, from) {
  const ig = require('./igsync.js'); const code = await ig.codeOf(String(from.id), true);
  const m = ((await ig.media()) || []).find(x => /REELS|VIDEO/i.test(String(x.type || '')) && x.url);
  const kb = [[{ text: 'Kodni nusxalash', copy_text: { text: code } }]]; if (m) kb.push([{ text: 'Instagram’da izoh yozish', url: m.url }]);
  return tg('sendMessage', { chat_id: chatId, parse_mode: 'HTML', reply_markup: { inline_keyboard: kb },
    text: 'Sizning shaxsiy kodingiz: <code>' + esc(code) + '</code>\n<i>(kod ustiga bossangiz, nusxalanadi)</i>\n\n1. Kodni Instagram’da videoning izohiga yozing\n2. 5 daqiqada <b>50 tanga</b> tushadi\n\nHar video uchun bir marta, kod har doim shu.' });
}

// admin: /igpost — holat; /igpost sinov — oxirgi videoni faqat o'zingizga; /igpost yubor — hammaga hozir (kunlik cheklovsiz)
async function cmd(msg, text) {
  const from = String(msg.from && msg.from.id), adm = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim());
  if (!adm.includes(from)) return false;
  await load(); const arg = String(text || '').trim().split(/\s+/)[1] || '';
  const say = t => tg('sendMessage', { chat_id: msg.chat.id, text: t });
  const m = ((await require('./igsync.js').media()) || []).find(x => /REELS|VIDEO/i.test(String(x.type || '')) && x.url);
  if (/^sinov$/i.test(arg)) { if (!m) return say('Video topilmadi'), true; await announce(m, { onlyUid: from }); await say('Sinov xabari sizga yuborildi.'); return true; }
  if (/^yubor$/i.test(arg)) { if (!m) return say('Video topilmadi'), true; if (P.job) return say('Tarqatma davom etmoqda: ' + P.job.pos + '/' + P.job.ids.length), true; P.day = dayKey(Date.now()); const r = await announce(m); await say('Yuborilmoqda: ' + r.groups + ' guruh, kanal ' + (r.channel ? 'ha' : 'yo‘q') + ', ' + r.users + ' a’zo (~' + Math.ceil(r.users * RATE_MS / 1000) + ' soniya)'); return true; }
  const j = P.job, l = P.last;
  await say('Video xabarlari\n' + (j ? 'Hozir: ' + j.pos + '/' + j.ids.length + ' (' + j.sent + ' yuborildi)\n' : '') + (l ? 'Oxirgi: ' + l.sent + ' yuborildi, ' + l.failed + ' xato, ' + l.skipped + ' o‘chirgan\n' : '') + 'Oxirgi tarqatma kuni: ' + (P.day || '—') + '\n\n/igpost sinov — o‘zingizga sinov\n/igpost yubor — hammaga hozir');
  return true;
}

module.exports = { check, announce, runJob, sendCode, cmd, _t: { dmText, groupText, dmKb, groupKb, recipients, dayKey, reset: () => { P = null; running = false; } } };
