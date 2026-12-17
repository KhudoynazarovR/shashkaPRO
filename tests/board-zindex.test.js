'use strict';
// Partiya doskasi (#spBd) arena (#taP) va turnir (#tvP) sahifalari ustida ochilishi kerak — aks holda raqam bosilganda doska orqada qolib, ko'rinmaydi.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const z = (src, re) => Number((src.match(re) || [])[1] || 0);
test('doska arena va turnir sahifalaridan yuqorida', () => {
  const board = fs.readFileSync(path.join(root, 'board.js'), 'utf8');
  const bd = z(board, /ov\.id = 'spBd';[\s\S]{0,300}?z-index:(\d+)/);
  const ta = z(fs.readFileSync(path.join(root, 'tarena.js'), 'utf8'), /#taP\{position:fixed;inset:0;z-index:(\d+)/);
  const tvs = (fs.readFileSync(path.join(root, 'tview.js'), 'utf8') + fs.readFileSync(path.join(root, 'tvlink.js'), 'utf8')).match(/#tvP\{[^}]*?z-index:(\d+)/g).map(s => Number(s.match(/(\d+)$/)[1]));
  assert.ok(bd > ta, 'doska ' + bd + ' arena ' + ta + ' dan past');
  for (const tv of tvs) assert.ok(bd > tv, 'doska ' + bd + ' turnir ' + tv + ' dan past');
  const reel = z(board, /reelOpen=layer;\s*layer\.style\.cssText='position:fixed;inset:0;z-index:(\d+)/);
  assert.ok(reel > bd, 'tahlil oynasi doskadan yuqorida bo‘lishi kerak');
});
