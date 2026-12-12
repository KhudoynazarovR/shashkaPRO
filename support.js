'use strict';
// 💬 Yordam yozishmasi: foydalanuvchi ↔ admin, har kimning alohida yozishmasi.
// Ma'lumot: store.db.sup = { th: { uid: yozishma }, quick: [tayyor javoblar], seq }
// Rasmlar diskda: SUP_DIR (standart data/sup), havolasi faqat egasi va adminga ochiq.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = process.env.SUP_DIR || path.join(__dirname, 'data', 'sup');
const MAX_MSGS = 200;            // bitta yozishmada saqlanadigan xabarlar
const MAX_TEXT = 1500;
const MAX_IMG = 600000;          // base64 uzunligi (~450 KB rasm)
const GAP_MS = 8000;             // ikki xabar orasida kamida
const DAY_MSGS = 40, DAY_IMGS = 10;
const IMG_KEEP_DAYS = 30;        // hal qilingan yozishma rasmlari shuncha kundan keyin o'chadi
const TOPICS = ['xato', 'taklif', 'tolov', 'shikoyat', 'savol'];
const TOPIC_NAME = { xato: 'Xato', taklif: 'Taklif', tolov: 'To‘lov', shikoyat: 'Shikoyat', savol: 'Savol' };
const DEFAULT_QUICK = [
  'Rahmat, xabaringizni oldik. Tez orada ko‘rib chiqamiz.',
  'Xato tuzatildi. Ilovani yopib, qayta oching.',
  'Iltimos, xato chiqqan sahifaning skrinshotini yuboring.',
  'Olmoslar o‘yinlarda, kunlik vazifalarda va do‘st taklif qilganda beriladi.',
  'Premium: 2× tanga, reytingli bot chaqiruvlari tekin va natijalarni yashirish.'
];

const clean = s => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').replace(/\r/g, '').trim();
const today = (t = Date.now()) => new Date(t + 5 * 3600e3).toISOString().slice(0, 10);   // Toshkent kuni

