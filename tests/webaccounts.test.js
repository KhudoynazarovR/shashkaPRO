'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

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

async function boot(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-webacc-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const server = await startServer(t, dir), { api } = server;
  const post = async (route, body, headers = {}) => (await fetch(server.origin + route, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })).json();
  const google = async app => {
    const { data: start } = await api('/api/auth/gstart', { body: { app } });
    return { start, page: (await api('/api/auth/gcb?state=' + start.code + '&code=test')).data };
  };
  const telegram = async (id, headers) => {
    const start = await post('/api/auth/start', {}, headers);
    if (!start.code) return start;
    const said = once(server.cp, 'message');
    server.cp.send({ code: start.code, id });
    assert.equal((await said)[0].confirmed, true);
    return post('/api/auth/poll', { code: start.code });
  };
  return { ...server, post, google, telegram };
}
const stored = page => JSON.parse(JSON.parse(/setItem\("spAuth",("(?:[^"\\]|\\.)*")\)/.exec(page)[1]));

test('login va parol bilan hisob ochiladi, band login va xato parol rad etiladi', { timeout: 20000 }, async t => {
  const { api, post } = await boot(t);
  const { data: guest } = await api('/api/auth/guest', { body: { deviceKey: 'a'.repeat(64) } });
  const r = await post('/api/auth/register', { login: 'Ramazon_1', password: 'parol123' }, { 'x-sp-guest': guest.initData });
  assert.ok(r.user.id >= 900000000001); assert.equal(r.user.first_name, 'Ramazon_1');
  assert.equal((await api('/api/profile', { auth: r.initData })).status, 200);
  assert.equal((await api('/api/profile', { auth: guest.initData })).status, 401);   // mehmon natijasi ulangan
  assert.match((await post('/api/auth/register', { login: 'ramazon_1', password: 'boshqa12' })).error, /band/);
  assert.match((await post('/api/auth/register', { login: 'yangi_1', password: '123' })).error, /6 ta/);
  assert.match((await post('/api/auth/register', { login: 'a b', password: 'parol123' })).error, /Login/);
  assert.equal((await post('/api/auth/pass', { login: 'RAMAZON_1', password: 'parol123' })).user.id, r.user.id);
  assert.ok((await post('/api/auth/pass', { login: 'ramazon_1', password: 'xato1234' })).error);
  let last; for (let i = 0; i < 10; i++) last = await post('/api/auth/register', { login: 'ko_p' + i, password: 'parol123' }, { 'x-forwarded-for': '1.2.3.' + i + ', 9.9.9.9' });
  assert.ok(last.user);
  assert.match((await post('/api/auth/register', { login: 'ortiqcha', password: 'parol123' }, { 'x-forwarded-for': '5.5.5.5, 9.9.9.9' })).error, /ko‘p hisob/);
});

test('ilovada Google sessiyasi faqat sahifadagi kod bilan beriladi', { timeout: 20000 }, async t => {
  const { post, google } = await boot(t);
  const { start, page } = await google(true), pin = /id="pin">(\d{6})</.exec(page)[1];
  assert.deepEqual(await post('/api/auth/poll', { code: start.code }), { wait: true, pin: true });
  const wrong = String((Number(pin) + 1) % 1000000).padStart(6, '0');
  for (let i = 0; i < 4; i++) assert.equal((await post('/api/auth/poll', { code: start.code, pin: wrong })).bad, true);
  assert.equal((await post('/api/auth/poll', { code: start.code, pin: wrong })).error, 'expired');
  assert.equal((await post('/api/auth/poll', { code: start.code, pin })).error, 'expired');
});

test('Google hisobi: ism bir marta tanlanadi, Telegram hisobiga ulanadi, keyingi kirish o‘sha hisobni ochadi', { timeout: 20000 }, async t => {
  const { api, post, google, telegram } = await boot(t);
  const first = await google(false), g = stored(first.page);
  assert.match(first.page, /spFresh/);
  const named = await post('/api/auth/name', { name: ' <b>Ali  Vali ' }, { 'x-init-data': g.initData });
  assert.equal(named.user.first_name, 'bAli Vali');
  assert.ok((await post('/api/auth/name', { name: 'Yana' }, { 'x-init-data': named.initData })).error);
  const again = await google(false);
  assert.doesNotMatch(again.page, /spFresh/);
  assert.equal(stored(again.page).user.first_name, 'bAli Vali');   // Google'dagi ism ustiga yozilmaydi
  assert.equal((await post('/api/auth/refresh', { refresh: g.refresh })).user.first_name, 'bAli Vali');

  assert.equal((await api('/api/social/setpass', { auth: g.initData, body: { login: 'ali_vali', password: 'parol123' } })).data.ok, true);
  assert.equal((await post('/api/auth/start', {}, { 'x-sp-link': '1' })).error, 'auth');
  const tg = await telegram(1234, { 'x-sp-link': '1', 'x-init-data': named.initData });
  assert.equal(tg.user.id, 1234);
  assert.equal(stored((await google(false)).page).user.id, 1234);
  assert.equal((await post('/api/auth/pass', { login: 'ali_vali', password: 'parol123' })).user.id, 1234);
  assert.equal((await post('/api/auth/refresh', { refresh: g.refresh })).user.id, 1234);
  assert.equal((await telegram(5678)).user.id, 5678);   // oddiy Telegram kirishi o'zgarmagan
  // Telegram hisobi o'zini boshqasiga ulay olmaydi
  assert.equal((await post('/api/auth/start', {}, { 'x-sp-link': '1', 'x-init-data': tg.initData })).error, 'auth');
});

test('Google qaytish manzili doim asosiy domen, vaqtinchalik server manzili emas', () => {
  const { gRedirect } = require('../weblogin.js')._t, old = process.env.PUBLIC_URL;
  try {
    for (const u of ['', 'https://77-216-198-13.sslip.io', 'https://77-216-198-13.sslip.io/', 'https://shashkapro-eu.onrender.com', 'https://shashkapro.uz/']) {
      process.env.PUBLIC_URL = u; assert.equal(gRedirect(), 'https://shashkapro.uz/api/auth/gcb', u);
    }
  } finally { if (old === undefined) delete process.env.PUBLIC_URL; else process.env.PUBLIC_URL = old; }
});
