'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j);};
test('broadcast serializes shared payload only once, skips closed and excluded clients',()=>{
 let count=0,received=[];
 const clients=new Map([['a',{id:'a',ws:{readyState:1,send:s=>received.push(['a',s])}}],['b',{id:'b',ws:{readyState:1,send:s=>received.push(['b',s])}}],['c',{id:'c',ws:{readyState:3,send:()=>assert.fail('closed')}}],['d',{id:'d',ws:{readyState:1,send:()=>assert.fail('excluded')}}]]);
 const broadcast=vm.runInNewContext(extract(src('server.js'),'function broadcast(', 'function playerList(')+'\nbroadcast',{clients,JSON:{stringify:v=>{count++;return JSON.stringify(v);}}});
 broadcast({type:'players',players:[{id:'x'}]},'d');
 assert.equal(count,1);assert.equal(received.length,2);assert.equal(received[0][1],received[1][1]);
});
test('spectator requests do not trigger global presence broadcasts',()=>{
 const code=extract(src('server.js'),'    if (roomsApi.handle(c, m)) {','    if (m.type === "register")');
 let count=0;
 const run=vm.runInNewContext('(function(m){'+code+'})',{roomsApi:{handle:()=>true},c:{},notifyPlayers:()=>count++});
 run({type:'roomLive'});run({type:'roomPeek'});assert.equal(count,0);
 run({type:'roomJoin'});assert.equal(count,1);
});
test('roomLive uses a bounded public snapshot and recomputes after TTL',()=>{
 const code=extract(src('rooms.js'),'  let liveSnapshot = null, liveSnapshotAt = 0;','    if (m.type === "roomPeek")');
 let now=1000,scans=0,results=[];
 const rooms={values(){scans++;return [{id:'a',white:{name:'A'},black:{name:'B'},members:['u'],moves:[],tc:'3+2'},{id:'test',masterTest:true,white:{},black:{}}];}};
 const run=vm.runInNewContext(code+'}\nhandle',{rooms,clients:new Map([['u',{}]]),colorOf:()=>true,_liveElo:()=>1500,_bd64:()=>'',Date:{now:()=>now},send:(ws,data)=>results.push(JSON.parse(JSON.stringify(data)))});
 run({ws:1},{type:'roomLive'});now+=500;run({ws:2},{type:'roomLive'});assert.equal(scans,1);assert.deepEqual(results[0],results[1]);assert.equal(results[0].list.length,1);
 now+=251;run({ws:3},{type:'roomLive'});assert.equal(scans,2);
});
test('Android runtime and active source defaults no longer use the old hosting hostname',()=>{
 for(const f of ['android-app/capacitor.config.json','android-app/package.json','android-app/www/index.html','bot/bot.py','index.html','public/privacy.html','pztour.js','quests.js','socialview.js','tekshir.js','voice.js','weblogin.js']){
  assert(!/shashkapro(?:-eu)?\.onrender\.com/.test(src(f)),f);
 }
 assert.equal(JSON.parse(src('android-app/capacitor.config.json')).server.url,'https://shashkapro.uz');
});
