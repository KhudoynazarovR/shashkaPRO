'use strict';
// qotish.js — uzun to'xtashlar sababi: server oqimini 300 ms dan uzoq band qilgan ishning nomi (/kesh va jurnalda ko'rinadi).
// So'rov, WebSocket xabari, taymer va xotira tozalash o'lchanadi; await'dan keyingi davomlar o'lchanmaydi.
const MIN = 300, L = [];
let on = false;
// end — ish tugagan payt (performance.now); xotira tozalash shu ish ichida bo'lgan bo'lsa, u alohida qator emas, shu qatorga yoziladi
function note(ms, name, end) {
  if (ms < MIN) return;
  L.push({ t: Date.now(), ms: Math.round(ms), name: String(name).slice(0, 90), e: end, gc: 0 }); if (L.length > 60) L.shift();
  console.log('[to‘xtash] ' + Math.round(ms) + ' ms: ' + String(name).slice(0, 90));
}
function timed(fn, self, args, name) {
  const t = performance.now();
  try { return fn.apply(self, args); } finally { const ms = performance.now() - t; if (ms >= MIN) { let n = '?'; try { n = name(); } catch (e) {} note(ms, n, t + ms); } }
}
const KIND = { 1: 'yosh', 2: 'yosh', 4: 'to‘liq', 8: 'bosqichli', 16: 'zaif' };
function gc(e) {
  if (e.duration < 30) return;
  const a = e.startTime, x = L.find(x => x.e && a >= x.e - x.ms - 2 && a <= x.e);
  if (x) { x.gc += Math.round(e.duration); return; }
  const d = e.detail || {}; note(e.duration, 'xotira tozalash (GC, ' + (KIND[d.kind] || d.kind) + (d.flags & 4 ? ', majburiy' : '') + ')');
}
const wsName = m => { const s = String(m).slice(0, 4000), x = /"type"\s*:\s*"([\w:-]{1,40})"/.exec(s); return 'xabar ' + (x ? x[1] : '?'); };
function install() {
  if (on || process.env.QOTISH === '0') return; on = true;
  const { promisify } = require('util');
  for (const k of ['setTimeout', 'setInterval']) {
    const old = global[k], isInt = k === 'setInterval';
    const f = function (fn, ms, ...a) {
      if (typeof fn !== 'function') return old(fn, ms, ...a);
      const at = isInt ? (new Error().stack.split('\n')[2] || '').replace(/^.*[\\/]/, '').replace(/:\d+\)?$/, '') : '';
      return old(function () { return timed(fn, this, arguments, () => 'taymer ' + (at || fn.name || '') + (at ? '' : ' ' + String(fn).replace(/\s+/g, ' ').slice(0, 60))); }, ms, ...a);
    };
    if (old[promisify.custom]) f[promisify.custom] = old[promisify.custom];
    global[k] = f;
  }
  const wrap = (proto, ev, name) => { const old = proto.emit; proto.emit = function (e) { return e === ev ? timed(old, this, arguments, () => name(arguments)) : old.apply(this, arguments); }; };
  wrap(require('http').Server.prototype, 'request', a => 'so‘rov ' + a[1].method + ' ' + String(a[1].url).split('?')[0].replace(/\d{5,}/g, 'N'));
  try { wrap(require('ws').prototype, 'message', a => wsName(a[1])); } catch (e) {}
  try { new (require('perf_hooks').PerformanceObserver)(l => { for (const e of l.getEntries()) gc(e); }).observe({ entryTypes: ['gc'] }); } catch (e) {}
}
function report() {
  const D = L.filter(x => Date.now() - x.t < 24 * 3600e3); if (!D.length) return '';
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), hm = t => new Date(t + 5 * 3600e3).toISOString().slice(11, 16);
  return '\n\n⏸ <b>Uzun to‘xtashlar sababi</b> (24 soat, ' + D.length + ' ta):\n' + D.sort((a, b) => b.ms - a.ms).slice(0, 5).map(x => '• ' + hm(x.t) + ' — ' + x.ms + ' ms: ' + esc(x.name) + (x.gc ? ' (shundan xotira tozalash ' + x.gc + ' ms)' : '')).join('\n');
}
module.exports = { install, note, gc, report, timed, list: () => L };
