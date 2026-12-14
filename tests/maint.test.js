'use strict';
// 🛠 «Tizim yangilanmoqda» oynasi: server qayta ishga tushganda chiqadi, qisqa uzilishda chiqmaydi.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'maint.js'), 'utf8');

function el() {
  const kids = {};
  return {
    style: {}, textContent: '', className: '', disabled: false, onclick: null,
    setAttribute() {}, appendChild(c) { this.child = c; },
    querySelector(sel) { return kids[sel] || (kids[sel] = el()); }
  };
}

// healthSeq: /health ga ketma-ket javoblar (true = ok, false = javob yo'q)
function load(healthSeq) {
  const timers = [];
  const doc = { body: el(), head: el(), documentElement: el(), getElementById: () => null, createElement: () => el() };
  let appended = null;
  doc.body.appendChild = c => { appended = c; };
  let n = 0;
  const fetch = url => String(url).startsWith('/health')
    ? (healthSeq[n++] ? Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) }) : Promise.reject(new TypeError('Failed to fetch')))
    : Promise.reject(new TypeError('Failed to fetch'));
  class FakeWS {
    constructor() { this.h = []; }
    addEventListener(t, f) { if (t === 'close') this.h.push(f); }
    close(code) { this.h.forEach(f => f({ code })); }
  }
  const win = {
    fetch, WebSocket: FakeWS, navigator: { onLine: true },
    location: { href: 'https://shashkapro.uz/', host: 'shashkapro.uz', reload() {} },
    addEventListener() {}, setTimeout: (f, ms) => { timers.push(f); return timers.length; }, clearTimeout() {},
    setInterval: () => 1, clearInterval() {}, URL, Promise, AbortController
  };
  win.window = win; win.top = win; win.document = doc;
  vm.runInNewContext(SRC, win);
  return { win, timers, shown: () => appended, flush: async () => { for (let i = 0; i < 6; i++) { await new Promise(r => setImmediate(r)); while (timers.length) timers.shift()(); } } };
}

test('server javob bermasa (uch marta) — oyna chiqadi', async () => {
  const t = load([false, false, false]);
  new t.win.WebSocket('wss://shashkapro.uz').close(1006);
  await t.flush();
  assert.ok(t.shown(), 'oyna chiqishi kerak edi');
  assert.strictEqual(t.shown().id, 'spMt');
});

test('qisqa uzilish: /health javob bersa — oyna chiqmaydi', async () => {
  const t = load([true]);
  new t.win.WebSocket('wss://shashkapro.uz').close(1006);
  await t.flush();
  assert.strictEqual(t.shown(), null);
});

test('server 2 marta kechiksa (qisqa band) — oyna chiqmaydi', async () => {
  const t = load([false, false, true]);
  new t.win.WebSocket('wss://shashkapro.uz').close(1006);
  await t.flush();
  assert.strictEqual(t.shown(), null);
});

test('ilova orqa fonda (yashirin) — oyna chiqmaydi', async () => {
  const t = load([false, false, false]);
  t.win.document.visibilityState = 'hidden';
  new t.win.WebSocket('wss://shashkapro.uz').close(1006);
  await t.flush();
  assert.strictEqual(t.shown(), null);
});

test('oddiy yopilish (1000) — oyna chiqmaydi', async () => {
  const t = load([false, false]);
  new t.win.WebSocket('wss://shashkapro.uz').close(1000);
  await t.flush();
  assert.strictEqual(t.shown(), null);
});

test('so\'rov tarmoq xatosi bilan qaytsa — oyna chiqadi', async () => {
  const t = load([false, false, false]);
  await t.win.fetch('/api/home').catch(() => {});
  await t.flush();
  assert.ok(t.shown());
});

test('index.html ga maint.js ulanadi, service worker da yangilanish sahifasi bor', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8'), /maint\.js\?h=/);
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /Tizim yangilanmoqda/);
  assert.match(sw, /status === 503/);
});
