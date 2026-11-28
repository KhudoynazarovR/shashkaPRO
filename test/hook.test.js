'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../pzcheck'),T=require('../pztopics'),imp=require('../pzimport14'),data=require('../hook_20261129.json');
const mock=(puzzles=[])=>({db:{puzzles,pzFolders:[],pzVer:1},save(){}});
test('hook: ten ordered legal verified lines, idempotence and persisted IDs',()=>{
 const s=mock(),r=imp(s);assert.equal(r.added,10);assert.equal(new Set(r.ids).size,10);
 for(const p of s.db.puzzles){assert(P.legal(p).ok);assert.equal(P.play(p.board,p.side,p.sol).turn,'b');assert(p.topicOnly);}
 assert(data.every(p=>p.engineEval>=300));const t=T.list(s)[0];assert.equal(t.id,'hook-strike');assert.deepEqual(t.ids,r.ids);assert.equal(t.available,10);
 assert.deepEqual(t.diagrams,['w:d4 w:e3 w:d2 w:g1 b:f6 b:b4 b:f2']);
 assert.equal(imp(s).added,0);const restored={db:JSON.parse(JSON.stringify(s.db)),save(){throw Error('unexpected write')}};assert.deepEqual(T.list(restored),[t]);assert.equal(imp(restored).added,0);
});
test('identical existing verified line reused and all five lessons preserved',()=>{
 const old={...data[0],id:'old-hook',folder:'Other',sol:data[0].sols[0],edited:true};
 const first=require('../combos_screens_20261129.json').map((p,i)=>({...p,id:'first'+i,folder:'Kombinatsiyalar'}));const s=mock([old,...first]);for(let i=10;i<=13;i++)require('../pzimport'+i)(s);const prev=T.list(s),before=JSON.stringify(s.db.puzzles),r=imp(s);
 assert.equal(r.added,9);assert.equal(r.ids[0],old.id);assert.equal(prev.length,5);assert.deepEqual(T.list(s).slice(0,5),prev);assert.equal(T.list(s)[5].id,'hook-strike');assert.equal(JSON.stringify(s.db.puzzles.slice(0,JSON.parse(before).length)),before);
});
test('different or edited solution is not overwritten or used as verified line',()=>{
 const old={...data[0],id:'edited',folder:'Other',sol:[],sols:[],edited:true};const s=mock([old]),before=JSON.stringify(old),r=imp(s);assert.equal(r.added,10);assert.notEqual(r.ids[0],old.id);assert.equal(JSON.stringify(old),before);
});
