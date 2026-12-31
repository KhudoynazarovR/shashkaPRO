// «Video yaratish» oynasi: 6 bo'lim doim pastda, bitta bosishda ochiladi; uzunlik sekundda; orqaga qaytarish; qoralama; muqova. Ishga tushirish: node tests/videooyna.browser.cjs
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict'), { chromium } = require('playwright');
const R = path.join(__dirname, '../public'), T = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg' };
const M0 = 44;
// tinch, qonuniy bo'lishi shart emas: oyna yurishlarni tekshirmaydi, faqat ko'rsatadi
const M = []; for (let i = 0; i < M0; i++) { const w = i % 2 === 0, k = Math.floor(i / 2) % 2, a = w ? [5, 2] : [2, 1], b = w ? [4, 3] : [3, 0], f = k ? b : a, t = k ? a : b, s = q => 'abcdefgh'[q[1]] + (8 - q[0]); M.push({ f, p: [t], c: [], k: 0, t: s(f) + '-' + s(t), ts: s(f) + '-' + s(t) }); }
(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(R, u); if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(`<script>window.__spVid=${JSON.stringify({ start: '', moves: M, w: 'Ali', b: 'Vali', we: '1500', be: '1600', win: 'w', init: '' })}</script><style>*{margin:0}</style><iframe src="/video/video.html" style="width:100vw;height:100vh;border:0"></iframe>`); if (u === '/api/video') return r.end('{"coins":120,"price":50}'); if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end('{}'); r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  await new Promise(o => srv.once('listening', o));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true }), err = []; p.on('pageerror', e => { err.push(e.message); console.error(e.stack); });
  const S = process.env.ARTIFACT_DIR; await p.route(/fonts\.g/, r => r.abort()); await p.goto(`http://127.0.0.1:${srv.address().port}/`); let f = await (await p.waitForSelector('iframe')).contentFrame(); await f.waitForFunction(() => window.__o, null, { polling: 100 }); await p.waitForTimeout(800);
  const rasm = async n => { if (S) { await p.waitForTimeout(700); await p.screenshot({ path: S + '/' + n + '.png' }); } };
  const ids = await f.$$eval('#nv button', e => e.map(x => x.dataset.a)); assert.deepEqual(ids, ['uslub', 'doska', 'musiqa', 'effekt', 'yozuv', 'vaqt']); await rasm('1-uslub');
  for (const a of ids.slice(1)) { await f.click(`#nv [data-a="${a}"]`); assert.equal(await f.$eval('#nv [aria-pressed=true]', e => e.dataset.a), a); assert.ok(await f.$eval('#sb', e => e.textContent.trim().length > 20), a); assert.ok(await f.$eval('#ap', e => e.scrollWidth <= e.clientWidth), a + ' yonga chiqib ketgan'); await rasm(a); }
  await f.click('#nv [data-a="vaqt"]'); assert.ok(!await f.$eval('#ap', e => e.classList.contains('s'))); await rasm('yopiq');   // o'sha tugma — panel yopiladi, video kattalashadi
  // har o'zgarish orqaga qaytadi
  const holat = () => f.evaluate(() => { const P = window.__o.P; return [P.board, P.fx.yurakcha || 0, P.muq, P.title]; }), h0 = await holat();
  await f.click('#nv [data-a="doska"]'); await f.click('.q [data-k="board"]:nth-child(5)'); await f.click('#nv [data-a="effekt"]'); await f.click('[data-k="fx"][data-v="yurakcha"]'); await f.click('#nv [data-a="uslub"]'); await f.click('[data-k="muq"][data-v="0"]'); await f.click('#nv [data-a="yozuv"]'); await f.fill('[data-x="title"]', 'Yangi nom'); await f.press('[data-x="title"]', 'Tab');
  const h1 = await holat(); assert.ok(h1[0] !== h0[0] && h1[1] > 0 && h1[2] === 0 && h1[3] === 'Yangi nom', JSON.stringify(h1)); for (let i = 0; i < 4; i++) await f.click('#un'); assert.deepEqual(await holat(), h0); assert.ok(await f.$eval('#un', e => e.disabled));
  // qoralama: oyna qayta ochilganda sozlama turadi
  await f.click('#nv [data-a="effekt"]'); await f.click('[data-k="fx"][data-v="qor"]'); await p.reload(); f = await (await p.waitForSelector('iframe')).contentFrame(); await f.waitForFunction(() => window.__o, null, { polling: 100 }); assert.ok(await f.evaluate(() => window.__o.P.fx.qor > 0)); await f.click('#un'); assert.ok(!await f.evaluate(() => window.__o.P.fx.qor > 0));
  await f.click('#nv [data-a="vaqt"]');
  const mm = await f.$eval('[data-r="len"]', e => [+e.min, +e.max]), out = [];
  for (const v of [15, 20, 30, 37, 45, 60, 90].filter(v => v >= mm[0] && v <= mm[1])) { const t0 = Date.now(); const T1 = await f.evaluate(v => { const e = document.querySelector('[data-r="len"]'); e.value = v; const a = performance.now(); e.dispatchEvent(new Event('input', { bubbles: true })); return [window.__o.S.T, performance.now() - a]; }, v); out.push([v, +T1[0].toFixed(2), Math.round(T1[1]) + 'ms']); assert.ok(Math.abs(T1[0] - v) < .05, v + ' → ' + T1[0]); }
  assert.ok(out.length >= 2);
  const tart = await f.evaluate(() => { const S = window.__o.S; return S.every((x, i) => x.d > 0 && Math.abs(x.t0 - (i ? S[i - 1].t0 + S[i - 1].d : 0)) < 1e-6); }); assert.ok(tart);
  await f.click('[data-k="beat"]'); for (const v of [25, 41]) { const T1 = await f.evaluate(v => { const e = document.querySelector('[data-r="len"]'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return [+e.max, window.__o.S.T]; }, v); assert.ok(Math.abs(T1[1] - Math.min(v, T1[0])) < .05, 'zarbsiz ' + v + ' → ' + T1); }
  await f.click('[data-k="beat"]'); await f.click('[data-k="spd"][data-v="1"]'); assert.match(await f.$eval('#sb .l', e => e.textContent), /soniya/);
  await f.click('#nv [data-a="uslub"]'); await f.click('.hm[data-a="uslub"]'); assert.ok(await f.$eval('#pg', e => e.classList.contains('on'))); await f.click('#pg [data-a="bor"]');
  assert.deepEqual(err, []); console.log('OK', mm, JSON.stringify(out)); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
