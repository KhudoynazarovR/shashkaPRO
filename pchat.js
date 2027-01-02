'use strict';
// pchat.js — 💬 Umumiy chat (Telegram guruhdek): hamma bir joyda yozadi, admin va moderatorlar tartibni saqlaydi.
// Xabarlar Postgres'dagi alohida `pchat` jadvalida abadiy saqlanadi (asosiy bazani og'irlashtirmaydi),
// xotirada faqat oxirgi 200 tasi turadi. Telefon 50 tadan yuklaydi.
// Kunlik hisob (oddiy foydalanuvchi 10 ta) kvSet bilan alohida saqlanadi — store.save() har xabarda chaqirilmaydi.
// Sozlamalar, moderatorlar, qadalganlar va jurnal: store.db.pchat (kam o'zgaradi).
const store = require('./store');
const fs = require('fs');
const path = require('path');
// Asosiy saqlash — diskdagi kunlik fayllar (data/pchat/YYYY-MM-DD.jsonl, har qator bitta xabar holati,
// keyingi qator oldingisini almashtiradi). Postgres bo'lsa, unga ham nusxa yoziladi.
const DIR = process.env.PCHAT_DIR || path.join(__dirname, 'data', 'pchat');

const MEM = 200, PAGE = 50, MAX_TEXT = 1000, SLOW_MS = 5000, TYPING_MS = 2000;
const DEF_LIMIT = 50, MAX_PINS = 5, LOG_KEEP = 300, MENTION_GAP = 10 * 60e3, EDIT_MS = 48 * 3600e3;
const RX_KEYS = ['t', 'f', 'h'];   // eski kalitlar: 👍 🔥 😂
const RX_MAX = 10, IMG_MAX = 600000, DAY_IMGS = 3, ANN_GAP = 2 * 60e3;   // bitta xabarda ko'pi bilan shuncha xil emoji
// reaksiya kaliti: eski uchtasi yoki bitta emoji (klaviaturadan) — matn, harf, bir nechta belgi o'tmaydi
function rxOk(k) {
  if (RX_KEYS.includes(k)) return true;
  if (typeof k !== 'string' || !k || k.length > 16 || /[\p{L}\p{N}\s<>]/u.test(k.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, ''))) return false;
  let n = 0; try { for (const g of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(k)) { n++; if (!/\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]/u.test(g.segment)) return false; } } catch (e) { return false; }
  return n === 1;
}
function rxKeys(m) { return Object.keys(m.r || {}).filter(k => (m.r[k] || []).length); }
const LINK = /(https?:\/\/|www\.|t\.me\/|telegram\.me\/|\b[\w-]+\.(com|ru|uz|net|org|me|io|xyz|info|site|online)\b)/i;
// o'zimizning havolalar (turnir, partiya, bot, kanal) — hamma yubora oladi; mijozda karta bo'lib chiqadi
const OWN = /(?:https?:\/\/)?(?:www\.)?(?:shashkapro\.uz(?![\w-]|\.\w)|t\.me\/(?:DraughtsPRObot|Draughts_uz)(?![\w-]))(?:[\/?#][^\s]*)?/gi;

let msgs = [], loaded = false, loading = null, lastNum = 0;
let day = { d: '', n: {} }, dayTimer = null;
const lastSend = new Map(), lastTyping = new Map(), lastMention = new Map();

const econ = () => require('./economy');
const today = (t = Date.now()) => new Date(t + 5 * 3600e3).toISOString().slice(0, 10);   // Toshkent kuni
const clean = s => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
const Q = () => store.archiveQuery;

function root() {
  const db = store.db;
  if (!db.pchat || typeof db.pchat !== 'object') db.pchat = {};
  const s = db.pchat;
  if (!s.mods || typeof s.mods !== 'object') s.mods = {};
  if (!Array.isArray(s.pins)) s.pins = [];
  if (!Array.isArray(s.log)) s.log = [];
  if (!Array.isArray(s.words)) s.words = [];
  if (!(s.limit >= 0)) s.limit = DEF_LIMIT;
  if (!s.lim50) { s.lim50 = 1; if (s.limit === 10) s.limit = DEF_LIMIT; }   // eski standart 10 edi; admin o'zi qo'ygan sonlarga tegilmaydi
  if (!s.titles || typeof s.titles !== 'object') s.titles = {};   // 🏷 admin/moderator unvonlari
  if (!(s.slow >= 0)) s.slow = SLOW_MS / 1000;
  if (!s.perm || typeof s.perm !== 'object') s.perm = {};   // 🔑 oddiy a'zolar ruxsatlari
  for (const k of ['txt', 'img', 'aud', 'link', 'rx']) if (typeof s.perm[k] !== 'boolean') s.perm[k] = true;
  if (!s.welcome || typeof s.welcome !== 'object') s.welcome = { on: false, x: 'Xush kelibsiz, {ism}! Qoidalar bilan tanishib chiqing va birinchi o‘yiningizni boshlang.' };
  if (!['all', 'some', 'off'].includes(s.rxMode)) s.rxMode = 'all';
  if (!Array.isArray(s.rxSet) || !s.rxSet.length) s.rxSet = ['t', 'f', 'h', '❤️', '👏'];   // ⏱ sekin rejim (soniya), admin sozlaydi
  return s;
}
function nextId(now = Date.now()) { const n = Math.max(now * 1000, lastNum + 1); lastNum = n; return n; }

// ---------- rollar
function isAdm(uid) { try { return econ().isAdmin(String(uid)); } catch (e) { return false; } }
function isGuestUid(uid) { try { return require('./guests').isGuest(uid); } catch (e) { return /^g/.test(String(uid)); } }
function user(uid) { return store.users()[String(uid)] || null; }
function roleOf(uid) {
  if (!uid) return '';
  if (isAdm(uid)) return 'admin';
  if (root().mods[String(uid)]) return 'mod';
  return '';
}
function canModerate(c) { return !!(c && c.lb && c.lb.tg && (isAdm(c.lb.uid) || root().mods[String(c.lb.uid)])); }
function hidden(uid) { try { return econ().isHidden(String(uid)); } catch (e) { return false; } }

// mijozga ketadigan ko'rinish: rol, Premium, rasm — faqat serverdan (soxta «Admin» ismi belgi bera olmaydi)
function pub(m) {
  if (m.s) return Object.assign({ id: m.id, t: m.t, s: 1, x: m.x }, m.ju && !hidden(m.ju) ? { ju: m.ju, jn: m.jn || '' } : {});
  if (m.bot) return Object.assign({ id: m.id, t: m.t, u: '', n: m.n || 'ShashkaPRO', role: 'bot', pr: false, av: false, x: m.del ? '' : m.x, r: {} }, m.del ? { del: 1 } : {}, m.a && !m.del ? { a: m.a } : {}, m.a && m.w !== undefined ? { w: m.w } : {});
  const u = user(m.u), hid = hidden(m.u);
  const o = { id: m.id, t: m.t, u: hid ? '' : m.u, n: hid ? 'Admin' : (m.n || (u && u.name) || '?'), role: roleOf(m.u),
    pr: !!(u && store.isPremium(u)), av: !hid && !!(u && store.avOf(u)) };
  if (m.del) { o.del = 1; return o; }
  o.x = m.x;
  if (m.ed) o.ed = 1;
  const tl = !hid && root().titles[m.u]; if (tl && o.role) o.tl = tl;
  if (!hid && m.u && m.u === (process.env.ADMIN_IDS || '').split(',')[0].trim()) o.own = 1;
  if (m.img) o.img = m.img;
  if (m.au) o.au = m.au;
  if (m.poll) o.poll = { q: m.poll.q, o: m.poll.o.map(x => ({ t: x.t, n: x.v.length })) };
  if (m.rp) o.rp = m.rp;
  const r = {}; rxKeys(m).forEach(k => { r[k] = m.r[k].length; });
  o.r = r;
  return o;
}
function myVotes(l, uid) { const o = {}; l.forEach(x => { if (x.poll) { const i = x.poll.o.findIndex(p => p.v.includes(String(uid))); if (i >= 0) o[x.id] = i; } }); return o; }
function myRx(m, uid) { if (!m.r) return ''; for (const k of Object.keys(m.r)) if ((m.r[k] || []).includes(String(uid))) return k; return ''; }

// ---------- saqlash
async function ensure() {
  if (loaded) return;
  if (loading) return loading;
  loading = (async () => {
    const q = Q();
    if (q && store.isReady()) {
      try {
        await q('create table if not exists pchat (id bigint primary key, t bigint not null, v jsonb not null)');
        const r = await q('select v from pchat order by id desc limit $1', [MEM]);
        const old = r.rows.map(x => x.v).reverse();
        const have = new Set(msgs.map(m => m.id));
        msgs = old.filter(m => !have.has(m.id)).concat(msgs).sort((a, b) => a.id - b.id).slice(-MEM);
        if (msgs.length) lastNum = Math.max(lastNum, msgs[msgs.length - 1].id);
      } catch (e) { console.log('[pchat] baza xatosi:', e.message); }
    }
    try {
      const fromFile = await fileTail(MEM);
      const have = new Map(msgs.map(m => [m.id, m]));
      fromFile.forEach(m => have.set(m.id, Object.assign(have.get(m.id) || {}, m)));
      msgs = [...have.values()].sort((a, b) => a.id - b.id).slice(-MEM);
      if (msgs.length) lastNum = Math.max(lastNum, msgs[msgs.length - 1].id);
      const d = readJson(path.join(DIR, 'day.json')) || await store.kvGet('pchatDay'); if (d && d.d === today()) day = d;
    } catch (e) { console.log('[pchat] fayl o‘qish xatosi:', e.message); }
    loaded = true;
  })();
  return loading;
}
// ---------- disk
const dayOf = id => today(Math.floor(id / 1000));
function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
function parseFile(f) {
  const map = new Map();
  let txt = ''; try { txt = fs.readFileSync(f, 'utf8'); } catch (e) { return map; }
  txt.split('\n').forEach(l => { if (!l) return; try { const m = JSON.parse(l); if (m && m.id) map.set(m.id, m); } catch (e) {} });
  return map;
}
function dayFiles() { try { return fs.readdirSync(DIR).filter(f => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort(); } catch (e) { return []; } }
async function fileTail(n, before = Infinity) {
  const out = [];
  for (const f of dayFiles().reverse()) {
    if (before !== Infinity && f.slice(0, 10) > dayOf(before)) continue;
    const l = [...parseFile(path.join(DIR, f)).values()].filter(m => m.id < before).sort((a, b) => a.id - b.id);
    out.unshift(...l);
    if (out.length >= n) break;
  }
  return out.slice(-n);
}
let writeQ = Promise.resolve();
function fileWrite(m) {
  const line = JSON.stringify(m) + '\n', f = path.join(DIR, dayOf(m.id) + '.jsonl');
  writeQ = writeQ.then(() => fs.promises.mkdir(DIR, { recursive: true }).then(() => fs.promises.appendFile(f, line)))
    .catch(e => console.log('[pchat] faylga yozish xatosi:', e.message));
}
function persist(m) {
  fileWrite(m);
  const q = Q(); if (!q) return;
  q('insert into pchat(id, t, v) values($1, $2, $3::jsonb) on conflict (id) do update set v = excluded.v', [m.id, m.t, JSON.stringify(m)])
    .catch(e => console.log('[pchat] yozish xatosi:', e.message));
}
async function older(before, n = PAGE) {
  const inMem = msgs.filter(m => m.id < before);
  if (inMem.length >= n) return inMem.slice(-n);
  try { const f = await fileTail(n, before); if (f.length) return f; } catch (e) {}
  if (!Q()) return inMem.slice(-n);
  try {
    const r = await Q()('select v from pchat where id < $1 order by id desc limit $2', [before, n]);
    return r.rows.map(x => x.v).reverse();
  } catch (e) { return inMem.slice(-n); }
}
async function findMsg(id) {
  id = Number(id);
  const m = msgs.find(x => x.id === id); if (m) return m;
  const fm = parseFile(path.join(DIR, dayOf(id) + '.jsonl')).get(id); if (fm) return fm;
  if (!Q()) return null;
  try { const r = await Q()('select v from pchat where id = $1', [id]); return r.rows[0] ? r.rows[0].v : null; } catch (e) { return null; }
}
function saveDay() {
  if (dayTimer) return;
  dayTimer = setTimeout(() => {
    dayTimer = null;
    fs.promises.mkdir(DIR, { recursive: true }).then(() => fs.promises.writeFile(path.join(DIR, 'day.json'), JSON.stringify(day))).catch(() => {});
    store.kvSet('pchatDay', day).catch(() => {});
  }, 5000);
  if (dayTimer.unref) dayTimer.unref();
}
function used(uid) { if (day.d !== today()) day = { d: today(), n: {} }; return day.n[String(uid)] || 0; }

// ---------- qoidalar (test qilinadigan sof funksiya)
function badWords(x, extra) {
  let censored = x;
  try { censored = require('./mod').censor(x); } catch (e) {}
  if (censored !== x) return true;
  const low = x.toLowerCase();
  return (extra || []).some(w => w && low.includes(String(w).toLowerCase()));
}
// can: { uid, tg, guest, admin, mod, premium, muted, used, limit, lastAt, now, text, words }
function check(o) {
  const x = clean(o.text).slice(0, MAX_TEXT + 1);
  if (o.guest || !o.tg) return { err: 'Yozish uchun Telegram orqali kiring' };
  if (o.muted) return { err: 'Sizga chatda yozish vaqtincha taqiqlangan' };
  if (!x) return { err: 'Avval xabar yozing' };
  if (x.length > MAX_TEXT) return { err: 'Xabar juda uzun (ko‘pi bilan ' + MAX_TEXT + ' belgi)' };
  const staff = o.admin || o.mod;
  if (!staff && o.perm) {
    if (o.aud && o.perm.aud === false) return { err: 'Admin ovozli xabarni yopib qo‘ygan' };
    if (o.perm.txt === false && !o.aud && !(o.img && o.perm.img !== false)) return { err: 'Admin oddiy a’zolarga matnli xabarni yopib qo‘ygan' };
    if (o.img && o.perm.img === false) return { err: 'Admin rasm yuborishni yopib qo‘ygan' };
    if (o.perm.link === false && LINK.test(x)) return { err: 'Admin havola yuborishni yopib qo‘ygan' };
  }
  if (!staff && !o.premium && o.fresh && (LINK.test(x) || o.img || o.aud)) return { err: 'Yangi a’zolar birinchi 24 soatda havola, rasm va ovozli xabar yubora olmaydi' };
  if (!o.admin && LINK.test(x.replace(OWN, ' '))) return { err: 'Havola va reklama yuborish mumkin emas' };
  if (!o.admin && badWords(x, o.words)) return { err: 'Xabarda qo‘pol so‘z bor, yuborilmadi' };
  const slowMs = o.slowMs != null ? o.slowMs : SLOW_MS;
  if (!staff && o.now - (o.lastAt || 0) < slowMs) return { err: 'Sekin rejim: ' + Math.ceil((slowMs - (o.now - o.lastAt)) / 1000) + ' soniyadan keyin yozing', slow: 1 };
  if (!staff && !o.premium && o.used >= o.limit) return { err: 'Bugungi ' + o.limit + ' ta xabar tugadi. Premium bilan cheksiz yozing', limit: 1 };
  return { x };
}
function meInfo(c) {
  const uid = c.lb.uid, u = user(uid), s = root();
  const admin = !!c.lb.tg && isAdm(uid), mod = !!c.lb.tg && !!s.mods[String(uid)], pr = !!(u && store.isPremium(u));
  let muted = false; try { muted = require('./mod').isMuted(uid); } catch (e) {}
  const guest = !c.lb.tg || isGuestUid(uid);
  return { uid: String(uid), role: admin ? 'admin' : mod ? 'mod' : '', pr, guest, muted, limit: s.limit,
    left: guest || admin || mod || pr ? null : Math.max(0, s.limit - used(uid)), quiet: !!(u && u.pcMute), slow: admin || mod ? 0 : s.slow, tl: s.titles[String(uid)] || '', rxMode: s.rxMode, rxSet: s.rxSet, perm: s.perm };
}

// ---------- tarqatish
let CL = null, SEND = null;
function each(fn) { if (!CL) return; for (const c of CL.values()) if (c.pc && c.ws && c.ws.readyState === 1) fn(c); }
// chat oynasi yopiq turganlarga faqat «yangi xabar bor» belgisi (bosh ekrandagi ko'k belgidagi raqam uchun)
function nudge(m) { if (!CL) return; const d = JSON.stringify({ type: 'pcNew', id: m.id, u: hidden(m.u) ? '' : m.u }); for (const c of CL.values()) if (c.lb && !c.pc && c.ws && c.ws.readyState === 1) c.ws.send(d); }
function bc(data, exceptC) { let p; each(c => { if (c === exceptC) return; if (p === undefined) p = JSON.stringify(data); c.ws.send(p); }); }
function online() { const s = new Set(); if (CL) for (const c of CL.values()) if (c.lb && c.lb.uid && !/^bot/.test(String(c.lb.uid)) && c.ws && c.ws.readyState === 1) s.add(String(c.lb.uid)); return s; }
function logAct(by, act, target, x) {
  const s = root(); s.log.push({ t: Date.now(), by: String(by), a: act, u: String(target || ''), x: String(x || '').slice(0, 120) });
  if (s.log.length > LOG_KEEP) s.log = s.log.slice(-LOG_KEEP);
}
function pinsPub() { return root().pins.map(p => Object.assign({ id: p.id, x: p.x, n: p.n }, p.img ? { img: p.img } : {})); }

// @eslatish: oxirgi yozganlar va onlayn odamlar ichidan ism bo'yicha, 10 daqiqada bir marta
function mentions(m) {
  const names = (m.x.match(/@([\p{L}\p{N}_.]{2,32})/gu) || []).map(s => s.slice(1).toLowerCase());
  if (!names.length) return;
  const cand = new Set(msgs.slice(-MEM).map(x => x.u).filter(Boolean)); online().forEach(u => cand.add(u));
  const us = store.users();
  cand.forEach(uid => {
    if (uid === m.u) return; const u = us[uid]; if (!u || u.pcMute) return;
    const nm = String(u.name || '').toLowerCase().replace(/\s+/g, '');
    if (!nm || !names.some(n => nm === n || nm.startsWith(n))) return;
    const k = uid + ':' + m.u; if (Date.now() - (lastMention.get(k) || 0) < MENTION_GAP) return; lastMention.set(k, Date.now());
    try {
      require('./gcard.js').tg('sendMessage', { chat_id: uid, text: '💬 ' + (m.n || 'Kimdir') + ' sizni umumiy chatda eslatdi:\n\n' + m.x.slice(0, 300),
        reply_markup: process.env.TG_APP_LINK ? { inline_keyboard: [[{ text: 'Chatni ochish', url: process.env.TG_APP_LINK + '?startapp=pchat' }]] } : undefined });
    } catch (e) {}
  });
}

// ---------- rasmlar (diskda, nomi tasodifiy)
const IMG_DIR = path.join(DIR, 'img');
function saveImg(owner, dataUrl) {
  const mm = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!mm || dataUrl.length > IMG_MAX) throw Error('Rasm noto‘g‘ri yoki juda katta');
  const buf = Buffer.from(mm[2], 'base64'), sig = buf.slice(0, 12).toString('hex');
  if (!(sig.startsWith('ffd8ff') || sig.startsWith('89504e47') || (sig.startsWith('52494646') && buf.slice(8, 12).toString() === 'WEBP'))) throw Error('Faqat rasm yuborish mumkin');
  const id = String(owner).replace(/\D/g, '').slice(0, 20) + '_' + require('crypto').randomBytes(9).toString('hex') + '.' + (mm[1] === 'jpeg' ? 'jpg' : mm[1]);
  fs.mkdirSync(IMG_DIR, { recursive: true }); fs.writeFileSync(path.join(IMG_DIR, id), buf);
  return id;
}
function imgPath(id) { return /^\d{1,20}_[0-9a-f]{18}\.(jpg|png|webp)$/.test(String(id || '')) ? path.join(IMG_DIR, id) : null; }
function rmImg(id) { const p = imgPath(id); if (p) fs.promises.unlink(p).catch(() => {}); }

// ⬆ katta rasm va ovoz HTTP orqali keladi: WebSocket bitta xabarda ko'pi bilan 64 KB oladi. Yuklangani 2 daqiqa kutadi, pcSend dagi `up` shuni oladi
const UP = new Map(), audBusy = new Set();
function upPut(uid, d) { const now = Date.now(); for (const [k, v] of UP) if (now - v.at > 120000 || v.uid === uid) UP.delete(k); if (UP.size >= 60) return null; const id = require('crypto').randomBytes(9).toString('hex'); UP.set(id, { uid, d, at: now }); return id; }
function upTake(uid, id) { const v = UP.get(String(id)); if (!v || v.uid !== uid || Date.now() - v.at > 120000) return null; UP.delete(String(id)); return v.d; }
// 🎤 ovozli xabar: 60 soniyagacha; ffmpeg bo'lsa hamma telefon o'qiydigan m4a ga o'giriladi, bo'lmasa o'zi saqlanadi
const AUD_DIR = path.join(DIR, 'aud'), AUD_MAX = 900000, AUD_SEC = 60, DAY_AUDS = 20;
function audPath(id) { return /^\d{1,20}_[0-9a-f]{18}\.(m4a|webm|ogg)$/.test(String(id || '')) ? path.join(AUD_DIR, id) : null; }
function rmAud(a) { const p = a && audPath(a.id); if (p) fs.promises.unlink(p).catch(() => {}); }
function saveAud(owner, dataUrl) {
  const mm = /^data:audio\/(webm|ogg|mp4|m4a|x-m4a|aac)[^,]*;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!mm || dataUrl.length > AUD_MAX) return Promise.reject(Error('Ovozli xabar noto‘g‘ri yoki juda katta'));
  const buf = Buffer.from(mm[2], 'base64'), sig = buf.slice(0, 12), ext = sig.slice(0, 4).toString('hex') === '1a45dfa3' ? 'webm' : sig.slice(0, 4).toString() === 'OggS' ? 'ogg' : sig.slice(4, 8).toString() === 'ftyp' ? 'm4a' : '';
  if (!ext) return Promise.reject(Error('Faqat ovoz yuborish mumkin'));
  const base = String(owner).replace(/\D/g, '').slice(0, 20) + '_' + require('crypto').randomBytes(9).toString('hex');
  fs.mkdirSync(AUD_DIR, { recursive: true }); const src = path.join(AUD_DIR, base + '.' + ext), tmp = path.join(AUD_DIR, base + '.tmp.m4a'), dst = path.join(AUD_DIR, base + '.m4a'); fs.writeFileSync(src, buf);
  return new Promise(ok => {
    let ff = 'ffmpeg'; try { ff = process.env.FFMPEG_PATH || require('ffmpeg-static') || ff; } catch (e) {}
    require('child_process').execFile(ff, ['-v', 'error', '-y', '-i', src, '-t', String(AUD_SEC), '-vn', '-ac', '1', '-ar', '24000', '-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', tmp], { timeout: 15000 }, e => {
      if (e) { fs.promises.unlink(tmp).catch(() => {}); return ok(base + '.' + ext); }
      fs.renameSync(tmp, dst); if (src !== dst) fs.promises.unlink(src).catch(() => {}); ok(base + '.m4a');
    });
  });
}

// 📣 bot e'lonlari chatga: turnir boshlandi, jonli efir… (havola karta bo'lib chiqadi). Bir xil kalit 6 soatda bir marta, umuman 2 daqiqada bittadan ko'p emas
const annSeen = new Map(); let annLast = 0;
function announce(key, text, url, now = Date.now()) {
  if (!key || now - (annSeen.get(key) || 0) < 6 * 3600e3 || now - annLast < ANN_GAP) return false;
  annSeen.set(key, now); annLast = now;
  ensure().then(() => {
    const msg = { id: nextId(), t: Date.now(), bot: 1, n: 'ShashkaPRO', x: String(text || '').slice(0, 300) + (url ? '\n' + url : ''), a: key, r: {} };
    msgs.push(msg); if (msgs.length > MEM) msgs = msgs.slice(-MEM); persist(msg);
    bc({ type: 'pcMsg', m: pub(msg) }); nudge(msg);
  }).catch(() => {});
  return true;
}

// turnir tugadi: e'londagi «Qatnashish» o'rnida g'olib chiqadi (w — ism; bo'sh — bekor qilingan)
function annEnd(key, w) {
  ensure().then(() => {
    const m = msgs.find(x => x.bot && x.a === key); if (!m || m.del || m.w !== undefined) return;
    m.w = String(w || '').slice(0, 40); persist(m); bc({ type: 'pcMsg', m: pub(m) });
  }).catch(() => {});
}

// Bot xabari darhol (aksiya: kim kimni olib keldi) — tezlikni chaqiruvchi o'zi cheklaydi
function say(text) {
  const x = String(text || '').slice(0, 900); if (!x) return;
  ensure().then(() => {
    const msg = { id: nextId(), t: Date.now(), bot: 1, n: 'ShashkaPRO', x, r: {} };
    msgs.push(msg); if (msgs.length > MEM) msgs = msgs.slice(-MEM); persist(msg);
    bc({ type: 'pcMsg', m: pub(msg) }); nudge(msg);
  }).catch(() => {});
}

// ↩ xabaringizga javob yozilsa — bot orqali bildirishnoma (chat ochiq bo'lmasa, 10 daqiqada bir marta)
function replyNote(m) {
  if (!m.rp || !m.rp.id) return;
  findMsg(m.rp.id).then(p => {
    if (!p || !p.u || p.u === m.u || p.bot) return;
    const u = store.users()[p.u]; if (!u || u.pcMute) return;
    if (CL) for (const c of CL.values()) if (c.pc && c.lb && String(c.lb.uid) === p.u) return;
    const k = 'rp:' + p.u + ':' + m.u; if (Date.now() - (lastMention.get(k) || 0) < MENTION_GAP) return; lastMention.set(k, Date.now());
    require('./gcard.js').tg('sendMessage', { chat_id: p.u, text: '↩ ' + (m.n || 'Kimdir') + ' umumiy chatda xabaringizga javob yozdi:\n\n' + String(m.x || '').slice(0, 300),
      reply_markup: process.env.TG_APP_LINK ? { inline_keyboard: [[{ text: 'Javobni ko‘rish', url: process.env.TG_APP_LINK + '?startapp=pc_' + m.id }]] } : undefined });
  }).catch(() => {});
}
// ✓✓ o'qildi: har kim chatda ko'rgan oxirgi xabar; muallifga — boshqalar ko'rgan eng katta id
const seenBy = new Map(); let readT = null;
function markSeen(uid, id) {
  id = Number(id) || 0; if (!uid || id <= (seenBy.get(uid) || 0)) return;
  seenBy.set(uid, id);
  if (readT) return;
  readT = setTimeout(() => { readT = null; each(c => { const u = String(c.lb.uid); c.ws.send(JSON.stringify({ type: 'pcRead', rd: rdFor(u) })); }); }, 2000);
  if (readT.unref) readT.unref();
}
function rdFor(uid) { let r = 0; seenBy.forEach((v, k) => { if (k !== uid && v > r) r = v; }); return r; }

// ---------- WebSocket: pc... xabarlari
function handle(c, m, clients, send) {
  if (!m || typeof m.type !== 'string' || m.type.slice(0, 2) !== 'pc') return false;
  CL = clients; SEND = send;
  if (!c.lb) return true;
  const uid = String(c.lb.uid), out = d => send(c.ws, d), err = (e, extra) => out(Object.assign({ type: 'pcErr', error: e }, extra || {}));
  const s = root();
  ensure().then(() => run()).catch(e => err(e.message || 'Xato'));
  return true;

  async function run() {
    if (m.up) { const d = upTake(uid, m.up); if (!d) return err('Yuklash muddati o‘tdi, qayta yuboring'); if (/^data:audio/.test(d)) m.aud = d; else m.img = d; }
    switch (m.type) {
      case 'pcOpen': {
        c.pc = true;
        let list = msgs.slice(-PAGE);
        const at = Number(m.at) || 0;
        if (at && !list.some(x => x.id === at)) { const i = msgs.findIndex(x => x.id === at); list = i >= 0 ? msgs.slice(Math.max(0, i - 25), i + 25) : (await older(at + 1, PAGE)).concat(msgs.filter(x => x.id > at).slice(0, 25)); }
        if (msgs.length && c.lb.tg) markSeen(uid, msgs[msgs.length - 1].id);
        out({ type: 'pcInit', msgs: list.map(pub), my: Object.fromEntries(list.map(x => [x.id, myRx(x, uid)]).filter(x => x[1])),
          pins: pinsPub(), me: meInfo(c), online: online().size, last: msgs.length ? msgs[msgs.length - 1].id : 0, pv: myVotes(list, uid), rd: rdFor(uid), total: totalMembers(), photo: s.photo || '', bg: s.bg || null, at: at || undefined, tail: !at || list[list.length - 1] === msgs[msgs.length - 1] });
        return;
      }
      case 'pcClose': c.pc = false; return;
      case 'pcSeen': if (c.lb.tg) markSeen(uid, m.id); return;
      case 'pcMore': {
        const l = await older(Number(m.before) || Number.MAX_SAFE_INTEGER);
        out({ type: 'pcMore', msgs: l.map(pub), my: Object.fromEntries(l.map(x => [x.id, myRx(x, uid)]).filter(x => x[1])), end: l.length < PAGE, pv: myVotes(l, uid) });
        return;
      }
      case 'pcSend': {
        const me = meInfo(c), now = Date.now(), u = user(uid);
        const hasImg = typeof m.img === 'string' && m.img.length > 0, hasAud = !hasImg && typeof m.aud === 'string' && m.aud.length > 0;
        const r = check({ tg: c.lb.tg, guest: me.guest, admin: me.role === 'admin', mod: me.role === 'mod', premium: me.pr, muted: me.muted,
          used: used(uid), limit: s.limit, lastAt: lastSend.get(uid), now, text: hasAud ? 'Ovozli xabar' : hasImg && !clean(m.x) ? '📷' : m.x, words: s.words, slowMs: s.slow * 1000, img: hasImg, aud: hasAud, perm: s.perm, fresh: !u || !u.pcJoined || now - u.pcJoined < 864e5 });
        if (r.err) return err(r.err, { slow: r.slow, limit: r.limit, me });
        let img = '', au = null;
        if (hasAud) {
          if (!me.role && !me.pr && (day.aud || {})[uid] >= DAY_AUDS) return err('Bugungi ' + DAY_AUDS + ' ta ovozli xabar limiti tugadi', { me });
          if (audBusy.has(uid)) return; audBusy.add(uid);
          try { au = { id: await saveAud(uid, m.aud), s: Math.max(1, Math.min(AUD_SEC, Math.round(Number(m.sec)) || 1)) }; } catch (e) { return err(e.message, { me }); } finally { audBusy.delete(uid); }
          if (day.d !== today()) day = { d: today(), n: {} }; day.aud = day.aud || {}; day.aud[uid] = (day.aud[uid] || 0) + 1; saveDay();
        }
        if (hasImg) {
          if (!me.role && (day.img || {})[uid] >= DAY_IMGS) return err('Bugungi ' + DAY_IMGS + ' ta rasm limiti tugadi', { me });
          try { img = saveImg(uid, m.img); } catch (e) { return err(e.message, { me }); }
          if (day.d !== today()) day = { d: today(), n: {} }; day.img = day.img || {}; day.img[uid] = (day.img[uid] || 0) + 1; saveDay();
          if (!clean(m.x)) r.x = '';
        }
        lastSend.set(uid, now);
        if (u && !u.pcJoined && !hidden(uid)) {
          u.pcJoined = now;
          const j = { id: nextId(now), t: now, s: 1, ju: uid, jn: String(u.name || '').slice(0, 40), x: (u.name || 'Yangi a’zo') + ' chatga qo‘shildi' };
          msgs.push(j); persist(j); bc({ type: 'pcMsg', m: pub(j) });
          if (s.welcome.on && s.welcome.x) { const w = { id: nextId(now), t: now, bot: 1, n: 'ShashkaPRO', x: s.welcome.x.replace(/\{ism\}/g, '@' + String(u.name || '').replace(/\s+/g, '')).slice(0, 600), r: {} }; msgs.push(w); persist(w); bc({ type: 'pcMsg', m: pub(w) }); }
        }
        const msg = { id: nextId(now), t: now, u: uid, n: String((u && u.name) || c.lb.name || '?').slice(0, 40), x: r.x, r: {} };
        if (img) msg.img = img; if (au) msg.au = au;
        if (m.rp) { const p = await findMsg(m.rp); if (p && !p.s) msg.rp = { id: p.id, n: hidden(p.u) ? 'Admin' : p.n, x: p.del ? 'o‘chirilgan xabar' : String(p.x || '').slice(0, 80) }; }
        msgs.push(msg); if (msgs.length > MEM) msgs = msgs.slice(-MEM); persist(msg);
        if (!me.role && !me.pr) { day.n[uid] = used(uid) + 1; saveDay(); }
        bc({ type: 'pcMsg', m: pub(msg) }); nudge(msg);
        out({ type: 'pcSent', me: meInfo(c) });
        mentions(msg); replyNote(msg);
        return;
      }
      case 'pcReact': {
        if (!c.lb.tg || isGuestUid(uid)) return err('Reaksiya uchun Telegram orqali kiring');
        if (m.k === '👍' || m.k === '🔥' || m.k === '😂') m.k = { '👍': 't', '🔥': 'f', '😂': 'h' }[m.k];   // eski kalitlar bilan bitta sanalsin
        if (!rxOk(m.k)) return err('Reaksiya uchun bitta emoji tanlang');
        { const st = !!(isAdm(uid) || s.mods[uid]);
          if (!st && (s.rxMode === 'off' || s.perm.rx === false)) return err('Reaksiyalar yopilgan');
          if (!st && s.rxMode === 'some' && !s.rxSet.includes(m.k)) return err('Bu reaksiya ruxsat etilmagan'); }
        const t = await findMsg(m.id); if (!t || t.s || t.del) return;
        t.r = t.r || {}; const had = myRx(t, uid);
        if (had !== m.k && !(t.r[m.k] || []).length && rxKeys(t).filter(k => k !== had || t.r[k].length > 1).length >= RX_MAX) return err('Bu xabarda ' + RX_MAX + ' xil reaksiya bor — mavjudlaridan birini tanlang');
        Object.keys(t.r).forEach(k => { t.r[k] = (t.r[k] || []).filter(x => x !== uid); if (!t.r[k].length) delete t.r[k]; });
        if (had !== m.k) (t.r[m.k] = t.r[m.k] || []).push(uid);
        persist(t);
        bc({ type: 'pcRx', id: t.id, r: pub(t).r });
        out({ type: 'pcMyRx', id: t.id, k: had === m.k ? '' : m.k });
        return;
      }
      case 'pcTyping': {
        if (!c.lb.tg || Date.now() - (lastTyping.get(uid) || 0) < TYPING_MS) return;
        lastTyping.set(uid, Date.now());
        bc({ type: 'pcTyping', n: hidden(uid) ? 'Admin' : String(c.lb.name || '').slice(0, 30) }, c);
        return;
      }
      case 'pcMute': { const u = user(uid); if (!u) return; if (m.on) u.pcMute = 1; else delete u.pcMute; store.save(); out({ type: 'pcMe', me: meInfo(c) }); return; }
      case 'pcReport': {
        const t = await findMsg(m.id); if (!t || t.s || !t.u || t.u === uid) return;
        try { require('./mod').report(uid, t.u, 'insult', 'Umumiy chat: ' + String(t.x || '').slice(0, 200)); } catch (e) {}
        out({ type: 'pcOk', text: 'Shikoyat adminlarga yuborildi' });
        return;
      }
      case 'pcMembers': { out(Object.assign({ type: 'pcMembers' }, members(String(m.q || ''), Number(m.off) || 0))); return; }
      // 📊 so'rovnomada ovoz berish (bitta ovoz, o'zgartirsa bo'ladi)
      case 'pcVote': {
        if (!c.lb.tg || isGuestUid(uid)) return err('Ovoz berish uchun Telegram orqali kiring');
        const t = await findMsg(m.id); if (!t || !t.poll || t.del) return;
        const i = Number(m.i); if (!(i >= 0 && i < t.poll.o.length)) return;
        const had = t.poll.o.findIndex(x => x.v.includes(uid));
        t.poll.o.forEach(x => { x.v = x.v.filter(v => v !== uid); });
        if (had !== i) t.poll.o[i].v.push(uid);
        persist(t); bc({ type: 'pcMsg', m: pub(t) }); out({ type: 'pcVoted', id: t.id, i: had === i ? -1 : i });
        return;
      }
      // 🔍 chat ichida qidiruv: avval xotiradagi, keyin bazadagi xabarlar
      case 'pcSearch': {
        const q = clean(m.q).toLowerCase().slice(0, 60); if (q.length < 2) return out({ type: 'pcFound', q, list: [] });
        let list = msgs.filter(x => !x.s && !x.del && String(x.x || '').toLowerCase().includes(q));
        if (list.length < 30 && Q()) {
          try { const r = await Q()("select v from pchat where v->>'x' ilike $1 and coalesce(v->>'del','') = '' order by id desc limit 30", ['%' + q.replace(/[%_\\]/g, '\\$&') + '%']); const have = new Set(list.map(x => x.id)); r.rows.forEach(x => { if (!have.has(x.v.id) && !x.v.s) list.push(x.v); }); } catch (e) {}
        }
        list = list.sort((a, b) => b.id - a.id).slice(0, 30);
        out({ type: 'pcFound', q, list: list.map(pub) });
        return;
      }
      case 'pcInfo': {
        const shared = msgs.filter(x => !x.s && !x.del && new RegExp(OWN.source, 'i').test(String(x.x || ''))).slice(-20).reverse();
        out({ type: 'pcInfo', photo: s.photo || '', desc: s.desc || '', rules: s.rules || '', total: members('', 0).total, online: online().size, shared: shared.map(pub) });
        return;
      }
      // ✏️ o'z xabarini tahrirlash (48 soat ichida) — limit sanalmaydi, lekin havola/so'kinish qoidasi amal qiladi
      case 'pcEdit': {
        const t = await findMsg(m.id); if (!t || t.s || t.del || t.au || t.u !== uid) return err('Bu xabarni tahrirlab bo‘lmaydi');
        if (Date.now() - t.t > EDIT_MS) return err('Xabarni faqat 48 soat ichida tahrirlash mumkin');
        const me = meInfo(c);
        const r = check({ tg: c.lb.tg, guest: me.guest, admin: me.role === 'admin', mod: me.role === 'mod', premium: true, muted: me.muted, used: 0, limit: 1, lastAt: 0, now: Date.now(), text: m.x, words: s.words });
        if (r.err) return err(r.err);
        if (r.x === t.x) { out({ type: 'pcEdited', id: t.id }); return; }
        t.x = r.x; t.ed = 1; persist(t);
        let pinned = false; s.pins.forEach(p => { if (p.id === t.id) { p.x = String(t.x).slice(0, 160); pinned = true; } });
        if (pinned) { store.save(); bc({ type: 'pcPins', pins: pinsPub() }); }
        bc({ type: 'pcMsg', m: pub(t) }); out({ type: 'pcEdited', id: t.id });
        return;
      }
      // 🗑 o'z xabarini o'chirish — har kim; boshqaning xabarini faqat admin/moderator (pastda)
      case 'pcDel': {
        const t = await findMsg(m.id);
        if (t && !t.del && !t.s && t.u === uid) {
          t.del = 1; if (t.img) { rmImg(t.img); delete t.img; } if (t.au) { rmAud(t.au); delete t.au; } persist(t);
          if (s.pins.some(p => p.id === t.id)) { s.pins = s.pins.filter(p => p.id !== t.id); store.save(); bc({ type: 'pcPins', pins: pinsPub() }); }
          bc({ type: 'pcDel', id: t.id });
          return;
        }
        break;
      }
    }
    // ---- moderatsiya
    if (!canModerate(c)) return err('Bu amal faqat admin va moderatorlar uchun');
    const admin = isAdm(uid);
    switch (m.type) {
      case 'pcPoll': {
        const q = clean(m.q).slice(0, 200), o = (Array.isArray(m.o) ? m.o : []).map(x => clean(x).slice(0, 80)).filter(Boolean).slice(0, 6);
        if (!q || o.length < 2) return err('Savol va kamida 2 ta javob yozing');
        const now = Date.now(), u = user(uid);
        const msg = { id: nextId(now), t: now, u: uid, n: String((u && u.name) || c.lb.name || '?').slice(0, 40), x: q, r: {}, poll: { q, o: o.map(t => ({ t, v: [] })) } };
        msgs.push(msg); if (msgs.length > MEM) msgs = msgs.slice(-MEM); persist(msg);
        bc({ type: 'pcMsg', m: pub(msg) }); nudge(msg); out({ type: 'pcOk', text: 'So‘rovnoma yuborildi' });
        return;
      }
      // 🖼 guruh rasmi (sarlavhada): faqat admin; img bo'sh bo'lsa logotip qaytadi
      case 'pcPhoto': {
        if (!admin) return err('Guruh rasmini faqat admin o‘zgartiradi');
        let id = '';
        if (m.img) { try { id = saveImg(uid, m.img); } catch (e) { return err(e.message); } }
        if (s.photo) rmImg(s.photo);
        if (id) s.photo = id; else delete s.photo;
        store.save(); bc({ type: 'pcPhoto', photo: s.photo || '' }); out({ type: 'pcOk', text: id ? 'Guruh rasmi yangilandi' : 'Logotip qaytarildi' });
        return;
      }
      // 🎨 chat foni hamma uchun: tayyor fon (p) yoki rasm (img)
      case 'pcBg': {
        if (!admin) return err('Fonni faqat admin o‘zgartiradi');
        const PRE = ['yashil', 'kok', 'binafsha', 'qum', 'qish', 'doska'];
        let bg = null;
        if (m.img) { try { bg = { img: saveImg(uid, m.img) }; } catch (e) { return err(e.message); } }
        else if (PRE.includes(m.p)) bg = m.p === 'yashil' ? null : { p: m.p };
        else return err('Bunday fon yo‘q');
        if (s.bg && s.bg.img) rmImg(s.bg.img);
        if (bg) s.bg = bg; else delete s.bg;
        store.save(); bc({ type: 'pcBg', bg: s.bg || null }); out({ type: 'pcOk', text: 'Chat foni yangilandi' });
        return;
      }
      case 'pcAbout': {
        if (!admin) return err('Faqat admin');
        s.desc = clean(m.desc).slice(0, 600); s.rules = clean(m.rules).slice(0, 1500); store.save();
        out({ type: 'pcOk', text: 'Saqlandi' });
        return;
      }
      case 'pcDel': {
        const t = await findMsg(m.id); if (!t || t.del) return;
        if (t.u && isAdm(t.u) && !admin) return err('Admin xabarini o‘chirib bo‘lmaydi');
        t.del = 1; if (t.img) { rmImg(t.img); delete t.img; } if (t.au) { rmAud(t.au); delete t.au; } persist(t);
        s.pins = s.pins.filter(p => p.id !== t.id);
        logAct(uid, 'del', t.u, t.x); store.save();
        bc({ type: 'pcDel', id: t.id }); bc({ type: 'pcPins', pins: pinsPub() });
        return;
      }
      case 'pcPin': {
        const t = await findMsg(m.id); if (!t || t.del || t.s) return;
        s.pins = s.pins.filter(p => p.id !== t.id);
        if (m.on !== false) { s.pins.unshift(Object.assign({ id: t.id, x: String(t.x).slice(0, 160), n: hidden(t.u) ? 'Admin' : t.n }, t.img ? { img: t.img } : {})); s.pins = s.pins.slice(0, MAX_PINS); }
        logAct(uid, m.on === false ? 'unpin' : 'pin', t.u, t.x); store.save();
        bc({ type: 'pcPins', pins: pinsPub() });
        return;
      }
      case 'pcBan': {
        const target = String(m.u || ''); if (!target || target === uid) return;
        if (isAdm(target) || (s.mods[target] && !admin)) return err('Bu foydalanuvchini taqiqlab bo‘lmaydi');
        let r = null; try { r = require('./mod').punish(target, 'chat', 'Umumiy chatda qoidabuzarlik', uid); } catch (e) {}
        if (!r) return err('Foydalanuvchi topilmadi');
        logAct(uid, 'ban' + r.days, target, ''); store.save();
        out({ type: 'pcOk', text: (user(target) || {}).name + ' ' + r.days + ' kun yoza olmaydi' });
        return;
      }
      case 'pcBans': {
        const us = store.users(), now = Date.now(), list = [];
        for (const k of Object.keys(us)) { const c = us[k] && us[k].sanc && us[k].sanc.chat; if (c && c.until > now) list.push({ u: k, n: us[k].name || k, until: c.until, why: c.reason || '' }); }
        list.sort((a, b) => b.until - a.until); out({ type: 'pcBans', list: list.slice(0, 200) });
        return;
      }
      case 'pcUnban': {
        const target = String(m.u || ''); let ok = false; try { ok = require('./mod').unpunish(target, 'chat'); } catch (e) {}
        if (!ok) return err('Bu foydalanuvchida taqiq yo‘q');
        logAct(uid, 'unban', target, ''); store.save(); out({ type: 'pcOk', text: ((user(target) || {}).name || target) + ' endi yoza oladi' });
        return;
      }
      case 'pcStats': {
        const now = Date.now(), from = now - 7 * 864e5, days = {}, by = {};
        let rows = msgs.filter(x => x.t >= from);
        if (Q()) { try { const r = await Q()('select v from pchat where t >= $1 order by id', [from]); rows = r.rows.map(x => x.v); } catch (e) {} }
        rows.forEach(x => { if (x.s || x.bot) return; const d = new Date(x.t + 5 * 3600e3).toISOString().slice(0, 10); days[d] = (days[d] || 0) + 1; if (x.u) by[x.u] = (by[x.u] || 0) + 1; });
        const dl = []; for (let i = 6; i >= 0; i--) { const d = new Date(now + 5 * 3600e3 - i * 864e5).toISOString().slice(0, 10); dl.push({ d, n: days[d] || 0 }); }
        const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([u, n]) => ({ u, n: hidden(u) ? 'Admin' : ((user(u) || {}).name || u), c: n }));
        const us = store.users(); let joined = 0; for (const k of Object.keys(us)) if (us[k] && us[k].pcJoined >= from) joined++;
        out({ type: 'pcStats', days: dl, top, joined, total: totalMembers() });
        return;
      }
      case 'pcAdmins': { const r = members('', 0); out({ type: 'pcAdmins', list: r.admins.map(x => Object.assign(x, { adm: true })).concat(r.mods).map(x => Object.assign(x, { tl: s.titles[x.u] || '', own: x.u === (process.env.ADMIN_IDS || '').split(',')[0].trim() })) }); return; }
      case 'pcLog': out({ type: 'pcLog', log: s.log.slice(-100).reverse().map(l => Object.assign({}, l, { byN: (user(l.by) || {}).name || l.by, uN: (user(l.u) || {}).name || l.u })) }); return;
    }
    if (!admin || !c.lb.tg) return err('Bu amal faqat admin uchun');
    switch (m.type) {
      case 'pcModSet': {
        const target = String(m.u || ''); if (!user(target)) return err('Foydalanuvchi topilmadi');
        if (m.on) s.mods[target] = Date.now(); else { delete s.mods[target]; if (!isAdm(target)) delete s.titles[target]; }
        if (m.on && m.tl != null) { const t = clean(m.tl).slice(0, 16); if (t && badWords(t, s.words)) return err('Unvonda qo‘pol so‘z bor'); if (t) s.titles[target] = t; else delete s.titles[target]; }
        logAct(uid, m.on ? 'mod+' : 'mod-', target, ''); store.save();
        out({ type: 'pcOk', text: (user(target).name || target) + (m.on ? ' moderator qilindi' : ' endi moderator emas') });
        return;
      }
      case 'pcCfg': {
        if (m.limit != null) { const n = Math.round(Number(m.limit)); if (!(n >= 0 && n <= 1000)) return err('Limit 0–1000 oralig‘ida bo‘lsin'); s.limit = n; }
        if (Array.isArray(m.words)) s.words = m.words.map(w => clean(w).toLowerCase().slice(0, 40)).filter(Boolean).slice(0, 300);
        if (m.slow != null) { const n = Math.round(Number(m.slow)); if (!(n >= 0 && n <= 3600)) return err('Sekin rejim 0–3600 soniya oralig‘ida bo‘lsin'); s.slow = n; }
        if (m.perm && typeof m.perm === 'object') for (const k of ['txt', 'img', 'aud', 'link', 'rx']) if (typeof m.perm[k] === 'boolean') s.perm[k] = m.perm[k];
        if (m.welcome && typeof m.welcome === 'object') s.welcome = { on: !!m.welcome.on, x: clean(m.welcome.x).slice(0, 600) || s.welcome.x };
        if (['all', 'some', 'off'].includes(m.rxMode)) s.rxMode = m.rxMode;
        if (Array.isArray(m.rxSet)) { const l = m.rxSet.filter(rxOk).slice(0, 10); if (l.length) s.rxSet = l; }
        store.save();
        out(cfgOut(s)); bc({ type: 'pcMe2', perm: s.perm, rxMode: s.rxMode, rxSet: s.rxSet });
        return;
      }
      case 'pcCfgGet': out(cfgOut(s)); return;
      case 'pcTitle': {
        if (!admin) return err('Unvonni faqat admin beradi');
        const target = String(m.u || ''); if (!isAdm(target) && !s.mods[target]) return err('Unvon faqat admin va moderatorlarga beriladi');
        const t = clean(m.tl).slice(0, 16); if (t && badWords(t, s.words)) return err('Unvonda qo‘pol so‘z bor');
        if (t) s.titles[target] = t; else delete s.titles[target];
        store.save(); out({ type: 'pcOk', text: t ? 'Unvon: ' + t : 'Unvon olib tashlandi' });
        return;
      }
    }
  }
}

