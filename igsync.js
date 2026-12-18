'use strict';
// igsync.js — 📸 Instagram API (rasmiy, graph.instagram.com): kalitni saqlash (/igtoken), har 5 daqiqada Reels va izohlarni o'qish,
// kalitni har kuni yangilab turish (60 kunlik kalit muddati uzayadi). Holat «kv» jadvalida alohida qator: 'ig' (store.save() emas).
// Admin buyruqlari (faqat ADMIN_IDS, faqat bot bilan shaxsiy chatda):
//   /igtoken <kalit>  — kalitni saqlash (xabar darhol o'chiriladi)
//   /igtoken ochir    — kalitni o'chirish
//   /ig               — holat: akkaunt, kalit muddati, videolar, oxirgi izohlar
const store = require('./store.js');

const API = 'https://graph.instagram.com', FB = 'https://graph.facebook.com';   // Instagram login kaliti / Unified login (system-user) kaliti
const IGID = () => String(process.env.IG_USER_ID || '17841429611735567');   // shashkapro.uz Instagram ID (maxfiy emas)
const POLL_MS = 5 * 60e3, REFRESH_MS = 24 * 3600e3, MEDIA_N = 25, CM_MAX = 5000, CM_PAGES = 10;
const COIN = 50;   // 🪙 bitta videoga izoh (shaxsiy kod bilan) — bir marta
const ADM = () => (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
const tg = (m, p) => { try { return require('./gcard.js').tg(m, p); } catch (e) { return Promise.resolve(null); } };

let S = null, loading = null, timer = null, busy = false;
const blank = () => ({ token: '', host: 'ig', at: 0, exp: 0, ref: 0, user: null, media: [], cm: {}, last: 0, err: '' });
// 🪙 tanga holati alohida qatorda ('igcoin') — kalit o'chirilsa ham berilgan tangalar yo'qolmaydi
//   code: uid→kod, byCode: kod→uid, ig: IG login→uid, igOf: uid→IG login (bir-biriga bittadan), aw: 'media:uid'→vaqt
let C = null, cLoading = null;
const cBlank = () => ({ code: {}, byCode: {}, ig: {}, igOf: {}, aw: {}, rq: [], rd: {}, qr: {}, qrFrom: 0 });
// 💬 izohlarga shashkapro.uz nomidan javob: rq — navbat, rd — javob yozilgan izohlar, qr — savolga javob yozilgan videolar
const RE_Q = /\b(tanga|tangani|tangalar|tangani|kod|kodni|qayerdan|qanaqa kod|qanday olinadi|qanday olsa)\b/i, REPLY_MAX = 10;
const REPLY_OK = '+' + COIN + ' tanga hisobingizga tushdi. Rahmat!';
const REPLY_Q = 'Telegram’da DraughtsPRObot’ni oching, «Instagram videolari» dagi shaxsiy kodingizni izohga yozing — har video uchun ' + COIN + ' tanga.';

async function load() {
  if (S) return S;
  if (!loading) loading = (async () => { let v = null; try { v = await store.kvGet('ig'); } catch (e) {} S = Object.assign(blank(), v && typeof v === 'object' ? v : {}); return S; })();
  return loading;
}
async function save() { if (S) { try { await store.kvSet('ig', S); } catch (e) {} } }
async function cLoad() {
  if (C) return C;
  if (!cLoading) cLoading = (async () => { let v = null; try { v = await store.kvGet('igcoin'); } catch (e) {} C = Object.assign(cBlank(), v && typeof v === 'object' ? v : {}); return C; })();
  return cLoading;
}
async function cSave() { if (C) { try { await store.kvSet('igcoin', C); } catch (e) {} } }

// shaxsiy kod: SP-XXXX (chalkash belgilarsiz: 0/O, 1/I/L yo'q)
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
// lazy: tarqatmada har kodda bazaga yozilmaydi (baza band bo'lmasin) — flushCodes() bilan to'plab yoziladi
let cDirty = false;
async function flushCodes() { if (cDirty) { cDirty = false; await cSave(); } }
async function codeOf(uid, make, lazy) {
  await cLoad(); uid = String(uid);
  if (C.code[uid] || !make) return C.code[uid] || '';
  let k = '';
  for (let i = 0; i < 50 && (!k || C.byCode[k]); i++) { k = 'SP-'; for (let j = 0; j < 4; j++) k += ABC[Math.floor(Math.random() * ABC.length)]; }
  C.code[uid] = k; C.byCode[k] = uid; if (lazy) cDirty = true; else await cSave();
  return k;
}
// izoh matnidan kodni topish: «SP-4KX9», «sp 4kx9», «SP4KX9» — hammasi bir xil
function findCodes(t) {
  const out = [], re = /\bsp[\s\-_.]*([2-9a-hj-km-np-z]{4})\b/gi; let m;
  while ((m = re.exec(String(t || '')))) out.push('SP-' + m[1].toUpperCase());
  return out;
}
const isVideo = m => /REELS|VIDEO/i.test(String((m && m.type) || ''));

// har bir izohni ko'rib chiqadi: kod egasiga shu video uchun bir marta COIN tanga.
// Bitta Instagram akkaunti faqat bitta Telegram akkauntiga tanga olib beradi (ko'p akkaunt bilan yig'ishning oldi olinadi).
// 💬 umumiy chatda: «M Instagram'dagi izohi uchun +50 tanga oldi» (bir nechta bo'lsa — bitta xabar)
function chatNews(uids) {
  const us = store.users() || {}, names = uids.map(u => String((us[u] && us[u].name) || 'O‘yinchi').replace(/\s+/g, ' ').trim().slice(0, 24));
  const link = (process.env.TG_APP_LINK || process.env.APP_LINK || 'https://t.me/DraughtsPRObot/play').replace(/\/$/, '') + '?startapp=igr';
  const text = names.length === 1 ? names[0] + ' Instagram’dagi izohi uchun +' + COIN + ' tanga oldi! Siz ham videoga shaxsiy kodingizni yozib tanga oling.'
    : names.length + ' kishi Instagram izohi uchun ' + COIN + ' tangadan oldi: ' + names.slice(0, 6).join(', ') + (names.length > 6 ? ' va boshqalar' : '') + '. Siz ham oling!';
  require('./pchat.js').announce('igaw:' + uids.join(','), text, link);
}
async function award() {
  await load(); await cLoad();
  if (!Object.keys(C.byCode).length) return 0;   // hali hech kim kod olmagan
  const vids = new Map((S.media || []).filter(isVideo).map(m => [m.id, m]));
  let econ = null, n = 0; const got = [];
  for (const [cid, c] of Object.entries(S.cm || {})) {
    if (!vids.has(c.m) || !c.u) continue;
    for (const k of findCodes(c.t)) {
      const uid = C.byCode[k]; if (!uid) continue;
      const iu = String(c.u).toLowerCase();
      if (C.ig[iu] && C.ig[iu] !== uid) continue;          // bu Instagram akkaunti boshqa odamga bog'langan
      if (C.igOf[uid] && C.igOf[uid] !== iu) continue;     // bu odam boshqa Instagram akkaunti bilan bog'langan
      const key = c.m + ':' + uid; if (C.aw[key]) continue;
      if (!econ) { try { econ = require('./economy.js'); } catch (e) { return n; } }
      if (!econ.add(uid, COIN, 'Instagram izohi')) continue;
      C.ig[iu] = uid; C.igOf[uid] = iu; C.aw[key] = Date.now(); n++; if (!got.includes(uid)) got.push(uid);
      if (!C.rd[cid]) C.rq.push({ id: cid, t: '@' + c.u + ' ' + REPLY_OK });
      tg('sendMessage', { chat_id: uid, text: '🪙 Instagram’dagi izohingiz uchun +' + COIN + ' tanga!\n@' + c.u + ' · «' + String((vids.get(c.m).cap || 'video')).split('\n')[0].slice(0, 40) + '»' });
    }
  }
  if (n) await cSave();
  if (got.length) { try { chatNews(got); } catch (e) {} }
  return n;
}

// savolga javob: kodsiz, «tanga / qanday / ?» bor izoh — har videoda bir marta, faqat funksiya yoqilgandan keyingi izohlar
async function questions() {
  await load(); await cLoad();
  if (!C.qrFrom) { C.qrFrom = Date.now(); await cSave(); return 0; }
  const me = String((S.user && S.user.username) || '').toLowerCase(); let n = 0;
  for (const [cid, c] of Object.entries(S.cm || {})) {
    if (C.qr[c.m] || C.rd[cid] || !c.u || String(c.u).toLowerCase() === me) continue;
    if (!c.ts || Date.parse(c.ts) < C.qrFrom) continue;
    if (findCodes(c.t).length || !RE_Q.test(c.t)) continue;
    C.qr[c.m] = Date.now(); C.rq.push({ id: cid, t: '@' + c.u + ' ' + REPLY_Q }); n++;
  }
  if (n) await cSave();
  return n;
}

// navbatdagi javoblarni yozish. Ruxsat yo'q bo'lsa — to'xtaydi, sababini /ig ko'rsatadi, adminga bir marta xabar.
async function sendReplies() {
  await load(); await cLoad();
  if (!S.token || S.replyOff || !C.rq.length) return 0;
  const H = S.host === 'fb' ? 'fb' : 'ig'; let n = 0;
  while (C.rq.length && n < REPLY_MAX) {
    const r = C.rq[0];
    if (C.rd[r.id]) { C.rq.shift(); continue; }
    try { await call('/' + r.id + '/replies', { message: r.t }, S.token, H, 'POST'); C.rd[r.id] = Date.now(); C.rq.shift(); n++; }
    catch (e) {
      const m = String(e.message || '');
      if (/permission|not authorized|\(#10\)|\(#200\)|scope|does not have/i.test(m)) {
        S.replyOff = 'Izohlarga javob yozishga ruxsat yo‘q: ' + m.slice(0, 120); await save();
        for (const a of ADM()) tg('sendMessage', { chat_id: a, text: '💬 Instagram: ' + S.replyOff + '\nKalitni «izohlarni boshqarish» ruxsati bilan qayta oling va /igtoken bilan yuboring.' });
      } else if (/does not exist|deleted|Unsupported/i.test(m)) { C.rd[r.id] = -1; C.rq.shift(); continue; }   // izoh o'chirilgan
      break;
    }
  }
  const ids = Object.keys(C.rd); if (ids.length > CM_MAX) for (const id of ids.slice(0, ids.length - CM_MAX)) delete C.rd[id];
  await cSave();
  return n;
}

// kalitdagi ruxsatlar (faqat Facebook/Unified kaliti uchun ko'rinadi)
async function perms() {
  await load(); if (!S.token || S.host !== 'fb') return null;
  try { const j = await call('/me/permissions', {}, S.token, 'fb'); return ((j && j.data) || []).filter(p => p.status === 'granted').map(p => p.permission); }
  catch (e) { return null; }
}

// 🔒 kalit hech qachon logga yoki xabarga chiqmaydi: xatodan faqat Graph xabari olinadi
async function call(path, params, token, host, method) {
  const u = new URL((host === 'fb' ? FB : API) + path);
  for (const [k, v] of Object.entries(params || {})) u.searchParams.set(k, String(v));
  u.searchParams.set('access_token', token);
  let r, j = null;
  try { r = await fetch(u, { method: method || 'GET', signal: AbortSignal.timeout(20e3) }); j = await r.json(); }
  catch (e) { throw new Error('Instagram bilan aloqa yo‘q'); }
  if (!r.ok || (j && j.error)) throw new Error((j && j.error && j.error.message ? String(j.error.message) : 'HTTP ' + r.status).slice(0, 200));
  return j;
}

// kalit turini aniqlash: avval Instagram login (graph.instagram.com/me), bo'lmasa Unified login (graph.facebook.com/<IG ID>)
async function who(token) {
  try { const u = await call('/me', { fields: 'user_id,username' }, token, 'ig'); return { host: 'ig', id: String(u.user_id || u.id || ''), username: String(u.username || '') }; }
  catch (e1) {
    try { const u = await call('/' + IGID(), { fields: 'id,username' }, token, 'fb'); return { host: 'fb', id: String(u.id || IGID()), username: String(u.username || '') }; }
    catch (e2) { throw new Error(e2.message); }
  }
}

async function refresh(force) {
  await load(); if (!S.token || S.host === 'fb') return false;   // system-user kaliti muddatsiz — yangilash shart emas
  if (!force && Date.now() - (S.ref || S.at) < REFRESH_MS) return false;
  try {
    const j = await call('/refresh_access_token', { grant_type: 'ig_refresh_token' }, S.token);
    if (j && j.access_token) { S.token = j.access_token; S.exp = Date.now() + (Number(j.expires_in) || 5184000) * 1000; S.ref = Date.now(); await save(); return true; }
  } catch (e) { S.err = 'Kalitni yangilab bo‘lmadi: ' + e.message; await save(); }
  return false;
}

// Reels va ularning izohlari: izohlar soni o'zgargan videolargina qayta o'qiladi
async function poll() {
  await load(); if (!S.token || busy) return null;
  busy = true;
  try {
    const H = S.host === 'fb' ? 'fb' : 'ig', base = H === 'fb' ? '/' + ((S.user && S.user.id) || IGID()) : '/me';
    const j = await call(base + '/media', { fields: 'id,caption,media_type,media_product_type,media_url,permalink,thumbnail_url,timestamp,comments_count,like_count', limit: MEDIA_N }, S.token, H);
    const old = new Map((S.media || []).map(m => [m.id, m])), media = [];
    let fresh = 0;
    for (const m of (j && j.data) || []) {
      const o = old.get(m.id), x = { id: String(m.id), cap: String(m.caption || '').slice(0, 300), type: m.media_product_type || m.media_type || '', url: m.permalink || '', th: m.thumbnail_url || '', vu: /VIDEO|REELS/i.test(m.media_type || m.media_product_type || '') ? (m.media_url || '') : '', ts: m.timestamp || '', cc: Number(m.comments_count) || 0, lc: Number(m.like_count) || 0 };
      media.push(x);
      if (x.cc && (!o || o.cc !== x.cc)) {
        let c = await call('/' + x.id + '/comments', { fields: 'id,text,username,timestamp', limit: 50 }, S.token, H);
        for (let pg = 0; c && pg < CM_PAGES; pg++) {   // 50 tadan ortiq izoh — keyingi sahifalar ham o'qiladi
          for (const k of c.data || []) if (!S.cm[k.id]) { S.cm[k.id] = { m: x.id, u: String(k.username || ''), t: String(k.text || '').slice(0, 300), ts: k.timestamp || '' }; fresh++; }
          const nx = c.paging && c.paging.cursors && c.paging.next && c.paging.cursors.after; if (!nx) break;
          c = await call('/' + x.id + '/comments', { fields: 'id,text,username,timestamp', limit: 50, after: nx }, S.token, H);
        }
      }
    }
    S.media = media;
    const ids = Object.keys(S.cm); if (ids.length > CM_MAX) for (const id of ids.slice(0, ids.length - CM_MAX)) delete S.cm[id];
    S.last = Date.now(); S.err = ''; await save();
    let coins = 0, replies = 0; try { coins = await award(); await questions(); replies = await sendReplies(); } catch (e) {}
    try { await require('./igpost.js').check(media); } catch (e) { console.log('[igpost]', e.message); }   // 🎬 yangi video — a'zolar, guruhlar, kanalga xabar
    return { media: media.length, fresh, coins, replies };
  } catch (e) { S.err = e.message; S.last = Date.now(); await save(); return null; }
  finally { busy = false; }
}

function days(ms) { return Math.max(0, Math.round(ms / 86400e3)); }
function tm(ts) { if (!ts) return '—'; const d = new Date(ts); return d.toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }

async function status() {
  await load();
  if (!S.token) return '📸 Instagram ulanmagan.\nKalitni botga shaxsiy xabarda yuboring: /igtoken <kalit>';
  const cms = Object.values(S.cm || {}), last5 = cms.slice(-5).reverse();
  await cLoad(); const aw = Object.keys(C.aw || {}).length, pm = await perms();
  return '📸 Instagram: @' + ((S.user && S.user.username) || '?') + '\n' +
    '🔑 Kalit: ' + (S.host === 'fb' ? 'muddatsiz (system-user)' : S.exp ? days(S.exp - Date.now()) + ' kun amal qiladi (har kuni o‘zi yangilanadi)' : 'muddati noma’lum') + '\n' +
    '🎬 Videolar: ' + (S.media || []).length + ' · izohlar: ' + cms.length + '\n' +
    '🪙 Izoh uchun tanga: ' + aw + ' marta (' + aw * COIN + ' tanga) · kod olganlar: ' + Object.keys(C.code || {}).length + '\n' +
    '💬 Izohlarga javob: ' + (S.replyOff ? '⛔ ' + S.replyOff : 'yoqilgan · yozilgan: ' + Object.values(C.rd || {}).filter(v => v > 0).length + ' · navbatda: ' + (C.rq || []).length) + '\n' +
    (pm ? '🔐 Ruxsatlar: ' + (pm.filter(p => /instagram|pages/.test(p)).join(', ') || '—') + (pm.some(p => /instagram(_business)?_manage_comments/.test(p)) ? '' : '\n⚠️ «instagram_manage_comments» yo‘q — izohga javob yozilmaydi') + '\n' : '') +
    '🕒 Oxirgi tekshiruv: ' + (S.last ? tm(S.last) : '—') + (S.err ? '\n⚠️ ' + S.err : '') +
    (last5.length ? '\n\nOxirgi izohlar:\n' + last5.map(c => '• @' + c.u + ': ' + c.t.slice(0, 80)).join('\n') : '');
}

async function cmd(msg, text, name) {
  const from = String(msg.from && msg.from.id), c = msg.chat.id, priv = msg.chat.type === 'private';
  if (!ADM().includes(from)) return false;
  const say = t => tg('sendMessage', { chat_id: c, text: t });
  if (name === '/ig') { await say(await status()); return true; }
  // /igtoken
  const arg = String(text || '').trim().split(/\s+/).slice(1).join(' ').trim();
  if (arg) tg('deleteMessage', { chat_id: c, message_id: msg.message_id });   // kalit chatda qolmasin
  if (!priv) { await say('🔒 Kalitni faqat bot bilan shaxsiy chatda yuboring. Bu xabar o‘chirildi — kalitni Meta’da yangilab oling.'); return true; }
  await load();
  if (!arg) { await say('Foydalanish:\n/igtoken <kalit> — Meta’dagi «Generate token» kalitini saqlash\n/igtoken ochir — kalitni o‘chirish\n/ig — holat'); return true; }
  if (/^(ochir|o‘chir|o'chir|off)$/i.test(arg)) { S = blank(); await save(); await say('🗑 Instagram kaliti o‘chirildi.'); return true; }
  if (!/^[A-Za-z0-9_\-.|]{40,}$/.test(arg)) { await say('❌ Bu kalitga o‘xshamaydi. Meta’da «Generate token» bosib, kalitni to‘liq nusxalang.'); return true; }
  try {
    const u = await who(arg);
    S.token = arg; S.host = u.host; S.at = Date.now(); S.ref = Date.now(); S.exp = u.host === 'fb' ? 0 : Date.now() + 60 * 86400e3; S.user = { id: u.id, username: u.username }; S.err = ''; S.replyOff = '';
    await save();
    await say('✅ Instagram ulandi: @' + S.user.username + '\nKalit xabaringiz o‘chirildi. Videolar va izohlar o‘qilmoqda…');
    const r = await poll();
    await say(r ? '🎬 ' + r.media + ' ta video, ' + r.fresh + ' ta izoh o‘qildi. Holat: /ig' : '⚠️ Videolarni o‘qib bo‘lmadi: ' + (S.err || 'noma’lum xato'));
  } catch (e) { await say('❌ Kalit ishlamadi: ' + e.message); }
  return true;
}

function start() {
  if (timer) return;
  const tick = async () => { try { await load(); if (S.token) { await refresh(false); await poll(); } } catch (e) {} };
  setTimeout(tick, 60e3);
  timer = setInterval(tick, POLL_MS); if (timer.unref) timer.unref();
}

// keyingi bosqichlar uchun (videolar ilovada, izoh uchun tanga)
async function media() { await load(); return (S.media || []).slice(); }
async function comments() { await load(); return Object.entries(S.cm || {}).map(([id, c]) => Object.assign({ id }, c)); }

// 🎬 mini-ilova uchun: GET /api/ig/reels — videolar, foydalanuvchining kodi va tanga olingan videolar.
// Kalit va izohlar mijozga chiqmaydi; video havolalari (media_url) har 5 daqiqada yangilanadi.
async function http(req, res, url, { send, verifyInitData }) {
  if (url.pathname !== '/api/ig/reels' || req.method !== 'GET') { send(res, 404, { error: 'nf' }); return true; }
  try {
    await load(); await cLoad();
    const t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN), uid = t ? String(t.id) : '';
    const now = Date.now(), items = (S.media || []).filter(isVideo).map(m => ({ id: m.id, cap: m.cap, th: m.th, vu: m.vu || '', url: m.url, ts: m.ts, lc: m.lc, cc: m.cc, nw: m.ts && now - Date.parse(m.ts) < 3 * 86400e3 ? 1 : 0 }));
    const code = uid ? await codeOf(uid, true) : '';
    const done = uid ? items.filter(m => C.aw[m.id + ':' + uid]).map(m => m.id) : [];
    send(res, 200, { on: !!S.token, coin: COIN, code, done, ig: uid ? (C.igOf[uid] || '') : '', items });
  } catch (e) { send(res, 500, { error: 'ig' }); }
  return true;
}

module.exports = { flushCodes, cmd, start, poll, refresh, status, media, comments, award, questions, sendReplies, perms, codeOf, findCodes, http, COIN, _t: { reset: () => { S = null; loading = null; busy = false; C = null; cLoading = null; } } };
