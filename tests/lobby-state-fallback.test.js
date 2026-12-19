'use strict';
// Zal holati: biror qism (statePer, simul, o'yinchilar ro'yxati...) xato bersa ham lbState baribir yuboriladi.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const s = fs.readFileSync(path.join(__dirname, '..', 'lobby.js'), 'utf8');
const part = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert(i >= 0 && j > i, a); return s.slice(i, j); };

test('statePer xato bersa ham minimal lbState qaytadi va xato adminga boradi', () => {
  const reported = [];
  const ctx = vm.createContext({ console: { error() {} }, require: () => ({ report: (e, tag) => reported.push(tag) }), Date });
  vm.runInContext(part('  const lbFailAt = new Map();', '  function statePerFull(c, onSet) {') +
    'function statePerFull(){ throw new Error("buzildi"); } this.H={statePer,safePart};', ctx);
  const st = ctx.H.statePer({ lb: { uid: '7', name: 'Ali' } }, new Set());
  assert.equal(st.type, 'lbState');
  assert.equal(st.me.uid, '7');
  assert.deepEqual([...st.friends], []);
  assert.deepEqual(reported, ['lobby:statePer']);
  assert.deepEqual([...ctx.H.safePart('simuls', () => { throw new Error('x'); }, [])], []);
  assert.deepEqual(reported, ['lobby:statePer', 'lobby:simuls']);
});

test('umumiy holat qismlari va hello qadamlari himoyalangan', () => {
  for (const k of ['players', 'promo', 'simuls', 'tables', 'groups']) assert(s.includes("safePart('" + k + "'"), k);
  assert(s.includes("lbFail('hello-name', e)"));
  assert(s.includes("lbFail('stateNow', e)"));
});

test('turnir kartasi: jadval, klub, viloyat, doskalar alohida himoyalangan', () => {
  for (const k of ['pubT-standings', 'pubT-plain', 'pubT-clubs', 'pubT-badges', 'pubT-regs', 'pubT-boards', 'pubT-latejoin']) assert(s.includes("safePart('" + k + "'"), k);
  assert(s.includes("require('./alert.js').report(e, 'lobby:turnir ' + t.id)"));
});
