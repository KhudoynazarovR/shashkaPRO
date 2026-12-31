// Lidraughts matchi oynalari (telefon o'lchami, soxta Lidraughts): panel, vaqt oynasi, pozitsiya tanlash, bosh sahifa kartasi, jonli xona, arxiv.
// CHROMIUM_PATH=/usr/bin/google-chrome node tests/ldmatch.browser.cjs
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto'), os = require('node:os'), fs = require('node:fs');
const PORT = 3981, OUT = process.env.ARTIFACT_DIR || os.tmpdir(), U = 'http://127.0.0.1:' + PORT + '/', TOK = '1:sinov', wait = ms => new Promise(r => setTimeout(r, ms));
function initData(id) { const o = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'q', user: JSON.stringify({ id, first_name: 'Admin' }) }, s = Object.keys(o).sort().map(k => k + '=' + o[k]).join('\n'), k = crypto.createHmac('sha256', 'WebAppData').update(TOK).digest(); return new URLSearchParams({ ...o, hash: crypto.createHmac('sha256', k).update(s).digest('hex') }).toString(); }
(async () => {
  const S = require('./ldmock.cjs')({ maxPlies: 30, delay: 900 }), lp = await S.listen(), D = fs.mkdtempSync(path.join(os.tmpdir(), 'ldb-'));
  const srv = spawn('node', ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT, ADMIN_IDS: '777', BOT_TOKEN: TOK, DATABASE_URL: '', REQUIRE_TG: '', DRAGON_WARM: '0', LIDRAUGHTS_HOST: '127.0.0.1', LIDRAUGHTS_PORT: String(lp), LIDRAUGHTS_HTTP: '1', LIDRAUGHTS_TOKEN: '', LDM_TICK: '300', LDM_BACK: '1200', DB_FILE: path.join(D, 'p.json'), ARCHIVE_DIR: path.join(D, 'a') }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 60; i++) { try { if ((await fetch(U + 'health')).ok) break; } catch (e) {} await wait(500); }
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), errors = [];
  async function user(name, ini) {
    const x = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), p = await x.newPage();
    p.on('pageerror', e => errors.push(name + ': ' + e.message));
    await p.addInitScript(([i]) => { try { localStorage.setItem('spLang', 'uz'); localStorage.setItem('spEskiBosh', '1'); } catch (e) {} if (i) window.Telegram = { WebApp: { initData: i, initDataUnsafe: { user: { id: 777, first_name: 'Admin' } }, ready() {}, expand() {}, onEvent() {}, offEvent() {}, setHeaderColor() {}, setBackgroundColor() {}, isVersionAtLeast: () => false, platform: 'android', version: '6.0', BackButton: { show() {}, hide() {}, onClick() {}, offClick() {} }, MainButton: { show() {}, hide() {}, onClick() {}, offClick() {}, setText() {} } } }; }, [ini]);
    await x.route(u => u.hostname !== '127.0.0.1', r => r.abort()); await p.goto(U, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#nvDuo', { timeout: 30000 }); await wait(2500); return p;
  }
  const lab = async p => { await p.waitForSelector('#spBd [data-a=wsdr]'); await p.click('#spBd [data-a=wsdr]'); await p.click('#spBd [data-a="dw:lid"]'); };
  const shot = (p, n) => p.screenshot({ path: OUT + '/ld-' + n + '.png' });
  try {
    const fan = await user('F'); assert.equal(await fan.locator('#ldCard').count(), 0, 'match yo‘q — karta yo‘q'); await shot(fan, '1-bosh-oldin');
    const a = await user('A', initData(777));
    await a.evaluate(() => { const s = document.createElement('script'); s.src = '/dragonworkshop.js'; s.onload = () => window.spDragonWorkshopOpen(); document.head.appendChild(s); });
    await lab(a); await a.waitForSelector('#ldTok');
    await a.fill('#ldTok', 'lip_togrikalit123'); await a.click('#ldP [data-la=tok]'); await a.waitForSelector('#ldP .ok', { timeout: 15000 });
    assert(!(await a.innerHTML('#ldP')).includes('lip_'));
    await a.click('#ldP [data-ln="2"]'); assert.match(await a.innerText('#ldInf'), /1 ta tasodifiy pozitsiya = 2 o‘yin/);
    await a.locator('#ldOwn').pressSequentially('7'); assert.match(await a.innerText('#ldInf'), /8 o‘yin/); await wait(3500); assert.equal(await a.inputValue('#ldOwn'), '7', 'yozilgan son yangilanishda yo‘qolmaydi');
    assert.equal(await a.locator('#ldP [data-lo]').count(), 7); await a.click('#ldP [data-lo=RipeCherry]'); await a.evaluate(() => 0); await a.click('#ldP [data-la=tc]'); await a.click('#nvTcS [data-t="0.25+0"]'); assert.match(await a.innerText('#ldHint'), /RipeCherry bu vaqtni o‘ynamaydi. Mos: 30 s/); await a.click('#ldP [data-la=start]'); assert.match(await a.innerText('#ldEr'), /bu vaqtni/); await shot(a, '2b-shart');
    await a.locator('#ldOth').pressSequentially('odam'); assert.equal(await a.locator('#ldP [data-lo].on').count(), 0); assert.equal(await a.innerText('#ldHint'), ''); await wait(3500); assert.equal(await a.inputValue('#ldOth'), 'odam'); await a.click('#ldP [data-la=start]'); await a.waitForFunction(() => /odam bot emas/.test(document.getElementById('ldEr').innerText));
    await a.click('#ldP [data-lo=TOPGMI]'); assert.match(await a.innerText('#ldHint'), /reytingsiz/); assert.equal(await a.inputValue('#ldOth'), ''); await shot(a, '2c-yangi'); await a.click('#ldP [data-lo=coletteBOT]'); await a.click('#ldP [data-la=tc]'); await a.click('#nvTcS [data-t="1+1"]');
    await a.locator('#ldP').scrollIntoViewIfNeeded(); await shot(a, '2-panel');
    const before = await a.evaluate(() => [localStorage.nvTc, localStorage.nvPos].join());
    await a.click('#ldP [data-la=tc]'); await a.waitForSelector('#nvTcS', { timeout: 5000 }); await wait(200); await shot(a, '3-vaqt');
    assert.deepEqual(await a.locator('#nvTcS [data-t$="+0"]').evaluateAll(L => L.slice(0, 4).map(e => e.innerText)), ['15 s', '30 s', '45 s', '1 daq']);
    await a.evaluate(() => { const r = document.getElementById('nvCuA'); r.value = 3; r.oninput(); const q = document.getElementById('nvCuB'); q.value = 0; q.oninput(); }); assert.match(await a.innerText('#nvTcS .cu'), /vaqt: 45 soniya/); await a.locator('#nvCuOk').scrollIntoViewIfNeeded(); await shot(a, '3b-vaqt');
    await a.click('#nvCuOk'); assert.match(await a.innerText('#ldP [data-la=tc]'), /45 s/); await a.click('#ldP [data-la=tc]'); assert.equal(await a.innerText('#nvTcS .gr button.on[data-t]'), '45 s');
    await a.click('#nvTcS [data-t="0.25+0"]'); assert.match(await a.innerText('#ldP [data-la=tc]'), /15 s/); await a.click('#ldP [data-la=tc]');
    await a.click('#nvTcS [data-p=idf]'); await a.click('#nvTcS [data-t="1+1"]'); assert.equal(await a.locator('#nvTcS').count(), 0); assert.equal(await a.evaluate(() => [localStorage.nvTc, localStorage.nvPos].join()), before, '«O‘ynash» vaqti o‘zgarmaydi');
    await a.click('#ldP [data-lm=s]'); await a.click('#ldP [data-la=pick]'); await a.waitForSelector('#spIp .pg button'); assert.equal(await a.locator('#spIp .pg button').count(), 26); assert.equal(await a.locator('#spIp .tb button').count(), 31);
    await a.click('#spIp [data-t="-1"]'); assert.equal(await a.locator('#spIp .pg button').count(), 9); await a.click('#spIp [data-id="VII-3"]'); await a.click('#spIp [data-id="II-7"]'); assert.match(await a.innerText('#spIp .pf'), /2 ta = 4 o‘yin/); await wait(200); await shot(a, '4-tanlash');
    await a.click('#spIp .pf button'); assert.match(await a.innerText('#ldInf'), /2 ta pozitsiya = 4 o‘yin/);
    await a.click('#ldP [data-la=start]'); await a.waitForSelector('#ldP [data-la=live]:not([disabled])', { timeout: 20000 }); await a.locator('#ldP').scrollIntoViewIfNeeded(); await shot(a, '5-ketyapti');
    await fan.waitForSelector('#ldCard .spMb', { timeout: 30000 }); await wait(1500); await shot(fan, '6-bosh-jonli');
    const pos = await fan.evaluate(() => { const q = document.getElementById('nvDuo').getBoundingClientRect(), c = document.getElementById('ldCard').getBoundingClientRect(); return [q.bottom, c.top, c.width, innerWidth, document.documentElement.scrollWidth]; }); assert(pos[1] >= pos[0] - 1 && pos[2] > 330 && pos[4] <= pos[3], pos.join());
    await fan.waitForFunction(() => /[23]-o‘yin/.test((document.getElementById('ldCard') || {}).innerText || ''), null, { timeout: 60000 }); await fan.click('#ldCard'); const F = fan.frameLocator('#rcFrameOv iframe'); await F.locator('#rcBoard .cell .piece').first().waitFor({ timeout: 15000 }); await wait(1500); await shot(fan, '7-xona');
    const n = await F.locator('#rcBoard .cell .piece').count(); assert(n > 4); const sig = () => F.locator('#rcBoard .cell').evaluateAll(L => L.map(e => e.querySelector('.piece') ? 1 : 0).join('')); const s0 = await sig(); await wait(5000); assert.notEqual(await sig(), s0, 'doska jonli yuradi');
    const rid = () => fan.evaluate(() => { const w = document.querySelector('#rcFrameOv iframe').contentWindow; return new URLSearchParams(w.location.search).get('room'); }), r0 = await rid(); assert.match(r0, /^ld_/);   // tomoshabin hech narsa bosmaydi: keyingi o'yin o'zi ochiladi
    await F.locator('#rcEx', { hasText: 'o‘zi ochiladi' }).waitFor({ timeout: 90000 }); await shot(fan, '7b-kutish'); const t0 = Date.now(); while (await rid().catch(() => r0) === r0 && Date.now() - t0 < 60000) await wait(300); assert.notEqual(await rid(), r0, 'keyingi o‘yinga o‘tmadi');
    await F.locator('#rcBoard .cell .piece').first().waitFor({ timeout: 15000 }); await wait(1500); await shot(fan, '7c-keyingi'); console.log('keyingi o‘yin', Date.now() - t0, 'ms da ochildi');
    await a.click('#ldP [data-la=live]'); await a.frameLocator('#rcFrameOv iframe').locator('#rcBoard .cell .piece').first().waitFor({ timeout: 15000 }); await wait(1200); await shot(a, '8-admin-xona');
    const st = await (await fetch(U + 'api/ld/adm/state')).status; assert.equal(st, 403);
    const b = await user('A2', initData(777)); await b.evaluate(() => { const s = document.createElement('script'); s.src = '/dragonworkshop.js'; s.onload = () => window.spDragonWorkshopOpen(); document.head.appendChild(s); }); await lab(b); 
    await b.waitForSelector('#ldP .ar[data-lg]:not([data-lg=""])', { timeout: 90000 }); await b.locator('#ldP .ar[data-lg]').first().scrollIntoViewIfNeeded(); await shot(b, '9-royxat'); await b.locator('#ldP .ar[data-lg]').first().click(); await wait(2500); await shot(b, '10-arxiv');
    await b.evaluate(() => { const x = document.getElementById('bdX'); if (x) x.click(); });
    assert.deepEqual(S.log, []); assert.deepEqual(errors, []); console.log('OK');
  } catch (e) { console.log(e.stack, errors, S.log, log.slice(-1500)); process.exitCode = 1; for (const [i, c] of browser.contexts().entries()) await c.pages()[0].screenshot({ path: OUT + '/ld-xato' + i + '.png' }).catch(() => {}); }
  await browser.close(); srv.kill(); S.close(); process.exit();
})();
