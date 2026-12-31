'use strict';
// videosrv.js — «Video yaratish» oynasining serveri (mijoz: videoview.js, public/video/*). Telefon faqat sozlamani yuboradi (/chiz),
// videoni server navbat bilan chizadi (videochiz.js), 50 tanga yechadi va botga yuboradi: oynani yopsa bo'ladi. Server qayta yonsa ish davom etadi (*.ish).
// Chizuvchi kutubxona bo'lmasa (yoki VIDEO_SERVER=0) — eski yo'l: telefon o'zi yozib, bo'laklab yuklaydi (/part, /done). Fayl 24 soat turadi (data/video).
// Musiqa qidiruvi — Openverse (faqat CC0 va CC BY). O'chirish: VIDEO_OFF=1. Sinov: tests/video.test.js
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const store = require('./store.js');
const PRICE = 50, PART = 1.2e6, MAX = 45e6, DAY = 24 * 3600e3, DIRMAX = 3e9;
const DIR = process.env.VIDEO_DIR || path.join(__dirname, 'data', 'video');
const off = () => process.env.VIDEO_OFF === '1';
const UP = new Map(), JOB = new Map(), FILES = new Map(), Q = [];   // yuklanayotganlar · tayyorlanayotganlar · token → fayl
let busy = false, dirSize = 0;
const RQ = [];   // serverda chiziladiganlar
let band = false;
const T = { ff: null, tg: null, xabar: null, chiz: null, bor: null, fetch: (...a) => fetch(...a) };
const FF = () => { if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH; try { const p = require('ffmpeg-static'); if (p && fs.existsSync(p)) return p; } catch (e) {} return 'ffmpeg'; };
const rm = f => fs.promises.unlink(f).catch(() => {});
const eco = () => require('./economy.js');
const price = uid => eco().isAdmin(uid) ? 0 : PRICE;

function sweep() {
  const now = Date.now(); let n = 0;
  try { fs.mkdirSync(DIR, { recursive: true }); for (const f of fs.readdirSync(DIR)) { const p = path.join(DIR, f), s = fs.statSync(p); if (now - s.mtimeMs > DAY) rm(p); else n += s.size; } } catch (e) {}
  dirSize = n;
  for (const [k, v] of UP) if (now - v.at > 15 * 60e3 && !(v.wait)) { UP.delete(k); rm(v.file); }
  for (const [k, v] of JOB) if (now - v.at > DAY) JOB.delete(k);
  for (const [k, v] of FILES) if (now - v.at > DAY) FILES.delete(k);
}
const tm = setInterval(sweep, 30 * 60e3); tm.unref();

