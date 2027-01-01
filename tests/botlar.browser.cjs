// «Botlar» oynasi: botlar chiqadi, bot bilan o'yin boshlanadi, onlayn ro'yxatda botlar yo'q. CHROMIUM_PATH=... node tests/botlar.browser.cjs
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), assert = require('node:assert/strict');
const PORT = 3979, B = 'http://127.0.0.1:' + PORT, srv = spawn('node', ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT, BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '', DRAGON_TB6: '0', DRAGON_MASHQ: '0', ADMIN_IDS: '1' }, stdio: 'ignore' }), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(B + '/health')).ok) break; } catch (e) {} await wait(500); }
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), errors = [];
  try {
    for (const eski of [false, true]) {
      const c = await br.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' });
      await c.addInitScript(e => { localStorage.setItem('spLang', 'uz'); if (e) localStorage.setItem('spEskiBosh', '1'); }, eski); await c.route(u => u.hostname !== '127.0.0.1', r => r.abort());
      const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(B + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.getElementById('nvBotRow'), null, { timeout: 20000 }); await p.evaluate(() => document.getElementById('nvBotRow').click());
      await p.waitForFunction(() => document.querySelectorAll('#nvBotsL .r button').length > 5, null, { timeout: 20000 });   // oyna zaldan oldin ochilsa ham o'zi to'ladi
      const T = await p.evaluate(() => [...document.querySelectorAll('#nvBotsL .r')].map(r => r.innerText.replace(/\s+/g, ' '))); console.log(eski ? 'eski' : 'yangi', T.length, 'bot:', T.slice(0, 3).join(' | '));
      assert(!T.some(x => /King Kong/i.test(x) && /TEZ/.test(x))); assert.equal(await p.locator('#lbPl [data-id^="bot"]').count(), 0);
      await p.evaluate(() => document.querySelector('#nvBotsL .r button').click()); await p.waitForSelector('#spBS [data-go]'); await p.evaluate(() => document.querySelector('#spBS [data-go]').click());
      let f = null; for (let i = 0; i < 40 && !f; i++) { await wait(400); for (const x of p.frames()) if (await x.locator('#rcBoard .piece').count().catch(() => 0)) f = x; } assert(f, 'bot bilan o‘yin ochildi');
      await f.waitForFunction(() => document.querySelectorAll('.rcPc .nm').length === 2 && /BOT|bot/i.test(document.querySelector('#rcTop').innerText), null, { timeout: 15000 }); console.log('o‘yin:', (await f.evaluate(() => document.querySelector('#rcTop').innerText)).replace(/\s+/g, ' ')); await p.screenshot({ path: '/tmp/botlar-' + (eski ? 'eski' : 'yangi') + '.png' }); await c.close();
    }
    assert.deepEqual(errors, []); console.log('OK');
  } catch (e) { console.log('XATO', e.message); process.exitCode = 1; } finally { await br.close(); srv.kill(); }
})();
