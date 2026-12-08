'use strict';
// kanal.js — 📣 Telegram kanalga kuniga 1 ta masala (09:00, Toshkent). Javob kanalda chiqmaydi — ilovaga kirib yechiladi; birinchi 3 kishi +5 🪙, keyingilar +1,
// kunlik TOP — yechish tartibida (birinchi yechgan 1-o'rin), 21:00 da. Eski: 5 ta masala va javoblar,
// kunlik / haftalik / oylik TOP yechuvchilar (rasm + tangalar), «Do'stga yuborish» kartasi (inline) va taklif mukofotlari.
// Holat store.db.chan da. Admin: /kanal (holat), /kanal on|off, /kanal test, /kanal @kanal
const store = require('./store.js');
const BOT = process.env.BOT_USERNAME || 'DraughtsPRObot';
const APP = (process.env.TG_APP_LINK || ('https://t.me/' + BOT + '/' + (process.env.APP_NAME || 'play'))).replace(/\/$/, '');
const SLOTS = [['09:00', '22:45', 2]];   // [post vaqti, kun oxiri (javob kanalda chiqmaydi), qiyinlik]
const DLV = [3, 1, 1, 2, 2, 2, 3];   // hafta kuni bo'yicha qiyinlik: Du-Se oson, Ch-Ju o'rta, Sh-Ya qiyin
const PRZ = { d: [], w: [200, 120, 80], m: [500, 300, 200] }, REST = { w: 20, m: 20 }, PREM = { w: 7, m: 30 };
const BONUS = 0, FAST = 0, INV = 10, INV_NEW = 30, NEWBIE = 20;
const LV = { 1: '🟢 Oson', 2: '🟡 O‘rta', 3: '🔴 Qiyin' };
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];

