'use strict';
// videosrv.js — «Video yaratish» oynasining serveri (mijoz: videoview.js, public/video/*). Videoni o'yinchining telefoni chizadi va yozadi,
// server faylni bo'laklab oladi, MP4 qiladi, 50 tanga yechadi va botga yuboradi. Fayl 24 soat turadi (data/video).
// Musiqa qidiruvi — Openverse (faqat CC0 va CC BY). O'chirish: VIDEO_OFF=1. Sinov: tests/video.test.js
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const store = require('./store.js');
const PRICE = 50, PART = 1.2e6, MAX = 45e6, DAY = 24 * 3600e3, DIRMAX = 3e9;
const DIR = process.env.VIDEO_DIR || path.join(__dirname, 'data', 'video');
const off = () => process.env.VIDEO_OFF === '1';
const UP = new Map(), JOB = new Map(), FILES = new Map(), Q = [];   // yuklanayotganlar · tayyorlanayotganlar · token → fayl
let busy = false, dirSize = 0;
const T = { ff: null, tg: null, fetch: (...a) => fetch(...a) };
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
  const n = price(j.uid);
  if (n && !eco().spend(j.uid, n, 'video')) { rm(out); j.st = 'error'; j.err = 'coins'; return; }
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
async function mp3(id) {
  const t = MT.get(id); if (!t) return null;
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
  if (p === '/api/video' && req.method === 'GET') return send(res, 200, { coins: eco().balance(uid), price: price(uid) });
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
  if (p === '/api/video/done' && req.method === 'POST') {
    const u = UP.get(key); if (JOB.has(key)) return send(res, 200, { ok: true });   // qayta bosilsa ikkinchi marta tanga yechilmaydi
    if (!okId || !u || u.lock || u.size < 2000) return send(res, 400, { error: 'bad' });
    u.wait = true; const j = { key, uid, src: u.file, mp4: url.searchParams.get('t') === 'mp4', st: 'work', at: Date.now() }; JOB.set(key, j); Q.push(j); pump();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/video/job' && req.method === 'GET') {
    const j = JOB.get(key); if (!j) return send(res, 404, { error: 'not_found' });
    return send(res, 200, { st: j.st, err: j.err, url: j.url, coins: j.coins, sent: j.sent, done: !!j.done, size: j.size });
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
module.exports = { http, sweep, PRICE, DIR, _t: T, _wait: async () => { while (busy || Q.length) await new Promise(r => setTimeout(r, 5)); } };
sweep();
