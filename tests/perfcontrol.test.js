'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { memoryLimitMB, pressureGate, encoding, createCompressor } = require('../perfcontrol');
test('memory limit uses host or lower cgroup, not old 512 MB fallback', () => {
  assert.equal(memoryLimitMB(12*1024**3, ['max']), 12288);
  assert.equal(memoryLimitMB(12*1024**3, [512*1024**2]), 512);
  assert.equal(memoryLimitMB(12*1024**3, ['9223372036854771712']), 12288);
});
test('background pauses under lag and recovers after cooldown', () => {
  let t=1000; const g=pressureGate(()=>t);
  assert.equal(g.allowed(), true); g.sample(912,2982); assert.equal(g.allowed(), false);
  t+=4999; assert.equal(g.allowed(),false); t++; assert.equal(g.allowed(),true);
  g.sample(20,400); assert.equal(g.allowed(),false);
});
test('encoding respects explicit refusal and quality', () => {
  assert.equal(encoding('br;q=0, gzip'), 'gzip');
  assert.equal(encoding('gzip;q=0'), null);
  assert.equal(encoding('gzip;q=1, br;q=0.5'), 'gzip');
  assert.equal(encoding('br, gzip'), 'br');
});
test('async compression roundtrip, deduplication and bounded cache', async () => {
  const cache=new Map(), compress=createCompressor(cache,2,1024*1024);
  const input=Buffer.from('ShashkaPRO '.repeat(10000));
  const a=compress('a','gzip',input), b=compress('a','gzip',input);
  assert.equal(a,b); assert.deepEqual(zlib.gunzipSync(await a),input);
  assert.deepEqual(zlib.brotliDecompressSync(await compress('a','br',input)),input);
  await compress('b','gzip',input);
  assert.equal(cache.size,2); assert.equal(cache.has('gzip:a'),false);
});
