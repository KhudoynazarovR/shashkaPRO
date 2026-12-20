'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const users = {}, clients = new Map();
function stub(file, exports) {
  const filename = require.resolve('../' + file);
  require.cache[filename] = { filename, id:filename, loaded:true, exports };
}
stub('store', { db:{}, users:()=>users, isReady:()=>true, save(){}, avOf:()=>false });
stub('auth', { verifyInitData:id=>({ id, first_name:users[id].name }) });
stub('gcard', { tg:async ()=>{} });
for (const file of ['memroom','duoroom','rpsroom']) stub(file, { rooms:new Map() });
const M = require('../mgplay'), room = require('../ugroom');
const { Q, GAD } = M._gad;
function conn(uid) {
  const out = [];
  const c = { id:uid, out, lb:{ uid, tg:true, name:'P' + uid }, ws:{ readyState:1, send:s=>out.push(JSON.parse(s)) } };
  clients.set(uid, c); users[uid] = { name:c.lb.name };
  return c;
}
test.beforeEach(()=>{
  global.spLobby = { refreshUg(){}, ugAvailable:()=>true, quickBlocked:()=>false, pushUid:(id,m)=>{ clients.get(id).out.push(m); return 1; } };
});
test.afterEach(()=>{
  for (const r of room.rooms.values()) { clearTimeout(r.tmr); clearTimeout(r.nsT); }
  room.rooms.clear(); Q.clear(); GAD.clear(); clients.clear(); delete global.spLobby;
});
const search = c=>M.handle(c, { type:'mgQueue', g:'ug', tc:'3+2' });
const pair = ()=>{
  const a = conn('11'), b = conn('22');
  search(a); search(b);
  const r = [...room.rooms.values()][0];
  return { a, b, r };
};
test('two players: queue -> mgGo -> join -> move -> both see state', ()=>{
  const { a, b, r } = pair();
  assert.ok(r, 'xona ochildi');
  assert.equal(a.out.at(-1).id, 'mx:ug:' + r.code);
  assert.equal(b.out.at(-1).id, a.out.at(-1).id);
  for (const c of [a, b]) room.handle(c, { type:'ugJoin', init:c.id, code:r.code });
  assert.ok(r.p.every(x => x.ws));
  const white = r.p.find(x => x.side === 1), wc = white.uid === '11' ? a : b, bc = wc === a ? b : a;
  room.handle(wc, { type:'ugMove', code:r.code, from:3, to:4 });
  assert.equal(bc.out.at(-1).ply, 1);
});
test('rejected move (not your turn) is answered with current state, not silence', ()=>{
  const { a, b, r } = pair();
  for (const c of [a, b]) room.handle(c, { type:'ugJoin', init:c.id, code:r.code });
  const black = r.p.find(x => x.side === 2), bc = black.uid === '11' ? a : b;
  const n = bc.out.length;
  room.handle(bc, { type:'ugMove', code:r.code, from:60, to:61 });
  assert.equal(bc.out.length, n + 1);
  assert.equal(bc.out.at(-1).ply, 0);
});
test('stale never-joined room does not make players busy after grace; live room returns resume hint', ()=>{
  const { a, b, r } = pair();
  const c = conn('33');
  M.handle(a, { type:'mgQueue', g:'ug', tc:'3+2' });
  assert.equal(a.out.at(-1).type, 'mgErr');
  assert.equal(a.out.at(-1).resume, 'mx:ug:' + r.code);
  r.at = Date.now() - 200e3;
  M.handle(a, { type:'mgQueue', g:'ug', tc:'3+2' });
  assert.notEqual(a.out.at(-1).type, 'mgErr');
  assert.ok(c);
});
test('second window of the same player is told the game opened elsewhere', ()=>{
  const { a, b, r } = pair();
  room.handle(a, { type:'ugJoin', init:a.id, code:r.code });
  const a2 = { id:'11b', out:[], lb:a.lb, ws:{ readyState:1, send:s=>a2.out.push(JSON.parse(s)) } };
  room.handle(a2, { type:'ugJoin', init:'11', code:r.code });
  assert.ok(a.out.some(m => m.type === 'ugErr'));
});
test('hidden player can search and is matched, but is not listed in the hall', ()=>{
  const hidden = new Set(['11']);
  global.spLobby.ugAvailable = (id, c, hid) => hid || !hidden.has(id);
  const a = conn('11'), b = conn('22');
  search(a);
  assert.notEqual(a.out.at(-1)?.type, 'mgErr');
  assert.deepEqual(M.ugHall()?.(b) || [], []);
  search(b);
  assert.equal(room.rooms.size, 1);
});
test('admin can delete a game chat message; others cannot', ()=>{
  const { a, b, r } = pair();
  for (const c of [a, b]) room.handle(c, { type:'ugJoin', init:c.id, code:r.code });
  room.handle(a, { type:'ugChat', code:r.code, text:'salom' });
  const id = r.chat[0].i;
  const modF = require.resolve('../mod.js'); const real = require.cache[modF];
  room.handle(b, { type:'ugChatDel', code:r.code, init:'22', i:id });
  assert.equal(r.chat.length, 1);
  const mod = require('../mod.js'); const orig = mod.isAdmin; mod.isAdmin = u => u === '22';
  room.handle(b, { type:'ugChatDel', code:r.code, init:'22', i:id });
  mod.isAdmin = orig;
  assert.equal(r.chat.length, 0);
  assert.equal(a.out.at(-1).chat.length, 0);
  assert.ok(real);
});