function body(req, lim) {
  return new Promise((ok, no) => {
    const ch = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > lim) { no(Error('big')); req.destroy(); return; } ch.push(c); });
    req.on('end', () => ok(Buffer.concat(ch))); req.on('error', no); req.on('aborted', () => no(Error('aborted')));
  });
}
const run = args => T.ff ? T.ff(args) : new Promise(res => {
  const p = spawn(FF(), args, { stdio: 'ignore' }), t = setTimeout(() => p.kill('SIGKILL'), 5 * 60e3);
  try { require('os').setPriority(p.pid, 15); } catch (e) {}   // o'yinlarga xalaqit bermasin
  p.on('close', c => { clearTimeout(t); res(c); }); p.on('error', () => { clearTimeout(t); res(1); });
});
async function convert(src, out, mp4) {
  if (mp4 && await run(['-y', '-v', 'error', '-i', src, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-f', 'mp4', out]) === 0) return true;
  return await run(['-y', '-v', 'error', '-threads', '2', '-i', src, '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-maxrate', '14M', '-bufsize', '20M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-f', 'mp4', out]) === 0;
}
async function toBot(uid, file) {
  if (T.tg) return T.tg(uid, file);
  if (!process.env.BOT_TOKEN || !/^\d{1,11}$/.test(uid)) return false;   // saytda ochilgan hisobda Telegram yo'q
  try {
    const fd = new FormData();
    fd.append('chat_id', uid); fd.append('supports_streaming', 'true');
    fd.append('caption', 'Videongiz tayyor. Do‘stlaringizga yoki Instagramga qo‘yishingiz mumkin.\n@DraughtsPRObot · shashkapro.uz');
    fd.append('video', new Blob([await fs.promises.readFile(file)], { type: 'video/mp4' }), 'ShashkaPRO.mp4');
    const r = await fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN + '/sendVideo', { method: 'POST', body: fd, signal: AbortSignal.timeout(90e3) }).then(x => x.json());
    return !!(r && r.ok);
  } catch (e) { return false; }
}
async function xabar(uid, text) {   // video chiqmasa odam bilib tursin
  if (T.xabar) return T.xabar(uid, text);
  if (!process.env.BOT_TOKEN || !/^\d{1,11}$/.test(uid)) return;
  try { await fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: uid, text }), signal: AbortSignal.timeout(20e3) }); } catch (e) {}
}
let _bor = null;
const bor = () => { if (T.bor !== null) return T.bor; if (process.env.VIDEO_SERVER === '0') return false; if (_bor === null) try { require.resolve('@napi-rs/canvas'); _bor = true; } catch (e) { _bor = false; } return _bor; };
const ishF = j => path.join(DIR, j.key + '.ish');
function chizdir(j, spec, out) {
  if (T.chiz) return T.chiz(j, spec, out);
  return new Promise(res => {
    const p = spawn(process.execPath, ['--max-old-space-size=700', path.join(__dirname, 'videochiz.js'), spec, out], { stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, ...(process.env.CANVAS_PATH ? { CANVAS_PATH: process.env.CANVAS_PATH } : {}), HOME: process.env.HOME || '/tmp', FFMPEG_PATH: FF() } });
    try { require('os').setPriority(p.pid, 15); } catch (e) {}   // o'yinlarga xalaqit bermasin
    const t = setTimeout(() => p.kill('SIGKILL'), 20 * 60e3); let er = '';
    p.stdout.on('data', b => { const m = String(b).trim().split('\n').pop(); if (/^\d+$/.test(m)) j.foiz = Number(m); }); p.stderr.on('data', b => { if (er.length < 2000) er += b; });
    p.on('close', c => { clearTimeout(t); if (c) console.log('[video] chizilmadi', c, er.slice(0, 400)); res(c === 0); }); p.on('error', () => { clearTimeout(t); res(false); });
  });
}
async function chizPump() {
  if (band) return; band = true;
  while (RQ.length) {
    const j = RQ.shift(); let tok = crypto.randomBytes(12).toString('hex'), out = path.join(DIR, tok + '.mp4'), spec = out + '.json', kuy = null;
    try {
      const d = JSON.parse(await fs.promises.readFile(ishF(j), 'utf8'));
      if (d.tayyor && fs.existsSync(path.join(DIR, d.tayyor + '.mp4'))) { tok = d.tayyor; out = path.join(DIR, tok + '.mp4'); await yakun(j, tok, out, true); await rm(ishF(j)); continue; }   // tanga yechilgan, server yuborishdan oldin o'chgan
      d.urin = (d.urin || 0) + 1; if (d.urin > 3) throw Error('uch marta');
      await fs.promises.writeFile(ishF(j), JSON.stringify(d)); j.boshi = Date.now(); j.foiz = 0;
      if (d.J.P.mus === 99) {
        if (d.kuyF) kuy = d.kuyF; else { const b = await mp3(d.kuy, d.kuyU).catch(() => null); if (b) { kuy = out + '.kuy'; await fs.promises.writeFile(kuy, b); } }
      }
      await fs.promises.writeFile(spec, JSON.stringify({ ...d.J, kuy, port: Number(process.env.PORT || 8080) }));
      if (!await chizdir(j, spec, out)) throw Error('chiz');
      await yakun(j, tok, out);
    } catch (e) { j.st = 'error'; j.err = 'failed'; rm(out); }
    if (j.st === 'error') xabar(j.uid, j.err === 'coins' ? 'Videongiz tayyor bo‘ldi, lekin hisobingizda 50 tanga yetmadi. Tanga yechilmadi.' : 'Videongiz chiqmadi, tanga yechilmadi. Iltimos, qayta urinib ko‘ring.');
    await Promise.all([spec, ishF(j), out + '.f32', ...(kuy ? [kuy] : [])].map(rm));   // navbatdagisi eski fayllar o'chgandan keyin boshlanadi
  }
  band = false;
}
// server qayta yonganda tugallanmagan videolar davom etadi
function tikla() {
  if (off() || !bor()) return;
  try {
    for (const f of fs.readdirSync(DIR).sort()) {
      const m = /^(\d+)_([a-z0-9]{8,24})\.ish$/.exec(f); if (!m) continue; const key = m[1] + '_' + m[2]; if (JOB.has(key)) continue;
      const j = { key, uid: m[1], st: 'work', at: fs.statSync(path.join(DIR, f)).mtimeMs, srv: 1 }; JOB.set(key, j); RQ.push(j);
    }
    RQ.sort((a, b) => a.at - b.at);
  } catch (e) {}
  if (RQ.length) chizPump();
}
const S = (x, n) => String(x == null ? '' : x).slice(0, n);
const b64 = x => typeof x === 'string' && /^[A-Za-z0-9+/=]+$/.test(x) ? x : null;
const taqiq = uid => { try { return !!require('./mod.js').isAvBanned(uid); } catch (e) { return false; } };   // rasm taqiqi: o'z rasmini qo'ya olmaydi
// telefondan kelgan sozlama: faqat kerakli maydonlar olinadi
function vazifa(b) {
  const P = b && b.P, v = b && b.vd; if (!P || typeof P !== 'object' || Array.isArray(P) || !v || !Array.isArray(v.moves) || !v.moves.length || v.moves.length > 500) return null;
  const kat = q => Array.isArray(q) && q.length === 2 && q.every(x => Number.isInteger(x) && x >= 0 && x < 8);
  const moves = v.moves.map(m => m && kat(m.f) && Array.isArray(m.p) && m.p.length > 0 && m.p.length < 14 && m.p.every(kat) && Array.isArray(m.c) && m.c.length < 14 && m.c.every(kat) ? { f: m.f, p: m.p, c: m.c, k: m.k ? 1 : 0, t: S(m.t, 60), ts: S(m.ts, 20) } : null);
  if (moves.includes(null)) return null;
  const R = P.range; if (!Array.isArray(R) || R.length !== 2 || !R.every(Number.isInteger) || R[0] < 0 || R[1] < R[0] || R[1] >= moves.length) return null;
  for (const k of ['fx', 'on', 'lh', 'clips']) if (!P[k] || typeof P[k] !== 'object') return null;
  if (!Array.isArray(P.lay) || P.lay.length > 40 || !(P.speed >= .2 && P.speed <= 6)) return null;
  const mv = x => Math.min(100, Math.max(0, Number(x) || 0));
  const q = { ...P, title: S(P.title, 40), slogan: S(P.slogan, 60), w: S(P.w, 30), b: S(P.b, 30), we: S(P.we, 6), be: S(P.be, 6), mba: S(P.mba, 120), mv: mv(P.mv), sv: mv(P.sv), sk: [0, 1, 2, 3].includes(P.sk) ? P.sk : 0, mus: Number.isInteger(P.mus) ? P.mus : -1, fmt: [0, 1, 2, 3].includes(P.fmt) ? P.fmt : 0 };
  return { P: q, vd: { moves, start: S(v.start, 32), w: S(v.w, 30), b: S(v.b, 30), we: S(v.we, 6), be: S(v.be, 6), wu: S(v.wu, 40), bu: S(v.bu, 40), win: S(v.win, 1), init: '' }, tosh: Array.isArray(b.tosh) ? b.tosh.slice(0, 2) : null, mb: [5, 12, 25].includes(b.mb) ? b.mb : 12, rasm: b64(b.rasm), muq: b64(b.muq) };
}
async function pump() {
  if (busy) return; busy = true;
  while (Q.length) {
    const j = Q.shift();
    try { await make(j); } catch (e) { j.st = 'error'; j.err = 'failed'; }
    UP.delete(j.key); rm(j.src);
  }
  busy = false;
}
async function make(j) {
  const tok = crypto.randomBytes(12).toString('hex'), out = path.join(DIR, tok + '.mp4');
  if (!await convert(j.src, out, j.mp4)) { rm(out); j.st = 'error'; j.err = 'failed'; return; }   // tanga yechilmaydi
  await yakun(j, tok, out);
}
async function yakun(j, tok, out, olingan) {   // tanga, havola, botga yuborish
  const n = olingan ? 0 : price(j.uid);
  if (n && !eco().spend(j.uid, n, 'video')) { rm(out); j.st = 'error'; j.err = 'coins'; return; }
  if (j.srv && !olingan) try { fs.writeFileSync(ishF(j), JSON.stringify({ tayyor: tok })); } catch (e) {}
  try { dirSize += fs.statSync(out).size; j.size = fs.statSync(out).size; } catch (e) {}
  FILES.set(tok, { at: Date.now(), file: out });
  store.db.vidN = (store.db.vidN || 0) + 1; if (!n) store.save();
  j.url = '/api/video/f/' + tok + '.mp4'; j.coins = eco().balance(j.uid); j.st = 'ready';
  j.sent = await toBot(j.uid, out); j.done = true;
}

