'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const U=require('../ugcore'),A=require('../gamearchive');
function sample(n=8){const s=U.start(),m=[];for(let i=0;i<n&&!s.over;i++){const x=U.moves(s)[0];assert.ok(x);assert.ok(U.play(s,x.from,x.to));m.push(s.last.slice());}return {kind:'ug',id:'ug-example',at:1700000000010,w:'Ali',b:'Vali',wu:'1',bu:'2',win:'white',tc:'3+2',m,preview:s.b.join('')};}
const sh={id:'sh-example',at:1700000000001,w:'W',b:'B',wu:'1',bu:'3',win:'white',m:[[5,0,4,1,[]]]};
test('Ugolki archive validates original 12+12, exact paths and final board; no fabricated history',()=>{
 const g=sample(),e=A.entryOf(g);assert.ok(e);assert.equal(e.game.kind,'ug');
 const t=A.ugTrace(g.m);assert.equal(t.preview,g.preview);assert.equal(t.st.b.filter(x=>x===1).length,12);assert.equal(t.st.b.filter(x=>x===2).length,12);
 assert.equal(A.highlight(g),null);assert.equal(A.entryOf({...g,m:[[0,63]]}),null);assert.equal(A.entryOf({...g,preview:'0'.repeat(64)}),null);
 assert.equal(A.ugTrace([]),null);
});
test('disk archive: legacy scopes unchanged, Ugolki and personal mixed filters, restart and replay',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-ug-archive-')),store={users:()=>({}),isReady:()=>true};
 try{let a=A.createArchive(store,dir,{background:false});const g=sample();assert.equal(a.record(g),true);assert.equal(a.record(g),true);assert.equal(a.record(sh),true);
 assert.deepEqual((await a.list('all','1')).list.map(x=>x.id),[sh.id]);
 assert.deepEqual((await a.list('mine','1')).list.map(x=>x.id),[sh.id]);
 const ug=await a.list('ug','3');assert.equal(ug.list.length,1);assert.ok(!('wu' in ug.list[0]));
 assert.equal((await a.list('mine-games','1')).list.length,2);assert.equal((await a.list('mine-games','3')).list.length,1);
 assert.equal((await a.list('mine-games','4')).list.length,0);
 a=A.createArchive(store,dir,{background:false});assert.deepEqual((await a.find(A.entryOf(g).key)).m,g.m);
 const bad={...g,id:'bad',m:[[0,63]]};assert.equal(a.record(bad),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('chiroyli o‘yinlar: shashka va ugolki alohida ro‘yxatda',()=>{
 const e=(k,ug)=>({key:k,game:{id:k,at:1,wu:'1',bu:'2',m:[[1]],...(ug?{kind:'ug',ugHighlight:{jumps:7}}:{highlight:{total:5}})}}),L=[e('s'),e('u',1),{key:'x',game:{id:'x',at:1,wu:'1',bu:'2',kind:'ug',m:[[1]]}}],ids=s=>A.pageOf(L,s,'9').list.map(x=>x.id);
 assert.deepEqual(ids('beautiful'),['s']);assert.deepEqual(ids('ug-beautiful'),['u']);assert.deepEqual(ids('beautiful-games').sort(),['s','u']);
});
test('archive database sync stores exact Ugolki game and mixed scope query preserves legacy type filter',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-ug-db-'));const rows=new Map(),sqls=[];
 const db=async(sql,p=[])=>{sqls.push(sql);if(sql.startsWith('SELECT k'))return {rows:[]};if(sql.startsWith('INSERT INTO game_archive ')){for(const r of JSON.parse(p[0]))rows.set(r.game_key,r);return {rows:[]};}if(sql.startsWith('SELECT game_key')){const scope=p[0];return {rows:[...rows.values()].filter(r=>(scope==='ug'?r.game.kind==='ug':scope==='mine-games'||scope==='beautiful-games'?true:r.game.kind!=='ug')&&(!['mine','mine-games'].includes(scope)||p[1].includes(r.wu)||p[1].includes(r.bu)))};}if(sql.startsWith('SELECT game FROM'))return {rows:[rows.get(p[0])].filter(Boolean)};return {rows:[]};};
 try{const a=A.createArchive({users:()=>({}),isReady:()=>true,archiveQuery:db},dir,{background:false});const g=sample();assert.ok(a.record(g));assert.ok(a.record(sh));await a.sync();assert.equal(rows.size,2);assert.equal((await a.list('ug','1')).list[0].kind,'ug');assert.equal((await a.list('all','1')).list.length,1);assert.equal((await a.list('mine-games','1')).list.length,2);assert.ok(sqls.some(s=>s.includes("game->>'kind'")&&s.includes('mine-games')));assert.deepEqual((await a.find(A.entryOf(g).key)).m,g.m);}
 finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('live room archives accepted moves, survives snapshot and creates distinct rematches',()=>{
 const root=path.join(__dirname,'..'),db={},hooks=[],records=[];
 const put=(f,exp)=>{const k=path.join(root,f);require.cache[k]={id:k,filename:k,loaded:true,exports:exp};};
 put('store.js',{db,isReady:()=>true,onShutdown:f=>hooks.push(f),save(){},saveSection(){}});
 put('auth.js',{verifyInitData:s=>s?{id:Number(String(s).split(':')[0]),first_name:String(s).split(':')[1]}:null});
 const nop={allowed:()=>true,MESSAGE:'',rated:()=>null,rtView:()=>null,tg:()=>null,isMuted:()=>false,censor:t=>t};
 for(const f of ['mgplay.js','gcard.js','mod.js','telegraminlinegames.js'])put(f,nop);
 put('gamearchive.js',{record:g=>{assert.ok(A.entryOf(g));records.push(JSON.parse(JSON.stringify(g)));return true;}});
 const fresh=()=>{delete require.cache[path.join(root,'ugroom.js')];return require('../ugroom');};
 const ws=()=>{const out=[];return {readyState:1,send:x=>out.push(JSON.parse(x)),out};};
 let room=fresh(),a=ws(),b=ws();room.handle({id:'c1',ws:a},{type:'ugCreate',init:'1:Ali',tc:'0'});const code=a.out.at(-1).code;room.handle({id:'c2',ws:b},{type:'ugJoin',code,init:'2:Vali'});
 let r=room.rooms.get(code);const move=()=>{const p=r.p.find(x=>x.side===r.S.turn),x=U.moves(r.S)[0];room.handle({id:p.cid,ws:p.ws},{type:'ugMove',code,from:x.from,to:x.to});};
 move();assert.equal(r.S.archiveMoves.length,1);const p=r.p.find(x=>x.side===r.S.turn);room.handle({id:p.cid,ws:p.ws},{type:'ugMove',code,from:0,to:63});assert.equal(r.S.archiveMoves.length,1);
 hooks.forEach(f=>f());assert.equal(db.ugLive[code].S.archiveMoves.length,1);clearTimeout(r.tmr);
 room=fresh();a=ws();b=ws();room.handle({id:'n1',ws:a},{type:'ugJoin',code,init:'1:Ali'});room.handle({id:'n2',ws:b},{type:'ugJoin',code,init:'2:Vali'});r=room.rooms.get(code);move();
 room.handle({id:'n1',ws:a},{type:'ugResign',code});assert.equal(records.length,1);assert.equal(records[0].m.length,2);
 room.handle({id:'n1',ws:a},{type:'ugResign',code});assert.equal(records.length,1);
 room.handle({id:'n1',ws:a},{type:'ugAgain',code});room.handle({id:'n2',ws:b},{type:'ugAgain',code});assert.equal(r.S.archiveMoves.length,0);move();room.handle({id:'n2',ws:b},{type:'ugResign',code});assert.equal(records.length,2);assert.notEqual(records[0].id,records[1].id);
});
test('archive browser script compiles and uses four tabs and separate replay',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../menu.js'),'utf8');new vm.Script(src);
 const x=src.slice(src.indexOf('function archOpen(initialScope'),src.indexOf('window.mnClose = close;'));
 for(const tag of ["['all','Shashka']","['ug','Ugolki']","['mine-games','O‘yinlarim']","['beautiful','✦ Chiroyli shashka']","['ug-beautiful','✦ Chiroyli ugolki']","replayUg(g)","spBoardOpen","spWeekly.actions"])assert.ok(x.includes(tag),tag);
});