function root(db) {
  if (!db.sup || typeof db.sup !== 'object') db.sup = {};
  const s = db.sup;
  if (!s.th || typeof s.th !== 'object') s.th = {};
  if (!Array.isArray(s.quick)) s.quick = DEFAULT_QUICK.slice();
  if (!s.seq) s.seq = 1;
  if (!Array.isArray(s.bc)) s.bc = [];                     // admin → hammaga xabarlar
  if (!s.bcSeen || typeof s.bcSeen !== 'object') s.bcSeen = {};
  if (!s.imported) importOld(db, s);
  if (!s.ctxClean) {   // avval saqlangan xabarlardagi Telegram kirish ma'lumotini bir marta tozalash
    Object.values(s.th).forEach(th => (th.m || []).forEach(m => { if (m.ctx && m.ctx.page && /tgWebApp/i.test(m.ctx.page)) m.ctx.page = safePage(m.ctx.page); }));
    s.ctxClean = 1;
  }
  return s;
}
// eski «Taklif va shikoyatlar» xabarlari (db.feedback) yozishmalarga ko'chadi
function importOld(db, s) {
  s.imported = 1;
  (Array.isArray(db.feedback) ? db.feedback : []).forEach(f => {
    if (!f || !f.uid || !f.text) return;
    const th = thread(s, f.uid, String(f.name || '').replace(/\s*#\d+$/, ''));
    th.m.push({ id: s.seq++, f: 'u', t: f.t || Date.now(), x: String(f.text).slice(0, MAX_TEXT) });
    th.last = Math.max(th.last || 0, f.t || 0);
  });
}
function thread(s, uid, name) {
  uid = String(uid);
  let th = s.th[uid];
  if (!th) th = s.th[uid] = { uid, name: name || uid, un: '', st: 'open', topic: '', ua: 0, uu: 0, last: 0, notes: [], m: [], day: '', dn: 0, di: 0 };
  if (name) th.name = String(name).slice(0, 40);
  return th;
}
const MAX_BC = 20;
// Hammaga xabar: har bir foydalanuvchi yozishmasining tepasida ko'rinadi
function broadcast(s, text, now = Date.now()) {
  const x = clean(text).slice(0, MAX_TEXT);
  if (!x) throw Error('Xabar bo‘sh');
  const b = { id: s.seq++, t: now, x };
  s.bc.push(b); if (s.bc.length > MAX_BC) s.bc = s.bc.slice(-MAX_BC);
  return b;
}
function bcUnread(s, uid) { const seen = s.bcSeen[String(uid)] || 0; return s.bc.filter(b => b.t > seen).length; }
function lastFrom(th) { const m = th.m[th.m.length - 1]; return m ? m.f : ''; }

// sahifa manzilidan Telegram kirish ma'lumoti (#tgWebAppData=…, tgWebAppVersion …) olib tashlanadi — u adminga ham yuborilmasin
function safePage(v) {
  const t = String(v || '');
  const i = t.indexOf('#'), base = i < 0 ? t : t.slice(0, i), h = i < 0 ? '' : t.slice(i + 1);
  const b = /tgWebApp/.test(base) && !base.startsWith('/') ? '' : base;
  const rest = h.split('&').filter(x => x && !/^tgWebApp/i.test(x)).join('&');
  return (b + (rest ? '#' + rest : '')) || '/';
}
function safeCtx(c) {
  if (!c || typeof c !== 'object') return null;
  const o = {};
  ['ua', 'ver', 'page', 'scr', 'lang', 'tz', 'game', 'net'].forEach(k => { if (c[k] != null && c[k] !== '') o[k] = String(k === 'page' ? safePage(c[k]) : c[k]).slice(0, k === 'ua' ? 200 : 60); });
  return Object.keys(o).length ? o : null;
}

// rasm: data URL → diskka; nomi tasodifiy, egasi yoziladi
function saveImg(s, owner, dataUrl) {
  const mm = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!mm || dataUrl.length > MAX_IMG) throw Error('Rasm noto‘g‘ri yoki juda katta');
  const buf = Buffer.from(mm[2], 'base64');
  const sig = buf.slice(0, 12).toString('hex');
  const ok = sig.startsWith('ffd8ff') || sig.startsWith('89504e47') || (sig.startsWith('52494646') && buf.slice(8, 12).toString() === 'WEBP');
  if (!ok) throw Error('Faqat rasm yuborish mumkin');
  const id = String(owner) + '_' + crypto.randomBytes(9).toString('hex') + '.' + (mm[1] === 'jpeg' ? 'jpg' : mm[1]);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, id), buf);
  return id;
}
function imgPath(id) {
  if (!/^\d{1,20}_[0-9a-f]{18}\.(jpg|png|webp)$/.test(String(id || ''))) return null;
  return path.join(DIR, id);
}

