'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ser=require('../dbserialize');
const sha=s=>crypto.createHash('sha1').update(s).digest('hex');
function fixture(){
 const image='data:image/png;base64,'+'A'.repeat(2000);
 return {users:{'101':{elo:1764,name:'Oʻyinchi 😀',avatar:image,history:[{result:'draw',score:3}]},'202':{elo:1900,name:'a\u0000b\ud800c',avatar:image}},puzzles:[{id:1,moves:[1,2,3]}],settings:{enabled:true,nil:null},skip:undefined};
}
function legacy(db){
 const source=fs.readFileSync(path.join(__dirname,'../store.js'),'utf8'),start=source.indexOf('const BAD ='),end=source.indexOf('function packJson',start),a=source.indexOf('function packVal('),b=source.indexOf('// vaqtinchalik ulanish',a);
 const f=vm.runInNewContext(source.slice(start,end)+source.slice(a,b)+'\npackVal',{crypto,hashOf:new Map(),BLOB:'@@blob:'});
 const blobs=new Map(),keys=Object.keys(db).filter(k=>k!=='users'&&db[k]!==undefined),rows=[];
 const buckets=Array.from({length:16},()=>({}));
 for(const id of Object.keys(db.users))buckets[ser.bucketOf(id,16)][id]=db.users[id];
 for(const [k,v] of [...keys.map(k=>['s:'+k,db[k]]),...buckets.map((v,i)=>['u:'+i,v])]){const str=f(v,blobs);rows.push([k,str,sha(str)]);}
 return {keys,rows,blobs:[...blobs].map(([h,v])=>[h,JSON.stringify(v)]),nUsers:Object.keys(db.users).length,puzzles:(db.puzzles||[]).length};
}
test('packed rows exactly match the legacy serializer, including Unicode and images',()=>assert.deepEqual(ser.packRows(fixture()),legacy(fixture())));
test('worker produces identical rows and metadata',async()=>assert.deepEqual(await ser.run('rows',fixture()),legacy(fixture())));
test('unchanged rows and existing images are omitted',async()=>{const db=fixture(),a=legacy(db),r=await ser.run('rows',db,{hashes:a.rows.map(([k,s,h])=>[k,h]),blobs:a.blobs.map(([h])=>h)});assert.equal(r.rows.length,0);assert.equal(r.blobs.length,0);assert.equal(r.nUsers,2);});
test('one rating change persists exactly the changed bucket',async()=>{const db=fixture(),a=legacy(db);db.users['101'].elo=1800;const r=await ser.run('rows',db,{hashes:a.rows.map(([k,s,h])=>[k,h]),blobs:a.blobs.map(([h])=>h)});assert.equal(r.rows.length,1);assert.equal(JSON.parse(r.rows[0][1])['101'].elo,1800);assert.equal(r.blobs.length,0);});
test('new avatar is included and not confused with old image',async()=>{const db=fixture(),a=legacy(db);db.users['101'].avatar='data:image/png;base64,'+'B'.repeat(2000);const r=await ser.run('rows',db,{hashes:a.rows.map(([k,s,h])=>[k,h]),blobs:a.blobs.map(([h])=>h)});assert.equal(r.blobs.length,1);assert.equal(JSON.parse(r.blobs[0][1]),db.users['101'].avatar);});
test('local snapshot round-trips exactly like JSON.stringify',async()=>{const db=fixture();assert.equal(await ser.run('snapshot',db),JSON.stringify(db));});
test('snapshot is isolated from later mutations while worker runs',async()=>{const db=fixture(),before=JSON.stringify(db);const pending=ser.run('snapshot',db);db.users['101'].elo=1;assert.equal(await pending,before);});
test('concurrent saves return their respective data',async()=>{const dbs=Array.from({length:5},(_,i)=>({users:{x:{elo:i}}}));const out=await Promise.all(dbs.map(d=>ser.run('snapshot',d)));assert.deepEqual(out,dbs.map(d=>JSON.stringify(d)));});
test('uncloneable JSON values retain compatibility fallback',async()=>{const db={users:{x:{elo:10,ignored:()=>1}}};assert.equal(await ser.run('snapshot',db),JSON.stringify(db));});
test('worker can be switched off for emergency rollback without data changes',async()=>{const old=process.env.SP_DB_WORKER;try{process.env.SP_DB_WORKER='0';assert.deepEqual(await ser.run('rows',fixture()),legacy(fixture()));}finally{if(old===undefined)delete process.env.SP_DB_WORKER;else process.env.SP_DB_WORKER=old;}});

