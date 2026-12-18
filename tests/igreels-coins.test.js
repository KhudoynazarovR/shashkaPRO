'use strict';
// 🎬🪙 Instagram izohi uchun tanga: shaxsiy kod, har video uchun bir marta, bitta IG akkaunt — bitta Telegram akkaunt,
// izohlar sahifalab o'qiladi, /api/ig/reels kalit va izohlarni bermaydi.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const put = (f, exp) => { const k = path.join(root, f); require.cache[k] = { id: k, filename: k, loaded: true, exports: exp }; };

const KV = {}, sent = [], bal = {}, users = new Set(['11', '22', '33']);
put('store.js', { kvGet: async k => KV[k] || null, kvSet: async (k, v) => { KV[k] = JSON.parse(JSON.stringify(v)); return true; } });
put('gcard.js', { tg: async (m, p) => { sent.push([m, p]); return {}; } });
put('economy.js', { add: (id, n) => { if (!users.has(String(id))) return false; bal[id] = (bal[id] || 0) + n; return true; } });
delete require.cache[path.join(root, 'igsync.js')];
const IG = require(path.join(root, 'igsync.js'));

const TOKEN = 'EAA' + 'y'.repeat(60);
let COMMENTS = [], pages = 0;
global.fetch = async u => {
  const url = new URL(String(u)), J = d => ({ ok: true, status: 200, json: async () => d });
  if (url.pathname === '/me') return J({ user_id: '1784', username: 'shashkapro.uz' });
  if (url.pathname === '/me/media') return J({ data: [
    { id: 'v1', caption: 'Oq 3 yurishda yutadi\n#shashka', media_product_type: 'REELS', media_type: 'VIDEO', media_url: 'https://cdn/v1.mp4', thumbnail_url: 'https://cdn/v1.jpg', permalink: 'https://www.instagram.com/reel/V1/', comments_count: COMMENTS.length, like_count: 1200 },
    { id: 'p1', caption: 'Rasm', media_type: 'IMAGE', comments_count: 1, like_count: 3 }] });
  if (url.pathname === '/v1/comments') {
    pages++;
    const after = Number(url.searchParams.get('after') || 0), part = COMMENTS.slice(after, after + 50);
    return J({ data: part, paging: after + 50 < COMMENTS.length ? { cursors: { after: String(after + 50) }, next: 'x' } : {} });
  }
  if (url.pathname === '/p1/comments') return J({ data: [{ id: 'px', text: 'kod', username: 'ali' }] });
  return { ok: false, status: 400, json: async () => ({ error: { message: 'nomaʼlum' } }) };
};

async function connect() {
  IG._t.reset(); for (const k of Object.keys(KV)) delete KV[k];
  KV.ig = { token: TOKEN, host: 'ig', at: 1, user: { id: '1784', username: 'shashkapro.uz' }, media: [], cm: {} };
}

test('kod: SP-XXXX, har odamga bitta va doimiy, chalkash belgilarsiz', async () => {
  await connect();
  const a = await IG.codeOf('11', true), b = await IG.codeOf('22', true);
  assert.match(a, /^SP-[2-9A-HJ-KM-NP-Z]{4}$/);
  assert.notEqual(a, b);
  assert.equal(await IG.codeOf('11', true), a);
  assert.equal(await IG.codeOf('99', false), '');
});

test('izohdan kod topiladi: har xil yozilishi', () => {
  assert.deepEqual(IG.findCodes('zo‘r! SP-4KX9'), ['SP-4KX9']);
  assert.deepEqual(IG.findCodes('sp 4kx9 va sp4kx8'), ['SP-4KX9', 'SP-4KX8']);
  assert.deepEqual(IG.findCodes('spammer spare'), []);
});

