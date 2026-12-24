'use strict';
// Telefonda «Desktop versiya»: sayt telefon kengligidagi iframe ichida kattalashtiriladi; boshqa qurilmalarga tegmaydi
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const DESK = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0.0.0 Safari/537.36', PHONE = 'Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0.0.0 Mobile Safari/537.36';
function run({ ua = DESK, w = 980, h = 1811, sw = 393, sh = 873, touch = 5, coarse = true, search = '', framed = false }) {
  const frame = { style: {} }, on = {};
  const window = { innerWidth: w, innerHeight: h, screen: { width: sw, height: sh }, stop() {}, matchMedia: () => ({ matches: coarse }), addEventListener: (k, f) => { on[k] = f; } };
  window.top = framed ? {} : window;
  const document = { documentElement: {}, createElement: () => frame, body: { appendChild() {} } };
  vm.runInNewContext(src('deskphone.js'), { window, document, navigator: { userAgent: ua, maxTouchPoints: touch }, matchMedia: window.matchMedia, location: { search, href: 'https://shashkapro.uz/' } });
  return { wrapped: !!window.__spWrap, css: frame.style.cssText || '', window, on, frame };
}
test('telefonda «Desktop versiya» — telefon kengligida ochib, ekranga to‘liq kattalashtiradi', () => {
  const r = run({});
  assert.equal(r.wrapped, true); assert.equal(r.frame.src, 'https://shashkapro.uz/');
  assert.match(r.css, /width:393px/);
  const k = Number(/scale\(([\d.]+)\)/.exec(r.css)[1]), height = Number(/height:([\d.]+)px/.exec(r.css)[1]);
  assert.ok(Math.abs(k * 393 - 980) < 0.01); assert.ok(Math.abs(k * height - 1811) < 0.01);
  r.window.innerHeight = 1100; r.on.resize();   // klaviatura ochildi
  assert.ok(Math.abs(Number(/height:([\d.]+)px/.exec(r.frame.style.cssText)[1]) * k - 1100) < 0.01);
});
test('oddiy telefon, kompyuter, planshet, iframe va ?desk=off ga tegmaydi', () => {
  assert.equal(run({ ua: PHONE }).wrapped, false);   // meta viewport o'qilmaguncha innerWidth bu yerda ham 980
  assert.equal(run({ w: 1366, h: 768, sw: 1366, sh: 768, touch: 0, coarse: false }).wrapped, false);
  assert.equal(run({ w: 1024, h: 1292, sw: 1024, sh: 1366 }).wrapped, false);
  assert.equal(run({ framed: true }).wrapped, false);
  assert.equal(run({ search: '?desk=off' }).wrapped, false);
  assert.equal(run({ search: '?room=1&emb=1' }).wrapped, false);
});
test('Google va Telegram manzili o‘ram ichida emas, butun oynada ochiladi', () => {
  const s = src('webauth.js');
  assert.ok(s.includes('go(j.url)')); assert.ok(s.includes('go(j.tg)')); assert.ok(!/W\.location\.href = j\./.test(s));
});
