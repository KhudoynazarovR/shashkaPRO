'use strict';
// Kirish tezligi: yangilanishda faqat o'zgargan skript qayta yuklanadi; turnir skriptlari bosh sahifani kutadi; avtomatik tozalash serverni to'xtatmaydi
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), zlib = require('node:zlib');
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('keyin yuklanadigan skriptlarga mazmun xeshi beriladi, server fayllari ro‘yxatga tushmaydi', () => {
  const s = src('server.js'), cut = (a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
  const code = cut('const BLOCKED = new Set([', 'const VER =') + cut('const _fh = new Map();', 'function sendSmart(') + '\n({ o: lazyHashes(), B: BLOCKED })';
  const { o, B } = vm.runInNewContext(code, { fs, path, __dirname: path.join(__dirname, '..'), _cr: require('node:crypto'), require, process, console });
  for (const f of ['tarena.js', 'turko.js', 'jamoa.js', 'tlist.js', 'tform.js', 'daraxt.js', 'i18n-ru.js']) assert.match(o[f] || '', /^[0-9a-f]{10}$/, f);
  for (const f of Object.keys(o)) assert(!B.has(f), f); assert(!o['server.js'] && !o['store.js'] && !o['lobby.js']);
});
test('turnir skriptlari bosh sahifa tayyor bo‘lgach, havola bilan kirilsa darhol yuklanadi', () => {
  const s = src('lobbyclient.js'), i = s.indexOf(';(function(){var L=["tarena.js'), code = s.slice(i, s.indexOf('})();', i) + 5);
  const run = href => { const got = []; let tick; const w = {}; vm.runInNewContext(code, { window: w, location: { href }, document: { readyState: 'loading', addEventListener() {}, removeEventListener() {}, createElement: () => ({}), head: { appendChild: x => got.push(x.src) } }, setInterval: f => { tick = f; return 1; }, clearInterval() {} }); return { got, w, tick }; };
  const a = run('https://x/'); assert.equal(a.got.length, 0); a.tick(); assert.equal(a.got.length, 0); a.w.__spHomeLayoutReady = true; a.tick(); a.tick(); assert.equal(a.got.length, 5);
  assert.equal(run('https://x/?tgWebAppStartParam=klub_1').got.length, 5); assert.equal(run('https://x/?room=abc').got.length, 5);
});
test('skript kuchli siqilgan nusxaga almashadi, mazmuni o‘zgarmaydi', async () => {
  const real = setTimeout; let P; global.setTimeout = (f, ms) => real(f, Math.min(ms, 5)); try { const C = new Map(), c = require('../perfcontrol').createCompressor(C), inp = Buffer.from(src('homex.js')); const a = await c('js-x', 'br', inp); for (let i = 0; i < 100 && C.get('br:js-x').length >= a.length; i++) await new Promise(r => real(r, 50)); P = C.get('br:js-x'); assert(P.length < a.length); assert.deepEqual(zlib.brotliDecompressSync(P), inp); } finally { global.setTimeout = real; }
});
test('avtomatik xotira tozalash majburiy gc chaqirmaydi, eski 4096 chegarasi katta serverda ishlatilmaydi', () => {
  const s = src('memguard.js'); assert(s.includes('await cleanReport(true)')); assert(s.includes('if (GC && !gcsiz)'));
  const line = s.match(/const AUTO_MB = .*?;/)[0], f = (env, LIMIT_MB) => new Function('process', 'LIMIT_MB', line + 'return AUTO_MB')({ env }, LIMIT_MB);
  assert.equal(f({ MEM_AUTO_MB: '4096' }, 11960), 8372); assert.equal(f({ MEM_AUTO_MB: '4096' }, 4200), 4096); assert.equal(f({}, 1000), 900);
});
