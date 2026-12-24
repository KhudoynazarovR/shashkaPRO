'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{create}=require('../intlcard'),{createService}=require('../intlroom');
function H(){let t=1e6;const d={},tg=[],push=[];const cards=create({now:()=>t,db:()=>d,base:()=>'https://x.uz',allowed:()=>true,lobby:()=>({pushUid:(u,m)=>push.push([u,m.type])}),tg:async(m,p)=>{tg.push([m,p]);return {ok:true};}});
 const s=createService({now:()=>t,enabled:()=>true,allowed:()=>true,visible:()=>true,why:()=>'',blocked:()=>false,rate:()=>null,h2h:()=>null,info:u=>({uid:u,elo:1500,prov:true}),cards,send:(c,m)=>c.out.push(m)});
 const client=id=>({lb:{uid:id,name:'P'+id,tg:true},ws:{readyState:1},out:[]}),card=(q='')=>{const r=cards.inline({query:q,from:{id:1,first_name:'Ali<'}}),id=r.result.id.slice(7);cards.chosen(id,'im');return {id,r};};
 return {s,cards,tg,push,client,card,go:n=>t+=n,join:(c,id)=>s.handle(c,{type:'i100Join',id})};}
test('qator: vaqt, havola, «100» yozilsa birinchi',()=>{const h=H(),{id,r}=h.card('100 5+3');assert(r.first);assert.match(r.result.title,/100 katakli shashka · 5\+3/);assert.match(id,/^[a-f0-9]{16}$/);assert(r.result.reply_markup.inline_keyboard[0][0].url.endsWith('startapp=i100_'+id));assert.match(r.result.input_message_content.message_text,/Ali&lt;/);assert.equal(h.card('9+9').r.result.title.slice(-3),'3+2');assert.equal(h.card('10+5').r.first,false);});
test('raqib avval kirsa yuboruvchiga xabar boradi, u kirgach o‘yin boshlanadi; uchinchi odam kira olmaydi, keyin tomosha qiladi',()=>{
 const h=H(),{id}=h.card(),a=h.client('1'),b=h.client('2'),c=h.client('3');h.join(b,id);
 assert.equal(b.out[0].queued,true);assert.deepEqual(h.push,[['1','i100InviteIn']]);assert(h.tg.some(x=>x[0]==='sendMessage'&&x[1].chat_id==='1'));h.join(b,id);assert.equal(h.tg.filter(x=>x[0]==='sendMessage').length,1);
 h.join(c,id);assert.equal(c.out.at(-1).type,'i100Gone');
 h.join(a,id);const x=a.out.at(-1);assert.equal(x.type,'i100State');assert.equal(x.side,1);assert.equal(b.out.at(-1).side,2);assert.equal(h.s.queue.size,0);assert.match(h.tg.at(-1)[1].text,/boshlandi/);
 h.join(c,id);assert.equal(c.out.at(-1).type,'i100Go');
 h.s.handle(a,{type:'i100Resign',id:x.id});assert.match(h.tg.at(-1)[1].text,/G‘olib — <b>P2/);assert.equal(h.tg.at(-1)[1].inline_message_id,'im');
});
test('yuboruvchi kutadi, tasodifiy qidiruvga qo‘shilmaydi; raqib chiqsa o‘rin bo‘shaydi; 1 soatdan keyin yopiladi',()=>{
 const h=H(),{id}=h.card(),a=h.client('1'),b=h.client('2'),c=h.client('3');h.join(a,id);h.s.handle(c,{type:'i100Queue',tc:'3+2'});assert.equal(h.s.rooms.size,0);h.s.handle(c,{type:'i100Cancel'});
 h.s.handle(a,{type:'i100Cancel'});h.join(b,id);h.s.handle(b,{type:'i100Cancel'});assert.match(h.tg.at(-1)[1].text,/raqib qidiryapti/);h.join(a,id);h.join(c,id);assert.equal(c.out.at(-1).side,2);
 const k=h.card().id;h.go(3600000);h.join(b,k);assert.equal(b.out.at(-1).type,'i100Gone');
});
