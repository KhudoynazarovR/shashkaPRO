'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), R=require('../swissrules'), C=require('../groupcleanup');
test('Swiss normal and optional bonus rules',()=>{
 const s=(x)=>R.score({winner:'white',plies:14,...x});
 assert.deepEqual([s({}).sw,s({winner:'black'}).sb,s({winner:'draw'}).sw],[2,2,1]);
 assert.equal(s({both:true}).sw,0);
 assert.equal(s({enabled:true,berserk:{white:true}}).sw,3);
 assert.equal(s({enabled:true,berserk:{white:true},plies:13}).sw,2);
 assert.equal(s({fire:true,streakW:2}).sw,4);
 assert.equal(s({fire:true,streakW:2,enabled:true,berserk:{white:true}}).sw,5);
 assert.equal(s({reason:'noshow',fire:true,streakW:2,enabled:true,berserk:{white:true}}).sw,2);
 assert.equal(s({winner:'draw',fire:true,streakW:2}).streakW,0);
 assert.equal(R.berserkTime('1+1'),false);assert.equal(R.berserkTime('0+1'),false);assert.equal(R.berserkTime('5+3'),true);
 assert.ok(R.compare({score:6,buch:10,sb:5,name:'A'},{score:6,buch:9,sb:10,name:'B'},true)<0);
});
test('message expiry survives checkpoint; 429 retries; private messages ignored',async()=>{
 let now=1000000,saved=[],calls=0,r={ok:true};
 const opts={now:()=>now,persist:async x=>{saved=JSON.parse(JSON.stringify(x))},remove:async()=>{calls++;return r}};
 let q=C.createQueue(opts);assert.equal(q.track('123',1,{due:now}),false);q.track('-1001',1,{due:now+C.RESULT_MS});await q.flush();
 q=C.createQueue({...opts,initial:saved});await q.tick();assert.equal(calls,0);now+=C.RESULT_MS;r={error_code:429,parameters:{retry_after:30}};await q.tick();assert.equal(calls,1);assert.equal(q.size(),1);now+=29000;await q.tick();assert.equal(calls,1);now+=1000;r={ok:true};await q.tick();assert.equal(calls,2);assert.equal(q.size(),0);
 assert.equal(C.cardDue({text:'🏁 x',cancelled:true},now).due,now+C.CANCEL_MS);
});