test('tanga: video uchun bir marta, rasm hisobga olinmaydi, egasiga xabar', async () => {
  await connect();
  const c11 = await IG.codeOf('11', true);
  COMMENTS = [{ id: 'a1', text: 'Zo‘r ' + c11, username: 'Ali' }, { id: 'a2', text: 'yana ' + c11.toLowerCase(), username: 'ali' }];
  sent.length = 0;
  const r = await IG.poll();
  assert.equal(r.coins, 1);
  assert.equal(bal['11'], IG.COIN);
  assert.equal(IG.COIN, 50);
  const dm = sent.find(s => s[0] === 'sendMessage' && s[1].chat_id === '11');
  assert.ok(dm && /\+50 tanga/.test(dm[1].text));
  COMMENTS.push({ id: 'a3', text: c11, username: 'ali' });
  await IG.poll();
  assert.equal(bal['11'], 50, 'ikkinchi marta berilmaydi');
});

test('bitta Instagram akkaunti boshqa Telegram akkauntiga tanga olib bera olmaydi', async () => {
  await connect(); for (const k of Object.keys(bal)) delete bal[k];
  const c11 = await IG.codeOf('11', true), c22 = await IG.codeOf('22', true);
  COMMENTS = [{ id: 'b1', text: c11, username: 'vali' }, { id: 'b2', text: c22, username: 'vali' }];
  await IG.poll();
  assert.equal(bal['11'], 50); assert.equal(bal['22'], undefined);
});

test('50 tadan ortiq izoh sahifalab o‘qiladi', async () => {
  await connect(); for (const k of Object.keys(bal)) delete bal[k];
  const c33 = await IG.codeOf('33', true);
  COMMENTS = Array.from({ length: 120 }, (_, i) => ({ id: 'n' + i, text: 'oddiy', username: 'u' + i }));
  COMMENTS[115] = { id: 'n115', text: 'mana ' + c33, username: 'soli' };
  pages = 0; const r = await IG.poll();
  assert.equal(pages, 3); assert.equal(r.fresh, 121);   // 120 video izohi + 1 rasm izohi assert.equal(bal['33'], 50);
});

test('/api/ig/reels: videolar, kod va olingan belgisi; kalit va izohlar chiqmaydi', async () => {
  await connect(); for (const k of Object.keys(bal)) delete bal[k];
  const c11 = await IG.codeOf('11', true);
  COMMENTS = [{ id: 'd1', text: c11, username: 'ali' }];
  await IG.poll();
  let out = null;
  const send = (res, code, obj) => { out = { code, obj }; };
  await IG.http({ method: 'GET', headers: { 'x-init-data': 'ok' } }, {}, new URL('http://x/api/ig/reels'), { send, verifyInitData: d => d === 'ok' ? { id: 11 } : null });
  assert.equal(out.code, 200);
  assert.equal(out.obj.code, c11); assert.equal(out.obj.coin, 50);
  assert.deepEqual(out.obj.items.map(m => m.id), ['v1']);
  assert.equal(out.obj.items[0].vu, 'https://cdn/v1.mp4');
  assert.deepEqual(out.obj.done, ['v1']);
  const raw = JSON.stringify(out.obj);
  assert.ok(!raw.includes(TOKEN) && !raw.includes('d1'));
  await IG.http({ method: 'GET', headers: {} }, {}, new URL('http://x/api/ig/reels'), { send, verifyInitData: () => null });
  assert.equal(out.obj.code, ''); assert.deepEqual(out.obj.done, []); assert.equal(out.obj.items.length, 1);
});

test('server: igreels.js sahifaga ulanadi, igsync.js tashqaridan o‘qilmaydi', () => {
  const src = require('node:fs').readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.match(src, /<script src="\/igreels\.js" defer><\/script>/);
  assert.match(src, /const BLOCKED = new Set\(\[[^\]]*"igsync\.js"/);
  const eco = require('node:fs').readFileSync(path.join(root, 'economy.js'), 'utf8');
  assert.match(eco, /p\.startsWith\('\/api\/ig\/'\)\) return require\('\.\/igsync'\)\.http/);
});

