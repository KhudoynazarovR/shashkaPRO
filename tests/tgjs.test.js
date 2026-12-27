'use strict';
// Telegram skriptining o'z nusxasi va ketayotgan o'yinlar hisobi
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'tgj-')), JS = 'window.Telegram={WebApp:{initData:""}};//' + 'x'.repeat(21000); let body = JS, code = 200;
test('nusxa olinadi, sahifaga qo‘yiladi, buzuq javob olinmaydi, nusxa bo‘lmasa eski manzil', async () => {
  const s = http.createServer((q, r) => { r.statusCode = code; r.end(body); }); await new Promise(r => s.listen(0, r)); process.env.TGJS_URL = 'http://127.0.0.1:' + s.address().port + '/'; process.env.TGJS_FILE = path.join(D, 'd', 't.js');
  const T = require('../tgjs.js'), page = '<head>' + T.TAG + '</head>'; assert.equal(T.swap(page), page);
  body = '<html>xato</html>' + 'x'.repeat(21000); assert.equal(await T.refresh(), false); assert.equal(T.swap(page), page); body = JS; code = 500; assert.equal(await T.refresh(), false); code = 200;
  assert.equal(await T.refresh(), true); const h = T._t.h; assert(T.swap(page).includes('src="/tg-web-app.js?h=' + h + '"')); assert.equal(fs.readFileSync(process.env.TGJS_FILE, 'utf8'), JS);
  let got; const u = x => new URL('http://x/tg-web-app.js' + x); assert.equal(T.serve({}, {}, u('?h=' + h), (a, b, hd, tag, f) => { got = [hd, f().toString()]; }), true); assert.match(got[0]['Cache-Control'], /immutable/); assert.equal(got[1], JS);
  T.serve({}, {}, u('?h=eski'), (a, b, hd) => { got = [hd]; }); assert.equal(got[0]['Cache-Control'], 'no-cache'); assert.equal(T.serve({}, {}, new URL('http://x/'), null), false);
  body = 'yo‘q'; await T.refresh(); assert.equal(T._t.h, h); s.close(); fs.rmSync(D, { recursive: true, force: true });
});
test('ketayotgan odamlar o‘yini hisoblanadi; bot, efir, tugagan, boshlanmagan va tashlab ketilgani yo‘q', () => {
  const clients = new Map([['a', { id: 'a' }]]), R = require('../rooms.js').createRooms({ clients, send() {}, onFinish() {} }), now = Date.now(), g = o => ({ white: { clientId: 'a' }, black: { clientId: 'z' }, plies: 3, turnStartedAt: now, members: new Set(), ...o });
  [{}, { vsBot: true }, { relay: {} }, { finished: true }, { plies: 0 }, { turnStartedAt: now - 200000 }, { white: { clientId: 'y' } }, { black: null }].forEach((o, i) => R.rooms.set('r' + i, g(o))); assert.equal(R.liveGames(), 1); assert.equal(global.__liveGames(), 1); R.rooms.clear();
});
test.after(() => setTimeout(() => process.exit(), 50).unref());