// ✉️ foydalanuvchi xabari
function userSend(s, me, j, now = Date.now(), isAdm = false) {
  const th = thread(s, me.id, me.name);
  if (me.username) th.un = String(me.username).slice(0, 40);
  if (th.ban && !isAdm) throw Error('Sizga yozish vaqtincha cheklangan');
  const text = clean(j.text).slice(0, MAX_TEXT);
  if (!text && !j.img) throw Error('Xabar bo‘sh');
  if (text && text.length < 2 && !j.img) throw Error('Xabar juda qisqa');
  const lastU = [...th.m].reverse().find(m => m.f === 'u');
  if (!isAdm && lastU && now - lastU.t < GAP_MS) throw Error('Biroz kuting va qayta yuboring');
  const d = today(now);
  if (th.day !== d) { th.day = d; th.dn = 0; th.di = 0; }
  if (!isAdm && th.dn >= DAY_MSGS) throw Error('Bugungi xabarlar limiti tugadi');
  if (!isAdm && j.img && th.di >= DAY_IMGS) throw Error('Bugungi rasm limiti tugadi');
  const msg = { id: s.seq++, f: 'u', t: now, x: text };
  if (j.img) { msg.img = saveImg(s, me.id, j.img); th.di++; }
  const ctx = safeCtx(j.ctx); if (ctx) msg.ctx = ctx;
  if (TOPICS.includes(j.topic)) { msg.tp = j.topic; th.topic = j.topic; }
  th.dn++;
  th.m.push(msg); trim(th);
  th.ua = (th.ua || 0) + 1; th.st = 'open'; th.last = now;
  return { th, msg };
}
// ↩️ admin javobi (ilovadan yoki Telegram «Reply» orqali)
function adminSend(s, uid, j, now = Date.now()) {
  const th = s.th[String(uid)];
  if (!th) throw Error('Yozishma topilmadi');
  const text = clean(j.text).slice(0, MAX_TEXT);
  if (!text && !j.img) throw Error('Javob bo‘sh');
  const msg = { id: s.seq++, f: 'a', t: now, x: text };
  if (j.img) msg.img = saveImg(s, uid, j.img);
  th.m.push(msg); trim(th);
  th.uu = (th.uu || 0) + 1; th.ua = 0; th.last = now;
  return { th, msg };
}
function trim(th) {
  if (th.m.length <= MAX_MSGS) return;
  th.m.splice(0, th.m.length - MAX_MSGS).forEach(m => { if (m.img) rmImg(m.img); });
}
function rmImg(id) { const p = imgPath(id); if (p) try { fs.unlinkSync(p); } catch (e) {} }

// 🧹 hal qilinganlarning eski rasmlari
function sweep(s, now = Date.now()) {
  let n = 0;
  Object.values(s.th).forEach(th => {
    if (th.st !== 'done') return;
    th.m.forEach(m => { if (m.img && now - m.t > IMG_KEEP_DAYS * 864e5) { rmImg(m.img); delete m.img; m.gone = 1; n++; } });
  });
  return n;
}

function summary(th) {
  const m = th.m[th.m.length - 1] || {};
  return { uid: th.uid, name: th.name, un: th.un, st: th.st, topic: th.topic, ua: th.ua || 0, last: th.last || 0, ban: !!th.ban,
    prev: (m.f === 'a' ? 'Siz: ' : '') + (m.x || (m.img ? '[rasm]' : '')).slice(0, 80), waiting: lastFrom(th) === 'u' && th.st !== 'done' };
}
function list(s, f, q) {
  q = String(q || '').toLowerCase().trim();
  return Object.values(s.th).filter(th => th.m.length)
    .filter(th => f === 'unread' ? th.ua > 0 : f === 'wait' ? (lastFrom(th) === 'u' && th.st !== 'done') : f === 'done' ? th.st === 'done' : true)
    .filter(th => !q || th.uid.includes(q) || String(th.name).toLowerCase().includes(q) || String(th.un).toLowerCase().includes(q) || th.m.some(m => String(m.x || '').toLowerCase().includes(q)))
    .sort((a, b) => (b.last || 0) - (a.last || 0)).slice(0, 200).map(summary);
}
const pub = m => ({ id: m.id, f: m.f, t: m.t, x: m.x, img: m.img || '', gone: !!m.gone, tp: m.tp || '' });

