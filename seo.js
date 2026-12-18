'use strict';
// seo.js — Google uchun: /robots.txt va /sitemap.xml (server.js ulaydi).
// Matnli sahifalar ildizdagi oddiy .html fayllar: shashka-online.html (uz), shashki-online.html (ru), russian-checkers.html (en), qoidalar.html.
// Yangi ochiq sahifa qo'shilsa — PAGES ga yozing, sitemap o'zi yangilanadi.
const fs = require('fs'), path = require('path');
const SITE = 'https://shashkapro.uz';
const PAGES = [
  { loc: '/', file: 'index.html', pri: '1.0', freq: 'daily' },
  { loc: '/shashka-online.html', file: 'shashka-online.html', pri: '0.9', freq: 'weekly' },
  { loc: '/shashki-online.html', file: 'shashki-online.html', pri: '0.9', freq: 'weekly' },
  { loc: '/russian-checkers.html', file: 'russian-checkers.html', pri: '0.8', freq: 'weekly' },
  { loc: '/qoidalar.html', file: 'qoidalar.html', pri: '0.8', freq: 'monthly' }
];

function robots() {
  return 'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ' + SITE + '/sitemap.xml\n';
}

function sitemap() {
  const rows = PAGES.map(p => {
    let mod = '';
    try { mod = fs.statSync(path.join(__dirname, p.file)).mtime.toISOString().slice(0, 10); } catch (e) {}
    return '  <url><loc>' + SITE + p.loc + '</loc>' + (mod ? '<lastmod>' + mod + '</lastmod>' : '') +
      '<changefreq>' + p.freq + '</changefreq><priority>' + p.pri + '</priority></url>';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows.join('\n') + '\n</urlset>\n';
}

// true qaytarsa — javob berildi
function handle(req, res, url) {
  if (url.pathname === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    res.end(robots()); return true;
  }
  if (url.pathname === '/sitemap.xml') {
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    res.end(sitemap()); return true;
  }
  return false;
}

module.exports = { handle, robots, sitemap, PAGES, SITE };
