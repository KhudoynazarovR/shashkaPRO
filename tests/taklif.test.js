'use strict';
// Kelgan takliflar: bir odamdan bitta, shaxsiysi tepada, 2 tadan ortig'i yig'ilgan, rad etilgan qidiruv qayta chiqmaydi
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'lobbyclient.js'), 'utf8'), part = src.slice(src.indexOf('/* TAKLIF —'), src.indexOf('/* TANGA DARAXTI'));
const make = () => { const w = {}; new Function('window', 'document', part)(w, undefined); return w.spTk; };
const c = (id, uid, o) => ({ id, fromUid: uid, fromName: 'N' + uid, tc: '3+2', at: 1, elo: 1500, ...o });
test('bir odamdan bitta, shaxsiy taklif tepada, revansh bu yerda yo‘q', () => {
  const L = make()._pick([c('a', '1', { grp: true }), c('b', '1', { grp: true, at: 5 }), c('c', '2', { at: 2 }), c('d', '2', { grp: true, at: 9 }), c('e', '3', { rm: true })], 10);
  assert.deepEqual(L.map(x => x.id), ['c', 'b']);
});
test('2 tasi ko‘rinadi, qolgani tugma ortida; bo‘sh bo‘lsa hech narsa yo‘q', () => {
  const T = make(), inc = ['1', '2', '3', '4'].map(u => c('i' + u, u)); let h = T.html(inc);
  assert.equal(h.split('data-a="acc"').length - 1, 2); assert.match(h, /Yana 2 ta taklif/); T.toggle(); h = T.html(inc); assert.equal(h.split('data-a="acc"').length - 1, 4); assert.equal(T.html([]), '');
});
test('rad etilgan qidiruv taklifi qayta yuborilsa ham chiqmaydi, shaxsiysi chiqadi', () => {
  const T = make(); T.html([c('a', '1', { grp: true })]); T.mute('a'); assert.equal(T.html([c('b', '1', { grp: true })]), ''); assert.match(T.html([c('z', '1')]), /data-id="z"/);
});
test('ism HTML sifatida o‘qilmaydi', () => assert(!make().html([c('a', '1', { fromName: '<img src=x>' })]).includes('<img src=x>')));
