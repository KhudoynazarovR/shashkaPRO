// Match oynasi: haqiqiy server, ikki o'yinchi, tomoshabin va admin (telefon o'lchami).
// CHROMIUM_PATH=/usr/bin/google-chrome node tests/roommatch.browser.cjs
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), assert = require('node:assert/strict');
const PORT = 3977, OUT = process.env.ARTIFACT_DIR || require('node:os').tmpdir(), URL0 = 'http://127.0.0.1:' + PORT + '/?room=br' + Date.now().toString(36);
const srv = spawn('node', ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT, ADMIN_IDS: 'g_adminadmin1', BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '', DGBAR: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/health')).ok) break; } catch (e) {} await wait(500); }
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), errors = [];
  async function user(gid, name, view) {
    const x = await browser.newContext({ viewport: view || { width: 390, height: 800 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), p = await x.newPage();
    p.on('pageerror', e => errors.push(name + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(([g, n]) => { try { sessionStorage.setItem('rcGuest', g); localStorage.setItem('rcGuest', g); localStorage.setItem('spLang', 'uz'); } catch (e) {} window.__nm = n; }, [gid, name]);
    await x.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    await p.goto(URL0, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#rcBoard .cell .piece', { timeout: 20000 }); await wait(700); return p;
  }
  const shot = (p, n) => p.screenshot({ path: OUT + '/match-' + n + '.png' });
  try {
    const adm = await user('adminadmin1', 'Admin');
    await adm.waitForSelector('#rcCfg [data-mt="3"]'); await adm.click('#rcCfg [data-pos=idf]'); await adm.click('#rcCfg [data-mt="3"]'); await adm.waitForSelector('#rcCfg [data-mt="3"].on');
    await shot(adm, '1-sozlama'); assert.match(await adm.innerText('#rcCfg'), /3 match = 6 o‘yin/);
    await adm.click('#rcCfg [data-watch]'); await adm.waitForSelector('#rcCfg', { state: 'hidden' });
    const a = await user('playeraaaa', 'A'), b = await user('playerbbbb', 'B'), fan = await user('viewer1234', 'F');
    await a.waitForSelector('#spMB'); assert.match(await a.innerText('#spMB'), /Match 1\/3 · 1-o‘yin/); await shot(a, '2-oyinchi');
    // birinchi yurishlar
    let who = 0;
    async function step() {
      for (let k = 0; k < 6; k++, who ^= 1) {
        const p = who ? b : a; await wait(200);
        const pts = await p.evaluate(() => [...document.querySelectorAll('#rcBoard .cell .piece')].map(e => { const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }));
        for (const [x, y] of pts) {
          await p.touchscreen.tap(x, y); await wait(40);
          const t = await p.evaluate(() => { const e = document.querySelector('#rcBoard .cell.tg, #rcBoard .cell.cp'); if (!e) return null; const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; });
          if (t) { await p.touchscreen.tap(t[0], t[1]); await wait(500); return true; }
        }
      }
      return false;
    }
    for (let i = 0; i < 4; i++) assert(await step(), 'yurish ' + i);
    // sharh
    await adm.click('#spNB [data-n=on]'); await adm.waitForSelector('#spLM'); await wait(400); await shot(adm, '3-sharh');
    const live0 = await adm.locator('#spLM .mb i').count(); assert(live0 > 15);
    // Dragon bahosi: ustun, strelka, Burish; o'yinchida yo'q
    const ev = p => p.innerText('#spNE b'), ok = p => p.waitForFunction(() => /\d|yutadi/.test((document.querySelector('#spNE b') || {}).textContent || ''), null, { timeout: 20000 });
    const mid = p => p.evaluate(() => /Urish tugamagan/.test((document.querySelector('#spNE') || {}).textContent || '')); for (let k = 0; k < 8 && await mid(adm); k++) await step();
    await ok(adm); await ok(fan); await adm.waitForSelector('#spNE em', { timeout: 20000 }); await wait(700); assert.equal(await ev(fan), await ev(adm)); await adm.waitForSelector('#spVA', { state: 'attached' }); await fan.waitForSelector('#spVA', { state: 'attached' });
    for (const p of [adm, fan]) { const g = await p.evaluate(() => { const q = e => document.querySelector(e).getBoundingClientRect(), b = q('#rcBoard'), e = q('#spEB'); return [e.left, b.left - e.right, innerWidth - b.right, b.width]; }); assert(g[0] >= 0 && g[1] >= 0 && g[2] >= -0.5 && g[3] >= 280, 'ustun sig\'adi ' + g);
      assert(await p.evaluate(() => { const e = document.querySelector('#spEB'), q = e.getBoundingClientRect(); e.style.pointerEvents = 'auto'; const hit = document.elementFromPoint(q.x + 9, q.y + q.height / 3); e.style.pointerEvents = ''; return !!hit && !!hit.closest('#spEB'); }), 'ustun ko\'rinadi'); }
    assert.equal(await a.locator('#spEB,#spNE,#spVA').count(), 0); assert.equal(await b.locator('#spEB,#spNE,#spVA').count(), 0);
    await shot(adm, '3a-baho'); await shot(fan, '3b-baho-tomoshabin');
    const first = p => p.evaluate(() => { const e = document.querySelector('#rcBoard .cell'); return e.dataset.r + e.dataset.c; }), f0 = await first(adm);
    await adm.click('#spNB [data-n=flip]'); await wait(300); assert.notEqual(await first(adm), f0); assert(await adm.locator('#spEB.evF').count()); assert(await adm.locator('#spVA').count()); assert.equal(await first(fan), f0, 'tomoshabin doskasi o\'zgarmaydi'); await shot(adm, '3c-burish'); await adm.click('#spNB [data-n=flip]');
    assert(await adm.evaluate(() => { const c = document.querySelector('#rcBoard .cell'); document.querySelector('#spNB [data-n=draw]').click(); document.querySelector('#spNB [data-n=move]').click(); return c.isConnected; }), 'doska har safar qayta qurilmaydi');
    await adm.click('#spNE [data-d=arr]'); await fan.waitForSelector('#spVA', { state: 'detached' }); assert(await fan.locator('#spEB').count()); await adm.click('#spNE [data-d=arr]');
    await adm.click('#spNE [data-d=pub]'); await fan.waitForSelector('#spEB', { state: 'detached' }); assert(await adm.locator('#spEB').count()); await adm.click('#spNE [data-d=pub]'); await fan.waitForSelector('#spEB', { state: 'attached' });
    // variant: surish
    let moved = false;
    for (const bx of await adm.evaluate(() => [...document.querySelectorAll('#rcBoard .cell .piece')].map(e => { const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, width: q.width, height: q.height }; }))) {
      const s = bx.width * 1.11; await adm.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);
      for (const [dx, dy] of [1, 2].flatMap(k => [[k, k], [-k, k], [k, -k], [-k, -k]])) { await adm.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await adm.mouse.down(); await adm.mouse.move(bx.x + bx.width / 2 + dx * s, bx.y + bx.height / 2 + dy * s); await adm.mouse.up(); if (/Tahlil/.test(await adm.evaluate(() => (document.querySelector('#spNC') || {}).textContent || ''))) { moved = true; break; } }
      if (moved) break;
    }
    assert(moved, 'admin variantda dona surdi'); await adm.click('#spNB [data-s=Tuzoq]'); await fan.waitForSelector('#spLM'); await wait(400);
    const bigFan = await fan.innerText('#spNC'); assert.match(bigFan, /Tahlil[^]*Tuzoq/); assert.equal(await a.locator('#spNC,#spLM').count(), 0);
    const big = p => p.evaluate(() => [...document.querySelectorAll('#rcBoard .cell')].filter(e => e.querySelector('.piece')).map(e => e.dataset.r + e.dataset.c).sort().join());
    const v0 = await big(fan); assert(await step(), 'jonli yurish'); assert.equal(await big(fan), v0, 'tahlil doskasi qotib turadi'); assert.equal(await big(adm), v0);
    if (!await mid(adm)) { await ok(adm); await ok(fan); await wait(1500); assert.equal(await ev(fan), await ev(adm)); } assert.equal(await a.locator('#spEB,#spNE').count(), 0);
    await adm.click('#spNB [data-n=draw]'); await shot(adm, '4-variant'); await shot(fan, '5-tomoshabin');
    await fan.click('#spLM .mb'); await wait(300); assert.equal(await big(fan), await big(a), 'bosilsa jonli doska kattalashadi'); await fan.click('#spLM .mb');
    await adm.click('#spNB [data-n=save]'); await adm.waitForSelector('#spNB [data-k="0"]');
    // chat
    await fan.evaluate(() => document.querySelector('#rcChatBtn').click()); await fan.fill('#rcInput', 'Qora tuzoqda'); await fan.click('#rcSend'); await fan.waitForSelector('#rcMsgs >> text=Qora tuzoqda'); await wait(300); await shot(fan, '6-chat');
    await a.evaluate(() => document.querySelector('#rcChatBtn').click()); assert.equal(await a.locator('text=Qora tuzoqda').count(), 0); assert.equal(await a.locator('#rcChT').count(), 0); await a.fill('#rcInput', 'Omad'); await a.click('#rcSend'); await b.waitForFunction(() => /Omad/.test(document.querySelector('#rcMsgs').textContent)); await a.evaluate(() => document.querySelector('#rcCX').click());
    await fan.click('#rcChT [data-t=p]'); await fan.waitForSelector('#rcMsgs >> text=Omad'); assert.match(await fan.innerText('#rcChat'), /faqat o‘yinchilar yozadi/); await fan.evaluate(() => document.querySelector('#rcCX').click());
    // tanaffus
    const lose = p => p.evaluate(() => document.querySelector('#rcResign').click());
    await lose(b); await adm.waitForSelector('#spMB [data-p="1"]'); await wait(300); await shot(adm, '7-tanaffus'); await adm.click('#spMB [data-p="1"]'); await a.waitForFunction(() => /Tanaffus/.test(document.querySelector('#spMB .w').textContent)); await shot(a, '8-oyinchi-tanaffus'); assert.equal(await a.locator('#spMB button:visible').count(), 0);
    await adm.click('#spMB [data-p="0"]'); await a.waitForFunction(() => /2-o‘yin/.test(document.querySelector('#spMB').textContent));
    for (let g = 0; g < 3; g++) { await lose(b); if (g < 2) { await adm.waitForSelector('#spMB [data-p="0"]:visible'); await adm.click('#spMB [data-p="0"]'); await wait(700); } }
    await a.waitForSelector('#rcRm'); await wait(500); await shot(a, '9-yakun'); assert.match(await a.innerText('#rcRm'), /G‘alaba[^]*4 : 0/);
    await a.click('#rcRm [data-rm=an]').catch(() => {}); await b.evaluate(() => { const e = document.querySelector('#rcRm'); if (e) e.style.display = 'none'; document.querySelector('#rcChatBtn').click(); }); await b.click('#rcChT [data-t=v]'); await b.waitForSelector('#rcMsgs >> text=Qora tuzoqda'); await shot(b, '10-ochildi');
    await fan.waitForFunction(() => /Match tugadi/.test(document.querySelector('#spMB').textContent));
    const small = await user('viewer5678', 'S', { width: 360, height: 640 }); await shot(small, '11-kichik');
    assert.deepEqual(errors, []); console.log('Match oynasi: hammasi joyida');
  } catch (e) { console.error(e, errors, log.slice(-1500)); for (const [i, q] of browser.contexts().entries()) await q.pages()[0].screenshot({ path: OUT + '/match-xato-' + i + '.png' }).catch(() => {}); process.exitCode = 1; } finally { await browser.close(); srv.kill(); }
})();