// 📣 Telegram bildirishnomalari
function admins() { return [...new Set(String((process.env.ADMIN_IDS || '') + ',' + (process.env.ADMIN_ID || '')).split(',').map(x => x.trim()).filter(Boolean))]; }
function tgSend(chat, text) {
  const t = process.env.BOT_TOKEN; if (!t) return Promise.resolve(false);
  return fetch('https://api.telegram.org/bot' + t + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: text.slice(0, 4000) }), signal: AbortSignal.timeout(8000) })
    .then(r => r.json()).then(j => !!(j && j.ok)).catch(() => false);
}
function notifyAdmins(th, msg) {
  const c = msg.ctx || {};
  const info = [msg.tp ? 'Mavzu: ' + TOPIC_NAME[msg.tp] : '', c.page ? 'Sahifa: ' + c.page : '', c.ver ? 'Versiya: ' + c.ver : '', c.ua ? 'Qurilma: ' + c.ua.slice(0, 90) : ''].filter(Boolean).join('\n');
  // «💬 Taklif/shikoyat» va «#ID» — bot.js shu xabarga «Reply» ni taniydi
  const text = '💬 Taklif/shikoyat\n' + th.name + ' #' + th.uid + (th.un ? ' @' + th.un : '') + '\n\n' + (msg.x || '') + (msg.img ? '\n[rasm ilova qilingan — ilovada ko‘ring]' : '') + (info ? '\n\n' + info : '') + '\n\n↩️ Javob: shu xabarga «Reply» qiling yoki Menyu → Sozlamalar → Yordam xabarlari';
  admins().forEach(id => tgSend(id, text));
}
function notifyUser(th, msg) {
  return tgSend(th.uid, '📩 Dasturchidan javob:\n\n' + (msg.x || '[rasm]') + '\n\n💬 Yozishmani ochish: Menyu → Taklif va shikoyatlar');
}

// bot.js'dagi Telegram «Reply» javobi ham yozishmaga tushadi
function recordAdminReply(uid, text) {
  try {
    const store = require('./store'); if (!store.isReady()) return false;
    const s = root(store.db); if (!s.th[String(uid)]) return false;
    adminSend(s, uid, { text }); store.save(); return true;
  } catch (e) { return false; }
}

function who(req, h) {
  let me = null;
  try { me = require('./guests').verify(req.headers['x-init-data']); } catch (e) {}
  if (!me) me = h.verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
  if (!me || !me.id) return null;
  return { id: String(me.id), name: String(me.first_name || me.name || me.username || 'O‘yinchi').slice(0, 40), username: me.username || '' };
}

