'use strict';
// tgjs.js — ⚡ Telegram skripti (telegram-web-app.js) o'z serverimizdan: sahifa telegram.org javobini kutib oq ekranda turmaydi.
// Server yonganda va har 12 soatda yangilanadi, diskda data/tg-web-app.js. Nusxa bo'lmasa — avvalgidek telegram.org dan.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const URL_ = process.env.TGJS_URL || 'https://telegram.org/js/telegram-web-app.js', FILE = process.env.TGJS_FILE || path.join(__dirname, 'data', 'tg-web-app.js');
const TAG = '<script src="https://telegram.org/js/telegram-web-app.js"></script>', PATH = '/tg-web-app.js';
let buf = null, h = '';
const good = s => s.length > 20000 && s.length < 2e6 && s.includes('WebApp') && s.includes('initData') && !/^\s*</.test(s);
function set(s) { buf = Buffer.from(s); h = crypto.createHash('md5').update(buf).digest('hex').slice(0, 10); }
try { const s = fs.readFileSync(FILE, 'utf8'); if (good(s)) set(s); } catch (e) {}
async function refresh() {
  try {
    const r = await fetch(URL_, { signal: AbortSignal.timeout(15000) }), s = r.ok ? await r.text() : ''; if (!good(s)) return false;
    if (!buf || s !== buf.toString()) { set(s); try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE + '.tmp', s); fs.renameSync(FILE + '.tmp', FILE); } catch (e) {} }
    return true;
  } catch (e) { return false; }
}
const swap = html => buf ? html.replace(TAG, '<script src="' + PATH + '?h=' + h + '"></script>') : html;
function serve(req, res, url, send) {   // eski manzil (boshqa h) ham joriy nusxani oladi, lekin uzoq saqlanmaydi
  if (url.pathname !== PATH) return false; if (!buf) { res.writeHead(302, { Location: 'https://telegram.org/js/telegram-web-app.js', 'Cache-Control': 'no-store' }); res.end(); return true; }
  const b = buf; send(req, res, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': url.searchParams.get('h') === h ? 'public, max-age=31536000, immutable' : 'no-cache' }, 'tg-' + h, () => b); return true;
}
function start() { const go = async () => { if (!await refresh()) { const t = setTimeout(refresh, 60000); t.unref(); } }; go(); setInterval(go, 12 * 3600e3).unref(); }
module.exports = { swap, serve, start, refresh, good, TAG, _t: { get h() { return h; } } };