test('JSON transferable row snapshot preserves values and isolates later mutations',async()=>{
 const db=fixture(),before=legacy(db),pending=ser.run('rows',db);
 db.users['101'].elo=999;db.users['101'].avatar='changed';
 assert.deepEqual(await pending,before);
});
test('legacy structured clone transport remains available and equivalent',async()=>{
 const prior=process.env.SP_DB_TRANSFER;
 try{process.env.SP_DB_TRANSFER='clone';assert.deepEqual(await ser.run('rows',fixture()),legacy(fixture()));}
 finally{if(prior===undefined)delete process.env.SP_DB_TRANSFER;else process.env.SP_DB_TRANSFER=prior;}
});


test('split transfer preserves nested snapshot while yielding between chunks',async()=>{
 const db=fixture();db.users['101'].avatar='data:image/png;base64,'+'X'.repeat(900000);
 db.users['101'].history=Array.from({length:1200},(_,i)=>({i,moves:[1,2,3]}));
 db.misc={arr:[undefined,,null,NaN,Infinity,'😀','a\\b\n'],skip:undefined};
 const before=JSON.stringify(db), expected=legacy(JSON.parse(before));
 const rows=ser.run('rows',db),snap=ser.run('snapshot',db);
 db.users['101'].elo=1;db.users['101'].history[0].moves.push(99);db.misc.arr[0]=3;
 assert.deepEqual(await rows,expected);assert.equal(await snap,before);
});
test('chunked encoding retains JSON semantics for plain database values',()=>{
 const db=fixture();db.misc={a:[undefined,,null,NaN,-Infinity,'😀','\\','\u0000'],b:undefined};
 assert.equal([...ser.jsonParts(ser.capture(db))].join(''),JSON.stringify(db));
});

test('split transfer does not corrupt Unicode at chunk boundaries',async()=>{
 const db={users:{},text:'X'.repeat(262130)+'😀'+'Y'.repeat(262144)+'😃'};
 const prior=process.env.SP_DB_TRANSFER;
 try{process.env.SP_DB_TRANSFER='split';assert.equal(await ser.run('snapshot',db),JSON.stringify(db));assert.deepEqual(await ser.run('rows',db),ser.packRows(db));}
 finally{if(prior===undefined)delete process.env.SP_DB_TRANSFER;else process.env.SP_DB_TRANSFER=prior;}
});
test('cooperative mode remains compatible when explicitly selected',async()=>{
 const db=fixture(),prior=process.env.SP_DB_TRANSFER;
 try{process.env.SP_DB_TRANSFER='cooperative';assert.deepEqual(await ser.run('rows',db),legacy(db));assert.equal(await ser.run('snapshot',db),JSON.stringify(db));}
 finally{if(prior===undefined)delete process.env.SP_DB_TRANSFER;else process.env.SP_DB_TRANSFER=prior;}
});


