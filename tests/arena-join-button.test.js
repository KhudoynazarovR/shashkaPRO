'use strict';
// Arena «Qatnashish» tugmasi: ikki marta bosish pauzaga qaytarmasligi, xato ko'rinishi, viloyat so'rovi to'smasligi.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('join button is locked until the server answers; pause asks for confirmation',()=>{
  const s=src('tarena.js');
  assert(s.includes("if (joinWait && Date.now() - joinWait.at < 6000) return;"));
  assert(s.includes('⏳ QO‘SHILMOQDA…'));
  assert(/a === 'pause'\) \{ if \(confirm\(/.test(s));
});
test('failed region lookup does not block joining',()=>{
  const s=src('tarena.js');
  assert(s.includes("if (!v || v.error || v.my) return send({ type: 'lbTJoin', tid: tid0 });"));
});
test('server errors are shown on the tournament page and unlock the button',()=>{
  const s=src('lobbyclient.js');
  assert(s.includes('$("taP") || Date.now() - (window.__siAt || 0) < 5000)) { if ($("taP") && window.__taJoinFail) window.__taJoinFail();'));
});
