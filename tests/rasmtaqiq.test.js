'use strict';
// Nomaqbul rasm: admin o'chiradi va 1 oyga yoki butunlay yopadi
const test=require('node:test'),assert=require('node:assert/strict');
process.env.ADMIN_IDS='1';
const us={1:{name:'Admin'},7:{name:'X',avatar:'data:image/jpeg;base64,AAAA'}},sent=[];
const store={db:{},users:()=>us,save(){}};
require.cache[require.resolve('../store.js')]={id:'store',filename:'store',loaded:true,exports:store};
const gc=require.resolve('../gcard.js');require.cache[gc]={id:gc,filename:gc,loaded:true,exports:{tg:(m,p)=>{sent.push(p);return Promise.resolve({ok:true});}}};
const M=require('../mod.js');
const post=(me,j)=>{let out;M.handle({method:'POST',headers:{}},{},'/api/mod',{verifyInitData:()=>({id:me}),send:(r,c,x)=>{out={c,...x};},readBody:(q,n,f)=>f(JSON.stringify(j))});return out;};
test('1 oy: rasm o‘chadi, 30 kun yopiq, birinchi martadayoq',()=>{
 const r=post(1,{uid:'7',act:'av',days:30,reason:'Nomaqbul rasm'});assert.equal(r.days,30);assert.equal(us[7].avatar,undefined);
 assert.ok(M.isAvBanned('7'));assert.ok(Math.abs(us[7].sanc.av.until-Date.now()-30*864e5)<5000);assert.equal(r.sanc.av.perm,false);assert.match(sent.at(-1).text,/30 kun/);assert.doesNotMatch(sent.at(-1).text,/1 kun →/);
});
test('butunlay: muddatsiz, «Bekor» ochadi',()=>{
 us[7].avatar='x';const r=post(1,{uid:'7',act:'av',days:0});assert.equal(r.days,0);assert.equal(r.sanc.av.perm,true);assert.equal(us[7].avatar,undefined);assert.match(M.avText('7'),/butunlay/);assert.match(sent.at(-1).text,/butunlay/);
 post(1,{uid:'7',act:'undo'});assert.equal(M.isAvBanned('7'),false);
});
test('faqat admin; chat va o‘yin jazosi zinapoyasi o‘zgarmagan',()=>{
 assert.equal(post(7,{uid:'1',act:'av',days:0}).c,403);assert.deepEqual([1,2,3].map(()=>M.punish('7','chat','a','1').days),[1,7,30]);
});
test('taqiqda chatdagi Telegram surati ham chiqmaydi',()=>{
 M.punish('7','av','a','1',0);let c;require('../pchat.js').http({headers:{}},{},new URL('http://x/api/pchat/tgav?u=7'),{send:(r,k)=>{c=k;}});assert.equal(c,404);
});
test.after(()=>setTimeout(()=>process.exit(process.exitCode||0),100));
