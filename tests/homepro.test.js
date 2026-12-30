'use strict';
// Yangi bosh sahifa (homepro.js) va standart fon (fonseed.js)
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8');

test('homepro.js homex.js dan oldin ulanadi va draw() uni chaqiradi', () => {
  const s = rd('server.js'); assert(s.indexOf('src="/homepro.js"') > 0 && s.indexOf('src="/homepro.js"') < s.indexOf('src="/homex.js"'));
  assert.match(rd('homex.js'), /window\.spHomePro\(\)/); assert.match(s, /"\.woff": "font\/woff"/);
});
test('uslub qoidalarida qavslar juft: bittasi ortiqcha bo‘lsa keyingi qoida ishlamay qoladi', () => {
  const src = rd('homepro.js'), css = {}; const el = () => ({ style: {}, set textContent(v) { css[this.id] = v; } });
  const doc = { createElement: el, head: { appendChild() {} }, documentElement: { getAttribute: () => 'dark' }, getElementById: () => null, querySelectorAll: () => [] };
  new Function('window', 'document', 'setInterval', src)({}, doc, () => 0);
  for (const line of css.hpCss.split('\n')) { let d = 0; for (const c of line) { if (c === '{') d++; if (c === '}') d--; assert(d >= 0, line.slice(0, 120)); } assert.equal(d, 0, line.slice(0, 120)); }
  assert.match(css.hpVars, /--hpC:/);
});
test('24 ta daraja rasmi va boshqa rasmlar bor', () => {
  for (let i = 1; i <= 24; i++) assert(fs.statSync(path.join(R, 'public/img/bosh/m' + i + '.webp')).size < 60000, 'm' + i);
  for (const f of ['belgi', 'dragon', 'mini']) assert(fs.existsSync(path.join(R, 'public/img/bosh', f + '.webp')), f);
});
test('fon va doska alohida qatorda: bosilganda faqat bittasi o‘zgaradi', () => {
  const V = rd('fonview.js'), A = rd('skin.js'), HB = eval(V.match(/HB = (\[[^\]]+\])/)[1]), HF = eval(V.match(/HF = (\[[^\]]+\])/)[1]);
  for (const b of HB) assert(A.includes('Yog‘och') && (A.includes('"' + b + '"') || A.includes("'" + b + "'")), b);
  for (const f of HF.filter(f => f !== 'e')) assert(fs.existsSync(path.join(R, 'public/fon', f + '.webp')), f);
  assert.match(V, /use\(null, \+t\.getAttribute\('data-b'\)\)/);
});
test('standart fon bir marta almashadi, admin keyin o‘zgartirsa qayta bosilmaydi', () => {
  const { seed } = require('../fonseed'), db = { platformTheme: 'e' };
  assert.equal(seed(db), true); assert.equal(db.platformTheme, 'f18'); assert.equal(db.fonSeed18.old, 'e');
  db.platformTheme = 'w'; assert.equal(seed(db), false); assert.equal(db.platformTheme, 'w');
});
test('Samarqand hammaga bir marta standart bo‘ladi, kartada birinchi turadi, karta yopilmaydi', () => {
  const { samarqand } = require('../fonseed'), db = { platformTheme: 'f18' };
  assert.equal(samarqand(db), true); assert.equal(db.platformTheme, 'e'); assert.equal(db.fonSeedE.old, 'f18'); db.platformTheme = 'w'; assert.equal(samarqand(db), false); assert.equal(db.platformTheme, 'w');
  const V = rd('fonview.js'); assert.match(V, /HF = \['e',/); assert(!/spFvX|data-a="x"/.test(V));
});
test('onlayn ro‘yxatda botlar yo‘q va hammasi ochiq', () => { const L = rd('lobbyclient.js'); assert.match(L, /!isBotUid\(p\.uid\) &&/); assert(!L.includes('lbmore')); });
