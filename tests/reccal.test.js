const test = require('node:test'), assert = require('node:assert');
const { upcoming } = require('../reccal');
const NOW = Date.UTC(2026, 11, 23, 20, 0);   // Toshkent: 24-dekabr 01:00, payshanba
const rec = o => ({ id: 'r1', name: 'Viloyatlar kubogi', days: [6], hh: 20, mm: 0, tpl: { tc: '2+2', kind: 'arena', prize: 2000 }, ...o });
test('weekly tournament gives every Saturday at 20:00 Tashkent time', () => {
  const l = upcoming([rec()], NOW, 14);
  assert.deepStrictEqual(l.map(x => x.at), [Date.UTC(2026, 11, 26, 15), Date.UTC(2027, 0, 2, 15)]);
  assert.strictEqual(l[0].p, 2000);
});
test('paused, skipped, already created and past dates are left out', () => {
  assert.strictEqual(upcoming([rec({ pause: true })], NOW, 14).length, 0);
  assert.strictEqual(upcoming([rec({ skip: '2026-12-26' })], NOW, 7).length, 0);
  assert.strictEqual(upcoming([rec({ made: { '2026-12-26': 't1' } })], NOW, 7).length, 0);
  assert.strictEqual(upcoming([rec({ days: [4], hh: 0 })], NOW, 0).length, 0);
});

