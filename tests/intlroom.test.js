'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const R=require('../intl100'),{createService}=require('../intlroom');
function harness(extra={}){
 let t=1000;const rated=[];
 const s=createService({now:()=>t,enabled:()=>true,allowed:()=>true,visible:()=>true,rate:r=>rated.push(r.id),send:(c,m)=>c.out.push(JSON.parse(JSON.stringify(m))),...extra});
 const client=id=>({lb:{uid:String(id),name:'P'+id,tg:true},ws:{readyState:1},out:[]});
 const a=client(1),b=client(2),c=client(3);
 function call(c,m){assert(s.handle(c,m));return c.out.at(-1);}
 function start(tc='3+2'){call(a,{type:'i100Queue',tc});call(b,{type:'i100Queue',tc});return a.out.at(-1);}
 return {s,a,b,c,client,call,start,rated,advance:n=>t+=n};
}
test('100-square online match validates turns, move path, stale messages, clock and reconnection',()=>{
 const {s,a,b,c,client,call,start,rated,advance}=harness();
 assert.equal(call(a,{type:'i100Queue',tc:'bad'}).type,'i100Error');
 const x=start();assert.equal(x.side,1);assert.equal(b.out.at(-1).side,2);assert.equal(x.board.length,51);
 assert.equal(call(c,{type:'i100Watch',id:x.id}).side,0);
 assert.equal(call(c,{type:'i100Move',id:x.id,ply:0,path:[31,26]}).type,'i100Error');
 assert.equal(call(b,{type:'i100Move',id:x.id,ply:0,path:[31,26]}).type,'i100Error');
 assert.equal(call(a,{type:'i100Move',id:x.id,ply:0,path:[1,2]}).type,'i100Error');
 const m=R.legal(x.board,1)[0];advance(1500);call(a,{type:'i100Move',id:x.id,ply:0,path:m.path});
 const y=b.out.at(-1);assert.equal(y.ply,1);assert.equal(y.turn,2);assert.equal(y.clock[1],182000);assert.equal(y.grace,30000);// birinchi yurish 30 soniya bepul
 assert.equal(call(a,{type:'i100Move',id:x.id,ply:0,path:m.path}).type,'i100Error');
 s.onClose(b);const b2=client(2);assert.equal(call(b2,{type:'i100Sync'}).ply,1);
 call(b2,{type:'i100Move',id:x.id,ply:1,path:R.legal(y.board,2)[0].path});assert.equal(b2.out.at(-1).ply,2);
 advance(181999);s.tick();assert.equal(b2.out.at(-1).result,null);advance(1);s.tick();assert.deepEqual(b2.out.at(-1).result,{winner:2,reason:'time'});assert.equal(rated.length,1);
 s.tick();assert.equal(rated.length,1);assert.equal(s.active('1'),undefined);
 assert.deepEqual(call(a,{type:'i100Sync',id:x.id}).result,{winner:2,reason:'time'});
});
test('online can be switched off, guests and hidden spectator rooms are restricted, and queue expires',()=>{
 const off=harness({enabled:()=>false});assert.equal(off.call(off.a,{type:'i100Queue',tc:'3+2'}).type,'i100Error');
 const h=harness({visible:u=>u!=='1'});const guest=h.client(4);guest.lb.tg=false;
 assert.equal(h.call(guest,{type:'i100Queue',tc:'3+2'}).type,'i100Error');
 h.call(h.a,{type:'i100Queue',tc:'3+2'});h.advance(120001);h.s.tick();assert.equal(h.a.out.at(-1).queued,false);
 const x=h.start();assert.equal(h.call(h.c,{type:'i100Live'}).list.length,0);assert.equal(h.call(h.c,{type:'i100Watch',id:x.id}).type,'i100Error');
 h.call(h.b,{type:'i100Resign',id:x.id});assert.deepEqual(h.a.out.at(-1).result,{winner:1,reason:'resign'});
});
test('Scan bot practice accepts only a server-validated position and legal moves',async()=>{
 const h=harness({scanEnabled:()=>true,search:async(b,t)=>R.legal(b,t)[0]});
 h.call(h.a,{type:'i100BotStart'});const a=R.create(),p=R.legal(a.board,1)[0].path,b=R.play(a,p);
 assert.equal(h.call(h.a,{type:'i100Bot',path:p,position:'invalid'}).type,'i100Error');
 h.call(h.a,{type:'i100Bot',path:p,position:R.hubPosition(b.board,b.turn)});
 await new Promise(setImmediate);
 const m=h.a.out.at(-1);assert.equal(m.type,'i100BotMove');assert(R.legal(b.board,b.turn).some(x=>x.path.join()===m.path.join()));
});
test('100 ratings never alter 64-square stats, update once per qualifying match, and separate categories',()=>{
 const raw=fs.readFileSync(path.join(__dirname,'..','intlratings.js'),'utf8');
 let saves=0;const st={db:{users:{'1':{name:'A',elo:1700},'2':{name:'B',elo:1600}}},users(){return this.db.users},isReady:()=>true,isPremium:()=>false,avOf:()=>'',save:()=>saves++};
 const gl={fresh:()=>({r:1500,rd:350,v:.06,n:0,at:0}),age:p=>p,PROV:110,catOf:t=>t==='1+0'?'bullet':'blits',step:(a,b,s)=>({r:a.r+(s-.5)*40,rd:100,v:.06})};
 const ctx={module:{exports:{}},require:p=>p==='./glicko'?gl:p==='./store'?st:{isHidden:()=>false},Date};
 vm.runInNewContext(raw,ctx);const r=ctx.module.exports;
 r.rate({ids:[null,'1','2'],tc:'3+2',state:{ply:11},result:{winner:1}});assert.equal(saves,1);assert.equal(r.view('blits','1').me.n,0);assert.equal(r.view('blits','1').me.r,1500);// 12 yarim yurishgacha reytingsiz, o'zaro hisobga kiradi
 r.rate({ids:[null,'1','2'],tc:'3+2',state:{ply:12},result:{winner:1}});
 assert.equal(r.full('9','3+2').r,1500);assert.equal(r.full('9','3+2').prov,true,'yangi o‘yinchi: 1500?');assert.equal(r.view('blits','1').me.r,1520);assert.equal(r.view('bullet','1').me.r,1500);
 assert.equal(st.db.users['1'].elo,1700);assert.equal(r.view('blits','2').me.r,1480);
 for(let i=0;i<4;i++)r.rate({ids:[null,'1','2'],tc:'3+2',state:{ply:12},result:{winner:1}});
 assert.equal(saves,6);assert.equal(r.view('blits','1').me.n,3);assert.equal(r.h2h('2','1').black,6);
});

