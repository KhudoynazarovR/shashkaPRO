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
function svc(tgReply) {
  const db = {}, sent = [], saved = [], L = [{ id: 'ab12cd', name: 'Viloyatlar kubogi', days: [0, 1, 2, 3, 4, 5, 6], hh: 20, mm: 0, tpl: { tc: '2+2', kind: 'arena', prize: 2000, duration: 60, flag: true } }];
  const c = create({ list: () => L, store: () => ({ db, saveSection: k => saved.push(k) }), tg: async (m, b) => { if (m === 'sendMessage') sent.push(b); return tgReply ? tgReply(m, b) : { ok: true }; }, allowed: u => u !== '9', appLink: () => 'https://t.me/x/app/', wait: f => f() });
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
