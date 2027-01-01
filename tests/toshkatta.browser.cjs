// Tosh kattaligi: o'yindagi Menu → «Tosh o‘lchami» (75/90/100%); eski telefonda qolgan 60% hisobga olinmaydi. CHROMIUM_PATH=... node tests/toshkatta.browser.cjs
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), assert = require('node:assert/strict');
const PORT = 3985, B = 'http://127.0.0.1:' + PORT, srv = spawn('node', ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT, BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '' }, stdio: 'ignore' }), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(B + '/health')).ok) break; } catch (e) {} await wait(500); }
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try {
    const c = await br.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 }); await c.addInitScript(() => localStorage.setItem('spLang', 'uz')); await c.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    const p = await c.newPage(); await p.goto(B + '/'); const key = await p.evaluate(() => Object.keys(localStorage).find(k => /"pz"/.test(localStorage.getItem(k)))); assert(key, 'sozlama kaliti topilmadi');
    await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.pz = '60'; localStorage.setItem(k, JSON.stringify(s)); }, key);
    await p.goto(B + '/?room=TOSH1'); await p.waitForSelector('#rcBoard .piece', { timeout: 20000 }); await wait(500);
    const ol = () => p.evaluate(() => { const e = document.querySelector('#rcBoard .piece'), a = e.getBoundingClientRect(), b = e.closest('.cell').getBoundingClientRect(); return Math.round(a.width / b.width * 100); });
    assert.equal(await ol(), 90);   // eski 60% hisobga olinmaydi
    await p.evaluate(() => document.getElementById('rcMenuBtn').click());
    await p.waitForSelector('[data-sz="100"]', { timeout: 5000 }); const T = {};
    for (const z of [75, 100, 90, 100]) { await p.click('[data-sz="' + z + '"]'); await wait(250); T[z] = await ol(); } console.log('Kichik/O‘rta/Katta:', T);
    assert.deepEqual(T, { 75: 75, 90: 90, 100: 100 }); if (process.env.RASM) await p.screenshot({ path: process.env.RASM });
    await p.reload(); await p.waitForSelector('#rcBoard .piece'); await wait(500); assert.equal(await ol(), 100); if (process.env.RASM) await p.screenshot({ path: process.env.RASM.replace('.png', '2.png') }); console.log('OK');
  } catch (e) { console.log('XATO', e.message); process.exitCode = 1; } finally { await br.close(); srv.kill(); }
})();