// a'zolar: adminlar, moderatorlar, keyin chatga yozganlar va onlayn odamlar (onlaynlar birinchi)
let totC = { t: 0, n: 0 };
function totalMembers() { if (Date.now() - totC.t > 60e3) totC = { t: Date.now(), n: members('', 0).total }; return totC.n; }
function cfgOut(s) { return { type: 'pcCfg', limit: s.limit, words: s.words, slow: s.slow, perm: s.perm, welcome: s.welcome, rxMode: s.rxMode, rxSet: s.rxSet }; }
function members(q, off) {
  const us = store.users(), on = online(), s = root(), ql = q.trim().toLowerCase();
  const owner = (process.env.ADMIN_IDS || '').split(',')[0].trim();
  // rol har qatorda ko'rinadi (Telegramdagidek): own — egasi, admin, mod; tl — unvon
  const card = uid => { const u = us[uid] || {}; const r = uid === owner ? 'own' : isAdm(uid) ? 'admin' : s.mods[uid] ? 'mod' : ''; return Object.assign({ u: uid, n: u.name || '?', elo: Math.round(u.elo || 0), pr: !!store.isPremium(u), av: !!store.avOf(u), on: on.has(uid), ls: u.lastSeen || 0 }, r ? { r, tl: (s.titles || {})[uid] || '' } : {}); };
  const match = uid => !ql || String(us[uid].name || '').toLowerCase().includes(ql);
  const ok = uid => us[uid] && !hidden(uid) && !isGuestUid(uid) && match(uid);
  // egasi va adminlar yashirin akkaunt bo'lsa ham ro'yxat tepasida turadi — kim admin ekani hammaga ko'rinsin
  const okStaff = uid => us[uid] && !isGuestUid(uid) && match(uid);
  const sort = (a, b) => (b.on - a.on) || (b.ls - a.ls);
  const adm = (process.env.ADMIN_IDS || '').split(',').map(x => x.trim()).filter(okStaff).map(card).sort((a, b) => (b.r === 'own') - (a.r === 'own') || sort(a, b));
  const mods = Object.keys(s.mods).filter(x => !isAdm(x) && okStaff(x)).map(card).sort(sort);
  const skip = new Set(adm.map(x => x.u).concat(mods.map(x => x.u)));
  const pool = new Set(); on.forEach(u => pool.add(u));
  // Telegramdagidek: botning har bir foydalanuvchisi chat a'zosi (botlar va mehmonlar emas); ro'yxatda avval onlaynlar
  Object.keys(us).forEach(u => { if (us[u] && !us[u].bot && !/^bot/i.test(u)) pool.add(u); });
  const rest = [...pool].filter(u => !skip.has(u) && ok(u)).map(card).sort(sort);
  return { admins: off ? [] : adm, mods: off ? [] : mods, members: rest.slice(off, off + PAGE), total: rest.length + adm.length + mods.length, online: on.size, more: off + PAGE < rest.length };
}