test('qator «Tavsiya etilgan raqib» (#hxRec, order 5) dan oldin turadi', () => {
  const src = require('node:fs').readFileSync(path.join(root, 'igreels.js'), 'utf8');
  assert.match(src, /#hzHero #igRl\{order:5!important;grid-column:1\/-1!important/);
  const hx = require('node:fs').readFileSync(path.join(root, 'homex.js'), 'utf8');
  assert.match(hx, /#hxRec\{order:5!important\}/);
});

test('izohga javob: tanga berilganda shashkapro.uz nomidan «+50 tanga» javobi yoziladi', async () => {
  await connect(); for (const k of Object.keys(bal)) delete bal[k];
  const c22 = await IG.codeOf('22', true), posts = [];
  const old = global.fetch;
  global.fetch = async (u, o) => { const url = new URL(String(u)); if (o && o.method === 'POST') { posts.push([url.pathname, url.searchParams.get('message')]); return { ok: true, status: 200, json: async () => ({ id: 'r1' }) }; } return old(u, o); };
  COMMENTS = [{ id: 'e1', text: 'zo‘r ' + c22, username: 'sardor', timestamp: new Date().toISOString() }];
  const r = await IG.poll();
  global.fetch = old;
  assert.equal(r.replies, 1);
  assert.deepEqual(posts[0], ['/e1/replies', '@sardor +50 tanga hisobingizga tushdi. Rahmat!']);
  assert.equal(JSON.parse(JSON.stringify(KV.igcoin)).rq.length, 0);
});

test('ruxsat yo‘q bo‘lsa — javoblar to‘xtaydi, adminga bir marta xabar, /ig sababini ko‘rsatadi', async () => {
  await connect(); for (const k of Object.keys(bal)) delete bal[k];
  process.env.ADMIN_IDS = '7';
  const c33 = await IG.codeOf('33', true); let tries = 0;
  const old = global.fetch;
  global.fetch = async (u, o) => { if (o && o.method === 'POST') { tries++; return { ok: false, status: 403, json: async () => ({ error: { message: '(#10) Application does not have permission for this action' } }) }; } return old(u, o); };
  COMMENTS = [{ id: 'f1', text: c33, username: 'nodir' }]; sent.length = 0;
  await IG.poll(); await IG.poll();
  global.fetch = old;
  assert.equal(tries, 1, 'ikkinchi marta urinmaydi');
  assert.equal(bal['33'], 50, 'tanga baribir beriladi');
  assert.equal(sent.filter(s => s[1].chat_id === '7' && /ruxsat/.test(s[1].text)).length, 1);
  assert.match(await IG.status(), /Izohlarga javob: ⛔/);
});

test('savolga javob: kodsiz «tanga» so‘ralgan izohga, har videoda bir marta, faqat yoqilgandan keyin', async () => {
  await connect();
  const posts = [], old = global.fetch;
  global.fetch = async (u, o) => { const url = new URL(String(u)); if (o && o.method === 'POST') { posts.push(url.pathname); return { ok: true, status: 200, json: async () => ({}) }; } return old(u, o); };
  COMMENTS = [{ id: 'q0', text: 'tanga qayerdan olinadi', username: 'eski', timestamp: '2020-01-01T00:00:00+0000' }];
  await IG.poll();   // birinchi tekshiruv — boshlanish vaqti belgilanadi, eski izohga javob yo'q
  const now = new Date(Date.now() + 1000).toISOString();
  COMMENTS.push({ id: 'q1', text: 'Tanga qayerdan olinadi?', username: 'aziz', timestamp: now }, { id: 'q2', text: 'kod qanaqa kod', username: 'bek', timestamp: now }, { id: 'q3', text: 'zo‘r video', username: 'olim', timestamp: now });
  await IG.poll();
  global.fetch = old;
  assert.deepEqual(posts, ['/q1/replies']);
});
