'use strict';
// grp.js — guruh imkoniyatlari: 🗳 kim yutadi (ovoz), 🔁 revansh, 📊 guruh TOP, 🏆 guruh turniri.
// Guruh "chat_instance" bo'yicha taniladi (inline xabarlarda chat id berilmaydi).
const G = require('./gcard.js');
const store = require('./store.js');
let LINK = id => id;
const ADM = () => (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function rid() { const a = 'abcdefghijkmnpqrstuvwxyz23456789', b = require('crypto').randomBytes(8); let s = ''; for (let i = 0; i < 8; i++) s += a[b[i] % a.length]; return s; }
function nm(u) { return String((u && (u.first_name || u.username)) || 'O‘yinchi').slice(0, 20); }
function coins(uid, n) { const u = store.users()[String(uid)]; if (!u) return false; u.diamonds = (u.diamonds || 0) + n; return true; }
const answer = (q, text, alert) => G.tg('answerCallbackQuery', { callback_query_id: q.id, text: String(text || '').slice(0, 195), show_alert: !!alert });

// Telegram profile: unique new results, conservative legacy baseline.
function legacyProfile(db, uid) {
  const out = { n: '', w: 0, d: 0, l: 0, legacyApprox: false };
  let groups = 0;
  for (const t of Object.values(db.grpTop || {})) {
    const p = t && t[uid]; if (!p) continue;
    if (p.n) out.n = p.n;
    const cnt = k => Math.max(0, Math.floor(Number(p[k]) || 0));
    if (cnt('w') + cnt('d') + cnt('l') > 0) groups++;
    for (const k of ['w','d','l']) out[k] = Math.max(out[k], cnt(k));
  }
  out.legacyApprox = groups > 1;
  return out;
}
function profileStats(db, uid, fallback) {
  uid = String(uid);
  const p = (db.grpProfile || {})[uid] || legacyProfile(db, uid);
  const w = Number(p.w) || 0, d = Number(p.d) || 0, l = Number(p.l) || 0, total = w+d+l;
  const rating = Number((db.grpElo || {})[uid] ?? 1000);
  return { name: fallback || p.n || 'O‘yinchi', rating: Number.isFinite(rating) ? Math.round(rating) : 1000,
    w,d,l,total,success: total ? Math.round(100*(w+d/2)/total) : 0, legacyApprox: !!p.legacyApprox };
}
function recordProfile(db, room, w) {
  if (room._profileRecorded) return;
  const a=String(room.white.uid), b=String(room.black.uid);
  if (a === b) return;
  const key = room.profileGameId || (room.id ? 'room:'+room.id : '');
  const seen = db.grpProfileSeen = db.grpProfileSeen || {};
  if (key && Object.prototype.hasOwnProperty.call(seen,key)) { room._profileRecorded=true; return; }
  const P = db.grpProfile = db.grpProfile || {};
  for (const [id,seat,result] of [[a,room.white,w],[b,room.black,w==='w'?'l':w==='l'?'w':'d']]) {
    if (!Object.prototype.hasOwnProperty.call(P,id)) P[id]=legacyProfile(db,id);
    const p=P[id]; p.n=seat.name || p.n; p[result]=(Number(p[result])||0)+1;
  }
  room._profileRecorded=true;
  if(key) seen[key]=1;
}
function profileText(uid, fallback) {
  const p=profileStats(store.db,uid,fallback);
  const suffix=p.legacyApprox?'\n\nℹ️ Eski guruh natijalari takrorlangan bo‘lishi mumkin. Tarixiy sonlar kamida ko‘rsatilgan miqdorda; foiz taxminiy. Yangi o‘yinlar bir marta hisoblanadi.':'';
  return '👤 O‘yinchi: '+p.name+'\n📊 Reyting: '+p.rating+' ELO\n📈 Muvaffaqiyat: '+p.success+'%\n📚 Jami o‘yinlar soni: '+p.total+'\n🏆 G‘alaba: '+p.w+'\n🤝 Durang: '+p.d+'\n🏳 Mag‘lubiyat: '+p.l+suffix;
}
const profilePanels=new Map(), profileBusy=new Set();
async function showProfile(chat, uid, name, refreshMid) {
  uid=String(uid); const key=String(chat)+':'+uid;
  if(profileBusy.has(key)) return;
  profileBusy.add(key);
  try {
    const text=profileText(uid,name);
    const reply_markup={inline_keyboard:[[{text:'🔄 Yangilash',callback_data:'g:pr:'+uid},{text:'✅ OK',callback_data:'g:pc:'+uid}]]};
    const mid=refreshMid || profilePanels.get(key);
    if(mid){
      const r=await G.tg('editMessageText',{chat_id:chat,message_id:mid,text,reply_markup});
      if(r&&(r.ok||/message is not modified/i.test(r.description||''))){profilePanels.set(key,mid);return r;}
      if(!r||!/message to edit not found|message can.t be edited/i.test(r.description||''))return r;
      profilePanels.delete(key);
    }
    const r=await G.tg('sendMessage',{chat_id:chat,text,reply_markup});
    if(r?.ok)profilePanels.set(key,r.result.message_id);
    return r;
  } finally {profileBusy.delete(key);}
}
async function cmdProfile(msg) {
  if(!msg?.chat||!msg.from)return;
  return showProfile(msg.chat.id,String(msg.from.id),nm(msg.from));
}

// ---------- 📊 guruh reytingi
function record(ci, room) {
  if (!ci || !room || !room.white || !room.black) return;
  const T = store.db.grpTop = store.db.grpTop || {}, t = T[ci] = T[ci] || {};
  const put = (s, r) => { const x = t[s.uid] = t[s.uid] || { n: s.name, w: 0, d: 0, l: 0 }; x.n = s.name; x[r]++; return x; };
  const w = room.winner === 'white' ? 'w' : room.winner === 'black' ? 'l' : 'd';
  recordProfile(store.db, room, w); // seed from old totals BEFORE adding this game
  put(room.white, w); put(room.black, w === 'w' ? 'l' : w === 'l' ? 'w' : 'd');
  // 📈 reyting: hamma 1000 dan boshlaydi, K=20; ball hamma guruhda umumiy, bir o'yinga bir marta
  if (!room._elo) {
    room._elo = 1;
    const E = store.db.grpElo = store.db.grpElo || {}, K = 20;
    const a = String(room.white.uid), b = String(room.black.uid);
    const ra = E[a] || 1000, rb = E[b] || 1000;
    const ea = 1 / (1 + Math.pow(10, (rb - ra) / 400)), sa = w === 'w' ? 1 : w === 'l' ? 0 : 0.5;
    E[a] = Math.round(ra + K * (sa - ea)); E[b] = Math.round(rb + K * ((1 - sa) - (1 - ea)));
  }
  store.save();
}
function recordM(ci, s) {   // 🧠 Xotira natijasi
  if (!ci || !s || !s.a || !s.b) return;
  const T = store.db.grpTopM = store.db.grpTopM || {}, t = T[ci] = T[ci] || {};
  const put = (x, r) => { const o = t[x.uid] = t[x.uid] || { n: x.name, w: 0, d: 0, l: 0 }; o.n = x.name; o[r]++; };
  put(s.a, s.win === 0 ? 'w' : s.win === 1 ? 'l' : 'd'); put(s.b, s.win === 1 ? 'w' : s.win === 0 ? 'l' : 'd');
  store.save();
}
// Barcha Telegram doskalari uchun bitta umumiy TOP 50.
const topPanels = new Map(), topBusy = new Set();
const topKey = (chat, uid) => String(chat) + ':' + String(uid);
function globalTopRows(db, users) {
  const E = db.grpElo || {}, people = new Map();
  for (const group of Object.values(db.grpTop || {})) {
    for (const [id, p] of Object.entries(group || {})) {
      if (!p) continue;
      const old = people.get(id);
      if (!old || Number(p.r || 1000) > old.r) people.set(id, { name: p.n, r: Number(p.r || 1000) });
      else if (!old.name && p.n) old.name = p.n;
    }
  }
  for (const id of Object.keys(E)) if (!people.has(id)) people.set(id, { r: 1000 });
  return Array.from(people, ([id, p]) => ({
    id, name: Array.from(String((users[id] || {}).name || p.name || (id === 'bot_kingkong' ? 'KingKong' : 'O‘yinchi')).replace(/[\r\n]+/g, ' ')).slice(0, 36).join(''),
    rating: Number(E[id] ?? p.r ?? 1000)
  })).filter(p => Number.isFinite(p.rating)).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)).slice(0, 50);
}
function globalTopText() {
  const rows = globalTopRows(store.db, store.users());
  return '📊 UMUMIY TOP 50\n\n' + (rows.length ? rows.map((p, i) => (i + 1) + '. ' + p.rating + ' ' + p.name).join('\n') : 'Hali o‘yin natijasi yo‘q.');
}
function topMarkup(uid) {
  return { inline_keyboard: [[{ text: '👤 Profil', callback_data: 'g:p' }], [{ text: '🔄 Yangilash', callback_data: 'g:t:' + uid }, { text: '✅ OK', callback_data: 'g:tc:' + uid }]] };
}
async function showTop(chat, uid) {
  const key = topKey(chat, uid);
  if (topBusy.has(key)) return;
  topBusy.add(key);
  try {
    const mid = topPanels.get(key), text = globalTopText(), reply_markup = topMarkup(uid);
    if (mid) {
      const r = await G.tg('editMessageText', { chat_id: chat, message_id: mid, text, reply_markup });
      if (r && (r.ok || /message is not modified/i.test(r.description || ''))) return r;
      if (!r || !/message to edit not found|message can.t be edited/i.test(r.description || '')) return r;
      topPanels.delete(key);
    }
    const r = await G.tg('sendMessage', { chat_id: chat, text, reply_markup });
    if (r && r.ok) topPanels.set(key, r.result.message_id);
    return r;
  } finally { topBusy.delete(key); }
}
function topText(ci, n, mm) {
  if (!mm) return globalTopText();
  const t = ((store.db.grpTopM || {})[ci]) || {};
  const a = Object.values(t).map(x => Object.assign({ p: x.w * 2 + x.d }, x))
    .sort((x, y) => y.p - x.p || y.w - x.w).slice(0, n || 10);
  if (!a.length) return '📊 Bu guruhda hali o‘yin natijasi yo‘q.\n@DraughtsPRObot orqali doska tashlab o‘ynang!';
  return '🧠 Xotira — guruh TOP\n' + a.map((x, i) => (['🥇', '🥈', '🥉'][i] || (i + 1) + '.') + ' ' + x.n + ' — ' + x.p + ' ochko (' + x.w + '/' + x.d + '/' + x.l + ')').join('\n');
}
function learnCi(m, q) {
  if (!m || !q.chat_instance || m.ci) return;
  m.ci = q.chat_instance;
  if (m.result) { record(m.ci, m.result); m.result = null; }
  if (m.mres) { recordM(m.ci, m.mres); m.mres = null; }
}

