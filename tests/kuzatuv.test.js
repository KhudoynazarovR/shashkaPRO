'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), os = require('node:os'), path = require('node:path'), fs = require('node:fs');
process.env.KUZATUV_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kz-')), 'k.json'); process.env.KUZATUV_CHEK = '60';
const K = require('../kuzatuv.js'), UA = 'Mozilla/5.0 (Linux; Android 13; Redmi Note 12 Build/X; wv) Chrome/130';
test('kirish sanog‘i: so‘raldi, boshlandi, ochildi, ochilmay qoldi', async () => {
  const q = (url, ua) => K.sahifa({ method: 'GET', url, headers: { 'user-agent': ua || UA } });
  q('/'); q('/?a=1'); q('/?room=X&emb=1'); q('/?sw=1'); q('/', 'Googlebot/2.1');
  K.qabul({ x: 'b', id: 'a1', tg: 1 }, UA); K.qabul({ x: 'b', id: 'a1' }, UA); K.qabul({ x: 'k', id: 'a1', ms: 2000 }, UA); K.qabul({ x: 'k', id: 'a1', ms: 2000 }, UA);
  K.qabul({ x: 'b', id: 'a2' }, UA); K.qabul({ x: 'b', id: 'a3' }, UA); K.qabul({ x: 'y', id: 'a3' }, UA); await new Promise(r => setTimeout(r, 120));
  const o = K.jami(3600e3); assert.deepEqual([o.s, o.b, o.bt, o.k, o.ms, o.c, o.y], [2, 3, 1, 1, 2000, 1, 1]);
});
test('qotish: izlar, tiklanish va xavfsiz matn', () => {
  K.qabul({ x: 'q', id: 'q1', e: 'xona', iz: 'x:roomState > <b>x</b>' }, UA); assert.match(K.matn(), /Redmi Note 12 · brauzer\nqotdi, tiklanmadi · xona/); assert(!/<b>x/.test(K.matn()));
  K.qabul({ x: 't', id: 'q1', s: 31 }, UA); assert.match(K.matn(), /31 s qotib, tiklandi/); K.qabul({ x: 'q' }, UA); assert.equal(K.jami(3600e3).q, 1); K._t.saqla(); assert(JSON.parse(fs.readFileSync(process.env.KUZATUV_FILE)).Q.length >= 2);
});
