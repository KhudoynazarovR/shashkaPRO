// «Video yaratish» oynasi: hamma bo'lim bosh qatorda, bitta bosishda ochiladi; uzunlik sekundda. Ishga tushirish: node tests/videooyna.browser.cjs
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict'), { chromium } = require('playwright');
const R = path.join(__dirname, '../public'), T = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg' };
const M0 = 44;
// tinch, qonuniy bo'lishi shart emas: oyna yurishlarni tekshirmaydi, faqat ko'rsatadi
const M = []; for (let i = 0; i < M0; i++) { const w = i % 2 === 0, k = Math.floor(i / 2) % 2, a = w ? [5, 2] : [2, 1], b = w ? [4, 3] : [3, 0], f = k ? b : a, t = k ? a : b, s = q => 'abcdefgh'[q[1]] + (8 - q[0]); M.push({ f, p: [t], c: [], k: 0, t: s(f) + '-' + s(t), ts: s(f) + '-' + s(t) }); }
(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(R, u); if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(`<script>window.__spVid=${JSON.stringify({ start: '', moves: M, w: 'Ali', b: 'Vali', we: '1500', be: '1600', win: 'w', init: '' })}</script><style>*{margin:0}</style><iframe src="/video/video.html" style="width:100vw;height:100vh;border:0"></iframe>`); if (u === '/api/video') return r.end('{"coins":120,"price":50}'); if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end('{}'); r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  await new Promise(o => srv.once('listening', o));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 700 }, hasTouch: true }), err = []; p.on('pageerror', e => { err.push(e.message); console.error(e.stack); });
  const S = process.env.ARTIFACT_DIR; await p.route(/fonts\.g/, r => r.abort()); await p.goto(`http://127.0.0.1:${srv.address().port}/`); const f = await (await p.waitForSelector('iframe')).contentFrame(); await f.waitForFunction(() => window.__o, null, { polling: 100 }); await p.waitForTimeout(800);
  if (S) await p.screenshot({ path: S + '/1-bosh.png' });
  const ids = await f.$$eval('.four button', e => e.map(x => x.dataset.a)); assert.equal(ids.length, 12);
  for (const a of ids.slice(1)) { await f.click(`.four [data-a="${a}"]`); assert.equal(await f.$eval('#st .on', e => e.dataset.a), a); assert.ok(await f.$eval('#sb', e => e.textContent.trim().length > 5), a); assert.ok(await f.$eval('#st .on', e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), a + ' ko‘rinmayapti'); await f.click('#sh [data-a="bor"]'); }
  await f.click('.four [data-a="musiqa"]'); await f.click('#st [data-a="tez"]'); if (S) await p.screenshot({ path: S + '/2-tezlik.png' });   // orqaga qaytmasdan
  const mm = await f.$eval('[data-r="len"]', e => [+e.min, +e.max]), out = [];
  for (const v of [15, 20, 30, 37, 45, 60, 90].filter(v => v >= mm[0] && v <= mm[1])) { const t0 = Date.now(); const T1 = await f.evaluate(v => { const e = document.querySelector('[data-r="len"]'); e.value = v; const a = performance.now(); e.dispatchEvent(new Event('input', { bubbles: true })); return [window.__o.S.T, performance.now() - a]; }, v); out.push([v, +T1[0].toFixed(2), Math.round(T1[1]) + 'ms']); assert.ok(Math.abs(T1[0] - v) < .05, v + ' → ' + T1[0]); }
  assert.ok(out.length >= 2);
  const tart = await f.evaluate(() => { const S = window.__o.S; return S.every((x, i) => x.d > 0 && Math.abs(x.t0 - (i ? S[i - 1].t0 + S[i - 1].d : 0)) < 1e-6); }); assert.ok(tart);
  await f.click('[data-k="beat"]'); for (const v of [25, 41]) { const T1 = await f.evaluate(v => { const e = document.querySelector('[data-r="len"]'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return [+e.max, window.__o.S.T]; }, v); assert.ok(Math.abs(T1[1] - Math.min(v, T1[0])) < .05, 'zarbsiz ' + v + ' → ' + T1); }
  await f.click('[data-k="beat"]'); await f.click('[data-k="spd"][data-v="1"]'); assert.match(await f.$eval('#sb .l', e => e.textContent), /\d+ soniya/);
  await f.click('#st [data-a="uslub"]'); assert.ok(await f.$eval('#pg', e => e.classList.contains('on'))); await f.click('#pg [data-a="bor"]');
  assert.deepEqual(err, []); console.log('OK', mm, JSON.stringify(out)); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
