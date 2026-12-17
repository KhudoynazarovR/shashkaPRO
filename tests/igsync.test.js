'use strict';
// 📸 igsync: kalit faqat admin va shaxsiy chatda saqlanadi, xabar o'chiriladi, kalit javoblarda chiqmaydi; izohlar o'qiladi.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const put = (f, exp) => { const k = path.join(root, f); require.cache[k] = { id: k, filename: k, loaded: true, exports: exp }; };

const KV = {}, sent = [];
put('store.js', { kvGet: async k => KV[k] || null, kvSet: async (k, v) => { KV[k] = JSON.parse(JSON.stringify(v)); return true; } });
put('gcard.js', { tg: async (m, p) => { sent.push([m, p]); return {}; } });
delete require.cache[path.join(root, 'igsync.js')];
const IG = require(path.join(root, 'igsync.js'));

const TOKEN = 'IGAA' + 'x'.repeat(60);
let calls = [], MODE = 'ig';
global.fetch = async u => {
  const url = new URL(String(u)); calls.push(url.pathname);
  assert.equal(url.searchParams.get('access_token'), TOKEN);
  const J = d => ({ ok: true, status: 200, json: async () => d });
  const fb = url.hostname === 'graph.facebook.com'; calls[calls.length - 1] = (fb ? 'fb:' : '') + url.pathname;
  if (MODE === 'fb' && !fb) return { ok: false, status: 400, json: async () => ({ error: { message: 'Invalid OAuth access token' } }) };
  if (fb && url.pathname === '/17841429611735567') return J({ id: '17841429611735567', username: 'shashkapro.uz' });
  if (fb && url.pathname === '/17841429611735567/media') return J({ data: [{ id: 'm1', comments_count: 1 }] });
  if (fb && url.pathname === '/m1/comments') return J({ data: [{ id: 'c9', text: 'SP-9', username: 'soli' }] });
  if (url.pathname === '/me') return J({ user_id: '1784', username: 'shashkapro.uz' });
  if (url.pathname === '/me/media') return J({ data: [{ id: 'm1', caption: 'Tuzoq', media_product_type: 'REELS', permalink: 'https://www.instagram.com/reel/AB/', comments_count: 2 }, { id: 'm2', comments_count: 0 }] });
  if (url.pathname === '/m1/comments') return J({ data: [{ id: 'c1', text: 'SP-1234', username: 'ali' }, { id: 'c2', text: 'zo‘r', username: 'vali' }] });
  return { ok: false, status: 400, json: async () => ({ error: { message: 'nomaʼlum' } }) };
};
process.env.ADMIN_IDS = '7';
const msg = (from, type, text) => ({ from: { id: from }, chat: { id: from, type }, message_id: 55, text });

test('admin emas — buyruq ishlamaydi', async () => {
  IG._t.reset(); sent.length = 0;
  assert.equal(await IG.cmd(msg(9, 'private', '/igtoken ' + TOKEN), '/igtoken ' + TOKEN, '/igtoken'), false);
  assert.equal(sent.length, 0); assert.equal(KV.ig, undefined);
});

test('guruhda yuborilsa — o‘chiriladi va saqlanmaydi', async () => {
  IG._t.reset(); sent.length = 0;
  const m = msg(7, 'group', '/igtoken ' + TOKEN); m.chat.id = -100;
  await IG.cmd(m, m.text, '/igtoken');
  assert.deepEqual(sent[0], ['deleteMessage', { chat_id: -100, message_id: 55 }]);
  assert.equal(KV.ig, undefined);
});

test('shaxsiy chatda — saqlanadi, izohlar o‘qiladi, kalit xabarlarda yo‘q', async () => {
  IG._t.reset(); sent.length = 0; calls = [];
  await IG.cmd(msg(7, 'private', '/igtoken ' + TOKEN), '/igtoken ' + TOKEN, '/igtoken');
  assert.equal(sent[0][0], 'deleteMessage');
  assert.equal(KV.ig.token, TOKEN); assert.equal(KV.ig.user.username, 'shashkapro.uz');
  assert.deepEqual(calls, ['/me', '/me/media', '/m1/comments']);   // izohsiz video qayta so'ralmaydi
  assert.equal(Object.keys(KV.ig.cm).length, 2); assert.equal(KV.ig.cm.c1.u, 'ali');
  for (const [, p] of sent) assert.ok(!JSON.stringify(p).includes(TOKEN), 'kalit javobda chiqmasin');
  calls = []; const r = await IG.poll();
  assert.deepEqual(calls, ['/me/media']); assert.equal(r.fresh, 0);   // izohlar soni o'zgarmagan — qayta o'qilmaydi
  sent.length = 0; await IG.cmd(msg(7, 'private', '/ig'), '/ig', '/ig');
  assert.match(sent[0][1].text, /@shashkapro\.uz/); assert.match(sent[0][1].text, /izohlar: 2/);
  assert.ok(!sent[0][1].text.includes(TOKEN));
});

test('noto‘g‘ri kalit — saqlanmaydi', async () => {
  IG._t.reset(); delete KV.ig; sent.length = 0;
  await IG.cmd(msg(7, 'private', '/igtoken salom'), '/igtoken salom', '/igtoken');
  assert.equal(KV.ig, undefined); assert.match(sent[sent.length - 1][1].text, /kalitga o‘xshamaydi/);
});

test('Unified login (system-user) kaliti — graph.facebook.com orqali, muddatsiz', async () => {
  IG._t.reset(); delete KV.ig; sent.length = 0; calls = []; MODE = 'fb';
  await IG.cmd(msg(7, 'private', '/igtoken ' + TOKEN), '/igtoken ' + TOKEN, '/igtoken');
  assert.equal(KV.ig.host, 'fb'); assert.equal(KV.ig.exp, 0); assert.equal(KV.ig.user.username, 'shashkapro.uz');
  assert.deepEqual(calls, ['/me', 'fb:/17841429611735567', 'fb:/17841429611735567/media', 'fb:/m1/comments']);
  assert.equal(KV.ig.cm.c9.u, 'soli');
  assert.equal(await IG.refresh(true), false);   // muddatsiz kalit yangilanmaydi
  sent.length = 0; await IG.cmd(msg(7, 'private', '/ig'), '/ig', '/ig');
  assert.match(sent[0][1].text, /muddatsiz/);
  MODE = 'ig';
});
