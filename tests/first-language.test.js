const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), src = fs.readFileSync(path.join(root, 'i18n.js'), 'utf8');

function run({ store = {}, lang = 'ru-RU', tg, ua = 'Mozilla/5.0', search = '' } = {}) {
  const ready = [];
  const w = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    navigator: { language: lang, userAgent: ua }, location: { search, reload() {} }, addEventListener() {}, Telegram: tg,
    document: { readyState: 'loading', body: null, write() {}, documentElement: {}, addEventListener: (e, f) => ready.push(f.name) }
  };
  w.window = w; vm.runInNewContext(src, w);
  return { w, store, asks: ready.includes('firstLang') };
}
function dict(l) { let o; new Function('SPI18N', fs.readFileSync(path.join(root, 'i18n-' + l + '.js'), 'utf8'))((d, r) => { o = [d, r]; }); return o; }

test('yangi kiruvchidan til so‘raladi, tanlamay yopsa — yana so‘raladi', () => {
  const a = run(); assert.equal(a.asks, true); assert.equal(a.w.SP_LANG, 'ru');
  assert.equal(run({ store: a.store }).asks, true);
});
test('tili tanlangan yoki avvaldan foydalanayotgan odamga oyna chiqmaydi', () => {
  assert.equal(run({ store: { spLang: 'uz' } }).asks, false);
  assert.equal(run({ store: { sp_s2: '{"lang":"uz"}' } }).asks, false);
});
test('qidiruv botlariga oyna chiqmaydi', () => assert.equal(run({ ua: 'Googlebot/2.1' }).asks, false));
test('ichki doska oynasida so‘ralmaydi', () => assert.equal(run({ search: '?emb=1' }).asks, false));
test('turk tilidagi telefon turkcha ochiladi', () => {
  assert.equal(run({ lang: 'tr-TR' }).w.SP_LANG, 'tr');
  assert.equal(run({ tg: { WebApp: { initData: 'x', initDataUnsafe: { user: { language_code: 'tr' } } } } }).w.SP_LANG, 'tr');
});
test('qozoq, qirg‘iz, tojik telefonlari o‘z tilida ochiladi', () => {
  for (const l of ['kk', 'ky', 'tg']) assert.equal(run({ lang: l }).w.SP_LANG, l);
});
test('xitoy va yapon telefonlari o‘z tilida ochiladi', () => {
  assert.equal(run({ lang: 'zh-CN' }).w.SP_LANG, 'zh'); assert.equal(run({ lang: 'ja-JP' }).w.SP_LANG, 'ja');
});
test('hamma lug‘at bir xil kalitlarga ega, # soni mos', () => {
  const D = { ru: dict('ru'), en: dict('en'), tr: dict('tr'), kk: dict('kk'), ky: dict('ky'), tg: dict('tg'), zh: dict('zh'), ja: dict('ja') }, h = (s) => (s.match(/#/g) || []).length;
  for (const l of ['en', 'tr', 'kk', 'ky', 'tg', 'zh', 'ja']) for (const k of Object.keys(D[l][0])) assert.ok(k in D.ru[0], l + ': ' + k);
  for (const l in D) {
    D[l][1].forEach((r) => new RegExp(r[0]));
    for (const k in D[l][0]) { const v = D[l][0][k]; assert.ok(typeof v === 'string' && v.length, l + ': ' + k); if (k.includes('#')) assert.equal(h(v), h(k), l + ': ' + k); }
  }
});
test('tanga belgisi tarjimada yo‘qolmaydi', () => {
  for (const l of ['ru', 'en', 'tr', 'kk', 'ky', 'tg', 'zh', 'ja']) { const d = dict(l)[0]; for (const k in d) if (k.startsWith('🪙')) assert.ok(d[k].startsWith('🪙'), l + ': ' + k); }
});
test('tarjima o‘zini qayta tarjima qilib cheksiz aylanmaydi (sahifa qotib qoladi)', () => {
  for (const l of ['en', 'tr', 'ru', 'kk', 'ky', 'tg', 'zh', 'ja']) {
    const { w } = run({ store: { spLang: l } });
    Object.assign(w, { MutationObserver: class { observe() {} }, queueMicrotask() {} });
    vm.runInNewContext(fs.readFileSync(path.join(root, 'i18n-' + l + '.js'), 'utf8'), w);
    for (const k in dict(l)[0]) { let s = k, n = 0; while (n < 6) { const x = w.spT(s); if (x === s) break; s = x; n++; } assert.ok(n < 6, l + ': ' + k + ' => ' + s); }
  }
});
