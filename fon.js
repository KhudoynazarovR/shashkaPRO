'use strict';
// fon.js — foydalanuvchi tanlagan fon va doska (u.fon), o'z rasmi (data/fon/<id>.jpg): boshqa telefonda ham chiqishi uchun. Rasm faqat egasiga beriladi.
// GET /api/fon → { k, b, a, img } · GET /api/fon/img → rasm · POST /api/fon { k, b, a, img(base64 jpeg) }
const fs = require('fs'), path = require('path'), store = require('./store.js');
const DIR = () => process.env.FON_DIR || path.join(__dirname, 'data', 'fon'), MAX = 300 * 1024, DAY = 20, cnt = new Map();
const KEY = /^(w|e|a|b|c|d|auto|f\d{1,2}|own)$/, file = id => path.join(DIR(), id + '.jpg');
function http(req, res, url, { send, readBody, verifyInitData }) {
  const t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN), id = t && /^\d{1,20}$/.test(String(t.id)) ? String(t.id) : '';
  if (!id) { send(res, 401, { error: 'auth' }); return true; }
  if (!store.isReady()) { send(res, 503, { error: 'baza' }); return true; }
  const u = store.users()[id];
  if (req.method === 'GET' && url.pathname === '/api/fon/img') {
    fs.readFile(file(id), (e, b) => { if (e) return send(res, 404, { error: 'yo‘q' }); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' }); res.end(b); });
    return true;
  }
  if (req.method === 'GET') { const f = (u && u.fon) || {}; send(res, 200, { k: f.k || '', b: f.b == null ? null : f.b, a: f.a || null, img: !!f.img }); return true; }
  if (req.method !== 'POST' || url.pathname !== '/api/fon') { send(res, 404, { error: 'nf' }); return true; }
  readBody(req, 480 * 1024, j => {
    if (!u) return send(res, 404, { error: 'hisob' });
    const f = Object.assign({}, u.fon); let buf = null;
    if (j.k !== undefined) { if (!KEY.test(String(j.k))) return send(res, 400, { error: 'fon' }); f.k = String(j.k); }
    if (j.b !== undefined) { if (!Number.isInteger(j.b) || j.b < -1 || j.b > 99) return send(res, 400, { error: 'doska' }); f.b = j.b; }
    if (j.a !== undefined) { if (!Array.isArray(j.a) || j.a.length !== 3 || !j.a.every(v => Number.isInteger(v) && v >= 0 && v <= 255)) return send(res, 400, { error: 'rang' }); f.a = j.a.slice(); }
    if (j.img !== undefined) {
      const d = new Date().toISOString().slice(0, 10), c = cnt.get(id); if (cnt.size > 5000) cnt.clear();
      const n = c && c[0] === d ? c[1] : 0; if (n >= DAY) return send(res, 429, { error: 'Bugun juda ko‘p rasm yuklandi, ertaga urinib ko‘ring' });
      if (typeof j.img !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(j.img)) return send(res, 400, { error: 'rasm' });
      buf = Buffer.from(j.img, 'base64'); if (buf.length > MAX || buf.length < 100 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return send(res, 400, { error: 'rasm' });
      cnt.set(id, [d, n + 1]);
    }
    const done = () => { u.fon = f; store.save(); send(res, 200, { ok: 1 }); };
    if (!buf) return done();
    const tmp = file(id) + '.tmp';
    fs.mkdir(DIR(), { recursive: true }, () => fs.writeFile(tmp, buf, e => e ? send(res, 500, { error: 'disk' }) : fs.rename(tmp, file(id), e2 => { if (e2) return send(res, 500, { error: 'disk' }); f.img = 1; done(); })));
  });
  return true;
}
module.exports = { http, MAX, DAY };
