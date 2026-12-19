'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'lobby.js'), 'utf8');
function setup() {
  const start = source.indexOf('  const tourPublishErrors = new WeakMap();');
  const end = source.indexOf('  function sharedParts()', start);
  assert(start >= 0 && end > start);
  const logs = [];
  const safe = new Function('console', source.slice(start, end) + '\nreturn safePublicTours;')({error: (...args) => logs.push(args)});
  return {safe, logs};
}
test('bad tournament does not block valid live or archived snapshots', () => {
  const {safe, logs} = setup();
  const good = {id: 'a'}, bad = {id: 'b'}, circular = {id: 'c'}, other = {id: 'd'};
  const loop = {}; loop.self = loop;
  const publish = t => { if (t === bad) throw Error('broken'); if (t === circular) return loop; return {id: t.id}; };
  assert.deepEqual(JSON.parse('[' + safe([good, bad, circular, other], publish).join(',') + ']'), [{id:'a'}, {id:'d'}]);
  assert.equal(logs.length, 2);
  assert.equal(logs[0][1], 'b');
  safe([bad, circular], publish);
  assert.equal(logs.length, 2, 'repeated failures are rate limited');
});
test('repaired tournament returns to the next snapshot', () => {
  const {safe, logs} = setup();
  const t = {id:'a'};
  assert.deepEqual(safe([t], () => undefined), []);
  assert.deepEqual(safe([t], x => ({id:x.id})), ['{"id":"a"}']);
  safe([t], () => { throw Error('broken again'); });
  assert.equal(logs.length, 2);
});
