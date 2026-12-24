'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const WebSocket = require('ws');

const root = path.resolve(__dirname, '..');
const fixture = `
  const path = require('node:path');
  const root = process.argv[1];
  const entry = path.join(root, 'bot.js');
  require.cache[entry] = { exports: {} };
  const listen = require('node:http').Server.prototype.listen;
  require('node:http').Server.prototype.listen = function (...args) {
    this.once('listening', () => process.send({ port: this.address().port }));
    return listen.apply(this, args);
  };
  global.fetch = async url => {
    if (String(url) === 'https://oauth2.googleapis.com/token') {
      const payload = Buffer.from(JSON.stringify({ aud: 'test-google', sub: '12345', given_name: 'Google player' })).toString('base64url');
      return Response.json({ id_token: 'test.' + payload + '.test' });
    }
    return Response.json({ ok: true, result: [] });
  };
  const login = require(path.join(root, 'weblogin.js'));
  process.on('message', ({ code, id }) => {
    const from = { id, first_name: 'Telegram player' };
    process.send({ confirmed: !!login.botStart(code, from) && login.botConfirm(code, from) });
  });
  require(path.join(root, 'server.js'));
`;

async function startServer(t, dir) {
  const cp = spawn(process.execPath, ['-e', fixture, root], {
    cwd: dir,
    env: {
      ...process.env, DATABASE_URL: '', PORT: '0', HOST: '127.0.0.1', BOT_TOKEN: 'test-only-bot-token',
      DB_FILE: path.join(dir, 'players.json'), ARCHIVE_DIR: path.join(dir, 'archive'),
      REQUIRE_TG: '1', GOOGLE_CLIENT_ID: 'test-google', GOOGLE_CLIENT_SECRET: 'test-secret'
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc']
  });
  const exited = once(cp, 'exit');
  const stop = async () => { if (cp.exitCode == null && cp.signalCode == null) cp.kill('SIGTERM'); await exited; };
  t.after(stop);
  let logs = '';
  cp.stdout.on('data', buf => { logs += buf; });
  cp.stderr.on('data', buf => { logs += buf; });
  const port = await Promise.race([
    once(cp, 'message').then(([msg]) => msg.port),
    exited.then(() => { throw new Error(logs); })
  ]);
  const origin = 'http://127.0.0.1:' + port;
  const api = async (route, { auth, guest, body, method = body === undefined ? 'GET' : 'POST' } = {}) => {
    const headers = {};
    if (auth) headers['x-init-data'] = auth;
    if (guest) headers['x-sp-guest'] = guest;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(origin + route, { headers, method, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: route.startsWith('/api/auth/gcb') || route === '/' ? await response.text() : await response.json() };
  };
  return { cp, origin, api, stop };
}

async function socket(t, origin) {
  const ws = new WebSocket(origin.replace(/^http/, 'ws'));
  t.after(() => ws.terminate());
  const messages = [];
  ws.on('message', raw => messages.push(JSON.parse(raw)));
  await once(ws, 'open');
  return {
    send: data => ws.send(JSON.stringify(data)),
    close: () => ws.terminate(),
    async take(predicate) {
      for (let i = 0; i < 400; i++) {
        const index = messages.findIndex(predicate);
        if (index >= 0) return messages.splice(index, 1)[0];
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.fail('Expected WebSocket message. Received: ' + messages.map(x => x.type + ' ' + (x.message || x.text || '')).join(', '));
    }
  };
}

test('guest identity, unrated table, real game, archive and Telegram upgrade survive restart', { timeout: 20000 }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-guests-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const first = await startServer(t, dir);
  const { api } = first;
  const home = await api('/');
  assert.equal(home.status, 200);
  assert.match(home.data, /webauth\.js\?h=/);
  assert.doesNotMatch(home.data, /id="spLoginPre"/);

  const create = key => api('/api/auth/guest', { body: { deviceKey: key.repeat(64) } });
  const { data: a } = await create('a');
  const { data: b } = await create('b');
  assert.equal(a.guest, true);
  assert.notEqual(a.user.id, b.user.id);
  assert.deepEqual((await create('a')).data, a);
  assert.equal((await api('/api/home', { auth: a.initData })).data.elo, null);
  assert.equal((await api('/api/balance', { auth: a.initData })).status, 401);
  const left = await socket(t, first.origin), right = await socket(t, first.origin);
  left.send({ type: 'lbHello', initData: a.initData });
  right.send({ type: 'lbHello', initData: b.initData });
  const [guestLobby] = await Promise.all([
    // umumiy ro'yxat 2 s keshlanadi: o'zi hali yo'q holat kelishi mumkin — keyingi push'ni kutamiz
    left.take(m => m.type === 'lbState' && m.me.uid === a.user.id && m.players.some(p => p.uid === a.user.id)),
    right.take(m => m.type === 'lbState' && m.me.uid === b.user.id && m.players.some(p => p.uid === b.user.id))
  ]);
  assert.equal(guestLobby.players.find(player => player.uid === a.user.id).elo, null);
  left.send({ type: 'lbFreeTblNew', tc: '3+2', rated: true, color: 'white' });
  const list = await right.take(m => m.type === 'lbState' && m.tables.some(row => row.host.uid === a.user.id));
  const table = list.tables.find(row => row.host.uid === a.user.id);
  assert.equal(table.rated, false);
  right.send({ type: 'lbFreeTblJoin', id: table.id });
  const [leftGame, rightGame] = await Promise.all([left.take(m => m.type === 'lbGo'), right.take(m => m.type === 'lbGo')]);
  assert.equal(leftGame.roomId, rightGame.roomId);
  assert.equal(leftGame.color, 'white');
  const roomId = leftGame.roomId;
  left.send({ type: 'roomJoin', roomId, initData: a.initData, assigned: true });
  right.send({ type: 'roomJoin', roomId, initData: b.initData, assigned: true });
  await Promise.all([
    left.take(m => m.type === 'roomState' && m.whiteOnline && m.blackOnline),
    right.take(m => m.type === 'roomState' && m.whiteOnline && m.blackOnline)
  ]);
  const roomUpdate = m => m.roomId === roomId && ['roomSpectators', 'roomState'].includes(m.type)
    && (m.type === 'roomSpectators' || (m.whiteOnline && m.blackOnline && m.spectators > 0));
  const { data: viewer } = await create('e');
  const spectator = await socket(t, first.origin);
  spectator.send({ type: 'roomJoin', roomId, initData: viewer.initData });
  const watchState = await spectator.take(m => m.type === 'roomState');
  assert.equal(watchState.color, 'spectator');
  assert.equal(watchState.spectators, 1);
  for (const player of [left, right]) {
    const update = await player.take(roomUpdate);
    assert.equal(update.type, 'roomSpectators');
    assert.deepEqual(update.spectatorNames, [viewer.user.first_name]);
    assert.equal(update.position, undefined);
    assert.equal(update.clock, undefined);
  }
  left.send({ type: 'roomMove', roomId, move: { from: { r: 5, c: 0 }, to: { r: 4, c: 1 }, captures: [] } });
  await Promise.all([right.take(m => m.type === 'roomMove'), spectator.take(m => m.type === 'roomMove')]);
  spectator.close();
  for (const player of [left, right]) {
    const update = await player.take(roomUpdate);
    assert.equal(update.type, 'roomSpectators');
    assert.equal(update.spectators, 0);
  }
  right.send({ type: 'roomResign', roomId });
  await left.take(m => m.type === 'roomFinished');
  assert.deepEqual((await api('/api/profile', { auth: a.initData })).data,
    { guest: true, name: a.user.first_name, games: 1, wins: 1, draws: 0, losses: 0 });
  assert.equal((await api('/api/profile', { auth: b.initData })).data.losses, 1);
  assert.equal((await api('/api/archive?scope=mine', { auth: a.initData })).data.list[0].id, roomId);

  const { data: pending } = await api('/api/auth/start', { method: 'POST', guest: a.initData });
  const confirmation = once(first.cp, 'message');
  first.cp.send({ code: pending.code, id: 1234 });
  assert.equal((await confirmation)[0].confirmed, true);
  const { data: account } = await api('/api/auth/poll', { body: { code: pending.code } });
  assert.equal(account.user.id, 1234);
  assert.equal((await create('a')).status, 409);
  assert.equal((await api('/api/profile', { auth: a.initData })).status, 401);
  assert.equal((await api('/api/profile', { auth: account.initData })).data.games, 0);
  assert.equal((await api('/api/profile', { auth: account.initData })).data.guestStats.wins, 1);

  left.close(); right.close();
  await first.stop();
  const second = await startServer(t, dir);
  const imported = await second.api('/api/archive?scope=mine', { auth: account.initData });
  assert.equal(imported.data.list[0].id, roomId);
  assert.equal((await second.api('/api/profile', { auth: b.initData })).data.losses, 1);
  assert.equal((await second.api('/api/profile', { auth: account.initData })).data.guestStats.wins, 1);
});

test('Google web and APK login link the original device guest through their respective flows', { timeout: 15000 }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-google-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const server = await startServer(t, dir);
  const { api } = server;
  const { data: browser } = await api('/api/auth/guest', { body: { deviceKey: 'c'.repeat(64) } });
  const { data: android } = await api('/api/auth/guest', { body: { deviceKey: 'd'.repeat(64) } });
  for (const [app, guest] of [[false, browser], [true, android]]) {
    const { data: start } = await api('/api/auth/gstart', { body: { app }, guest: guest.initData });
    assert.equal(new URL(start.url).searchParams.get('state'), start.code);
    const callback = await api('/api/auth/gcb?state=' + start.code + '&code=test');
    assert.equal(callback.status, 200);
    if (app) {
      assert.equal((await api('/api/profile', { auth: guest.initData })).status, 200);
      const pin = /id="pin">(\d{6})</.exec(callback.data)[1];
      assert.deepEqual((await api('/api/auth/poll', { body: { code: start.code } })).data, { wait: true, pin: true });
      const poll = await api('/api/auth/poll', { body: { code: start.code, pin } });
      assert.equal(poll.data.user.first_name, 'Google player');
    } else assert.match(callback.data, /localStorage\.setItem\("spAuth"/);
    assert.equal((await api('/api/profile', { auth: guest.initData })).status, 401);
  }
  await server.stop();
});

test('guest startup skips the account-only daily tasks overlay and requests', () => {
  const window = { SP_GUEST: true, Telegram: { WebApp: { initData: 'guest-token' } } };
  const fail = () => assert.fail('Guest startup must skip daily tasks');
  const document = { createElement: fail };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'dailyq.js'), 'utf8'), { window, document, fetch: fail, setInterval: fail });
  assert.equal(window.dqOpen, undefined);
});
