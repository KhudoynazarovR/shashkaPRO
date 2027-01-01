// Jonli baho ustuni: haqiqiy server va Dragon, ikki o'yinchi, tomoshabin va admin; oddiy xona va turnir xonasi.
// CHROMIUM_PATH=... node tests/dgbar.browser.cjs
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), assert = require('node:assert/strict');
const PORT = 3978, OUT = process.env.ARTIFACT_DIR || require('node:os').tmpdir(), BASE = 'http://127.0.0.1:' + PORT, K = Date.now().toString(36);
const srv = spawn('node', ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT, ADMIN_IDS: 'g_adminadmin1', BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '', DRAGON_TB6: '0', DRAGON_MASHQ: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d); const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE + '/health')).ok) break; } catch (e) {} await wait(500); }
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), errors = [];
  async function user(room, gid, name) {
    const x = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), p = await x.newPage();
    p.on('pageerror', e => errors.push(name + ': ' + e.message)); await p.addInitScript(g => { try { sessionStorage.setItem('rcGuest', g); localStorage.setItem('rcGuest', g); localStorage.setItem('spLang', 'uz'); } catch (e) {} }, gid);
    await x.route(u => u.hostname !== '127.0.0.1', r => r.abort()); await p.goto(BASE + '/?room=' + room, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#rcBoard .cell .piece', { timeout: 20000 }); await wait(600); return p;
  }
  async function step(a, b) {
    for (const p of [a, b]) for (const [x, y] of await p.evaluate(() => [...document.querySelectorAll('#rcBoard .cell .piece')].map(e => { const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }))) {
      await p.touchscreen.tap(x, y); await wait(30); const t = await p.evaluate(() => { const e = document.querySelector('#rcBoard .cell.tg, #rcBoard .cell.cp'); if (!e) return null; const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; });
      if (t) { await p.touchscreen.tap(t[0], t[1]); await wait(400); return true; }
    } return false;
  }
  try {
    for (const room of ['bh' + K, 'A' + K + 'G1']) {
      const fl = room[0] === 'A', a = await user(room, 'playeraaaa', 'A'), b = await user(room, 'playerbbbb', 'B'), fan = await user(room, 'viewer1234', 'F'), adm = await user(room, 'adminadmin1', 'Admin');
      for (let i = 0; i < 5; i++) assert(await step(a, b), 'yurish ' + i);
      for (const p of [fan, adm]) {
        await p.waitForFunction(() => /%/.test((document.querySelector('#spEB .o') || {}).textContent || ''), null, { timeout: 20000 }); await wait(900);
        const g = await p.evaluate(() => { const q = e => document.querySelector(e).getBoundingClientRect(), b = q('#rcBoard'), e = q('#spEB'); return { l: e.left, oraliq: b.left - e.right, r: innerWidth - b.right, doska: b.width, kv: b.width - b.height, ust: e.width, h: e.height - b.height, n: [...document.querySelectorAll('#spEB s')].map(x => x.textContent), dg: !!document.querySelector('#spDG') && document.querySelector('#spDG').getClientRects().length, sx: document.documentElement.scrollWidth - innerWidth }; });
        console.log(fl ? 'turnir' : 'oddiy', p === fan ? 'tomoshabin' : 'admin', JSON.stringify(g));
        assert(g.l >= 0 && Math.abs(g.oraliq) < 1.5 && g.r > -1 && g.doska > 340 && Math.abs(g.kv) < 1 && g.sx <= 0); assert.equal(g.n.reduce((s, x) => s + parseInt(x), 0), 100);
        assert(await p.evaluate(() => { const e = document.querySelector('#spEB'), q = e.getBoundingClientRect(); e.style.pointerEvents = 'auto'; const h = document.elementFromPoint(q.x + 9, q.y + q.height / 2); e.style.pointerEvents = ''; return !!h && !!h.closest('#spEB'); }), 'ustun ko‘rinadi');
      }
      for (const p of [a, b]) assert.equal(await p.locator('#spEB').count(), 0);
      await fan.screenshot({ path: OUT + '/baho-' + (fl ? 'turnir' : 'oddiy') + '.png' });
      if (!fl) {   // admin sharhi yoqilsa o'z ustuni, o'chsa yana jonli ustun
        await adm.click('#spNB [data-n=on]'); await adm.waitForSelector('#spNE [data-d=pub]'); await fan.waitForFunction(() => !document.querySelector('.rcDgvA') && document.querySelector('#spEB'), null, { timeout: 20000 });
        await adm.click('#spNB [data-n=on]'); await adm.waitForSelector('.rcDgvA #spEB'); await fan.waitForSelector('.rcDgvA #spEB', { timeout: 20000 });
      }
      for (const p of [a, b, fan, adm]) await p.context().close();
    }
    assert.deepEqual(errors, []); console.log('OK');
  } catch (e) { console.log('XATO', e.message, log.slice(-500)); process.exitCode = 1; } finally { await browser.close(); srv.kill(); }
})();