// ---- eslatma, ulashish, kunni o'tkazib yuborish ----
const { create } = require('../reccal');
const US = { 1: { name: 'Ali', elo: 1500, region: 'Surxondaryo', friends: ['2'] }, 2: { name: 'Vali', elo: 1700, region: 'Surxondaryo' }, 3: { name: 'Gani', elo: 1600, region: 'Buxoro' }, 7: { name: 'Taqiq', elo: 1, banned: true }, 8: { name: 'Yashirin', elo: 2000 }, 9: { name: 'Jim', elo: 1200 } };
function svc(tgReply) {
  const db = {}, sent = [], saved = [], L = [{ id: 'ab12cd', name: 'Viloyatlar kubogi', days: [0, 1, 2, 3, 4, 5, 6], hh: 20, mm: 0, tpl: { tc: '2+2', kind: 'arena', prize: 2000, duration: 60, flag: true } }];
  const c = create({ list: () => L, store: () => ({ db, saveSection: k => saved.push(k), users: () => US }), elo: u => (US[u] || {}).elo, region: u => (US[u] || {}).region || '', hidden: u => u === '8', fee: () => 10, tg: async (m, b) => { if (m === 'sendMessage') sent.push(b); return tgReply ? tgReply(m, b) : { ok: true }; }, allowed: u => u !== '9', appLink: () => 'https://t.me/x/app/', wait: f => f() });
  return { c, db, sent, saved, L };
}
const T = (o = {}) => ({ id: 't1', rec: 'ab12cd', name: 'Viloyatlar kubogi #1', tc: '2+2', prize: 2000, startAt: Date.now() + 36e5, players: new Map(), ...o });
test('eslatma tanlangan vaqtda boradi: yozilgan, xabarni o‘chirgan va boshqa vaqt tanlaganlarga bormaydi', async () => {
  const { c, db, sent, saved } = svc();
  for (const [u, m] of [['1', 'o'], ['2', '15'], ['3', 'o'], ['9', 'o']]) assert.equal(await c.remind(u, 'ab12cd', m), '');
  assert.equal(c.notify(T({ players: new Map([['3', {}]]) }), 'o'), 1);
  assert.equal(sent[0].chat_id, 1); assert.match(sent[0].text, /Ro‘yxat ochildi/); assert.equal(sent[0].reply_markup.inline_keyboard[0][0].url, 'https://t.me/x/app?startapp=lbt_t1');
  assert.equal(c.notify(T({ startAt: Date.now() + 9e5 }), '15'), 1); assert.equal(sent[1].chat_id, 2); assert.match(sent[1].text, /15 daqiqadan keyin/);
  assert.equal(await c.remind('1', 'ab12cd', ''), ''); assert.equal(c.notify(T(), 'o'), 1);   // faqat 3 qoldi (endi yozilmagan)
  assert.equal(typeof db.calRem, 'string'); assert.ok(saved.every(x => x === 'calRem')); assert.equal(c.notify(T({ rec: null }), 'o'), 0);
});
test('botni ochmagan odamga eslatma yoqilmaydi, bloklagan odamniki o‘chadi', async () => {
  const a = svc(() => ({ ok: false, error_code: 403 })); assert.match(await a.c.remind('1', 'ab12cd', 'o'), /Start/); assert.equal(a.db.calRem, undefined);
  let block = false; const b = svc(() => (block ? { ok: false, error_code: 403 } : { ok: true })); await b.c.remind('1', 'ab12cd', 'o'); block = true; b.c.notify(T(), 'o'); await new Promise(r => setImmediate(r));
  assert.equal(b.db.calRem, '{"ab12cd":{}}'); assert.match(await b.c.remind('1', 'yoq', 'o'), /topilmadi/);
});
test('mehmon eslatmani ko‘rmaydi; o‘tkazib yuborilgan kun faqat adminga ko‘rinadi va qaytariladi', () => {
  const { c, L } = svc(), day = c.view('1', true, false).list[1].k.slice(7), has = adm => c.view('1', false, adm).list.filter(x => x.k.endsWith(day));
  assert.equal(c.view('g_1', false, false).bell, false); assert.ok(c.skipDay('ab12cd', day));
  assert.equal(has(false).length, 0); assert.equal(has(true)[0].sk, 1); assert.equal(c.tour('cal:ab12cd:' + day), null);
  c.skipDay('ab12cd', day); assert.equal(has(false).length, 1); assert.deepEqual(L[0].skips, []); assert.equal(c.skipDay('ab12cd', 'x'), false);
});
test('ulashish matni va guruh e’loni uchun ko‘rinish', () => {
  const { c } = svc(), s = c.share('ab12cd'), day = c.view('1', true, false).list[1].k.slice(7), t = c.tour('cal:ab12cd:' + day);
  assert.match(s.text, /^Viloyatlar kubogi\n\d+-[a-z]+, 20:00 · 2\+2 · Arena\nSovrin: 2 000 tanga$/); assert.equal(c.share('zz'), null);
  t.annSentTo['-1'] = 5; assert.equal(c.tour('cal:ab12cd:' + day).annSentTo['-1'], 5); assert.equal(t.endAt - t.startAt, 36e5); assert.equal(c.tour('cal:ab12cd'), null);
  assert.match(JSON.stringify(require('fs').readFileSync(require('path').join(__dirname, '..', 'tposter.js'), 'utf8')), /cal_/);
});
test('kalendardagi sovrin foizlari to‘lov bilan bir xil', () => {
  const rd = f => /PZT = (\{[^}]*\})/.exec(require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8'))[1].replace(/\s/g, '');
  assert.equal(rd('tcal.js'), rd('lobby.js'));
});

