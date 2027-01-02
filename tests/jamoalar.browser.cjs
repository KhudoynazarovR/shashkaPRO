// Klub, havola va viloyat: oddiy o'yinchi va admin ko'rinishi. CHROMIUM_PATH=... node tests/jamoalar.browser.cjs  (RASM=/papka — rasmlar)
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), os = require('node:os'), fs = require('node:fs'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const PORT = Number(process.env.TPORT || 3985), ROOT = path.resolve(__dirname, '..'), U = 'http://127.0.0.1:' + PORT, TOK = '1:sinov', D = fs.mkdtempSync(path.join(os.tmpdir(), 'jmb-')), wait = ms => new Promise(r => setTimeout(r, ms)), ER = [], RASM = process.env.RASM;
const srv = spawn('node', ['server.js'], { cwd: ROOT, env: { ...process.env, PORT, BOT_TOKEN: TOK, ADMIN_IDS: '701', DATABASE_URL: '', CLUBS_FILE: path.join(D, 'c.json'), REQUIRE_TG: '', DB_FILE: path.join(D, 'p.json'), DATA_DIR: D, GAME_ARCHIVE_DIR: path.join(D, 'arx'), DRAGON_WARM: '0', DRAGON_MASHQ: '0', DRAGON_DARS: '0', TGJS: '0', KUZATUV: '0' }, stdio: process.env.LOG ? 'inherit' : 'ignore' });
const ini = (id, n) => { const o = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'q', user: JSON.stringify({ id, first_name: n }) }, s = Object.keys(o).sort().map(k => k + '=' + o[k]).join('\n'), k = crypto.createHmac('sha256', 'WebAppData').update(TOK).digest(); return new URLSearchParams({ ...o, hash: crypto.createHmac('sha256', k).update(s).digest('hex') }).toString(); };
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(U + '/health')).ok) break; } catch (e) {} await wait(500); }
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  async function user(id, n) {
    const x = await br.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), p = await x.newPage(); p.on('pageerror', e => ER.push(n + ': ' + e.message)); p.on('dialog', d => d.accept()); await x.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    await x.addInitScript(([i, id, n]) => { window.Telegram = { WebApp: { initData: i, initDataUnsafe: { user: { id, first_name: n } }, version: '7.0', platform: 'android', colorScheme: 'dark', themeParams: {}, ready() {}, expand() {}, close() {}, onEvent() {}, offEvent() {}, setHeaderColor() {}, setBackgroundColor() {}, disableVerticalSwipes() {}, isVersionAtLeast() { return false; }, MainButton: { hide() {}, show() {}, onClick() {} }, BackButton: { hide() {}, show() {}, onClick() {}, offClick() {} }, HapticFeedback: { impactOccurred() {}, notificationOccurred() {}, selectionChanged() {} } } }; try { localStorage.spLang = 'uz'; } catch (e) {} }, [ini(id, n), id, n]);
    await p.goto(U + '/', { waitUntil: 'commit', timeout: 60000 }); await p.waitForFunction(() => window.nvPickGame && window.lbPlay && window.lbPlay.state().online, null, { timeout: 40000 }); return p;
  }
  const yop = async p => { for (const f of p.frames()) await f.evaluate(() => { for (const t of ['Ajoyib! 🎉', 'Keyinroq']) [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === t).forEach(b => b.click()); }).catch(() => {}); await wait(350); }, rasm = async (p, n) => { if (!RASM) return; await yop(p); await p.screenshot({ path: RASM + '/' + n + '.png' }); };
  try {
    const A = await user(701, 'Ali'), B = await user(702, 'Vali'); await wait(2500);
    const api = (p, u, b) => p.evaluate(([u, b]) => fetch(u, { method: b ? 'POST' : 'GET', headers: { 'x-init-data': Telegram.WebApp.initData, 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(r => r.json()), [u, b]);
    for (const p of [A, B]) await p.addStyleTag({ content: '#dqOv{display:none!important}' });
    for (let k = 0; k < 4; k++) { await yop(A); await yop(B); await wait(900); }
    // birinchi tanlov tasdiqlanadi
    await B.evaluate(() => new Promise(ok => { const s = document.createElement('script'); s.src = '/regionpanel.js'; s.onload = () => { window.regOpen(true); ok(); }; document.head.appendChild(s); }));
    await B.waitForSelector('#regOv [data-r="Jizzax"]'); await B.click('#regOv [data-r="Jizzax"]'); await B.waitForSelector('#rgOk'); assert.equal((await api(B, '/api/region')).my, ''); await rasm(B, 'j-tasdiq');
    await B.click('#rgOk'); await B.waitForSelector('#rgX'); assert.equal((await api(B, '/api/region')).my, 'Jizzax'); await B.click('#rgX'); await api(A, '/api/region', { r: 'Toshkent' });
    // admin viloyatni o'zgartiradi
    await A.evaluate(() => window.spUser('702')); await A.waitForSelector('[data-rgs]'); await A.selectOption('[data-rgs]', 'Andijon'); await A.evaluate(() => document.querySelector('[data-rgb]').scrollIntoView({ block: 'center' })); await rasm(A, 'j-admin'); await A.click('[data-rgb]'); await wait(900);
    assert.equal((await api(B, '/api/region')).my, 'Andijon'); await A.evaluate(() => { const e = document.querySelector('[data-rgs]'); let x = e; while (x.parentElement !== document.body) x = x.parentElement; x.remove(); });
    // turnirlar: havola oddiy o'yinchiga ham ko'rinadi
    await A.evaluate(() => { for (const [k, n] of [['arena', 'Arena sinov'], ['swiss', 'Swiss sinov']]) window.__lb.send({ type: 'lbTCreate', kind: k, name: n, tc: '3+2', duration: 30, startIn: 30, startAt: Date.now() + 3600e3, rounds: 5, interval: 20 }); }); await wait(1500);
    await B.evaluate(() => window.lbNav.open('t')); await B.waitForSelector('#tlList [data-share]'); await rasm(B, 'j-royxat'); await wait(1600); assert.equal(await B.locator('#lbTflagr').evaluate(e => e.style.display).catch(() => 'none'), 'none');
    for (const [n, q] of [['Arena sinov', '#taInfo .spTL'], ['Swiss sinov', '#tvTable .spTL']]) {
      const id = await B.evaluate(n => window.__lb.S.tournaments.find(t => t.name === n).id, n);
      await B.evaluate(id => document.querySelector('#tlList [data-tid="' + id + '"] .nm').click(), id); await B.waitForSelector(q, { timeout: 8000 }); await wait(700); await B.evaluate(q => document.querySelector(q).scrollIntoView({ block: 'center' }), q); await rasm(B, 'j-' + n.slice(0, 5));
      const w = await B.evaluate(async q => { const o = []; Telegram.WebApp.openTelegramLink = u => o.push(u); navigator.clipboard.writeText = u => { o.push(u); return Promise.resolve(); }; document.querySelector(q + ' [data-tlc]').click(); document.querySelector(q + ' [data-tls]').click(); await new Promise(r => setTimeout(r, 7000)); return o; }, q);
      assert.equal(w[0], 'https://t.me/DraughtsPRObot/play?startapp=lbt_' + id + '_r702'); assert(w[1] && w[1].includes('lbt_' + id), 'ulashish ' + w); await B.evaluate(() => { const b = document.querySelector('#taP [data-a="x"],#taP [data-a="close"],#tvP [data-tv="close"],#tvP [data-tv="back"]'); const all = [...document.querySelectorAll('#taP button,#tvP button')].filter(x => /^(←|✕|‹)$/.test(x.textContent.trim()) && x.offsetParent); (all[0] || b).click(); }); await wait(900);
    }
    // klublar
    await B.click('[data-cat="club"], .tlCat [data-cat="club"]').catch(() => B.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Klublar').click())); await B.waitForSelector('#lbClubs .lbcr'); await rasm(B, 'j-klublar');
    const ic = await B.evaluate(() => [...document.querySelectorAll('#lbClubs .lbcr .lbav2')].map(x => x.textContent)); assert(ic.includes('AND') && !ic.some(x => /\uFFFD|\?|[\uD800-\uDFFF]/.test(x)), ic.join());
    await B.evaluate(() => window.lbCA('cv', 'reg_and')); await wait(900); const k = await B.evaluate(() => document.querySelector('#lbClubs').innerText); assert(/Siz shu viloyat/.test(k) && !/Chiqish/.test(k)); await rasm(B, 'j-viloyat');
    assert.deepEqual(ER, []); console.log('OK');
  } catch (e) { console.log('XATO', e.stack, ER); process.exitCode = 1; } finally { await br.close(); srv.kill(); await wait(300); process.exit(); }
})();
