'use strict';
// Vaqtsiz turnir ochilmaydi; o'yinchi yetmasa 30 daqiqadan keyin bekor va tangalar qaytadi
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const s = fs.readFileSync(path.join(__dirname, '..', 'lobby.js'), 'utf8');
const cut = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i > 0 && j > i, a); return s.slice(i, j); };
const MIN = 60000;

function tick(t, start) {
  let now = start; const back = [], toasts = [], started = [], tournaments = new Map([[t.id, t]]);
  const code = cut('  // Boshlanmagan turnir yopilganda', '  function arenaTick() {') + '\n(function(){' + cut('      if (t.type !== \'arena\') {', "      if (t.status === 'reg' && now >= t.startAt) startArena(t);").replace(/^/, '') + '})';
  const env = { t, tournaments, economy: { CFG: { JOIN_FEE: 10 }, refund: (u, n) => back.push([u, n]) }, console: { log() {} }, toast: (u, x) => toasts.push(x), startT: x => started.push(x.id), push() {}, MIN_T_PLAYERS: 3, SHORT_WAIT: 30 * MIN, require: () => ({ cancelAnn() {} }) };
  const run = () => { env.now = now; vm.runInNewContext(code.replace(/\bcontinue;/g, 'return;') + '()', env); };
  return { run, at: x => { now = x; }, back, toasts, started, tournaments };
}
const mk = n => ({ id: 'a', name: 'T', status: 'reg', startAt: 1000000, creatorUid: 'h', prizePaid: 100, paid: new Set(['p1', 'p2']), fee: { p1: 10, p2: 0 }, players: new Map(Array.from({ length: n }, (_, i) => ['p' + i, { uid: 'p' + i }])) });

test('o‘yinchi yetarli bo‘lsa vaqtida boshlanadi', () => {
  const r = tick(mk(3), 1000000); r.run(); assert.deepEqual(r.started, ['a']); assert.equal(r.back.length, 0);
});
test('yetmasa 30 daqiqa kutadi, keyin bekor qiladi va tangani bir marta qaytaradi', () => {
  const t = mk(2), r = tick(t, 1000000); let n = 0;
  for (let x = 1000000; r.tournaments.has('a') && n < 100; x += MIN, n++) { r.at(x); r.run(); }
  assert.equal(n, 31); assert.deepEqual(r.back, [['h', 100], ['p1', 10]]);
});
test('Swiss vaqtsiz rad etiladi, tanlansa vaqt qo‘yiladi', () => {
  const code = cut('    const swAt = sys', '    const t = Object.assign({').replace("return 'Turnir", "throw 'Turnir") + ';swAt';
  const go = m => vm.runInNewContext(code, { sys: false, m, Date, Number, validStart: v => Number(v) > Date.now() + MIN ? Number(v) : 0, SWISS_STARTS: [2, 5, 10, 30, 60] });
  for (const m of [{}, { startIn: 0 }, { startAt: 5 }]) assert.throws(() => go(m), x => /vaqtini tanlang/.test(x));
  assert.ok(Math.abs(go({ startIn: 30 }) - Date.now() - 30 * MIN) < 2000);
});
test('formada «qo‘lda boshlash» yo‘q', () => {
  const c = fs.readFileSync(path.join(__dirname, '..', 'lobbyclient.js'), 'utf8');
  assert.ok(!/qo‘lda boshlash/.test(c)); assert.match(c, /value=\\"30\\" selected/);
});
