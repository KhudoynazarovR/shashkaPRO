'use strict';
// Google Search Console tasdiqlash fayli: o'chirilmasin, aks holda sayt tasdig'i yo'qoladi
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
test('Google tasdiqlash fayli joyida va mazmuni to‘g‘ri', () => {
  const f = path.join(__dirname, '..', 'google63314b7fdc302201.html');
  assert.equal(fs.readFileSync(f, 'utf8').trim(), 'google-site-verification: google63314b7fdc302201.html');
});
