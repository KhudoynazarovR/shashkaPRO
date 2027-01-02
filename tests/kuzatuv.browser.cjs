// Kirish va qotish kuzatuvi haqiqiy brauzerda. CHROMIUM_PATH=... node tests/kuzatuv.browser.cjs
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), os = require('node:os'), fs = require('node:fs'), assert = require('node:assert/strict');
const PORT = 3985, U = 'http://127.0.0.1:' + PORT, wait = ms => new Promise(r => setTimeout(r, ms)), L = [];
const srv = spawn('node', ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT, BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '', KUZATUV_FILE: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kz-')), 'k.json') }, stdio: 'ignore' });
(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(U + '/health')).ok) break; } catch (e) {} await wait(500); }
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try {
    const c = await br.newContext({ viewport: { width: 390, height: 780 } }), p = await c.newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    await c.route(u => u.hostname !== '127.0.0.1', r => r.abort()); c.on('request', r => { if (/api\/kuzatuv/.test(r.url())) try { L.push(JSON.parse(r.postData())); } catch (e) {} });
    await p.goto(U + '/', { waitUntil: 'domcontentloaded' }); await wait(5000);
    assert.deepEqual(L.map(x => x.x).filter(x => x !== 'p').slice(0, 2), ['b', 'k']); await wait(6000); assert.equal(L.filter(x => x.x === 'q').length, 0, 'bekorga «qotdi» demaydi');
    await p.evaluate(() => { spIz('x:sinov'); setTimeout(() => { const t = Date.now(); while (Date.now() - t < 12000); }, 50); }); await wait(14500);
    const q = L.find(x => x.x === 'q'), t = L.find(x => x.x === 't'); assert(q, 'qotish sezilmadi ' + JSON.stringify(L)); assert.match(q.iz, /x:sinov/); assert.equal(q.e, 'bosh'); assert(t && t.s > 11 && t.s < 15, JSON.stringify(t));
    assert.deepEqual(er, []); console.log('OK', JSON.stringify(L));
  } catch (e) { console.log('XATO', e.message, JSON.stringify(L)); process.exitCode = 1; } finally { await br.close(); srv.kill(); process.exit(); }
})();
