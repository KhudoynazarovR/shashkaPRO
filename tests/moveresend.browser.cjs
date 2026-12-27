// Aloqa uzilganda yurish yo'qolmaydi: jim qolgan yoki yopilgan ulanishda qilingan yurish qayta ulangach o'zi yuboriladi.
// CHROMIUM_PATH=/usr/bin/google-chrome node tests/moveresend.browser.cjs   (ROOT=eski nusxa — taqqoslash uchun)
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), os = require('node:os'), fs = require('node:fs'), assert = require('node:assert/strict');
const PORT = Number(process.env.TPORT || 3971), ROOT = process.env.ROOT || path.resolve(__dirname, '..'), URL0 = 'http://127.0.0.1:' + PORT + '/?room=mr' + Date.now().toString(36), D = fs.mkdtempSync(path.join(os.tmpdir(), 'mr-'));
const srv = spawn('node', ['server.js'], { cwd: ROOT, env: { ...process.env, PORT, BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '', DB_FILE: path.join(D, 'p.json'), DRAGON_WARM: '0', TGJS: '0' }, stdio: 'ignore' }), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/health')).ok) break; } catch (e) {} await wait(500); }
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), errors = [], out = [];
  async function user(gid) {
    const x = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), p = await x.newPage();
    p.on('pageerror', e => errors.push(gid + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(g => { try { sessionStorage.setItem('rcGuest', g); localStorage.setItem('rcGuest', g); localStorage.setItem('spLang', 'uz'); } catch (e) {} }, gid);
    await x.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    await p.addInitScript(() => { const W = WebSocket; window.__ws = [];   // o'lik ulanish: ochiq ko'rinadi, lekin hech narsa o'tmaydi
      window.WebSocket = class extends W { constructor(...a) { super(...a); window.__ws.push(this); this.addEventListener('message', e => { if (this.__dead) e.stopImmediatePropagation(); }); } send(m) { if (!this.__dead) super.send(m); } }; });
    await p.goto(URL0, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#rcBoard .cell .piece', { timeout: 20000 }); await wait(900); return p;
  }
  const a = await user('playeraaaa'), b = await user('playerbbbb'); await wait(800);
  const sig = p => p.evaluate(() => [...document.querySelectorAll('#rcBoard .cell')].map(e => e.querySelector('.piece') ? '1' : '0').join(''));
  async function move(p) {
    const pts = await p.evaluate(() => [...document.querySelectorAll('#rcBoard .cell .piece')].map(e => { const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }));
    for (const [x, y] of pts) { await p.touchscreen.tap(x, y); await wait(40); const t = await p.evaluate(() => { const e = document.querySelector('#rcBoard .cell.tg, #rcBoard .cell.cp'); if (!e) return null; const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }); if (t) { await p.touchscreen.tap(t[0], t[1]); return true; } }
    return false;
  }
  const P = [a, b]; let who = 0;
  async function turn(f) { for (let k = 0; k < 4; k++, who ^= 1) { const p = P[who], q = P[who ^ 1], s = await sig(q); if (f) await f(p); const t = Date.now(); if (await move(p)) { for (; Date.now() - t < 15000; await wait(50)) if (await sig(q) !== s) { who ^= 1; return Date.now() - t; } return null; } } throw Error('yurish topilmadi'); }
  try {
    for (let i = 0; i < 4; i++) { const ms = await turn(); assert(ms != null, 'oddiy yurish'); await wait(300); }
    out.push(['ulanish jim qoldi', await turn(p => p.evaluate(() => { __ws.forEach(w => { w.__dead = true; }); }))]); await wait(1500);
    if (out[0][1] != null) { out.push(['ulanish yopildi', await turn(p => p.evaluate(() => { __ws.forEach(w => { w.__dead = true; }); setTimeout(() => __ws.forEach(w => { try { w.close(); } catch (e) {} }), 900); }))]); await wait(1500); out.push(['keyingi oddiy yurish', await turn()]); }
    console.log(out.map(x => x[0] + ': ' + (x[1] == null ? 'YO‘QOLDI (15 s)' : x[1] + ' ms')).join('\n')); if (!process.env.ROOT) { assert(out.length === 3 && out.every(x => x[1] != null && x[1] < 8000)); assert.deepEqual(errors, []); }
  } catch (e) { console.log(out, errors, e.message); process.exitCode = 1; } finally { await browser.close(); srv.kill(); await wait(500); try { fs.rmSync(D, { recursive: true, force: true }); } catch (e) {} process.exit(); }
})();
