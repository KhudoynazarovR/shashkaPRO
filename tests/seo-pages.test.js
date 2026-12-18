'use strict';
// 🔎 Google uchun: robots.txt, sitemap.xml va matnli sahifalar
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), SEO = require(path.join(root, 'seo.js'));
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('robots.txt: hammasi ochiq, /api/ yopiq, sitemap ko‘rsatilgan', () => {
  const r = SEO.robots();
  assert.match(r, /User-agent: \*/); assert.match(r, /Disallow: \/api\//);
  assert.match(r, /Sitemap: https:\/\/shashkapro\.uz\/sitemap\.xml/);
});

test('sitemap.xml: har bir sahifa bor va fayli mavjud', () => {
  const x = SEO.sitemap();
  assert.match(x, /^<\?xml/);
  for (const p of SEO.PAGES) {
    assert.ok(x.includes('<loc>https://shashkapro.uz' + p.loc + '</loc>'), p.loc);
    assert.ok(fs.existsSync(path.join(root, p.file)), p.file);
  }
});

test('handle(): /robots.txt va /sitemap.xml javob beradi, boshqasiga tegmaydi', () => {
  const mk = () => ({ h: null, b: '', writeHead(c, h) { this.c = c; this.h = h; }, end(b) { this.b = b; } });
  let r = mk(); assert.equal(SEO.handle({}, r, new URL('http://x/robots.txt')), true); assert.match(r.h['Content-Type'], /text\/plain/);
  r = mk(); assert.equal(SEO.handle({}, r, new URL('http://x/sitemap.xml')), true); assert.match(r.h['Content-Type'], /xml/);
  assert.equal(SEO.handle({}, mk(), new URL('http://x/index.html')), false);
});

test('sahifalar: sarlavha, tavsif, canonical, H1, o‘yin tugmalari', () => {
  for (const p of SEO.PAGES.filter(p => p.file !== 'index.html')) {
    const s = read(p.file);
    assert.match(s, /<title>[^<]{20,}<\/title>/, p.file);
    assert.match(s, /<meta name="description" content="[^"]{60,}"/, p.file);
    assert.ok(s.includes('<link rel="canonical" href="https://shashkapro.uz' + p.loc + '">'), p.file);
    assert.equal((s.match(/<h1>/g) || []).length, 1, p.file);
    assert.ok(s.includes('href="https://t.me/DraughtsPRObot"'), p.file);
  }
});

test('server: yo‘llar ulangan, seo.js tashqaridan o‘qilmaydi, bosh sahifa nomi yangilangan', () => {
  const s = read('server.js');
  assert.match(s, /url\.pathname === "\/robots\.txt" \|\| url\.pathname === "\/sitemap\.xml"/);
  assert.match(s, /const BLOCKED = new Set\(\[\s*"seo\.js"/);
  const i = read('index.html');
  assert.match(i, /<title>ShashkaPRO — shashka online o‘ynash/);
  assert.ok(i.includes('<link rel="canonical" href="https://shashkapro.uz/">'));
});