// ---- oldindan yozilish («Qatnashaman») ----
const dayOf = c => c.view('1', true, false).list[1].k.slice(7);
test('yozilish faqat tanlangan kunga, bekor qilinadi; soni, do‘st, o‘rin va viloyat hisoblanadi', () => {
  const { c, saved } = svc(), day = dayOf(c); for (const u of ['1', '2', '3', '7', '8']) assert.equal(c.sign(u, 'ab12cd', day, true), '');
  const L = c.view('1', true, false).list, e = L.filter(x => x.c); assert.equal(e.length, 1); assert.deepEqual([e[0].k.slice(7), e[0].c, e[0].me, e[0].fr], [day, 3, 1, 1]);
  const w = c.who('1', 'ab12cd', day); assert.deepEqual([w.n, w.rank, w.fr, w.reg, w.rn], [3, 3, 1, 'Surxondaryo', 2]); assert.deepEqual(w.list.map(x => x.name), ['Vali', 'Gani', 'Ali']);
  assert.equal(c.view('g_1', false, false).list.find(x => x.c).me, undefined); assert.ok(saved.includes('calSign'));
  c.sign('1', 'ab12cd', day, false); assert.equal(c.who('1', 'ab12cd', day).n, 2);
  assert.match(c.sign('1', 'ab12cd', '2020-01-01', true), /ochilgan/); assert.match(c.sign('g_1', 'ab12cd', day, true), /topilmadi/);
});
test('ro‘yxat ochilganda bir marta qo‘shiladi; tangasi yetmagan xabar oladi va eslatma takrorlanmaydi', async () => {
  const { c, sent } = svc(), day = dayOf(c), got = []; for (const u of ['1', '2', '3', '9']) { c.sign(u, 'ab12cd', day, true); await c.remind(u, 'ab12cd', 'o'); }
  const join = u => { got.push(u); if (u === '3') throw new Error('x'); return u === '2' ? { need: 10 } : { ok: true, fee: 10 }; };
  const done = c.joinAll(T(), day, join); assert.deepEqual(got, ['1', '2', '3', '9']); assert.deepEqual([...done], ['1', '2', '9']);
  assert.deepEqual(sent.map(x => x.chat_id), [1, 2]); assert.match(sent[0].text, /yozildingiz[^]*10 tanga olindi/); assert.match(sent[1].text, /yetmagani[^]*10 tanga kerak/);
  assert.equal(c.notify(T(), 'o', done), 1); assert.equal(sent[2].chat_id, 3);
  assert.equal(c.joinAll(T(), day, join).size, 0); assert.equal(got.length, 4);
});
test('kun o‘tkazib yuborilsa yozilganlarga xabar boradi, ro‘yxat tozalanadi', () => {
  const { c, sent } = svc(), day = dayOf(c); c.sign('1', 'ab12cd', day, true); c.skipDay('ab12cd', day); assert.match(sent[0].text, /bo‘lmaydi/);
  c.skipDay('ab12cd', day); assert.equal(c.who('1', 'ab12cd', day).n, 0); assert.match(c.share('ab12cd', 'Buxoro').text, /Buxoro jamoasiga/);
});
test('oldindan yozilgan odamdan to‘lov oddiy qo‘shilishdagidek olinadi', () => {
  const s = require('fs').readFileSync(require('path').join(__dirname, '..', 'lobby.js'), 'utf8'), i = s.indexOf('  function calJoin('), code = s.slice(i, s.indexOf('\n  }\n', i) + 4), users = { 1: { name: 'Ali' }, 2: { name: 'B' }, 3: { name: 'C', banned: true } }, paid = [];
  const f = require('node:vm').runInNewContext('(' + code.trim() + ')', { require: () => ({ users: () => users }), economy: { chargeJoin: u => u === '2' ? { ok: false, need: 10 } : (paid.push(u), { ok: true, fee: 5 }) }, clubsApi: { inAny: () => false }, ratedGames: () => 0, cleanName: x => x, newArenaPlayer: m => ({ ar: 1, ...m }), newPlayer: m => m, ARENA_MAX_PLAYERS: 200, MAX_T_PLAYERS: 200, Set });
  const t = { type: 'arena', status: 'reg', players: new Map() }; assert.equal(f(t, '1').fee, 5); assert.equal(t.players.get('1').ar, 1); assert.ok(t.paid.has('1')); assert.equal(t.fee['1'], 5);
  assert.equal(f(t, '1').ok, undefined); assert.equal(f(t, '2').need, 10); assert.equal(f(t, '3').ok, undefined); assert.equal(f({ ...t, players: new Map(), clubIds: ['k'] }, '1').ok, undefined); assert.deepEqual(paid, ['1']); assert.equal(t.players.size, 1);
});
