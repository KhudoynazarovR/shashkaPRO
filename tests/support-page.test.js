'use strict';
// 💬 Yordam yozishmasi: sahifa manzilida Telegram kirish ma'lumoti saqlanmaydi; admin chatda «Yordam xabarlari» tabini ko'radi.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const sup = require('../support');

test('safePage: #tgWebAppData va boshqa tgWebApp* parametrlari olib tashlanadi', () => {
  assert.strictEqual(sup.safePage('#tgWebAppData=user%3D%257B%2522id%2522&tgWebAppVersion=8.0'), '/');
  assert.strictEqual(sup.safePage('/#tgWebAppData=abc&tgWebAppPlatform=android'), '/');
  assert.strictEqual(sup.safePage('/#pz&tgWebAppData=abc'), '/#pz');
  assert.strictEqual(sup.safePage('/turnir'), '/turnir');
});

test('avval saqlangan xabarlardagi kirish ma\'lumoti bir marta tozalanadi', () => {
  const db = { sup: { th: { 1: { uid: '1', m: [{ id: 1, f: 'u', x: 'salom', ctx: { page: '#tgWebAppData=user%3D%257B' } }] } }, imported: 1 } };
  const s = sup.root(db);
  assert.strictEqual(s.th[1].m[0].ctx.page, '/');
  assert.strictEqual(s.ctxClean, 1);
});

test('mijoz manzilni tozalab yuboradi, chatda admin uchun «Yordam xabarlari» tabi bor', () => {
  const sc = fs.readFileSync(path.join(__dirname, '..', 'supchat.js'), 'utf8');
  assert.doesNotMatch(sc, /page: \(location\.hash/);
  assert.match(sc, /tgWebApp/);
  const pc = fs.readFileSync(path.join(__dirname, '..', 'pchatui.js'), 'utf8');
  assert.match(pc, /Yordam xabarlari/);
  assert.match(pc, /spSupportAdmin/);
});
