'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const U = require('../ugcore');
const users = {}, clients = new Map(), unavailable = new Set(), blocked = new Set(), telegram = [];
function stub(file, exports) {
  const filename = require.resolve('../' + file);
  require.cache[filename] = { filename, id:filename, loaded:true, exports };
}
stub('store', { db:{}, users:()=>users, isReady:()=>true, save(){}, avOf:()=>false });
stub('auth', { verifyInitData:id=>({ id, first_name:users[id].name }) });
stub('gcard', { tg:async (...a)=>{ telegram.push(a); } });
for (const file of ['memroom','duoroom','rpsroom']) stub(file, { rooms:new Map() });
const M = require('../mgplay'), room = require('../ugroom');
const { Q, GAD } = M._gad;
function conn(uid) {
  const out = [];
  const c = { id:uid, out, lb:{ uid, tg:true, name:'Player ' + uid }, ws:{ readyState:1, send:s=>out.push(JSON.parse(s)) } };
  clients.set(uid,c);
  users[uid] = { name:c.lb.name };
  return c;
}
let refreshed;
test.beforeEach(()=>{
  refreshed = 0;
  global.spLobby = {
    refreshUg:()=>refreshed++,
    ugAvailable:id=>!unavailable.has(id),
    quickBlocked:(a,b)=>blocked.has(a+'-'+b)||blocked.has(b+'-'+a),
    pushUid:(id,m)=>{ clients.get(id).out.push(m);return 1; }
  };
});
test.afterEach(()=>{
  for(const r of room.rooms.values()){ clearTimeout(r.tmr);clearTimeout(r.nsT); }
  room.rooms.clear(); Q.clear(); GAD.clear(); telegram.length=0;
  blocked.clear(); unavailable.clear(); clients.clear(); delete global.spLobby;
});
const search = (c,tc='3+2')=>M.handle(c,{type:'mgQueue',g:'ug',tc});
const join = (c,offer)=>M.handle(c,{type:'mgJoinQ',uid:offer.uid,offer:offer.id});
test('free hall offers go to idle Telegram players, including late arrivals, without automatic private messages',()=>{
  const a=conn('11'), b=conn('22'), d=conn('33');
  search(a);
  const list=M.ugHall();
  assert.equal(refreshed,1);
  assert.deepEqual(list(a),[]);
  assert.equal(list(b)[0].tc,'3+2');
  assert.equal(list(b)[0].r,1500);   // bosh ekrandagi katta kartada reyting ko'rinadi
  assert.equal(list(conn('44'))[0].uid,'11');
  for(const other of [{isBot:true},{lb:{...d.lb,inRoom:true}},{lb:{...d.lb,tg:false}}]) assert.deepEqual(list({...d,...other}),[]);
  unavailable.add('33'); assert.deepEqual(list(d),[]);
  blocked.add('22-11'); assert.deepEqual(list(b),[]);
  join(b,list(conn('55'))[0]); assert.equal(b.out.at(-1).type,'mgErr');
  assert.equal(room.rooms.size,0); assert.equal(telegram.length,0);
});
test('two acceptances create one Ugolki room, and a reserved player cannot enter a second one',()=>{
  const a=conn('11'), b=conn('22'), d=conn('33');
  search(a);
  const offer=M.ugHall()(b)[0];
  join(b,offer);join(d,offer);
  assert.equal(refreshed,2);
  assert.equal(room.rooms.size,1);assert.equal(Q.size,0);
  const r=[...room.rooms.values()][0];
  assert.equal(a.out.at(-1).id,'mx:ug:'+r.code);assert.equal(b.out.at(-1).id,a.out.at(-1).id);
  assert.equal(r.tcK,'3+2');assert.equal(d.out.at(-1).type,'mgErr');
  search(d);
  assert.deepEqual(M.ugHall()(b),[]);
  join(b,Q.get('33'));assert.equal(room.rooms.size,1);
  for(const c of [a,b])room.handle(c,{type:'ugJoin',init:c.id,code:r.code});
  assert.equal(r.S.ply,0);
  room.handle(a,{type:'ugMove',code:r.code,from:3,to:4});
  assert.equal(b.out.at(-1).ply,1);
});
test('an old hall button cannot accept a different clock, a cancelled or a disconnected search',()=>{
  const a=conn('11'), b=conn('22');
  search(a);
  const list=M.ugHall(),first=list(b)[0];
  search(a,'5+3');
  assert.deepEqual(list(b),[]);
  join(b,first);
  assert.equal(Q.get('11').tc,'5+3');
  const next=M.ugHall()(b)[0];
  M.handle(a,{type:'mgCancel'});join(b,next);
  assert.equal(M.ugHall(),null);
  search(a);const last=M.ugHall()(b)[0];
  M.onClose(a);join(b,last);
  assert.equal(room.rooms.size,0);assert.equal(M.ugHall(),null);
});
test('the hall cannot claim an expired seat or one already accepted in a group',()=>{
  const a=conn('11'), b=conn('22');search(a);
  const row=M.ugHall()(b)[0], q=Q.get('11');
  q.at-=301000; join(b,row);
  assert.equal(room.rooms.size,0); assert.equal(M.ugHall(),null);
  q.at=Date.now();GAD.set('11',{q,code:'ABCDEF',uid:'11',g:'ug',msgs:[]});
  room.rooms.set('ABCDEF',{status:'wait',p:[{uid:'11'},{uid:'33'}]});
  join(b,row); assert.equal(room.rooms.size,1); assert.equal(M.ugHall(),null);
});
test('quick matchmaking still pairs only matching clocks and honours blocks',()=>{
  const a=conn('11'), b=conn('22'), d=conn('33');
  blocked.add('11-33'); search(a);search(b,'5+3');search(d);
  assert.equal(room.rooms.size,0);
  search(conn('44'));assert.equal(room.rooms.size,1);
  assert.deepEqual([...room.rooms.values()][0].p.map(p=>p.uid),['11','44']);
  assert.deepEqual([...Q.keys()],['22','33']);
});

