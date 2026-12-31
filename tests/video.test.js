'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), os = require('os'), fs = require('fs'), { Readable } = require('stream');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'vid-'));
process.env.DATABASE_URL = ''; process.env.DB_FILE = path.join(D, 'p.json'); process.env.VIDEO_DIR = path.join(D, 'v'); process.env.ADMIN_IDS = '77';
const store = require('../store.js'), V = require('../videosrv.js');
store.isReady = () => true;
const users = store.users(); let code = 0, sent = [];
V._t.ff = async a => { if (code === 0) fs.writeFileSync(a[a.length - 1], Buffer.alloc(5000, 1)); return code; };
V._t.tg = async (u, f) => { sent.push([u, fs.statSync(f).size]); return true; };
const call = (m, p, uid, body) => new Promise(ok => {
  const r = Readable.from(body ? [body] : []); r.method = m; r.headers = {}; r.url = p;
  V.http(r, { writeHead(c) { this.c = c; }, end(b) { ok({ c: this.c, b }); }, on() { return this; }, once() { return this; }, emit() {} }, new URL('http://x' + p), { send: (a, c, o) => ok({ c, ...o }), verifyInitData: () => uid ? { id: uid } : null });
});
const up = async (uid, id, n = 2) => { for (let i = 0; i < n; i++) { const r = await call('POST', `/api/video/part?id=${id}&n=${i}`, uid, Buffer.alloc(3000, i)); if (r.c !== 200) return r; } return call('POST', `/api/video/done?id=${id}&t=mp4`, uid); };
test.after(() => setTimeout(() => process.exit(process.exitCode), 100));

