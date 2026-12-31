// «Video yaratish»: server chizadi, oyna yopilsa ham video botga boradi. Ishga tushirish: node tests/videoserver.browser.cjs (kerak: playwright, ffmpeg, @napi-rs/canvas)
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert/strict'), { chromium } = require('playwright');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'vsb-')); process.env.DATABASE_URL = ''; process.env.DB_FILE = path.join(D, 'p.json'); process.env.VIDEO_DIR = path.join(D, 'v'); process.env.FFMPEG_PATH = process.env.FFMPEG_PATH || 'ffmpeg';
const store = require('../store.js'), V = require('../videosrv.js'), mk = require('./videopartiya.cjs'); store.isReady = () => true; const U = store.users(); U['5'] = { id: '5', name: 'A', diamonds: 100 };
const sent = []; V._t.bor = true; V._t.tg = async (u, f) => { sent.push([u, fs.statSync(f).size, Date.now()]); fs.copyFileSync(f, path.join(D, 'bot.mp4')); return true; };
const R = path.join(__dirname, '../public'), T = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg' };
const vd = mk(24, 10); vd.init = 'x';
(async () => {
  const srv = http.createServer((q, r) => {
    const url = new URL(q.url, 'http://x'), f = path.join(R, decodeURIComponent(url.pathname)), send = (a, c, o) => { a.writeHead(c, { 'content-type': 'application/json' }); a.end(JSON.stringify(o)); };
    if (url.pathname === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(`<script>window.__spVid=${JSON.stringify(vd)}</script><style>*{margin:0}</style><iframe src="/video/video.html" style="width:100vw;height:100vh;border:0"></iframe>`);
    if (url.pathname.startsWith('/api/video')) return V.http(q, r, url, { send, verifyInitData: () => ({ id: 5 }) });
    if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(r, 404, {});
    r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0); await new Promise(o => srv.once('listening', o)); process.env.PORT = srv.address().port;
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 700 } }), err = [], A = process.env.ARTIFACT_DIR; p.on('pageerror', e => err.push(e.message));
  await p.route(/fonts\.g/, r => r.abort()); await p.goto(`http://127.0.0.1:${process.env.PORT}/`); const f = await (await p.waitForSelector('iframe')).contentFrame(); await f.waitForFunction(() => window.__o && window.__o.B === 100, null, { polling: 100 });
  const [ch] = await Promise.all([p.waitForEvent('filechooser'), f.click('[data-k="muqr"]')]); await ch.setFiles(path.join(R, 'video/malika_bot.jpg')); await f.waitForFunction(() => window.__o.P.muq === 2, null, { polling: 50 }); if (A) { await p.waitForTimeout(300); await p.screenshot({ path: A + '/4-muqova.png' }); }
  await f.click('#ol'); await f.click('[data-a="ha"]'); const t0 = Date.now();
  await f.waitForFunction(() => /yopsangiz ham bo‘ladi/.test(document.querySelector('#db').textContent), null, { polling: 50 }); const yub = Date.now() - t0;
  await f.waitForFunction(() => /[1-9]\d*%/.test(document.querySelector('#yh').textContent), null, { polling: 100, timeout: 60000 }); if (A) await p.screenshot({ path: A + '/3-navbat.png' });
  assert.equal(sent.length, 0); await p.goto('about:blank'); await V._wait();   // oyna yopildi
  assert.equal(sent.length, 1); assert.equal(U['5'].diamonds, 50); assert.ok(sent[0][1] > 1e5); assert.deepEqual(err, []);
  console.log('OK: oynani yopishgacha', yub + ' ms, botga', ((sent[0][2] - t0) / 1000).toFixed(1) + ' s da bordi,', (sent[0][1] / 1048576).toFixed(1), 'MB'); await b.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