function checkpointHarness() {
 const source=fs.readFileSync(path.join(__dirname,'../store.js'),'utf8');
 const a=source.indexOf('function canSaveSections('), b=source.indexOf('// ---- to',a);
 assert(a>=0&&b>a);
 const db=fixture();db.rSave='room-new';db.tSave='tournament-old';
 const rows=[],inputs=[],timers=[];
 const ctx={db,UB:16,v2:true,v2Since:1,lastFullAt:100000,lastBk:100000,persistedSections:new Set(['puzzles','settings','rSave','tSave']),CHECKPOINT_SECTIONS:new Set(['rSave','tSave']),Date:class extends Date{static now(){return 100100}},pool:{},ready:true,writing:false,loadedUsers:2,lastHash:new Map(),savedBlobs:new Set(),writes:0,failN:0,console:{log(){}},setTimeout:(f,ms)=>timers.push({f,ms}),alertAdmin(){},dbSerialize:{resetInc(){},runInc:async(data,opts)=>{inputs.push(JSON.parse(JSON.stringify(data)));return ser.packRows(data,opts)},run:async(kind,data,opts)=>{inputs.push(JSON.parse(JSON.stringify(data)));return ser.packRows(data,opts)}},putRow:async(k,s,h)=>{rows.push([k,s]);return true},q:async()=>{}};
 const h=vm.runInNewContext(source.slice(a,b)+'\n({writeDb,canSaveSections})',ctx);
 return {ctx,db,rows,inputs,h};
}
test('audited checkpoint writes only selected existing section, not empty user buckets',async()=>{
 const {h,rows,inputs,db}=checkpointHarness();
 assert.equal(await h.writeDb(false,['rSave']),true);
 assert.equal(inputs.length,1);assert.deepEqual(inputs[0],{users:{},rSave:db.rSave});
 assert.deepEqual(rows,[['s:rSave',JSON.stringify(db.rSave)]]);
});
test('unregistered sections, force saves and periodic reconciliation use full snapshots',async()=>{
 for(const variant of ['new','unknown','force','periodic','backup']){
  const {h,ctx,rows,inputs}=checkpointHarness();
  if(variant==='new')ctx.persistedSections.delete('rSave');
  if(variant==='periodic')ctx.lastFullAt=1;
  if(variant==='backup'){ctx.lastBk=-90000000;ctx.q=async()=>{};ctx.packVal=JSON.stringify;}
  assert.equal(await h.writeDb(variant==='force',variant==='unknown'?['settings']:['rSave']),true,variant);
  assert.equal(Object.keys(inputs[0].users).length,2,variant);
  assert(rows.some(([k])=>k.startsWith('u:')),variant);
 }
});
function scheduleHarness(){
 const raw=fs.readFileSync(path.join(__dirname,'../store.js'),'utf8'),a=raw.indexOf('let dbTimer = null, fullPending'),b=raw.indexOf('let botProfileQueue',a);
 assert(a>=0&&b>a);
 const calls=[],timers=new Map();let seq=0,resolve;
 const ctx={URL_:'postgres',masterClosing:false,ready:true,writing:false,timer:null,CHECKPOINT_SECTIONS:new Set(['rSave','tSave']),setTimeout:(f,ms)=>{timers.set(++seq,{f,ms});return seq},writeFileBackground:async()=>true,writeDb:(force,sections)=>{calls.push(sections&&Array.from(sections));return new Promise(r=>resolve=r)}};
 const h=vm.runInNewContext(raw.slice(a,b)+'\n({save,saveSection,flushScheduled})',ctx);
 const run=ms=>{const e=[...timers].find(x=>x[1].ms===ms);assert(e,'timer '+ms);timers.delete(e[0]);return e[1].f()};
 return {ctx,h,calls,timers,run,resolve:ok=>resolve(ok)};
}
test('checkpoint scheduler coalesces updates, full saves supersede, and changes during writes survive',async()=>{
 const x=scheduleHarness();x.h.saveSection('rSave');x.h.saveSection('rSave');x.h.saveSection('tSave');
 assert.equal([...x.timers.values()].filter(t=>t.ms===10000).length,1);
 let p=x.run(10000);assert.deepEqual(x.calls,[['rSave','tSave']]);
 x.h.saveSection('rSave');x.h.save();x.resolve(true);await p;
 p=x.run(10000);assert.deepEqual(x.calls,[['rSave','tSave'],null]);x.resolve(true);await p;
});
test('failed checkpoint is retried and unknown change keeps full-save protection',async()=>{
 const x=scheduleHarness();x.h.saveSection('rSave');let p=x.run(10000);x.resolve(false);await p;
 x.h.saveSection('tSave');p=x.run(10000);assert.deepEqual(x.calls,[['rSave'],['rSave','tSave']]);
 x.h.saveSection('unknown');x.resolve(false);await p;
 p=x.run(10000);assert.equal(x.calls[2],null);x.resolve(true);await p;
});
