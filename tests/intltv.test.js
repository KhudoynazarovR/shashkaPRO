'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),R=require('../intl100'),{create}=require('../intltv');
function H(){let t=1e7,mid=0;const calls=[],rooms=new Map(),sent=[];let fail=null;
 const tv=create({rooms,now:()=>t,groups:()=>['-1','-2'],visible:u=>u!=='99',draw:async()=>Buffer.from('x'),onSent:(c,r)=>sent.push(c+r.id),call:async(m,p,b)=>{calls.push([m,p,b]);if(fail){const f=fail;fail=null;return f;}return {ok:true,result:{message_id:p.message_id||++mid,photo:[{file_id:'F'+calls.length}]}};}});
 const add=(id,e=1500,u='1')=>{let s=R.create();s=R.play(s,[32,28]);s=R.play(s,[19,23]);const r={id,link:'l'+id,ids:[null,u,'2'],names:[null,'A<b>','B'],info:[null,{elo:e,prov:true},{elo:1500}],tc:'3+2',state:s,result:null};rooms.set(id,r);return r;};
 return {tv,calls,rooms,sent,add,go:n=>t+=n,fail:f=>fail=f};}
test('har guruhga bitta rasm, yurishda o‘sha xabar yangilanadi, 5 soniyadan tez emas, natijadan keyin o‘sha xabarda yangi o‘yin',async()=>{
 const h=H(),r=h.add('g');await h.tv.tick();
 assert.deepEqual(h.calls.map(c=>[c[0],c[1].chat_id]),[['sendPhoto','-1'],['sendPhoto','-2']]);assert(h.calls[0][2]);assert.equal(h.calls[1][1].photo,'F1');assert.equal(h.calls[1][2],null);assert.equal(h.sent.length,2);
 assert.match(h.calls[0][1].caption,/100 katakli · 3\+2\n⚪ A&lt;b&gt; 1500\?\n⚫ B 1500\n⚪ A&lt;b&gt; yuradi · 1-yurish/);assert.match(h.calls[0][1].reply_markup.inline_keyboard[0][0].url,/i100_lg$/);
 h.calls.length=0;r.state=R.play(r.state,[28,19]);h.go(2000);await h.tv.tick();assert.equal(h.calls.length,0);h.go(3000);await h.tv.tick();assert.deepEqual(h.calls.map(c=>c[0]),['editMessageMedia','editMessageMedia']);
 h.go(5000);await h.tv.tick();assert.equal(h.calls.length,2);
 r.result={winner:1,reason:'resign'};h.calls.length=0;await h.tv.tick();assert.match(h.calls[0][1].media.caption,/G‘olib: <b>A&lt;b&gt;/);
 h.add('n',1700);h.calls.length=0;h.go(60000);await h.tv.tick();assert.equal(h.calls.length,0);h.go(61000);await h.tv.tick();assert.equal(h.calls[0][0],'editMessageMedia');assert.match(h.calls[0][1].reply_markup.inline_keyboard[0][0].url,/i100_ln$/);
});
test('429 da kutadi, yashirin o‘yinchi va boshlanmagan o‘yin efirga chiqmaydi',async()=>{
 const h=H();h.add('x',1500,'99');h.add('y').state=R.create();await h.tv.tick();assert.equal(h.calls.length,0);
 h.add('g');h.fail({ok:false,error_code:429,parameters:{retry_after:30}});await h.tv.tick();assert.equal(h.calls.length,2);h.calls.length=0;h.go(20000);await h.tv.tick();assert.equal(h.calls.length,0);h.go(11000);await h.tv.tick();assert.equal(h.calls.length,1);
});