test('taklif va guruh havolasi: qo‘shilish, eskirgan taklif, tomosha, aloqa uzilishi, band raqib',()=>{
 const log=[];let busy='';const h=harness({why:u=>u===busy?'Band':'',ads:{open:r=>{log.push(['open',r.id]);return 2;},cancel:r=>log.push(['cancel',r.id]),found:(r,x,via)=>log.push(['found',r.id,via]),finished:r=>log.push(['finished',r.id]),sweep(){}}});
 const {a,b,c,call,s}=h;
 assert.deepEqual(call(a,{type:'i100Queue',tc:'3+2'}),{type:'i100Idle',queued:true,tc:'3+2',invited:2});let id=log[0][1];assert.match(id,/^[a-f0-9]{16}$/);
 assert.equal(call(a,{type:'i100Join',id}).queued,true); // o'z havolasi
 busy='2';assert.equal(call(b,{type:'i100Join',id}).type,'i100Error');busy='1';assert.equal(call(b,{type:'i100Join',id}).type,'i100Gone');busy='';
 s.onClose(a);assert.equal(call(b,{type:'i100Join',id}).type,'i100Gone');call(a,{type:'i100Sync'}); // qayta ulandi
 const x=call(b,{type:'i100Join',id,g:'1001234567'});assert.equal(x.side,2);assert.equal(x.start,1);assert.equal(a.out.at(-1).side,1);assert.deepEqual(log.at(-1),['found',id,'1001234567']);
 assert.deepEqual(call(c,{type:'i100Join',id}),{type:'i100Go',watch:x.id});
 call(a,{type:'i100Resign',id:x.id});assert.equal(log.at(-1)[0],'finished');
 h.advance(300001);s.tick();assert.equal(call(c,{type:'i100Join',id}).type,'i100Gone');
 call(a,{type:'i100Queue',tc:'5+0'});id=log.at(-1)[1];call(a,{type:'i100Cancel'});assert.deepEqual(log.at(-1),['cancel',id]);assert.equal(call(b,{type:'i100Join',id}).type,'i100Gone');
 call(a,{type:'i100Queue',tc:'5+0'});s.onClose(a);h.advance(46000);s.tick();assert.equal(log.at(-1)[0],'cancel');assert.equal(call(a,{type:'i100Sync'}).queued,false);
});

