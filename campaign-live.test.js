'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('./campaign-live'),S=require('./campaign-settlement');
test('final snapshot prepared once, not before deadline',()=>{const db={users:{'1':{diamonds:500},'2':{campaignDec26:{inviter:'1',at:S.start,qualifiedAt:S.start+3,games:['a','b','c'],opponents:['3','4','5']}}}};assert.equal(C.prepare(db,S.end-1),null);assert.equal(C.prepare(db,S.end).coins,10100);assert.equal(db.users['1'].diamonds,10600);assert.equal(C.prepare(db,S.end+1),null);assert.equal(db.users['1'].diamonds,10600);});
test('Telegram message links, photo, opt-out, preview labeling',()=>{const m=C.message('123','Bot','play','photo');assert.equal(m.method,'sendPhoto');assert.equal(m.body.chat_id,'123');assert.ok(m.body.caption.includes('16-dekabr'));assert.ok(m.body.reply_markup.inline_keyboard[0][0].url.endsWith('promo_dec26'));assert.ok(decodeURIComponent(m.body.reply_markup.inline_keyboard[1][0].url).includes('promo_dec26_123'));assert.equal(m.body.reply_markup.inline_keyboard[2][0].callback_data,'nf:off:promo');assert.equal(C.eligible({nf:{promo:false}}),false);assert.equal(C.eligible({ntfOn:false}),false);assert.equal(C.eligible({}),true);assert.ok(C.message('123','Bot','play',null,true).body.text.includes('SINOV'));});
test('atomic writer rolls back and never commits after failure',async()=>{const calls=[];const client={query:async(sql)=>{calls.push(sql);if(sql.startsWith('select'))return {rows:[]};if(sql.includes('on conflict'))throw Error('fixture write failure');return {rows:[]};}};await assert.rejects(C.atomicRows(client,[['u:1','{}']],null,{campaign:'dec26',settledAt:S.end}),/fixture/);assert.equal(calls.at(-1),'ROLLBACK');assert.ok(!calls.includes('COMMIT'));});
test('broadcast respects opt-outs and durable claims',async()=>{const old=process.env.CAMPAIGN_DEC26_LIVE;process.env.CAMPAIGN_DEC26_LIVE='1';try{const users={'1':{},'2':{nf:{promo:false}},'3':{},'guest':{}};const keys=new Set(),sent=[];const store={isReady:()=>true,users:()=>users,archiveQuery:async(sql,[key])=>{if(sql.startsWith('select'))return {rows:[]};if(keys.has(key))return {rowCount:0};keys.add(key);return {rowCount:1};}};const opts={store,api:async(method,body)=>{sent.push(body.chat_id);return {ok:true};},bot:'Bot',app:'play',photo:'fileid',clock:()=>S.start+1,sleep:async()=>{}};assert.equal((await C.broadcast(opts)).sent,2);assert.equal((await C.broadcast(opts)).sent,0);assert.deepEqual(sent,['1','3']);}finally{if(old===undefined)delete process.env.CAMPAIGN_DEC26_LIVE;else process.env.CAMPAIGN_DEC26_LIVE=old;}});

test('HTML caption: bold, escaped admin text, personal link, preview parity and length guard',()=>{
 const post='**Sarlavha**\nA & B <script> "test"';
 const a=C.message('123','Bot','play','photo',true,post),b=C.message('456','Bot','play','photo',false,post);
 assert.equal(a.body.parse_mode,'HTML');assert.equal(b.body.parse_mode,'HTML');
 assert.ok(a.body.caption.includes('<b>Sarlavha</b>'));assert.ok(b.body.caption.includes('<b>Sarlavha</b>'));
 assert.ok(b.body.caption.includes('A &amp; B &lt;script&gt; &quot;test&quot;'));
 assert.ok(!b.body.caption.includes('SINOV'));assert.ok(a.body.caption.includes('SINOV'));
 assert.ok(a.body.caption.includes('promo_dec26_123'));assert.ok(b.body.caption.includes('promo_dec26_456'));
 assert.ok(!b.body.caption.includes('promo_dec26_123'));
 assert.throws(()=>C.validatePost('x'.repeat(801)));assert.throws(()=>C.validatePost(' '));
});
test('custom post database persistence and reset',async()=>{
 let val=null;const store={isReady:()=>true,archiveQuery:async()=>({rows:val===null?[]:[{v:val}]}),kvSet:async(k,v)=>{assert.equal(k,'campaignDec26Post');val=v;return true;}};
 assert.equal(await C.getPost(store),C.DEFAULT_POST);
 await C.savePost(store,'**Yangi post**');assert.equal(await C.getPost(store),'**Yangi post**');
 await C.savePost(store,null);assert.equal(await C.getPost(store),C.DEFAULT_POST);
 await assert.rejects(C.savePost({...store,kvSet:async()=>false},'New'),/saqlanmadi/);
});
