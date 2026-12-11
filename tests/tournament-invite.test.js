'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const s = fs.readFileSync(path.join(__dirname, '..', 'lobby.js'), 'utf8');
const a = s.indexOf("    if (m.type === 'lbTInvite') {"), b = s.indexOf("    if (m.type === 'lbTCreate')", a);
const code = s.slice(a, b);

function run(t0, uid) {
  const errors = [], sent = [];
  const fn = vm.runInNewContext('(function(c,m){const uid=c.lb.uid;' + code + '})', {
    economy: { isAdmin: id => id === 'admin' }, t0, err: (c, msg) => errors.push(msg),
    require: () => ({ users: () => ({ '11': {}, '22': {}, 'guest_x': {} }) }),
    process: { env: { TG_APP_LINK: 'https://t.me/x/app' } },
    tgCall: (method, body) => { sent.push(body); return Promise.resolve({ ok: true }); },
    setTimeout: f => f(), Date
  });
  fn({ lb: { uid: uid || 'admin', tg: true } }, { type: 'lbTInvite' });
  return { errors, sent };
}

test('admin can send a running arena to all bot members', () => {
  const t0 = { id: 't1', name: 'Kun arenasi', type: 'arena', status: 'running', endAt: Date.now() + 52 * 60e3, tc: '2+2', prize: 100 };
  const r = run(t0);
  assert.equal(r.sent.length, 2);
  assert.match(r.sent[0].text, /Turnir boshlandi/);
  assert.match(r.sent[0].text, /Tugashiga: <b>52 daqiqa/);
  assert.equal(r.sent[0].reply_markup.inline_keyboard[0][0].url, 'https://t.me/x/app?startapp=lbt_t1');
  assert.match(r.errors[0], /^2 ta foydalanuvchiga/);
});

test('second send within 10 minutes is refused', () => {
  const t0 = { id: 't2', type: 'arena', status: 'reg' };
  assert.equal(run(t0).sent.length, 2);
  const r = run(t0);
  assert.equal(r.sent.length, 0);
  assert.match(r.errors[0], /yaqinda yuborilgan/);
});

test('finished, ending or non-admin cannot send', () => {
  assert.equal(run({ id: 'a', type: 'arena', status: 'finished' }).sent.length, 0);
  assert.equal(run({ id: 'b', type: 'arena', status: 'running', ending: true }).sent.length, 0);
  assert.equal(run({ id: 'c', type: 'swiss', status: 'running' }).sent.length, 0);
  assert.equal(run({ id: 'd', type: 'arena', status: 'reg' }, 'owner').sent.length, 0);
});
