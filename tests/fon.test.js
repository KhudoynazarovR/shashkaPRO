'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), os = require('os'), fs = require('fs'), vm = require('node:vm');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'fon-')); process.env.DATABASE_URL = ''; process.env.DB_FILE = path.join(TMP, 'p.json'); process.env.FON_DIR = path.join(TMP, 'fon');
const store = require('../store.js'), FN = require('../fon.js'), root = path.join(__dirname, '..'), src = f => fs.readFileSync(path.join(root, f), 'utf8'); store.isReady = () => true;
test.after(() => setTimeout(() => process.exit(process.exitCode), 100));
const call = (id, method, p, body) => new Promise(ok => { const res = { writeHead: (c, h) => { res.c = c; res.h = h; }, end: b => ok([res.c, b, res.h]) }; FN.http({ method, headers: {} }, res, new URL('http://x' + p), { send: (r, c, o) => ok([c, o]), readBody: (q, m, cb) => cb(body), verifyInitData: () => id ? { id } : null }); });
const jpg = n => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(n)]).toString('base64');
test('fon hisobga saqlanadi; o‘z rasmini faqat egasi oladi', async () => {
  store.users()['5001'] = { id: '5001' }; store.users()['5002'] = { id: '5002' };
  assert.equal((await call('', 'GET', '/api/fon'))[0], 401); assert.deepEqual((await call('5001', 'GET', '/api/fon'))[1], { k: '', b: null, a: null, img: false });
  assert.equal((await call('5001', 'POST', '/api/fon', { k: 'own', b: 14, a: [1, 2, 3], img: jpg(500) }))[0], 200); assert.deepEqual((await call('5001', 'GET', '/api/fon'))[1], { k: 'own', b: 14, a: [1, 2, 3], img: true });
  const r = await call('5001', 'GET', '/api/fon/img'); assert.equal(r[0], 200); assert.equal(r[1].length, 503); assert.match(r[2]['Cache-Control'], /private/); assert.equal((await call('5002', 'GET', '/api/fon/img'))[0], 404);
});
test('noto‘g‘ri qiymat, katta yoki JPEG bo‘lmagan rasm rad etiladi, kunlik chegara bor', async () => {
  for (const b of [{ k: '../x' }, { k: 'f' }, { b: 1.5 }, { b: 500 }, { a: [1, 2] }, { a: [1, 2, 999] }, { img: jpg(FN.MAX) }, { img: Buffer.alloc(500).toString('base64') }, { img: '<svg>' }, { img: 5 }]) assert.equal((await call('5002', 'POST', '/api/fon', b))[0], 400, JSON.stringify(b).slice(0, 40));
  assert.equal(store.users()['5002'].fon, undefined); let n = 0; for (let i = 0; i < FN.DAY + 3; i++) if ((await call('5002', 'POST', '/api/fon', { img: jpg(200) }))[0] === 200) n++; assert.equal(n, FN.DAY);
});
function theme(init) {
  const data = { ...init }, styles = {}, attrs = {}, window = { addEventListener() {} }, document = { documentElement: { setAttribute(k, v) { attrs[k] = v; } }, head: { appendChild(n) { styles[n.id] = n; n.parentNode = this; } }, createElement: () => ({}), addEventListener() {}, querySelectorAll: () => [], body: { nodeType: 1, tagName: 'BODY', hasAttribute: () => true, getElementsByTagName: () => [] } };
  vm.runInNewContext(src('theme.js'), { window, document, localStorage: { getItem: k => data[k] || null, setItem(k, v) { data[k] = String(v); } }, MutationObserver: class { observe() {} disconnect() {} }, setTimeout() {}, setInterval() {} });
  return { data, window, attrs, css: () => styles.spThemeCss.textContent };
}
const lum = a => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(a[0]) + .7152 * f(a[1]) + .0722 * f(a[2]); }, cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
test('29 ta fon: rasmlari bor, karta ustidagi yozuv va sarlavhalar o‘qiladi (4,5 dan yuqori)', () => {
  const h = theme({}), F = h.window.spFon; assert.equal(F.n, 29); let min = 99;
  for (let i = 0; i < F.n; i++) {
    const t = F.T['f' + i], p = t.p, n = k => p[k].split(',').map(Number); assert(fs.existsSync(path.join(root, 'public', t.src)) && fs.existsSync(path.join(root, 'public', t.th)), t.name);
    const card = n('card').map((v, j) => v * .9 + t.avg[j] * .1), bg = t.avg.map(v => v * (1 - p.dim)), title = p.lt ? n('ink') : [255, 255, 255];
    for (const v of [cr(n('ink'), card), cr(n('mute'), card), cr(n('acc'), card), cr(title, bg), cr(n('ink'), n('sub'))]) { min = Math.min(min, v); assert(v >= 4.5, t.name + ' ' + v.toFixed(2)); }
  }
  console.log('eng past farq', min.toFixed(1));
});
test('yorug‘ fonda to‘q yozuv, to‘q fonda och; oldingi mavzular o‘zgarmagan, admin fonni tanlaydigan ro‘yxat o‘sha', () => {
  const h = theme({}), before = h.css(); h.window.spThemeSet('f13'); assert.equal(h.attrs['data-classic-mode'], 'light'); assert.match(h.css(), /fon\/f13\.webp/); assert.equal(theme(h.data).attrs['data-classic-mode'], 'light');
  h.window.spThemeSet('f14'); assert.equal(h.attrs['data-classic-mode'], 'dark'); h.window.spThemeSet('w'); assert.equal(h.css(), before);
  h.window.spThemeSet('own'); assert.equal(h.data.spTheme, 'w'); assert.equal(h.window.spFon.own('javascript:1', [1, 2, 3]), false); assert.equal(h.window.spFon.own('data:image/jpeg;base64,AAAA', [240, 240, 240]), true); h.window.spThemeSet('own'); assert.equal(h.attrs['data-classic-mode'], 'light');
});
test('doska ro‘yxatlari skin.js va rcui.js da bir xil tartibda, teksturalar bor', () => {
  const list = s => { const a = s.indexOf('BOARDS = [') + 9; return vm.runInNewContext(s.slice(a, s.indexOf('\n  ];', a) + 4)); }, A = list(src('skin.js')), B = list(src('rcui.js'));
  assert.equal(JSON.stringify(A.map(b => b.slice(0, 4))), JSON.stringify(B.map(b => b.slice(0, 4)))); assert.equal(A.length, 28);
  for (const b of A.slice(12)) for (const u of [b[1], b[2]]) assert(fs.existsSync(path.join(root, 'public', u.match(/url\((.*?)\)/)[1])));
  const V = src('fonview.js'), S = eval(V.match(/var SETS = (\[\[[\s\S]*?\]\]);/)[1]); for (const s of S) assert(A.slice(12).some(b => b[0] === s[1]), s[1]);
});
test('o‘yin oynasida «O‘z rasmim» foni bepul: tanga yechilmaydi, boshqa fonlar narxi o‘zgarmagan', async () => {
  const crypto = require('crypto'), old = process.env.BOT_TOKEN; process.env.BOT_TOKEN = '1:sinov'; const EC = require('../economy.js');
  const q = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id: 5003, first_name: 'A' }) }, key = crypto.createHmac('sha256', 'WebAppData').update('1:sinov').digest();
  const init = new URLSearchParams({ ...q, hash: crypto.createHmac('sha256', key).update(Object.keys(q).sort().map(k => k + '=' + q[k]).join('\n')).digest('hex') }).toString();
  store.users()['5003'] = { id: '5003', name: 'A', diamonds: 400 };
  const ask = (method, p, body) => new Promise(ok => { const { Readable } = require('stream'), rq = Readable.from(body ? [JSON.stringify(body)] : []); rq.method = method; rq.url = p; rq.headers = { 'x-init-data': init }; const rs = { headersSent: false, setHeader() {}, writeHead(c) { this.c = c; }, end(b) { ok([this.c, JSON.parse(String(b))]); } }; rq._spRes = rs; EC.handle(rq, rs, new URL('http://x' + p)); });
  try {
    assert.equal((await ask('GET', '/api/bg'))[1].self, true); assert.equal((await ask('POST', '/api/bg/buy', { k: 'self' }))[1].ok, true); assert.equal(store.users()['5003'].diamonds, 400);
    assert.equal((await ask('POST', '/api/bg/buy', { k: 'n' }))[1].coins, 250); assert(!/500/.test(src('rcui.js').match(/data-bg="self"[\s\S]{0,700}/)[0].split('</div></div>')[0]));
  } finally { if (old === undefined) delete process.env.BOT_TOKEN; else process.env.BOT_TOKEN = old; }
});
