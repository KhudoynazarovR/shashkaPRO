'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{create}=require('../intlads');
function H(extra={}){let t=1e6,mid=0;const tg=[],push=[],timers=[];
 const ads=create({now:()=>t,rating:()=>({r:1500,prov:true}),groups:()=>['-1001111111','-1002222222'],later:(f,ms)=>timers.push(f),lobby:()=>({intlTargets:()=>['7','8'],pushUid:(u,m)=>push.push([u,m.type])}),tg:async(m,p)=>{tg.push([m,p]);return {ok:true,result:{message_id:++mid}};},...extra});
 const row=(u='1')=>({id:'a'.repeat(15)+u,u,name:'Ali',tc:'3+2',until:0});const flush=async()=>{while(timers.length)timers.shift()();for(let i=0;i<30;i++)await null;};
 return {ads,tg,push,row,flush,go:n=>t+=n};}
const room=()=>({tc:'3+2',ids:[null,'1','2'],names:[null,'Ali','Vali'],state:{ply:20},result:null});
test('zalga taklif va ikki guruhga karta; guruhdan kirilsa karta faqat o‘sha guruhda qoladi va natijaga aylanadi',async()=>{
 const h=H(),r=h.row(),x=room();assert.equal(h.ads.open(r),2);assert.deepEqual(h.push,[['7','i100InviteIn'],['8','i100InviteIn']]);assert.equal(h.tg.length,0);await h.flush();
 assert.deepEqual(h.tg.map(a=>a[0]),['sendMessage','sendMessage']);assert.match(h.tg[0][1].reply_markup.inline_keyboard[0][0].url,/startapp=i100_a{15}1_g1001111111$/);assert(r.until>0);assert.match(h.tg[0][1].text,/Reyting: 1500\?\n/);
 h.tg.length=0;await h.ads.found(r,x,'1002222222');assert.equal(h.push.filter(p=>p[1]==='i100InviteGone').length,2);
 assert.deepEqual(h.tg.filter(a=>a[0]==='deleteMessage').map(a=>a[1].chat_id),['-1001111111']);const e=h.tg.find(a=>a[0]==='editMessageText');assert.equal(e[1].chat_id,'-1002222222');assert.match(e[1].text,/Raqib topildi/);assert.equal(h.tg.find(a=>a[0]==='sendMessage')[1].chat_id,'1');
 x.result={winner:1,reason:'resign'};h.tg.length=0;await h.ads.finished(x);assert.equal(h.tg.length,1);assert.match(h.tg[0][1].text,/NATIJA[^]*G‘olib: Ali/);
});
test('ilovada topilsa yoki bekor qilinsa kartalar o‘chadi, 5 soniyadan oldin bekor qilinsa karta chiqmaydi, takror e‘lon cheklangan',async()=>{
 const h=H(),r=h.row();h.ads.open(r);await h.flush();h.tg.length=0;const x=room();await h.ads.found(r,x,'');assert.deepEqual(h.tg.map(a=>a[0]),['deleteMessage','deleteMessage']);x.result={winner:0};h.ads.finished(x);assert.equal(h.tg.length,2);
 const r2=h.row('3');h.ads.open(r2);h.ads.cancel(r2);h.tg.length=0;await h.flush();assert.equal(h.tg.length,0);
 const r3=h.row();h.push.length=0;assert.equal(h.ads.open(r3),0);await h.flush();assert.equal(h.tg.length,0); // 60 soniya ichida qayta e'lon yo'q
 h.go(61000);const r4=h.row();h.ads.open(r4);await h.flush();assert.equal(h.tg.length,2);
});
test('yuborilayotganda bekor qilingan karta ham o‘chiriladi',async()=>{
 let free;const calls=[];const h=H({groups:()=>['-1001111111'],tg:(m,p)=>{calls.push(m);return m==='sendMessage'?new Promise(f=>{free=()=>f({ok:true,result:{message_id:5}});}):Promise.resolve({ok:true});}});
 const r=h.row();h.ads.open(r);await h.flush();h.ads.cancel(r);free();await h.flush();assert.deepEqual(calls,['sendMessage','deleteMessage']);
});