const tg = (m, p) => { try { return require('./gcard.js').tg(m, p); } catch (e) { return Promise.resolve(null); } };
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const xml = s => esc(s).replace(/"/g, '&quot;');
const nm = u => String((u && u.name) || 'O‘yinchi').slice(0, 22);
const ADM = () => (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);

// ---------- Toshkent vaqti
function T(t) {
  const d = new Date((t || Date.now()) + 5 * 3600e3), day = d.toISOString().slice(0, 10), hm = d.toISOString().slice(11, 16);
  const th = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); th.setUTCDate(th.getUTCDate() + 4 - (th.getUTCDay() || 7));
  const wk = th.getUTCFullYear() + '-W' + String(Math.ceil(((th - Date.UTC(th.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0');
  const nx = new Date(d.getTime() + 864e5);
  return { day, hm, dow: d.getUTCDay(), wk, mon: day.slice(0, 7), lastDay: nx.getUTCMonth() !== d.getUTCMonth(), dd: d.getUTCDate() + '-' + OY[d.getUTCMonth()] };
}
function S() {
  const d = store.db; d.chan = d.chan || {};
  const s = d.chan;
  if (s.on === undefined) s.on = true;
  s.ch = s.ch || process.env.PZ_CHANNEL || '@Draughts_uz';
  s.used = s.used || []; s.done = s.done || {}; s.posts = s.posts || {}; s.pts = s.pts || {}; s.inv = s.inv || {}; s.card = s.card || {}; s.refd = s.refd || {};
  return s;
}
function prune(s) {
  const now = Date.now();
  for (const k of Object.keys(s.posts)) if (now - (s.posts[k].at || 0) > 3 * 864e5) delete s.posts[k];
  const keepD = new Set([0, 1, 2].map(i => T(now - i * 864e5).day));
  for (const k of Object.keys(s.done)) { const m = /(\d{4}-\d\d-\d\d)/.exec(k); if (m && !keepD.has(m[1])) delete s.done[k]; }
  for (const o of [s.pts, s.inv]) {
    const ks = Object.keys(o);
    for (const p of ['d:', 'w:', 'm:']) ks.filter(k => k.startsWith(p)).sort().slice(0, -3).forEach(k => delete o[k]);
  }
  if (s.used.length > 6000) s.used = s.used.slice(-6000);
  const rk = Object.keys(s.refd); if (rk.length > 20000) rk.slice(0, rk.length - 20000).forEach(k => delete s.refd[k]);
  const ck = Object.keys(s.card); if (ck.length > 300) ck.slice(0, ck.length - 300).forEach(k => delete s.card[k]);
}

// ---------- masala tanlash: kun davomida osondan qiyinga, ishlatilmaganlardan
function pick(s, lv) {
  const used = new Set(s.used), fo = new Set(s.folders || []);
  const pcs = p => { let n = 0; p.board.forEach(r => r.forEach(v => { if (v) n++; })); return n; };
  let all = (store.db.puzzles || []).filter(p => p && p.id && p.board && !p.chBad && (p.sol || (p.sols && p.sols[0])) && !used.has(p.id) && (!fo.size || fo.has(p.folder)));
  { const rich = all.filter(p => pcs(p) >= 6 && (p.sol || p.sols[0]).length >= 3); if (rich.length) all = rich; }   // juda oddiy (kam donali, 1 yurishli) masalalar chiqmaydi
  if (!all.length && fo.size && (store.db.puzzles || []).some(p => fo.has(p.folder) && !p.chBad)) { s.used = s.used.filter(id => !(store.db.puzzles || []).some(p => p.id === id && fo.has(p.folder))); return pick(s, lv); }   // tanlangan papkalar tugadi — qaytadan
  if (!all.length) { if (!s.used.length || fo.size) return null; s.used = []; return pick(s, lv); }
  const len = p => (p.sol || p.sols[0]).length;
  let c = all.filter(p => (p.level || 2) === lv && len(p) <= (lv === 1 ? 14 : 30));
  if (!c.length) c = all.filter(p => (p.level || 2) === lv);
  if (!c.length) c = all;
  return c[Math.floor(Math.random() * c.length)];
}
// 🧠 kanalga chiqishidan oldin tekshiruv: King Kong dvigateli birinchi yurishni ham shunday topadimi
function firstMove(p) {
  try {
    const R = require('./kkrules.js'), sol = p.sol || p.sols[0];
    const b = []; p.board.forEach(r => r.forEach(v => b.push(v === 1 ? 1 : v === 2 ? -1 : v === 3 ? 2 : v === 4 ? -2 : 0)));
    const side = p.side === 'b' ? -1 : 1;
    for (const m of R.moves(b, side)) { const pts = [m.from].concat(m.path && m.path.length ? m.path : [m.to]); let ok = true; for (let k = 1; k < pts.length; k++) { const st = sol[k - 1]; if (!st || st[0] * 8 + st[1] !== pts[k - 1] || st[2] * 8 + st[3] !== pts[k]) { ok = false; break; } } if (ok) return { b, side, from: m.from, to: m.to, n: R.moves(b, side).length }; }
  } catch (e) {}
  return null;
}
// yechim oxirigacha qoidaga mos yuriladimi va oxirida yechuvchi oldinda (yoki raqibda yurish qolmagan)mi
function finalOk(p) {
  try {
    const R = require('./kkrules.js'), sol = p.sol || p.sols[0];
    let b = []; p.board.forEach(r => r.forEach(v => b.push(v === 1 ? 1 : v === 2 ? -1 : v === 3 ? 2 : v === 4 ? -2 : 0)));
    const me = p.side === 'b' ? -1 : 1; let side = me, i = 0;
    while (i < sol.length) {
      let hit = null;
      for (const m of R.moves(b, side)) { const pts = [m.from].concat(m.path && m.path.length ? m.path : [m.to]); let ok = true; for (let k = 1; k < pts.length; k++) { const st = sol[i + k - 1]; if (!st || st[0] * 8 + st[1] !== pts[k - 1] || st[2] * 8 + st[3] !== pts[k]) { ok = false; break; } } if (ok) { hit = [m, pts.length - 1]; break; } }
      if (!hit) return -1;   // yechim qoidaga zid
      b = hit[0].board; side = -side; i += hit[1];
    }
    if (p.goal === 'draw') return 1;
    if (!R.moves(b, side).length && side !== me) return 1;
    let d = 0; for (const v of b) d += v * me > 0 ? (Math.abs(v) === 2 ? 3 : 1) : v * me < 0 ? -(Math.abs(v) === 2 ? 3 : 1) : 0;
    return d >= 1 ? 1 : 0;
  } catch (e) { return 0; }
}
function engineOk(p) {
  return new Promise(res => {
    const f = firstMove(p); if (!f) return res(false);
    const fo = finalOk(p); if (fo < 0) return res(false); if (fo > 0) return res(true);   // oxirida yechuvchi oldinda — yaxshi masala
    if (f.n === 1) return res(true);   // yagona yurish — tekshirish shart emas
    let done = false; const t = setTimeout(() => { if (!done) { done = true; res(true); } }, 20000);   // dvigatel javob bermasa — o'tkazamiz
    try {
      require('./kestoai.js').move({ board: f.b, side: f.side, time: 3, book: false }, r => {
        if (done) return; done = true; clearTimeout(t);
        if (!r || typeof r.from !== 'number') return res(true);   // dvigatel band/tayyor emas — to'xtatmaymiz
        res(r.from === f.from && r.to === f.to);
      });
    } catch (e) { done = true; clearTimeout(t); res(true); }
  });
}
async function pickChecked(s, lv) {
  let last = null;
  for (let k = 0; k < 6; k++) {
    const p = pick(s, lv); if (!p) return last;
    last = p;
    if (await engineOk(p)) return p;
    p.chSkip = (p.chSkip || 0) + 1; if (p.chSkip >= 2) p.chBad = 1;   // ikki marta shubhali chiqsa — kanal uchun yaroqsiz
    s.used.push(p.id);
    console.log('[kanal] dvigatel bilan mos kelmadi, boshqasi tanlanadi:', p.id);
  }
  return last;
}
// yechim → "1. c3-d4 f6-g5 2. ..." (urishlar bitta yurish bo'lib)
function notation(p) {
  try {
    const R = require('./kkrules.js'), sol = p.sol || p.sols[0], SQ = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
    let b = []; p.board.forEach(r => r.forEach(v => b.push(v === 1 ? 1 : v === 2 ? -1 : v === 3 ? 2 : v === 4 ? -2 : 0)));
    let side = p.side === 'b' ? -1 : 1, i = 0, n = 0; const out = [];
    while (i < sol.length) {
      const L = R.moves(b, side); let hit = null;
      for (const m of L) { const pts = [m.from].concat(m.path && m.path.length ? m.path : [m.to]); let ok = true; for (let k = 1; k < pts.length; k++) { const st = sol[i + k - 1]; if (!st || st[0] * 8 + st[1] !== pts[k - 1] || st[2] * 8 + st[3] !== pts[k]) { ok = false; break; } } if (ok) { hit = [m, pts]; break; } }
      if (!hit) break;
      const s1 = hit[1].map(SQ).join(hit[0].caps.length ? ':' : '-');
      if (side === (p.side === 'b' ? -1 : 1)) out.push((++n) + '. ' + s1); else out.push(s1);
      b = hit[0].board; side = -side; i += hit[1].length - 1;
    }
    return out.join(' ');
  } catch (e) { return ''; }
}

// ---------- rasmlar (sharp + svg)
function sharp() { try { return require('sharp'); } catch (e) { return null; } }
function boardSvg(p, top, bottom, sub) {
  let svg = require('./puzimg.js').svgBoard(p.board, p.side, null);
  // kvadrat: Telegram chatda rasmni kesmaydi
  const B = +/width="(\d+)"/.exec(svg)[1], H1 = 80, H2 = sub ? 100 : 76, P = (H1 + H2) / 2, W = B + P * 2, H = B + H1 + H2;   // aniq kvadrat
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">'
    + '<defs><linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1a6e"/><stop offset="1" stop-color="#14093f"/></linearGradient></defs>'
    + '<rect width="' + W + '" height="' + H + '" fill="url(#bg1)"/>'
    + '<text x="' + W / 2 + '" y="54" font-family="DejaVu Sans, Arial" font-weight="700" font-size="38" fill="#ffd54a" text-anchor="middle">' + xml(top) + '</text>'
    + '<g transform="translate(' + P + ',' + H1 + ')">' + inner + '</g>'
    + '<text x="' + W / 2 + '" y="' + (B + H1 + 46) + '" font-family="DejaVu Sans, Arial" font-weight="700" font-size="34" fill="#ffffff" text-anchor="middle">' + xml(bottom) + '</text>'
    + (sub ? '<text x="' + W / 2 + '" y="' + (B + H1 + 84) + '" font-family="DejaVu Sans, Arial" font-size="26" fill="#b9a8ff" text-anchor="middle">' + xml(sub) + '</text>' : '')
    + '</svg>';
}
async function png(svg) { const sh = sharp(); if (!sh) return null; return sh(Buffer.from(svg)).png().toBuffer(); }
async function sendPhoto(chat, buf, caption, kb, extra) {
  const T0 = process.env.BOT_TOKEN; if (!T0) return null;
  if (!buf) return tg('sendMessage', Object.assign({ chat_id: chat, text: caption, parse_mode: 'HTML', reply_markup: kb, link_preview_options: { is_disabled: true } }, extra || {}));
  const fd = new FormData();
  fd.append('chat_id', String(chat)); fd.append('caption', caption); fd.append('parse_mode', 'HTML');
  if (kb) fd.append('reply_markup', JSON.stringify(kb));
  for (const [k, v] of Object.entries(extra || {})) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  fd.append('photo', new Blob([buf], { type: 'image/png' }), 'pz.png');
  return fetch('https://api.telegram.org/bot' + T0 + '/sendPhoto', { method: 'POST', body: fd }).then(r => r.json()).catch(() => null);
}
const fileId = r => { try { const a = r.result.photo; return a[a.length - 1].file_id; } catch (e) { return ''; } };
const goTxt = p => (p.side === 'b' ? '⚫ Qora' : '⚪ Oq') + ' yuradi va ' + (p.goal === 'draw' ? 'durangga olib chiqadi' : 'yutadi');
const solveUrl = (id, ref) => APP + '?startapp=pz_' + id + (ref ? '-r' + ref : '');

// ---------- masala posti
async function postSlot(i, chat, test) {
  if(!test)return {ok:false,description:'Kanalga yangi masala yuborish o‘chirilgan'};
  const s = S(), t = T(), lv = DLV[t.dow] || SLOTS[i][2], p = test ? pick(s, lv) : await pickChecked(s, lv);
  if (!p) return null;
  const { buf, cap, kb } = await postParts(p, i, lv, t);
  const r = await sendPhoto(chat || s.ch, buf, cap, kb);
  if (!r || !r.ok) { console.log('[kanal] post xato:', r && r.description); return r; }
  if (!test) {
    const key = t.day + '#' + i;
    s.used.push(p.id);
    s.posts[key] = { pid: p.id, mid: r.result.message_id, at: Date.now(), ans: 0, sv: {}, first: [], slot: i };
    store.save();
    adminCopy(key, r);
  }
  return r;
}
async function postParts(p, i, lv, t) {
  const sv = boardSvg(p, 'KUNNING MASALASI · ' + t.dd, '@' + BOT, LV[p.level || lv].replace(/^\S+ /, '') + (p.author ? ' · ' + p.author : ''));
  let buf = null; try { buf = await png(sv); } catch (e) { console.log('[kanal] rasm:', e.message); }
  const cap = '🧩 <b>Kunning masalasi · ' + t.dd + '</b>\n' + goTxt(p) + '\n' + LV[p.level || lv] + (p.author ? ' · ✍️ ' + esc(p.author) : '')
    + '\n\n🪙 Birinchi 3 kishiga: <b>+5 tanga</b> · keyingilarga: <b>+1</b>'
    + '\n🏅 Kunlik TOP — kim birinchi yechsa, o‘sha 1-o‘rin (21:00 da e’lon)'
    + '\n🔒 Javob faqat ilovada — «🧩 Yechish» ni bosing'
    + '\n📤 Do‘stingizga yuboring — u yechsa sizga +' + INV + ' 🪙 (yangi o‘yinchi bo‘lsa +' + INV_NEW + ')'
    + '\n\n#masala #shashka';
  const kb = { inline_keyboard: [[{ text: '🧩 Yechish', url: solveUrl(p.id) }, { text: '📤 Do‘stga yuborish', url: 'https://t.me/' + BOT + '?start=sh_' + p.id }]] };
  return { buf, cap, kb };
}
// 🛠 adminga post nusxasi — tahrirlash / yangilash / almashtirish tugmalari bilan
function adminKb(key, pid) {
  return { inline_keyboard: [[{ text: '✏️ Tahrirlash (ilovada)', url: solveUrl(pid) }], [{ text: '🔄 Kanalda yangilash', callback_data: 'kn:u:' + key }, { text: '🔁 Almashtirish', callback_data: 'kn:r:' + key }]] };
}
async function adminCopy(key, r) {
  const s = S(), P = s.posts[key]; if (!P) return;
  const p = (store.db.puzzles || []).find(x => x.id === P.pid) || {}, fid = fileId(r);
  const cap = '🛠 <b>Kanal posti</b> · ' + SLOTS[P.slot][0] + '\n🧩 ' + esc(p.title || p.id) + (p.folder ? ' · 📁 ' + esc(p.folder) : '') + '\n<code>' + esc(notation(p) || '') + '</code>'
    + '\n\nXato bo‘lsa: ✏️ ilovada tahrirlang → 🔄 Yangilash. Yaroqsiz bo‘lsa: 🔁 Almashtirish (boshqa masala chiqadi, bu masala kanalga qayta tushmaydi).';
  for (const a of ADM()) { if (fid) tg('sendPhoto', { chat_id: a, photo: fid, caption: cap.slice(0, 1000), parse_mode: 'HTML', reply_markup: adminKb(key, P.pid) }); else tg('sendMessage', { chat_id: a, text: cap, parse_mode: 'HTML', reply_markup: adminKb(key, P.pid) }); }
}
// 🔄 tahrirlangan masala bilan kanal postini yangilash (post o'chmaydi)
async function refresh(key) {
  const s = S(), P = s.posts[key]; if (!P) return 'Post topilmadi';
  const p = (store.db.puzzles || []).find(x => x.id === P.pid); if (!p) return 'Masala o‘chirilgan — 🔁 Almashtirish ni bosing';
  const t = T(P.at), { buf, cap, kb } = await postParts(p, P.slot, SLOTS[P.slot][2], t);
  const T0 = process.env.BOT_TOKEN; if (!T0) return 'BOT_TOKEN yo‘q';
  let r;
  if (buf) {
    const fd = new FormData();
    fd.append('chat_id', String(s.ch)); fd.append('message_id', String(P.mid));
    fd.append('media', JSON.stringify({ type: 'photo', media: 'attach://ph', caption: cap, parse_mode: 'HTML' }));
    fd.append('reply_markup', JSON.stringify(kb));
    fd.append('ph', new Blob([buf], { type: 'image/png' }), 'pz.png');
    r = await fetch('https://api.telegram.org/bot' + T0 + '/editMessageMedia', { method: 'POST', body: fd }).then(x => x.json()).catch(() => null);
  } else r = await tg('editMessageCaption', { chat_id: s.ch, message_id: P.mid, caption: cap, parse_mode: 'HTML', reply_markup: kb });
  if (r && r.ok) { delete s.card[p.id]; store.save(); return '✅ Kanal posti yangilandi'; }
  return '⚠️ ' + ((r && r.description) || 'yangilab bo‘lmadi');
}
// 🔁 yaroqsiz masalani kanaldan olib, o'rniga boshqasini qo'yish
async function replace(key) {
  return 'Kanalga yangi masala yuborish o‘chirilgan. Eski post o‘zgartirilmadi.';
  const s = S(), P = s.posts[key]; if (!P) return 'Post topilmadi';
  if (P.ans) return 'Javobi chiqib bo‘lgan — almashtirib bo‘lmaydi';
  const p = (store.db.puzzles || []).find(x => x.id === P.pid); if (p) { p.chBad = 1; }
  if (key.slice(0, 10) !== T().day) return 'Bu kechagi post';
  await tg('deleteMessage', { chat_id: s.ch, message_id: P.mid });
  delete s.posts[key]; store.save();
  const r = await postSlot(P.slot);
  return r && r.ok ? '✅ Almashtirildi: yangi masala kanalga chiqdi' : '⚠️ Yangi masala chiqmadi: ' + ((r && r.description) || '');
}
async function onCallback(q) {
  const v=/^kn:q:([\w-]+):([0-4])$/.exec(String(q.data||''));
  if(v){const text=qvote(S(),q,v[1],+v[2]);await tg('answerCallbackQuery',{callback_query_id:q.id,text,show_alert:true});return true;}
  const m = /^kn:([ur]):(\d{4}-\d\d-\d\d#\d)$/.exec(String(q.data || '')); if (!m) return false;
  const ans = (t, alert) => tg('answerCallbackQuery', { callback_query_id: q.id, text: t, show_alert: !!alert });
  if (!ADM().includes(String(q.from && q.from.id))) { await ans('Faqat admin'); return true; }
  await ans(m[1] === 'u' ? '⏳ Yangilanmoqda…' : '⏳ Almashtirilmoqda…');
  const res = m[1] === 'u' ? await refresh(m[2]) : await replace(m[2]);
  await tg('sendMessage', { chat_id: q.from.id, text: res });
  return true;
}
// ---------- javob posti
// === JAVOB VIDEOSI (patch-answer-video.js) ===
let _vidBusy = false;
// store masalasi -> reelgen formati [id, daraja, maqsad, doska(32 belgi), yurishlar(4 raqamdan), muallif]
function _toDk(p, lvl) {
  if (!p || !Array.isArray(p.board) || p.board.length !== 8) return null;
  if (p.side === 'b') return null;   // video faqat "oq yuradi" masalalar uchun
  const sol = p.sol || (p.sols && p.sols[0]);
  if (!sol || !sol.length) return null;
  let bs = '';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) bs += '.wbWB'.charAt(+(p.board[r] && p.board[r][c]) || 0);
  let mv = '';
  for (const st of sol) { if (!st || st.length < 4) return null; mv += String(st[0]) + String(st[1]) + String(st[2]) + String(st[3]); }
  return [p.id, lvl, p.goal === 'd' ? 'd' : 'w', bs, mv, p.author || ''];
}
async function _sendAnswer(s, P, p, txt) {
  const kb = { inline_keyboard: [[{ text: '🧩 Yechish', url: solveUrl(p.id) }]] };
  const reply = { message_id: P.mid, allow_sending_without_reply: true };
  const textOnly = () => tg('sendMessage', { chat_id: s.ch, text: txt, parse_mode: 'HTML', reply_parameters: reply, reply_markup: kb });
  if (process.env.ANSWER_VIDEO === '0' || _vidBusy) return textOnly();
  const _fs = require('fs'), _path = require('path'), _os = require('os');
  let r = null, sent = null;
  _vidBusy = true;
  try {
    const dk = _toDk(p, (SLOTS[P.slot || 0] || [])[2] || 2);
    if (!dk) return await textOnly();
    r = await require('./reelgen.js').make(dk, _path.join(_os.tmpdir(), 'kanal_ans_' + Date.now() + '.mp4'));
    const long = txt.length > 1000;
    const fd = new FormData();
    fd.append('chat_id', String(s.ch)); fd.append('supports_streaming', 'true');
    fd.append('caption', long ? txt.split('\n\n')[0].slice(0, 900) : txt); fd.append('parse_mode', 'HTML');
    fd.append('reply_parameters', JSON.stringify(reply)); fd.append('reply_markup', JSON.stringify(kb));
    if (r.dur) fd.append('duration', String(Math.round(r.dur)));
    fd.append('video', new Blob([_fs.readFileSync(r.file)], { type: 'video/mp4' }), 'javob.mp4');
    if (r.cover) fd.append('thumbnail', new Blob([r.cover], { type: 'image/jpeg' }), 'cover.jpg');
    sent = await fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN + '/sendVideo', { method: 'POST', body: fd }).then(x => x.json()).catch(e => ({ ok: false, description: e.message }));
    if (sent && sent.ok) { if (long) await textOnly(); return sent; }
    console.log('[kanal] javob videosi yuborilmadi:', sent && sent.description);
  } catch (e) { console.log('[kanal] javob videosi yasalmadi:', e && e.message); }
  finally { _vidBusy = false; if (r && r.file) { try { _fs.unlinkSync(r.file); } catch (e) {} } }
  return textOnly();
}
// === /JAVOB VIDEOSI ===
async function answer(key) {
  const s = S(), P = s.posts[key]; if (!P || P.ans) return;
  P.ans = Date.now(); store.save();
  const p = (store.db.puzzles || []).find(x => x.id === P.pid); if (!p) return;
  const us = store.users(), sv = Object.keys(P.sv), pre = sv.filter(u => P.sv[u][1]).length;
  const first = P.first.map(u => esc(nm(us[u]))).join(', ');
  const ti = T(P.at), ik = s.inv['d:' + ti.day] || {}, topInv = Object.entries(ik).sort((a, b) => b[1] - a[1])[0];
  const nx = SLOTS[(P.slot || 0) + 1];
  const txt = '✅ <b>Javob · ' + SLOTS[P.slot || 0][0] + ' dagi masala</b>\n<code>' + esc(notation(p) || '—') + '</code>\n\n'
    + '👥 Yechganlar: <b>' + sv.length + '</b>' + (sv.length ? ' (javobgacha ' + pre + ')' : '')
    + (first ? '\n⚡ Birinchilar: ' + first : '')
    + (topInv ? '\n📤 Bugun eng ko‘p do‘st olib kelgan: ' + esc(nm(us[topInv[0]])) + ' (' + topInv[1] + ')' : '')
    + '\n\n' + (nx ? '⏰ Keyingi masala — ' + nx[0] + ' da' : '🏅 Kunlik TOP — 22:50 da') + '\n🧩 O‘zingiz ham yechib ko‘ring 👇';
  await _sendAnswer(s, P, p, txt);
}

// ---------- reyting (rasm)
function topSvg(title, sub, rows) {
  const W = 900, RH = 64, H = 190 + Math.max(1, rows.length) * RH + 70;
  const MC = ['#ffd54a', '#d9dee6', '#e09a5f'];
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">'
    + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1a6e"/><stop offset="1" stop-color="#120838"/></linearGradient></defs>'
    + '<rect width="' + W + '" height="' + H + '" fill="url(#g)"/>'
    + '<text x="' + W / 2 + '" y="78" font-family="DejaVu Sans, Arial" font-weight="700" font-size="48" fill="#ffd54a" text-anchor="middle">' + xml(title) + '</text>'
    + '<text x="' + W / 2 + '" y="128" font-family="DejaVu Sans, Arial" font-size="28" fill="#b9a8ff" text-anchor="middle">' + xml(sub) + '</text>';
  if (!rows.length) s += '<text x="' + W / 2 + '" y="230" font-family="DejaVu Sans, Arial" font-size="32" fill="#fff" text-anchor="middle">Hali hech kim yo‘q — birinchi bo‘ling!</text>';
  rows.forEach((r, i) => {
    const y = 160 + i * RH;
    s += '<rect x="40" y="' + y + '" width="' + (W - 80) + '" height="' + (RH - 10) + '" rx="16" fill="' + (i < 3 ? 'rgba(255,213,74,0.13)' : 'rgba(255,255,255,0.06)') + '"/>'
      + '<circle cx="86" cy="' + (y + 27) + '" r="21" fill="' + (MC[i] || '#5b4bb5') + '"/>'
      + '<text x="86" y="' + (y + 37) + '" font-family="DejaVu Sans, Arial" font-weight="700" font-size="26" fill="' + (i < 3 ? '#2a1a6e' : '#fff') + '" text-anchor="middle">' + (i + 1) + '</text>'
      + '<text x="128" y="' + (y + 37) + '" font-family="DejaVu Sans, Arial" font-size="30" fill="#fff">' + xml(r.name) + '</text>'
      + (r.hm ? '<text x="' + (W - 64) + '" y="' + (y + 37) + '" font-family="DejaVu Sans, Arial" font-weight="700" font-size="30" fill="#ffd54a" text-anchor="end">' + xml(r.hm) + '</text>'
        : '<text x="' + (W - 64) + '" y="' + (y + 37) + '" font-family="DejaVu Sans, Arial" font-weight="700" font-size="30" fill="#ffd54a" text-anchor="end">' + r.n + ' ta masala</text>');
  });
  return s + '<text x="' + W / 2 + '" y="' + (H - 26) + '" font-family="DejaVu Sans, Arial" font-size="26" fill="#ffffff" text-anchor="middle">@' + BOT + ' · ShashkaPRO</text></svg>';
}
function rank(o) { return Object.entries(o || {}).map(([u, v]) => ({ u, p: v[0], t: v[1], n: v[2] || 0 })).sort((a, b) => b.p - a.p || a.t - b.t).filter(r => r.p > 0); }
async function topPost(kind, test) {
  const s = S(), t = T(), key = kind === 'd' ? 'd:' + t.day : kind === 'w' ? 'w:' + t.wk : 'm:' + t.mon;
  const dayP = kind === 'd' ? Object.values(s.posts).filter(x => T(x.at).day === t.day)[0] : null;
  const us = store.users(), E = require('./economy.js'), PZ = PRZ[kind];
  const R = kind === 'd' ? (dayP ? Object.entries(dayP.sv).sort((a, b) => a[1][0] - b[1][0]).slice(0, 10).map(([u, v]) => ({ u, p: 1, t: v[0], n: 1 })) : [])   // kunlik — bugungi masalani yechish tartibida
    : rank(s.pts[key]).slice(0, 10);
  const title = kind === 'd' ? '🏅 KUNLIK TOP · ' + t.dd : kind === 'w' ? '🏆 HAFTALIK TOP' : '👑 OYLIK TOP · ' + OY[+t.mon.slice(5) - 1];
  const hmOf = r => dayP && dayP.sv[r.u] ? T(dayP.at + dayP.sv[r.u][0] * 1000).hm : '';
  const rows = R.map(r => ({ name: nm(us[r.u]), p: r.p, n: r.n, hm: kind === 'd' ? hmOf(r) : '' }));
  let buf = null; try { buf = await png(topSvg(title.replace(/^\S+ /, ''), kind === 'd' ? 'Yechish tartibida · birinchi yechgan — 1-o‘rin' : 'Eng yaxshi masala yechuvchilar', rows)); } catch (e) { console.log('[kanal] top rasm:', e.message); }
  const lines = [];
  R.forEach((r, i) => {
    const c = PZ[i] || ((kind !== 'd' && i < 10) ? REST[kind] : 0), prem = i === 0 && PREM[kind];
    lines.push((['🥇', '🥈', '🥉'][i] || (i + 1) + '.') + ' ' + esc(nm(us[r.u])) + ' — ' + (kind === 'd' ? '⏱ ' + (hmOf(r) || '—') : r.n + ' ta masala') + (c ? ' · +' + c + ' 🪙' : '') + (prem ? ' + 👑 ' + prem + ' kun' : ''));
    if (test || kind === 'd') return;   // kunlik — faqat ro'yxat (yechganda tanga allaqachon olingan)
    if (c) E.add(r.u, c, 'chan_top_' + kind);
    if (prem && us[r.u]) require('./premium.js').grant(us[r.u], prem, 'chan_top_' + kind);
    tg('sendMessage', { _cat: 'ach', chat_id: r.u, text: '🏆 Tabriklaymiz! ' + (kind === 'd' ? 'Kunlik' : kind === 'w' ? 'Haftalik' : 'Oylik') + ' masala reytingida ' + (i + 1) + '-o‘rin' + (c ? ': +' + c + ' 🪙' : '') + (prem ? ' va 👑 ' + prem + ' kunlik Premium' : '') + '!' });
  });
  let inv = '';
  if (kind === 'w') {
    const iv = Object.entries(s.inv['w:' + t.wk] || {}).sort((a, b) => b[1] - a[1])[0];
    if (iv && iv[1] > 0) {
      inv = '\n\n📤 <b>Haftaning taklif chempioni:</b> ' + esc(nm(us[iv[0]])) + ' — ' + iv[1] + ' do‘st · 👑 7 kun Premium';
      if (!test && us[iv[0]]) { require('./premium.js').grant(us[iv[0]], 7, 'chan_inv_w'); tg('sendMessage', { _cat: 'ach', chat_id: iv[0], text: '📤 Siz haftaning taklif chempionisiz! 👑 7 kunlik Premium sovg‘a qilindi.' }); }
    }
  }
  const cap = '<b>' + title + '</b>\n\n' + (lines.join('\n') || 'Bugun hali hech kim yechmadi — ertaga birinchi bo‘ling!') + inv
    + (kind === 'd' && R.length ? '\n\n👥 Bugun ' + Object.keys((dayP && dayP.sv) || {}).length + ' kishi yechdi · 🥇🥈🥉 +5 🪙, qolganlarga +1 🪙' : '')
    + (qstate(s).config?'\n\n🧩 Yangi viktorina guruh jadvali bo‘yicha':'\n\n🧩 Har kuni 12:00 va 17:00 da yangi viktorina') + (kind === 'd' ? '\n🏆 Haftalik TOP — yakshanba 22:55 · 👑 Oylik — oy oxirida' : '');
  let r=null; for(const id of (test?[test]:await qgroupTargets())){const v=await sendPhoto(id,buf,cap,{inline_keyboard:[[{text:'🎮 ShashkaPRO',url:APP}]]});if(v?.ok)r=v;}
  if (!test) store.save();
  return r;
}

// ---------- yechilganda (economy.js /api/puzzle/solved dan): qaytaradi — qo'shimcha tanga
function onSolve(uid, u, pz, j) {
  try {
    const s = S(), now = Date.now(); uid = String(uid); let extra = 0;
    const E = require('./economy.js');
    const P = Object.values(s.posts).find(x => x.pid === pz.id && now - x.at < 36 * 3600e3);
    if (P && !P.sv[uid]) {
      const pre = !P.ans, t = Math.max(1, Math.round((now - P.at) / 1000));
      P.sv[uid] = [t, pre ? 1 : 0];
      let pts = 1;   // har yechilgan masala — 1; kunlik TOP yechish tartibida (vaqt bo'yicha)
      // 🪙 birinchi 3 kishi — +5 (umumiy masala mukofoti), 4-dan boshlab — +1 (ortiqcha 4 qaytariladi)
      const rank = Object.keys(P.sv).length, base = (j && j.__base) || 0;
      if (rank > 3 && base >= 5) { u.diamonds = Math.max(0, (u.diamonds || 0) - 4); extra -= 4; }
      if (pre && BONUS) { E.add(uid, BONUS, 'chan_bonus'); extra += BONUS; }
      if (pre && P.first.length < 3) P.first.push(uid);   // birinchi uchtalik (endi qo'shimcha tanga/ochko yo'q)
      const tt = T(now);
      for (const k of ['d:' + tt.day, 'w:' + tt.wk, 'm:' + tt.mon]) { const o = s.pts[k] = s.pts[k] || {}, v = o[uid] = o[uid] || [0, 0, 0]; v[0] += pts; v[1] += t; v[2]++; }
    }
    // 📤 taklif: do'st ulashilgan havola orqali kirib, aynan shu masalani yechdi
    const ref = String((j && j.ref) || ''), refP = String((j && j.refP) || '');
    if (/^\d{3,15}$/.test(ref) && ref !== uid && refP === pz.id) {
      const us = store.users(), iv = us[ref], k = ref + ':' + uid + ':' + pz.id;
      if (iv && !s.refd[k]) {
        s.refd[k] = 1;
        const isNew = !u.chNew && (now - (u.created || 0) < 48 * 3600e3);
        if (isNew) { u.chNew = ref; E.add(uid, NEWBIE, 'chan_newbie'); extra += NEWBIE; }
        const g = isNew ? INV_NEW : INV; E.add(ref, g, 'chan_invite');
        const tt = T(now); for (const kk of ['d:' + tt.day, 'w:' + tt.wk]) { const o = s.inv[kk] = s.inv[kk] || {}; o[ref] = (o[ref] || 0) + 1; }
        tg('sendMessage', { _cat: 'ach', chat_id: ref, text: '🎉 ' + nm(u) + ' siz yuborgan masalani yechdi' + (isNew ? ' (yangi o‘yinchi!)' : '') + ': +' + g + ' 🪙' });
      }
    }
    prune(s); store.save();
    return extra;
  } catch (e) { console.log('[kanal] onSolve:', e.message); return 0; }
}

// ---------- «Do'stga yuborish»: bot shaxsiy kartani beradi, keyin inline orqali istalgan chatga
async function shareStart(chatId, from, pid) {
  const s = S(), p = (store.db.puzzles || []).find(x => x.id === pid);
  if (!p) { await tg('sendMessage', { chat_id: chatId, text: 'Masala topilmadi.' }); return; }
  const kb = { inline_keyboard: [[{ text: '📤 Do‘stlarga yuborish', switch_inline_query: 'pz ' + p.id }], [{ text: '🧩 O‘zim yechaman', url: solveUrl(p.id) }]] };
  const cap = '📤 <b>Masalani do‘stlaringizga yuboring!</b>\nPastdagi tugmani bosing va chat yoki guruhni tanlang.\n\nDo‘stingiz yechsa: <b>+' + INV + ' 🪙</b> sizga\nYangi o‘yinchi bo‘lsa: <b>+' + INV_NEW + ' 🪙</b> sizga va <b>+' + NEWBIE + ' 🪙</b> unga\nChegarasiz — qancha ko‘p do‘st, shuncha ko‘p tanga!';
  if (s.card[p.id]) { const r = await tg('sendPhoto', { chat_id: chatId, photo: s.card[p.id], caption: cap, parse_mode: 'HTML', reply_markup: kb }); if (r && r.ok) return; }
  let buf = null; try { buf = await png(boardSvg(p, '♟ Yecha olasanmi?', '@' + BOT + ' · ShashkaPRO', goTxt(p))); } catch (e) {}
  const r = await sendPhoto(chatId, buf, cap, kb);
  const fid = r && r.ok && fileId(r); if (fid) { s.card[p.id] = fid; store.save(); }
}
function inlineResults(q) {
  const m = /^pz\s+(\S+)/.exec(String(q.query || '').trim()); if (!m) return null;
  const s = S(), p = (store.db.puzzles || []).find(x => x.id === m[1]); if (!p) return [];
  const who = String((q.from && (q.from.first_name || q.from.username)) || 'Do‘stingiz').slice(0, 30), uid = q.from && q.from.id;
  const cap = '🧩 <b>' + esc(who) + ' senga kombinatsiya yubordi!</b>\n' + goTxt(p) + ' · ' + (LV[p.level || 2] || '') + '\nYechsang — ikkalamizga ham tanga 🪙';
  const kb = { inline_keyboard: [[{ text: '🧩 Yechib ko‘raman', url: solveUrl(p.id, uid) }]] };
  if (s.card[p.id]) return [{ type: 'photo', id: 'pz' + p.id.slice(0, 40), photo_file_id: s.card[p.id], caption: cap, parse_mode: 'HTML', reply_markup: kb, title: 'Masalani yuborish' }];
  return [{ type: 'article', id: 'pz' + p.id.slice(0, 40), title: '🧩 Masalani yuborish', description: goTxt(p), input_message_content: { message_text: cap, parse_mode: 'HTML' }, reply_markup: kb }];
}


const QTIME=['12:00','17:00'],QEND=['17:00','22:00'],QLEV=['O‘rta','Qiyin'],QDIFF=[2,3];
const qkey=i=>QTIME[i].replace(':','');
function qstate(s){return s.dailyQuiz||(s.dailyQuiz={days:{},used:[],tests:{}});}

const qDefaultSlots=()=>[{time:'12:00',level:2,pid:'',date:''},{time:'17:00',level:3,pid:'',date:''}];
function qValidateConfig(input,known,checkPuzzle){
 if(!input||typeof input.on!=='boolean'||!Array.isArray(input.groups)||input.groups.length>1000)throw Error('Sozlama noto‘g‘ri');
 const out={on:input.on,groups:{}},ids=new Set(known.map(String)),seen=new Set();
 for(const g of input.groups){
  const id=String(g.id||'');if(!ids.has(id)||seen.has(id)||typeof g.enabled!=='boolean')throw Error('Guruh noto‘g‘ri');seen.add(id);
  if(!Array.isArray(g.slots)||g.slots.length<1||g.slots.length>5)throw Error('1–5 ta savol belgilang');
  const times=new Set(),manuals=new Set();
  const slots=g.slots.map(x=>{
   const time=String(x.time||''),level=Number(x.level),pid=String(x.pid||''),date=String(x.date||'');
   if(!/^(?:[01]\d|2[01]):[0-5]\d$/.test(time)||time>'21:55'||times.has(time)||![0,1,2,3].includes(level))throw Error('Vaqt yoki daraja noto‘g‘ri (00:00–21:55)');times.add(time);
   if(pid){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Misol sanasi noto‘g‘ri');
    if(manuals.has(date+'|'+pid)||!checkPuzzle(pid))throw Error('Misol takrorlangan yoki viktorinaga mos emas');manuals.add(date+'|'+pid);}
   return {time,level,pid,date:pid?date:''};
  });
  if(slots.some((x,i)=>i&&x.time<=slots[i-1].time))throw Error('Savollarni vaqt bo‘yicha ketma-ket belgilang');
  out.groups[id]={enabled:g.enabled,slots};
 }
 return out;
}
function qPlan(config,id,t){
 if(!config?.on||!config.groups[id]?.enabled)return [];
 const slots=config.groups[id].slots;
 return slots.map((x,i)=>({...x,slot:i,end:slots[i+1]?.time||'22:00'})).filter(x=>t.hm>=x.time&&t.hm<x.end);
}
function qPickManaged(s,t,id,x,day){
 const puzzles=store.db.puzzles||[],used=new Set(qstate(s).used);
 const sent=new Set(Object.values(day.posts).filter(P=>String(P.chat)===id).map(P=>String(P.pid)));
 const reserved=new Set((qstate(s).config?.groups[id]?.slots||[]).filter(v=>v.pid&&v.date===t.day).map(v=>v.pid));
 if(x.pid&&x.date===t.day){
  const p=puzzles.find(v=>String(v.id)===x.pid&&!v.chBad);
  const o=p&&!sent.has(x.pid)&&qoptions(p);return o?{p,...o}:null;
 }
 const folders=new Set(s.folders||[]);
 const all=puzzles.filter(p=>p?.id&&p.board&&!p.chBad&&!sent.has(String(p.id))&&!reserved.has(String(p.id))&&(!folders.size||folders.has(p.folder))&&(!x.level||(p.level||2)===x.level));
 const fresh=all.filter(p=>!used.has(p.id));for(const p of fresh.sort(()=>Math.random()-.5)){const o=qoptions(p);if(o)return {p,...o};}
 return null;
}
async function qAdminView(){
 const s=S(),config=qstate(s).config,ids=await qgroupTargets(),t=T();
 return {on:config?config.on&&s.on:s.on,managed:!!config,day:t.day,hm:t.hm,groups:ids.map(id=>{
  const c=[...groupCache.values()].find(v=>v.id===id),g=config?.groups[id];
  return {id,title:c?.title||id,enabled:config?!!g?.enabled:true,slots:g?.slots||qDefaultSlots(),sent:Object.values(qstate(s).days[t.day]?.posts||{}).filter(P=>String(P.chat)===id&&P.pollMid).map(P=>({slot:P.slot,time:P.scheduled,pid:P.pid}))};
 })};
}
async function qAdminSave(input){
 const s=S(),ids=await qgroupTargets();
 if(input?.on&&!ids.length)throw Error('Guruhlarni Telegram orqali tekshirib bo‘lmadi');
 const next=qValidateConfig(input,ids,id=>{
  const p=(store.db.puzzles||[]).find(v=>String(v.id)===id&&!v.chBad);return !!(p&&qoptions(p));
 });
 const d=qstate(s),today=d.days[T().day];
 if(today){today.lastTry=0;for(const key of Object.keys(today.sources||{})){if(!key.startsWith('managed:'))continue;const src=today.sources[key];const id=key.split(':')[1],old=d.config?.groups[id]?.slots[src.slot],now=next.groups[id]?.slots[src.slot];if(JSON.stringify(old)!==JSON.stringify(now)&&!Object.values(today.posts).some(P=>String(P.chat)===id&&P.slot===src.slot))delete today.sources[key];}}
 d.config=next;if(next.on)s.on=true;store.save();return qAdminView();
}
async function qManagedTick(s,t,day,config){
 if(!config.on)return;
 const targets=await qgroupTargets();day.sources=day.sources||{};
 for(const id of targets){
  for(const x of qPlan(qstate(s).config,id,t)){
   const existing=Object.values(day.posts).find(P=>qIsGroup(P)&&String(P.chat)===id&&(P.slot===x.slot||P.scheduled===x.time));
   if(existing){if(!existing.pollMid&&Date.now()<existing.end&&qstate(s).config?.on&&qstate(s).config?.groups[id]?.enabled)await qsendPoll(existing);continue;}
   const k='managed:'+id+':'+x.slot;let src=day.sources[k];
   if(!src){
    const q=qPickManaged(s,t,id,x,day);if(!q)continue;
    src={slot:x.slot,scheduled:x.time,pid:q.p.id,side:q.p.side,opts:q.opts,correct:q.correct,level:q.p.level||2,end:Date.parse(t.day+'T'+x.end+':00+05:00')};
    day.sources[k]=src;const d=qstate(s);if(!d.used.includes(src.pid))d.used.push(src.pid);d.used=d.used.slice(-6000);store.save();
   }
   if(src.scheduled===x.time&&Date.now()<src.end&&qstate(s).config?.on&&qstate(s).config?.groups[id]?.enabled&&JSON.stringify(qstate(s).config.groups[id].slots[x.slot])===JSON.stringify({time:x.time,level:x.level,pid:x.pid,date:x.date}))await qmirror(s,t,x.slot,src,[id]);
  }
 }
}

function qwindow(hm){return QTIME.findIndex((x,i)=>hm>=x&&hm<QEND[i]);}
function qoptions(p){
 try {
 const R=require('./kkrules.js'),b=p.board.flat().map(v=>v===1?1:v===2?-1:v===3?2:v===4?-2:0),side=p.side==='b'?-1:1;
 if(b.length!==64||p.goal==='draw'||p.goal==='d'||finalOk(p)!==1)return null;
 const ms=R.moves(b,side),sq=i=>'abcdefgh'[i&7]+(8-(i>>3)),label=m=>[m.from,...m.path].map(sq).join(m.caps.length?':':'-');
 const sols=[p.sol,...(Array.isArray(p.sols)?p.sols:[])].filter(a=>Array.isArray(a)&&a.length),good=new Set();
 if(!sols.length)return null;
 for(const sol of sols){const hits=ms.filter(m=>m.path.every((to,i)=>{const st=sol[i],from=i?m.path[i-1]:m.from;return st&&st[0]*8+st[1]===from&&st[2]*8+st[3]===to;}));if(hits.length!==1)return null;good.add(label(hits[0]));}
 if(good.size!==1)return null;
 const cor=[...good][0],wrong=[...new Set(ms.map(label))].filter(x=>x!==cor&&x.length<=100);if(wrong.length<3||cor.length>100)return null;
 function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 const opts=shuffle([cor,...shuffle(wrong).slice(0,4)]);return {opts,correct:opts.indexOf(cor)};
 }catch(e){return null;}
}
function qpick(s,t,i,test=false){
 const d=qstate(s),used=new Set(d.used),today=new Set([...Object.values(d.days[t.day]?.sources||{}),...Object.values(d.days[t.day]?.posts||{}),...Object.entries(s.posts||{}).filter(([k])=>k.startsWith(t.day+'#')).map(([,v])=>v)].map(x=>x.pid)),fo=new Set(s.folders||[]);
 const all=(store.db.puzzles||[]).filter(p=>p?.id&&p.board&&!p.chBad);
 const a=all.filter(p=>!today.has(p.id)&&(!fo.size||fo.has(p.folder))&&(p.level||2)===QDIFF[i]);
 const batches=[a.filter(p=>!used.has(p.id)),a.filter(p=>used.has(p.id))];
 if(test){batches.push(all.filter(p=>(p.level||2)===QDIFF[i]),all);}
 const seen=new Set();for(const b of batches){for(let j=b.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[b[j],b[k]]=[b[k],b[j]];}for(const p of b){if(seen.has(p.id))continue;seen.add(p.id);const o=qoptions(p);if(o)return {p,...o};}}
 return null;
}
// Compact daily quiz using the exact piece palette and proportions of reelgen's analysis board.
function qsvg(p,i,t){
 const Z=111,B=Z*8,X=9,W=B+X*2,Y=27,H=Y+B+X,flip=p.side==='b',R=Z*.38,S=Z*4/117;
 let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><defs><linearGradient id="qgold" x2="1" y2="1"><stop stop-color="#926b2e"/><stop offset=".5" stop-color="#ffe7a1"/><stop offset="1" stop-color="#b98a36"/></linearGradient></defs><rect width="'+W+'" height="'+H+'" fill="#191510"/><rect x="1" y="1" width="'+(W-2)+'" height="'+(H-2)+'" rx="7" fill="none" stroke="url(#qgold)" stroke-width="2"/><text x="'+W/2+'" y="19" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="1" fill="#c9a558">@'+BOT+'</text><rect x="'+(X-12)+'" y="'+(Y-7)+'" width="'+(B+24)+'" height="'+(B+25)+'" rx="4" fill="#b58a43"/>';
 for(let vr=0;vr<8;vr++)for(let vc=0;vc<8;vc++){
  const r=flip?7-vr:vr,c=flip?7-vc:vc,x=X+vc*Z,y=Y+vr*Z,v=p.board[r][c];
  s+='<rect x="'+x+'" y="'+y+'" width="'+Z+'" height="'+Z+'" fill="'+((r+c)%2?'#B58863':'#EFD9B1')+'"/>';
  if(!v)continue;
  const white=v===1||v===3,cx=x+Z/2,cy=y+Z/2;
  s+='<g data-square="'+'abcdefgh'[c]+(8-r)+'" data-piece="'+v+'"><circle cx="'+(cx+S)+'" cy="'+(cy+Z*9/117)+'" r="'+R+'" fill="#000" fill-opacity=".35"/><circle cx="'+cx+'" cy="'+cy+'" r="'+R+'" fill="'+(white?'#eeeeea':'#222226')+'" stroke="'+(white?'#969696':'#000')+'" stroke-width="'+S+'"/><circle cx="'+cx+'" cy="'+cy+'" r="'+(R*.62)+'" fill="none" stroke="'+(white?'#bebeba':'#505056')+'" stroke-width="'+S+'"/>';
  if(v>2)s+='<text x="'+cx+'" y="'+(cy+R*.36)+'" font-family="DejaVu Sans, Arial, sans-serif" font-size="'+Math.round(R)+'" font-weight="700" text-anchor="middle" fill="#f5b72b">K</text>';
  s+='</g>';
 }
 for(let n=0;n<8;n++){
  const lt=(n%2===0)?'#B58863':'#EFD9B1',lb=((n+7)%2===0)?'#B58863':'#EFD9B1';
  s+='<text x="'+(X+5)+'" y="'+(Y+n*Z+17)+'" fill="'+lt+'" font-size="15" font-family="DejaVu Sans" font-weight="700">'+(flip?n+1:8-n)+'</text>'
   +'<text x="'+(X+n*Z+Z-6)+'" y="'+(Y+B-7)+'" text-anchor="end" fill="'+lb+'" font-size="15" font-family="DejaVu Sans" font-weight="700">'+'abcdefgh'[flip?7-n:n]+'</text>';
 }
 return s+'</svg>';
}
function qlev(P){if(P.level)return ({1:'Oson',2:'O‘rta',3:'Qiyin'})[P.level]||'Aralash';const i=P.slot;return P.scheduleVersion===2?QLEV[i]:['Oson','O‘rta','Qiyin'][i];}
function qcap(P,closed=false){   // bitta qator — uzun matn rasmni toraytiradi
 return (P.side==='b'?'⚫ Qora':'⚪ Oq')+' yuradi va yutadi · '+qlev(P)
  +(closed?'\n✅ To‘g‘ri javob: <b>'+esc(P.opts[P.correct])+'</b>':'')+(P.test?'\n🛠 sinov':'');
}
function qkb(key,P,closed=false){return {inline_keyboard:closed?[[{text:'🧩 To‘liq yechim',url:solveUrl(P.pid)}]]:P.opts.map((m,i)=>[{text:String.fromCharCode(65+i)+') '+m,callback_data:'kn:q:'+key+':'+i}])};}
function qgroups(){try{return Array.from(new Set((store.db.groups||[]).map(String).concat(String(process.env.QUIZ_GROUPS||'').split(',')).map(z=>z.trim()).filter(Boolean)));}catch(e){return [];}}
const groupCache=new Map();
async function qgroupTargets(){
 const out=new Set(),now=Date.now(),ids=qgroups();
 for(const k of groupCache.keys())if(!ids.includes(k))groupCache.delete(k);
 for(const id of ids){
  let c=groupCache.get(id);
  if(!c||c.until<=now){const r=await tg('getChat',{chat_id:id}),v=r?.result;c={id:r?.ok&&['group','supergroup'].includes(v?.type)?String(v.id):null,title:String(v?.title||v?.username||id),until:now+(r?.ok?300000:30000)};groupCache.set(id,c);}
  if(c.id)out.add(c.id);
 }
 return [...out];
}
function qIsGroup(P){return !!P&&['group','supergroup'].includes(P.ctype);}
async function qmirror(s,t,i,src,targets){
 const d=qstate(s),day=d.days[t.day];if(!day||!src||!src.pid)return;
 const p=(store.db.puzzles||[]).find(x=>x.id===src.pid);if(!p)return;
 let buf;
 for(const id of targets){
  if(Date.now()+5000>=src.end)return;
  const old=Object.values(day.posts).find(P=>P.slot===i&&qIsGroup(P)&&String(P.chat)===id);
  if(old){old.grp=1;old.native=true;if(!old.pollMid)await qsendPoll(old);continue;}
  const k=(src.level?'managed:'+src.scheduled.replace(':',''):qkey(i))+'g:'+id;if(day.posts[k])continue;
  const P={slot:i,scheduleVersion:2,level:src.level,scheduled:src.scheduled,pid:src.pid,side:src.side,opts:src.opts,correct:src.correct,answers:{},at:Date.now(),end:src.end,grp:1,native:true};
  if(!buf){try{buf=await png(await qsvg(p,i,t));}catch(e){return;}if(!buf)return;}
  if(src.level&&(!qstate(s).config?.on||!qstate(s).config?.groups[id]?.enabled))continue;
  const r=await sendPhoto(id,buf,qcap(P),null);
  if(!r?.ok){console.log('[daily quiz] guruh',id,r?.description);continue;}
  P.mid=r.result.message_id;P.chat=String(r.result.chat?.id||id);P.ctype=String(r.result.chat?.type||'');
  if(!qIsGroup(P))continue;
  day.posts[k]=P;store.save();if(!src.level||(qstate(s).config?.on&&qstate(s).config?.groups[id]?.enabled))await qsendPoll(P);
 }
}
async function qsendPoll(P){
 if(!P.test&&!qIsGroup(P))return false;
 if(P.pollMid)return true;
 if(Date.now()+5000>=P.end)return false;
 const args={chat_id:P.chat,question:'Kombinatsiyaning birinchi yurishini toping',options:P.opts.map(text=>({text})),type:'quiz',is_anonymous:false,correct_option_ids:[P.correct],allows_revoting:false,allows_multiple_answers:false,explanation:'To‘g‘ri yurish: '+P.opts[P.correct],reply_parameters:{message_id:P.mid,allow_sending_without_reply:true}};
 let r=await tg('sendPoll',args);
 if(r&&!r.ok&&/correct_option_id/i.test(r.description||'')){delete args.correct_option_ids;args.correct_option_id=P.correct;r=await tg('sendPoll',args);}
 // Do not silently fall back to anonymous polls: identities would be lost.
 if(!r?.ok||!r.result?.poll){console.log('[daily quiz] poll',r?.description);return false;}
 P.pollMid=r.result.message_id;P.pollId=r.result.poll.id;P.anonymous=r.result.poll.is_anonymous===true;qpoll(r.result.poll);store.save();return true;
}
async function qpost(s,t,i,chat,test=false){
 if(!test||!chat)return false;
 const d=qstate(s),day=d.days[t.day]||(d.days[t.day]={posts:{},at:Date.now()});
 const k=qkey(i);if(!test&&day.posts[k])return day.posts[k].native?qsendPoll(day.posts[k]):true;
 const q=qpick(s,t,i,test);if(!q){if(test)await tg('sendMessage',{chat_id:chat,text:'Sinov uchun 4–5 ta qonuniy variantli, yechimi tekshirilgan masala topilmadi.'});return false;}
 const key=test?'t'+Date.now().toString(36):t.day+'-'+k,P={slot:i,scheduleVersion:2,scheduled:QTIME[i],pid:q.p.id,side:q.p.side,opts:q.opts,correct:q.correct,answers:{},at:Date.now(),end:test?Date.now()+600000:Date.parse(t.day+'T'+QEND[i]+':00+05:00'),test,native:true};
 let buf;try{buf=await png(await qsvg(q.p,i,t));}catch(e){return false;}if(!buf||Date.now()+5000>=P.end)return false;
 const r=await sendPhoto(chat,buf,qcap(P),null);if(!r?.ok){if(test)await tg('sendMessage',{chat_id:chat,text:'Rasm yuborilmadi: '+(r?.description||'Telegram javob bermadi')});return false;}
 P.mid=r.result.message_id;P.chat=String(r.result.chat?.id||chat);P.ctype=String(r.result.chat?.type||'');
 if(test)d.tests[key]=P;else{day.posts[k]=P;d.used.push(P.pid);d.used=d.used.slice(-6000);}store.save();
 const ok=await qsendPoll(P);if(test&&!ok)await tg('sendMessage',{chat_id:chat,text:'Rasm yuborildi, ammo Telegram Quiz qabul qilinmadi. Bot logini tekshiring.'});return ok;
}
function qfindPoll(id){
 if(!id)return null;
 const d=qstate(S()),ps=[...Object.values(d.days).flatMap(day=>Object.values(day.posts)),...Object.values(d.tests)];
 return ps.find(x=>x.pollId===id)||null;
}
function qpollAnswer(a,now=Date.now()){
 const P=qfindPoll(a?.poll_id);if(!P)return false;
 // Only individual answers to the bot's own daily quizzes, never other quizzes.
 if(!a.user?.id||P.anonymous===true||(!P.test&&!qIsGroup(P)))return true;
 const uid=String(a.user.id),opts=a.option_ids;P.answers=P.answers||{};
 if(!Array.isArray(opts))return true;
 if(opts.length===0){if(P.answers[uid]){delete P.answers[uid];store.save();}return true;}
 if(opts.length!==1||!Number.isInteger(opts[0])||opts[0]<0||opts[0]>=P.opts.length)return true;
 const prev=P.answers[uid];if(prev&&prev.choice===opts[0])return true;
 const name=String([a.user.first_name,a.user.last_name].filter(Boolean).join(' ')||a.user.username||'O‘yinchi').slice(0,60);
 P.answers[uid]={choice:opts[0],ok:opts[0]===P.correct,ms:prev?.ms??Math.max(0,now-P.at),name};
 store.save();return true;
}
function qpoll(p){
 if(!p?.id)return false;
 const P=qfindPoll(p.id);if(!P)return false;
 if(!Array.isArray(p.options)||p.options.length!==P.opts.length)return false;
 P.pollStats={votes:Number(p.total_voter_count)||0,correct:Number(p.options[P.correct]?.voter_count)||0,closed:!!p.is_closed};if(typeof p.is_anonymous==='boolean')P.anonymous=p.is_anonymous;store.save();return true;
}
function qvote(s,q,key,n,now=Date.now()){
 const d=qstate(s),m=/^(\d{4}-\d\d-\d\d)-([0-2])$/.exec(key),P=m?d.days[m[1]]?.posts[+m[2]]:d.tests[key];
 if(!P||String(q.message?.chat?.id)!==P.chat||q.message?.message_id!==P.mid)return 'Viktorina topilmadi.';
 if(P.native||now>=P.end)return 'Viktorina yakunlangan.';
 if(!Number.isInteger(n)||n<0||n>=P.opts.length||!q.from?.id)return 'Javob noto‘g‘ri.';
 const uid=String(q.from.id);if(P.answers[uid])return 'Siz avval javob bergansiz.';
 const ok=n===P.correct,name=String([q.from.first_name,q.from.last_name].filter(Boolean).join(' ')||q.from.username||'O‘yinchi').slice(0,40);
 P.answers[uid]={choice:n,ok,ms:Math.max(0,now-P.at),name};
 if(ok&&!P.test&&!require('./economy.js').add(uid,1,'daily_channel_quiz')){const z=store.db.quiz||(store.db.quiz={});z.pend=z.pend||{};z.pend[uid]=(z.pend[uid]||0)+1;}
 store.save();return ok?(P.test?'✅ To‘g‘ri! Sinov rejimi.':'✅ To‘g‘ri! +1 tanga. Ilovaga kirmagan bo‘lsangiz, birinchi kirishda tushadi.'):'❌ Noto‘g‘ri. To‘g‘ri javob viktorina tugagach e’lon qilinadi.';
}
function qrank(day){
 const rows={};for(const P of Object.values(day.posts))for(const [uid,a] of Object.entries(P.answers||{})){const r=rows[uid]||(rows[uid]={uid,name:a.name,ok:0,attempts:0,ms:0});r.name=a.name;r.attempts++;if(a.ok){r.ok++;r.ms+=a.ms;}}
 return Object.values(rows).sort((a,b)=>b.ok-a.ok||a.ms-b.ms||a.uid.localeCompare(b.uid));
}
async function qclose(P,key){
 if(P.native){
  if(P.pollMid&&!P.pollStats?.closed){
   const r=await tg('stopPoll',{chat_id:P.chat,message_id:P.pollMid});
   if(r?.ok&&r.result)qpoll(r.result);
   else if(/already closed/i.test(r?.description||'')&&P.pollStats){P.pollStats.closed=true;store.save();}
  }
  if(P.closedUI)return;
  const r=await tg('editMessageCaption',{chat_id:P.chat,message_id:P.mid,caption:qcap(P,true),parse_mode:'HTML'});
  if(r?.ok||/message is not modified/i.test(r?.description||'')){P.closedUI=true;store.save();}
  return;
 }
 if(P.closedUI)return;const r=await tg('editMessageCaption',{chat_id:P.chat,message_id:P.mid,caption:qcap(P,true),parse_mode:'HTML',reply_markup:qkb(key,P,true)});
 if(r?.ok||/message is not modified/i.test(r?.description||'')){P.closedUI=true;store.save();}
}
function qstats(day){
 return Object.values(day.posts).filter(P=>!P.native||P.pollMid).sort((a,b)=>String(a.scheduled||'').localeCompare(String(b.scheduled||''))).map(P=>{
  if(P.native){const a=Object.values(P.answers||{}),n=a.filter(x=>x.ok).length;return {slot:P.slot,grp:!!P.grp,time:P.scheduled||QTIME[P.slot],votes:P.pollStats?Math.max(P.pollStats.votes,a.length):a.length||null,correct:P.pollStats?Math.max(P.pollStats.correct,n):a.length?n:null,closed:!!P.pollStats?.closed};}
  const a=Object.values(P.answers||{});return {slot:P.slot,grp:!!P.grp,time:P.scheduled||QTIME[P.slot],votes:a.length,correct:a.filter(x=>x.ok).length,closed:true};
 });
}
async function qresult(s,t,day){
 const groups=[...new Set(Object.values(day.posts).filter(qIsGroup).map(P=>String(P.chat)))];
 day.groupResults=day.groupResults||{};
 for(const chat of groups){
  if(day.groupResults[chat]||(qstate(s).config&&(!qstate(s).config.on||!qstate(s).config.groups[chat]?.enabled)))continue;
  const posts=Object.fromEntries(Object.entries(day.posts).filter(([,P])=>qIsGroup(P)&&String(P.chat)===chat&&P.pollMid));
  if(!Object.keys(posts).length)continue;
  const ps=qstats({posts}),known=ps.filter(P=>P.votes!==null),total=known.reduce((n,P)=>n+P.votes,0),correct=known.reduce((n,P)=>n+P.correct,0);
  const ranking=qrank({posts}),winners=ranking.filter(x=>x.ok>0);
  const detail=Object.values(posts).sort((a,b)=>a.slot-b.slot).map(P=>{
   const names=Object.values(P.answers||{}).filter(x=>x.ok).sort((a,b)=>a.ms-b.ms).map(x=>esc(x.name));
   const stat=qstats({posts:{p:P}})[0];
   return '⏰ '+stat.time+' — '+(stat.votes===null?'Statistika olinmadi':stat.votes+' javob, '+stat.correct+' to‘g‘ri')+(names.length?'\n✅ '+names.slice(0,15).join(', ')+(names.length>15?' va yana '+(names.length-15)+' kishi':''):'');
  });
  const top=winners.slice(0,15).map((x,i)=>(i+1)+'. '+esc(x.name)+' — '+x.ok+'/'+ps.length);
  const missing=correct>ranking.reduce((n,x)=>n+x.ok,0);
  const text='🏆 <b>KUNLIK VIKTORINA · '+t.dd+'</b>\n\n'+detail.join('\n\n')+'\n\n'+(top.length?'🏅 <b>To‘g‘ri yechganlar reytingi</b>\n'+top.join('\n')+(winners.length>15?'\nYana '+(winners.length-15)+' kishi':''):'Ismi qayd etilgan g‘olib yo‘q.')+'\n\n👥 Javoblar: '+total+' · ✅ To‘g‘ri: '+correct+' · ❌ Xato: '+Math.max(0,total-correct)+(missing?'\n⚠️ Ayrim to‘g‘ri javoblarning egasi qayd etilmagan.':'')+(known.length<ps.length?'\n⚠️ Ayrim statistika mavjud emas.':'')+(qstate(s).config?'\n\nKeyingi viktorina jadval bo‘yicha.':'\n\nErtaga 12:00 da yangi misol!');
  const r=await tg('sendMessage',{chat_id:chat,text,parse_mode:'HTML'});if(r?.ok){day.groupResults[chat]=true;store.save();}
 }
}
async function qtick(s,t){
 const d=qstate(s);for(const [day,v] of Object.entries(d.days))if(day<t.day&&Date.now()-v.at>7*864e5)delete d.days[day];
 for(const [k,v] of Object.entries(d.tests))if(Date.now()>=v.end){await qclose(v,k);if(v.closedUI&&(!v.pollMid||v.pollStats?.closed)){delete d.tests[k];store.save();}}
 const day=d.days[t.day]||(d.days[t.day]={posts:{},at:Date.now()});
 for(const [k,P] of Object.entries(day.posts)){
  if(qIsGroup(P)){P.grp=1;P.native=true;}
  if(Date.now()>=P.end&&(!P.closedUI||(P.native&&P.pollMid&&!P.pollStats?.closed)))await qclose(P,t.day+'-'+k);
 }
 const i=qwindow(t.hm);
 if(d.config){if(Date.now()-(day.lastTry||0)>=60000){day.lastTry=Date.now();await qManagedTick(s,t,day,d.config);}}
 else if(i>=0&&Date.now()-(day.lastTry||0)>=60000){
  day.lastTry=Date.now();
  const targets=await qgroupTargets();
  if(targets.length){
   day.sources=day.sources||{};
   let src=day.sources[qkey(i)]||Object.values(day.posts).find(P=>P.slot===i&&P.pid&&P.end>Date.now());
   if(!src){const q=qpick(s,t,i);if(q){src={slot:i,scheduled:QTIME[i],pid:q.p.id,side:q.p.side,opts:q.opts,correct:q.correct,end:Date.parse(t.day+'T'+QEND[i]+':00+05:00')};}}
   if(src){
    if(!day.sources[qkey(i)]){day.sources[qkey(i)]={slot:i,scheduled:src.scheduled,pid:src.pid,side:src.side,opts:src.opts,correct:src.correct,end:src.end};if(!d.used.includes(src.pid))d.used.push(src.pid);d.used=d.used.slice(-6000);store.save();}
    await qmirror(s,t,i,day.sources[qkey(i)],targets);
   }
  }
 }
 if(t.hm>='22:00'&&Object.values(day.posts).some(qIsGroup))await qresult(s,t,day);
}

// ---------- jadval
let busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    const s = S(); if (!s.on || !process.env.BOT_TOKEN) return;
    const t = T();
    await qtick(s,t);
    for (let i = 0; i < SLOTS.length; i++) {
      const key = t.day + '#' + i;
      const P = s.posts[key]; if (P && !P.ans && t.hm >= SLOTS[i][1]) { P.ans = 1; store.save(); }   // 🔒 javob kanalda e'lon qilinmaydi
    }
    // Daily quiz results are published by qtick at 22:00; no separate legacy daily result.
    if (t.dow === 0 && t.hm >= '22:55' && !s.done['w' + t.day]) { s.done['w' + t.day] = 1; store.save(); await topPost('w'); }
    if (t.lastDay && t.hm >= '23:00' && !s.done['m' + t.day]) { s.done['m' + t.day] = 1; store.save(); await topPost('m'); }
    prune(s);
  } catch (e) { console.log('[kanal] tick:', e.message); } finally { busy = false; }
}
let started = false;
function start() { if (started) return; started = true; setTimeout(tick, 30e3); setInterval(tick, 30e3).unref(); }

// ---------- admin /kanal
async function cmd(msg, text) {
  if (!ADM().includes(String(msg.from && msg.from.id))) return false;
  const s = S(), a = text.trim().split(/\s+/).slice(1), t = T(), c = msg.chat.id;
  if (a[0] === 'on' || a[0] === 'off') { s.on = a[0] === 'on'; if(qstate(s).config)qstate(s).config.on=s.on; store.save(); await tg('sendMessage', { chat_id: c, text: s.on ? '✅ Guruh viktorinalari yoqildi (kanal o‘chiq)' : '⏸ Guruh viktorinalari to‘xtatildi' }); return true; }
  if (a[0] && /^@\w{4,}$|^-100\d+$/.test(a[0])) { s.ch = a[0]; store.save(); await tg('sendMessage', { chat_id: c, text: '✅ Kanal: ' + s.ch }); return true; }
  if (a[0] === 'yangila' || a[0] === 'almashtir') {
    const ks = Object.keys(s.posts).filter(k => k.startsWith(t.day + '#')).sort(), key = a[1] ? t.day + '#' + (Number(a[1]) - 1) : ks[ks.length - 1];
    if (!key || !s.posts[key]) { await tg('sendMessage', { chat_id: c, text: 'Bugun kanal posti yo‘q' }); return true; }
    await tg('sendMessage', { chat_id: c, text: a[0] === 'yangila' ? await refresh(key) : await replace(key) });
    return true;
  }
  if (a[0] === 'test') { const i=Math.max(0,Math.min(1,(Number(a[1])||1)-1));try{const ok=await qpost(s,t,i,c,true);if(!ok)await tg('sendMessage',{chat_id:c,text:'Sinov yakunlanmadi. Masala, rasm yoki Telegram API javobini tekshiring.'});}catch(e){await tg('sendMessage',{chat_id:c,text:'Sinov xatosi: '+String(e.message||e).slice(0,200)});}return true; }
  const td = QTIME.map((hm,i)=>{const ps=Object.values(qstate(s).days[t.day]?.posts||{}).filter(P=>P.slot===i&&qIsGroup(P));return hm+' — '+(ps.length?'✅ '+ps.filter(P=>P.pollMid).length+' guruhga yuborildi':(t.hm>=QEND[i]?'— o‘tib ketdi':'⏳'));}).join('\n');
  const fl = (s.folders || []).join(', ') || 'hamma papkalar';
  const top = rank(s.pts['d:' + t.day]).slice(0, 3).map((r, i) => (i + 1) + '. ' + nm(store.users()[r.u]) + ' — ' + r.p).join('\n');
  await tg('sendMessage', { chat_id: c, text: '👥 Guruh viktorinalari: ' + (s.on ? '✅ yoqilgan' : '⏸ to‘xtatilgan') + ' · Kanalga yangi post yo‘q' + '\n📁 Masalalar: ' + fl + ' (ilovada papka yonidagi 📣 tugmasi)\n\nBugun:\n' + td + '\n\nKunlik TOP:\n' + (top || '—') + '\n\n/kanal test — namunani shu yerga yuborish\n/kanal yangila [1–5] — tahrirlangan masala bilan postni yangilash\n/kanal almashtir [1–5] — yaroqsiz masala o‘rniga boshqasi\n/kanal off · /kanal on\n/kanal @kanal — kanalni almashtirish' });
  return true;
}
function folders() { return (S().folders || []).slice(); }
function toggleFolder(f) { const s = S(); s.folders = s.folders || []; const i = s.folders.indexOf(f); if (i >= 0) s.folders.splice(i, 1); else s.folders.push(f); store.save(); return s.folders.slice(); }
module.exports = { qAdminView, qAdminSave, qValidateConfig, qPlan, onPoll:qpoll, onPollAnswer:qpollAnswer, folders, toggleFolder, start, tick, onSolve, onCallback, shareStart, inlineResults, cmd, notation, refresh, replace, _t: { T, pick, pickChecked, engineOk, boardSvg, topSvg, rank, S, qstate, qwindow, qoptions, qvote, qrank, qcap, qkb, qsvg, qtick, qstats, qpoll, qpollAnswer, qsendPoll } };