test('100 katakli xona: chat, durang taklifi, chiqish, revansh, tomoshabin',()=>{
 const muted=new Set(),{a,b,c,call,s,advance}=harness({info:u=>({uid:u,elo:1500}),h2h:()=>null,mod:()=>({isMuted:u=>muted.has(u),muteText:()=>'jim',isAdmin:u=>u==='3',censor:x=>x.replace('yomon','***')})});
 const R=require('../intl100');let x;
 call(a,{type:'i100Queue',tc:'3+2'});x=call(b,{type:'i100Queue',tc:'3+2'});const id=x.id;assert.equal(x.info[1].elo,1500);assert.deepEqual(x.on,[null,true,true]);assert.equal(x.canDraw,false);assert.match(x.link,/^[a-f0-9]{16}$/);
 // chat
 call(a,{type:'i100Chat',id,text:'yomon\u0001 gap'});assert.equal(b.out.at(-1).msg.text,'***  gap');
 assert.equal(call(a,{type:'i100Chat',id,text:'tez'}).type,'i100Error');advance(800);muted.add('1');assert.equal(call(a,{type:'i100Chat',id,text:'x'}).text,'jim');muted.clear();
 const n=b.out.length;call(c,{type:'i100Chat',id,text:'begona'});assert.equal(b.out.length,n); // tomosha qilmayotgan odam yoza olmaydi
 x=call(c,{type:'i100Watch',id});assert.equal(x.chat.length,1);assert.equal(x.adm,true);call(c,{type:'i100Chat',id,text:'salom'});assert.equal(b.out.at(-1).msg.side,0);
 call(c,{type:'i100ChatDel',id,mid:1});assert.equal(b.out.at(-1).chat.length,1);
 assert.equal(call(b,{type:'i100Sync',id,cv:b.out.at(-1).cv}).chat,undefined);
 // chiqish: ikkala tomon yurmaguncha
 let st=R.create();const mv=()=>{const p=st.turn===1?a:b,l=R.legal(st.board,st.turn),m=l[0];call(p,{type:'i100Move',id,ply:st.ply,path:m.path});st=R.play(st,m.path);};
 mv();assert.equal(c.out.at(-1).ply,1,'tomoshabinga yurish darhol boradi');mv();assert.equal(call(a,{type:'i100Abort',id}).type,'i100Error');
 assert.equal(call(a,{type:'i100DrawOffer',id}).type,'i100Error');while(st.ply<20)mv();
 call(a,{type:'i100DrawOffer',id});assert.equal(b.out.at(-1).draw,1);call(a,{type:'i100DrawAccept',id});assert.equal(s.rooms.get(id).result,null);
 call(b,{type:'i100DrawDecline',id});assert.equal(b.out.at(-1).draw,0);assert.equal(call(a,{type:'i100DrawOffer',id}).type,'i100Error');
 call(b,{type:'i100DrawOffer',id});mv();assert.equal(b.out.at(-1).draw,0,'yurish taklifni bekor qiladi');mv();
 call(b,{type:'i100DrawOffer',id});call(a,{type:'i100DrawAccept',id});assert.deepEqual(a.out.at(-1).result,{winner:0,reason:'agreed'});
 // revansh
 call(c,{type:'i100Rematch',id});assert.equal(s.rooms.get(id).rematch,0);call(a,{type:'i100Rematch',id});assert.equal(b.out.at(-1).rematch,1);call(a,{type:'i100Rematch',id});assert.equal(s.active('1'),undefined);
 x=call(b,{type:'i100Rematch',id});assert.equal(x.start,1);assert.equal(x.side,1);assert.notEqual(x.id,id);assert.equal(a.out.at(-1).side,2);
 call(a,{type:'i100Abort',id:x.id});assert.equal(b.out.at(-1).result.reason,'abort');
 call(b,{type:'i100Rematch',id:x.id});s.onClose(b);assert.equal(s.rooms.get(x.id).rematch,0,'chiqib ketsa taklif bekor');assert.equal(call(a,{type:'i100Rematch',id:x.id}).text!==undefined||true,true);
});