// ---------- o'yin tugadi (guruh kartasidagi o'yin)
function gameOver(room, m) {
  // 🗳 to'g'ri topganlarga +5
  const win = room.winner === 'white' ? 'w' : room.winner === 'black' ? 'b' : null;
  if (room.votes && win) { let ch = false; for (const [uid, v] of Object.entries(room.votes)) if (v === win && coins(uid, 5)) ch = true; if (ch) store.save(); }
  // 📊 natija (guruh noma'lum bo'lsa — keyinroq, birinchi tugma bosilganda yoziladi)
  const snap = { profileGameId: room.id ? 'room:'+room.id : '', white: room.white && { uid: room.white.uid, name: room.white.name }, black: room.black && { uid: room.black.uid, name: room.black.name }, winner: room.winner };
  if (m.ci) record(m.ci, snap); else m.result = snap;
}

// ---------- 🧠 Xotira (guruh kartasi)
function mmOver(r, m) {
  if (r.votes && r.winner >= 0) { let ch = false; for (const [uid, v] of Object.entries(r.votes)) if (v === r.winner && coins(uid, 5)) ch = true; if (ch) store.save(); }
  const s = { a: r.p[0] && { uid: r.p[0].uid, name: r.p[0].name }, b: r.p[1] && { uid: r.p[1].uid, name: r.p[1].name }, win: r.winner };
  if (m.ci) recordM(m.ci, s); else m.mres = s;
}
function mmFinished(r) { return require('./gcup.js').mmFinished(r); }   // kubok o'yini tugadi