test('50 tanga faqat video tayyor bo‘lganda, bir marta yechiladi', async () => {
  users['1'] = { id: '1', name: 'A', diamonds: 120 };
  assert.deepEqual([(await call('GET', '/api/video', 1)).coins, (await call('GET', '/api/video', 1)).price], [120, 50]);
  assert.equal((await up(1, 'aaaaaaaa1')).c, 200); await V._wait();
  let j = await call('GET', '/api/video/job?id=aaaaaaaa1', 1); assert.deepEqual([j.st, j.coins, j.sent, users['1'].diamonds], ['ready', 70, true, 70]);
  assert.equal((await call('POST', '/api/video/done?id=aaaaaaaa1&t=mp4', 1)).c, 200); await V._wait(); assert.equal(users['1'].diamonds, 70);
  assert.match(j.url, /^\/api\/video\/f\/[0-9a-f]{24}\.mp4$/); assert.equal(sent.length, 1);
  assert.equal((await call('GET', '/api/video/job?id=aaaaaaaa1', 2)).c, 404);   // birovning videosi
});
test('xato bo‘lsa va tanga yetmasa — yechilmaydi', async () => {
  users['3'] = { id: '3', name: 'B', diamonds: 60 }; code = 1;
  await up(3, 'bbbbbbbb1'); await V._wait(); let j = await call('GET', '/api/video/job?id=bbbbbbbb1', 3); assert.deepEqual([j.st, j.err, users['3'].diamonds], ['error', 'failed', 60]); code = 0;
  users['4'] = { id: '4', name: 'C', diamonds: 49 }; assert.equal((await up(4, 'cccccccc1')).c, 402); assert.equal(users['4'].diamonds, 49);
  await up(3, 'bbbbbbbb2'); users['3'].diamonds = 60; await V._wait(); assert.equal(users['3'].diamonds >= 10, true);
});
test('admin bepul; tartibsiz bo‘lak, yomon nom, kirmagan odam rad etiladi; qayta kelgan bo‘lak ikki yozilmaydi', async () => {
  users['77'] = { id: '77', name: 'Adm', diamonds: 0 }; await up(77, 'dddddddd1'); await V._wait(); assert.equal((await call('GET', '/api/video/job?id=dddddddd1', 77)).st, 'ready');
  users['5'] = { id: '5', name: 'E', diamonds: 500 };
  assert.equal((await call('POST', '/api/video/part?id=eeeeeeee1&n=1', 5, Buffer.alloc(9))).c, 409);
  await call('POST', '/api/video/part?id=eeeeeeee1&n=0', 5, Buffer.alloc(3000)); assert.equal((await call('POST', '/api/video/part?id=eeeeeeee1&n=0', 5, Buffer.alloc(3000))).n, 1);
  assert.equal(fs.statSync(path.join(V.DIR, '5_eeeeeeee1.part')).size, 3000);
  assert.equal((await call('POST', '/api/video/part?id=../../x&n=0', 5, Buffer.alloc(9))).c, 400); assert.equal((await call('GET', '/api/video', 0)).c, 401);
});
test('musiqa: faqat CC0 va CC BY, ichki manzil ochilmaydi', async () => {
  const id = n => '00000000-0000-0000-0000-00000000000' + n; let asked = '';
  V._t.fetch = async u => { asked = u; if (/openverse/.test(u)) return { ok: true, json: async () => ({ page_count: 3, results: [{ id: id(1), title: 'Epic', creator: 'Ali', url: 'https://cdn.x.org/1.mp3', license: 'by', duration: 90000 }, { id: id(2), title: 'N', url: 'https://cdn.x.org/2.mp3', license: 'by-nc' }, { id: id(3), title: 'L', url: 'https://127.0.0.1/3.mp3', license: 'cc0' }] }) }; return { ok: true, headers: { get: () => '4' }, body: Readable.from([Buffer.from('abcd')]) }; };
  const r = await call('GET', '/api/video/music?q=epic', 5); assert.deepEqual(r.list.map(x => [x.n, x.by, x.s]), [['Epic', true, 90], ['L', false, 0]]); assert.match(asked, /license=cc0%2Cby/); assert.equal(r.list[0].url, undefined);
  assert.equal((await call('GET', '/api/video/mp3?k=' + id(1), 5)).b.toString(), 'abcd'); assert.equal((await call('GET', '/api/video/mp3?k=' + id(3), 5)).c, 404); assert.equal((await call('GET', '/api/video/mp3?k=' + id(2), 5)).c, 404);
});
// serverda chizish
const mkP = require('./videopartiya.cjs'), vaz = (o = {}, x = {}) => { const v = mkP(20, 7); return Buffer.from(JSON.stringify({ P: mkP.P(v, o), vd: v, mb: 12, ...x })); };
test('server chizadi: tanga tayyor bo‘lganda bir marta, botga boradi, takror so‘rov yangi video ochmaydi', async () => {
  V._t.bor = true; let n = 0; V._t.chiz = async (j, spec, out) => { n++; assert.ok(JSON.parse(fs.readFileSync(spec)).vd.moves.length > 10); fs.writeFileSync(out, Buffer.alloc(4000, 1)); return true; };
  users['11'] = { id: '11', name: 'S', diamonds: 60 }; sent = [];
  assert.equal((await call('GET', '/api/video', 11)).server, true);
  assert.equal((await call('POST', '/api/video/chiz?id=srvaaaaa1', 11, vaz())).c, 200); await call('POST', '/api/video/chiz?id=srvaaaaa1', 11, vaz()); await V._wait();
  const j = await call('GET', '/api/video/job?id=srvaaaaa1', 11); assert.deepEqual([j.st, j.coins, j.sent, n, sent.length, users['11'].diamonds], ['ready', 10, true, 1, 1, 10]);
  assert.equal((await call('POST', '/api/video/chiz?id=srvaaaaa2', 11, vaz())).c, 402); assert.equal(fs.readdirSync(V.DIR).filter(f => /ish|json|kuy/.test(f)).length, 0);
});
test('server chizolmasa: tanga yechilmaydi va odamga xabar boradi; buzuq sozlama rad etiladi; kutubxona yo‘q bo‘lsa telefon yo‘li', async () => {
  const xb = []; V._t.xabar = async (u, t) => xb.push([u, t]); V._t.chiz = async () => false; users['12'] = { id: '12', name: 'T', diamonds: 90 };
  await call('POST', '/api/video/chiz?id=srvbbbbb1', 12, vaz()); await V._wait(); assert.equal((await call('GET', '/api/video/job?id=srvbbbbb1', 12)).st, 'error'); assert.equal(users['12'].diamonds, 90); assert.equal(xb.length, 1); assert.match(xb[0][1], /yechilmadi/);
  for (const b of ['{', '{}', '{"P":{},"vd":{"moves":[{"f":[9,9],"p":[[1,1]],"c":[]}]}}']) assert.equal((await call('POST', '/api/video/chiz?id=srvbbbbb2', 12, Buffer.from(b))).c, 400);
  assert.equal((await call('POST', '/api/video/chiz?id=srvbbbbb3', 12, vaz({ range: [0, 999] }))).c, 400);
  V._t.bor = false; assert.equal((await call('POST', '/api/video/chiz?id=srvbbbbb4', 12, vaz())).c, 501); V._t.bor = true;
});
test('server qayta yonsa: tugallanmagan video davom etadi, tangasi yechilgani ikkinchi marta yechilmaydi', async () => {
  users['13'] = { id: '13', name: 'U', diamonds: 70 }; users['14'] = { id: '14', name: 'V', diamonds: 70 }; sent = []; V._t.chiz = async (j, s, out) => { fs.writeFileSync(out, Buffer.alloc(4000, 1)); return true; };
  fs.writeFileSync(path.join(V.DIR, '13_srvccccc1.ish'), JSON.stringify({ J: V.vazifa(JSON.parse(vaz())) }));
  const tok = 'ab'.repeat(12); fs.writeFileSync(path.join(V.DIR, tok + '.mp4'), Buffer.alloc(4000, 1)); fs.writeFileSync(path.join(V.DIR, '14_srvccccc2.ish'), JSON.stringify({ tayyor: tok }));
  V.tikla(); await V._wait(); assert.deepEqual([users['13'].diamonds, users['14'].diamonds, sent.length], [20, 70, 2]); assert.equal(fs.readdirSync(V.DIR).filter(f => /ish$/.test(f)).length, 0);
});
test('haqiqiy chizish: MP4, o‘lchami va uzunligi to‘g‘ri, ovozi bor', async t => {
  const cp = require('child_process'); let ok = cp.spawnSync('ffmpeg', ['-version']).status === 0; try { require(process.env.CANVAS_PATH || '@napi-rs/canvas'); } catch (e) { ok = false; } if (!ok) return t.skip('kutubxona yoki ffmpeg yo‘q');
  const v = mkP(6, 7), out = path.join(D, 'x.mp4'), J = V.vazifa(JSON.parse(JSON.stringify({ P: mkP.P(v, { style: 45, mus: 0, outro: 0, len: 0, lay: [{ e: '1f339', x: .5, y: .3, z: 1, a: 0, b: 999, an: 1, r: 0, s: '' }] }), vd: v, mb: 5 })));
  const r = await require('../videochiz.js').chiz(J, out, 'ffmpeg'); const s = cp.spawnSync('ffmpeg', ['-i', out]).stderr.toString();
  assert.match(s, /720x1280/); assert.match(s, /Audio: aac/); const m = /Duration: 00:00:(\d+\.\d+)/.exec(s); assert.ok(Math.abs(Number(m[1]) - r.T) < .3, m[1] + ' / ' + r.T);
});
test('partiya: bosqichma-bosqich urish bitta yurishga birlashadi, damka va ismlar', () => {
  const vm = require('vm'), doc = { getElementById: () => null, createElement: () => ({ style: {} }), body: { appendChild() {} } }, w = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../videoview.js'), 'utf8'), { window: w, document: doc, alert: () => { w.al = 1; }, Telegram: undefined });
  const b = Array(32).fill('.'), at = (r, c) => r * 4 + (c >> 1); b[at(4, 1)] = 'w'; b[at(3, 2)] = 'b'; b[at(1, 2)] = 'b';
  w.spVideo({ white: '⚪ 🟢 Ali 1500  (siz)', black: 'Vali', winner: 'white', start: b.join(''), moves: [{ from: { r: 4, c: 1 }, to: { r: 2, c: 3 }, captures: [{ r: 3, c: 2 }] }, { from: { r: 2, c: 3 }, to: { r: 0, c: 1 }, captures: [{ r: 1, c: 2 }] }] });
  const v = w.__spVid; assert.equal(v.moves.length, 1); assert.equal(JSON.stringify([v.moves[0].t, v.moves[0].k, v.moves[0].c.length, v.w, v.we, v.win]), JSON.stringify(['b4:d6:b8', 1, 2, 'Ali', '1500', 'w']));
});