test('Ugolki requires piece and target even with all draughts shortcuts enabled',()=>{
  const s=fs.readFileSync(path.join(__dirname,'../ugolki.html'),'utf8');
  const part=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j);};
  const G={st:U.start(),me:1,mode:'net',sel:-1,code:'ABCDEF'},moves=[];
  const context={setTimeout,G,UG:U,WS:{readyState:1},settings:{auto:true,tapOne:true,tapTo:true},snd:m=>moves.push(m),hap(){},draw(){}};
  const tap=vm.runInNewContext(part('  function canAct()', '  function bindDrag(')+part('  function tap(i,', '  var WHY =')+'\ntap',context);
  assert(!s.includes('setInterval(autoTick'));
  tap(3,{});assert.equal(G.sel,3);assert.equal(moves.length,0);
  tap(4,{4:true});tap(4,{4:true});assert.equal(moves.length,1);
  G.pendingMove=0;
  for(const [from,to] of [[3,4],[60,59],[4,5],[59,58]])assert(U.play(G.st,from,to));
  assert.equal(U.moves(G.st).filter(m=>m.to===13).length,1);
  tap(13,{});tap(16,{});tap(13,{24:true});
  assert.equal(moves.length,1);
  G.watch=true;tap(5,{});tap(13,{13:true});assert.equal(moves.length,1);
});

test('the free hall invitation uses the selected Ugolki clock, and a stale invite cannot create another room',()=>{
  const a=conn('11'),b=conn('22'),d=conn('33');
  const nav=fs.readFileSync(path.join(__dirname,'../navbar.js'),'utf8');
  const start=nav.indexOf('  window.nvUgInvite ='),end=nav.indexOf('  function miniQuick()',start);
  assert(start>=0&&end>start);
  const sent=[],ctx={window:{spMgInviteUg:(...args)=>sent.push(args)},miniTime:()=> '5+3',game:'sh'};
  vm.runInNewContext(nav.slice(start,end),ctx);
  assert.equal(ctx.window.nvUgInvite('22','B',assert.fail),false);
  ctx.game='ug'; assert.equal(ctx.window.nvUgInvite('22','B',assert.fail),true);
  assert.deepEqual(sent,[['22','B','5+3']]);
  M.handle(a,{type:'mgInvite',g:'ug',tc:sent[0][2],to:sent[0][0]});
  const inv=b.out.at(-1);
  assert.equal(inv.type,'mgInviteIn');assert.equal(inv.tc,'5+3');
  search(d); search(b);
  M.handle(b,{type:'mgAccept',id:inv.id});
  assert.equal(b.out.at(-1).type,'mgErr');
  assert.equal(room.rooms.size,1);
});
test('bosh ekran: Ugolki taklifi shashka chaqiruvidagi katta karta bilan chiqadi va lobby holati uni yopib yubormaydi',()=>{
  const src=require('fs').readFileSync(require('path').join(__dirname,'../lobbyclient.js'),'utf8');
  const f=src.slice(src.indexOf('function syncUgNotice()'),src.indexOf('var shownIncoming = {};'));
  assert.ok(f.includes('window.spChIn({'));
  assert.ok(!f.includes('offsetParent'));   // qidiruv qatori ko'rinib tursa ham karta chiqadi
  assert.ok(src.includes("!/^ug:/.test(id)"));
  assert.ok(src.includes('c.onAnswer(!!yes)'));
});