// 🎵 Openverse: faqat CC0 va CC BY (o'zgartirishga va tijoratga ruxsat bor); eshitish uchun fayl server orqali o'tadi
const MC = new Map(), MT = new Map();
const keep = (m, n) => { while (m.size > n) m.delete(m.keys().next().value); };
async function music(q, page) {
  const k = q + '|' + page, o = MC.get(k); if (o && Date.now() - o.at < DAY) return o.v;
  const u = 'https://api.openverse.org/v1/audio/?' + new URLSearchParams({ q, page: String(page), page_size: '20', license: 'cc0,by', category: 'music', length: 'short,medium', filter_dead: 'true' });
  const r = await T.fetch(u, { headers: { 'User-Agent': 'ShashkaPRO (https://shashkapro.uz)' }, signal: AbortSignal.timeout(12e3) });
  if (!r.ok) throw Error('openverse ' + r.status);
  const d = await r.json(), list = [];
  for (const x of d.results || []) {
    if (!/^[0-9a-f-]{36}$/.test(x.id || '') || !/^https:\/\//.test(x.url || '') || !['cc0', 'by'].includes(x.license) || x.mature) continue;
    const t = { id: x.id, n: String(x.title || 'Kuy').slice(0, 60), a: String(x.creator || '').slice(0, 40), s: Math.round((x.duration || 0) / 1000), by: x.license === 'by' };
    MT.set(x.id, { ...t, url: x.url }); list.push(t);
  }
  const v = { list, more: page < Math.min(5, d.page_count || 1) }; MC.set(k, { at: Date.now(), v }); keep(MC, 300); keep(MT, 4000); return v;
}
const BAD_HOST = /^(localhost|\[|\d+\.\d+\.\d+\.\d+$)|\.(local|internal)$/i;
async function mp3(id, url0) {
  const t = MT.get(id) || (url0 ? { url: url0 } : null); if (!t) return null;
  if (BAD_HOST.test(new URL(t.url).hostname)) return null;
  const r = await T.fetch(t.url, { signal: AbortSignal.timeout(30e3) }); if (!r.ok || Number(r.headers.get('content-length') || 0) > 14e6) return null;
  const ch = []; let n = 0; for await (const c of r.body) { n += c.length; if (n > 14e6) return null; ch.push(Buffer.from(c)); } return Buffer.concat(ch);
}

async function http(req, res, url, { send, verifyInitData }) {
  const p = url.pathname;
  const f = /^\/api\/video\/f\/([0-9a-f]{24})\.mp4$/.exec(p);
  if (f && req.method === 'GET') {   // havolani taxmin qilib bo'lmaydi; Telegram yuklab olishi uchun kirish so'ralmaydi
    const file = path.join(DIR, f[1] + '.mp4');
    let s; try { s = fs.statSync(file); } catch (e) { return send(res, 404, { error: 'not_found' }); }
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': s.size, 'Content-Disposition': 'attachment; filename="ShashkaPRO.mp4"', 'Access-Control-Allow-Origin': 'https://web.telegram.org', 'Cache-Control': 'private, max-age=3600' });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res); return;
  }
  const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
  if (!tg) return send(res, 401, { error: 'auth' });
  if (off()) return send(res, 503, { error: 'off' });
  const uid = String(tg.id), id = String(url.searchParams.get('id') || ''), key = uid + '_' + id, okId = /^[a-z0-9]{8,24}$/.test(id);
  if (p === '/api/video' && req.method === 'GET') return send(res, 200, { coins: eco().balance(uid), price: price(uid), server: bor(), rasm: !taqiq(uid), bot: /^\d{1,11}$/.test(uid) && !!(process.env.BOT_TOKEN || T.tg) });
  if (p === '/api/video/part' && req.method === 'POST') {
    const n = Number(url.searchParams.get('n')); if (!okId || !Number.isInteger(n) || n < 0 || n > 200) return send(res, 400, { error: 'bad' });
    if (JOB.has(key)) return send(res, 409, { error: 'done' });
    if (eco().balance(uid) < price(uid)) return send(res, 402, { error: 'coins' });
    let u = UP.get(key);
    if (!n && !u) {
      for (const [k, v] of UP) if (v.uid === uid && !v.wait) { UP.delete(k); rm(v.file); }   // bir odamda bitta yuklash
      if (dirSize > DIRMAX || UP.size > 60) return send(res, 503, { error: 'busy' });
      fs.mkdirSync(DIR, { recursive: true });
      UP.set(key, u = { uid, n: 0, size: 0, at: Date.now(), file: path.join(DIR, uid + '_' + id + '.part') });
    }
    if (!u || u.wait || u.lock) return send(res, 409, { error: 'order' });
    if (n === u.n - 1) { req.resume(); return send(res, 200, { ok: true, n: u.n }); }   // aloqa uzilib qayta yuborilgan bo'lak
    if (n !== u.n) return send(res, 409, { error: 'order' });
    u.lock = true;
    try {
      const b = await body(req, PART); if (!b.length || u.size + b.length > MAX) return send(res, 413, { error: 'big' });
      await (n ? fs.promises.appendFile(u.file, b) : fs.promises.writeFile(u.file, b)); u.n++; u.size += b.length; u.at = Date.now();
      return send(res, 200, { ok: true, n: u.n });
    } catch (e) { if (!res.headersSent) send(res, 400, { error: 'bad' }); return; } finally { u.lock = false; }
  }
  if (p === '/api/video/chiz' && req.method === 'POST') {   // videoni server chizadi
    if (!bor()) return send(res, 501, { error: 'telefon' });
    if (!okId) return send(res, 400, { error: 'bad' });
    if (JOB.has(key)) return send(res, 200, { ok: true });
    if (eco().balance(uid) < price(uid)) return send(res, 402, { error: 'coins' });
    if (RQ.length >= 40 || dirSize > DIRMAX) return send(res, 503, { error: 'busy' });
    if ([...JOB.values()].filter(j => j.uid === uid && j.srv && j.st === 'work').length >= 2) return send(res, 429, { error: 'kutmoqda' });
    let b; try { b = JSON.parse((await body(req, 4e6)).toString('utf8')); } catch (e) { if (!res.headersSent) send(res, e.message === 'big' ? 413 : 400, { error: e.message === 'big' ? 'big' : 'bad' }); return; }
    const J = vazifa(b); if (!J) return send(res, 400, { error: 'bad' });
    if ((J.rasm || J.muq) && taqiq(uid)) return send(res, 403, { error: 'rasm' });
    const d = { J }; let u = null;
    if (J.P.mus === 99) {
      if (b.kuy) { d.kuy = S(b.kuy, 40); const t = MT.get(d.kuy); if (!t) return send(res, 410, { error: 'kuy' }); d.kuyU = t.url; }
      else { u = UP.get(key); if (!u || u.lock || u.wait) return send(res, 400, { error: 'bad' }); d.kuyF = u.file + '.kuy'; }
    }
    if (JOB.has(key)) return send(res, 200, { ok: true });
    const j = { key, uid, st: 'work', at: Date.now(), srv: 1 }; JOB.set(key, j);
    try { fs.mkdirSync(DIR, { recursive: true }); if (u) { UP.delete(key); await fs.promises.rename(u.file, d.kuyF); } await fs.promises.writeFile(ishF(j), JSON.stringify(d)); }
    catch (e) { JOB.delete(key); return send(res, 500, { error: 'failed' }); }
    RQ.push(j); chizPump(); return send(res, 200, { ok: true });
  }
  if (p === '/api/video/done' && req.method === 'POST') {
    const u = UP.get(key); if (JOB.has(key)) return send(res, 200, { ok: true });   // qayta bosilsa ikkinchi marta tanga yechilmaydi
    if (!okId || !u || u.lock || u.size < 2000) return send(res, 400, { error: 'bad' });
    u.wait = true; const j = { key, uid, src: u.file, mp4: url.searchParams.get('t') === 'mp4', st: 'work', at: Date.now() }; JOB.set(key, j); Q.push(j); pump();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/video/job' && req.method === 'GET') {
    const j = JOB.get(key); if (!j) return send(res, 404, { error: 'not_found' });
    return send(res, 200, { st: j.st, err: j.err, url: j.url, coins: j.coins, sent: j.sent, done: !!j.done, size: j.size, foiz: j.foiz, navbat: RQ.indexOf(j) + 1 });
  }
  if (p === '/api/video/music' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').replace(/[^\p{L}\p{N} '’‘-]/gu, ' ').trim().slice(0, 50), pg = Math.min(5, Math.max(1, Number(url.searchParams.get('page')) | 0));
    if (q.length < 2) return send(res, 200, { list: [], more: false });
    try { return send(res, 200, await music(q, pg)); } catch (e) { return send(res, 502, { error: 'music' }); }
  }
  if (p === '/api/video/mp3' && req.method === 'GET') {
    let b = null; try { b = await mp3(String(url.searchParams.get('k') || '')); } catch (e) {}
    if (!b) return send(res, 404, { error: 'music' });
    res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': b.length, 'Cache-Control': 'private, max-age=86400' }); return res.end(b);
  }
  return send(res, 404, { error: 'not_found' });
}
module.exports = { http, tikla, vazifa, sweep, PRICE, DIR, _t: T, _wait: async () => { while (busy || band || Q.length || RQ.length) await new Promise(r => setTimeout(r, 5)); } };
sweep();
if (require.main !== module && !process.env.VIDEO_DIR) { const t = setInterval(() => { if (store.isReady()) { clearInterval(t); tikla(); } }, 5000); t.unref(); }
