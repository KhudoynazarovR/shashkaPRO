// Kirishda aloqa osilib qolsa saqlangan bosh sahifa ochiladi (sw.js). CHROMIUM_PATH=... node tests/swsekin.browser.cjs   (ESKI=1 — faqat o'lchash)
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), http = require('node:http'), path = require('node:path'), assert = require('node:assert/strict');
const PORT = 3983, PX = 3984, B = 'http://127.0.0.1:' + PX, wait = ms => new Promise(r => setTimeout(r, ms)), HANG = 15000, eski = process.env.ESKI === '1';
const srv = spawn('node', ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT, BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '' }, stdio: 'ignore' });
let mode = 'oddiy', navs = 0;
const px = http.createServer((q, s) => {
  const nav = q.url === '/' || q.url.startsWith('/?'); if (nav) navs++;
  if (nav && mode === '502') { s.writeHead(502); return s.end('x'); }
  setTimeout(() => { const u = http.request({ host: '127.0.0.1', port: PORT, path: q.url, method: q.method, headers: q.headers }, r => { s.writeHead(r.statusCode, r.headers); r.pipe(s); }); u.on('error', () => s.destroy()); q.pipe(u); }, nav && mode === 'osilgan' ? HANG : 0);
}).listen(PX, '127.0.0.1');
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(B + '/health')).ok) break; } catch (e) {} await wait(500); }
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try {
    const c = await br.newContext({ viewport: { width: 390, height: 780 } }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(B + '/', { waitUntil: 'load' }); await p.evaluate(() => navigator.serviceWorker.ready); await wait(1500); await p.goto(B + '/', { waitUntil: 'load' }); await wait(800);
    const och = async u => { const t = Date.now(); await p.goto(B + u, { waitUntil: 'domcontentloaded', timeout: 40000 }); return Date.now() - t; };
    const tez = await och('/?a=1'); mode = 'osilgan'; const sekin = await och('/?a=2#tgWebAppVersion=7.0');
    console.log('oddiy ' + tez + ' ms, aloqa osilganda ' + sekin + ' ms');
    if (eski) return;
    assert(tez < 2000); assert(sekin < 4500, 'saqlangan sahifa ochilmadi: ' + sekin);
    await p.waitForFunction(() => document.getElementById('board') && document.getElementById('nvBotRow'), null, { timeout: 15000 }); assert.equal(new URL(p.url()).search, '?a=2');
    const xona = await och('/?room=YOQ1'); assert(xona > HANG - 500, 'xona sahifasi keshdan berilmasin: ' + xona);
    mode = '502'; await och('/?a=3'); assert.match(await p.textContent('h1'), /yangilanmoqda/);
    mode = 'oddiy'; await och('/?a=4'); await p.waitForSelector('#board', { state: 'attached' });
    assert.deepEqual(errors, []); console.log('OK');
  } catch (e) { console.log('XATO', e.message); process.exitCode = 1; } finally { await br.close(); srv.kill(); px.close(); px.closeAllConnections(); }
})();
