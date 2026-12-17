'use strict';
// Tuzoq videosining birinchi kadri Instagram muqovasi bo'ladi: qora bo'lmasin (qoraytirish asta kiradi, sarlavha darhol ko'rinadi).
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
test('tuzoq videosi birinchi kadri yorug‘', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'tuzoqreel.js'), 'utf8');
  assert.match(s, /if \(TT < 0\.6\) d \*= ease\(TT \/ 0\.6\);/);
  assert.match(s, /const a = 1, l1 = P\.bigN >= 3/);
});