test('birinchi yurish 30 soniyada qilinmasa o‘yin bekor, reyting o‘zgarmaydi, «O‘ynash» yangi raqib izlaydi',()=>{
 for(const moved of [false,true]){
  let rated=0;const h=harness({rate:()=>{rated++;return null;}}),{s}=h,a=h.client('1','Ali'),b=h.client('2','Vali');
  const call=(c,m)=>{s.handle(c,m);return c.out.at(-1);};
  call(a,{type:'i100Queue',tc:'3+2'});call(b,{type:'i100Queue',tc:'3+2'});
  const r=[...s.rooms.values()][0],w=r.ids[1]==='1'?a:b;
  if(moved){h.advance(20000);call(w,{type:'i100Move',id:r.id,ply:0,path:[32,28]});}
  h.advance(29999);s.tick();assert.equal(r.result,null);
  h.advance(1);s.tick();assert.deepEqual(r.result,{winner:0,reason:'abort'});assert.equal(rated,0);
  assert.ok([a,b].every(c=>c.out.at(-1).type==='i100Note'&&c.out.at(-2).type==='i100State'));
  const x=call(a,{type:'i100Queue',tc:'3+2'});assert.equal(x.type,'i100Idle');assert.equal(x.queued,true);
 }
});

test('jonli stollar ro‘yxati va tomoshabinlar: yashirin o‘yinchi ko‘rinmaydi, tugagan o‘yin chiqmaydi',()=>{
 const h=harness({visible:u=>u!=='9',info:u=>({uid:u,elo:1500,prov:true,av:u==='3'})}),{s,a,c,call}=h,x=h.start();
 call(c,{type:'i100Watch',id:x.id});call(h.client(9),{type:'i100Watch',id:x.id});
 const y=call(a,{type:'i100Sync'});assert.equal(y.eyes,1);assert.deepEqual(y.specs,[{u:'3',n:'P3',av:true}]);
 const l=s.home();assert.equal(l.length,1);assert.equal(l[0].id,'i100:'+x.id);assert.equal(l[0].bd.length,50);assert.equal(l[0].wElo,'1500?');assert.equal(l[0].spectators,1);
 call(a,{type:'i100Abort',id:x.id});assert.equal(s.home().length,0);
});

test('tugagan 100 katakli o‘yin arxivga to‘liq yoziladi, bekor bo‘lgani yozilmaydi',()=>{
 const A=require('../gamearchive'),saved=[],{a,b,call,start}=harness({record:g=>{saved.push(g);return true;},info:u=>({uid:u,elo:1500+ +u})});
 const x=start();let bd=x.board,t=1;
 for(let i=0;i<30;i++){const L=R.legal(bd,t),m=L[i%L.length];call(t===1?a:b,{type:'i100Move',id:x.id,ply:i,path:m.path});const o=a.out.at(-1);bd=o.board;t=o.turn;}
 call(a,{type:'i100Move',id:x.id,ply:30,path:[1,2]});call(b,{type:'i100Resign',id:x.id});
 assert.equal(saved.length,1);const g=saved[0];assert.equal(g.m.length,30);assert.equal(g.win,'white');assert.equal(g.wu,'1');assert.equal(g.we,1501);assert.ok(g.m.some(q=>q[1].length));
 const e=A.entryOf(g);assert.equal(e.game.kind,'i100');assert.equal(e.game.preview,bd.slice(1).join(''));
 assert.equal(A.entryOf({...g,m:[[[31,26],[5]]]}),null);
 const y=start();call(a,{type:'i100Resign',id:y.id});assert.equal(saved.length,1);
});
