'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const s = ['roomclient.js', 'rcui.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');   // uslublar rcui.js da
test('room board shrinks to fit above the bottom bar', () => {
  const a = s.indexOf('    function rcFit() {'), b = s.indexOf('    rcFitSoon();', a);
  assert(a > 0 && b > a);
  const f = s.slice(a, b);
  assert(f.includes('elBar.getClientRects().length ? elBar.offsetHeight : 0'), 'fixed bar height is counted');
  assert(f.includes('vh - used - bar - 8'), 'board size uses the free height');
  assert(f.includes('if (joy < full && !two) { ix(true); joy = bor(); }') && s.includes('#rcBar.rcIx'), 'short screens compact the cards and buttons before shrinking the board');
  assert(f.includes('rcMasterActive'), 'master-class layout is left alone');
  assert(f.includes('new ResizeObserver(rcFitSoon)'), 'refits when the draw counter appears');
});
test('player draw counter and spectator count share one row that is counted in the board size', () => {
  const a = s.indexOf('    function rcFit() {'), f = s.slice(a, s.indexOf('    rcFitSoon();', a));
  assert(f.includes('"spSH", "spDG", "rcStatus", "rcDrawInfo", "spPC", "rcTc"'), 'spectator header, Dragon card and the shared row are counted');
  assert(f.includes('el.parentNode !== root'), 'the counter inside the row is not counted twice');
  assert(s.includes('pc.insertBefore(elDrawInfo, pc.firstChild)'), 'counter moves into the row');
  assert(s.includes('if (pc.contains(elDrawInfo)) root.insertBefore(elDrawInfo, pc); pc.remove();'), 'counter survives the row removal');
  assert(s.includes('#rcStatus:empty:not(.zalOn){display:none}'), 'empty status row takes no space');
});
