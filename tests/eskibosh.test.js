'use strict';
// «Eski bosh sahifa» tugmasi: belgi hamma skriptdan oldin, yangi ko'rinish o'chadi, tanlov va son
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('eski tanlansa homepro.js ishlamaydi, tanlanmasa ishlaydi', () => {
  const run = w => { const doc = { createElement: () => ({ style: {} }), head: { appendChild() {} }, documentElement: { getAttribute: () => 'dark' }, getElementById: () => null, querySelectorAll: () => [] }; new Function('window', 'document', 'setInterval', rd('homepro.js'))(w, doc, () => 0); return w; };
  assert.equal(run({ SP_ESKI: true }).spHomePro, undefined); assert.equal(typeof run({}).spHomePro, 'function');
});
test('belgi <head> boshida, tugma skripti ulanadi, hamma tilda nomi bor', () => {
  const s = rd('server.js'); assert.match(s, /<head><script>try\{window\.SP_ESKI=/); assert(s.includes('src="/eskibosh.js"'));
  for (const l of ['ru', 'en', 'tr', 'kk', 'ky', 'tg', 'zh', 'ja']) for (const k of ['Eski bosh sahifa', 'Yangi bosh sahifa']) assert(rd('i18n-' + l + '.js').includes('"' + k + '":'), l + ' ' + k);
});
test('tugma bosilganda tanlov almashadi va sahifa bir marta yangilanadi', async () => {
  for (const eski of [false, true]) {
    const ls = eski ? { spEskiBosh: '1' } : {}; let reload = 0, sent = null;
    const w = { SP_ESKI: eski, Telegram: { WebApp: { initData: 'x' } } };
    vm.runInNewContext(rd('eskibosh.js'), { window: w, document: { createElement: () => ({}), head: { appendChild() {} }, getElementById: () => null }, setInterval() {}, setTimeout: f => { if (/go/.test(String(f))) setImmediate(f); },
      location: { reload() { reload++; } }, localStorage: { setItem(k, v) { ls[k] = v; }, removeItem(k) { delete ls[k]; } }, fetch: (u, o) => { sent = JSON.parse(o.body); return Promise.resolve({ ok: true, json: () => ({}) }); } });
    w.spEskiBosh(); w.spEskiBosh(); await new Promise(r => setTimeout(r, 30));
    assert.equal(reload, 1); assert.equal(sent.eski, !eski); assert.equal(ls.spEskiBosh, eski ? undefined : '1');
  }
});
