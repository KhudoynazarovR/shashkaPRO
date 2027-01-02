'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{createService}=require('../pairtour');
function fixture(){let time=1000000, pushes=0, saved=0;const us=Object.fromEntries(['a','b','c','d','e'].map(u=>[u,{name:u,elo:1200}])),store={db:{},users:()=>us,isReady:()=>true,save:()=>saved++},map=new Map(),notices=[],assign=[];const rooms={restore:()=>true,get:i=>map.get(i),create:(id,o)=>{const r={id,...o};map.set(id,r);return r;}};const deps={store,rooms,eligible:u=>Object.hasOwn(us,u),blocked:()=>false,available:()=>true,now:()=>time,notify:(...a)=>notices.push(a),go:(...a)=>assign.push(a),changed:()=>pushes++};const s=createService(deps),create=()=>s.action('a',true,{type:'lbPairCreate',name:'Kubok',rounds:3,tc:'5+3',startAt:time+60000}),join=(id,a,b)=>{const i=s.action(a,false,{type:'lbPairInvite',tid:id,uid:b});s.action(b,false,{type:'lbPairRespond',tid:id,id:i,accept:true});return i;};return {s,store,rooms,map,notices,assign,create,join,advance:n=>time+=n,deps};}
test('authenticated admin creates, inbox private, accept registers and persists',()=>{const f=fixture(),id=f.create();assert.throws(()=>f.s.action('a',false,{type:'lbPairCreate'}));const i=f.s.action('a',false,{type:'lbPairInvite',tid:id,uid:'b'});assert.equal(f.s.snapshot('c').inbox.length,0);assert.equal(f.s.snapshot('b').inbox[0].id,i);assert.throws(()=>f.s.action('c',false,{type:'lbPairRespond',tid:id,id:i,accept:true}));f.s.action('b',false,{type:'lbPairRespond',tid:id,id:i,accept:true});assert.equal(f.s.snapshot('a').events[0].teams.length,1);assert.equal(f.notices.length,2);f.store.db=JSON.parse(JSON.stringify(f.store.db));assert.equal(createService(f.deps).snapshot('b').events[0].teams.length,1);});
test('automatic start opens exactly two locked real rooms, resolves, next round',()=>{const f=fixture(),id=f.create();f.join(id,'a','b');f.join(id,'c','d');f.advance(60000);f.s.tick();assert.equal(f.map.size,2);assert.equal(f.assign.length,4);assert.ok([...f.map.values()].every(r=>r.locked&&r.noBerserk));const r=[...f.map.values()];r[0].finished=true;r[0].winner='white';f.s.onFinish(r[0]);assert.equal(f.s.snapshot('a').events[0].teams[0].points,0);r[1].finished=true;r[1].winner='black';f.s.onFinish(r[1]);assert.equal(f.s.snapshot('a').events[0].teams[0].points,2);f.advance(20000);f.s.tick();assert.equal(f.map.size,4);});
test('restart with missing rooms blocks safely; does not invent results',()=>{const f=fixture(),id=f.create();f.join(id,'a','b');f.join(id,'c','d');f.advance(60000);f.s.tick();f.map.clear();const s=createService(f.deps);s.tick();assert.equal(s.snapshot('a').events[0].status,'blocked');assert.equal(s.snapshot('a').events[0].teams[0].points,0);s.action('a',true,{type:'lbPairCancelEvent',tid:id});assert.equal(s.snapshot('a').events[0].status,'cancelled');});

test('hidden admin can manage tournaments without becoming eligible to play',()=>{
 const f=fixture(),s=createService({...f.deps,eligible:u=>u!=='a'});
 const id=s.action('a',true,{type:'lbPairCreate',name:'Admin cup',tc:'5+3',rounds:7,delayMinutes:15});
 assert.equal(s.snapshot('a').events[0].startAt,1900000);
 assert.throws(()=>s.action('a',true,{type:'lbPairInvite',tid:id,uid:'b'}),/Tasdiqlangan/);
 assert.throws(()=>s.action('b',false,{type:'lbPairCancelEvent',tid:id}),/Faqat admin/);
 s.action('a',true,{type:'lbPairCancelEvent',tid:id});
 assert.equal(s.snapshot('a').events[0].status,'cancelled');
 assert.throws(()=>s.action('b',false,{type:'lbPairCreate',name:'Not admin',tc:'5+3',rounds:7,delayMinutes:15}),/kamida 100/);
});
test('relative start uses server time; malformed delays and duplicate active cups rejected',()=>{
 for(const delay of [5,15,30,60]){
  const f=fixture();f.s.action('a',true,{type:'lbPairCreate',name:'Cup',tc:'5+3',rounds:7,delayMinutes:delay,startAt:1});
  assert.equal(f.s.snapshot('a').events[0].startAt,1000000+delay*60000);
  assert.throws(()=>f.create(),/Avval oldingi/);
 }
 for(const delay of [0,-1,Infinity,'bad',1,10080]){
  const f=fixture();assert.throws(()=>f.s.action('a',true,{type:'lbPairCreate',name:'Cup',tc:'5+3',rounds:7,delayMinutes:delay}));
  assert.equal(f.s.snapshot('a').events.length,0);
 }
});
test('lobby pair replies authenticate admin, acknowledge creation, and surface errors',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),code=fs.readFileSync(require('node:path').join(__dirname,'../lobby.js'),'utf8');
 const a=code.indexOf("    if (m.type.startsWith('lbPair')) {"),b=code.indexOf('    if (pairSvc && pairSvc.playing',a);
 const f=fixture(),replies=[];
 const handle=vm.runInNewContext('(function(c,m){const uid=c.lb.uid;'+code.slice(a,b)+'})',{pairSvc:f.s,economy:{isAdmin:u=>u==='a'},send:(_ws,m)=>replies.push(m)});
 const m={type:'lbPairCreate',requestId:'r1',name:'Cup',tc:'5+3',rounds:7,delayMinutes:15};
 handle({lb:{uid:'a',tg:false}},m);assert.ok(replies.at(-1).error);assert.equal(f.s.snapshot('a').events.length,0);
 handle({lb:{uid:'b',tg:true}},m);assert.match(replies.at(-1).error,/kamida 100/);
 handle({lb:{uid:'a',tg:true}},m);const r=replies.at(-1);
 assert.equal(r.type,'lbPairResult');assert.equal(r.requestId,'r1');assert.equal(r.tid,r.pairPrivate.events[0].id);
 handle({lb:{uid:'a',tg:true}},m);assert.match(replies.at(-1).error,/Avval oldingi/);
});
