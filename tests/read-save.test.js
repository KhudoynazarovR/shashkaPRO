'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('unchanged read-only authentication does not schedule whole database save',()=>{
 const s=src('store.js'),a=s.indexOf('function getOrCreate('),b=s.indexOf('function isPremium',a);
 let saves=0;const db={users:{'1':{id:'1',name:'A',elo:1500}}};
 const get=vm.runInNewContext(s.slice(a,b)+'\ngetOrCreate',{db,save:()=>saves++,require:()=>({giveTrial(){},claim(){}})});
 assert.equal(get({id:1,first_name:'A'},false).elo,1500);assert.equal(saves,0);
 get({id:1,first_name:'B'},false);assert.equal(saves,1);assert.equal(db.users['1'].name,'B');
 get({id:2,first_name:'C'},false);assert.equal(saves,2);assert.equal(db.users['2'].diamonds,500);
 get({id:1,first_name:'B'});assert.equal(saves,3);
});
test('balance read and lobby registration opt out only of unchanged saves',()=>{
 assert(src('economy.js').includes("store.getOrCreate(tg, p !== '/api/balance')"));
 assert(src('lobby.js').includes("getOrCreate({ id: uid, first_name: name }, false)"));
});

test('premium and ticket reads skip unchanged registration writes; profile keeps achievement changes',()=>{
 assert(src('premium.js').includes("store.getOrCreate(t, req.method !== 'GET')"));
 assert(src('economy.js').includes("store.getOrCreate(_tg, req.method !== 'GET')"));
 assert(src('economy.js').includes("const u = store.getOrCreate(tg, false);\n    const _fresh = require('./ach.js').sync(tg.id);"));
 const raw=src('ach.js'),a=raw.indexOf('function sync('),b=raw.indexOf('function list(',a);
 const u={diamonds:50};let saves=0,unlocked=false;
 const sync=vm.runInNewContext(raw.slice(a,b)+'\nsync',{store:{users:()=>({'1':u}),save:()=>saves++},A:[['a','x','award','',10,()=>unlocked]],tg:()=>{}});
 sync(1);assert.equal(saves,1);assert(u.ach2Init);assert.equal(u.diamonds,50);
 sync(1);assert.equal(saves,1);
 unlocked=true;sync(1);assert.equal(saves,2);assert.equal(u.diamonds,60);
 sync(1);assert.equal(saves,2);
});
test('save source diagnostics are capped, log only code location, and file retries do not trigger DB writes',async()=>{
 const raw=src('store.js'),a=raw.indexOf('let dbTimer = null, fullPending'),b=raw.indexOf('let botProfileQueue',a);
 const logs=[],timers=[];let writes=0;
 const h=vm.runInNewContext(raw.slice(a,b)+'\n({save,flushScheduled,scheduleFile})',{
 URL_:'postgres',masterClosing:false,ready:true,writing:false,timer:null,CHECKPOINT_SECTIONS:new Set(['rSave','tSave']),
 setTimeout:(f,ms)=>{timers.push({f,ms});return timers.length;},console:{log:(x)=>logs.push(x)},writeFileBackground:async()=>false,writeDb:async()=>{writes++;return true;}
 });
 for(let i=0;i<100;i++)h.save();
 await h.flushScheduled();assert.equal(writes,1);assert.equal(logs.length,1);
 assert(logs[0].endsWith('samples 32'));assert(!logs[0].includes('/home/'));
 const file=timers.find(t=>t.ms===60000);file.f();await Promise.resolve();
 assert.equal(timers.filter(t=>t.ms===10000).length,1);
 assert.equal(timers.filter(t=>t.ms===60000).length,2);
});
