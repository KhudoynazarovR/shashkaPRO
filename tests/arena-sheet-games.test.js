'use strict';
// Arena: natijalar ism ostida qatorlarga tushadi, har raqam o'sha o'yinni ochadi; top-3 profil rasmi bilan.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('har raqam oxiridan indeksi bilan bosiladigan bo‘ladi',()=>{
  const t=src('tarena.js'),code=t.slice(t.indexOf('function sheetHtml'),t.indexOf('var css'));
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const html=vm.runInNewContext(code+';sheetHtml',{esc})('20D','77');
  assert.deepEqual([...html.matchAll(/data-k="(\d+)"/g)].map(m=>m[1]),['2','1','0']);
  assert.match(html,/class="f" data-a="sg" data-u="77" data-k="0">4</);
  assert(!/white-space:nowrap;direction:rtl/.test(t),'eski bir qatorli kesish qolmagan');
  assert(t.includes("if (a === 'sg') { sgOpen(")&&t.includes("send({ type: 'lbTGame', tid: String(cur), uid: String(su), ai: sk })"));
  // jadval yangilanganda ham bosish yo'qolmasin: barmoq qo'yilganda eslab qolinadi, jadval faqat o'zgarganda chiziladi
  assert(t.includes("P.addEventListener('pointerdown'")&&t.includes("P.addEventListener('pointerup'"));
  assert(t.includes("function setHtml(el, h) { if (el && el.__h !== h)")&&t.includes("setHtml(g('taRows'),"));
  assert(!/g\('taRows'\)\.innerHTML =/.test(t));
  assert((t.match(/#taP \.taTop\{/g)||[]).length===1,'sarlavha klassi bilan to‘qnashuv yo‘q');
  assert(t.includes('class="taTp3"')&&t.includes('class="taTim"')&&t.includes('src="/api/av/\'+encodeURIComponent(id)'));
});
test('server har o‘yinni saqlaydi va oxiridan indeks bo‘yicha topadi',()=>{
  const s=src('lobby.js');
  assert(s.includes("p.ag = (p.ag || []).concat([{ rid: room.id, opp: String(color === 'white' ? pb.uid : pw.uid), col: color === 'white' ? 'w' : 'b', r: kind[0], oe: color === 'white' ? eB : eW, pl: room.plies || 0, at: now }]).slice(-120)"));
  assert(s.includes(".slice(-120); }")&&s.includes("sheet: (p.sheet || '').slice(-120)"));
  const ag=[{rid:'a',opp:'1',col:'w'},{rid:'b',opp:'2',col:'b'},{rid:'c',opp:'3',col:'w'}];
  const pick=ai=>{const x=Number.isInteger(ai)&&ai>=0?ag[ag.length-1-ai]:null;return x&&x.rid&&x.opp?x:null;};
  assert.equal(pick(0).rid,'c');assert.equal(pick(2).rid,'a');assert.equal(pick(3),null);assert.equal(pick(-1),null);
  assert(s.includes("ag[ag.length-1-ai]"));
});
test('mijoz arena javobini ham qabul qiladi',()=>{
  assert(src('lobbyclient.js').includes("(req.arena||String(window.__tvCur)===req.tid)&&m.tid===req.tid&&m.uid===req.uid&&(req.arena?m.ai===req.ai:m.round===req.round)"));
});

test('arena: to‘liq kenglik, medal rangi faqat tugaganda, qisqa kutish yozuvi', () => {
  const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
  const s = fs.readFileSync(path.join(__dirname, '..', 'tarena.js'), 'utf8');
  assert.match(s, /#taP \.taSc\{background:#15110d\}/);
  assert.match(s, /#taP #taRows\{margin:0;/);
  assert.match(s, /md = fin && !npl && i < 3/);
  assert.match(s, /SPIN \+ 'Raqib kutilmoqda'/);
  assert.doesNotMatch(s, /Hozir bo‘sh raqib yo‘q/);
});

test('o‘yinchi oynasi: server o‘yinlarni oxiridan, natija va raqib bilan qaytaradi', () => {
  const s = src('lobby.js'), a = s.indexOf("if(m.type==='lbTPlayer'){"), b = s.indexOf("if(m.type==='lbTGame'){");
  assert(a > 0 && b > a);
  const body = s.slice(a, b);
  const run = vm.runInNewContext('(function(m,c,t0,uid,send,economy,olyElo){' + body + '})', {});
  const players = new Map([['5', { uid: '5', name: 'Ali', sheet: '20D', ag: [{ rid: 'r1', opp: '6', col: 'w', r: 'w', oe: 1700, pl: 40, at: 1 }, { rid: 'r2', opp: '7', col: 'b' }, { rid: 'r3', opp: '6', col: 'w', r: 'w', pl: 50 }], wins: 2, draws: 0, losses: 1 }], ['6', { uid: '6', name: 'Vali' }], ['7', { uid: '7', name: 'Soli' }]]);
  const out = []; const c = { ws: {}, lb: {} };
  run({ type: 'lbTPlayer', tid: 't', uid: '5' }, c, { type: 'arena', players }, '1', (w, x) => out.push(x), { isAdmin: () => false }, () => 1500);
  const g = out[0].games;
  assert.deepEqual(JSON.parse(JSON.stringify(g.map(x => [x.ai, x.v, x.f, x.r, x.on, x.c]))), [[0, 4, 1, 'w', 'Vali', 'w'], [1, 0, 0, 'l', 'Soli', 'b'], [2, 2, 0, 'w', 'Vali', 'w']]);
  assert.equal(g[2].oe, 1700); assert.equal(g[1].oe, 1500); assert.equal(out[0].losses, 1);
  const c2 = { ws: {}, lb: {} }; out.length = 0;
  run({ type: 'lbTPlayer', tid: 't', uid: '99' }, c2, { type: 'arena', players }, '1', (w, x) => out.push(x), { isAdmin: () => false }, () => 1500);
  assert.equal(out[0].error, 'O‘yinchi topilmadi');
  const t = src('tarena.js');
  assert(t.includes("psOpen(pr.getAttribute('data-pu')") && t.includes('data-pu="') && src('lobbyclient.js').includes('new CustomEvent("lbTPlayer"'));
});