function handle(req, res, url, h) {
  const p = url.pathname;
  if (!p.startsWith('/api/sup/')) return false;
  const me = who(req, h);
  if (!me) { h.send(res, 401, { error: 'Telegram orqali kiring' }); return true; }
  const store = require('./store');
  if (!store.isReady()) { h.send(res, 503, { error: 'Baza yuklanmoqda' }); return true; }
  const s = root(store.db), adm = h.isAdmin(me.id), op = p.slice(9);
  const fail = (e, c = 400) => h.send(res, c, { error: e.message || String(e) });

  if (op === 'img' && req.method === 'GET') {
    const id = url.searchParams.get('id') || '', fp = imgPath(id);
    if (!fp || (!adm && !id.startsWith(me.id + '_'))) { h.send(res, 403, { error: 'Ruxsat yo‘q' }); return true; }
    fs.readFile(fp, (e, b) => {
      if (e) return h.send(res, 404, { error: 'Rasm o‘chirilgan' });
      res.writeHead(200, { 'Content-Type': id.endsWith('.png') ? 'image/png' : id.endsWith('.webp') ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'private, max-age=86400' });
      res.end(b);
    });
    return true;
  }
  if (op === 'unread' && req.method === 'GET') {
    const th = s.th[me.id];
    const o = { n: (th ? th.uu || 0 : 0) + bcUnread(s, me.id) };
    if (adm) o.adm = Object.values(s.th).reduce((a, t) => a + (t.ua ? 1 : 0), 0);
    h.send(res, 200, o); return true;
  }
  if (op === 'my' && req.method === 'GET') {
    const th = s.th[me.id];
    let ch = false;
    if (th && th.uu) { th.uu = 0; ch = true; }
    if (bcUnread(s, me.id)) { s.bcSeen[String(me.id)] = Date.now(); ch = true; }
    if (ch) store.save();
    h.send(res, 200, { bc: s.bc.map(b => ({ id: b.id, t: b.t, x: b.x })), msgs: th ? th.m.map(pub) : [], st: th ? th.st : '', topics: TOPICS.map(k => ({ k, n: TOPIC_NAME[k] })) });
    return true;
  }
  if (op === 'send' && req.method === 'POST') {
    h.readBody(req, MAX_IMG + 4000, b => {
      try {
        const r = userSend(s, me, JSON.parse(b || '{}'), Date.now(), adm);
        store.save(); notifyAdmins(r.th, r.msg);
        h.send(res, 200, { ok: true, msg: pub(r.msg) });
      } catch (e) { fail(e); }
    });
    return true;
  }
  if (!adm) { h.send(res, 403, { error: 'Faqat admin' }); return true; }

  if (op === 'list' && req.method === 'GET') {
    const all = Object.values(s.th).filter(t => t.m.length);
    h.send(res, 200, { items: list(s, url.searchParams.get('f') || '', url.searchParams.get('q') || ''),
      cnt: { all: all.length, unread: all.filter(t => t.ua).length, wait: all.filter(t => lastFrom(t) === 'u' && t.st !== 'done').length, done: all.filter(t => t.st === 'done').length } });
    return true;
  }
  if (op === 'thread' && req.method === 'GET') {
    const th = s.th[String(url.searchParams.get('uid') || '')];
    if (!th) { h.send(res, 404, { error: 'Yozishma topilmadi' }); return true; }
    if (th.ua) { th.ua = 0; store.save(); }
    const u = store.users()[th.uid] || {};
    h.send(res, 200, { ...summary(th), notes: th.notes || [], msgs: th.m.map(m => ({ ...pub(m), ctx: m.ctx || null })),
      user: { elo: Math.round(u.elo || 0), games: u.games || 0, premium: !!(u.premiumUntil > Date.now()), created: u.created || 0, region: u.region || '' } });
    return true;
  }
  if (op === 'bcast') {
    if (req.method === 'GET') { h.send(res, 200, { list: s.bc }); return true; }
    h.readBody(req, 8000, b => {
      try {
        const j = JSON.parse(b || '{}');
        if (j.del != null) s.bc = s.bc.filter(x => x.id !== +j.del);
        else broadcast(s, j.text);
        store.save();
        h.send(res, 200, { ok: true, list: s.bc });
      } catch (e) { fail(e); }
    });
    return true;
  }
  if (op === 'quick') {
    if (req.method === 'GET') { h.send(res, 200, { list: s.quick }); return true; }
    h.readBody(req, 20000, b => {
      try {
        const l = JSON.parse(b || '{}').list;
        if (!Array.isArray(l) || l.length > 30) throw Error('Ro‘yxat noto‘g‘ri');
        s.quick = l.map(x => clean(x).slice(0, 500)).filter(Boolean); store.save();
        h.send(res, 200, { ok: true, list: s.quick });
      } catch (e) { fail(e); }
    });
    return true;
  }
  if ((op === 'reply' || op === 'set') && req.method === 'POST') {
    h.readBody(req, MAX_IMG + 4000, b => {
      try {
        const j = JSON.parse(b || '{}'), th = s.th[String(j.uid || '')];
        if (!th) throw Error('Yozishma topilmadi');
        if (op === 'reply') {
          const r = adminSend(s, th.uid, j);
          if (j.done) th.st = 'done';
          store.save(); notifyUser(r.th, r.msg);
          return h.send(res, 200, { ok: true, msg: pub(r.msg) });
        }
        if (j.st === 'done' || j.st === 'open') th.st = j.st;
        if (typeof j.ban === 'boolean') th.ban = j.ban;
        if (j.note) { th.notes = (th.notes || []).concat([{ t: Date.now(), x: clean(j.note).slice(0, 500) }]).slice(-30); }
        if (j.delNote != null) th.notes = (th.notes || []).filter(n => n.t !== +j.delNote);
        if (j.st === 'done') sweep(s);
        store.save();
        h.send(res, 200, { ok: true, st: th.st, ban: !!th.ban, notes: th.notes });
      } catch (e) { fail(e); }
    });
    return true;
  }
  h.send(res, 404, { error: 'topilmadi' });
  return true;
}

module.exports = { safePage, handle, root, thread, broadcast, bcUnread, userSend, adminSend, list, sweep, saveImg, imgPath, recordAdminReply, TOPICS, DIR };
