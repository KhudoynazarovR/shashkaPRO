'use strict';
// Tez saqlash: nusxa JSON.stringify bilan aynan bir xil, o'zgarish yo'qolmaydi; xotira ogohlantirishi; arenadagi o'rin raqami joyida
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), S = require('../dbserialize');
const text = db => S.fastParts(db).map(x => typeof x === 'string' ? x : JSON.stringify(x.s)).join('');
const mk = () => ({ users: { 5: { name: 'O‘z "x"', no: undefined, f() {}, d: new Date(0), av: 'data:image/png;base64,' + 'A"\\\n'.repeat(900), ok: 'data:image/png;base64,' + 'B'.repeat(3000), arch: [{ id: 'a', at: 1, m: [[1, 2]], win: 'white' }, { id: 'b', at: 2, m: [], x: { y: 1 } }], z: { arch: [1, null, undefined] } }, 7: { arch: 'yo‘q', e: '\ud800' } }, tSave: ('{"a":"' + '😀'.repeat(40000) + '\ud83d"}'), n: null, l: [undefined, { a: undefined }], puzzles: [1] });
test('nusxa JSON.stringify bilan aynan bir xil', () => { const d = mk(); for (let i = 0; i < 20; i++) assert.equal(text(d), JSON.stringify(d)); });
test('o‘yin qo‘shilsa, ro‘yxat qisqarsa yoki yangi o‘yin maydoni o‘zgarsa darhol yoziladi', () => {
  const d = mk(), a = d.users[5].arch; text(d); a.unshift({ id: 'n', m: [[3, 4]] }); assert.equal(text(d), JSON.stringify(d)); a[0].win = 'draw'; assert.equal(text(d), JSON.stringify(d)); a.length = 1; assert.equal(text(d), JSON.stringify(d));
  a.push({ id: 'k', m: [] }, { id: 'o', m: [] }); text(d); a[1].weekly = 1; for (let i = 0; i < 14; i++) text(d); assert.equal(text(d), JSON.stringify(d));   // o'rtadagi eski o'yin — ko'pi bilan bir necha saqlashdan keyin
});
test('alohida jarayon ham bir xil qator beradi, keyingi o‘zgarish aralashmaydi', async () => { const d = mk(), was = JSON.parse(JSON.stringify(d)), p = S.run('rows', d); d.users[5].name = 'boshqa'; d.users[5].arch.push({ id: 'q', m: [] }); assert.deepEqual(await p, S.packRows(was)); });
test('xotira ogohlantirishi: 1746 MB jim, ichki chegara va butun server — xabar', () => {
  const w = require('../alert').memWarn, M = 1048576, R = 11960 * M; assert.equal(w({ rss: 1746 * M, heapUsed: 900 * M }, 2096 * M, R, 9000 * M), ''); assert.match(w({ rss: 2400 * M, heapUsed: 1800 * M }, 2096 * M, R, 9000 * M), /ichki chegara/); assert.match(w({ rss: 5200 * M, heapUsed: M }, 6000 * M, R, 6000 * M), /5200/); assert.match(w({ rss: M, heapUsed: M }, 2096 * M, R, 900 * M), /Butun server/);
});
test('arenadagi o‘rin raqami doska raqami uslubiga ilinmaydi', () => assert.match(fs.readFileSync(path.join(__dirname, '../tarena.js'), 'utf8'), /\.taTg \.rk\{position:static;opacity:1/));
