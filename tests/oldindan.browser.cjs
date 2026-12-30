// Oldindan bir nechta yurish (Menu → «Oldindan bir nechta yurish»): belgilash, navbat bilan bajarilish, bekor bo'lish; o'chiq bo'lsa eski bitta yurish.
// node tests/oldindan.browser.cjs   (RASM=/papka — rasmlar)
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), os = require('node:os'), fs = require('node:fs'), assert = require('node:assert/strict');
const PORT = Number(process.env.TPORT || 3981), ROOT = path.resolve(__dirname, '..'), URL0 = 'http://127.0.0.1:' + PORT + '/?room=ol' + Date.now().toString(36), D = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-')), wait = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('node', ['server.js'], { cwd: ROOT, env: { ...process.env, PORT, BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '', DB_FILE: path.join(D, 'p.json'), DRAGON_WARM: '0', DRAGON_MASHQ: '0', DRAGON_TB6: '0', TGJS: '0', BAZA_OFF: '1' }, stdio: 'ignore' });
const sq = s => [8 - s[1], s.charCodeAt(0) - 97];
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/health')).ok) break; } catch (e) {} await wait(500); }
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), errors = [];
  async function user(gid, multi) {
    const x = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), p = await x.newPage();
    p.on('pageerror', e => errors.push(gid + ': ' + e.message)); p.on('dialog', d => d.accept()); await x.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    await p.addInitScript(([g, m]) => { try { sessionStorage.setItem('rcGuest', g); localStorage.setItem('rcGuest', g); localStorage.setItem('spLang', 'uz'); if (m && !localStorage.rc_menu_v1) localStorage.rc_menu_v1 = JSON.stringify({ multi: true }); } catch (e) {} }, [gid, multi]);
    await p.goto(URL0, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#rcBoard .cell .piece', { timeout: 20000 }); await wait(900); return p;
  }
  const xy = (p, s) => p.evaluate(([r, c]) => { const q = document.querySelector(`#rcBoard .cell[data-r="${r}"][data-c="${c}"]`).getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, sq(s));
  const tap = async (p, ...L) => { for (const s of L) { await p.touchscreen.tap(...await xy(p, s)); await wait(70); } };
  const drag = async (p, a, b) => { const A = await xy(p, a), B = await xy(p, b); await p.mouse.move(...A); await p.mouse.down(); await p.mouse.move(A[0] + 12, A[1] - 12); await p.mouse.move(...B, { steps: 4 }); await p.mouse.up(); await wait(600); };
  const marks = p => p.evaluate(() => [...document.querySelectorAll('#rcBoard .pmB b')].map(b => { const c = b.closest('.cell'); return b.textContent + ':' + 'abcdefgh'[c.dataset.c] + (8 - c.dataset.r); }).sort().join(' '));
  const has = (p, s) => p.evaluate(([r, c]) => { const e = document.querySelector(`#rcBoard .cell[data-r="${r}"][data-c="${c}"] .piece`); return e ? (e.classList.contains('w') ? 'w' : 'b') : ''; }, sq(s));
  const until = async (p, s, v) => { for (let i = 0; i < 60; i++) { if (await has(p, s) === v) return true; await wait(50); } return false; };
  const shot = (p, n) => process.env.RASM ? p.screenshot({ path: path.join(process.env.RASM, n + '.png') }) : null;
  try {
    const a = await user('playeraaaa', true), b = await user('playerbbbb', false); await wait(900);
    const aw = await a.evaluate(() => document.querySelector('#rcBoard .cell').dataset.r === '0'); const W = aw ? a : b, B = aw ? b : a;
    if (!aw) { for (const [p, m] of [[a, false], [b, true]]) { await p.evaluate(m => localStorage.setItem('rc_menu_v1', JSON.stringify({ multi: m })), m); await p.reload(); await p.waitForSelector('#rcBoard .cell .piece'); await wait(1200); } }
    await tap(W, 'c3', 'b4'); assert(await until(B, 'b4', 'w')); await wait(300);
    await tap(W, 'd2', 'c3', 'c1', 'd2'); await drag(W, 'g3', 'h4');   // bosib ikkita, sudrab bitta
    assert.equal(await marks(W), '1:c3 2:d2 3:h4'); assert.equal(await marks(B), '', 'raqib ko‘rmaydi'); await shot(W, 'uchta');
    await tap(W, 'h4'); await tap(W, 'g5'); assert.equal(await marks(W), '1:c3 2:d2 3:h4 4:g5', 'rejadagi joyidan davom'); await tap(W, 'a1', 'b2'); await tap(W, 'e5'); assert.equal(await marks(W), '', 'bo‘sh joy — hammasi o‘chadi');
    await tap(W, 'd2', 'c3', 'c1', 'd2', 'g3', 'h4');
    await tap(B, 'h6', 'g5'); assert(await until(B, 'c3', 'w'), '1-yurish o‘zi bajarildi'); await wait(300); assert.equal(await marks(W), '1:d2 2:h4');
    await tap(B, 'g7', 'h6'); assert(await until(B, 'd2', 'w'), '2-yurish'); await wait(300); assert.equal(await marks(W), '1:h4');
    await tap(B, 'f8', 'g7'); assert(await until(B, 'h4', 'w'), '3-yurish'); await wait(300); assert.equal(await marks(W), '');
    await tap(W, 'f2', 'g3', 'a1', 'b2'); await tap(W, 'g1', 'f2'); await wait(50); assert.match(await marks(W), /^1:g3/);
    await tap(B, 'g5', 'f4'); await until(W, 'f4', 'b'); await wait(500); assert.equal(await marks(W), '', 'majburiy urish — navbat bekor'); assert.equal(await has(W, 'f2'), 'w'); assert.equal(await has(W, 'g3'), '');
    await tap(B, 'b6', 'a5'); assert.equal(await B.evaluate(() => document.querySelectorAll('#rcBoard .cell.pre').length), 2, 'o‘chiq: eski bitta yurish'); await tap(B, 'b6');
    await tap(W, 'e3', 'g5'); assert(await until(B, 'g5', 'w'), 'o‘zi urdi'); await wait(300);
    // damkagacha 5 tadan oshmaydi
    await tap(W, 'g5'); await tap(W, 'g5'); for (const m of [['a3', 'a3'], ['f2', 'e3'], ['g1', 'f2'], ['e1', 'd2'], ['e3', 'd4'], ['d4', 'c5'], ['f2', 'e3'], ['e3', 'f4']]) await tap(W, ...m);
    assert.equal((await marks(W)).match(/\d(?=[·:])/g).length, 5, 'ko‘pi 5 ta: ' + await marks(W)); await shot(W, 'beshta'); console.log('belgilar', await marks(W));
    // o'chiq odamda eski bitta oldindan yurish
    const own = await B.evaluate(() => document.querySelectorAll('#rcBoard .pmq').length); assert.equal(own, 0);
    await tap(B, 'h6', 'f4'); await wait(600);
    await tap(W, 'e5'); await wait(200);
    await W.evaluate(() => { const x = [...document.querySelectorAll('button,div,a')].filter(e => e.textContent.trim() === 'Menu' && e.offsetParent).pop(); (x.closest('button') || x).click(); }); await wait(700);
    assert.equal(await W.evaluate(() => { const i = document.querySelector('input[data-k=multi]'); i.closest('label').scrollIntoView({ block: 'center' }); return i.checked; }), true); await wait(300); await shot(W, 'menu');
    await W.evaluate(() => document.querySelector('input[data-k=multi]').click()); assert.equal(await W.evaluate(() => JSON.parse(localStorage.rc_menu_v1).multi), false);
    assert.deepEqual(errors, []); console.log('OK');
  } catch (e) { console.log(errors, e.message); process.exitCode = 1; } finally { await browser.close(); srv.kill(); await wait(500); try { fs.rmSync(D, { recursive: true, force: true }); } catch (e) {} process.exit(); }
})();
