'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const s = fs.readFileSync(path.join(__dirname, '..', 'roomclient.js'), 'utf8');
test('room board shrinks to fit above the bottom bar', () => {
  const a = s.indexOf('    function rcFit() {'), b = s.indexOf('    rcFitSoon();', a);
  assert(a > 0 && b > a);
  const f = s.slice(a, b);
  assert(f.includes('elBar.getClientRects().length ? elBar.offsetHeight : 0'), 'fixed bar height is counted');
  assert(f.includes('vh - used - bar - 8'), 'board size uses the free height');
  assert(f.includes('rcMasterActive'), 'master-class layout is left alone');
  assert(f.includes('new ResizeObserver(rcFitSoon)'), 'refits when the draw counter appears');
});
