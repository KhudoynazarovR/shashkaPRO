'use strict';
// Juftlik turniri: Ugolki doskalari haqiqiy ugroom.js xonasida, server yangilanishi, doimiy turnir andozasi va kalendar
process.env.BOT_TOKEN='1:t';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const store={db:{},users:()=>us,isReady:()=>true,save(){},onShutdown(){}};
const us=Object.fromEntries(Array.from({length:9},(_,i)=>[String(101+i),{name:'U'+i,elo:1500-i*10}]));
require.cache[require.resolve('../store.js')]={id:'store',filename:'store',loaded:true,exports:store};
for(const [f,x] of [['../gamearchive.js',{record:()=>false}],['../mgplay.js',{rated:()=>null,rtView:()=>null,ugResult(){}}]])require.cache[require.resolve(f)]={id:f,filename:f,loaded:true,exports:x};
const U=require('../ugroom.js'),G=require('../ugcore.js'),{createService}=require('../pairtour'),PU=require('../pairug'),Cal=require('../reccal');
const init=uid=>{const p=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id:+uid,first_name:us[uid].name})}),s=[...p].map(x=>x.join('=')).sort().join('\n');p.set('hash',crypto.createHmac('sha256',crypto.createHmac('sha256','WebAppData').update('1:t').digest()).update(s).digest('hex'));return p.toString();};
let cn=0;const conn=uid=>{const c={id:'c'+(++cn),uid,got:[],ws:{readyState:1,send(x){c.got.push(JSON.parse(x));}}};return c;};
const tickIO=()=>new Promise(r=>setImmediate(()=>setImmediate(r)));
function make(){
 store.db={};U.rooms.clear();const T={t:Date.now()},go=[],soon=[];let s;
 const deps={store,rooms:{restore:()=>true,get(){},create(){throw Error('shashka xonasi ochilmasin');}},now:()=>T.t,eligible:u=>!!us[u],blocked:()=>false,available:()=>true,go:(u,m)=>go.push([u,m]),soon:t=>soon.push(t.id),ugRooms:PU.create({onFinish:r=>s.onFinish(r)})};
 s=createService(deps);const f={T,go,soon,deps,get s(){return s;},restart(){s=createService(deps);},ev:id=>s.snapshot('101').events.find(e=>e.id===id),
  join(id,a,b){const i=s.action(a,false,{type:'lbPairInvite',tid:id,uid:b});s.action(b,false,{type:'lbPairRespond',tid:id,id:i,accept:true});},
  run(ms){for(let k=0;k<ms;k+=1000){T.t+=1000;s.tick();}}};
 return f;
}
const tpl={type:'lbPairCreate',name:'Ugolki kubogi',game:'ug',kind:'swiss',tc:'5+3',rounds:3,prize:0,places:3};
const enter=(id,uid)=>{const c=conn(uid);U.handle(c,{type:'ugJoin',code:id.slice(6),init:init(uid)});return c;};
test('Ugolki: vaqt ro‘yxatdan, IDF va Berserk yo‘q',()=>{
 const f=make();assert.throws(()=>f.s.build({...tpl,tc:'4+1',startAt:f.T.t+9e5}),/Ugolki vaqtini/);
 const t=f.s.build({...tpl,pos:'idf',berserk:true,startAt:f.T.t+9e5});assert.equal(t.pos,'std');assert.equal(t.berserk,false);assert.equal(t.game,'ug');
 assert.equal(f.s.build({...tpl,game:'sh',tc:'4+1',startAt:f.T.t+9e5}).game,'sh');
});
test('Ugolki Swiss: haqiqiy xonada o‘yin, jonli doska, natija, keyingi tur',async()=>{
 const f=make(),id=f.s.action('101',true,{...tpl,startAt:f.T.t+600000});f.join(id,'101','102');f.join(id,'103','104');f.run(601000);
 const bs=f.ev(id).matches[0].boards;assert.equal(bs.length,2);assert.match(bs[0].roomId,/^mx:ug:[A-Z2-9]{10}$/);assert.equal(f.go.length,4);assert.equal(f.go[0][1].roomId,bs[0].roomId);
 for(const [k,b] of bs.entries()){
  const w=enter(b.roomId,b.whiteUid);assert.equal(U.rooms.get(b.roomId.slice(6)).status,'wait','raqib kirmaguncha soat yurmaydi');
  const k2=enter(b.roomId,b.blackUid),r=U.rooms.get(b.roomId.slice(6));assert.equal(r.status,'play');assert.equal(w.got.at(-1).me,1);assert.equal(w.got.at(-1).tour,true);
  const m=G.moves(r.S)[0];U.handle(w,{type:'ugMove',code:r.code,from:m.from,to:m.to});assert.equal(r.S.ply,1);
  if(!k){const d=f.s.action('105',false,{type:'lbPairDetail',tid:id}).live[0].bs[0];assert.equal(d.bd,r.S.b.join(''));assert.equal(d.turn,'black');assert.equal(d.run,true);assert.equal(d.last.length,2);}
  U.handle(k2,{type:'ugResign',code:r.code});
 }
 await tickIO();const e=f.ev(id);assert.deepEqual(e.matches[0].boards.map(b=>b.result),[[2,0],[0,2]]);f.run(25000);assert.equal(f.ev(id).round,2);
});
test('Ugolki: server yangilansa o‘yin o‘sha joyidan davom etadi, soat o‘yinchi kirguncha turadi',async()=>{
 const f=make(),id=f.s.action('101',true,{...tpl,startAt:f.T.t+600000});f.join(id,'101','102');f.join(id,'103','104');f.run(601000);
 const [a,b]=f.ev(id).matches[0].boards,w=enter(a.roomId,a.whiteUid);enter(a.roomId,a.blackUid);let r=U.rooms.get(a.roomId.slice(6));const m=G.moves(r.S)[0];U.handle(w,{type:'ugMove',code:r.code,from:m.from,to:m.to});const bd=r.S.b.join('');
 store.db=JSON.parse(JSON.stringify({...store.db,ugLive:U.snapLive()}));for(const x of U.rooms.values()){clearTimeout(x.tmr);clearTimeout(x.nsT);}U.rooms.clear();f.restart();
 const early=enter(a.roomId,a.whiteUid);assert.equal(early.got.at(-1).retry,1,'tiklanguncha kutadi');
 f.run(2000);assert.equal(f.ev(id).status,'running');r=U.rooms.get(a.roomId.slice(6));assert.equal(r.S.b.join(''),bd);assert.equal(r.hold,true);assert.equal(U.rooms.get(b.roomId.slice(6)).status,'wait');
 const k=enter(a.roomId,a.blackUid);assert.equal(r.hold,false);assert.equal(k.got.at(-1).me,2);U.handle(k,{type:'ugResign',code:r.code});await tickIO();assert.deepEqual(f.ev(id).matches[0].boards[0].result,[2,0]);
});
test('Ugolki Arena: juftlik ochkosi yig‘iladi, vaqt tugagach yakunlanadi',async()=>{
 const f=make(),id=f.s.action('101',true,{...tpl,kind:'arena',duration:10,tc:'3+2',startAt:f.T.t+600000});f.join(id,'101','102');f.join(id,'103','104');f.run(606000);let n=0;
 while(f.ev(id).status==='running'&&n<400){for(const m of f.ev(id).matches){const b=m.boards[0];if(b.result)continue;enter(b.roomId,b.whiteUid);const c=enter(b.roomId,b.blackUid);U.handle(c,{type:'ugResign',code:b.roomId.slice(6)});}await tickIO();f.run(5000);n++;}
 const e=f.ev(id);assert.equal(e.status,'finished');assert.ok(e.teams[0].played>4);for(const t of e.teams)assert.equal(t.points,t.players[0].pts+t.players[1].pts);
});
test('doimiy turnir oldingisi tugamagan bo‘lsa ham ochiladi, bir martaligi avvalgidek bitta',()=>{
 const f=make(),x={kind:'swiss',game:'sh',tc:'5+3',rounds:3,prize:100,places:2},one=f.s.create({...x,name:'A #1',startAt:f.T.t+36e5},'r1'),two=f.s.create({...x,name:'A #2',startAt:f.T.t+36e5},'r1');
 assert.equal(f.ev(two).rec,'r1');const m=f.s.action('101',true,{...tpl,startAt:f.T.t+36e5});assert.throws(()=>f.s.action('101',true,{...tpl,startAt:f.T.t+36e5}),/Avval oldingi/);
 assert.deepEqual(f.s.seat(one,'105'),{ok:true});assert.deepEqual(f.s.seat(one,'999'),{});assert.equal(f.s.snapshot('101').events.find(e=>e.id===one).seats[0].uid,'105');
 assert.equal(f.s.brief(one).players.has('105'),true);assert.equal(f.s.brief(one,true).players.has('105'),false);f.run(27e5+1000);assert.equal(f.soon.length,3);assert.ok(m);
});
test('bir kishi ikki turnirda: doskasi tugamaguncha boshqasida o‘ynatilmaydi',()=>{
 const f=make(),x={...tpl,kind:'swiss',tc:'5+3',rounds:3},a=f.s.create({...x,name:'A',startAt:f.T.t+600000},'r1'),b=f.s.create({...x,name:'B',startAt:f.T.t+601000},'r2');
 f.join(a,'101','102');f.join(a,'103','104');f.join(b,'101','105');f.join(b,'106','107');f.join(b,'108','109');f.run(604000);assert.equal(f.ev(a).round,1);assert.equal(f.ev(b).round,0,'band odam kutiladi');
 f.run(61000);assert.equal(f.ev(b).round,1);assert.ok(!f.ev(b).matches.flatMap(m=>m.boards).some(q=>[q.whiteUid,q.blackUid].includes('101')));
});
test('kalendar: juftlik belgisi, havola va oldindan yozilganga xabar',()=>{
 const now=Date.UTC(2026,11,30,5),sent=[],r={id:'ab12',pair:true,name:'Juftliklar kubogi',days:[0,1,2,3,4,5,6],hh:20,mm:0,tpl:{kind:'swiss',game:'ug',tc:'5+3',rounds:7,prize:2000,places:2},made:{}};
 const [e]=Cal.upcoming([r],now,3);assert.equal(e.pr,1);assert.equal(e.gm,'ug');assert.equal(e.pl,2);assert.equal(e.rn,7);
 const st={db:{calSign:JSON.stringify({'ab12:2026-12-30':{105:1}})},saveSection(){},users:()=>us},c=Cal.create({list:()=>[r],store:()=>st,tg:(a,b)=>{sent.push(b);return Promise.resolve({ok:true});},appLink:()=>'https://t.me/x/play',allowed:()=>true,elo:()=>1,region:()=>'',wait:f=>f()});
 c.joinAll({pair:true,rec:'ab12',id:'tour1',name:'Kubok #1',startAt:now+36e5,tc:'5+3'},'2026-12-30',()=>({ok:true}));
 assert.match(sent[0].text,/sherik kutayotganlar/);assert.equal(sent[0].reply_markup.inline_keyboard[0][0].url,'https://t.me/x/play?startapp=pt_tour1');
 assert.match(require('../tposter.js').joinKb({pair:true,cal:'ab12',id:'cal:x'}).inline_keyboard[0][0].url,/startapp=cal_ab12/);
});
test('e‘lon 1 soat oldin bir marta; bekor qilinsa yozilganlarga xabar boradi',()=>{
 const f=make(),h=[],n=[],s=createService({...f.deps,hour:t=>h.push(t.id),notify:(u,x)=>n.push([u,x])}),x={kind:'swiss',game:'sh',tc:'5+3',rounds:3},id=s.create({...x,name:'A',startAt:f.T.t+864e5},'r1');
 const run=ms=>{f.T.t+=ms;s.tick();};s.seat(id,'105');run(1000);assert.deepEqual(h,[]);run(82800000);assert.deepEqual(h,[id]);run(60000);assert.equal(h.length,1);
 s.action('101',true,{type:'lbPairCancelEvent',tid:id});assert.ok(n.some(([u,t])=>u==='105'&&/bekor/.test(t)));
});
test.after(()=>{for(const x of U.rooms.values()){clearTimeout(x.tmr);clearTimeout(x.nsT);}setTimeout(()=>process.exit(process.exitCode||0),200);});
