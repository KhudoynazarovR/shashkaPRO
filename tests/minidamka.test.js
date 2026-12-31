'use strict';
// Kichik doskada damka belgisi donaning o'zida bo'lishi shart: bosh sahifa uslubi (navbar.js) ::after ni o'chiradi.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'idfpick.js'), 'utf8');
test('kichik doska: damka oddiy donadan farq qiladi, ::after ishlatilmaydi', () => {
  let css = ''; const el = () => ({ set textContent(v) { css = v; }, set src(v) { this.onload(); } }), window = {};
  vm.runInNewContext(src, { window, document: { getElementById: () => null, createElement: el, head: { appendChild() {} } }, Image: function () { return el(); }, encodeURIComponent });
  assert.ok(!/\.spMb[^{]*:after/.test(css) || !css); const bd = '3' + '0'.repeat(62) + '4';
  const h = window.spMiniBd(bd); assert.match(h, /class="p3"/); assert.match(h, /class="p4"/); assert.match(css, /\.spMb \.p3\{background:radial-gradient/); assert.match(css, /grid-template-rows:repeat\(8/);
  window.spEqId = 'sp-atlas'; assert.match(window.spMiniBd(bd), /class="p3 im" style="background-image:url\('\/api\/shop\/img\?id=sp-atlas&amp;k=wk'\)"/);
});
test('damka belgisi CSS da to‘g‘ri yozilgan («u265» harflari chiqmaydi)', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'appmain.js'), 'utf8'); assert.ok(!/content:\\?'\\\\u265/.test(s)); assert.match(s, /\.pc\.k::after\{content:\\?'\\\\265B/);
});
