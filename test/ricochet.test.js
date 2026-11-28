'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../pzcheck'),T=require('../pztopics'),imp=require('../pzimport13'),data=require('../ricochet_20261129.json'),fs=require('node:fs'),vm=require('node:vm');
const mock=(puzzles=[])=>({db:{puzzles,pzFolders:[],pzVer:1},save(){}});
const key=p=>JSON.stringify(p.board)+p.side;
test('ricochet ten ordered legal lines with engine evaluation and idempotent import',()=>{
 const s=mock(),r=imp(s);assert.equal(r.added,10);assert.equal(new Set(r.ids).size,10);
 for(const p of s.db.puzzles){assert(P.legal(p).ok);assert.equal(P.play(p.board,p.side,p.sol).turn,'b');assert(p.topicOnly);}
 assert(data.every(p=>p.engineEval>=300));const t=T.list(s)[0];assert.equal(t.id,'ricochet');assert.deepEqual(t.ids,r.ids);assert.equal(t.available,10);
 assert.equal(imp(s).added,0);const restored={db:JSON.parse(JSON.stringify(s.db)),save(){throw Error('unexpected write')}};assert.deepEqual(T.list(restored),[t]);assert.equal(imp(restored).added,0);
});
test('reuse existing positions and preserve previous four lessons',()=>{
 const old=require('../combos_import.json').filter(p=>data.some(d=>key(d)===key(p))).map(p=>({...p,id:'old'+p.n,folder:'Kombinatsiyalar',sol:p.sols[0],edited:true}));
 assert(old.length>=1);
 const first=require('../combos_screens_20261129.json').map((p,i)=>({...p,id:'first'+i,folder:'Kombinatsiyalar'}));const s=mock([...old,...first]);require('../pzimport10')(s);require('../pzimport11')(s);require('../pzimport12')(s);const prev=T.list(s), before=JSON.stringify(s.db.puzzles);const r=imp(s);
 assert(old.every(p=>r.ids.includes(p.id)));assert.deepEqual(T.list(s).slice(0,4),prev);assert.equal(T.list(s)[4].id,'ricochet');assert.equal(JSON.stringify(s.db.puzzles.slice(0,JSON.parse(before).length)),before);
});
test('theory board renders both kings and ordinary pieces and rejects duplicate or light squares',()=>{
 const s=mock();imp(s);const t=T.list(s)[0];assert.doesNotThrow(()=>T.save(s,{...t,diagrams:t.diagrams}));
 for(const d of ['wk:a1 b:a1','bk:a8','xk:c3'])assert.throws(()=>T.save(s,{...t,diagrams:[d]}));
 const code=fs.readFileSync(require.resolve('../menu'),'utf8'),i=code.indexOf('  function topicDiagram(s)'),j=code.indexOf('  function topicList()',i);
 let seen;const ctx={blank:()=>Array.from({length:8},()=>Array(8).fill(0)),pzMini:b=>{seen=b;return '';}};vm.createContext(ctx);vm.runInContext(code.slice(i,j),ctx);ctx.topicDiagram(t.diagrams[0]);assert.equal(seen[5][6],4);assert.equal(seen[4][7],1);assert.equal(seen[1][6],2);ctx.topicDiagram('wk:a1');assert.equal(seen[7][0],3);
});
