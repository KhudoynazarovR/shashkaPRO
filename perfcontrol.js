'use strict';
const zlib = require('node:zlib');
const { monitorEventLoopDelay } = require('node:perf_hooks');

function memoryLimitMB(total, limits) {
  const candidates = [total, ...limits].map(Number).filter(n => Number.isFinite(n) && n > 0 && n < 1e13);
  return candidates.length ? Math.max(1, Math.round(Math.min(...candidates) / 1048576)) : 512;
}
function pressureGate(now = Date.now, threshold = 120, maxThreshold = 300, cooldown = 5000) {
  let until = 0;
  return {
    sample(p99, max) { if (p99 > threshold || max > maxThreshold) until = Math.max(until, now() + cooldown); },
    allowed() { return now() >= until; }
  };
}
const gate = pressureGate();
let monitor = null;
function backgroundAllowed() {
  if (!monitor) {
    monitor = monitorEventLoopDelay({ resolution: 20 });
    monitor.enable();
    setInterval(() => {
      gate.sample(monitor.percentile(99) / 1e6, monitor.max / 1e6);
      monitor.reset();
    }, 1000).unref();
  }
  return gate.allowed();
}
function encoding(ae) {
  const allowed = new Map();
  for (const token of String(ae || '').toLowerCase().split(',')) {
    const [name, ...params] = token.trim().split(';');
    const q = params.find(v => /^\s*q\s*=/.test(v));
    const weight = q === undefined ? 1 : Number(q.split('=')[1].trim());
    if (Number.isFinite(weight) && weight >= 0 && weight <= 1) allowed.set(name.trim(), weight);
  }
  const br = allowed.get('br') ?? allowed.get('*') ?? 0;
  const gz = allowed.get('gzip') ?? allowed.get('*') ?? 0;
  return br > 0 && br >= gz ? 'br' : gz > 0 ? 'gzip' : null;
}
function createCompressor(cache, maxEntries = 160, maxBytes = 16 * 1048576) {
  const pending = new Map();
  // skript va uslublar avval tez siqiladi (4), keyin bo'sh paytda bittadan eng kuchli siqiladi (11): hajmi yana ~18% kamayadi
  const Z = []; let zt = null;
  function kuchli() { zt = null; const o = Z.shift(); if (!o) return; zlib.brotliCompress(o.input, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: o.input.length } }, (e, out) => { if (!e && cache.has(o.full) && out.length < cache.get(o.full).length) cache.set(o.full, out); keyin(500); }); }
  function keyin(ms) { if (!zt && Z.length) { zt = setTimeout(kuchli, ms); if (zt.unref) zt.unref(); } }
  return function compress(key, kind, input) {
    const full = kind + ':' + key;
    if (cache.has(full)) return Promise.resolve(cache.get(full));
    if (pending.has(full)) return pending.get(full);
    const job = new Promise((resolve, reject) => {
      const done = (err, out) => err ? reject(err) : resolve(out);
      if (kind === 'br') zlib.brotliCompress(input, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }, done);
      else zlib.gzip(input, { level: 6 }, done);
    }).then(out => {
      if (out.length <= maxBytes) {
        cache.set(full, out); if (kind === 'br' && /^(js|css)-/.test(key)) { Z.push({ full, input }); keyin(15000); }
        let bytes = 0;
        for (const value of cache.values()) bytes += value.length;
        while (cache.size > maxEntries || bytes > maxBytes) {
          const first = cache.keys().next().value;
          bytes -= cache.get(first).length; cache.delete(first);
        }
      }
      return out;
    }).finally(() => pending.delete(full));
    pending.set(full, job);
    return job;
  };
}
module.exports = { memoryLimitMB, pressureGate, backgroundAllowed, encoding, createCompressor };
