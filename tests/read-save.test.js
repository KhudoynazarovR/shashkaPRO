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
 assert(/getOrCreate\(\{ id: uid, first_name: name(, _campaignStart:campaignStart)? \}, false\)/.test(src('lobby.js')));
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
 const file=timers.find(t=>t.ms===600000);file.f();await Promise.resolve();
 assert.equal(timers.filter(t=>t.ms===10000).length,1);
 assert.equal(timers.filter(t=>t.ms===600000).length,2);
});

test('quest activity persists new days and at five-minute intervals, not every read',()=>{
 const raw=src('quests.js'),a=raw.indexOf('const activitySavedAt'),b=raw.indexOf('const addDay',a);
 let now=1000000,day='2026-12-07';
 const touch=vm.runInNewContext(raw.slice(a,b)+'\ntouch',{Date:{now:()=>now},dayKey:()=>day});
 const u={created:1,days:[day],seen:now};
 assert.equal(touch(u),false);
 now+=1000;assert.equal(touch(u),false);assert.equal(u.seen,now);
 now+=299000;assert.equal(touch(u),true);
 now+=1000;assert.equal(touch(u),false);
 day='2026-12-08';assert.equal(touch(u),true);assert.equal(u.days.at(-1),day);
});
test('quest reads persist changed daily tasks but do not persist identical views',()=>{
 const raw=src('quests.js'),a=raw.indexOf("  if (p === '/api/quests' && req.method === 'GET')"),b=raw.indexOf("  if (p === '/api/admin/stats'",a);
 assert(a>=0&&b>a);let saves=0,activity=false,change=false;
 const u={qd:{d:'today'}};
 const fn=vm.runInNewContext('(function(){'+raw.slice(a,b)+'})',{p:'/api/quests',req:{method:'GET'},u,uid:'1',touch:()=>activity,view:()=>{if(change)u.qd.pzs=[1,2];return{}},isAdmin:()=>false,store:{save:()=>saves++},send(){},res:{}});
 fn();assert.equal(saves,0);change=true;fn();assert.equal(saves,1);fn();assert.equal(saves,1);activity=true;fn();assert.equal(saves,2);
});
test('league view persists initialization and new awards, not identical reads',()=>{
 const raw=src('leagues.js'),a=raw.indexOf('function view(uid)'),b=raw.indexOf('function handle(',a);
 const u={diamonds:5};let saves=0,award=false;
 const view=vm.runInNewContext(raw.slice(a,b)+'\nview',{rollover(){},users:()=>({'1':u}),lg:u=>u.lg||(u.lg={tier:0,w:'today',xp:0}),checkAch:u=>{u.ach=u.ach||{got:{}};if(award&&!u.ach.got.a){u.ach.got.a=1;u.diamonds+=10;return ['a']}return[]},table:()=>({}),ACH:[],TIERS:[],XP:{},PRIZE:[],weekEnd:()=>0,store:{save:()=>saves++}});
 view('1');assert.equal(saves,1);view('1');assert.equal(saves,1);award=true;view('1');assert.equal(saves,2);assert.equal(u.diamonds,15);view('1');assert.equal(saves,2);
});
