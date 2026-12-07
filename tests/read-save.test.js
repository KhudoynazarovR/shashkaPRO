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
