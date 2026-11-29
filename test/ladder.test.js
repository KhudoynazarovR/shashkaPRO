'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../pzcheck'),T=require('../pztopics'),imp=require('../pzimport16'),data=require('../ladder_20261129.json');
const mock=(puzzles=[])=>({db:{puzzles,pzFolders:[],pzVer:1},save(){}});
test('ladder: ten ordered legal verified lines, idempotence and persisted IDs',()=>{
 const s=mock(),r=imp(s);assert.equal(r.added,10);assert.equal(new Set(r.ids).size,10);
 for(const p of s.db.puzzles){assert(P.legal(p).ok);assert.equal(P.play(p.board,p.side,p.sol).turn,'b');assert(p.topicOnly);}
 assert(data.every(p=>p.engineEval>=300));const t=T.list(s)[0];assert.equal(t.id,'ladder-strike');assert.deepEqual(t.ids,r.ids);assert.equal(t.available,10);
 assert.deepEqual(t.diagrams,['w:h4 w:f2 w:h2 b:h6 bk:c1 bk:e1']);
 assert.equal(imp(s).added,0);const restored={db:JSON.parse(JSON.stringify(s.db)),save(){throw Error('unexpected write')}};assert.deepEqual(T.list(restored),[t]);assert.equal(imp(restored).added,0);
});
test('identical existing verified line reused and all seven lessons preserved',()=>{
 const old={...data[0],id:'old-ladder',folder:'Other',sol:data[0].sols[0],edited:true};
 const first=require('../combos_screens_20261129.json').map((p,i)=>({...p,id:'first'+i,folder:'Kombinatsiyalar'}));const s=mock([old,...first]);for(let i=10;i<=15;i++)require('../pzimport'+i)(s);const prev=T.list(s),before=JSON.stringify(s.db.puzzles),r=imp(s);
 assert.equal(r.added,9);assert.equal(r.ids[0],old.id);assert.equal(prev.length,7);assert.deepEqual(T.list(s).slice(0,7),prev);assert.equal(T.list(s)[7].id,'ladder-strike');assert.equal(JSON.stringify(s.db.puzzles.slice(0,JSON.parse(before).length)),before);
});
test('different or edited solution is not overwritten or used as verified line',()=>{
 const old={...data[0],id:'edited',folder:'Other',sol:[],sols:[],edited:true};const s=mock([old]),before=JSON.stringify(old),r=imp(s);assert.equal(r.added,10);assert.notEqual(r.ids[0],old.id);assert.equal(JSON.stringify(old),before);
});

test('ladder: replay complete moves and independently count opposing kings taken',()=>{
 const R=require('../kkrules');
 for(const p of data){
  let b=p.board.flat().map(v=>[0,1,-1,2,-2][v]),s=1,i=0,kings=0;
  const sol=p.sols[0];
  while(i<sol.length){
   const m=R.moves(b,s).find(m=>{
    const path=[m.from,...m.path];
    return path.length-1<=sol.length-i&&path.slice(1).every((x,j)=>JSON.stringify(sol[i+j])===JSON.stringify([path[j]>>3,path[j]&7,x>>3,x&7]));
   });
   assert(m,'illegal move in puzzle '+p.n);if(s===1)kings+=m.caps.filter(c=>b[c]===-2).length;
   i+=m.path.length;b=m.board;s=-s;
  }
  assert.equal(kings,p.kingsCaptured);assert(kings>=2);
 }
 assert.deepEqual(data[5].board.flat().map((v,i)=>v===4?i:-1).filter(i=>i>=0),[3,12,19]);
 assert.equal(data[5].kingsCaptured,3);
});
