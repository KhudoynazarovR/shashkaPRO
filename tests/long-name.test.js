'use strict';
// Onlayn ro'yxat: uzun (bo'shliqsiz) ism qatordan chiqib, sahifani yonga surmaydi — 2 qatorga sig'adi, ortig'i yashirinadi.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

test('lbinf qisqaradi, ism 2 qator bilan cheklangan', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'lobbyclient.js'), 'utf8');
  assert.match(s, /\.lbinf\{flex:1;min-width:0\}/);
  assert.match(s, /\.lbinf b\{[^}]*-webkit-line-clamp:2[^}]*overflow-wrap:anywhere/);
  assert.doesNotMatch(s, /\.lbinf\{flex:1\}/);
});
