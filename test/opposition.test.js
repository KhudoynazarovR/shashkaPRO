'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const data=require('../opposition_20261129.json'),imp=require('../pzimport10'),T=require('../pztopics'),P=require('../pzcheck'),R=require('../kkrules');
const mock=(puzzles=[])=>({db:{puzzles,pzFolders:[],pzVer:3},save(){}});
test('ten legal complete wins with exact source order, stable IDs and no reimport',()=>{
 const s=mock();let r=imp(s);assert.equal(r.added,10);assert.equal(s.db.puzzles.length,10);
 for(const p of s.db.puzzles){assert(P.legal(p).ok);const end=P.play(p.board,p.side,p.sol);assert.equal(end.turn,'b');assert.equal(R.moves(end.b.flat().map(v=>[0,1,-1,2,-2][v]),-1).length,0);assert.equal(p.folder,'Oppozitsiya');assert.equal(p.topicOnly,true);}
 const t=T.list(s)[0];assert.equal(t.id,'opposition');assert.deepEqual(t.ids,r.ids);assert.equal(t.available,10);assert.deepEqual(t.diagrams,['w:c3 b:c5']);assert.equal(imp(s).added,0);assert.deepEqual(T.list(s),[t]);
 const restored={db:JSON.parse(JSON.stringify(s.db)),save(){throw Error('unexpected write')}};assert.deepEqual(T.list(restored),[t]);assert.equal(imp(restored).added,0);
});
test('existing puzzle reused across folders and first lesson preserved',()=>{
 const old={...data[0],id:'old',folder:'Other',sol:data[0].sols[0],edited:123};const first=require('../combos_screens_20261129.json').map((p,i)=>({...p,id:'first'+i,folder:'Kombinatsiyalar'}));const s=mock([old,...first]);const a=T.list(s);const prev=JSON.stringify(s.db.puzzles);const r=imp(s);assert.equal(r.added,9);assert.equal(r.ids[0],'old');assert.equal(JSON.stringify(s.db.puzzles.slice(0,11)),prev);assert.deepEqual(T.list(s)[0],a[0]);assert.equal(T.list(s)[1].id,'opposition');
});
test('diagram supports black and white, validates occupied and dark squares',()=>{
 const s=mock();imp(s);let t=T.list(s)[0];assert.doesNotThrow(()=>T.save(s,{...t,diagrams:['w:c3 b:c5']}));
 for(const d of ['w:c3 b:c3','b:a8','x:c3'])assert.throws(()=>T.save(s,{...t,diagrams:[d]}));
 const code=fs.readFileSync(require.resolve('../menu'),'utf8'),i=code.indexOf('  function topicDiagram(s)'),j=code.indexOf('  function topicList()',i);
 let seen;const ctx={blank:()=>Array.from({length:8},()=>Array(8).fill(0)),pzMini:b=>{seen=b;return '';}};vm.createContext(ctx);vm.runInContext(code.slice(i,j),ctx);ctx.topicDiagram('w:c3 b:c5');assert.equal(seen[5][2],1);assert.equal(seen[3][2],2);ctx.topicDiagram('a1 b2 c3');assert.equal(seen[7][0],1);assert.equal(seen[6][1],1);assert.equal(seen[5][2],1);
});
