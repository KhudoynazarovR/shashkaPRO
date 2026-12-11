'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function isHiddenFn(users, admins) {
  const s = src('economy.js'), a = s.indexOf('function isHidden('), b = s.indexOf('\n', a);
  return vm.runInNewContext(s.slice(a, b) + '\nisHidden', { store: { users: () => users }, isAdmin: id => admins.includes(String(id)) });
}

test('only an admin with the flag is hidden', () => {
  const users = { '1': { hiddenAdm: true }, '2': { hiddenAdm: true }, '3': {} };
  const h = isHiddenFn(users, ['1', '3']);
  assert.equal(h('1'), true);
  assert.equal(h('2'), false, 'flag without admin rights does nothing');
  assert.equal(h('3'), false);
  assert.equal(h('9'), false);
});

test('hidden admin is filtered from ratings and players list', () => {
  const e = src('economy.js'), l = src('lobby.js');
  assert(e.includes("Object.entries(store.users()).filter(([id, u]) => !isHidden(id, u)).map("), 'leaderboard');
  assert(e.includes("/^bot/i.test(id) || isHidden(id, u)) continue;"), 'leaders');
  assert(e.includes("(id !== _id && isHidden(id, u))) continue;"), 'rating');
  assert(e.includes("k === String(_tg.id) || !isHidden(k, v)"), 'puzzles top');
  assert(e.includes("_us[k] && !isHidden(k, _us[k])"), 'puzzles day');
  assert(l.includes("[...seen.values()].filter(p => !economy.isHidden(p.uid))"), 'players list');
});

test('only admin can switch hiding on', () => {
  const e = src('economy.js'), a = e.indexOf("  if (p === '/api/hideme') {"), b = e.indexOf("  if (p === '/api/leaderboard'", a);
  const code = e.slice(a, b);
  const users = { '1': {}, '2': {} };
  const run = (id, on) => new Promise(done => {
    const out = {};
    const fn = vm.runInNewContext('(function(p,req,res){' + code + '})', {
      verifyInitData: () => ({ id }), process: { env: {} }, isAdmin: x => String(x) === '1',
      store: { users: () => users, save: () => {} }, _ldC: null,
      readBody: (req, n, cb) => cb(JSON.stringify({ on })),
      send: (res, st, body) => { out.st = st; out.body = body; done(out); }
    });
    fn('/api/hideme', { method: 'POST', headers: {} }, {});
  });
  return run('2', true).then(r => {
    assert.equal(r.st, 403); assert.equal(users['2'].hiddenAdm, undefined);
    return run('1', true);
  }).then(r => {
    assert.equal(r.body.on, true); assert.equal(users['1'].hiddenAdm, true);
    return run('1', false);
  }).then(r => { assert.equal(r.body.on, false); assert.equal(users['1'].hiddenAdm, undefined); });
});