// ---------- 🏆 guruh kubogi — gcup.js da
function cmdTour(msg, arg) { return require('./gcup.js').cmdTour(msg, arg); }
function roomFinished(room) { try { require('./gcup.js').roomFinished(room); } catch (e) { console.log('[gcup]', e.message); } }

// ---------- tugmalar
async function onCallback(q) {
  const d = String(q.data || '').split(':'), uid = String(q.from.id);
  if (d[0] !== 'g') return false;
  if (d[1] === 'p' || d[1] === 'pr' || d[1] === 'pc') {
    if (!q.message) return answer(q,'Profilni botda /profil orqali oching'),true;
    if (d[1] !== 'p' && uid !== d[2]) return answer(q,'Faqat profil egasi'),true;
    const chat=q.message.chat.id, mid=q.message.message_id, key=String(chat)+':'+uid;
    if(d[1]==='pc'){
      if(profileBusy.has(key))return answer(q,'Profil yangilanmoqda'),true;
      profileBusy.add(key); answer(q,'');
      try {
        const r=await G.tg('deleteMessage',{chat_id:chat,message_id:mid});
        if(r&&(r.ok||/message to delete not found/i.test(r.description||''))&&profilePanels.get(key)===mid)profilePanels.delete(key);
      } finally {profileBusy.delete(key);}
      return true;
    }
    answer(q,'');
    await showProfile(chat,uid,nm(q.from),d[1]==='pr'?mid:undefined);
    return true;
  }
  const R = G.rooms();
  if (d[1] === 'v') {   // 🗳 ovoz
    const room = R && R.get(d[2]); learnCi(G.msgOf(d[2]), q);
    if (!room || room.finished || !room.white || !room.black) return answer(q, 'Ovoz berish yopilgan'), true;
    if ((room.plies || 0) >= 20 || (room.gamesTotal > 1 && room.played)) return answer(q, '⌛ Ovoz berish 10-yurishgacha edi'), true;
    if (room.white.uid === uid || room.black.uid === uid) return answer(q, 'O‘yinchilar ovoz bera olmaydi 🙂'), true;
    if (!store.users()[uid]) return answer(q, 'Avval @DraughtsPRObot ni ochib ro‘yxatdan o‘ting — keyin ovoz bera olasiz', true), true;
    room.votes = room.votes || {}; room.votes[uid] = d[3] === 'b' ? 'b' : 'w';
    answer(q, '✅ Ovozingiz: ' + (d[3] === 'b' ? '⚫ ' + room.black.name : '⚪ ' + room.white.name) + '. Topsangiz +5 💰');
    G.now(room); return true;
  }
  if (d[1] === 'r') {   // 🔁 revansh
    const old = R && R.get(d[2]), m = G.msgOf(d[2]); learnCi(m, q);
    if (!old || !m) return answer(q, 'Bu o‘yin eskirgan — yangi doska tashlang'), true;
    if (!((old.white && old.white.uid === uid) || (old.black && old.black.uid === uid))) return answer(q, 'Revansh — faqat o‘yinchilar uchun'), true;
    const API = G.api(), id = rid();
    const room = API.create(id, { tc: old.tc, white: old.black && { uid: old.black.uid, name: old.black.name }, black: old.white && { uid: old.white.uid, name: old.white.name } });
    room.inline = true; room.casual = true;
    m.mkLink = LINK; const n = G.move(d[2], id); n.link = LINK(id);
    answer(q, '🔁 Revansh! Ranglar almashdi — «O‘yinga kirish» ni bosing');
    G.now(room); return true;
  }
  if (d[1] === 'mv' || d[1] === 'mr' || d[1] === 'mt') {   // 🧠 Xotira kartasi
    const MR = require('./memroom.js'), r = MR.rooms.get(d[2]), m = G.msgOf('mm:' + d[2]); learnCi(m, q);
    if (d[1] === 'mt') return answer(q, topText(q.chat_instance, 5, true), true), true;
    if (!r) return answer(q, 'Bu o‘yin eskirgan — yangi karta tashlang'), true;
    if (d[1] === 'mv') {
      if (r.status !== 'play') return answer(q, 'Ovoz berish yopilgan'), true;
      if (r.S && Object.keys(r.S.done).length / 2 >= 3) return answer(q, '⌛ Ovoz berish 3 ta juftlik topilguncha edi'), true;
      if (r.p.some(x => x.uid === uid)) return answer(q, 'O‘yinchilar ovoz bera olmaydi 🙂'), true;
      if (!store.users()[uid]) return answer(q, 'Avval @DraughtsPRObot ni ochib ro‘yxatdan o‘ting — keyin ovoz bera olasiz', true), true;
      r.votes = r.votes || {}; r.votes[uid] = d[3] === '1' ? 1 : 0;
      answer(q, '✅ Ovozingiz: ' + (r.p[r.votes[uid]] ? r.p[r.votes[uid]].name : '') + '. Topsangiz +5 💰'); G.mmNow(r); return true;
    }
    if (!r.p.some(x => x.uid === uid)) return answer(q, 'Revansh — faqat o‘yinchilar uchun'), true;
    if (!MR.again(r)) return answer(q, 'Hozir revansh qilib bo‘lmaydi'), true;
    answer(q, '🔁 Revansh! Ikkalangiz «O‘yinga kirish» ni bosing'); G.mmNow(r); return true;
  }
  if (d[1] === 'tc') {
    if (!q.message || uid !== d[2]) return answer(q, 'TOPni ochgan odam yopadi'), true;
    const chat = q.message.chat.id, mid = q.message.message_id, key = topKey(chat, uid);
    if (topBusy.has(key)) return answer(q, 'TOP yangilanmoqda'), true;
    topBusy.add(key); answer(q, '');
    try {
      const r = await G.tg('deleteMessage', { chat_id: chat, message_id: mid });
      if (r && (r.ok || /message to delete not found/i.test(r.description || '')) && topPanels.get(key) === mid) topPanels.delete(key);
    } finally { topBusy.delete(key); }
    return true;
  }
  if (d[1] === 't') {
    if (!q.message) {
      if (d[2]) learnCi(G.msgOf(d[2]), q);
      await G.tg('answerCallbackQuery', { callback_query_id: q.id, url: 'https://t.me/DraughtsPRObot?start=top50' });
      return true;
    }
    if (d[2] && /^\d+$/.test(d[2]) && d[2] !== uid) return answer(q, 'TOPni ochgan odam yangilaydi'), true;
    answer(q, '');
    const chat = q.message.chat.id, mid = q.message.message_id, key = topKey(chat, uid);
    if (!d[2] || d[2] === uid) {
      if (!topPanels.has(key)) topPanels.set(key, mid);
    }
    await showTop(chat, uid);
    return true;
  }
  if (d[1] === 'tv') return require('./tvgrp.js').onCallback(q);   // 📺 jonli efir doskasi
  if (d[1] === 'gb') return require('./gboard.js').onCallback(q, d, uid);   // 🎲 guruhdagi tugmali doska
  if (d[1] === 'j' || d[1] === 's' || d[1] === 'x' || d[1] === 'l') return require('./gcup.js').onCallback(q, d, uid);   // 🏆 kubok
  return false;
}
async function cmdTop(msg) { return showTop(msg.chat.id, String(msg.from.id)); }
module.exports = { record, recordM, mmOver, mmFinished, setLink: f => { LINK = f; try { require('./gcup.js').setLink(f); } catch (e) {} }, gameOver, roomFinished, onCallback, cmdTop, cmdTour, topText, showTop, globalTopRows, globalTopText, cmdProfile, showProfile, profileStats };