// HTTP: belgi uchun oxirgi xabar raqami (o'qilmaganlarni telefon o'zi sanaydi)
function lastId() { return msgs.length ? msgs[msgs.length - 1].id : 0; }
// chatni hali ochmagan odamga oxirgi 24 soatdagi xabarlar sanaladi; o'zi yozganlari sanalmaydi
function unreadSince(since, uid, now = Date.now()) {
  since = Number(since) || 0; const from = since || (now - 24 * 3600e3) * 1000;
  return msgs.filter(m => m.id > from && !m.s && !m.del && (!uid || m.u !== String(uid))).length;
}
const AV_DIR = path.join(DIR, 'tgav'), avMiss = new Map(), avBusy = new Map();
function tgAvatar(uid) {
  uid = String(uid || ''); if (!/^\d{3,20}$/.test(uid)) return Promise.resolve(null);
  const f = path.join(AV_DIR, uid + '.jpg');
  try { const st = fs.statSync(f); if (Date.now() - st.mtimeMs < 7 * 864e5) return Promise.resolve(f); } catch (e) {}
  if (Date.now() - (avMiss.get(uid) || 0) < 864e5) return Promise.resolve(null);
  if (avBusy.has(uid)) return avBusy.get(uid);
  const T = process.env.BOT_TOKEN; if (!T || typeof fetch !== 'function') return Promise.resolve(null);
  const api = (m, q) => fetch('https://api.telegram.org/bot' + T + '/' + m + '?' + new URLSearchParams(q)).then(r => r.json());
  const p = api('getUserProfilePhotos', { user_id: uid, limit: 1 }).then(r => {
    const ph = r && r.ok && r.result.photos && r.result.photos[0]; if (!ph || !ph.length) throw 0;
    const sz = ph.find(x => x.width >= 320) || ph[ph.length - 1];
    return api('getFile', { file_id: sz.file_id });
  }).then(r => {
    if (!r || !r.ok || !r.result.file_path) throw 0;
    return fetch('https://api.telegram.org/file/bot' + T + '/' + r.result.file_path).then(x => x.ok ? x.arrayBuffer() : Promise.reject(0));
  }).then(b => { fs.mkdirSync(AV_DIR, { recursive: true }); fs.writeFileSync(f, Buffer.from(b)); return f; })
    .catch(() => { avMiss.set(uid, Date.now()); return null; })
    .finally(() => avBusy.delete(uid));
  avBusy.set(uid, p); return p;
}
function http(req, res, url, h) {
  if (url.pathname === '/api/pchat/tgav') {
    if (require('./mod.js').isAvBanned(url.searchParams.get('u'))) { h.send(res, 404, { error: 'Rasm yo‘q' }); return true; }   // rasm taqiqi: Telegram surati ham chiqmaydi
    tgAvatar(url.searchParams.get('u')).then(f => {
      if (!f) return h.send(res, 404, { error: 'Rasm yo‘q' });
      fs.readFile(f, (e, b) => { if (e) return h.send(res, 404, { error: 'Rasm yo‘q' }); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' }); res.end(b); });
    });
    return true;
  }
  if (url.pathname === '/api/pchat/up') {
    const t = req.method === 'POST' && h.verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!t) { h.send(res, 401, { error: 'Telegram orqali kiring' }); return true; }
    h.readBody(req, AUD_MAX + 100, b => {
      let d = ''; try { d = String(JSON.parse(b).d || ''); } catch (e) {}
      if (!/^data:(image|audio)\//.test(d) || d.length > (/^data:audio/.test(d) ? AUD_MAX : IMG_MAX)) return h.send(res, 400, { error: 'Fayl juda katta' });
      const id = upPut(String(t.id), d); h.send(res, id ? 200 : 429, id ? { id } : { error: 'Birozdan keyin qayta urinib ko‘ring' });
    });
    return true;
  }
  if (url.pathname === '/api/pchat/aud') {   // ovoz: qismlab ham beriladi (iPhone shuni talab qiladi)
    const fp = audPath(url.searchParams.get('id'));
    if (!fp) { h.send(res, 404, { error: 'Topilmadi' }); return true; }
    fs.readFile(fp, (e, b) => {
      if (e) return h.send(res, 404, { error: 'O‘chirilgan' });
      const H = { 'Content-Type': fp.endsWith('.webm') ? 'audio/webm' : fp.endsWith('.ogg') ? 'audio/ogg' : 'audio/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=604800, immutable' }, r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (r && (r[1] || r[2])) { const a = r[1] ? +r[1] : Math.max(0, b.length - +r[2]), z = r[1] && r[2] ? Math.min(+r[2], b.length - 1) : b.length - 1; if (a > z) { res.writeHead(416, { 'Content-Range': 'bytes */' + b.length }); return res.end(); } H['Content-Range'] = 'bytes ' + a + '-' + z + '/' + b.length; res.writeHead(206, H); return res.end(b.subarray(a, z + 1)); }
      res.writeHead(200, H); res.end(b);
    });
    return true;
  }
  if (url.pathname === '/api/pchat/img') {
    const fp = imgPath(url.searchParams.get('id'));
    if (!fp) { h.send(res, 404, { error: 'Rasm topilmadi' }); return true; }
    fs.readFile(fp, (e, b) => {
      if (e) return h.send(res, 404, { error: 'Rasm o‘chirilgan' });
      res.writeHead(200, { 'Content-Type': fp.endsWith('.png') ? 'image/png' : fp.endsWith('.webp') ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'public, max-age=604800, immutable' });
      res.end(b);
    });
    return true;
  }
  if (url.pathname !== '/api/pchat/last') return false;
  let uid = ''; try { const t = h.verifyInitData && h.verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN); if (t) uid = String(t.id); } catch (e) {}
  const done = () => {
    let p = null;   // bosh ekrandagi chat kartasi uchun: oxirgi xabar
    for (let i = msgs.length - 1; i >= 0; i--) { const m = msgs[i]; if (!m.s && !m.del) { const q = pub(m); p = { n: q.n, x: String(q.x || '').slice(0, 90), t: m.t }; break; } }
    h.send(res, 200, { last: lastId(), n: Math.min(99, unreadSince(url.searchParams.get('since'), uid)), p, on: online().size });
  };
  ensure().then(done, done);
  return true;
}

module.exports = { announce, annEnd, say, saveImg, imgPath, handle, http, check, unreadSince, fileTail, DIR, members, pub, root, badWords, lastId, _test: { set(l) { msgs = l; loaded = true; }, get: () => msgs } };
